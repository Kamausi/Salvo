//! Classic's guest directory. Compile the archived process manager directly.
//! Never run its account service, signed result handlers or ranked queue.
#[allow(dead_code)]
#[path = "../../versions/salvo-v52/services/src/orchestrator.rs"]
mod orchestrator;

use axum::{
    extract::{DefaultBodyLimit, Request, State},
    http::{header, HeaderValue, Method, StatusCode, Uri},
    middleware::{self, Next},
    response::{IntoResponse, Response},
    routing::{get, post},
    Json, Router,
};
use orchestrator::{Orchestrator, ServerInfo};
use serde_json::{json, Value};
use std::{env, io, os::unix::process::CommandExt, path::PathBuf, process::Command, sync::Arc, time::Duration};
use tokio::{
    io::{AsyncReadExt, AsyncWriteExt},
    net::{TcpListener, TcpStream},
    signal::unix::{signal, SignalKind},
    sync::Mutex,
    time::{sleep, timeout},
};

const SERVER_PROTO: i64 = 2;
const SIM: &str = env!("SIM_SHA256");
const LOCAL: &str = "127.0.0.1";

// The v52 manager calls these two helpers. Keep the six-character alphabet
// while avoiding dependencies on its authentication module and database.
mod util {
    pub fn now() -> i64 {
        std::time::SystemTime::now()
            .duration_since(std::time::UNIX_EPOCH)
            .unwrap_or_default()
            .as_secs() as i64
    }

    pub fn match_code() -> String {
        let mut bytes = [0u8; 6];
        getrandom::getrandom(&mut bytes).expect("OS randomness");
        bytes
            .iter()
            .map(|b| b"ABCDEFGHJKLMNPQRSTUVWXYZ23456789"[(b & 31) as usize] as char)
            .collect()
    }
}

// The old manager invokes this executable as its child. Translate only the
// known, unranked argv shape and replace this process with the Classic binary.
// Never forward the old --services or --secret flags. No shell is involved.
fn launch(args: &[String]) -> io::Result<()> {
    if !matches!(args.len(), 15 | 17)
        || args[..14].chunks_exact(2).map(|pair| pair[0].as_str()).ne([
            "--port",
            "--mode",
            "--map",
            "--services",
            "--secret",
            "--id",
            "--public-url",
        ])
        || !args[9].is_empty()
        || args[14] != "--die-with-parent"
        || (args.len() == 17 && args[15] != "--code")
    {
        return Err(io::Error::other("unexpected Classic match arguments"));
    }
    let mut child = Command::new(server_path());
    child.args(&args[..6]).args(&args[10..]);
    match args[3].as_str() {
        "13" => {
            child.args(["--team", "2", "--max", "4"]);
        }
        "15" => {
            child.args(["--team", "4", "--max", "4"]);
        }
        _ => {}
    }
    Err(child.exec())
}

fn server_path() -> PathBuf {
    env::var_os("SALVO_CLASSIC_SERVER")
        .map(PathBuf::from)
        .unwrap_or_else(|| PathBuf::from(env!("CARGO_MANIFEST_DIR")).join("../server/build/match_server"))
}

struct Directory {
    manager: Orchestrator,
    // Serialize find-and-allocate for simultaneous clicks from separate tabs.
    rooms: Mutex<Vec<ServerInfo>>,
}
type Shared = Arc<Directory>;
type ResultJson = Result<Json<Value>, (StatusCode, Json<Value>)>;

fn problem(status: StatusCode, message: &str) -> (StatusCode, Json<Value>) {
    (status, Json(json!({"v": 1, "error": message})))
}

// Guest servers have no signed heartbeat. Query only ports owned by this
// directory and take current human seat counts from the Classic host itself.
async fn poll(room: &mut ServerInfo) -> Option<()> {
    let port: u16 = room.id.strip_prefix("127.0.0.1-")?.parse().ok()?;
    let mut socket = TcpStream::connect((LOCAL, port)).await.ok()?;
    socket
        .write_all(b"GET /status HTTP/1.1\r\nHost: localhost\r\nConnection: close\r\n\r\n")
        .await
        .ok()?;
    let mut buf = String::new();
    socket.take(4096).read_to_string(&mut buf).await.ok()?;
    let (head, body) = buf.split_once("\r\n\r\n")?;
    let data: Value = serde_json::from_str(body).ok()?;
    let count = data["players"].as_i64()?;
    let max = data["max"].as_i64()?;
    if !head.starts_with("HTTP/1.1 200 ")
        || data["v"] != 1
        || data["proto"] != SERVER_PROTO
        || data["id"] != room.id
        || data["simSha256"] != SIM
        || data["private"] != room.private
        || data["mode"] != room.mode
        || data["map"] != room.map
        || !(1..=32).contains(&max)
        || !(0..=max).contains(&count)
    {
        return None;
    }
    room.players = count;
    room.max = max;
    room.last_seen = util::now();
    if count > 0 {
        room.last_busy = room.last_seen;
    }
    Some(())
}

