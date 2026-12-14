//! Salvo online services.
//!
//! Everything around a match that isn't gameplay: accounts and sign-in, matchmaking and server orchestration,
//! authoritative progression, telemetry ingestion and moderation. Gameplay stays in the C++ simulation; the
//! C++ match server talks to this process only through the versioned `/v1` HTTP interface below.
//!
//! Trust model
//! - Players authenticate with a password (argon2id) and receive a session token:
//!   `base64url(payload) "." hex(HMAC-SHA256(secret, base64url(payload)))`. Match servers verify it offline
//!   with the shared secret, so joining a match needs no round trip here.
//! - Match servers sign every request body with the same secret (`X-Salvo-Auth`). Only signed results
//!   change progression; clients never report their own XP.

mod db;
mod orchestrator;
mod party;
mod util;

use axum::{
    extract::{ConnectInfo, State},
    http::{HeaderMap, StatusCode},
    response::{IntoResponse, Response},
    routing::{get, post},
    Json, Router,
};
use serde::Deserialize;
use serde_json::{json, Value};
use std::{collections::HashMap, net::SocketAddr, sync::Arc, time::Duration};
use tokio::sync::Mutex as AsyncMutex;
use tower_http::{cors::CorsLayer, limit::RequestBodyLimitLayer};

pub const API_VERSION: i64 = 1;
pub const SERVER_PROTO: i64 = 2;
/// The ranked season, from SALVO_SEASON (default 1). Raising it starts a new season: records carry over softly on first read.
pub fn season() -> i64 {
    std::env::var("SALVO_SEASON").ok().and_then(|s| s.parse().ok()).filter(|s: &i64| *s >= 1).unwrap_or(1)
}

pub struct App {
    pub db: std::sync::Mutex<rusqlite::Connection>,
    pub secret: String,
    pub admin_key: String,
    pub servers: AsyncMutex<HashMap<String, orchestrator::ServerInfo>>,
    pub orch: orchestrator::Orchestrator,
    pub limiter: std::sync::Mutex<HashMap<String, (u64, u32)>>,
    pub parties: std::sync::Mutex<party::Parties>,
}
type S = State<Arc<App>>;

// ---------- errors ----------
pub struct ApiError(StatusCode, String);
impl IntoResponse for ApiError {
    fn into_response(self) -> Response {
        (self.0, Json(json!({ "v": API_VERSION, "error": self.1 }))).into_response()
    }
}
pub fn err(code: StatusCode, msg: impl Into<String>) -> ApiError {
    ApiError(code, msg.into())
}
type R = Result<Json<Value>, ApiError>;

/// Every body carries `"v"`; a client or server built against another interface version is told so.
fn body<T: for<'a> Deserialize<'a>>(raw: &str) -> Result<T, ApiError> {
    let v: Value = serde_json::from_str(raw).map_err(|_| err(StatusCode::BAD_REQUEST, "body is not JSON"))?;
    if let Some(ver) = v.get("v").and_then(|x| x.as_i64()) {
        if ver != API_VERSION {
            return Err(err(StatusCode::UPGRADE_REQUIRED, format!("this service speaks /v{API_VERSION}")));
        }
    }
    serde_json::from_value(v).map_err(|e| err(StatusCode::BAD_REQUEST, format!("bad request: {e}")))
}

/// Requests from match servers are signed with the shared secret.
fn server_auth(app: &App, h: &HeaderMap, raw: &str) -> Result<String, ApiError> {
    let sig = h.get("x-salvo-auth").and_then(|v| v.to_str().ok()).unwrap_or("");
    if !util::verify_mac(&app.secret, raw.as_bytes(), sig) {
        return Err(err(StatusCode::UNAUTHORIZED, "unsigned server request"));
    }
    if let Some(p) = h.get("x-salvo-proto").and_then(|v| v.to_str().ok()) {
        if p.parse::<i64>().unwrap_or(0) != SERVER_PROTO {
            return Err(err(StatusCode::UPGRADE_REQUIRED, "match server protocol mismatch"));
        }
    }
    Ok(h.get("x-salvo-server").and_then(|v| v.to_str().ok()).unwrap_or("unknown").chars().take(40).collect())
}

/// The signed-in player, from `Authorization: Bearer <token>`.
fn player(app: &App, h: &HeaderMap) -> Result<util::Claims, ApiError> {
    let tok = h.get("authorization").and_then(|v| v.to_str().ok()).and_then(|v| v.strip_prefix("Bearer ")).unwrap_or("");
    let c = util::verify_token(&app.secret, tok).ok_or_else(|| err(StatusCode::UNAUTHORIZED, "sign in again (token invalid or expired)"))?;
    let db = app.db.lock().unwrap();
    if db::banned_until(&db, &c.sub) > util::now() {
        return Err(err(StatusCode::FORBIDDEN, "this account is suspended"));
    }
    Ok(c)
}

fn admin(app: &App, h: &HeaderMap) -> Result<(), ApiError> {
    let k = h.get("x-admin-key").and_then(|v| v.to_str().ok()).unwrap_or("");
    if app.admin_key.is_empty() || !util::ct_eq(k.as_bytes(), app.admin_key.as_bytes()) {
        return Err(err(StatusCode::UNAUTHORIZED, "admin key required"));
    }
    Ok(())
}

/// Simple fixed-window limiter per key (IP + route): `max` calls per minute.
fn limit(app: &App, key: String, max: u32) -> Result<(), ApiError> {
    let now = util::now() as u64 / 60;
    let mut m = app.limiter.lock().unwrap();
    let e = m.entry(key).or_insert((now, 0));
    if e.0 != now {
        *e = (now, 0);
    }
    e.1 += 1;
    if e.1 > max {
        return Err(err(StatusCode::TOO_MANY_REQUESTS, "too many attempts, wait a minute"));
    }
    Ok(())
}

