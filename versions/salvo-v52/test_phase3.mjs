// Extended bot simulations with objective-scoring checks, for every mode on every map.
// Each match runs to its end (score or time limit) with the human slot sitting out as a spectator,
// and is checked for finite state, consistent kill accounting, objective events and stuck soldiers.
import fs from 'fs';
const bytes = fs.readFileSync('sim.wasm');
const NAMES = ['TDM', 'DOM', 'FFA', 'KC', 'HP', 'SND', 'CTF', 'GUN', 'OITC', 'SHARP'];
// objective events each mode must produce in a full match: event type -> description
const NEED = { 1: [[12, 'flag captures']], 3: [[15, 'tags collected']], 4: [[19, 'zone rotations'], [13, 'zone scoring']], 5: [[16, 'rounds']], 6: [[18, 'flag pickups']], 7: [[20, 'gun promotions']], 8: [[21, 'eliminations']], 9: [[14, 'weapon swaps']] };
let fails = 0;
const seeds = +(process.argv[2] || 2);
for (let mode = 0; mode < 10; mode++) for (let map = 0; map < 4; map++) for (let si = 0; si < seeds; si++) {
  const { instance } = await WebAssembly.instantiate(bytes, {}); const X = instance.exports;
  X.sim_set_map(map); X.sim_set_mode(mode); X.sim_spectate(1);
  X.sim_init(1000 + si * 7919 + mode * 31 + map, 5, 6, 1, 30); X.sim_spectate(1); X.sim_set_time_limit(mode === 5 ? 0 : 600);
  const ne = X.sim_ent_count(), ES = X.sim_ent_stride();
  const ev = {}, moved = new Float64Array(ne), last = []; let kills = 0, nan = 0, t = 0;
  const F = () => new Float32Array(X.memory.buffer);
  while (!X.sim_match_over() && t < 60 * 60 * 15) {
    X.sim_tick(); t++;
    const f = F(), n = X.sim_event_count(), ep = X.sim_events() >> 2;
    for (let k = 0; k < n; k++) { const ty = f[ep + k * 8]; ev[ty] = (ev[ty] || 0) + 1; if (ty === 3) kills++; }
    X.sim_clear_events();
    if (t % 30 === 0) {
      const p = X.sim_ents() >> 2;
      for (let i = 1; i < ne; i++) {
        const o = p + i * ES; for (let k = 0; k < 12; k++) if (!Number.isFinite(f[o + k])) nan++;
        if (f[o + 7] > 0 && last[i]) moved[i] += Math.hypot(f[o] - last[i][0], f[o + 2] - last[i][1]);
        last[i] = [f[o], f[o + 2]];
      }
    }
  }
  const f = F(), p = X.sim_ents() >> 2, st = X.sim_state() >> 2;
  let sumK = 0; for (let i = 0; i < ne; i++) sumK += f[p + i * ES + 14];
  const stuck = []; for (let i = 1; i < ne; i++) if (moved[i] < 25) stuck.push(i);
  const problems = [];
  if (nan) problems.push(`${nan} non-finite values`);
  if (!X.sim_match_over()) problems.push('never ended');
  // kills credited to soldiers can't exceed kill events (suicides and streak kills are events without credit)
  if (sumK > kills) problems.push(`kill credit ${sumK} > kill events ${kills}`);
  if (mode !== 8 && mode !== 5 && kills < 10) problems.push(`only ${kills} kills`);
  for (const [ty, what] of NEED[mode] || []) if (!ev[ty]) problems.push(`no ${what}`);
  if (stuck.length > 1) problems.push(`stuck soldiers ${stuck.join(',')}`);
  const lim = f[st + 8], a = f[st + 5], b = f[st + 6];
  if (![2, 7, 8, 9].includes(mode) && Math.max(a, b) > lim + (mode === 1 || mode === 4 ? 40 : 1)) problems.push(`score ${a}-${b} past limit ${lim}`);
  const ok = problems.length === 0; if (!ok) fails++;
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${NAMES[mode].padEnd(5)} map${map} seed${si} ${(t / 60).toFixed(0).padStart(4)}s score ${a}-${b} kills ${kills} ${problems.join('; ')}`);
}
console.log(fails ? `${fails} FAILED` : 'PASS: all modes, all maps');
process.exit(fails ? 1 : 0);
