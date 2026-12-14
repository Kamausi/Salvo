// Bots perch: in bots-only matches, some bots climb a ladder or drainpipe, hold the roof, and climb back down.
import fs from 'fs';
const bytes = fs.readFileSync('sim.wasm');
let ok = true, totalDowns = 0;
for (const map of [0, 1, 2, 3]) {
  let climbs = 0, high = 0, downs = 0, maxY = 0;
  for (const mode of [0, 2]) for (const seed of [1, 2]) {
    const { instance } = await WebAssembly.instantiate(bytes, {}); const X = instance.exports;
    X.sim_set_map(map); X.sim_set_mode(mode); X.sim_spectate(1);
    X.sim_init(4242 + map * 13 + mode + seed * 7919, 5, 6, 1, 999); X.sim_spectate(1); X.sim_set_time_limit(0);
    const ne = X.sim_ent_count(), ES = X.sim_ent_stride(), was = new Array(ne).fill(0), up = new Array(ne).fill(0);
    for (let t = 0; t < 60 * 240; t++) {
      X.sim_tick(); X.sim_clear_events();
      const f = new Float32Array(X.memory.buffer, X.sim_ents(), ne * ES);
      for (let i = 0; i < ne; i++) {
        const y = f[i * ES + 1], ms = Math.floor(f[i * ES + 20] / 4);
        if (!Number.isFinite(y)) { console.log('FAIL NaN'); ok = false; }
        if (!f[i * ES + 7]) { up[i] = 0; was[i] = 0; continue; }
        if (ms === 6 && was[i] !== 6) climbs++;
        if (y > 3.2) { high++; maxY = Math.max(maxY, y); up[i] = 1; }
        if (up[i] && y < 0.05 && ms === 0) { downs++; up[i] = 0; }
        was[i] = ms;
      }
    }
  }
  totalDowns += downs;
  const good = climbs > 0 && high > 60 * 5;
  if (!good) ok = false;
  console.log(`${good ? 'PASS' : 'FAIL'} map ${map}: ${climbs} ladder climbs, ${(high / 60).toFixed(0)} bot-seconds on roofs (top ${maxY.toFixed(2)} m), ${downs} climbed back down`);
}
if (!totalDowns) ok = false;
console.log(`${totalDowns ? 'PASS' : 'FAIL'} perched bots climb back down (${totalDowns})`);
process.exit(ok ? 0 : 1);
