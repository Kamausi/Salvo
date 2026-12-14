// Standing wheat on Kestrel Valley: bots can't pick out a crouched soldier past 14 m or a prone one past 4 m, until they fire.
import fs from 'fs';
const bytes = fs.readFileSync('sim.wasm');
let fails = 0; const check = (ok, msg) => { console.log((ok ? 'PASS ' : 'FAIL ') + msg); if (!ok) fails++; };
const { instance } = await WebAssembly.instantiate(bytes, {}); const X = instance.exports;
X.sim_set_map(4); X.sim_set_mode(0); X.sim_init(7, 3, 4, 1, 30); X.sim_set_time_limit(0);
const bot = 4; // first enemy
const at = (stance, d) => { X.sim_dbg_place(0, -25, 46, stance); X.sim_dbg_place(bot, -25, 46 - d, 0); return X.sim_dbg_cansee(bot, 0); };
check(at(0, 20) === 1, 'standing in the wheat: seen at 20 m');
check(at(1, 20) === 0, 'crouched in the wheat: hidden at 20 m');
check(at(1, 10) === 1, 'crouched in the wheat: seen at 10 m');
check(at(2, 8) === 0, 'prone in the wheat: hidden at 8 m');
check(at(2, 3) === 1, 'prone in the wheat: seen at 3 m');
at(1, 20); X.sim_dbg_reveal(0, 2); check(X.sim_dbg_cansee(bot, 0) === 1, 'firing gives a crouched soldier away');
X.sim_dbg_place(0, -25, 10, 1); X.sim_dbg_place(bot, -25, -10, 0); check(X.sim_dbg_cansee(bot, 0) === 1, 'crouched on open ground: seen at 20 m');
X.sim_dbg_place(bot, -25, 46, 1); X.sim_dbg_place(0, -25, 26, 0); check(X.sim_dbg_cansee(0, bot) === 1, 'the player is not fooled by the rule (it only applies to bots)');
// in an arena the rule never applies
X.sim_set_map(0); X.sim_init(7, 3, 4, 1, 30); X.sim_dbg_place(0, -2, 0, 2); X.sim_dbg_place(bot, -2, 12, 0);
check(X.sim_dbg_cansee(bot, 0) === 1, 'no crops on Vellara: prone at 12 m is seen');
{ // in a real Conquest match on the valley, bots crossing the wheat keep low
  const { instance } = await WebAssembly.instantiate(bytes, {}); const Y = instance.exports;
  Y.sim_set_map(4); Y.sim_set_mode(10); Y.sim_init(21, 15, 16, 1, 30); Y.sim_set_time_limit(0);
  const F = [[-37.5, -14, 22.5, 48], [14, 37.5, -48, -22.5], [-77.5, -42, 22, 70], [42, 77.5, -70, -22]];
  let inC = 0, low = 0, out = 0, outLow = 0;
  for (let t = 0; t < 60 * 180; t++) {
    Y.sim_input(0, 0, 0, 0, 0, 0, 0, 1, 0, 0); Y.sim_input2(0, 0, 0, 0, 0); Y.sim_tick(); Y.sim_clear_events();
    if (t % 30) continue;
    const n = Y.sim_ent_count(), E = new Float32Array(Y.memory.buffer, Y.sim_ents(), n * 24);
    for (let i = 1; i < n; i++) { const o = i * 24; if (!(E[o + 7] > 0)) continue; const x = E[o], z = E[o + 2], st = (E[o + 20] | 0) & 3;
      if (F.some((r) => x > r[0] && x < r[1] && z > r[2] && z < r[3])) { inC++; if (st) low++; } else { out++; if (st) outLow++; } }
  }
  check(inC > 50 && low / inC > 0.7, `bots in the wheat are crouched or prone ${(100 * low / Math.max(1, inC)).toFixed(0)}% of the time (${inC} samples)`);
  check(outLow / out < 0.35, `on open ground they mostly stand (${(100 * outLow / out).toFixed(0)}% low)`);
}
console.log(fails ? `${fails} FAILED` : 'ALL PASS'); process.exit(fails ? 1 : 0);
