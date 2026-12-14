//! Persistence (SQLite). Schema changes go through `MIGRATIONS`, applied in order and recorded in `user_version`.
use rusqlite::{params, Connection, OptionalExtension};
use serde_json::{json, Value};

const MIGRATIONS: &[&str] = &[
    // 1: accounts, progression, matches
    "CREATE TABLE accounts (id TEXT PRIMARY KEY, name TEXT NOT NULL UNIQUE COLLATE NOCASE, pass TEXT NOT NULL, created INTEGER NOT NULL,
        banned_until INTEGER NOT NULL DEFAULT 0, ban_reason TEXT NOT NULL DEFAULT '');
     CREATE TABLE progression (account TEXT PRIMARY KEY REFERENCES accounts(id), xp INTEGER NOT NULL DEFAULT 0, matches INTEGER NOT NULL DEFAULT 0,
        wins INTEGER NOT NULL DEFAULT 0, kills INTEGER NOT NULL DEFAULT 0, deaths INTEGER NOT NULL DEFAULT 0, score INTEGER NOT NULL DEFAULT 0,
        heads INTEGER NOT NULL DEFAULT 0, seconds INTEGER NOT NULL DEFAULT 0);
     CREATE TABLE matches (id INTEGER PRIMARY KEY, server TEXT, number INTEGER, mode INTEGER, map INTEGER, seed INTEGER, duration INTEGER, at INTEGER, raw TEXT);
     CREATE TABLE match_players (match_id INTEGER REFERENCES matches(id), account TEXT, name TEXT, kills INTEGER, deaths INTEGER, score INTEGER, won INTEGER, xp INTEGER);",
    // 2: telemetry and moderation
    "CREATE TABLE telemetry (id INTEGER PRIMARY KEY, at INTEGER, account TEXT, kind TEXT, raw TEXT);
     CREATE INDEX telemetry_at ON telemetry(at);
     CREATE TABLE reports (id INTEGER PRIMARY KEY, at INTEGER, reporter TEXT, target TEXT, reason TEXT, server TEXT, status TEXT NOT NULL DEFAULT 'open');
     CREATE TABLE anticheat (id INTEGER PRIMARY KEY, at INTEGER, account TEXT, name TEXT, kind TEXT, value INTEGER, server TEXT);
     CREATE INDEX anticheat_name ON anticheat(name, at);",
    // 3: skill rating for matchmaking
    "ALTER TABLE progression ADD COLUMN rating REAL NOT NULL DEFAULT 1000;
     ALTER TABLE progression ADD COLUMN rated INTEGER NOT NULL DEFAULT 0;",
    // 4: community showcase: shared emblems, paint jobs and builds, with likes and reports
    "CREATE TABLE showcase (id INTEGER PRIMARY KEY, kind TEXT NOT NULL, name TEXT NOT NULL, code TEXT NOT NULL, author TEXT NOT NULL REFERENCES accounts(id),
        at INTEGER NOT NULL, likes INTEGER NOT NULL DEFAULT 0, reports INTEGER NOT NULL DEFAULT 0, hidden INTEGER NOT NULL DEFAULT 0);
     CREATE INDEX showcase_kind ON showcase(kind, hidden, likes);
     CREATE TABLE showcase_likes (item INTEGER REFERENCES showcase(id), account TEXT, PRIMARY KEY (item, account));
     CREATE TABLE showcase_reports (item INTEGER REFERENCES showcase(id), account TEXT, PRIMARY KEY (item, account));",
    // 5: ranked play: a visible skill rating that only ranked matches move
    "ALTER TABLE progression ADD COLUMN ranked_sr REAL NOT NULL DEFAULT 1000;
     ALTER TABLE progression ADD COLUMN ranked_n INTEGER NOT NULL DEFAULT 0;
     ALTER TABLE progression ADD COLUMN ranked_wins INTEGER NOT NULL DEFAULT 0;",
    // 6: ranked seasons and abandon penalties
    "ALTER TABLE progression ADD COLUMN ranked_season INTEGER NOT NULL DEFAULT 1;
     ALTER TABLE progression ADD COLUMN ranked_strikes INTEGER NOT NULL DEFAULT 0;
     ALTER TABLE progression ADD COLUMN ranked_lock INTEGER NOT NULL DEFAULT 0;
     ALTER TABLE progression ADD COLUMN ranked_best REAL NOT NULL DEFAULT 0;",
    // 7: what rule scripts save per player (a modifier's weak_map), one JSON blob per account and script
    "CREATE TABLE script_data (account TEXT NOT NULL, store TEXT NOT NULL, data TEXT NOT NULL, at INTEGER NOT NULL, PRIMARY KEY (account, store));",
];

