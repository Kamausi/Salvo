// Services + match servers end to end: accounts, matchmaking spawn, private codes, signed tokens,
// authoritative match results -> progression, telemetry, reports, bans propagated through heartbeats.
import { spawn } from 'node:child_process';
import { rmSync } from 'node:fs';
const SECRET = 'test-secret-0123456789', SVC = 'http://127.0.0.1:8099', ADMIN = 'adm-key';
rmSync('/tmp/salvo-e2e.db', { force: true }); rmSync('/tmp/salvo-e2e.db-wal', { force: true });
const svc = spawn('./services/target/release/salvo-services', [], { env: { ...process.env, SALVO_SECRET: SECRET, SALVO_PORT: '8099', SALVO_DB: '/tmp/salvo-e2e.db', SALVO_ADMIN_KEY: ADMIN, SALVO_SERVER_BIN: './server/match_server', SALVO_PORTS: '7790-7795', RUST_LOG: 'warn' }, stdio: ['ignore', 'inherit', 'inherit'] });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
await sleep(600);
const call = async (path, body, tok, hdr = {}) => { const r = await fetch(SVC + path, { method: body ? 'POST' : 'GET', headers: { 'Content-Type': 'application/json', ...(tok ? { Authorization: 'Bearer ' + tok } : {}), ...hdr }, body: body ? JSON.stringify({ v: 1, ...body }) : undefined }); return { s: r.status, j: await r.json().catch(() => null) }; };
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) process.exitCode = 1; };

const a = await call('/v1/auth/register', { name: 'Rook', password: 'hunter22hunter' });
ok(a.s === 200 && a.j.token, 'register');
ok((await call('/v1/auth/register', { name: 'rook', password: 'hunter22hunter' })).s === 409, 'duplicate name refused (case-insensitive)');
ok((await call('/v1/auth/login', { name: 'Rook', password: 'nope-nope-nope' })).s === 401, 'wrong password refused');
const b = await call('/v1/auth/register', { name: 'Vex', password: 'correcthorse1' });
const tA = a.j.token, tB = b.j.token;
ok((await call('/v1/auth/login', { name: 'Rook', password: 'hunter22hunter' })).s === 200, 'login');
ok((await call('/v1/auth/register', { v: 2, name: 'Zed', password: 'xxxxxxxxxx' })).s === 426, 'other interface version gets 426');
ok((await call('/v1/matches', { match: 1, mode: 0, map: 0, seed: 1, duration: 60, players: [{ account: a.j.account.id, name: 'Rook', kills: 99, deaths: 0, score: 99999, won: true, seconds: 60 }] })).s === 401, 'unsigned match result refused');

