// Destructible cover on the large maps: staged damage, removal reopens the ground, tanks crush light cover,
// a real match knocks things down, the arenas only lose barricades, and it all stays deterministic.
import fs from 'fs';
const bytes = fs.readFileSync('sim.wasm');
let fails = 0; const check = (ok, msg) => { console.log((ok ? 'PASS ' : 'FAIL ') + msg); if (!ok) fails++; };
async function mk(map, mode = 10, seed = 3) { const { instance } = await WebAssembly.instantiate(bytes, {}); const X = instance.exports; X.sim_set_map(map); X.sim_set_mode(mode); X.sim_init(seed, 11, 12, 1, 30); X.sim_set_time_limit(0); return X; }
const boxes = (X) => { const n = X.sim_box_count(), B = new Float32Array(X.memory.buffer, X.sim_boxes(), n * 7); return Array.from({ length: n }, (_, i) => ({ i, x0: B[i * 7], y0: B[i * 7 + 1], z0: B[i * 7 + 2], x1: B[i * 7 + 3], y1: B[i * 7 + 4], z1: B[i * 7 + 5], k: B[i * 7 + 6] })); };
const evs = (X, out) => { const f = new Float32Array(X.memory.buffer), n = X.sim_event_count(), ep = X.sim_events() >> 2; for (let k = 0; k < n; k++) if (f[ep + k * 8] === 23) out.push(Array.from(f.slice(ep + k * 8 + 1, ep + k * 8 + 7))); X.sim_clear_events(); };
{ // a sandbag wall takes two big blasts, in stages, then the ground under it opens
  const X = await mk(4), bs = boxes(X), sb = bs.find((b) => b.k === 21 && b.x0 < -40 && b.x0 > -44), cx = (sb.x0 + sb.x1) / 2, cz = (sb.z0 + sb.z1) / 2, out = [];
  check(X.sim_box_hp(sb.i) === 520 && X.sim_dbg_blocked(cx, cz) === 1, `a sandbag wall starts whole and solid (${X.sim_box_hp(sb.i)} hp)`);
  X.sim_dbg_blast(cx, cz, 4, 300); evs(X, out); const mid = X.sim_box_hp(sb.i);
  check(mid > 0 && mid < 520 && out.some((e) => e[0] === sb.i), `one blast damages it (${mid.toFixed(0)} hp left, stage ${out.filter((e) => e[0] === sb.i).map((e) => e[1]).join(',')})`);
  X.sim_dbg_blast(cx, cz, 4, 300); evs(X, out);
  check(X.sim_box_hp(sb.i) <= 0 && out.some((e) => e[0] === sb.i && e[1] === 3), 'a second blast destroys it');
  check(X.sim_dbg_blocked(cx, cz) === 0 && boxes(X)[sb.i].y1 < 0, 'its ground is open again and it has left the world');
  const house = bs.find((b) => b.k === 2); X.sim_dbg_blast((house.x0 + house.x1) / 2, (house.z0 + house.z1) / 2, 6, 2000); check(boxes(X)[house.i].y1 > 1, 'houses are not destructible');
}
{ // a full match: rockets, grenades, strikes and tank shells knock cover down by themselves
  const X = await mk(4, 10, 11), out = [];
  for (let t = 0; t < 60 * 300; t++) { X.sim_input(0, 0, 0, 0, 0, 0, 0, 1, 0, 0); X.sim_input2(0, 0, 0, 0, 0); X.sim_tick(); evs(X, out); }
  const gone = out.filter((e) => e[1] === 3), kinds = {}; for (const e of gone) kinds[e[5]] = (kinds[e[5]] || 0) + 1;
  check(out.length > 0, `cover takes damage in a five-minute match (${out.length} stage changes, ${gone.length} destroyed: kinds ${JSON.stringify(kinds)})`);
}
{ // a tank driven into a hedgerow goes through it
  const X = await mk(4, 0, 4040), bs = boxes(X); X.sim_set_mode(0);
  const V = () => new Float32Array(X.memory.buffer, X.sim_vehicles(), X.sim_vehicle_count() * 8), E = () => new Float32Array(X.memory.buffer, X.sim_ents(), 24);
  let tv = 0; for (let v = 0; v < X.sim_vehicle_count(); v++) if (X.sim_vehicle_type(v) === 0 && (v & 1) === 0 && V()[v * 8 + 6] < 0) { tv = v; break; }
  const step = (wx, wz, dx, dz, use) => { X.sim_input(wx, wz, 0, 0, 0, 0, 0, dx, 0, dz); X.sim_input2(0, 0, use ? 1 : 0, 0, 0); X.sim_tick(); X.sim_clear_events(); };
  for (let t = 0; t < 60 * 20; t++) { const e = E(), dx = V()[tv * 8] - e[0], dz = V()[tv * 8 + 2] - e[2], d = Math.hypot(dx, dz); if (d < 3.5) break; step(dx / d, dz / d, dx / d, dz / d, 0); }
  for (let k = 0; k < 4 && V()[tv * 8 + 6] !== 0; k++) { step(0, 0, 1, 0, 1); step(0, 0, 1, 0, 0); }
  const hedgesBefore = boxes(X).filter((b) => b.k === 16 && b.y1 > 0).length;
  // drive toward the nearest hedge
  const h = bs.filter((b) => b.k === 16).sort((a, b) => Math.hypot((a.x0 + a.x1) / 2 - V()[tv * 8], (a.z0 + a.z1) / 2 - V()[tv * 8 + 2]) - Math.hypot((b.x0 + b.x1) / 2 - V()[tv * 8], (b.z0 + b.z1) / 2 - V()[tv * 8 + 2]))[0];
  for (let t = 0; t < 60 * 30 && boxes(X)[h.i].y1 > 0; t++) { const v = V(), dx = (h.x0 + h.x1) / 2 - v[tv * 8], dz = (h.z0 + h.z1) / 2 - v[tv * 8 + 2], d = Math.hypot(dx, dz) || 1; step(dx / d, dz / d, dx / d, dz / d, 0); }
  check(V()[tv * 8 + 6] === 0 && boxes(X)[h.i].y1 < 0, `a tank drives through a hedgerow (${hedgesBefore} hedges before, this one ${boxes(X)[h.i].y1 < 0 ? 'flattened' : 'still standing'})`);
}
{ // the arenas: only barricades break
  const X = await mk(0, 0), bs = boxes(X); X.sim_dbg_blast(0, 0, 60, 5000); const broke = boxes(X).filter((b, i) => b.y1 < 0 && bs[i].y1 > 0);
  check(broke.every((b) => b.k === 20), `on an arena only barricades break (${broke.length} gone)`);
}
{ const a = await mk(4, 10, 21), b = await mk(4, 10, 21); for (let t = 0; t < 60 * 120; t++) for (const X of [a, b]) { X.sim_input(0.2, 0.6, 0, 0, t % 30 < 6 ? 1 : 0, 0, 0, 1, 0, 0); X.sim_input2(0, 0, 0, 0, 0); X.sim_tick(); X.sim_clear_events(); }
  check(a.sim_checksum() === b.sim_checksum(), 'deterministic'); }
console.log(fails ? `FAILED ${fails}` : 'PASS: destruction works'); process.exit(fails ? 1 : 0);