pub fn open(path: &str) -> rusqlite::Result<Connection> {
    let c = Connection::open(path)?;
    c.pragma_update(None, "journal_mode", "WAL")?;
    c.pragma_update(None, "foreign_keys", "ON")?;
    let have: i64 = c.query_row("PRAGMA user_version", [], |r| r.get(0))?;
    for (i, m) in MIGRATIONS.iter().enumerate().skip(have as usize) {
        c.execute_batch(&format!("BEGIN; {m} PRAGMA user_version = {}; COMMIT;", i + 1))?;
        tracing::info!(version = i + 1, "database migrated");
    }
    Ok(c)
}

fn now() -> i64 {
    crate::util::now()
}

pub fn create_account(c: &Connection, id: &str, name: &str, hash: &str) -> rusqlite::Result<()> {
    c.execute("INSERT INTO accounts (id, name, pass, created) VALUES (?1, ?2, ?3, ?4)", params![id, name, hash, now()])?;
    c.execute("INSERT INTO progression (account) VALUES (?1)", params![id])?;
    Ok(())
}
pub fn find_account(c: &Connection, name: &str) -> Option<(String, String, String, i64)> {
    c.query_row("SELECT id, name, pass, banned_until FROM accounts WHERE name = ?1", params![name.trim()], |r| Ok((r.get(0)?, r.get(1)?, r.get(2)?, r.get(3)?)))
        .optional()
        .ok()
        .flatten()
}
pub fn account_exists(c: &Connection, id: &str) -> bool {
    c.query_row("SELECT 1 FROM accounts WHERE id = ?1", params![id], |_| Ok(())).optional().ok().flatten().is_some()
}
pub fn banned_until(c: &Connection, id: &str) -> i64 {
    c.query_row("SELECT banned_until FROM accounts WHERE id = ?1", params![id], |r| r.get(0)).unwrap_or(0)
}
pub fn banned_ids(c: &Connection) -> Vec<String> {
    let mut s = c.prepare("SELECT id FROM accounts WHERE banned_until > ?1").unwrap();
    s.query_map(params![now()], |r| r.get(0)).unwrap().filter_map(Result::ok).collect()
}
pub fn set_ban(c: &Connection, name: &str, until: i64, reason: &str) -> bool {
    c.execute("UPDATE accounts SET banned_until = ?2, ban_reason = ?3 WHERE name = ?1", params![name, until, reason]).unwrap_or(0) > 0
}