// ---------- accounts ----------
#[derive(Deserialize)]
struct Cred {
    name: String,
    password: String,
}

async fn register(State(app): S, ConnectInfo(ip): ConnectInfo<SocketAddr>, raw: String) -> R {
    limit(&app, format!("reg:{}", ip.ip()), 5)?;
    let c: Cred = body(&raw)?;
    let name = util::clean_name(&c.name).ok_or_else(|| err(StatusCode::BAD_REQUEST, "names are 2-16 letters, numbers, spaces, - or _"))?;
    if c.password.len() < 8 || c.password.len() > 128 {
        return Err(err(StatusCode::BAD_REQUEST, "passwords are 8-128 characters"));
    }
    let hash = util::hash_password(&c.password).map_err(|_| err(StatusCode::INTERNAL_SERVER_ERROR, "hashing failed"))?;
    let id = util::new_id();
    {
        let db = app.db.lock().unwrap();
        db::create_account(&db, &id, &name, &hash).map_err(|_| err(StatusCode::CONFLICT, "that name is taken"))?;
    }
    let token = util::issue_token(&app.secret, &id, &name);
    tracing::info!(%name, "account created");
    Ok(Json(json!({ "v": API_VERSION, "token": token, "account": { "id": id, "name": name } })))
}

async fn login(State(app): S, ConnectInfo(ip): ConnectInfo<SocketAddr>, raw: String) -> R {
    limit(&app, format!("login:{}", ip.ip()), 10)?;
    let c: Cred = body(&raw)?;
    let row = {
        let db = app.db.lock().unwrap();
        db::find_account(&db, &c.name)
    };
    let (id, name, hash, banned) = row.ok_or_else(|| err(StatusCode::UNAUTHORIZED, "name or password is wrong"))?;
    if !util::check_password(&c.password, &hash) {
        return Err(err(StatusCode::UNAUTHORIZED, "name or password is wrong"));
    }
    if banned > util::now() {
        return Err(err(StatusCode::FORBIDDEN, "this account is suspended"));
    }
    let token = util::issue_token(&app.secret, &id, &name);
    Ok(Json(json!({ "v": API_VERSION, "token": token, "account": { "id": id, "name": name } })))
}

async fn me(State(app): S, h: HeaderMap) -> R {
    let c = player(&app, &h)?;
    Ok(Json(json!({ "v": API_VERSION, "account": { "id": c.sub, "name": c.name, "exp": c.exp } })))
}

// ---------- progression (authoritative: written only from signed match results) ----------
async fn progression(State(app): S, h: HeaderMap) -> R {
    let c = player(&app, &h)?;
    let db = app.db.lock().unwrap();
    let p = db::progression(&db, &c.sub);
    let (rating, rated) = db::rating(&db, &c.sub);
    Ok(Json(json!({ "v": API_VERSION, "rating": rating.round(), "placed": rated >= 10, "xp": p.xp, "level": util::level_of(p.xp), "matches": p.matches, "wins": p.wins, "kills": p.kills, "deaths": p.deaths, "score": p.score, "heads": p.heads, "seconds": p.seconds })))
}

#[derive(Deserialize)]
struct MatchPlayer {
    #[serde(default)]
    account: String,
    name: String,
    kills: i64,
    deaths: i64,
    score: i64,
    #[serde(default)]
    heads: i64,
    won: bool,
    seconds: i64,
}
#[derive(Deserialize)]
struct MatchResult {
    #[serde(rename = "match")]
    number: i64,
    mode: i64,
    map: i64,
    seed: i64,
    duration: i64,
    players: Vec<MatchPlayer>,
    #[serde(default)]
    ranked: bool,
    #[serde(default)]
    abandoned: Vec<String>,
}

// ---------- saved script data: match servers load a player's saved values when they sit down and save them when they
// leave or the match ends. Only signed servers may read or write; a blob is capped at 4 KB.
#[derive(Deserialize)]
struct SdGet {
    store: String,
    accounts: Vec<String>,
}
#[derive(Deserialize)]
struct SdItem {
    account: String,
    data: String,
}
#[derive(Deserialize)]
struct SdPut {
    store: String,
    items: Vec<SdItem>,
}
fn store_ok(s: &str) -> bool {
    !s.is_empty() && s.len() <= 40 && s.chars().all(|c| c.is_ascii_alphanumeric() || " -_'".contains(c))
}
async fn script_data_get(State(app): S, h: HeaderMap, raw: String) -> R {
    server_auth(&app, &h, &raw)?;
    let q: SdGet = body(&raw)?;
    if !store_ok(&q.store) || q.accounts.len() > 32 {
        return Err(err(StatusCode::BAD_REQUEST, "bad store or too many accounts"));
    }
    let rows = db::script_data_get(&app.db.lock().unwrap(), &q.store, &q.accounts);
    let data: serde_json::Map<String, Value> = rows.into_iter().map(|(a, d)| (a, Value::String(d))).collect();
    Ok(Json(json!({ "v": API_VERSION, "data": data })))
}
async fn script_data_put(State(app): S, h: HeaderMap, raw: String) -> R {
    server_auth(&app, &h, &raw)?;
    let q: SdPut = body(&raw)?;
    if !store_ok(&q.store) || q.items.len() > 32 {
        return Err(err(StatusCode::BAD_REQUEST, "bad store or too many items"));
    }
    let db = app.db.lock().unwrap();
    let mut n = 0;
    for it in &q.items {
        if it.data.len() > 4096 || it.account.is_empty() || serde_json::from_str::<Value>(&it.data).is_err() {
            continue;
        }
        db::script_data_put(&db, &q.store, &it.account, &it.data);
        n += 1;
    }
    Ok(Json(json!({ "v": API_VERSION, "saved": n })))
}

