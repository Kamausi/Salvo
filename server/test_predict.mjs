// Client prediction against the real server: a headless client runs the WASM sim exactly like the browser
// (predict every tick, reconcile on every snapshot) and measures how far its prediction was from the server.
import fs from 'fs';
import { spawn } from 'node:child_process';
const port = 7812, lagMs = +(process.argv[2] || 0);
const srv = spawn('./server/match_server', ['--port', String(port), '--team', '1', '--diff', '0'], { stdio: ['ignore', 'ignore', 'inherit'] });
await new Promise((r) => setTimeout(r, 300));
const { instance } = await WebAssembly.instantiate(fs.readFileSync('sim.wasm'), {}); const X = instance.exports;
const F = () => new Float32Array(X.memory.buffer);
const ws = new WebSocket(`ws://127.0.0.1:${port}`); ws.binaryType = 'arraybuffer';
const delay = (f) => (lagMs ? setTimeout(f, lagMs / 2) : f());
let welcome = null, seq = 0; const pending = [], errs = [];
ws.onopen = () => ws.send(JSON.stringify({ t: 'hello', proto: 2, name: 'Probe', cls: { primary: 0, secondary: 4, att0: 0, att1: 0, perks: 0, lethal: 1, stims: 0, lethalType: 0, tactType: 0, fu: -1 } }));
function predict(t) { const k = 1 / 32767, b = t[5]; X.sim_input2_e(0, b & 32 ? 1 : 0, b & 64 ? 1 : 0, 0, 0, 0); X.sim_input_e(0, t[0] * k, t[1] * k, b & 1, b & 2 ? 1 : 0, 0, 0, b & 16 ? 1 : 0, t[2] * k, t[3] * k, t[4] * k); X.sim_predict_tick(0); }
ws.onmessage = (m) => delay(() => {
  if (typeof m.data === 'string') { const j = JSON.parse(m.data); if (j.t === 'welcome') { welcome = j; const h = j.hdr; X.sim_set_loadout(0); X.sim_set_class(0, 4, 0, 0, 0, 1, 0); X.sim_set_gear(0, 0, -1); X.sim_set_map(h.map); X.sim_set_mode(h.mode); X.sim_spectate(0); X.sim_init(h.seed, h.team - 1, h.team, h.diff, h.lim); X.sim_spectate(0); X.sim_net_set_count(j.ne); } return; }
  const dv = new DataView(m.data), ack = dv.getUint32(5, true), mv = new Float32Array(m.data.slice(19, 19 + 132));
  const mb = X.sim_move_buf() >> 2; X.sim_get_move(0); const before = F().slice(mb, mb + 3);
  F().set(mv, mb); X.sim_set_move(0);
  while (pending.length && pending[0].seq <= ack) pending.shift();
  for (const p of pending) predict(p.t);
  X.sim_get_move(0); const f = F(), e = Math.hypot(before[0] - f[mb], before[1] - f[mb + 1], before[2] - f[mb + 2]);
  if (welcome && e < 2 && mv[26] > 0) errs.push(e);
});
await new Promise((r) => { const iv = setInterval(() => { if (welcome) { clearInterval(iv); r(); } }, 10); });
// run, strafe, jump, crouch, slide, prone: everything the movement code does
let k = 0;
const iv = setInterval(() => {
  const t = new Int16Array(7), a = k * 0.02;
  t[0] = Math.round(Math.sin(a) * 32767); t[1] = Math.round(Math.cos(a * 1.3) * 32767);
  t[2] = Math.round(Math.cos(a) * 32767); t[4] = Math.round(Math.sin(a) * 32767);
  t[5] = (k % 90 === 0 ? 1 : 0) | (k % 400 < 250 ? 2 : 0) | (k % 300 > 280 ? 32 : 0) | (k % 700 > 690 ? 64 : 0) | (k % 500 > 450 ? 16 : 0);
  const buf = new ArrayBuffer(19), dv = new DataView(buf); dv.setUint8(0, 1); dv.setUint32(1, ++seq, true); for (let i = 0; i < 7; i++) dv.setInt16(5 + i * 2, t[i], true);
  delay(() => ws.send(buf)); pending.push({ seq, t }); predict(t); k++;
}, 1000 / 60);
await new Promise((r) => setTimeout(r, 12000));
clearInterval(iv); ws.close(); srv.kill();
errs.sort((a, b) => a - b); const q = (f) => errs[Math.floor(errs.length * f)] || 0;
console.log(`latency ${lagMs} ms · ${errs.length} reconciles · error median ${(q(0.5) * 100).toFixed(2)} cm, p95 ${(q(0.95) * 100).toFixed(2)} cm, max ${(errs[errs.length - 1] * 100).toFixed(2)} cm`);
process.exit(0);