async fn live(room: &mut ServerInfo) -> bool {
    matches!(timeout(Duration::from_millis(750), poll(room)).await, Ok(Some(())))
}

impl Directory {
    async fn refresh(&self) -> tokio::sync::MutexGuard<'_, Vec<ServerInfo>> {
        let mut rooms = self.rooms.lock().await;
        for i in (0..rooms.len()).rev() {
            let r = &mut rooms[i];
            if !live(r).await || util::now() - r.last_busy >= 300 {
                self.manager.stop(&r.id).await;
                rooms.remove(i);
            }
        }
        rooms
    }

    async fn allocate(&self, params: Value, private: bool) -> ResultJson {
        let bad = |m| problem(StatusCode::BAD_REQUEST, m);
        if params.get("ranked").is_some_and(|flag| flag != false) {
            return Err(problem(
                StatusCode::NOT_IMPLEMENTED,
                "Ranked is unavailable on the guest service",
            ));
        }
        if params.get("modifier").is_some_and(|m| m != "") {
            return Err(problem(
                StatusCode::NOT_IMPLEMENTED,
                "Choose no modifier for local matchmaking",
            ));
        }
        let mode = params["mode"]
            .as_i64()
            .filter(|m| (0..=15).contains(m))
            .ok_or_else(|| bad("This host supports Classic modes 0–15"))?;
        let requested = if private || params.get("map").is_some() {
            params["map"]
                .as_i64()
                .filter(|m| (0..=6).contains(m))
                .ok_or_else(|| bad("Choose a Classic map 0–6"))?
        } else {
            0
        };
        let map = match mode {
            10 | 11 if requested < 4 => 4,
            13 if requested >= 4 => 0,
            _ => requested,
        };
        let mut rooms = self.refresh().await;
        let code = if private {
            let mut code = util::match_code();
            while rooms.iter().any(|r| r.code == code) {
                code = util::match_code();
            }
            Some(code)
        } else {
            if let Some(room) = rooms.iter().find(|r| {
                !r.private && r.mode == mode && (params.get("map").is_none() || r.map == map) && r.players < r.max
            }) {
                return Ok(Json(json!({"v": 1, "url": room.url, "started": false})));
            }
            None
        };
        let mut room = self
            .manager
            .spawn(mode, map, code)
            .await
            .map_err(|e| problem(StatusCode::SERVICE_UNAVAILABLE, &e))?;
        if !live(&mut room).await {
            self.manager.stop(&room.id).await;
            return Err(problem(
                StatusCode::BAD_GATEWAY,
                "Classic host rejected. Check simulation, mode and map",
            ));
        }
        let result = json!({"v": 1, "url": room.url, "started": true, "code": room.code});
        rooms.push(room);
        Ok(Json(result))
    }
}

async fn list(State(dir): State<Shared>) -> Json<Value> {
    let rooms = dir.refresh().await;
    let public: Vec<_> = rooms
        .iter()
        .filter(|r| !r.private)
        .map(|r| {
            json!({
                "id":r.id, "url":r.url, "mode":r.mode, "map":r.map, "players":r.players, "max":r.max
            })
        })
        .collect();
    Json(json!({"v": 1, "servers": public}))
}

fn check_version(q: &Value) -> Result<(), (StatusCode, Json<Value>)> {
    if q["v"] != 1 {
        return Err(problem(StatusCode::UPGRADE_REQUIRED, "Classic expects API v1"));
    }
    Ok(())
}

async fn join(State(dir): State<Shared>, Json(q): Json<Value>) -> ResultJson {
    check_version(&q)?;
    let code = q["code"].as_str().unwrap_or_default().trim();
    let rooms = dir.refresh().await;
    let room = rooms
        .iter()
        .find(|r| r.private && r.code.eq_ignore_ascii_case(code))
        .ok_or_else(|| problem(StatusCode::NOT_FOUND, "Private room not found"))?;
    if room.players >= room.max {
        return Err(problem(StatusCode::CONFLICT, "Private room is full"));
    }
    Ok(Json(json!({"v": 1, "url": room.url, "code": room.code})))
}

async fn allocate(State(dir): State<Shared>, uri: Uri, Json(q): Json<Value>) -> ResultJson {
    check_version(&q)?;
    dir.allocate(q, uri.path() == "/v1/private").await
}

