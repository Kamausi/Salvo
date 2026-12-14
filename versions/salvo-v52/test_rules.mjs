// Match rules: Hardcore, Cranked, Headshots only. Deterministic.
import fs from 'fs';
const bytes = fs.readFileSync('sim.wasm');
let fails = 0; const check = (ok, msg) => { console.log((ok ? 'PASS ' : 'FAIL ') + msg); if (!ok) fails++; };
async function run(rules, secs, seed = 5, mode = 0) {
  const { instance } = await WebAssembly.instantiate(bytes, {}); const X = instance.exports;
  X.sim_set_map(1); X.sim_set_mode(mode); X.sim_set_rules(rules); X.sim_init(seed, 5, 6, 1, 200); X.sim_set_time_limit(0);
  const ES = X.sim_ent_stride(), ne = X.sim_ent_count(), r = { maxHp: 0, kills: 0, bodyDmg: 0, headDmg: 0, crankMax: 0, crankBlasts: 0, deaths: 0 };
  for (let t = 0; t < secs * 60; t++) {
    X.sim_input(0, 0, 0, 0, 0, 0, 0, 1, 0, 0); X.sim_input2(0, 0, 0, 0, 0); X.sim_tick();
    const f = new Float32Array(X.memory.buffer), n = X.sim_event_count(), ep = X.sim_events() >> 2;
    for (let k = 0; k < n; k++) { const o = ep + k * 8; if (f[o] === 2) { const src = f[o + 6] | 0; if ((src & 3) === 0 && (src >> 2) <= 10) r.bodyDmg += f[o + 5]; if ((src & 3) === 1) r.headDmg += f[o + 5]; } if (f[o] === 3) { r.kills++; if (f[o + 1] === f[o + 2]) r.deaths++; } }
    X.sim_clear_events();
    const E = new Float32Array(X.memory.buffer, X.sim_ents(), ne * ES); for (let i = 0; i < ne; i++) if (E[i * ES + 7] > 0) r.maxHp = Math.max(r.maxHp, E[i * ES + 6]);
    if (rules & 2 && t % 30 === 0) { for (let i = 0; i < ne; i++) { X.sim_set_view(i); r.crankMax = Math.max(r.crankMax, new Float32Array(X.memory.buffer, X.sim_mode(), 32)[30]); } X.sim_set_view(0); }
    r.rulesOut = new Float32Array(X.memory.buffer, X.sim_mode(), 32)[31];
  }
  r.sum = X.sim_checksum(); return r;
}
const base = await run(0, 90);
const hc = await run(1, 90); console.log(JSON.stringify(hc));
check(hc.maxHp <= 30.01 && base.maxHp > 99, `Hardcore: soldiers have 30 health (${hc.maxHp.toFixed(1)} vs ${base.maxHp.toFixed(0)})`);
check(hc.kills > base.kills, `Hardcore: fights end faster (${hc.kills} kills vs ${base.kills})`);
const ck = await run(2, 150); console.log(JSON.stringify(ck));
check(ck.crankMax > 29 && ck.rulesOut === 2, `Cranked: a kill lights a 30 s fuse (longest fuse seen ${ck.crankMax.toFixed(1)} s)`);
check(ck.deaths > 0, `Cranked: run out of time and you blow (${ck.deaths} self-kills)`);
const hs = await run(4, 120); console.log(JSON.stringify(hs));
check(hs.bodyDmg === 0 && hs.headDmg > 0 && hs.kills > 0, `Headshots only: body shots do nothing, heads still count (${hs.kills} kills)`);
const a = await run(7, 60, 9), b = await run(7, 60, 9); check(a.sum === b.sum, 'all three together: deterministic');
check(a.sum !== (await run(0, 60, 9)).sum, 'rules change the match fingerprint');
console.log(fails ? `FAILED ${fails}` : 'PASS: rules work'); process.exit(fails ? 1 : 0);
