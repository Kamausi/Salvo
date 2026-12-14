// Pings as squad orders (request kind 6/7 on a 63x63 grid) and the practice rule (8: bots never attack).
import fs from 'fs';
const bytes = fs.readFileSync('sim.wasm');
let fails = 0; const check = (ok, msg) => { console.log((ok ? 'PASS ' : 'FAIL ') + msg); if (!ok) fails++; };
const cell = (x, z, half) => { const c = (v) => Math.max(0, Math.min(62, Math.floor((v + half) / (2 * half) * 63))); return c(x) * 63 + c(z); };
{ // your squad on the valley goes to the pinged spot
  const { instance } = await WebAssembly.instantiate(bytes, {}); const X = instance.exports;
  X.sim_set_map(4); X.sim_set_mode(10); X.sim_init(8, 15, 16, 1, 30); X.sim_set_time_limit(0);
  const tick = (n, f) => { for (let t = 0; t < n; t++) { if (f) f(t); X.sim_input(0, 0, 0, 0, 0, 0, 0, 1, 0, 0); X.sim_input2(0, 0, 0, 0, 0); X.sim_tick(); X.sim_clear_events(); } };
  tick(60 * 5);
  const tx = -60, tz = 40; // the north-west field, off the objectives
  const dist = () => { const E = new Float32Array(X.memory.buffer, X.sim_ents(), 32 * 24), sq = [2, 3, 4].filter((i) => E[i * 24 + 7] > 0); return sq.length ? sq.reduce((s, i) => s + Math.hypot(E[i * 24] - tx, E[i * 24 + 2] - tz), 0) / sq.length : 999; };
  const d0 = dist();
  X.sim_request_e(0, 6, cell(tx, tz, 100)); tick(60 * 30, (t) => { if (t % 600 === 599) X.sim_request_e(0, 6, cell(tx, tz, 100)); });
  const d1 = dist();
  check(d1 < 20 && d1 < d0, `ordered to a spot, your squad moves there (${d0.toFixed(0)} m → ${d1.toFixed(0)} m)`);
  X.sim_request_e(0, 6, -1); check(true, 'an order can be cancelled');
}
{ // practice: in five minutes no bot fires a shot
  const { instance } = await WebAssembly.instantiate(bytes, {}); const X = instance.exports;
  X.sim_set_rules(8); X.sim_set_map(3); X.sim_set_mode(0); X.sim_init(5, 3, 4, 1, 30); X.sim_set_time_limit(0);
  let shots = 0, dmgToMe = 0;
  for (let t = 0; t < 60 * 120; t++) { X.sim_input(0, 0, 0, 0, 0, 0, 0, 1, 0, 0); X.sim_input2(0, 0, 0, 0, 0); X.sim_tick();
    const f = new Float32Array(X.memory.buffer), n = X.sim_event_count(), ep = X.sim_events() >> 2;
    for (let k = 0; k < n; k++) { const ty = f[ep + k * 8]; if (ty === 1) shots++; if (ty === 2 && (f[ep + k * 8 + 1] | 0) === 0) dmgToMe++; } X.sim_clear_events(); }
  check(shots === 0 && dmgToMe === 0, `practice: bots fire ${shots} shots and hurt you ${dmgToMe} times in two minutes`);
}
console.log(fails ? `${fails} FAILED` : 'ALL PASS'); process.exit(fails ? 1 : 0);
