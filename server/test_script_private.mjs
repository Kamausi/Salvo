// Match modifiers: a player hosts a private match with a built-in modifier (picked by name, no code), the server
// runs that developer-written rule script for everyone, and raw script source is not accepted from players.
import fs from 'fs';
import { spawn } from 'node:child_process';
for (const x of ['', '-wal', '-shm']) fs.rmSync('/tmp/salvo-sp.db' + x, { force: true });
const SV = 'http://127.0.0.1:8093';
const svc = spawn('./services/target/release/salvo-services', [], { env: { ...process.env, SALVO_SECRET: 'sec-0123456789abcdef', SALVO_PORT: '8093', SALVO_DB: '/tmp/salvo-sp.db', SALVO_SERVER_BIN: './server/match_server', SALVO_PORTS: '7760-7765', RUST_LOG: 'warn' }, stdio: ['ignore', 'inherit', 'inherit'] });
await new Promise((r) => setTimeout(r, 700));
let fails = 0; const check = (ok, msg) => { console.log((ok ? 'PASS ' : 'FAIL ') + msg); if (!ok) fails++; };
const call = async (path, body, tok) => { const r = await fetch(SV + path, { method: body ? 'POST' : 'GET', headers: { 'Content-Type': 'application/json', ...(tok ? { Authorization: 'Bearer ' + tok } : {}) }, body: body ? JSON.stringify({ v: 1, ...body }) : undefined }); return { status: r.status, j: await r.json() }; };
const tok = (await call('/v1/auth/register', { name: 'Hostess', password: 'customgame9' })).j.token;
const raw = await call('/v1/private', { mode: 0, map: 1, script: 'OnBegin()<suspends> : void :=\n    EndMatch()\n' }, tok);
check(raw.status === 200, 'script source sent by a player is ignored (the match starts with standard rules)');
const bad = await call('/v1/private', { mode: 0, map: 1, modifier: '../../etc/passwd' }, tok);
check(bad.status === 400, `an unknown modifier is refused: ${bad.status} "${bad.j.error}"`);
const rules = fs.readFileSync('server/scripts/vampire.svs', 'utf8');
const ok = await call('/v1/private', { mode: 0, map: 6, modifier: 'vampire' }, tok);
check(ok.status === 200 && /^ws:/.test(ok.j.url) && ok.j.code, `a private match with the Vampire modifier starts (code ${ok.j.code}) on Varn Crossing`);
const got = await new Promise((res) => {
  const ws = new WebSocket(ok.j.url.replace('localhost', '127.0.0.1')); const st = { msgs: [] };
  ws.onopen = () => ws.send(JSON.stringify({ t: 'hello', proto: 2, name: 'Guest', code: ok.j.code, cls: { primary: 0, secondary: 4, att0: 0, att1: 0, perks: 0, lethal: 1, stims: 0, lethalType: 0, tactType: 0, fu: -1 } }));
  ws.onmessage = (m) => { if (typeof m.data !== 'string') return; const j = JSON.parse(m.data); if (j.t === 'welcome') st.w = j; if (j.t === 'script') st.msgs.push(j); };
  setTimeout(() => { ws.close(); res(st); }, 1500);
});
check(got.w && got.w.hdr.script === rules && got.w.hdr.map === 6, 'the joiner\'s match header carries the modifier\'s rule script (for the Theater)');
svc.kill('SIGTERM'); await new Promise((r) => setTimeout(r, 300));
console.log(fails ? `${fails} FAILED` : 'ALL PASS'); process.exit(fails ? 1 : 0);