// Only a locally served lobby may create child processes. The standalone
// file build keeps offline play, but it has no trusted web origin.
async fn local(request: Request, next: Next) -> Response {
    let allowed = |uri: &Uri| {
        matches!(uri.scheme_str(), Some("http") | Some("https"))
            && matches!(uri.host(), Some("127.0.0.1") | Some("localhost"))
            && uri.authority().is_some_and(|a| !a.as_str().contains('@'))
    };
    let parse = |s: &str| s.parse::<Uri>().ok().is_some_and(|u| allowed(&u));
    let headers = request.headers();
    let origin = headers.get(header::ORIGIN).cloned();
    if !headers
        .get(header::HOST)
        .and_then(|v| v.to_str().ok())
        .is_some_and(|h| parse(&format!("http://{h}")))
        || origin.as_ref().is_some_and(|v| !v.to_str().ok().is_some_and(parse))
    {
        return problem(StatusCode::FORBIDDEN, "Use a localhost or 127.0.0.1 web origin").into_response();
    }
    let mut response = if request.method() == Method::OPTIONS {
        StatusCode::NO_CONTENT.into_response()
    } else {
        next.run(request).await
    };
    let headers = response.headers_mut();
    if let Some(origin) = origin {
        headers.insert(header::ACCESS_CONTROL_ALLOW_ORIGIN, origin);
        headers.insert(
            header::ACCESS_CONTROL_ALLOW_METHODS,
            HeaderValue::from_static("GET, POST"),
        );
        headers.insert(
            header::ACCESS_CONTROL_ALLOW_HEADERS,
            HeaderValue::from_static("content-type, authorization"),
        );
    }
    headers.insert(header::VARY, HeaderValue::from_static("Origin"));
    headers.insert(header::CACHE_CONTROL, HeaderValue::from_static("no-store"));
    response
}

async fn run(port: u16) -> io::Result<()> {
    let listener = TcpListener::bind((LOCAL, port)).await?;
    let dir = Arc::new(Directory {
        manager: Orchestrator::from_env("", port),
        rooms: Mutex::new(Vec::new()),
    });
    let api = Router::new()
        .route(
            "/v1/health",
            get(|| async {
                Json(json!({
                    "v": 1, "proto": SERVER_PROTO, "simSha256": SIM, "guest": true, "ranked": false
                }))
            }),
        )
        .route("/v1/servers", get(list))
        .route("/v1/matchmake", post(allocate))
        .route("/v1/private", post(allocate))
        .route("/v1/private/join", post(join))
        .fallback(|| async {
            problem(
                StatusCode::NOT_IMPLEMENTED,
                "The local service supports guest matches only",
            )
        })
        .layer(DefaultBodyLimit::max(4096))
        .layer(middleware::from_fn(local))
        .with_state(dir.clone());
    let cleanup = dir.clone();
    let worker = tokio::spawn(async move {
        loop {
            sleep(Duration::from_secs(10)).await;
            drop(cleanup.refresh().await);
        }
    });
    let mut term = signal(SignalKind::terminate())?;
    eprintln!("Classic guest directory on http://{LOCAL}:{port}");
    let shutdown = async move {
        tokio::select! { _ = tokio::signal::ctrl_c() => {}, _ = term.recv() => {} }
    };
    let result = axum::serve(listener, api).with_graceful_shutdown(shutdown).await;
    worker.abort();
    dir.manager.stop_all().await;
    result
}

fn main() -> io::Result<()> {
    let args: Vec<_> = env::args().skip(1).collect();
    if !args.is_empty() {
        return launch(&args);
    }
    if !server_path().is_file() {
        return Err(io::Error::other(
            "Build server/build/match_server or set SALVO_CLASSIC_SERVER",
        ));
    }
    let port = env::var("SALVO_PORT")
        .unwrap_or_else(|_| "8080".into())
        .parse::<u16>()
        .ok()
        .filter(|n| *n != 0)
        .ok_or_else(|| io::Error::other("Invalid SALVO_PORT"))?;
    let range = env::var("SALVO_PORTS").unwrap_or_else(|_| "7780-7787".into());
    let valid = range.split_once('-').and_then(|(a, b)| {
        let (first, last) = (a.parse::<u16>().ok()?, b.parse::<u16>().ok()?);
        Some(first != 0 && first <= last && last - first < 8 && !(first..=last).contains(&port))
    });
    if valid != Some(true) {
        return Err(io::Error::other(
            "SALVO_PORTS must specify 1–8 match ports separate from SALVO_PORT",
        ));
    }
    env::set_var("SALVO_PORTS", range);
    env::set_var("SALVO_PUBLIC_HOST", LOCAL);
    env::set_var("SALVO_SERVER_BIN", env::current_exe()?);
    let result = tokio::runtime::Builder::new_current_thread()
        .enable_all()
        .build()?
        .block_on(run(port));

    // stop_all sends SIGKILL and drops the Tokio handles. Once the runtime
    // is gone, no Tokio reaper remains to wait for the process exits.
    loop {
        // SAFETY: this process only owns our workers, and a null pointer
        // tells waitpid to discard the status without writing to memory.
        if unsafe { libc::waitpid(-1, std::ptr::null_mut(), 0) } >= 0 {
            continue;
        }
        let err = io::Error::last_os_error();
        match err.raw_os_error() {
            Some(libc::EINTR) => continue,
            Some(libc::ECHILD) => return result,
            _ => return Err(err),
        }
    }
}