async fn match_result(State(app): S, h: HeaderMap, raw: String) -> R {
    let server = server_auth(&app, &h, &raw)?;
    let m: MatchResult = body(&raw)?;
    if m.players.len() > 32 || !(0..=15).contains(&m.mode) {
        return Err(err(StatusCode::BAD_REQUEST, "implausible match"));
    }
    let db = app.db.lock().unwrap();
    let mid = db::insert_match(&db, &server, m.number, m.mode, m.map, m.seed, m.duration, &raw);
    update_ratings(&db, &m);
    if m.ranked {
        update_ranked(&db, &m);
        // leavers who never came back: counted as a loss against the winners' rating, plus a strike and a queue lock
        for a in m.abandoned.iter().take(16) {
            if !db::account_exists(&db, a) || m.players.iter().any(|p| &p.account == a) {
                continue;
            }
            let (r, _, _) = db::ranked(&db, a);
            db::set_ranked(&db, a, (r - 25.0).max(100.0), false);
            let mins = db::ranked_abandon(&db, a);
            tracing::info!(account = %a, mins, "ranked abandon");
        }
        for p in &m.players {
            if !p.account.is_empty() {
                db::ranked_completed(&db, &p.account);
            }
        }
    }
    let mut awarded = vec![];
    for p in &m.players {
        // sanity bounds: one player can't out-score what the clock allows
        let secs = p.seconds.clamp(0, m.duration.max(0) + 30);
        let kills = p.kills.clamp(0, 400);
        let deaths = p.deaths.clamp(0, 400);
        let score = p.score.clamp(0, 60 * secs.max(1));
        let xp = (score + if p.won { 500 } else { 150 }).min(40 * secs.max(60));
        db::insert_match_player(&db, mid, &p.account, &p.name, kills, deaths, score, p.won, xp);
        if !p.account.is_empty() && db::account_exists(&db, &p.account) {
            db::add_progress(&db, &p.account, xp, p.won, kills, deaths, score, p.heads.clamp(0, kills), secs);
            awarded.push(json!({ "account": p.account, "xp": xp }));
        }
    }
    tracing::info!(%server, number = m.number, players = m.players.len(), "match result");
    Ok(Json(json!({ "v": API_VERSION, "ok": true, "awarded": awarded })))
}

/// Skill rating (Elo-style). Team modes: each signed-in player against the average of the other side, by result.
/// Free-for-all: against the lobby average, by score share. Guests and bots don't move anyone's rating.
fn update_ratings(db: &rusqlite::Connection, m: &MatchResult) {
    let rated: Vec<(&MatchPlayer, f64, i64)> = m.players.iter().filter(|p| !p.account.is_empty() && db::account_exists(db, &p.account)).map(|p| { let (r, n) = db::rating(db, &p.account); (p, r, n) }).collect();
    if rated.len() < 2 || m.duration < 60 {
        return;
    }
    let ffa = matches!(m.mode, 2 | 7 | 8 | 9);
    let avg = |f: &dyn Fn(&MatchPlayer) -> bool| {
        let v: Vec<f64> = rated.iter().filter(|x| f(x.0)).map(|x| x.1).collect();
        if v.is_empty() { None } else { Some(v.iter().sum::<f64>() / v.len() as f64) }
    };
    let total_score: i64 = rated.iter().map(|x| x.0.score.max(0)).sum::<i64>().max(1);
    for (p, r, n) in &rated {
        let opp = if ffa { avg(&|q: &MatchPlayer| q.account != p.account) } else { avg(&|q: &MatchPlayer| q.won != p.won) };
        let Some(opp) = opp else { continue };
        let expected = 1.0 / (1.0 + 10f64.powf((opp - r) / 400.0));
        let actual = if ffa { (p.score.max(0) as f64 / total_score as f64 * rated.len() as f64).min(1.0) } else if p.won { 1.0 } else { 0.0 };
        let k = if *n < 10 { 40.0 } else { 20.0 }; // new players settle quickly
        db::set_rating(db, &p.account, (r + k * (actual - expected)).clamp(100.0, 3500.0));
    }
}

