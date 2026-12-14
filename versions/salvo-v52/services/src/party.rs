//! Parties: a few signed-in players who queue together.
//!
//! A party lives in memory only (it is gone if the services restart, like a console party). Members poll
//! `GET /v1/party` every couple of seconds; the poll doubles as a heartbeat, so a member who closes the tab
//! drops out after `STALE` seconds and the next member becomes leader. When the leader launches, the party
//! records one match (url + code + a generation number); every member's next poll sees it and connects.

use crate::util;
use serde_json::{json, Value};
use std::collections::HashMap;

pub const MAX_MEMBERS: usize = 6;
const STALE: i64 = 20;

#[derive(Clone)]
pub struct Member {
    pub sub: String,
    pub name: String,
    pub ready: bool,
    pub seen: i64,
}

#[derive(Clone)]
pub struct Party {
    pub code: String,
    pub members: Vec<Member>, // members[0] leads
    pub mode: i64,
    pub map: i64,
    pub game: Option<(String, String, u32)>, // url, match code, generation
    pub gen: u32,
}

#[derive(Default)]
pub struct Parties {
    pub by_code: HashMap<String, Party>,
    pub of: HashMap<String, String>, // account → party code
}

impl Parties {
    /// Drop members that stopped polling, promote a new leader, delete empty parties.
    pub fn sweep(&mut self) {
        let now = util::now();
        let mut gone = vec![];
        for p in self.by_code.values_mut() {
            p.members.retain(|m| {
                let keep = now - m.seen <= STALE;
                if !keep {
                    gone.push(m.sub.clone());
                }
                keep
            });
        }
        for s in gone {
            self.of.remove(&s);
        }
        self.by_code.retain(|_, p| !p.members.is_empty());
    }

    pub fn leave(&mut self, sub: &str) {
        if let Some(code) = self.of.remove(sub) {
            if let Some(p) = self.by_code.get_mut(&code) {
                p.members.retain(|m| m.sub != sub);
                if p.members.is_empty() {
                    self.by_code.remove(&code);
                }
            }
        }
    }

    pub fn create(&mut self, sub: &str, name: &str) -> String {
        self.leave(sub);
        let mut code = util::match_code();
        while self.by_code.contains_key(&code) {
            code = util::match_code();
        }
        let p = Party {
            code: code.clone(),
            members: vec![Member { sub: sub.into(), name: name.into(), ready: true, seen: util::now() }],
            mode: 0,
            map: -1,
            game: None,
            gen: 0,
        };
        self.by_code.insert(code.clone(), p);
        self.of.insert(sub.into(), code.clone());
        code
    }

    pub fn join(&mut self, sub: &str, name: &str, code: &str) -> Result<(), &'static str> {
        self.sweep();
        if self.of.get(sub).map(|c| c == code).unwrap_or(false) {
            return Ok(());
        }
        let full = match self.by_code.get(code) {
            None => return Err("no party with that code"),
            Some(p) => p.members.len() >= MAX_MEMBERS,
        };
        if full {
            return Err("that party is full");
        }
        self.leave(sub);
        let p = self.by_code.get_mut(code).unwrap();
        p.members.push(Member { sub: sub.into(), name: name.into(), ready: false, seen: util::now() });
        self.of.insert(sub.into(), code.into());
        Ok(())
    }

    pub fn mine(&mut self, sub: &str) -> Option<&mut Party> {
        let code = self.of.get(sub)?.clone();
        self.by_code.get_mut(&code)
    }

    pub fn view(p: &Party, me: &str) -> Value {
        json!({
            "code": p.code,
            "leader": p.members.first().map(|m| m.sub == me).unwrap_or(false),
            "mode": p.mode,
            "map": p.map,
            "members": p.members.iter().enumerate().map(|(i, m)| json!({ "name": m.name, "ready": m.ready || i == 0, "lead": i == 0, "me": m.sub == me })).collect::<Vec<_>>(),
            "game": p.game.as_ref().map(|(u, c, g)| json!({ "url": u, "code": c, "gen": g })),
        })
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn party_flow() {
        let mut ps = Parties::default();
        let code = ps.create("a", "Alpha");
        assert!(ps.join("b", "Bravo", &code).is_ok());
        assert!(ps.join("c", "Charlie", "NOPE").is_err());
        assert_eq!(ps.mine("b").unwrap().members.len(), 2);
        // the leader leaves: Bravo leads
        ps.leave("a");
        let p = ps.mine("b").unwrap();
        assert_eq!(p.members[0].name, "Bravo");
        let v = Parties::view(p, "b");
        assert_eq!(v["leader"], true);
        // a member who stops polling is swept
        ps.mine("b").unwrap().members[0].seen -= 60;
        ps.sweep();
        assert!(ps.mine("b").is_none());
        assert!(ps.by_code.is_empty());
        // full parties refuse
        let code = ps.create("l", "Lead");
        for k in 0..MAX_MEMBERS - 1 {
            assert!(ps.join(&format!("m{k}"), "M", &code).is_ok());
        }
        assert!(ps.join("x", "X", &code).is_err());
    }
}
