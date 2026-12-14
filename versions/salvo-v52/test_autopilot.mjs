// Autopilot: plays every map x mode with a fuzzed player (random movement, aim, fire, jumps, stances, use, swaps, throws)
// plus a full bot lobby, and reports anything that looks like a bug: non-finite or out-of-bounds soldiers and tanks,
// bots frozen in place for a long time, matches where nothing ever scores, and crashes.
import fs from 'fs';
const bytes = fs.readFileSync('sim.wasm');
const MAPS = ['Vellara', 'Ferro Yard', 'Kessa Ridge', 'Harra Wells', 'Kestrel Valley', 'Qarat Basin', 'Varn Crossing'];
const MODES = ['TDM', 'DOM', 'FFA', 'KC', 'HP', 'SND', 'CTF', 'GUN', 'OITC', 'SHARP', 'CONQ', 'BT', 'CTG', 'SO', 'SG', 'HO'];
const SECONDS = +(process.env.SECONDS || 120);
const issues = [];
let rngS = 12345; const rnd = () => ((rngS = (rngS * 1103515245 + 12345) >>> 0) / 4294967296);
for (let map = 0; map < MAPS.length; map++) for (let mode = 0; mode < MODES.length; mode++) {
  if (MODES[mode] === 'SO' && map >= 4) continue; // Standoff is two on two: the game only offers it on the arenas
  const tag = `${MAPS[map]} / ${MODES[mode]}`;
  try {
    const { instance } = await WebAssembly.instantiate(bytes, {}); const X = instance.exports;
    X.sim_set_map(map); X.sim_set_mode(mode); X.sim_set_loadout(0);
    const big = map >= 4, allies = big ? 11 : 3, enemies = big ? 12 : 4;
    X.sim_init(1000 + map * 31 + mode, allies, enemies, 1, 30); X.sim_set_time_limit(0);
    const half = X.sim_half(), ES = X.sim_ent_stride(), ne = X.sim_ent_count();
    const last = [], frozen = new Array(ne).fill(0); let scoreSeen = false, s0 = null, worstFrozen = 0, frozeAt = null;
    let wx = 0, wz = 0, dx = 1, dz = 0, dy = 0;
    for (let t = 0; t < SECONDS * 60; t++) {
      if (t % 20 === 0) { const a = rnd() * 6.283; wx = Math.cos(a) * (rnd() < 0.8 ? 1 : 0); wz = Math.sin(a) * (rnd() < 0.8 ? 1 : 0); const b = rnd() * 6.283; dx = Math.cos(b); dz = Math.sin(b); dy = (rnd() - 0.5) * 0.6; }
      X.sim_input(wx, wz, rnd() < 0.02 ? 1 : 0, rnd() < 0.3 ? 1 : 0, rnd() < 0.4 ? 1 : 0, rnd() < 0.005 ? 1 : 0, rnd() < 0.2 ? 1 : 0, dx, dy, dz);
      X.sim_input2(rnd() < 0.05 ? 1 : 0, rnd() < 0.02 ? 1 : 0, rnd() < 0.03 ? 1 : 0, 0, rnd() < 0.005 ? 1 : 0);
      if (rnd() < 0.003) X.sim_switch(-1);
      if (rnd() < 0.002) X.sim_throw();
      X.sim_tick(); X.sim_clear_events();
      if (t % 60) continue;
      const E = new Float32Array(X.memory.buffer, X.sim_ents(), ne * ES), st = new Float32Array(X.memory.buffer, X.sim_state(), 40);
      let kills = 0; for (let i = 0; i < ne; i++) kills += E[i * ES + 14];
      const sc = [2, 7, 9, 12].includes(mode) ? kills : st[5] + st[6]; if (s0 === null) s0 = sc; else if (sc !== s0) scoreSeen = true;
      for (let i = 0; i < ne; i++) {
        const o = i * ES, x = E[o], y = E[o + 1], z = E[o + 2], alive = E[o + 7] > 0, inTank = ((E[o + 23] | 0) & 4096) !== 0;
        if (![x, y, z, E[o + 6]].every(Number.isFinite)) { issues.push(`${tag}: soldier ${i} has a non-finite position or health at ${t / 60}s`); break; }
        if (alive && (Math.abs(x) > half + 2 || Math.abs(z) > half + 2 || y < -1 || y > 40)) issues.push(`${tag}: soldier ${i} out of bounds (${x.toFixed(1)}, ${y.toFixed(1)}, ${z.toFixed(1)}) at ${t / 60}s`);
        if (i > 0 && alive && !inTank && last[i] && Math.hypot(x - last[i][0], z - last[i][1]) < 0.3) frozen[i]++; else frozen[i] = 0;
        if (frozen[i] > worstFrozen) { worstFrozen = frozen[i]; const d = X.sim_bot_dbg ? X.sim_bot_dbg(i) : 0; frozeAt = [i, x.toFixed(1), z.toFixed(1), `mode ${d & 3} path ${(d >> 20) & 255}/${(d >> 2) & 255} y ${y.toFixed(2)} stance ${E[o + 20]}`]; }
        last[i] = [x, z];
      }
      const nv = X.sim_vehicle_count(), V = new Float32Array(X.memory.buffer, X.sim_vehicles(), nv * 8);
      for (let v = 0; v < nv; v++) { const x = V[v * 8], z = V[v * 8 + 2]; if (!Number.isFinite(x) || !Number.isFinite(z) || Math.abs(x) > half + 3 || Math.abs(z) > half + 3) issues.push(`${tag}: tank ${v} broken or out of bounds (${x}, ${z})`); }
    }
    const scoring = !['SND', 'OITC', 'SG'].includes(MODES[mode]) && !(MODES[mode] === 'CTF' && SECONDS < 300); // rounds and lives can legitimately keep the score still for two minutes
    if (scoring && !scoreSeen) issues.push(`${tag}: no score change in ${SECONDS}s`);
    if (worstFrozen >= 45) issues.push(`${tag}: bot ${frozeAt[0]} stood frozen for ${worstFrozen}s at (${frozeAt[1]}, ${frozeAt[2]}) [${frozeAt[3]}]`);
    process.stdout.write('.');
  } catch (e) { issues.push(`${tag}: CRASH ${e.message}`); process.stdout.write('X'); }
}
console.log(`\n${MAPS.length * MODES.length} matches, ${SECONDS}s each`);
const uniq = [...new Set(issues)];
console.log(uniq.length ? uniq.slice(0, 40).join('\n') + (uniq.length > 40 ? `\n…and ${uniq.length - 40} more` : '') : 'no issues found');