// ---------- ranked ----------
// A visible skill rating (SR) that only ranked matches move. The first PLACEMENTS matches move it quickly; after that
// it settles. Divisions are bands of SR, each split into three tiers.
pub const PLACEMENTS: i64 = 5;
const DIVISIONS: [(&str, f64); 7] = [("Iron", 0.0), ("Bronze", 900.0), ("Silver", 1050.0), ("Gold", 1200.0), ("Platinum", 1350.0), ("Diamond", 1500.0), ("Champion", 1700.0)];
pub fn division(sr: f64, n: i64) -> Value {
    if n < PLACEMENTS {
        return json!({ "name": "Unranked", "tier": 0, "placementsLeft": PLACEMENTS - n });
    }
    let i = DIVISIONS.iter().rposition(|(_, lo)| sr >= *lo).unwrap_or(0);
    let lo = DIVISIONS[i].1;
    if i == DIVISIONS.len() - 1 {
        return json!({ "name": DIVISIONS[i].0, "tier": 0, "placementsLeft": 0, "floor": lo });
    }
    let hi = DIVISIONS[i + 1].1;
    let step = (hi - lo) / 3.0;
    let tier = 3 - (((sr - lo) / step).floor() as i64).clamp(0, 2); // III at the bottom of the band, I at the top
    let next = lo + step * (4 - tier) as f64;
    json!({ "name": DIVISIONS[i].0, "tier": tier, "placementsLeft": 0, "floor": lo, "next": next.round() })
}
fn update_ranked(db: &rusqlite::Connection, m: &MatchResult) {
    let rated: Vec<(&MatchPlayer, f64, i64)> = m.players.iter().filter(|p| !p.account.is_empty() && db::account_exists(db, &p.account)).map(|p| { let (r, n, _) = db::ranked(db, &p.account); (p, r, n) }).collect();
    if rated.is_empty() || m.duration < 120 {
        return;
    }
    for (p, r, n) in &rated {
        // the other side is the signed-in opponents' average; against bots alone, a fixed 1000
        let opp: Vec<f64> = rated.iter().filter(|q| q.0.won != p.won).map(|q| q.1).collect();
        let o = if opp.is_empty() { 1000.0 } else { opp.iter().sum::<f64>() / opp.len() as f64 };
        let expected = 1.0 / (1.0 + 10f64.powf((o - r) / 400.0));
        let k = if *n < PLACEMENTS { 64.0 } else { 24.0 } * if opp.is_empty() { 0.5 } else { 1.0 };
        db::set_ranked(db, &p.account, (r + k * ((p.won as i64) as f64 - expected)).clamp(100.0, 3500.0), p.won);
    }
}
async fn ranked_me(State(app): S, h: HeaderMap) -> R {
    let c = player(&app, &h)?;
    let db = app.db.lock().unwrap();
    let (sr, n, w) = db::ranked(&db, &c.sub);
    let (lock, strikes) = db::ranked_lock(&db, &c.sub);
    let best = db::ranked_best(&db, &c.sub);
    Ok(Json(json!({ "v": API_VERSION, "season": season(), "sr": sr.round(), "best": best.max(sr).round(), "matches": n, "wins": w, "division": division(sr, n), "strikes": strikes, "lockedFor": (lock - util::now()).max(0) })))
}
async fn leaderboard(State(app): S, ConnectInfo(ip): ConnectInfo<SocketAddr>) -> R {
    limit(&app, format!("lb:{}", ip.ip()), 60)?;
    let rows = db::leaderboard(&app.db.lock().unwrap(), PLACEMENTS);
    let list: Vec<Value> = rows.iter().enumerate().map(|(i, (name, sr, n, w))| json!({ "rank": i + 1, "name": name, "sr": sr.round(), "matches": n, "wins": w, "division": division(*sr, *n) })).collect();
    Ok(Json(json!({ "v": API_VERSION, "season": season(), "players": list })))
}

// ---------- servers, matchmaking and private matches ----------
#[derive(Deserialize)]
struct Beat {
    id: String,
    url: String,
    proto: i64,
    mode: i64,
    map: i64,
    players: i64,
    max: i64,
    private: bool,
    #[serde(default)]
    code: String,
    #[serde(default)]
    accounts: Vec<String>,
    #[serde(default)]
    ranked: bool,
}

async fn heartbeat(State(app): S, h: HeaderMap, raw: String) -> R {
    server_auth(&app, &h, &raw)?;
    let b: Beat = body(&raw)?;
    let mut s = app.servers.lock().await;
    let e = s.entry(b.id.clone()).or_default();
    e.id = b.id;
    e.url = b.url;
    e.proto = b.proto;
    e.mode = b.mode;
    e.map = b.map;
    e.players = b.players;
    e.max = b.max;
    e.private = b.private;
    e.code = b.code;
    e.accounts = b.accounts.into_iter().take(32).collect();
    e.ranked = b.ranked;
    e.last_seen = util::now();
    if e.players > 0 {
        e.last_busy = e.last_seen;
    }
    drop(s);
    // suspended accounts ride back on the heartbeat so servers drop them within seconds
    let banned = db::banned_ids(&app.db.lock().unwrap());
    Ok(Json(json!({ "v": API_VERSION, "ok": true, "banned": banned })))
}

async fn list_servers(State(app): S) -> R {
    let s = app.servers.lock().await;
    let now = util::now();
    let list: Vec<Value> = s
        .values()
        .filter(|x| !x.private && now - x.last_seen < 15)
        .map(|x| json!({ "id": x.id, "url": x.url, "mode": x.mode, "map": x.map, "players": x.players, "max": x.max }))
        .collect();
    Ok(Json(json!({ "v": API_VERSION, "servers": list })))
}