#[derive(Default)]
pub struct Prog {
    pub xp: i64,
    pub matches: i64,
    pub wins: i64,
    pub kills: i64,
    pub deaths: i64,
    pub score: i64,
    pub heads: i64,
    pub seconds: i64,
}
pub fn progression(c: &Connection, id: &str) -> Prog {
    c.query_row("SELECT xp, matches, wins, kills, deaths, score, heads, seconds FROM progression WHERE account = ?1", params![id], |r| {
        Ok(Prog { xp: r.get(0)?, matches: r.get(1)?, wins: r.get(2)?, kills: r.get(3)?, deaths: r.get(4)?, score: r.get(5)?, heads: r.get(6)?, seconds: r.get(7)? })
    })
    .unwrap_or_default()
}
#[allow(clippy::too_many_arguments)]
pub fn add_progress(c: &Connection, id: &str, xp: i64, won: bool, kills: i64, deaths: i64, score: i64, heads: i64, secs: i64) {
    let _ = c.execute(
        "UPDATE progression SET xp = xp + ?2, matches = matches + 1, wins = wins + ?3, kills = kills + ?4, deaths = deaths + ?5, score = score + ?6, heads = heads + ?7, seconds = seconds + ?8 WHERE account = ?1",
        params![id, xp, won as i64, kills, deaths, score, heads, secs],
    );
}
#[allow(clippy::too_many_arguments)]
pub fn insert_match(c: &Connection, server: &str, number: i64, mode: i64, map: i64, seed: i64, duration: i64, raw: &str) -> i64 {
    let _ = c.execute(
        "INSERT INTO matches (server, number, mode, map, seed, duration, at, raw) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8)",
        params![server, number, mode, map, seed, duration, now(), raw],
    );
    c.last_insert_rowid()
}
#[allow(clippy::too_many_arguments)]
pub fn insert_match_player(c: &Connection, mid: i64, account: &str, name: &str, kills: i64, deaths: i64, score: i64, won: bool, xp: i64) {
    let _ = c.execute(
        "INSERT INTO match_players (match_id, account, name, kills, deaths, score, won, xp) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8)",
        params![mid, account, name, kills, deaths, score, won as i64, xp],
    );
}

pub fn insert_telemetry(c: &Connection, account: &str, kind: &str, raw: &str) {
    let _ = c.execute("INSERT INTO telemetry (at, account, kind, raw) VALUES (?1, ?2, ?3, ?4)", params![now(), account, kind, raw]);
    // keep a rolling 30 days
    let _ = c.execute("DELETE FROM telemetry WHERE at < ?1", params![now() - 30 * 86400]);
}
/// Frame-time percentiles and GPU counters across recent sessions, split by graphics level and input type.
pub fn telemetry_summary(c: &Connection) -> Value {
    let mut s = c
        .prepare(
            "SELECT json_extract(raw,'$.gfx'), json_extract(raw,'$.touch'), COUNT(*), AVG(json_extract(raw,'$.p50')), AVG(json_extract(raw,'$.p95')),
                    AVG(json_extract(raw,'$.p99')), AVG(json_extract(raw,'$.calls')), AVG(json_extract(raw,'$.tris')), AVG(json_extract(raw,'$.rtt'))
             FROM telemetry WHERE at > ?1 GROUP BY 1, 2 ORDER BY 1, 2",
        )
        .unwrap();
    let rows: Vec<Value> = s
        .query_map(params![now() - 7 * 86400], |r| {
            Ok(json!({ "gfx": r.get::<_, Option<i64>>(0)?, "touch": r.get::<_, Option<i64>>(1)?, "sessions": r.get::<_, i64>(2)?,
                "p50": r.get::<_, Option<f64>>(3)?, "p95": r.get::<_, Option<f64>>(4)?, "p99": r.get::<_, Option<f64>>(5)?,
                "draws": r.get::<_, Option<f64>>(6)?, "tris": r.get::<_, Option<f64>>(7)?, "rtt": r.get::<_, Option<f64>>(8)? }))
        })
        .unwrap()
        .filter_map(Result::ok)
        .collect();
    json!({ "v": 1, "days": 7, "groups": rows })
}

