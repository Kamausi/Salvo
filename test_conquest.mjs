// Conquest on Kestrel Valley, 12 v 12 bots (the player slot spectates): five points, tickets, captures, spread, speed, determinism.
import fs from 'fs';
const bytes = fs.readFileSync('sim.wasm');
let fails = 0; const check = (ok, msg) => { console.log((ok ? 'PASS ' : 'FAIL ') + msg); if (!ok) fails++; };
const EV_FLAG = 12;
async function run(seed, ticks) {
  const { instance } = await WebAssembly.instantiate(bytes, {}); const X = instance.exports;
  X.sim_set_map(4); X.sim_set_mode(10); X.sim_set_loadout(0);
  X.sim_init(seed, 11, 12, 1, 30); X.sim_set_time_limit(0); X.sim_spectate(1);
  const st = () => new Float32Array(X.memory.buffer, X.sim_state(), 40);
  const flags = () => { const n = X.sim_flag_count(), f = new Float32Array(X.memory.buffer, X.sim_flags(), n * 4); return Array.from({ length: n }, (_, k) => ({ x: f[k * 4], z: f[k * 4 + 1], prog: f[k * 4 + 2], owner: f[k * 4 + 3] })); };
  const t0 = X.sim_tick_count(); const tickets0 = [st()[5], st()[6]];
  let caps = 0, maxX = 0, maxAbsZ = 0; const t1 = performance.now();
  for (let t = 0; t < ticks; t++) {
    X.sim_tick();
    const f = new Float32Array(X.memory.buffer), n = X.sim_event_count(), ep = X.sim_events() >> 2;
    for (let k = 0; k < n; k++) if (f[ep + k * 8] === EV_FLAG && f[ep + k * 8 + 2] >= 0) caps++;
    X.sim_clear_events();
    if (t % 300 === 0) { const E = new Float32Array(X.memory.buffer, X.sim_ents(), X.sim_ent_count() * X.sim_ent_stride()); for (let i = 1; i < X.sim_ent_count(); i++) { const o = i * X.sim_ent_stride(); if (E[o + 7] > 0) { maxX = Math.max(maxX, Math.abs(E[o])); maxAbsZ = Math.max(maxAbsZ, Math.abs(E[o + 2])); } } }
    if (st()[7]) break;
  }
  const ms = (performance.now() - t1) / (X.sim_tick_count() - t0);
  return { X, half: X.sim_half(), nflag: X.sim_flag_count(), flags: flags(), tickets0, tickets: [st()[5], st()[6]], over: st()[7], caps, ms, maxX, maxAbsZ, sum: X.sim_checksum(), boxes: X.sim_box_count(), tanks: X.sim_vehicle_count() };
}
const a = await run(5150, 60 * 60 * 5);
console.log(JSON.stringify({ half: a.half, nflag: a.nflag, boxes: a.boxes, tanks: a.tanks, tickets0: a.tickets0, tickets: a.tickets, over: a.over, caps: a.caps, msPerTick: +a.ms.toFixed(3), reachX: +a.maxX.toFixed(1), reachZ: +a.maxAbsZ.toFixed(1), owners: a.flags.map((f) => f.owner), at: a.flags.map((f) => [f.x, f.z]) }));
check(a.half === 100, 'valley is 200 m across');
check(a.nflag === 5, 'five capture points');
check(a.tanks === 8, 'four tanks and four jeeps on the valley (two of each per side)');
check(a.tickets[0] < a.tickets0[0] || a.tickets[1] < a.tickets0[1], `tickets fall (${a.tickets0} -> ${a.tickets})`);
check(a.caps >= 2, `points change hands (${a.caps} captures)`);
check(a.maxX > 40, `bots spread across the map (furthest |x| ${a.maxX.toFixed(1)} m)`);
check(a.ms < 2.5, `sim stays fast: ${a.ms.toFixed(3)} ms per tick with 24 bots`);
const b = await run(5150, 60 * 60 * 2), c = await run(5150, 60 * 60 * 2);
check(b.sum === c.sum, `deterministic over two minutes (${b.sum} / ${c.sum})`);
console.log(fails ? `FAILED ${fails}` : 'PASS: conquest works');
process.exit(fails ? 1 : 0);
