// Squads on the large maps: bots stay with their squad leader, and your own squad follows you.
// Before squads (v27): about 39 m, 36 m and 42 m.
import fs from 'fs';
const bytes = fs.readFileSync(process.argv[2] || 'sim.wasm');
let fails = 0; const check = (ok, msg) => { console.log((ok ? 'PASS ' : 'FAIL ') + msg); if (!ok) fails++; };
const tanker = (i) => i !== 0 && i % 4 === 1;
async function run(mode, map, seed, followPlayer) {
  const { instance } = await WebAssembly.instantiate(bytes, {}); const X = instance.exports;
  X.sim_set_map(map); X.sim_set_mode(mode); X.sim_init(seed, 15, 16, 1, 30); X.sim_set_time_limit(0);
  let sum = 0, n = 0, pd = 0, pn = 0, t0 = 0;
  for (let t = 0; t < 60 * 240; t++) {
    // the player walks from spawn toward the middle, then holds
    const E0 = new Float32Array(X.memory.buffer, X.sim_ents(), 24), px = E0[0], pz = E0[2];
    let wx = 0, wz = 0; if (followPlayer) { const d = Math.hypot(px, pz); if (d > 20) { wx = -px / d; wz = -pz / d; } }
    X.sim_input(wx, wz, 0, 0, 0, 0, 0, wx || 1, 0, wz); X.sim_input2(0, 0, 0, 0, 0); X.sim_tick(); X.sim_clear_events();
    if (t % 60 || t < 60 * 20) continue;
    const ne = X.sim_ent_count(), E = new Float32Array(X.memory.buffer, X.sim_ents(), ne * 24);
    const team = (i) => E[i * 24 + 8] | 0, alive = (i) => E[i * 24 + 7] > 0, inVeh = (i) => (E[i * 24 + 23] | 0) & (4096 | 8192);
    for (const tm of [0, 1]) {
      const inf = []; for (let i = 0; i < ne; i++) if (team(i) === tm && !tanker(i)) inf.push(i);
      for (let s = 0; s * 4 < inf.length; s++) {
        const sq = inf.slice(s * 4, s * 4 + 4), L = sq.find((i) => alive(i)); if (L === undefined) continue;
        for (const i of sq) { if (i === L || !alive(i) || inVeh(i) || inVeh(L)) continue; const d = Math.hypot(E[i * 24] - E[L * 24], E[i * 24 + 2] - E[L * 24 + 2]); sum += d; n++; if (L === 0) { pd += d; pn++; } }
      }
    }
  }
  return { mean: sum / n, n, player: pn ? pd / pn : NaN };
}
const cq = await run(10, 4, 5, true);
check(cq.mean < 24, `Conquest on the valley: squadmates average ${cq.mean.toFixed(1)} m from their leader (${cq.n} samples)`);
check(cq.player < 28, `your squad keeps within ${cq.player.toFixed(1)} m of you`);
const bt = await run(11, 5, 9, false);
check(bt.mean < 26, `Breakthrough on the basin: squadmates average ${bt.mean.toFixed(1)} m from their leader`);
console.log(fails ? `${fails} FAILED` : 'ALL PASS'); process.exit(fails ? 1 : 0);