// matchmaking starts a server when none fits
const mm = await call('/v1/matchmake', { mode: 0 });
ok(mm.s === 200 && /^ws:\/\//.test(mm.j.url), 'matchmake spawns a server: ' + (mm.j && mm.j.url));
const pv = await call('/v1/private', { mode: 1, map: 0 }, tA);
ok(pv.s === 200 && /^[A-Z2-9]{6}$/.test(pv.j.code), 'private match code ' + (pv.j && pv.j.code));
await sleep(6000); // first heartbeat
const pj = await call('/v1/private/join', { code: pv.j.code });
ok(pj.s === 200 && pj.j.url === pv.j.url, 'join by code resolves to the private server');

function join(url, tok, code, name) {
  return new Promise((res) => {
    const ws = new WebSocket(url); ws.binaryType = 'arraybuffer'; const st = { ws, snaps: 0, kicked: null, welcome: null };
    ws.onopen = () => ws.send(JSON.stringify({ t: 'hello', proto: 2, name, token: tok, code, cls: {} }));
    ws.onmessage = (m) => { if (typeof m.data !== 'string') { st.snaps++; return; } const j = JSON.parse(m.data); if (j.t === 'welcome') { st.welcome = j; res(st); } if (j.t === 'kick') { st.kicked = j.why; res(st); } };
    ws.onclose = () => res(st);
  });
}
const bad = await join(pv.j.url, tA, 'WRONG1', 'x');
ok(bad.kicked && /code/.test(bad.kicked), 'wrong private code refused');
const forged = tA.slice(0, -2) + (tA.endsWith('00') ? '11' : '00');
const p1 = await join(pv.j.url, tA, pv.j.code, 'ignored');
ok(p1.welcome && p1.welcome.slot >= 0, 'signed-in player joins private match');
const keep = setInterval(() => { if (p1.ws.readyState === 1) p1.ws.send(JSON.stringify({ t: 'ping', c: 0, rtt: 30 })); }, 3000);

// a short public match posts results to progression
const m = spawn('./server/match_server', ['--port', '7796', '--time', '1', '--lim', '20', '--team', '2', '--services', SVC, '--secret', SECRET, '--id', 'quick'], { stdio: ['ignore', 'ignore', 'inherit'] });
await sleep(400);
const q1 = await join('ws://127.0.0.1:7796', tB, '', 'ignored');
ok(q1.welcome, 'player joins the timed server');
const roster = await new Promise((r) => { q1.ws.addEventListener('message', (e) => { if (typeof e.data === 'string' && JSON.parse(e.data).t === 'roster') r(JSON.parse(e.data).names); }); setTimeout(() => r(null), 2000); q1.ws.send(JSON.stringify({ t: 'ping', c: 0, rtt: 40 })); });
const fake = await join('ws://127.0.0.1:7796', forged, '', 'Forger');
ok(fake.welcome, 'forged token falls back to guest (no account credit)');
const iv = setInterval(() => { for (const c of [q1, fake]) { const buf = new ArrayBuffer(19), dv = new DataView(buf); dv.setUint8(0, 1); c.seq = (c.seq || 0) + 1; dv.setUint32(1, c.seq, true); dv.setInt16(9, 32767, true); dv.setInt16(15, 4, true); if (c.ws.readyState === 1) c.ws.send(buf); } }, 16);
console.log('waiting for the 1-minute match to end…');
await sleep(66000);
clearInterval(iv);
await sleep(1500);
const prog = await call('/v1/progression', null, tB);
ok(prog.s === 200 && prog.j.matches === 1 && prog.j.xp > 0, `progression credited by the server: ${JSON.stringify(prog.j)}`);
const progA = await call('/v1/progression', null, tA);
ok(progA.j.matches === 0, 'player not in that match got nothing');

ok((await call('/v1/telemetry', { kind: 'match', gfx: 2, touch: 0, p50: 8.3, p95: 12.1, p99: 16.9, calls: 140, tris: 380000, rtt: 40 }, tB)).s === 200, 'telemetry accepted');
ok((await call('/v1/admin/telemetry', null, null, { 'X-Admin-Key': ADMIN })).j.groups.length >= 1, 'telemetry summary');
ok((await call('/v1/reports', { target: 'Forger', reason: 'Cheating' }, tA)).s === 200, 'player report filed');
ok((await call('/v1/admin/reports', null, null, { 'X-Admin-Key': 'nope' })).s === 401, 'admin endpoints need the key');
ok((await call('/v1/admin/reports', null, null, { 'X-Admin-Key': ADMIN })).j.reports.length >= 1, 'moderators see reports');

// parties: create, join by code, ready check, the leader launches one match for everyone
{
  const c = await call('/v1/auth/register', { name: 'Wren', password: 'partytime99' }), d = await call('/v1/auth/register', { name: 'Ash', password: 'partytime99' });
  const tC = c.j.token, tD = d.j.token;
  const pc = await call('/v1/party', {}, tC);
  ok(pc.s === 200 && /^[A-Z2-9]{6}$/.test(pc.j.party.code) && pc.j.party.leader, 'party created: ' + (pc.j.party && pc.j.party.code));
  ok((await call('/v1/party/join', { code: 'ZZZZZZ' }, tD)).s === 404, 'joining a missing party is refused');
  const jn = await call('/v1/party/join', { code: pc.j.party.code }, tD);
  ok(jn.s === 200 && jn.j.party.members.length === 2 && !jn.j.party.leader, 'second player joins the party');
  ok((await call('/v1/party/launch', { mode: 0, private: true }, tD)).s === 403, 'only the leader can launch');
  const w = await call('/v1/party/launch', { mode: 0, private: true }, tC);
  ok(w.s === 409 && /Ash/.test(w.j.error), 'launch waits for unready members: ' + (w.j && w.j.error));
  await call('/v1/party/ready', { ready: true }, tD);
  const L = await call('/v1/party/launch', { mode: 1, map: 2, private: true }, tC);
  ok(L.s === 200 && L.j.party.game && L.j.party.game.code, 'leader launches a private party match');
  const seen = await call('/v1/party', null, tD);
  ok(seen.j.party.game && seen.j.party.game.url === L.j.party.game.url && seen.j.party.game.gen === 1, 'the member sees the same match on the next poll');
  await sleep(6000);
  const s1 = await join(L.j.party.game.url, tC, L.j.party.game.code, 'Wren'), s2 = await join(L.j.party.game.url, tD, L.j.party.game.code, 'Ash');
  ok(s1.welcome && s2.welcome, 'both party members are in the match');
  try { s1.ws.close(); s2.ws.close(); } catch (e) {}
  await call('/v1/party/leave', {}, tC);
  const after = await call('/v1/party', null, tD);
  ok(after.j.party && after.j.party.leader && after.j.party.members.length === 1, 'when the leader leaves, the next member leads');
}

// community showcase: share, list, like, report, delete
{
  const u = []; await sleep(60500 - (Date.now() % 60000)); // a fresh minute: sign-ups are limited to five a minute per address
  for (const n of ['Ember', 'Quill', 'Sable', 'Halden']) u.push((await call('/v1/auth/register', { name: n, password: 'showcase99x' })).j.token);
  ok((await call('/v1/showcase', { kind: 'paint', name: 'Dusk stars', code: 'not-a-code' }, u[0])).s === 400, 'a malformed code is refused');
  ok((await call('/v1/showcase', { kind: 'paint', name: 'Dusk stars', code: 'SVP1-eyJiYXNlIjoiIzFkMmEzMyJ9' })).s === 401, 'sharing needs an account');
  const a1 = await call('/v1/showcase', { kind: 'paint', name: 'Dusk stars', code: 'SVP1-eyJiYXNlIjoiIzFkMmEzMyJ9' }, u[0]);
  const a2 = await call('/v1/showcase', { kind: 'build', name: 'Long lanes', code: 'SV1-WyJSaWZsZW1hbiIsMF0' }, u[1]);
  ok(a1.s === 200 && a2.s === 200, 'two items shared');
  await call('/v1/showcase/like', { id: a2.j.id }, u[0]); await call('/v1/showcase/like', { id: a2.j.id }, u[2]);
  const lk = await call('/v1/showcase/like', { id: a1.j.id }, u[3]); const un = await call('/v1/showcase/like', { id: a1.j.id }, u[3]);
  ok(lk.j.liked && lk.j.likes === 1 && !un.j.liked && un.j.likes === 0, 'liking toggles');
  const top = await call('/v1/showcase?sort=top', null, u[0]);
  ok(top.j.items[0].id === a2.j.id && top.j.items[0].likes === 2 && top.j.items[0].liked, 'the most liked comes first, and my like is marked');
  const only = await call('/v1/showcase?kind=paint&q=dusk');
  ok(only.j.items.length === 1 && only.j.items[0].author === 'Ember', 'filter by kind and search by name');
  for (const t of [u[1], u[2], u[3]]) await call('/v1/showcase/report', { id: a1.j.id }, t);
  ok(!(await call('/v1/showcase')).j.items.some((x) => x.id === a1.j.id), 'three reports hide an item');
  ok((await call('/v1/showcase/delete', { id: a2.j.id }, u[0])).s === 404 && (await call('/v1/showcase/delete', { id: a2.j.id }, u[1])).s === 200, 'only the author (or a moderator) deletes');
}

// ranked: its own queue and servers, placement matches, a visible SR and the ladder
{
  const { createHmac } = await import('node:crypto');
  const signed = async (path, obj) => { const raw = JSON.stringify({ v: 1, ...obj }); const r = await fetch(SVC + path, { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Salvo-Auth': createHmac('sha256', SECRET).update(raw).digest('hex'), 'X-Salvo-Server': 'test', 'X-Salvo-Proto': '2' }, body: raw }); return { s: r.status, j: await r.json().catch(() => null) }; };
  await sleep(60500 - (Date.now() % 60000));
  const r1 = await call('/v1/auth/register', { name: 'Lark', password: 'rankedplay9' }), r2 = await call('/v1/auth/register', { name: 'Pike', password: 'rankedplay9' });
  const me0 = await call('/v1/ranked', null, r1.j.token);
  ok(me0.j.division.name === 'Unranked' && me0.j.division.placementsLeft === 5, 'a new player is unranked with five placement matches');
  const rq = await call('/v1/matchmake', { ranked: true }, r1.j.token);
  ok(rq.s === 200 && /^ws:/.test(rq.j.url), 'the ranked queue starts a ranked server');
  await sleep(6000);
  const rk = await join(rq.j.url, r1.j.token, '', 'Lark');
  ok(rk.welcome && rk.welcome.ranked === true && [1, 4, 5].includes(rk.welcome.hdr.mode) && rk.welcome.hdr.map < 4 && rk.welcome.hdr.team === 4, `ranked rules: 4v4, ${rk.welcome && rk.welcome.hdr.mode} on an arena`);
  const guest = await join(rq.j.url, '', '', 'Guest');
  ok(!guest.welcome, 'guests cannot join a ranked match');
  try { rk.ws.close(); } catch (e) {}
  ok((await call('/v1/matchmake', { mode: 0 })).j.url !== rq.j.url, 'the casual queue never lands on the ranked server');
  for (let k = 0; k < 6; k++) await signed('/v1/matches', { match: 100 + k, mode: 4, map: 0, seed: k, duration: 600, ranked: true, players: [
    { account: r1.j.account.id, name: 'Lark', kills: 20, deaths: 10, score: 3000, won: true, seconds: 600 }, { account: r2.j.account.id, name: 'Pike', kills: 10, deaths: 20, score: 1500, won: false, seconds: 600 } ] });
  const a1 = (await call('/v1/ranked', null, r1.j.token)).j, a2 = (await call('/v1/ranked', null, r2.j.token)).j;
  ok(a1.matches === 6 && a1.sr > 1100 && a2.sr < 900 && a1.division.name !== 'Unranked', `after placements: Lark ${a1.sr} ${a1.division.name} ${a1.division.tier}, Pike ${a2.sr} ${a2.division.name}`);
  const casual = await signed('/v1/matches', { match: 200, mode: 0, map: 0, seed: 9, duration: 600, players: [{ account: r1.j.account.id, name: 'Lark', kills: 1, deaths: 9, score: 100, won: false, seconds: 600 }, { account: r2.j.account.id, name: 'Pike', kills: 9, deaths: 1, score: 900, won: true, seconds: 600 }] });
  ok(casual.s === 200 && (await call('/v1/ranked', null, r1.j.token)).j.sr === a1.sr, 'casual matches do not move ranked SR');
  ok((await signed('/v1/matches', { match: 201, mode: 12, map: 6, seed: 9, duration: 600, players: [] })).s === 200, 'results from the newer modes (10-15) are accepted');
  const ab = await signed('/v1/matches', { match: 300, mode: 5, map: 1, seed: 3, duration: 600, ranked: true, abandoned: [r2.j.account.id], players: [{ account: r1.j.account.id, name: 'Lark', kills: 5, deaths: 5, score: 500, won: true, seconds: 600 }] });
  const p2 = (await call('/v1/ranked', null, r2.j.token)).j;
  ok(ab.s === 200 && p2.strikes === 1 && p2.lockedFor > 240 && p2.sr < a2.sr, `leaving a ranked match: a strike, a ${Math.round(p2.lockedFor / 60)} min lock and lost SR (${a2.sr} → ${p2.sr})`);
  const lockedQ = await call('/v1/matchmake', { ranked: true }, r2.j.token);
  ok(lockedQ.s === 403 && /locked/.test(lockedQ.j.error), 'a locked player cannot queue ranked: ' + (lockedQ.j && lockedQ.j.error));
  ok((await call('/v1/matchmake', { mode: 0 }, r2.j.token)).s === 200, 'casual play is still open to them');
  ok((await call('/v1/ranked', null, r1.j.token)).j.season === 1, 'the season is reported');
  const lb = await call('/v1/leaderboard');
  ok(lb.j.players[0].name === 'Lark' && lb.j.players.length >= 2, 'the ladder lists placed players by SR');
}

// ban propagates to the server holding the player within one heartbeat
const banned = new Promise((r) => { p1.ws.addEventListener('message', (e) => { if (typeof e.data === 'string' && JSON.parse(e.data).t === 'kick') r(JSON.parse(e.data).why); }); setTimeout(() => r(null), 9000); });
ok((await call('/v1/admin/ban', { name: 'Rook', minutes: 60, reason: 'test' }, null, { 'X-Admin-Key': ADMIN })).s === 200, 'ban applied');
const why = await banned;
ok(why && /suspended/.test(why), 'banned player removed from the live match: ' + why);
ok((await call('/v1/auth/login', { name: 'Rook', password: 'hunter22hunter' })).s === 403, 'banned account cannot sign in');
const list = await call('/v1/servers');
ok(list.j.servers.every((s) => s.id !== pv.j.url), 'private servers stay out of the public list');
m.kill(); svc.kill(); await sleep(300); process.exit();
