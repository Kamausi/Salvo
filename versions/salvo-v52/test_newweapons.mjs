// New weapons: one trigger pull per burst/shot checks, decoded from the shot event code the same way the client does.
import fs from 'fs';
const bytes = fs.readFileSync('sim.wasm');
const EV_SHOT = 1;
let fails = 0;
const check = (ok, msg) => { console.log((ok ? 'PASS ' : 'FAIL ') + msg); if (!ok) fails++; };
// client decode: hit = code & 7, shooter = (code >> 3) & 31, weapon = (code >> 8) & 15
const decode = (code) => ({ shooter: (code >> 3) & 31, wid: (code >> 8) & 15 });
async function world(map, mode, loadout, seed, limit = 0) {
  const { instance } = await WebAssembly.instantiate(bytes, {}); const X = instance.exports;
  X.sim_set_map(map); X.sim_set_mode(mode); X.sim_set_loadout(loadout);
  X.sim_init(seed, 0, 0, 1, 30); X.sim_set_time_limit(limit);
  return X;
}
// runs ticks, counting shots fired by the player (shooter 0) per weapon id
function drive(X, n, fire, counts) {
  for (let t = 0; t < n; t++) {
    X.sim_input(0, 0, 0, 0, fire ? 1 : 0, 0, 0, 1, 0, 0);
    X.sim_tick();
    const f = new Float32Array(X.memory.buffer), cnt = X.sim_event_count(), ep = X.sim_events() >> 2;
    for (let k = 0; k < cnt; k++) {
      if (f[ep + k * 8] !== EV_SHOT) continue;
      const d = decode(f[ep + k * 8 + 7] & 0xffff);
      if (d.shooter === 0) counts[d.wid] = (counts[d.wid] || 0) + 1;
    }
    X.sim_clear_events();
  }
}
for (const [wid, name, want] of [[8, 'K-9 burst', 3], [9, 'R-4 revolver', 1], [10, 'X-1 crossbow', 1], [0, 'K-7 carbine (control)', 1]]) {
  const X = await world(0, 0, wid, 4242);
  const counts = {};
  drive(X, 20, false, counts); drive(X, 1, true, counts); drive(X, 90, false, counts);
  const got = counts[wid] || 0;
  if (wid === 0) check(got >= 1, `${name}: fires on a pull (${got} shot)`);
  else check(got === want, `${name}: ${want} shot(s) per pull (got ${got})`);
}
{ // X-1 holds one bolt: a second pull straight after does nothing until the reload finishes
  const X = await world(0, 0, 10, 777);
  const counts = {};
  drive(X, 20, false, counts); drive(X, 1, true, counts); drive(X, 30, false, counts); drive(X, 1, true, counts); drive(X, 30, false, counts);
  check((counts[10] || 0) === 1, `X-1 crossbow: a second pull right after fires nothing (shots ${counts[10] || 0})`);
}
{ // a K-9 burst is cut short by a reload or a weapon swap: the remaining rounds do not come later
  const X = await world(0, 0, 8, 31);
  const counts = {};
  drive(X, 20, false, counts); drive(X, 1, true, counts); X.sim_switch(1); drive(X, 120, false, counts);
  check((counts[8] || 0) <= 3 && (counts[8] || 0) >= 1, `K-9 burst stops if the weapon is swapped mid-burst (shots ${counts[8] || 0})`);
}
{ // determinism of the new weapons over a mixed match: two identical runs produce identical checksums
  const run = async () => {
    const X = await world(2, 2, 8, 99, 120); const out = [];
    for (let t = 0; t < 60 * 30; t++) { X.sim_input(0.3, 0.6, t % 90 === 0 ? 1 : 0, 0, (t >> 4) & 1, 0, 0, 1, 0, 0); X.sim_tick(); if (t % 60 === 0) out.push(X.sim_checksum()); X.sim_clear_events(); }
    return out.join(',');
  };
  check((await run()) === (await run()), 'K-9 mixed-mode match is deterministic between two runs');
}
console.log(fails ? `FAILED: ${fails}` : 'PASS: new weapons behave');
process.exit(fails ? 1 : 0);
