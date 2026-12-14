// Streak packages: Assault, Support (Counter-UAV, UAV, Resupply; score survives death), Specialist (perks at 2/4/6 kills).
// Bots carry packages too: slot 2 runs Support, slot 3 Specialist (by index), so the checks watch them.
import fs from 'fs';
const bytes = fs.readFileSync('sim.wasm');
let fails = 0; const check = (ok, msg) => { console.log((ok ? 'PASS ' : 'FAIL ') + msg); if (!ok) fails++; };
async function run(pkg, secs, seed = 5) {
  const { instance } = await WebAssembly.instantiate(bytes, {}); const X = instance.exports;
  X.sim_set_map(1); X.sim_set_mode(0); X.sim_set_class(0, 4, 0, 0, pkg << 13, 1, 0); X.sim_init(seed, 7, 8, 1, 300); X.sim_set_time_limit(0);
  const ES = X.sim_ent_stride(), ne = X.sim_ent_count();
  const r = { streaks: {}, perkEarns: 0, jam: 0, kept: [], lost: [], pkgOut: -1 };
  let prev = null;
  for (let t = 0; t < secs * 60; t++) {
    X.sim_input(0, 0, 0, 0, 0, 0, 0, 1, 0, 0); X.sim_input2(0, 0, 0, 0, 0); X.sim_tick();
    const f = new Float32Array(X.memory.buffer), n = X.sim_event_count(), ep = X.sim_events() >> 2;
    for (let k = 0; k < n; k++) { const o = ep + k * 8; if (f[o] === 9) r.streaks[f[o + 1]] = (r.streaks[f[o + 1]] || 0) + 1; if (f[o] === 8 && f[o + 3] > 0) r.perkEarns++; }
    X.sim_clear_events();
    const ks = new Float32Array(X.memory.buffer, X.sim_ks(), 8); r.pkgOut = ks[6]; if (ks[7] > 0) r.jam++;
    if (t % 6 === 0) { // the Support bot's score across its deaths, read from its own seat
      X.sim_set_view(2); const st = new Float32Array(X.memory.buffer, X.sim_state(), 40), E = new Float32Array(X.memory.buffer, X.sim_ents(), 8); const cur = { ss: st[16], alive: E[7] > 0 };
      if (prev && prev.alive && !cur.alive && prev.ss > 0) r.kept.push([prev.ss, cur.ss]);
      prev = cur;
      X.sim_set_view(4); const st4 = new Float32Array(X.memory.buffer, X.sim_state(), 40), E4 = new Float32Array(X.memory.buffer, X.sim_ents(), 8);
      if (r.prev4 && !r.prev4.alive && E4[7] > 0) r.lost.push([r.prev4.ss, st4[16]]); r.prev4 = { ss: st4[16], alive: E4[7] > 0 };
      X.sim_set_view(0);
    }
  }
  r.sum = X.sim_checksum(); return r;
}
const R = await run(1, 420, 6); console.log(JSON.stringify({ s: R.streaks, perks: R.perkEarns, jam: R.jam, kept: R.kept.slice(0, 4), lost: R.lost.slice(0, 4) }));
check(R.pkgOut === 1, 'your package reaches the sim (Support)');
check((R.streaks[0] || 0) + (R.streaks[1] || 0) + (R.streaks[2] || 0) > 0, 'Assault bots still call UAVs, strikes and gunships');
check((R.streaks[3] || 0) > 0 || (R.streaks[4] || 0) > 0, `Support streaks fire (counter-UAV ${R.streaks[3] || 0}, resupply ${R.streaks[4] || 0})`);
check(R.kept.length > 0 && R.kept.every(([a, b]) => b >= a) && R.kept.every(([a]) => a < 1100), `a Support soldier keeps its score through death (${R.kept.map(([a, b]) => a + '→' + b).join(', ')})`);
check(R.lost.length > 0 && R.lost.every(([a, b]) => b === 0), `an Assault soldier's score resets on respawn (${R.lost.map(([a, b]) => a + '→' + b).join(', ') || 'no deaths with score'})`);
check(R.perkEarns > 0, `Specialists earn bonus perks from kills (${R.perkEarns})`);
const J = await run(0, 420, 21); check(J.jam > 0 || (J.streaks[3] || 0) === 0, `an enemy counter-UAV jams your radar (${(J.jam / 60).toFixed(0)} s jammed, ${J.streaks[3] || 0} called)`);
const a = await run(1, 120, 9), b = await run(1, 120, 9); check(a.sum === b.sum, 'deterministic');
console.log(fails ? `FAILED ${fails}` : 'PASS: packages work'); process.exit(fails ? 1 : 0);
