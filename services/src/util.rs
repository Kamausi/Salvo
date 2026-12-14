//! Tokens, password hashing, names and small helpers.
use argon2::{
    password_hash::{rand_core::OsRng, PasswordHash, PasswordHasher, PasswordVerifier, SaltString},
    Argon2,
};
use base64::{engine::general_purpose::URL_SAFE_NO_PAD, Engine};
use hmac::{Hmac, Mac};
use rand::Rng;
use serde::{Deserialize, Serialize};
use sha2::Sha256;

type HmacSha256 = Hmac<Sha256>;
pub const TOKEN_HOURS: i64 = 12;

pub fn now() -> i64 {
    std::time::SystemTime::now().duration_since(std::time::UNIX_EPOCH).map(|d| d.as_secs() as i64).unwrap_or(0)
}

pub fn mac_hex(secret: &str, msg: &[u8]) -> String {
    let mut m = HmacSha256::new_from_slice(secret.as_bytes()).expect("hmac key");
    m.update(msg);
    hex::encode(m.finalize().into_bytes())
}
pub fn ct_eq(a: &[u8], b: &[u8]) -> bool {
    if a.len() != b.len() {
        return false;
    }
    a.iter().zip(b).fold(0u8, |d, (x, y)| d | (x ^ y)) == 0
}
pub fn verify_mac(secret: &str, msg: &[u8], sig_hex: &str) -> bool {
    ct_eq(mac_hex(secret, msg).as_bytes(), sig_hex.as_bytes())
}

#[derive(Serialize, Deserialize, Clone)]
pub struct Claims {
    pub v: i64,
    pub sub: String,
    pub name: String,
    pub exp: i64,
}
/// `base64url(payload) "." hex(HMAC-SHA256(secret, base64url(payload)))` — the C++ match server checks the same thing.
pub fn issue_token(secret: &str, sub: &str, name: &str) -> String {
    let c = Claims { v: 1, sub: sub.into(), name: name.into(), exp: now() + TOKEN_HOURS * 3600 };
    let body = URL_SAFE_NO_PAD.encode(serde_json::to_vec(&c).unwrap());
    let sig = mac_hex(secret, body.as_bytes());
    format!("{body}.{sig}")
}
pub fn verify_token(secret: &str, tok: &str) -> Option<Claims> {
    let (body, sig) = tok.split_once('.')?;
    if !verify_mac(secret, body.as_bytes(), sig) {
        return None;
    }
    let c: Claims = serde_json::from_slice(&URL_SAFE_NO_PAD.decode(body).ok()?).ok()?;
    (c.v == 1 && c.exp > now()).then_some(c)
}

pub fn hash_password(pw: &str) -> Result<String, argon2::password_hash::Error> {
    let salt = SaltString::generate(&mut OsRng);
    Ok(Argon2::default().hash_password(pw.as_bytes(), &salt)?.to_string())
}
pub fn check_password(pw: &str, hash: &str) -> bool {
    PasswordHash::new(hash).map(|h| Argon2::default().verify_password(pw.as_bytes(), &h).is_ok()).unwrap_or(false)
}

const RESERVED: &[&str] = &["admin", "administrator", "moderator", "mod", "salvo", "server", "system", "anticheat", "you"];
/// Display names: 2-16 of letters, digits, space, - and _, not a reserved word.
pub fn clean_name(n: &str) -> Option<String> {
    let t = n.trim();
    let ok = (2..=16).contains(&t.chars().count()) && t.chars().all(|c| c.is_alphanumeric() || c == ' ' || c == '-' || c == '_');
    if !ok || RESERVED.contains(&t.to_lowercase().as_str()) {
        return None;
    }
    Some(t.split_whitespace().collect::<Vec<_>>().join(" "))
}

pub fn new_id() -> String {
    let b: [u8; 12] = rand::thread_rng().gen();
    hex::encode(b)
}
/// Private match codes avoid look-alike characters.
pub fn match_code() -> String {
    const A: &[u8] = b"ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
    let mut r = rand::thread_rng();
    (0..6).map(|_| A[r.gen_range(0..A.len())] as char).collect()
}
pub fn trunc(s: &str, n: usize) -> String {
    s.chars().take(n).collect()
}

/// Same curve as the browser client: 1000 + 250·(L−1) XP per level, cap 55.
pub fn level_of(mut xp: i64) -> i64 {
    let mut l = 1;
    while l < 55 && xp >= 1000 + 250 * (l - 1) {
        xp -= 1000 + 250 * (l - 1);
        l += 1;
    }
    l
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn token_roundtrip_and_tamper() {
        let t = issue_token("0123456789abcdef!", "abc", "Rook");
        assert_eq!(verify_token("0123456789abcdef!", &t).unwrap().name, "Rook");
        assert!(verify_token("another-secret-xx", &t).is_none());
        let mut bad = t.clone();
        bad.replace_range(0..1, if &t[0..1] == "e" { "f" } else { "e" });
        assert!(verify_token("0123456789abcdef!", &bad).is_none());
    }
    #[test]
    fn names() {
        assert_eq!(clean_name("  Rook  7 ").as_deref(), Some("Rook 7"));
        assert!(clean_name("a").is_none());
        assert!(clean_name("<script>").is_none());
        assert!(clean_name("Admin").is_none());
    }
    #[test]
    fn levels_match_client() {
        assert_eq!(level_of(0), 1);
        assert_eq!(level_of(999), 1);
        assert_eq!(level_of(1000), 2);
        assert_eq!(level_of(1000 + 1250), 3);
    }
    #[test]
    fn passwords() {
        let h = hash_password("correct horse").unwrap();
        assert!(check_password("correct horse", &h));
        assert!(!check_password("wrong", &h));
    }
}