pub fn insert_report(c: &Connection, reporter: &str, target: &str, reason: &str, server: &str) {
    let _ = c.execute("INSERT INTO reports (at, reporter, target, reason, server) VALUES (?1, ?2, ?3, ?4, ?5)", params![now(), reporter, target, reason, server]);
}
pub fn open_reports(c: &Connection) -> Value {
    let mut s = c.prepare("SELECT id, at, reporter, target, reason, server FROM reports WHERE status = 'open' ORDER BY at DESC LIMIT 200").unwrap();
    let rows: Vec<Value> = s
        .query_map([], |r| {
            Ok(json!({ "id": r.get::<_, i64>(0)?, "at": r.get::<_, i64>(1)?, "reporter": r.get::<_, String>(2)?, "target": r.get::<_, String>(3)?, "reason": r.get::<_, String>(4)?, "server": r.get::<_, String>(5)? }))
        })
        .unwrap()
        .filter_map(Result::ok)
        .collect();
    json!({ "v": 1, "reports": rows })
}
/// Records a signal and returns how many this player has had in the last 24 h.
pub fn insert_anticheat(c: &Connection, account: &str, name: &str, kind: &str, value: i64, server: &str) -> i64 {
    let _ = c.execute("INSERT INTO anticheat (at, account, name, kind, value, server) VALUES (?1, ?2, ?3, ?4, ?5, ?6)", params![now(), account, name, kind, value, server]);
    c.query_row("SELECT COUNT(*) FROM anticheat WHERE name = ?1 AND at > ?2", params![name, now() - 86400], |r| r.get(0)).unwrap_or(0)
}

pub fn rating(c: &Connection, id: &str) -> (f64, i64) {
    c.query_row("SELECT rating, rated FROM progression WHERE account = ?1", params![id], |r| Ok((r.get(0)?, r.get(1)?))).unwrap_or((1000.0, 0))
}
pub fn set_rating(c: &Connection, id: &str, r: f64) {
    let _ = c.execute("UPDATE progression SET rating = ?2, rated = rated + 1 WHERE account = ?1", params![id, r]);
}

// ---------- community showcase ----------
pub fn showcase_count_by(c: &Connection, author: &str) -> i64 {
    c.query_row("SELECT COUNT(*) FROM showcase WHERE author = ?1 AND hidden = 0", params![author], |r| r.get(0)).unwrap_or(0)
}
pub fn showcase_insert(c: &Connection, kind: &str, name: &str, code: &str, author: &str) -> i64 {
    c.execute("INSERT INTO showcase (kind, name, code, author, at) VALUES (?1, ?2, ?3, ?4, ?5)", params![kind, name, code, author, now()]).ok();
    c.last_insert_rowid()
}
/// One page of items: `sort` is "top" (likes, then newest) or "new"; `q` filters on the name; `me` marks what I liked.
pub fn showcase_list(c: &Connection, kind: &str, sort: &str, q: &str, me: &str, offset: i64) -> Value {
    let order = if sort == "new" { "s.at DESC" } else { "s.likes DESC, s.at DESC" };
    let sql = format!(
        "SELECT s.id, s.kind, s.name, s.code, a.name, s.likes, s.at, EXISTS(SELECT 1 FROM showcase_likes l WHERE l.item = s.id AND l.account = ?3), s.author = ?3
         FROM showcase s JOIN accounts a ON a.id = s.author
         WHERE s.hidden = 0 AND (?1 = '' OR s.kind = ?1) AND (?2 = '' OR s.name LIKE '%' || ?2 || '%' ESCAPE '\\')
         ORDER BY {order} LIMIT 24 OFFSET ?4"
    );
    let mut st = c.prepare(&sql).unwrap();
    let qq = q.replace('\\', "\\\\").replace('%', "\\%").replace('_', "\\_");
    let rows = st
        .query_map(params![kind, qq, me, offset], |r| {
            Ok(json!({ "id": r.get::<_, i64>(0)?, "kind": r.get::<_, String>(1)?, "name": r.get::<_, String>(2)?, "code": r.get::<_, String>(3)?,
                "author": r.get::<_, String>(4)?, "likes": r.get::<_, i64>(5)?, "at": r.get::<_, i64>(6)?, "liked": r.get::<_, bool>(7)?, "mine": r.get::<_, bool>(8)? }))
        })
        .unwrap()
        .filter_map(Result::ok)
        .collect::<Vec<_>>();
    json!(rows)
}
/// Toggles my like; returns (liked now, new count), or None for a missing item.
pub fn showcase_like(c: &Connection, item: i64, me: &str) -> Option<(bool, i64)> {
    let exists: bool = c.query_row("SELECT 1 FROM showcase WHERE id = ?1 AND hidden = 0", params![item], |_| Ok(true)).optional().ok().flatten().unwrap_or(false);
    if !exists {
        return None;
    }
    let had = c.execute("DELETE FROM showcase_likes WHERE item = ?1 AND account = ?2", params![item, me]).unwrap_or(0) > 0;
    if !had {
        c.execute("INSERT INTO showcase_likes (item, account) VALUES (?1, ?2)", params![item, me]).ok();
    }
    c.execute("UPDATE showcase SET likes = (SELECT COUNT(*) FROM showcase_likes WHERE item = ?1) WHERE id = ?1", params![item]).ok();
    let n: i64 = c.query_row("SELECT likes FROM showcase WHERE id = ?1", params![item], |r| r.get(0)).unwrap_or(0);
    Some((!had, n))
}
/// A report from a distinct account; three hide the item until a moderator looks.
pub fn showcase_report(c: &Connection, item: i64, me: &str) -> bool {
    if c.execute("INSERT OR IGNORE INTO showcase_reports (item, account) VALUES (?1, ?2)", params![item, me]).unwrap_or(0) == 0 {
        return false;
    }
    c.execute("UPDATE showcase SET reports = reports + 1, hidden = CASE WHEN reports + 1 >= 3 THEN 1 ELSE hidden END WHERE id = ?1", params![item]).ok();
    true
}
pub fn showcase_delete(c: &Connection, item: i64, author: Option<&str>) -> bool {
    match author {
        Some(a) => c.execute("UPDATE showcase SET hidden = 2 WHERE id = ?1 AND author = ?2", params![item, a]).unwrap_or(0) > 0,
        None => c.execute("UPDATE showcase SET hidden = 2 WHERE id = ?1", params![item]).unwrap_or(0) > 0,
    }
}

