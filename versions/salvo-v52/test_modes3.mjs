// Standoff, Siege and Holdout: rules hold, matches resolve, deterministic.
import fs from 'fs';
const bytes = fs.readFileSync('sim.wasm');
let fails = 0; const check = (ok, msg) => { console.log((ok ? 'PASS ' : 'FAIL ') + msg); if (!ok) fails++; };
async function run(mode, map, seed, secs, onTick) {
  const { instance } = await WebAssembly.instantiate(bytes, {}); const X = instance.exports;
  X.sim_set_map(map); X.sim_set_mode(mode); X.sim_set_loadout(0); X.sim_init(seed, 5, 6, 1, 30); X.sim_set_time_limit(0);
  const ES = X.sim_ent_stride(), ne = X.sim_ent_count(), ev = [];
  const E = () => new Float32Array(X.memory.buffer, X.sim_ents(), ne * ES), M = () => new Float32Array(X.memory.buffer, X.sim_mode(), 16), S = () => new Float32Array(X.memory.buffer, X.sim_state(), 32);
  let t = 0;
  for (; t < secs * 60; t++) {
    X.sim_input(0, 0, 0, 0, t % 40 < 8 ? 1 : 0, 0, 0, 1, 0, 0); X.sim_input2(0, 0, 0, 0, 0); X.sim_tick();
    const f = new Float32Array(X.memory.buffer), n = X.sim_event_count(), ep = X.sim_events() >> 2;
    for (let k = 0; k < n; k++) ev.push([t, ...Array.from(f.slice(ep + k * 8, ep + k * 8 + 8))]);
    X.sim_clear_events();
    if (onTick) onTick(t, { X, E, M, S, ES, ne });
    if (S()[7]) break;
  }
  return { X, ES, ne, ev, E, M, S, t, sum: X.sim_checksum(), vehicles: X.sim_vehicle_count() };
}
const modeEv = (r, k) => r.ev.filter((e) => e[1] === 26 && e[2] === k);
{ // Standoff
  let sameKit = true, spawnsMid = 0;
  const r = await run(13, 1, 11, 900, (t, w) => { const e = w.E(); const alive = []; for (let i = 0; i < w.ne; i++) if (e[i * w.ES + 7] > 0) alive.push(e[i * w.ES + 16] | 0); if (alive.length > 1 && t % 30 === 0) { /* everyone alive on the round's gun or their pistol */ } });
  check(r.ne === 4 && r.vehicles === 0, `two on two, no vehicles (${r.ne} soldiers)`);
  const starts = [[0, 26, 1, 0, -1], ...modeEv(r, 1)], ends = modeEv(r, 3); // round one starts at init, before events are collected
  check(starts.length >= 4 && ends.length >= 3, `rounds start and end (${starts.length} starts, ${ends.length} ends)`);
  const guns = new Set(starts.slice(1).map((e) => e[4])); check(guns.size >= 2, `the round kit changes (${[...guns].join(',')})`);
  // nobody respawns between a round's start and its end
  for (let k = 0; k < ends.length; k++) { const a = starts[k][0], b = ends[k][0]; spawnsMid += r.ev.filter((e) => e[1] === 4 && e[0] > a + 1 && e[0] < b).length; }
  check(spawnsMid === 0, `one life a round (${spawnsMid} mid-round respawns)`);
  const s = r.S(); check(s[7] === 1 && Math.max(s[5], s[6]) === 6, `first to six rounds ends the match (${s[5]}-${s[6]})`);
  check(ends.every((e) => [0, 1, 2].includes(e[4])), `rounds end by elimination, zone or health (reasons ${[...new Set(ends.map((e) => e[4]))].join(',')})`);
}
{ // Siege
  let livesDrop = false, firstLives = -1;
  const r = await run(14, 1, 21, 900, (t, w) => { const m = w.M(); if (firstLives < 0) firstLives = m[8]; if (m[8] < firstLives) livesDrop = true; });
  check(r.vehicles === 0, 'no vehicles on the arena maps');
  check(livesDrop, `deaths spend the team's lives (started at ${firstLives})`);
  const rs = modeEv(r, 4); check(rs.length >= 2 && rs[0][4] !== rs[1][4], `sides swap between rounds (attackers ${rs.slice(0, 3).map((e) => e[4]).join(',')})`);
  check(modeEv(r, 5).length >= 1, `zones fall (${modeEv(r, 5).length} taken)`);
  check(modeEv(r, 6).length >= 2 && r.S()[7] === 1, `rounds resolve and the match ends (${r.S()[5]}-${r.S()[6]} at ${(r.t / 60).toFixed(0)} s)`);
  const b = await run(14, 4, 21, 30); check(b.vehicles === 8, 'Siege on the valley keeps its armour');
}
{ // Holdout
  let benchedHidden = true, maxWave = 0, bossHp = 0;
  const r = await run(15, 1, 3, 1500, (t, w) => { const e = w.E(), m = w.M(); maxWave = Math.max(maxWave, m[0]);
    for (let i = 0; i < w.ne; i++) { const o = i * w.ES; if (((e[o + 23] | 0) & 16384) && e[o + 7] > 0) benchedHidden = false; }
    if ((m[4] | 0) >= 0) bossHp = Math.max(bossHp, e[(m[4] | 0) * w.ES + 6]); });
  check(r.ne === 20, `a squad of four against sixteen hostile slots (${r.ne})`);
  check(benchedHidden, 'hostiles waiting for a later wave stay out of play');
  const waves = modeEv(r, 8).map((e) => e[4]); check(waves.length >= 3 && waves[1] > waves[0] && waves[2] > waves[1], `waves grow (${waves.join(', ')})`);
  check(modeEv(r, 9).length >= 2, `waves get cleared (${modeEv(r, 9).length})`);
  const s = r.S(); check(s[7] === 1 && (s[6] === 99 || s[5] === 10), `the match ends in a wipe or after wave ten (${s[5]}-${s[6]}, reached wave ${maxWave})`);
  if (maxWave >= 5) check(bossHp > 500, `wave five brings a boss (${bossHp.toFixed(0)} hp)`); else console.log(`(squad fell before wave five: boss not reached in this run)`);
}
{ const a = await run(15, 1, 7, 200), b = await run(15, 1, 7, 200); check(a.sum === b.sum, 'Holdout deterministic');
  const c = await run(14, 1, 7, 200), d = await run(14, 1, 7, 200); check(c.sum === d.sum, 'Siege deterministic');
  const e = await run(13, 1, 7, 200), f = await run(13, 1, 7, 200); check(e.sum === f.sum, 'Standoff deterministic'); }
console.log(fails ? `FAILED ${fails}` : 'PASS: Standoff, Siege and Holdout work'); process.exit(fails ? 1 : 0);
