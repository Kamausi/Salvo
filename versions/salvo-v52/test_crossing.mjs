// Varn Crossing: the river can only be crossed on the bridges, by soldiers and vehicles alike; bullets fly over it;
// Conquest and Breakthrough play out on it.
import fs from 'fs';
const bytes = fs.readFileSync('sim.wasm');
let fails = 0; const check = (ok, msg) => { console.log((ok ? 'PASS ' : 'FAIL ') + msg); if (!ok) fails++; };
const mk = async (mode, seed = 3) => { const { instance } = await WebAssembly.instantiate(bytes, {}); const X = instance.exports; X.sim_set_map(6); X.sim_set_mode(mode); X.sim_init(seed, 15, 16, 1, 30); X.sim_set_time_limit(0); return X; };
{
  const X = await mk(10);
  check(X.sim_dbg_blocked(0, -20) === 1 && X.sim_dbg_blocked(0, 60) === 1, 'the river is closed to soldiers');
  check(X.sim_dbg_blocked(0, 0) === 0 && X.sim_dbg_blocked(0, -40) === 0 && X.sim_dbg_blocked(0, 40) === 0, 'the three bridges are open');
  check(X.sim_dbg_vpath(-60, 0, 60, 0, 0) > 0, 'a soldier can walk from A to E');
  check(X.sim_dbg_vpath(-60, -30, 60, 30, 1) > 0, 'a tank can drive across (over a bridge)');
  const F = new Float32Array(X.memory.buffer, X.sim_flags(), 20);
  check([0, 1, 2, 3, 4].every((k) => Math.abs(F[k * 4]) > 7 || Math.abs(F[k * 4 + 1]) < 4.5 || Math.abs(Math.abs(F[k * 4 + 1]) - 40) < 4.5), `every point is on dry ground (${[0, 1, 2, 3, 4].map((k) => F[k * 4].toFixed(0) + ',' + F[k * 4 + 1].toFixed(0)).join(' ')})`);
  // sight and fire cross the water: a soldier on each bank, 20 m apart
  X.sim_dbg_place(0, -10, -27, 0); X.sim_dbg_place(20, 10, -27, 0);
  check(X.sim_dbg_cansee(20, 0) === 1, 'you can see and shoot across the river');
}
for (const [mode, name] of [[10, 'Conquest'], [11, 'Breakthrough']]) {
  const X = await mk(mode, 17); let crossed = 0;
  const st = () => new Float32Array(X.memory.buffer, X.sim_state(), 32);
  const s0 = Array.from(st()).slice(5, 7);
  for (let t = 0; t < 60 * 300 && !st()[13]; t++) {
    X.sim_input(0, 0, 0, 0, 0, 0, 0, 1, 0, 0); X.sim_input2(0, 0, 0, 0, 0); X.sim_tick(); X.sim_clear_events();
    if (t % 60 === 0) { const ne = X.sim_ent_count(), E = new Float32Array(X.memory.buffer, X.sim_ents(), ne * 24); for (let i = 0; i < ne; i++) { const o = i * 24; if (E[o + 7] > 0 && Math.abs(E[o]) < 6.5 && Math.abs(E[o + 2]) > 6 && Math.abs(Math.abs(E[o + 2]) - 40) > 5 && E[o + 1] < 1) crossed++; } }
  }
  const s1 = Array.from(st()).slice(5, 7);
  check(crossed === 0, `${name}: nobody walks on the water (${crossed} sightings)`);
  check(s1[0] !== s0[0] || s1[1] !== s0[1], `${name}: the score moves in five minutes (${s0.join('-')} → ${s1.join('-')})`);
}
console.log(fails ? `${fails} FAILED` : 'ALL PASS'); process.exit(fails ? 1 : 0);