// ---------- ranked ----------
/// A player's ranked record for `season`. A record from an earlier season is carried over softly the first time it
/// is read: SR moves halfway back toward 1000, placements start again, the season's wins reset; the best SR is kept.
pub fn ranked_for(c: &Connection, id: &str, season: i64) -> (f64, i64, i64) {
    let row: Option<(f64, i64, i64, i64)> = c.query_row("SELECT ranked_sr, ranked_n, ranked_wins, ranked_season FROM progression WHERE account = ?1", params![id], |r| Ok((r.get(0)?, r.get(1)?, r.get(2)?, r.get(3)?))).optional().ok().flatten();
    let Some((sr, n, w, s)) = row else { return (1000.0, 0, 0) };
    if s >= season {
        return (sr, n, w);
    }
    let carried = 1000.0 + (sr - 1000.0) * 0.5;
    let _ = c.execute("UPDATE progression SET ranked_best = MAX(ranked_best, ranked_sr), ranked_sr = ?2, ranked_n = 0, ranked_wins = 0, ranked_season = ?3 WHERE account = ?1", params![id, carried, season]);
    (carried, 0, 0)
}
pub fn ranked(c: &Connection, id: &str) -> (f64, i64, i64) {
    ranked_for(c, id, crate::season())
}
pub fn set_ranked(c: &Connection, id: &str, sr: f64, won: bool) {
    let _ = c.execute("UPDATE progression SET ranked_sr = ?2, ranked_n = ranked_n + 1, ranked_wins = ranked_wins + ?3, ranked_best = MAX(ranked_best, ?2) WHERE account = ?1", params![id, sr, won as i64]);
}
/// Abandoning a ranked match: a strike, and a queue lock that grows with repeat strikes (5, 15, 30, 60 minutes).
/// Strikes wear off: each completed ranked match removes one.
pub fn ranked_abandon(c: &Connection, id: &str) -> i64 {
    let strikes: i64 = c.query_row("SELECT ranked_strikes FROM progression WHERE account = ?1", params![id], |r| r.get(0)).unwrap_or(0) + 1;
    let mins = [5, 15, 30, 60][(strikes.clamp(1, 4) - 1) as usize];
    let _ = c.execute("UPDATE progression SET ranked_strikes = ?2, ranked_lock = ?3 WHERE account = ?1", params![id, strikes, now() + mins * 60]);
    mins
}
pub fn ranked_completed(c: &Connection, id: &str) {
    let _ = c.execute("UPDATE progression SET ranked_strikes = MAX(0, ranked_strikes - 1) WHERE account = ?1", params![id]);
}
pub fn ranked_lock(c: &Connection, id: &str) -> (i64, i64) {
    c.query_row("SELECT ranked_lock, ranked_strikes FROM progression WHERE account = ?1", params![id], |r| Ok((r.get(0)?, r.get(1)?))).unwrap_or((0, 0))
}
pub fn ranked_best(c: &Connection, id: &str) -> f64 {
    c.query_row("SELECT ranked_best FROM progression WHERE account = ?1", params![id], |r| r.get(0)).unwrap_or(0.0)
}
/// The top of this season's ladder: players who have finished their placement matches.
pub fn leaderboard(c: &Connection, placed: i64) -> Vec<(String, f64, i64, i64)> {
    let mut s = c.prepare("SELECT a.name, p.ranked_sr, p.ranked_n, p.ranked_wins FROM progression p JOIN accounts a ON a.id = p.account WHERE p.ranked_n >= ?1 AND p.ranked_season = ?3 AND a.banned_until <= ?2 ORDER BY p.ranked_sr DESC LIMIT 50").unwrap();
    s.query_map(params![placed, now(), crate::season()], |r| Ok((r.get(0)?, r.get(1)?, r.get(2)?, r.get(3)?))).unwrap().filter_map(Result::ok).collect()
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn ranked_season_carry_and_abandon() {
        let c = open(":memory:").unwrap();
        create_account(&c, "a", "Alpha", "x").unwrap();
        for _ in 0..6 { set_ranked(&c, "a", 1400.0, true); }
        assert_eq!(ranked_for(&c, "a", 1), (1400.0, 6, 6));
        // a new season: halfway back to 1000, placements again, best kept
        let (sr, n, w) = ranked_for(&c, "a", 2);
        assert!((sr - 1200.0).abs() < 1e-9 && n == 0 && w == 0);
        assert_eq!(ranked_best(&c, "a"), 1400.0);
        assert_eq!(ranked_for(&c, "a", 2).0, 1200.0); // carried once only
        // abandons: escalating locks, worn off by completed matches
        assert_eq!(ranked_abandon(&c, "a"), 5);
        assert_eq!(ranked_abandon(&c, "a"), 15);
        assert!(ranked_lock(&c, "a").0 > now() + 14 * 60);
        ranked_completed(&c, "a");
        assert_eq!(ranked_lock(&c, "a").1, 1);
    }
}

/// Saved script data for some accounts under one store (a modifier's name): account → JSON text.
pub fn script_data_get(c: &Connection, store: &str, accounts: &[String]) -> Vec<(String, String)> {
    let mut out = vec![];
    let mut st = match c.prepare("SELECT data FROM script_data WHERE account = ?1 AND store = ?2") { Ok(s) => s, Err(_) => return out };
    for a in accounts {
        if let Ok(d) = st.query_row(params![a, store], |r| r.get::<_, String>(0)) {
            out.push((a.clone(), d));
        }
    }
    out
}
pub fn script_data_put(c: &Connection, store: &str, account: &str, data: &str) {
    c.execute(
        "INSERT INTO script_data (account, store, data, at) VALUES (?1, ?2, ?3, ?4) ON CONFLICT(account, store) DO UPDATE SET data = excluded.data, at = excluded.at",
        params![account, store, data, now()],
    )
    .ok();
}