#[derive(Deserialize)]
struct MmReq {
    #[serde(default)]
    mode: Option<i64>,
    #[serde(default)]
    ranked: bool,
}
async fn matchmake(State(app): S, ConnectInfo(ip): ConnectInfo<SocketAddr>, h: HeaderMap, raw: String) -> R {
    limit(&app, format!("mm:{}", ip.ip()), 30)?;
    let q: MmReq = body(&raw)?;
    let mode = if q.ranked { None } else { q.mode.filter(|m| (0..=15).contains(m)) };
    if q.ranked {
        let c = player(&app, &h).map_err(|_| err(StatusCode::UNAUTHORIZED, "sign in to play ranked"))?;
        let (lock, _) = db::ranked_lock(&app.db.lock().unwrap(), &c.sub);
        let left = lock - util::now();
        if left > 0 {
            return Err(err(StatusCode::FORBIDDEN, format!("ranked is locked for {} more minute(s) after leaving a ranked match", (left + 59) / 60)));
        }
    }
    // signed-in players are placed near their skill; guests count as 1000
    let mine = player(&app, &h).map(|c| db::rating(&app.db.lock().unwrap(), &c.sub).0).unwrap_or(1000.0);
    let pick = {
        let s = app.servers.lock().await;
        let now = util::now();
        let db = app.db.lock().unwrap();
        let mut best: Option<(f64, &orchestrator::ServerInfo)> = None;
        for x in s.values() {
            if x.private || x.ranked != q.ranked || now - x.last_seen > 15 || x.proto != SERVER_PROTO || x.players >= x.max {
                continue;
            }
            if let Some(m) = mode {
                if x.mode != m {
                    continue;
                }
            }
            // a lobby's skill is the average of its signed-in players; empty lobbies are neutral
            let rs: Vec<f64> = x.accounts.iter().map(|a| db::rating(&db, a).0).collect();
            let lobby = if rs.is_empty() { mine } else { rs.iter().sum::<f64>() / rs.len() as f64 };
            let gap = (lobby - mine).abs();
            // fuller lobbies win unless the skill gap is large: 100 rating points ≈ one player
            let score = x.players as f64 - gap / 100.0 - if gap > 400.0 { 50.0 } else { 0.0 };
            if best.map_or(true, |(b, _)| score > b) {
                best = Some((score, x));
            }
        }
        best.filter(|(sc, _)| *sc > -40.0).map(|(_, b)| b.url.clone())
    };
    if let Some(url) = pick {
        return Ok(Json(json!({ "v": API_VERSION, "url": url })));
    }
    // nothing fits: start a server for this mode (when this host is allowed to run them)
    let info = app.orch.spawn_kind(if q.ranked { 4 } else { mode.unwrap_or(0) }, -1, None, q.ranked).await.map_err(|e| err(StatusCode::SERVICE_UNAVAILABLE, e))?;
    app.servers.lock().await.insert(info.id.clone(), info.clone());
    Ok(Json(json!({ "v": API_VERSION, "url": info.url, "started": true })))
}

#[derive(Deserialize)]
struct PrivReq {
    #[serde(default)]
    mode: i64,
    #[serde(default)]
    map: i64,
    /// a built-in match modifier ("vampire", "gun-rush", …): a rule script from the server's scripts folder
    #[serde(default)]
    modifier: String,
}
/// Match modifiers are rule scripts written by the game's developers and shipped with the match server
/// (`scripts/<id>.svs` beside `SALVO_SERVER_BIN`, or `SALVO_SCRIPTS`). Players only ever pick one by name.
fn modifier_script(app: &App, id: &str) -> Result<Option<String>, ApiError> {
    let id = id.trim();
    if id.is_empty() {
        return Ok(None);
    }
    if id.len() > 32 || !id.bytes().all(|b| b.is_ascii_lowercase() || b == b'-') {
        return Err(err(StatusCode::BAD_REQUEST, "unknown modifier"));
    }
    let dir = std::env::var("SALVO_SCRIPTS").ok().map(std::path::PathBuf::from).or_else(|| app.orch.bin_dir().map(|d| d.join("scripts")));
    let path = dir.map(|d| d.join(format!("{id}.svs"))).ok_or_else(|| err(StatusCode::SERVICE_UNAVAILABLE, "this host has no modifiers"))?;
    std::fs::read_to_string(&path).map(Some).map_err(|_| err(StatusCode::BAD_REQUEST, "unknown modifier"))
}
async fn private_create(State(app): S, h: HeaderMap, raw: String) -> R {
    let c = player(&app, &h)?;
    limit(&app, format!("priv:{}", c.sub), 6)?;
    let q: PrivReq = body(&raw)?;
    let code = util::match_code();
    let info = app
        .orch
        .spawn_full(q.mode.clamp(0, 15), q.map.clamp(-1, 6), Some(code.clone()), false, modifier_script(&app, &q.modifier)?)
        .await
        .map_err(|e| err(StatusCode::SERVICE_UNAVAILABLE, e))?;
    app.servers.lock().await.insert(info.id.clone(), info.clone());
    tracing::info!(host = %c.name, %code, "private match");
    Ok(Json(json!({ "v": API_VERSION, "url": info.url, "code": code })))
}

#[derive(Deserialize)]
struct JoinReq {
    code: String,
}
async fn private_join(State(app): S, ConnectInfo(ip): ConnectInfo<SocketAddr>, raw: String) -> R {
    limit(&app, format!("pj:{}", ip.ip()), 20)?;
    let q: JoinReq = body(&raw)?;
    let code = q.code.trim().to_uppercase();
    let s = app.servers.lock().await;
    let now = util::now();
    let hit = s.values().find(|x| x.private && x.code == code && now - x.last_seen < 30);
    match hit {
        Some(x) => Ok(Json(json!({ "v": API_VERSION, "url": x.url, "code": code }))),
        None => Err(err(StatusCode::NOT_FOUND, "no match with that code")),
    }
}

