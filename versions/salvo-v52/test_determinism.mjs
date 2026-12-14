// Determinism harness: the same seed and the same per-tick inputs must give the same checksums,
// however the ticks are grouped into frames (30, 60, 120 or 144 fps rendering) and across reruns.
import fs from 'fs';
const bytes = fs.readFileSync('sim.wasm');
async function run(framesPerTick, ticks, mode, map) {
  const { instance } = await WebAssembly.instantiate(bytes, {});
  const X = instance.exports;
  X.sim_set_map(map); X.sim_set_mode(mode); X.sim_set_class(0, 4, 3, 0, 9, 2, 1); X.sim_set_gear(1, 1, 0);
  X.sim_init(1234567, 5, 6, 1, 30); X.sim_spectate(0); X.sim_set_time_limit(600);
  const sums = []; let t = 0, frame = 0;
  // frames of variable duration: each frame runs however many ticks have accumulated
  let acc = 0;
  while (t < ticks) {
    acc += framesPerTick; // ticks owed this frame (fractional)
    X.sim_clear_events();
    while (acc >= 1 && t < ticks) {
      const a = t * 0.05;
      X.sim_input(Math.sin(a), Math.cos(a * 0.7), t % 97 === 0, 1, t % 40 < 18, t % 300 === 0, t % 200 > 150, Math.sin(a * 0.5), Math.sin(a * 0.3) * 0.2, Math.cos(a * 0.5));
      X.sim_input2(t % 400 === 10, t % 500 === 20, 0, t % 900 === 5, t % 333 === 0);
      if (t % 250 === 3) X.sim_throw();
      X.sim_tick(); t++; acc -= 1;
      if (t % 60 === 0) sums.push(X.sim_checksum());
    }
    frame++;
  }
  return sums;
}
let ok = true;
for (const [mode, map] of [[0, 0], [5, 1], [6, 2], [3, 0], [7, 1]]) {
  const ref = await run(1, 3600, mode, map);
  for (const [label, per] of [['30 fps', 2], ['120 fps', 0.5], ['144 fps', 60 / 144], ['rerun', 1]]) {
    const got = await run(per, 3600, mode, map);
    const same = got.length === ref.length && got.every((v, k) => v === ref[k]);
    const first = got.findIndex((v, k) => v !== ref[k]);
    console.log(`mode ${mode} map ${map} ${label.padEnd(8)} ${same ? 'identical' : 'DIVERGED at second ' + (first + 1)}`);
    ok = ok && same;
  }
}
console.log(ok ? 'PASS: deterministic' : 'FAIL'); process.exit(ok ? 0 : 1);
