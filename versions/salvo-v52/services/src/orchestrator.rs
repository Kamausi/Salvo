//! Starts and stops match server processes on this host.
//!
//! Enabled when `SALVO_SERVER_BIN` points at the built `match_server`. Ports come from
//! `SALVO_PORTS` (default 7780-7799); `SALVO_PUBLIC_HOST` is the host name players connect to.
use std::{collections::HashMap, process::Stdio, time::Duration};
use tokio::{process::Child, sync::Mutex};

#[derive(Clone, Default, Debug)]
pub struct ServerInfo {
    pub id: String,
    pub url: String,
    pub proto: i64,
    pub mode: i64,
    pub map: i64,
    pub players: i64,
    pub max: i64,
    pub private: bool,
    pub code: String,
    pub last_seen: i64,
    pub last_busy: i64,
    pub started: i64,
    pub accounts: Vec<String>,
    pub ranked: bool,
}

pub struct Orchestrator {
    bin: Option<String>,
    host: String,
    ports: (u16, u16),
    secret: String,
    services_url: String,
    children: Mutex<HashMap<String, (u16, Child)>>,
}

impl Orchestrator {
    pub fn from_env(secret: &str, own_port: u16) -> Self {
        let ports = std::env::var("SALVO_PORTS")
            .ok()
            .and_then(|s| s.split_once('-').and_then(|(a, b)| Some((a.parse().ok()?, b.parse().ok()?))))
            .unwrap_or((7780, 7799));
        Orchestrator {
            bin: std::env::var("SALVO_SERVER_BIN").ok().filter(|b| std::path::Path::new(b).exists()),
            host: std::env::var("SALVO_PUBLIC_HOST").unwrap_or_else(|_| "localhost".into()),
            ports,
            secret: secret.into(),
            services_url: format!("http://127.0.0.1:{own_port}"),
            children: Mutex::new(HashMap::new()),
        }
    }
    /// The folder holding the match server binary (its `scripts/` folder holds the modifiers).
    pub fn bin_dir(&self) -> Option<std::path::PathBuf> {
        self.bin.as_ref().and_then(|b| std::path::Path::new(b).parent().map(|p| p.to_path_buf()))
    }
    pub fn enabled(&self) -> bool {
        self.bin.is_some()
    }
    pub fn owns(&self, id: &str) -> bool {
        self.children.try_lock().map(|c| c.contains_key(id)).unwrap_or(true)
    }

