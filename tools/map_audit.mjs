// Map audit: a level-design check for every map, run from the repo root with `node tools/map_audit.mjs [map]`.
// It reads the boxes straight out of the simulation and reports what a designer would otherwise find by playing:
//  - clipping: two solid props or walls overlapping each other
//  - floating: a box that starts above the ground with nothing under it
//  - out of bounds: anything past the arena edge
//  - objectives: capture points sitting in blocked cells, or that a soldier can't walk to from either base
//  - vehicles (large maps): whether a tank can drive from one base to the other
// Exit code 1 if anything is unreachable; clipping and floating are listed for review (some are deliberate).
import fs from 'fs';
const bytes = fs.readFileSync(new URL('../sim.wasm', import.meta.url));
const NAMES = ['Vellara', 'Ferro Yard', 'Kessa Ridge', 'Harra Wells', 'Kestrel Valley', 'Qarat Basin', 'Varn Crossing'];
const KIND = { 0: 'perimeter', 1: 'crate', 2: 'house', 3: 'wall', 5: 'awning', 6: 'stall', 7: 'well', 8: 'wreck', 9: 'barrel', 14: 'tree', 15: 'hay', 16: 'hedge/rock', 17: 'rock', 19: 'palm', 20: 'barricade', 21: 'sandbags', 22: 'logs', 23: 'ruin', 24: 'windmill', 25: 'jeep wreck', 26: 'armour', 27: 'water' };
const kn = (k) => KIND[k] || 'kind ' + k;
const only = process.argv[2] !== undefined ? [+process.argv[2]] : NAMES.map((_, i) => i);
let hard = 0;
for (const map of only) {
  const { instance } = await WebAssembly.instantiate(bytes, {}); const X = instance.exports;
  const big = map >= 4, HALF = big ? 100 : 30;
  X.sim_set_map(map); X.sim_set_mode(big ? 10 : 1); X.sim_init(1, 7, 8, 1, 30);
  const n = X.sim_box_count(), B = new Float32Array(X.memory.buffer, X.sim_boxes(), n * 7);
  const bx = Array.from({ length: n }, (_, i) => ({ i, x0: B[i * 7], y0: B[i * 7 + 1], z0: B[i * 7 + 2], x1: B[i * 7 + 3], y1: B[i * 7 + 4], z1: B[i * 7 + 5], k: B[i * 7 + 6] | 0 }));
  const solid = bx.filter((b) => b.k !== 0 && b.k !== 27);
  const ov = (a, b) => Math.max(0, Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0)) * Math.max(0, Math.min(a.z1, b.z1) - Math.max(a.z0, b.z0)) * Math.max(0, Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0));
  const clip = [];
  for (let a = 0; a < solid.length; a++) for (let b = a + 1; b < solid.length; b++) { const v = ov(solid[a], solid[b]); if (v > 0.05) clip.push([solid[a], solid[b], v]); }
  clip.sort((p, q) => q[2] - p[2]);
  const floating = solid.filter((b) => b.y0 > 0.05 && !bx.some((c) => c !== b && c.y1 >= b.y0 - 0.05 && c.y0 < b.y0 && Math.min(c.x1, b.x1) > Math.max(c.x0, b.x0) && Math.min(c.z1, b.z1) > Math.max(c.z0, b.z0)));
  const oob = solid.filter((b) => b.x0 < -HALF - 0.01 || b.x1 > HALF + 0.01 || b.z0 < -HALF - 0.01 || b.z1 > HALF + 0.01);
  const F = new Float32Array(X.memory.buffer, X.sim_flags(), 20), nf = big ? 5 : 3, issues = [], notes = [];
  for (let k = 0; k < nf; k++) {
    const x = F[k * 4], z = F[k * 4 + 1], L = 'ABCDE'[k];
    let tx = x, tz = z;
    if (X.sim_dbg_blocked(x, z)) { // the centre is inside a prop (a well, a statue): the zone round it is what players stand in
      let found = false; for (let r = 1; r <= 3 && !found; r++) for (let a = 0; a < 8 && !found; a++) { const px = x + Math.cos(a * 0.785) * r, pz = z + Math.sin(a * 0.785) * r; if (!X.sim_dbg_blocked(px, pz)) { tx = px; tz = pz; found = true; } }
      notes.push(`point ${L}'s centre is inside a prop${found ? '; its zone is open' : ''}`);
      if (!found) issues.push(`point ${L} (${x.toFixed(0)}, ${z.toFixed(0)}) is buried: no open ground within 3 m`);
    }
    for (const s of [-1, 1]) if (!(X.sim_dbg_vpath(s * (HALF - 6), 0, tx, tz, 0) > 0)) issues.push(`point ${L} can't be reached on foot from the ${s < 0 ? 'west' : 'east'} base`);
  }
  if (big && !(X.sim_dbg_vpath(-HALF + 10, 0, HALF - 10, 0, 1) > 0)) issues.push("a tank can't drive from base to base");
  hard += issues.length;
  const cnt = {}; for (const b of solid) cnt[kn(b.k)] = (cnt[kn(b.k)] || 0) + 1;
  console.log(`\n== ${NAMES[map]} (map ${map}) · ${HALF * 2} m · ${solid.length} solid boxes`);
  console.log('   ' + Object.entries(cnt).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${v}`).join(' · '));
  console.log(`   ${issues.length ? 'PROBLEMS:\n     - ' + issues.join('\n     - ') : 'objectives reachable from both bases' + (big ? ', vehicles can cross' : '')}`);
  if (notes.length) console.log('   note: ' + notes.join('; '));
  console.log(`   clipping pairs: ${clip.length}${clip.length ? ' (largest: ' + clip.slice(0, 4).map(([a, b, v]) => `${kn(a.k)}@${((a.x0 + a.x1) / 2).toFixed(0)},${((a.z0 + a.z1) / 2).toFixed(0)} × ${kn(b.k)} ${v.toFixed(2)} m³`).join('; ') + ')' : ''}`);
  console.log(`   floating boxes: ${floating.length}${floating.length ? ' (' + floating.slice(0, 4).map((b) => `${kn(b.k)}@${((b.x0 + b.x1) / 2).toFixed(0)},${((b.z0 + b.z1) / 2).toFixed(0)} y${b.y0.toFixed(1)}`).join('; ') + ')' : ''}`);
  console.log(`   out of bounds: ${oob.length}`);
}
console.log(hard ? `\n${hard} reachability problem(s)` : '\nall maps pass the reachability checks');
process.exit(hard ? 1 : 0);