// ---------- community showcase ----------
// Players share emblems, paint jobs and loadout builds as the same codes the game copies to the clipboard.
// The service only checks a code's shape and size; the game validates the contents when it imports one.
const SHOW_KINDS: [(&str, &str); 3] = [("paint", "SVP1-"), ("build", "SV1-"), ("emblem", "SVE1-")];
#[derive(Deserialize)]
struct ShowPost {
    kind: String,
    name: String,
    code: String,
}
async fn showcase_post(State(app): S, h: HeaderMap, raw: String) -> R {
    let c = player(&app, &h)?;
    limit(&app, format!("show:{}", c.sub), 10)?;
    let q: ShowPost = body(&raw)?;
    let pre = SHOW_KINDS.iter().find(|(k, _)| *k == q.kind).map(|(_, p)| *p).ok_or_else(|| err(StatusCode::BAD_REQUEST, "unknown kind"))?;
    let code = q.code.trim();
    if !code.starts_with(pre) || code.len() > 12000 || !code[pre.len()..].bytes().all(|b| b.is_ascii_alphanumeric() || b == b'+' || b == b'/') {
        return Err(err(StatusCode::BAD_REQUEST, "that isn't a valid code for this kind"));
    }
    let name: String = q.name.trim().chars().filter(|ch| !ch.is_control() && !"<>&\"".contains(*ch)).take(28).collect();
    if name.chars().count() < 2 {
        return Err(err(StatusCode::BAD_REQUEST, "give it a name (2 to 28 characters)"));
    }
    let db = app.db.lock().unwrap();
    if db::showcase_count_by(&db, &c.sub) >= 50 {
        return Err(err(StatusCode::TOO_MANY_REQUESTS, "you have 50 items shared: delete one first"));
    }
    let id = db::showcase_insert(&db, &q.kind, &name, code, &c.sub);
    Ok(Json(json!({ "v": API_VERSION, "id": id })))
}
async fn showcase_list(State(app): S, ConnectInfo(ip): ConnectInfo<SocketAddr>, h: HeaderMap, axum::extract::Query(p): axum::extract::Query<HashMap<String, String>>) -> R {
    limit(&app, format!("showl:{}", ip.ip()), 120)?;
    let me = player(&app, &h).map(|c| c.sub).unwrap_or_default();
    let kind = p.get("kind").map(|k| k.as_str()).filter(|k| SHOW_KINDS.iter().any(|(x, _)| x == k)).unwrap_or("");
    let sort = if p.get("sort").map(|s| s == "new").unwrap_or(false) { "new" } else { "top" };
    let q: String = p.get("q").map(|q| q.chars().take(28).collect()).unwrap_or_default();
    let off = p.get("offset").and_then(|o| o.parse::<i64>().ok()).unwrap_or(0).clamp(0, 10_000);
    let items = db::showcase_list(&app.db.lock().unwrap(), kind, sort, &q, &me, off);
    Ok(Json(json!({ "v": API_VERSION, "items": items })))
}
#[derive(Deserialize)]
struct ShowId {
    id: i64,
}
async fn showcase_like(State(app): S, h: HeaderMap, raw: String) -> R {
    let c = player(&app, &h)?;
    limit(&app, format!("showk:{}", c.sub), 60)?;
    let q: ShowId = body(&raw)?;
    let (liked, likes) = db::showcase_like(&app.db.lock().unwrap(), q.id, &c.sub).ok_or_else(|| err(StatusCode::NOT_FOUND, "no such item"))?;
    Ok(Json(json!({ "v": API_VERSION, "liked": liked, "likes": likes })))
}
async fn showcase_report(State(app): S, h: HeaderMap, raw: String) -> R {
    let c = player(&app, &h)?;
    limit(&app, format!("showr:{}", c.sub), 20)?;
    let q: ShowId = body(&raw)?;
    let ok = db::showcase_report(&app.db.lock().unwrap(), q.id, &c.sub);
    Ok(Json(json!({ "v": API_VERSION, "ok": ok })))
}
/// Authors remove their own items; moderators (admin key) remove any.
async fn showcase_delete(State(app): S, h: HeaderMap, raw: String) -> R {
    let q: ShowId = body(&raw)?;
    let ok = if admin(&app, &h).is_ok() {
        db::showcase_delete(&app.db.lock().unwrap(), q.id, None)
    } else {
        let c = player(&app, &h)?;
        db::showcase_delete(&app.db.lock().unwrap(), q.id, Some(&c.sub))
    };
    if !ok {
        return Err(err(StatusCode::NOT_FOUND, "nothing to delete"));
    }
    Ok(Json(json!({ "v": API_VERSION, "ok": true })))
}

