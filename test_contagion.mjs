import fs from 'fs';
const bytes = fs.readFileSync('sim.wasm');
let fails = 0; const check = (ok, msg) => { console.log((ok ? 'PASS ' : 'FAIL ') + msg); if (!ok) fails++; };
async function run(seed, map, secs, limit) {
  const { instance } = await WebAssembly.instantiate(bytes, {}); const X = instance.exports;
  X.sim_set_map(map); X.sim_set_mode(12); X.sim_set_loadout(0); X.sim_init(seed, 6, 6, 1, 30); X.sim_set_time_limit(limit);
  const ES = X.sim_ent_stride(), ne = X.sim_ent_count(), E = () => new Float32Array(X.memory.buffer, X.sim_ents(), ne * ES);
  const teams = () => new Float32Array(X.memory.buffer, X.sim_mode(), 4)[2] | 0; // the turned head count
  const st = () => new Float32Array(X.memory.buffer, X.sim_state(), 32);
  const r = { at0: teams(), vehicles: X.sim_vehicle_count(), first: -1, max: 0, over: 0, turnedEv: 0 };
  for (let t = 0; t < secs * 60; t++) {
    X.sim_input(0, 0, 0, 0, 0, 0, 0, 1, 0, 0); X.sim_input2(0, 0, 0, 0, 0); X.sim_tick();
    const f = new Float32Array(X.memory.buffer), n = X.sim_event_count(), ep = X.sim_events() >> 2;
    for (let k = 0; k < n; k++) if (f[ep + k * 8] === 21 && f[ep + k * 8 + 2] === 1) r.turnedEv++;
    X.sim_clear_events();
    const n1 = teams(); if (n1 > 0 && r.first < 0) r.first = t / 60; r.max = Math.max(r.max, n1);
    if (st()[7]) { r.over = t / 60; break; }
  }
  r.final = teams(); r.ne = ne; const s = st(); r.my = s[5]; r.their = s[6]; r.sum = X.sim_checksum(); return r;
}
const a = await run(5, 1, 400, 0);
console.log(JSON.stringify(a));
check(a.at0 === 0, 'everyone starts as a survivor');
check(a.vehicles === 0, 'no vehicles in Contagion');
check(a.first >= 5.9 && a.first < 7, `patient zero turns after the calm (${a.first.toFixed(2)} s)`);
check(a.turnedEv >= 3 && a.max >= 4, `the fallen join the turned (${a.turnedEv} turned, peak ${a.max} of ${a.ne})`);
check(a.over > 0 && a.final === a.ne, `with no clock the turned take everyone (over at ${a.over.toFixed(0)} s)`);
const b = await run(5, 1, 100, 25);
console.log(JSON.stringify(b));
check(b.over > 24 && b.over < 26 && b.final < b.ne, `at the horn the survivors hold out (${b.ne - b.final} standing)`);
check(b.my > 0 && b.their === 0 || (b.my === 0), 'the score at the horn hands the win to whoever still stands');
const c = await run(5, 1, 400, 0); check(c.sum === a.sum, 'deterministic');
const d = await run(9, 4, 60, 0); check(d.first > 0 && d.vehicles === 0, 'runs on the large valley too');
console.log(fails ? `FAILED ${fails}` : 'PASS: contagion works'); process.exit(fails ? 1 : 0);
