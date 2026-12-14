// Jeeps on the large maps: four of them, a soldier boards one, it outruns a tank, it has no gun; deterministic.
import fs from 'fs';
const bytes = fs.readFileSync('sim.wasm');
let fails = 0; const check = (ok, msg) => { console.log((ok ? 'PASS ' : 'FAIL ') + msg); if (!ok) fails++; };
const EV_TANK = 25;
async function run(seed) {
  const { instance } = await WebAssembly.instantiate(bytes, {}); const X = instance.exports;
  X.sim_set_map(4); X.sim_set_mode(0); X.sim_set_loadout(0); X.sim_init(seed, 0, 1, 0, 30); X.sim_set_time_limit(0);
  const V = () => new Float32Array(X.memory.buffer, X.sim_vehicles(), X.sim_vehicle_count() * 8), E0 = () => new Float32Array(X.memory.buffer, X.sim_ents(), 24);
  let shells = 0;
  const step = (wx, wz, dx, dz, fire, use) => { X.sim_input(wx, wz, 0, 0, fire ? 1 : 0, 0, 0, dx, 0, dz); X.sim_input2(0, 0, use ? 1 : 0, 0, 0); X.sim_tick();
    const f = new Float32Array(X.memory.buffer), n = X.sim_event_count(), ep = X.sim_events() >> 2; for (let k = 0; k < n; k++) if (f[ep + k * 8] === EV_TANK && f[ep + k * 8 + 4] <= 1) shells++; X.sim_clear_events(); };
  step(0, 0, 1, 0, false, false);
  const types = Array.from({ length: X.sim_vehicle_count() }, (_, v) => X.sim_vehicle_type(v));
  // nearest friendly jeep (even slots are team 0)
  let jv = -1, bd = 1e9; const v0 = V(), e0 = E0();
  for (let v = 0; v < types.length; v++) if (types[v] === 1 && (v & 1) === 0) { const d = Math.hypot(v0[v * 8] - e0[0], v0[v * 8 + 2] - e0[2]); if (d < bd) { bd = d; jv = v; } }
  for (let t = 0; t < 60 * 40; t++) { const v = V(), e = E0(); const dx = v[jv * 8] - e[0], dz = v[jv * 8 + 2] - e[2], d = Math.hypot(dx, dz); if (d < 3) break; step(dx / d, dz / d, dx / d, dz / d, false, false); }
  for (let k = 0; k < 4 && V()[jv * 8 + 6] !== 0; k++) { step(0, 0, 1, 0, false, true); step(0, 0, 1, 0, false, false); }
  const boarded = V()[jv * 8 + 6] === 0;
  const a = Array.from(V()), yaw = a[jv * 8 + 3];
  let peak = 0, px = a[jv * 8], pz = a[jv * 8 + 2];
  for (let k = 0; k < 180; k++) { step(Math.sin(yaw), Math.cos(yaw), Math.sin(yaw), Math.cos(yaw), true, false); const c = V(); peak = Math.max(peak, Math.hypot(c[jv * 8] - px, c[jv * 8 + 2] - pz) * 60); px = c[jv * 8]; pz = c[jv * 8 + 2]; } // 3 s flat out, holding fire
  const b = V(); const moved = Math.hypot(b[jv * 8] - a[jv * 8], b[jv * 8 + 2] - a[jv * 8 + 2]);
  return { types, jv, boarded, moved, peak, shells, sum: X.sim_checksum() };
}
const r = await run(11);
console.log(JSON.stringify(r));
check(r.types.filter((t) => t === 1).length === 4 && r.types.filter((t) => t === 0).length === 4, `four tanks and four jeeps (${r.types})`);
check(r.boarded, 'a soldier boards a friendly jeep');
check(r.peak > 13, `a jeep reaches ${r.peak.toFixed(1)} m/s (a tank tops out at 9) and covers ${r.moved.toFixed(1)} m in 3 s`);
check(r.shells === 0, `a jeep has no main gun (${r.shells} shells)`);
const a = await run(5), b = await run(5);
check(a.sum === b.sum, `deterministic (${a.sum} / ${b.sum})`);
console.log(fails ? `FAILED ${fails}` : 'PASS: jeeps work');
process.exit(fails ? 1 : 0);
