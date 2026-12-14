// Tanker bots on Kestrel Valley (Conquest, 12 v 12, player spectating): they board, drive, shoot; tanks take and deal damage.
import fs from 'fs';
const bytes = fs.readFileSync('sim.wasm');
let fails = 0; const check = (ok, msg) => { console.log((ok ? 'PASS ' : 'FAIL ') + msg); if (!ok) fails++; };
const EV_TANK = 25;
async function run(seed, ticks) {
  const { instance } = await WebAssembly.instantiate(bytes, {}); const X = instance.exports;
  X.sim_set_map(4); X.sim_set_mode(10); X.sim_set_loadout(0);
  X.sim_init(seed, 11, 12, 1, 30); X.sim_set_time_limit(0); X.sim_spectate(1);
  const V = () => new Float32Array(X.memory.buffer, X.sim_vehicles(), X.sim_vehicle_count() * 8);
  X.sim_tick(); const start = Array.from(V());
  const crewed = new Set(); let shots = 0, hullHits = 0, kills = 0, maxMove = 0;
  for (let t = 0; t < ticks; t++) {
    X.sim_tick();
    const f = new Float32Array(X.memory.buffer), n = X.sim_event_count(), ep = X.sim_events() >> 2;
    for (let k = 0; k < n; k++) if (f[ep + k * 8] === EV_TANK) { const kind = f[ep + k * 8 + 4]; if (kind <= 1) shots++; else if (kind === 2) hullHits++; else kills++; }
    X.sim_clear_events();
    if (t % 60 === 0) { const v = V(); for (let k = 0; k < X.sim_vehicle_count(); k++) { if (v[k * 8 + 6] >= 0) crewed.add(k); maxMove = Math.max(maxMove, Math.hypot(v[k * 8] - start[k * 8], v[k * 8 + 2] - start[k * 8 + 2])); } }
  }
  return { crewed: crewed.size, shots, hullHits, kills, maxMove, sum: X.sim_checksum() };
}
const a = await run(777, 60 * 60 * 4);
console.log(JSON.stringify(a));
check(a.crewed >= 2, `bots crew tanks (${a.crewed} of 4 crewed at some point)`);
check(a.maxMove > 60, `crewed tanks route across the map (${a.maxMove.toFixed(1)} m from spawn)`);
check(a.shots >= 3, `crewed tanks fire their main guns (${a.shots} shells)`);
check(a.hullHits + a.kills >= 1, `tanks hit each other (${a.hullHits} hull hits, ${a.kills} destroyed)`);
const b = await run(31337, 60 * 60 * 2), c = await run(31337, 60 * 60 * 2);
check(b.sum === c.sum, `deterministic with tankers (${b.sum} / ${c.sum})`);
console.log(fails ? `FAILED ${fails}` : 'PASS: tankers work');
process.exit(fails ? 1 : 0);
