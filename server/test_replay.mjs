// A real online match on the native server, replayed in the WebAssembly sim from the server's log:
// every periodic checksum and the final one must match bit for bit.
import fs from 'fs';
import { spawn } from 'node:child_process';
const port = 7814;
const srv = spawn('./server/match_server', ['--port', String(port), '--time', '1', '--team', '3', '--mode', process.argv[2] || '0', '--sum-every', process.argv[3] || '60', ...(process.env.MAP ? ['--map', process.env.MAP] : []), ...(process.env.RULES ? ['--rules', process.env.RULES] : [])], { stdio: ['ignore', 'ignore', 'inherit'] });
await new Promise((r) => setTimeout(r, 300));
function join(name, cls) {
  return new Promise((res) => {
    const ws = new WebSocket(`ws://127.0.0.1:${port}`); ws.binaryType = 'arraybuffer'; const st = { ws, seq: 0 };
    ws.onopen = () => ws.send(JSON.stringify({ t: 'hello', proto: 2, name, cls }));
    ws.onmessage = (m) => { if (typeof m.data === 'string') { const j = JSON.parse(m.data); if (j.t === 'welcome' && !st.w) { st.w = j; res(st); } if (j.t === 'end') st.ended = true; } };
  });
}
const a = await join('Alpha', { primary: 2, secondary: 4, att0: 5, att1: 0, perks: 9, lethal: 2, stims: 0, lethalType: 1, tactType: 1, fu: 0 });
const b = await join('Bravo', { primary: 3, secondary: 4, att0: 1, att1: 0, perks: 0, lethal: 1, stims: 1, lethalType: 0, tactType: 0, fu: -1 });
let k = 0;
const iv = setInterval(() => {
  for (const c of [a, b]) {
    const buf = new ArrayBuffer(19), dv = new DataView(buf), t = k * 0.03 + (c === b ? 2 : 0);
    dv.setUint8(0, 1); dv.setUint32(1, ++c.seq, true);
    dv.setInt16(5, Math.round(Math.sin(t) * 30000), true); dv.setInt16(7, Math.round(Math.cos(t * 0.7) * 30000), true);
    dv.setInt16(9, Math.round(Math.cos(t * 1.3) * 32000), true); dv.setInt16(11, 1200, true); dv.setInt16(13, Math.round(Math.sin(t * 1.3) * 32000), true);
    dv.setInt16(15, (k % 120 < 70 ? 4 : 0) | (k % 90 === 0 ? 1 : 0) | 2 | (k % 300 > 280 ? 32 : 0), true);
    dv.setInt16(17, k % 400 === 7 ? 1 : k % 500 === 9 ? (4 | (0 << 3)) : 0, true);
    if (c.ws.readyState === 1) c.ws.send(buf);
  }
  if (k % 60 === 0) a.ws.send(JSON.stringify({ t: 'ping', c: 0, rtt: 40 + (k % 7) * 10 }));
  k++;
  if (k === 1500) b.ws.close(); // a player leaving mid-match is part of the log too
}, 1000 / 60);
const waitS = +(process.argv[4] || 80);
await new Promise((r) => { const w = setInterval(() => { if (a.ended) { clearInterval(w); r(); } }, 200); setTimeout(r, waitS * 1000); });
clearInterval(iv);
await new Promise((r) => setTimeout(r, 300));
const txt = await (await fetch(`http://127.0.0.1:${port}/replay/${a.ended ? a.w.match : 'current'}`)).text();
srv.kill();
const o = JSON.parse(txt); fs.writeFileSync('/tmp/claude-0/last_replay.json', txt);
// rebuild in WebAssembly exactly as the browser's Theater does
const { instance } = await WebAssembly.instantiate(fs.readFileSync('sim.wasm'), {}); const X = instance.exports;
const h = o.hdr;
X.sim_set_loadout(0); X.sim_set_class(0, 4, 0, 0, 0, 1, 0); X.sim_set_gear(0, 0, -1); X.sim_set_map(h.map); X.sim_set_mode(h.mode);
X.sim_spectate(0); X.sim_set_rules(h.rules | 0); X.sim_init(h.seed, h.team - 1, h.team, h.diff, h.lim); X.sim_spectate(0); X.sim_set_time_limit(h.time);
X.sim_set_human(0, 0, 0, 4, 0, 0, 0, 1, 0, 0, 0, -1); X.sim_set_view(a.w.slot);
const bin = Buffer.from(o.ops, 'base64'), W = o.opSize, ops = [];
for (let p = 0; p + W <= bin.length; p += W) { const v = []; for (let q = 0; q < 10; q++) v.push(bin.readInt16LE(p + 6 + q * 2)); ops.push({ tick: bin.readUInt32LE(p), kind: bin[p + 4], slot: bin[p + 5], v }); }
let oi = 0, bad = -1; const kk = 1 / 32767;
for (let i = 0; i < o.n; i++) {
  const tc = X.sim_tick_count();
  while (oi < ops.length && ops[oi].tick <= tc) {
    const op = ops[oi++], v = op.v, s = op.slot;
    if (op.kind === 1) { const b = v[5]; X.sim_input2_e(s, b & 32 ? 1 : 0, b & 64 ? 1 : 0, b & 128 ? 1 : 0, b & 256 ? 1 : 0, b & 512 ? 1 : 0); X.sim_input_e(s, v[0] / 32767, v[1] / 32767, b & 1, b & 2 ? 1 : 0, b & 4 ? 1 : 0, b & 8 ? 1 : 0, b & 16 ? 1 : 0, v[2] / 32767, v[3] / 32767, v[4] / 32767); if (v[6]) X.sim_request_e(s, v[6] & 7, (v[6] >> 3) - 1); }
    else if (op.kind === 2) X.sim_set_human(s, 1, ...v);
    else if (op.kind === 3) X.sim_set_human(s, 0, 0, 4, 0, 0, 0, 1, 0, 0, 0, -1);
    else if (op.kind === 4) X.sim_set_rewind(s, v[0]);
  }
  X.sim_tick(); X.sim_clear_events();
  const t = X.sim_tick_count(); const E = o.sumEvery || 60; if (t % E === 0 && bad < 0 && o.sums[t / E - 1] !== X.sim_checksum() >>> 0) bad = t;
}
const ok = bad < 0 && (X.sim_checksum() >>> 0) === o.end;
console.log(`${ops.length} ops over ${o.n} ticks · checkpoints ${o.sums.length} · ${ok ? 'PASS: identical to the server' : 'FAIL: diverged at tick ' + bad}`);
process.exit(ok ? 0 : 1);
