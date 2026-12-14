// Saved player data on real servers: a signed-in player's weak_map values are loaded when they sit down, saved to the
// services when they leave, loaded again on another server, and the replay's saveLog lets the Theater rebuild it all.
import fs from 'fs';
import { spawn } from 'node:child_process';
import { createHmac } from 'node:crypto';
for (const x of ['', '-wal', '-shm']) fs.rmSync('/tmp/salvo-sd.db' + x, { force: true });
const SECRET = 'sec-0123456789abcdef', SV = 'http://127.0.0.1:8092', dir = '/tmp/claude-0';
let fails = 0; const check = (ok, msg) => { console.log((ok ? 'PASS ' : 'FAIL ') + msg); if (!ok) fails++; };
const svc = spawn('./services/target/release/salvo-services', [], { env: { ...process.env, SALVO_SECRET: SECRET, SALVO_PORT: '8092', SALVO_DB: '/tmp/salvo-sd.db', RUST_LOG: 'warn' }, stdio: ['ignore', 'inherit', 'inherit'] });
await new Promise((r) => setTimeout(r, 700));
const call = async (path, body, tok) => (await fetch(SV + path, { method: 'POST', headers: { 'Content-Type': 'application/json', ...(tok ? { Authorization: 'Bearer ' + tok } : {}) }, body: JSON.stringify({ v: 1, ...body }) })).json();
const signed = async (path, obj) => { const raw = JSON.stringify({ v: 1, ...obj }); return (await fetch(SV + path, { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Salvo-Auth': createHmac('sha256', SECRET).update(raw).digest('hex') }, body: raw })).json(); };
const acc = await call('/v1/auth/register', { name: 'Veteran', password: 'savedgame9' });
const script = `# Visits: counts the seconds each player has spent in matches with this script
var Seconds : weak_map(agent, int) = map{}
var Told : [agent]logic = map{}
OnBegin()<suspends> : void =
    loop:
        Sleep(1.0)
        for (P : Players(), not P.IsBot?):
            N := if (S := Seconds[P]) then S else 0
            if (not Told[P]):
                set Told[P] = true
                Announce("{P} has {N} seconds on record")
            set Seconds[P] = N + 1`;
fs.writeFileSync(dir + '/visits.svs', script);
const server = (port) => { const p = spawn('./server/match_server', ['--port', String(port), '--time', '5', '--team', '2', '--services', SV, '--secret', SECRET, '--id', 'sd' + port, '--script', dir + '/visits.svs'], { stdio: ['ignore', 'ignore', 'pipe'] }); p.log = ''; p.stderr.on('data', (d) => (p.log += d)); return p; };
const join = (port) => new Promise((res) => { const ws = new WebSocket(`ws://127.0.0.1:${port}`); const st = { ws, msgs: [] };
  ws.onopen = () => ws.send(JSON.stringify({ t: 'hello', proto: 2, name: 'Veteran', token: acc.token, cls: { primary: 0, secondary: 4, att0: 0, att1: 0, perks: 0, lethal: 1, stims: 0, lethalType: 0, tactType: 0, fu: -1 } }));
  ws.onmessage = (m) => { if (typeof m.data !== 'string') return; const j = JSON.parse(m.data); if (j.t === 'welcome') { st.w = j; res(st); } if (j.t === 'script') st.msgs.push(j); };
  st.ping = setInterval(() => { if (ws.readyState === 1) ws.send(JSON.stringify({ t: 'ping', c: 0, rtt: 30 })); }, 1000); });
// first server: play about 6 seconds, then leave
let s1 = server(7841); await new Promise((r) => setTimeout(r, 400));
let p = await join(7841); await new Promise((r) => setTimeout(r, 6500));
const first = p.msgs.filter((m) => m.k === 'announce').map((m) => m.s);
p.ws.close(); clearInterval(p.ping); await new Promise((r) => setTimeout(r, 1500));
const saved = await signed('/v1/scriptdata/get', { store: 'Visits', accounts: [acc.account.id] });
const blob = saved.data && saved.data[acc.account.id], secs = blob ? JSON.parse(blob).Seconds : -1;
check(first.includes('Veteran has 0 seconds on record'), 'a new player starts with nothing on record: ' + first.join(' / '));
check(secs >= 4 && secs <= 8, `leaving saves their value to the services under the script's name (${blob})`);
const rep1 = await (await fetch('http://127.0.0.1:7841/replay/current')).json(); s1.kill();
check(Array.isArray(rep1.saveLog) && rep1.saveLog.some((e) => e[2] === null), `the first server's replay logs the clear when they left (${JSON.stringify(rep1.saveLog)})`);
// a different server: the record comes back
const s2 = server(7842); await new Promise((r) => setTimeout(r, 400));
p = await join(7842); await new Promise((r) => setTimeout(r, 3500));
const second = p.msgs.filter((m) => m.k === 'announce').map((m) => m.s);
check(second.includes(`Veteran has ${secs} seconds on record`), 'on another server their record is loaded: ' + second.join(' / '));
const txt = await (await fetch('http://127.0.0.1:7842/replay/current')).text(); p.ws.close(); clearInterval(p.ping);
await new Promise((r) => setTimeout(r, 300)); s2.kill();
const o = JSON.parse(txt);
check(o.saveLog.some((e) => typeof e[2] === 'string' && JSON.parse(e[2]).Seconds === secs), 'the second replay logs the loaded record');
// rebuild the second match in WebAssembly with the saveLog applied, as the Theater does
const S = new Function(fs.readFileSync('salvoscript.js', 'utf8').replace('/*__DEVICES__*/""', JSON.stringify(fs.readFileSync('devices.svs', 'utf8'))) + ';return SalvoScript;')();
const page = fs.readFileSync('game.template.html', 'utf8'), NAMES = JSON.parse(/const NAMES = (\[[^\]]*\])/.exec(page)[1]);
const WEAPONS = [...page.slice(page.indexOf('const WEAPONS = ['), page.indexOf('\n];', page.indexOf('const WEAPONS = ['))).matchAll(/\{ name: "([^"]+)", short: "([^"]+)"/g)].map((m) => ({ name: m[1], short: m[2] }));
const { instance } = await WebAssembly.instantiate(fs.readFileSync('sim.wasm'), {}); const X = instance.exports;
const h = o.hdr, F = () => new Float32Array(X.memory.buffer), seen = [];
X.sim_set_loadout(0); X.sim_set_class(0, 4, 0, 0, 0, 1, 0); X.sim_set_gear(0, 0, -1); X.sim_set_map(h.map); X.sim_set_mode(h.mode);
X.sim_spectate(0); X.sim_set_rules(h.rules | 0); X.sim_init(h.seed, h.team - 1, h.team, h.diff, h.lim); X.sim_spectate(0); X.sim_set_time_limit(h.time);
const SIM = { boxAdd: (x, z, hx, hz, y0, y1, hp) => X.sim_sc_box_add(x, z, hx, hz, y0, y1, hp || 0), boxRemove: (i) => X.sim_sc_box_remove(i), boxDamage: (i, n) => X.sim_sc_box_damage(i, n), boxTeam: (i, t) => X.sim_sc_box_team(i, t), botGoal: (t, sl, x, z, r, w, k, b) => X.sim_sc_bot_goal(t, sl, x, z, r, w, k, b), open: (x, z, a) => X.sim_sc_open(x, z, a), boxHp: (i) => X.sim_box_hp(i), pointCount: () => X.sim_sc_point_count(), mapId: () => X.sim_map_id(), point: (k, a) => X.sim_sc_point(k, a), tick: () => X.sim_tick_count(), count: () => X.sim_ent_count(), get: (i, f) => X.sim_sc_get(i, f), teamScore: (t) => X.sim_sc_team_score(t), heal: (i, n) => X.sim_sc_heal(i, n), damage: (i, n) => X.sim_sc_damage(i, n), score: (t, n) => X.sim_sc_score(t, n), end: () => X.sim_sc_end(), weapon: (i, w) => X.sim_sc_weapon(i, w) };
const R = S.Runtime(S.compile(h.script).items, S.simHost(SIM, { seed: h.seed, params: h.params, weapons: WEAPONS, name: (i) => S.seatName(o.nameLog, i, X.sim_tick_count()) || NAMES[(i + NAMES.length - 1) % NAMES.length], print: () => {}, announce: (x) => seen.push(x), hud: () => {}, err: (e) => seen.push('ERR ' + e.message) }));
R.start(); R.run(); X.sim_set_human(0, 0, 0, 4, 0, 0, 0, 1, 0, 0, 0, -1);
const bin = Buffer.from(o.ops, 'base64'), ops = []; for (let q = 0; q + o.opSize <= bin.length; q += o.opSize) { const v = []; for (let k = 0; k < 10; k++) v.push(bin.readInt16LE(q + 6 + k * 2)); ops.push({ tick: bin.readUInt32LE(q), kind: bin[q + 4], slot: bin[q + 5], v }); }
let oi = 0, si = 0, bad = -1;
for (let i = 0; i < o.n; i++) {
  const tc = X.sim_tick_count();
  while (oi < ops.length && ops[oi].tick <= tc) { const op = ops[oi++], v = op.v, s = op.slot; if (op.kind === 1) { const b = v[5]; X.sim_input2_e(s, b & 32 ? 1 : 0, b & 64 ? 1 : 0, b & 128 ? 1 : 0, b & 256 ? 1 : 0, b & 512 ? 1 : 0); X.sim_input_e(s, v[0] / 32767, v[1] / 32767, b & 1, b & 2 ? 1 : 0, b & 4 ? 1 : 0, b & 8 ? 1 : 0, b & 16 ? 1 : 0, v[2] / 32767, v[3] / 32767, v[4] / 32767); if (v[6]) X.sim_request_e(s, v[6] & 7, (v[6] >> 3) - 1); } else if (op.kind === 2) X.sim_set_human(s, 1, ...v); else if (op.kind === 3) X.sim_set_human(s, 0, 0, 4, 0, 0, 0, 1, 0, 0, 0, -1); else if (op.kind === 4) X.sim_set_rewind(s, v[0]); }
  while (si < o.saveLog.length && o.saveLog[si][0] <= tc) { const e = o.saveLog[si++]; R.loadSlot(e[1], e[2]); }
  const e0 = X.sim_event_count(); X.sim_tick(); S.pump(R, F().subarray(X.sim_events() >> 2), e0, X.sim_event_count(), WEAPONS); R.run(); X.sim_clear_events();
  const t = X.sim_tick_count(), E = o.sumEvery || 60; if (t % E === 0 && bad < 0 && o.sums[t / E - 1] !== X.sim_checksum() >>> 0) bad = t;
}
check(bad < 0 && (X.sim_checksum() >>> 0) === o.end && seen.includes(`Veteran has ${secs} seconds on record`), `the Theater rebuild applies the saveLog and matches the server (${seen.join(' / ')})`);
svc.kill(); console.log(fails ? `${fails} FAILED` : 'ALL PASS'); process.exit(fails ? 1 : 0);
