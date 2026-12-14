// Breakthrough on Kestrel Valley, 12 v 12 bots: sectors fall in order, attacker tickets are spent, the match resolves,
// and anti-tank bots put rockets into tanks. Deterministic.
import fs from 'fs';
const bytes = fs.readFileSync('sim.wasm');
let fails = 0; const check = (ok, msg) => { console.log((ok ? 'PASS ' : 'FAIL ') + msg); if (!ok) fails++; };
const EV_TANK = 25, EV_THROW = 5;
async function run(seed, ticks) {
  const { instance } = await WebAssembly.instantiate(bytes, {}); const X = instance.exports;
  X.sim_set_map(4); X.sim_set_mode(11); X.sim_set_loadout(0);
  X.sim_init(seed, 11, 12, 1, 30); X.sim_set_time_limit(0); X.sim_spectate(1);
  const st = () => new Float32Array(X.memory.buffer, X.sim_state(), 40);
  const t0 = [st()[5], st()[6]]; let rockets = 0, hullHits = 0, wrecks = 0, sectorAt = {}, minTickets = t0[0], t = 0;
  for (; t < ticks; t++) {
    X.sim_tick();
    const f = new Float32Array(X.memory.buffer), n = X.sim_event_count(), ep = X.sim_events() >> 2;
    for (let k = 0; k < n; k++) { const o = ep + k * 8; if (f[o] === EV_THROW && (f[o + 5] | 0) === 12) rockets++; if (f[o] === EV_TANK) { if (f[o + 4] === 2) hullHits++; if (f[o + 4] === 3) wrecks++; } }
    X.sim_clear_events();
    const sec = X.sim_bt_sector(); if (!(sec in sectorAt)) sectorAt[sec] = +(t / 60).toFixed(0);
    minTickets = Math.min(minTickets, st()[5]);
    if (st()[7]) break;
  }
  return { t0, end: [st()[5], st()[6]], over: st()[7], secs: +(t / 60).toFixed(0), sectorAt, minTickets, rockets, hullHits, wrecks, sum: X.sim_checksum() };
}
const a = await run(2024, 60 * 60 * 20); // a slow attack can take a while; in play the time limit ends it sooner
console.log(JSON.stringify(a));
check(a.t0[0] === 210 && a.t0[1] === 3, `attackers start with 210 tickets on the valley, defenders hold 3 sectors (${a.t0})`);
check(a.minTickets < 180, `attacker deaths spend tickets (lowest ${a.minTickets})`);
check(Object.keys(a.sectorAt).length >= 2, `the front moves: sectors reached ${JSON.stringify(a.sectorAt)}`);
check(a.over === 1, `the match resolves (after ${a.secs}s: attackers ${a.end[0]}, sectors left ${a.end[1]})`);
check(a.rockets >= 1, `anti-tank bots fire rockets (${a.rockets})`);
check(a.hullHits + a.wrecks >= 1, `tanks take hits (${a.hullHits} hull hits, ${a.wrecks} destroyed)`);
const b = await run(99, 60 * 60 * 2), c = await run(99, 60 * 60 * 2);
check(b.sum === c.sum, `deterministic (${b.sum} / ${c.sum})`);
console.log(fails ? `FAILED ${fails}` : 'PASS: breakthrough works');
process.exit(fails ? 1 : 0);