// ---------- parties ----------
fn party_reply(app: &App, sub: &str) -> R {
    let mut ps = app.parties.lock().unwrap();
    ps.sweep();
    let v = ps.mine(sub).map(|p| party::Parties::view(p, sub));
    Ok(Json(json!({ "v": API_VERSION, "party": v })))
}
async fn party_get(State(app): S, h: HeaderMap) -> R {
    let c = player(&app, &h)?;
    {
        let mut ps = app.parties.lock().unwrap();
        if let Some(p) = ps.mine(&c.sub) {
            if let Some(m) = p.members.iter_mut().find(|m| m.sub == c.sub) {
                m.seen = util::now();
            }
        }
    }
    party_reply(&app, &c.sub)
}
async fn party_create(State(app): S, h: HeaderMap) -> R {
    let c = player(&app, &h)?;
    limit(&app, format!("party:{}", c.sub), 10)?;
    app.parties.lock().unwrap().create(&c.sub, &c.name);
    party_reply(&app, &c.sub)
}
async fn party_join(State(app): S, h: HeaderMap, raw: String) -> R {
    let c = player(&app, &h)?;
    limit(&app, format!("pjoin:{}", c.sub), 20)?;
    let q: JoinReq = body(&raw)?;
    app.parties.lock().unwrap().join(&c.sub, &c.name, &q.code.trim().to_uppercase()).map_err(|e| err(StatusCode::NOT_FOUND, e))?;
    party_reply(&app, &c.sub)
}
async fn party_leave(State(app): S, h: HeaderMap) -> R {
    let c = player(&app, &h)?;
    app.parties.lock().unwrap().leave(&c.sub);
    party_reply(&app, &c.sub)
}
#[derive(Deserialize)]
struct ReadyReq {
    ready: bool,
}
async fn party_ready(State(app): S, h: HeaderMap, raw: String) -> R {
    let c = player(&app, &h)?;
    let q: ReadyReq = body(&raw)?;
    if let Some(p) = app.parties.lock().unwrap().mine(&c.sub) {
        if let Some(m) = p.members.iter_mut().find(|m| m.sub == c.sub) {
            m.ready = q.ready;
        }
    }
    party_reply(&app, &c.sub)
}
#[derive(Deserialize)]
struct LaunchReq {
    #[serde(default)]
    mode: i64,
    #[serde(default = "neg1")]
    map: i64,
    #[serde(default)]
    private: bool,
}
fn neg1() -> i64 {
    -1
}
/// The leader starts a match for the whole party: a private match of its own, or a public lobby with room for everyone.
async fn party_launch(State(app): S, h: HeaderMap, raw: String) -> R {
    let c = player(&app, &h)?;
    limit(&app, format!("plaunch:{}", c.sub), 6)?;
    let q: LaunchReq = body(&raw)?;
    let (n, waiting) = {
        let mut ps = app.parties.lock().unwrap();
        ps.sweep();
        let p = ps.mine(&c.sub).ok_or_else(|| err(StatusCode::NOT_FOUND, "you are not in a party"))?;
        if p.members[0].sub != c.sub {
            return Err(err(StatusCode::FORBIDDEN, "only the party leader can launch"));
        }
        let waiting: Vec<String> = p.members.iter().skip(1).filter(|m| !m.ready).map(|m| m.name.clone()).collect();
        (p.members.len() as i64, waiting)
    };
    if !waiting.is_empty() {
        return Err(err(StatusCode::CONFLICT, format!("waiting on {}", waiting.join(", "))));
    }
    let mode = q.mode.clamp(0, 15);
    let (url, code) = if q.private {
        let code = util::match_code();
        let info = app.orch.spawn(mode, q.map.clamp(-1, 6), Some(code.clone())).await.map_err(|e| err(StatusCode::SERVICE_UNAVAILABLE, e))?;
        app.servers.lock().await.insert(info.id.clone(), info.clone());
        (info.url, code)
    } else {
        let pick = {
            let s = app.servers.lock().await;
            let now = util::now();
            s.values()
                .filter(|x| !x.private && now - x.last_seen <= 15 && x.proto == SERVER_PROTO && x.mode == mode && x.players + n <= x.max)
                .max_by_key(|x| x.players)
                .map(|x| x.url.clone())
        };
        match pick {
            Some(u) => (u, String::new()),
            None => {
                let info = app.orch.spawn(mode, -1, None).await.map_err(|e| err(StatusCode::SERVICE_UNAVAILABLE, e))?;
                app.servers.lock().await.insert(info.id.clone(), info.clone());
                (info.url, String::new())
            }
        }
    };
    {
        let mut ps = app.parties.lock().unwrap();
        if let Some(p) = ps.mine(&c.sub) {
            p.gen += 1;
            p.mode = mode;
            p.map = q.map;
            p.game = Some((url, code, p.gen));
        }
    }
    tracing::info!(leader = %c.name, players = n, "party launch");
    party_reply(&app, &c.sub)
}

// ---------- telemetry ----------
async fn telemetry(State(app): S, ConnectInfo(ip): ConnectInfo<SocketAddr>, h: HeaderMap, raw: String) -> R {
    limit(&app, format!("tel:{}", ip.ip()), 30)?;
    let v: Value = body(&raw)?;
    let kind = v.get("kind").and_then(|k| k.as_str()).unwrap_or("misc").chars().take(24).collect::<String>();
    let account = player(&app, &h).map(|c| c.sub).unwrap_or_default();
    db::insert_telemetry(&app.db.lock().unwrap(), &account, &kind, &raw);
    Ok(Json(json!({ "v": API_VERSION, "ok": true })))
}

async fn telemetry_summary(State(app): S, h: HeaderMap) -> R {
    admin(&app, &h)?;
    Ok(Json(db::telemetry_summary(&app.db.lock().unwrap())))
}

// ---------- moderation ----------
#[derive(Deserialize)]
struct Report {
    #[serde(default)]
    reporter: String,
    target: String,
    reason: String,
    #[serde(default)]
    server: String,
}
async fn report(State(app): S, h: HeaderMap, raw: String) -> R {
    // from a match server (signed) or straight from a signed-in player
    let from_server = server_auth(&app, &h, &raw).is_ok();
    let reporter = if from_server { None } else { Some(player(&app, &h)?) };
    let r: Report = body(&raw)?;
    let who = reporter.map(|c| c.sub).unwrap_or(r.reporter);
    if let Some(ref rp) = Some(who.clone()) {
        limit(&app, format!("rep:{rp}"), 10)?;
    }
    db::insert_report(&app.db.lock().unwrap(), &who, &util::trunc(&r.target, 40), &util::trunc(&r.reason, 200), &util::trunc(&r.server, 40));
    Ok(Json(json!({ "v": API_VERSION, "ok": true })))
}

#[derive(Deserialize)]
struct AcEvent {
    #[serde(default)]
    account: String,
    name: String,
    kind: String,
    value: i64,
    server: String,
}
async fn anticheat(State(app): S, h: HeaderMap, raw: String) -> R {
    server_auth(&app, &h, &raw)?;
    let a: AcEvent = body(&raw)?;
    let db = app.db.lock().unwrap();
    let n = db::insert_anticheat(&db, &a.account, &a.name, &util::trunc(&a.kind, 24), a.value, &a.server);
    // repeated signals open a moderation case for a human to look at; nothing is banned automatically
    if n == 3 {
        db::insert_report(&db, "anticheat", &a.name, &format!("{} signals in 24 h ({})", n, a.kind), &a.server);
    }
    Ok(Json(json!({ "v": API_VERSION, "ok": true, "signals24h": n })))
}