    /// Launch a server for `mode` (map -1 rotates) and wait until it answers its status check.
    pub async fn spawn(&self, mode: i64, map: i64, code: Option<String>) -> Result<ServerInfo, String> {
        self.spawn_kind(mode, map, code, false).await
    }
    /// As `spawn`; a ranked server runs the competitive rules (see the match server's --ranked).
    pub async fn spawn_kind(&self, mode: i64, map: i64, code: Option<String>, ranked: bool) -> Result<ServerInfo, String> {
        self.spawn_full(mode, map, code, ranked, None).await
    }
    /// As `spawn_kind`, running a rule script (a match modifier) every match. The server binary checks it first
    /// (`--check-script`), so a broken modifier fails here instead of starting a server that ignores it.
    pub async fn spawn_full(&self, mode: i64, map: i64, code: Option<String>, ranked: bool, script: Option<String>) -> Result<ServerInfo, String> {
        let bin = self.bin.as_ref().ok_or("no match servers are running and this host can't start one (set SALVO_SERVER_BIN)")?;
        let script_file = match script.filter(|s| !s.trim().is_empty()) {
            None => None,
            Some(src) => {
                if src.chars().count() > 20000 {
                    return Err("script: longer than 20000 characters".into());
                }
                let path = std::env::temp_dir().join(format!("salvo-script-{}-{}.svs", std::process::id(), crate::util::match_code()));
                std::fs::write(&path, src.as_bytes()).map_err(|e| format!("couldn't store the script: {e}"))?;
                let out = tokio::process::Command::new(bin).arg("--check-script").arg(&path).stdin(Stdio::null()).output().await.map_err(|e| format!("couldn't check the script: {e}"))?;
                if !out.status.success() {
                    let _ = std::fs::remove_file(&path);
                    let msg = String::from_utf8_lossy(&out.stderr).lines().last().unwrap_or("script: it doesn't compile").to_string();
                    return Err(if msg.starts_with("script:") { msg } else { format!("script: {msg}") });
                }
                Some(path)
            }
        };
        let mut kids = self.children.lock().await;
        kids.retain(|_, (_, ch)| ch.try_wait().map(|s| s.is_none()).unwrap_or(false));
        let used: Vec<u16> = kids.values().map(|(p, _)| *p).collect();
        let port = (self.ports.0..=self.ports.1).find(|p| !used.contains(p)).ok_or("all server ports are busy")?;
        let id = format!("{}-{}", self.host, port);
        let url = format!("ws://{}:{}", self.host, port);
        let mut cmd = tokio::process::Command::new(bin);
        cmd.arg("--port").arg(port.to_string()).arg("--mode").arg(mode.to_string()).arg("--map").arg(map.to_string())
            .arg("--services").arg(&self.services_url).arg("--secret").arg(&self.secret).arg("--id").arg(&id).arg("--public-url").arg(&url)
            .arg("--die-with-parent").stdin(Stdio::null()).kill_on_drop(true);
        if let Some(c) = &code {
            cmd.arg("--code").arg(c);
        }
        if ranked {
            cmd.arg("--ranked");
        }
        if let Some(p) = &script_file {
            cmd.arg("--script").arg(p); // read once at start; the file is the server's to keep while it runs
        }
        let child = cmd.spawn().map_err(|e| format!("couldn't start a match server: {e}"))?;
        kids.insert(id.clone(), (port, child));
        drop(kids);
        // ready when *our* process answers its status check (a stale process on the same port doesn't count)
        for _ in 0..30 {
            tokio::time::sleep(Duration::from_millis(100)).await;
            {
                let mut kids = self.children.lock().await;
                if let Some((_, ch)) = kids.get_mut(&id) {
                    if ch.try_wait().map(|s| s.is_some()).unwrap_or(true) {
                        kids.remove(&id);
                        return Err(format!("the match server on port {port} exited at start (port in use?)"));
                    }
                }
            }
            if status_id(port).await.as_deref() == Some(id.as_str()) {
                let now = crate::util::now();
                tracing::info!(%id, mode, private = code.is_some(), "match server started");
                return Ok(ServerInfo { id, url, proto: crate::SERVER_PROTO, mode, map, players: 0, max: 12, private: code.is_some(), code: code.unwrap_or_default(), last_seen: now, last_busy: now, started: now, accounts: vec![], ranked });
            }
        }
        Err("the match server didn't come up".into())
    }

    /// Stop everything this process started (shutdown).
    pub async fn stop_all(&self) {
        let mut kids = self.children.lock().await;
        for (_, (_, ch)) in kids.iter_mut() {
            let _ = ch.start_kill();
        }
        kids.clear();
    }

    /// Stop a server this process started. Returns false for servers it doesn't own.
    pub async fn stop(&self, id: &str) -> bool {
        let mut kids = self.children.lock().await;
        if let Some((_, mut ch)) = kids.remove(id) {
            let _ = ch.start_kill();
            true
        } else {
            false
        }
    }
}

/// Ask a local match server for its id over its plain-HTTP status endpoint.
async fn status_id(port: u16) -> Option<String> {
    use tokio::io::{AsyncReadExt, AsyncWriteExt};
    let mut s = tokio::time::timeout(Duration::from_millis(300), tokio::net::TcpStream::connect(("127.0.0.1", port))).await.ok()?.ok()?;
    s.write_all(b"GET /status HTTP/1.1\r\nHost: localhost\r\n\r\n").await.ok()?;
    let mut buf = Vec::new();
    let _ = tokio::time::timeout(Duration::from_millis(500), s.read_to_end(&mut buf)).await;
    let txt = String::from_utf8_lossy(&buf);
    let body = txt.split("\r\n\r\n").nth(1)?;
    let v: serde_json::Value = serde_json::from_str(body).ok()?;
    v.get("id").and_then(|x| x.as_str()).map(String::from)
}