async fn admin_reports(State(app): S, h: HeaderMap) -> R {
    admin(&app, &h)?;
    Ok(Json(db::open_reports(&app.db.lock().unwrap())))
}

#[derive(Deserialize)]
struct Ban {
    name: String,
    minutes: i64,
    #[serde(default)]
    reason: String,
}
async fn admin_ban(State(app): S, h: HeaderMap, raw: String) -> R {
    admin(&app, &h)?;
    let b: Ban = body(&raw)?;
    let until = if b.minutes <= 0 { 0 } else { util::now() + b.minutes * 60 };
    let ok = db::set_ban(&app.db.lock().unwrap(), &b.name, until, &util::trunc(&b.reason, 200));
    if !ok {
        return Err(err(StatusCode::NOT_FOUND, "no such account"));
    }
    tracing::warn!(name = %b.name, minutes = b.minutes, "ban updated");
    Ok(Json(json!({ "v": API_VERSION, "ok": true, "until": until })))
}

async fn health(State(app): S) -> R {
    let n = app.servers.lock().await.len();
    Ok(Json(json!({ "v": API_VERSION, "ok": true, "servers": n, "orchestration": app.orch.enabled() })))
}

#[tokio::main]
async fn main() {
    tracing_subscriber::fmt().with_env_filter(std::env::var("RUST_LOG").unwrap_or_else(|_| "info".into())).init();
    let secret = std::env::var("SALVO_SECRET").unwrap_or_default();
    if secret.len() < 16 {
        eprintln!("set SALVO_SECRET (at least 16 characters); match servers get the same value with --secret");
        std::process::exit(2);
    }
    let port: u16 = std::env::var("SALVO_PORT").ok().and_then(|p| p.parse().ok()).unwrap_or(8080);
    let db_path = std::env::var("SALVO_DB").unwrap_or_else(|_| "salvo.db".into());
    let conn = db::open(&db_path).expect("open database");
    let app = Arc::new(App {
        db: std::sync::Mutex::new(conn),
        secret: secret.clone(),
        admin_key: std::env::var("SALVO_ADMIN_KEY").unwrap_or_default(),
        servers: AsyncMutex::new(HashMap::new()),
        orch: orchestrator::Orchestrator::from_env(&secret, port),
        limiter: std::sync::Mutex::new(HashMap::new()),
        parties: std::sync::Mutex::new(party::Parties::default()),
    });

    // housekeeping: forget silent servers, stop idle ones this process started
    {
        let app = app.clone();
        tokio::spawn(async move {
            loop {
                tokio::time::sleep(Duration::from_secs(10)).await;
                let now = util::now();
                let mut s = app.servers.lock().await;
                let idle: Vec<String> = s.values().filter(|x| now - x.last_busy.max(x.started) > 300).map(|x| x.id.clone()).collect();
                for id in idle {
                    if app.orch.stop(&id).await {
                        s.remove(&id);
                        tracing::info!(%id, "stopped idle server");
                    }
                }
                s.retain(|_, x| now - x.last_seen < 120 || app.orch.owns(&x.id));
            }
        });
    }

    let api = Router::new()
        .route("/v1/health", get(health))
        .route("/v1/auth/register", post(register))
        .route("/v1/auth/login", post(login))
        .route("/v1/me", get(me))
        .route("/v1/progression", get(progression))
        .route("/v1/matches", post(match_result))
        .route("/v1/scriptdata/get", post(script_data_get))
        .route("/v1/scriptdata/put", post(script_data_put))
        .route("/v1/servers", get(list_servers))
        .route("/v1/servers/heartbeat", post(heartbeat))
        .route("/v1/matchmake", post(matchmake))
        .route("/v1/private", post(private_create))
        .route("/v1/private/join", post(private_join))
        .route("/v1/party", get(party_get).post(party_create))
        .route("/v1/party/join", post(party_join))
        .route("/v1/party/leave", post(party_leave))
        .route("/v1/party/ready", post(party_ready))
        .route("/v1/party/launch", post(party_launch))
        .route("/v1/showcase", get(showcase_list).post(showcase_post))
        .route("/v1/showcase/like", post(showcase_like))
        .route("/v1/showcase/report", post(showcase_report))
        .route("/v1/showcase/delete", post(showcase_delete))
        .route("/v1/ranked", get(ranked_me))
        .route("/v1/leaderboard", get(leaderboard))
        .route("/v1/telemetry", post(telemetry))
        .route("/v1/reports", post(report))
        .route("/v1/anticheat", post(anticheat))
        .route("/v1/admin/reports", get(admin_reports))
        .route("/v1/admin/ban", post(admin_ban))
        .route("/v1/admin/telemetry", get(telemetry_summary))
        .layer(RequestBodyLimitLayer::new(64 * 1024))
        .layer(CorsLayer::permissive())
        .with_state(app.clone());

    let listener = tokio::net::TcpListener::bind(("0.0.0.0", port)).await.expect("bind");
    tracing::info!(port, "Salvo services listening (interface v{API_VERSION})");
    axum::serve(listener, api.into_make_service_with_connect_info::<SocketAddr>())
        .with_graceful_shutdown(async {
            let mut term = tokio::signal::unix::signal(tokio::signal::unix::SignalKind::terminate()).expect("signal");
            tokio::select! { _ = tokio::signal::ctrl_c() => {}, _ = term.recv() => {} }
        })
        .await
        .unwrap();
    app.orch.stop_all().await;
    tracing::info!("stopped");
}
