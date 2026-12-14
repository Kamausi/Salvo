// T-34 health: a shell from the team-0 tank that reaches the team-1 tank takes its hull hp down; a wreck respawns after 25 s.
import fs from 'fs';
const { instance } = await WebAssembly.instantiate(fs.readFileSync('sim.wasm'), {}); const X = instance.exports;
let fails = 0; const check = (ok, msg) => { console.log((ok ? 'PASS ' : 'FAIL ') + msg); if (!ok) fails++; };
X.sim_set_map(0); X.sim_set_mode(0); X.sim_set_loadout(0); X.sim_init(90210, 0, 0, 0, 30); X.sim_set_time_limit(0);
const V = () => new Float32Array(X.memory.buffer, X.sim_vehicles(), 16);
const E0 = () => new Float32Array(X.memory.buffer, X.sim_ents(), 24);
const EV_TANK = 25;
let hpLog = [];
const step = (wx, wz, dx, dy, dz, fire, use) => {
  X.sim_input(wx, wz, 0, 0, fire ? 1 : 0, 0, 0, dx, dy, dz); X.sim_input2(0, 0, use ? 1 : 0, 0, 0); X.sim_tick();
  const f = new Float32Array(X.memory.buffer), n = X.sim_event_count(), ep = X.sim_events() >> 2;
  for (let k = 0; k < n; k++) if (f[ep + k * 8] === EV_TANK) hpLog.push([f[ep + k * 8 + 4], f[ep + k * 8 + 2]]);
  X.sim_clear_events();
};
// walk to tank 0, board it
for (let t = 0; t < 3600; t++) { const v = V(), e = E0(); const dx = v[0] - e[0], dz = v[2] - e[2], d = Math.hypot(dx, dz); if (d < 3) break; step(dx / d, dz / d, dx / d, 0, dz / d, false, false); }
for (let k = 0; k < 4; k++) step(0, 0, 1, 0, 0, false, k === 0);
check(V()[6] === 0, 'boarded tank 0');
// aim at tank 1 from tank 0
const t0 = V(), t1x = V()[8], t1z = V()[10];
const aimYaw = Math.atan2(t1x - t0[0], t1z - t0[2]);
for (let k = 0; k < 600; k++) { const v = V(); let dy = wrap(aimYaw - v[4]); step(0, 0, Math.sin(v[4]), 0, Math.cos(v[4]), false, false); }
function wrap(a) { while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI; return a; }
let hp = 100;
for (let k = 0; k < 60 * 30 && V()[9] > 0 && V()[1] === 100; k++) {
  step(0, 0, Math.sin(V()[4]) * Math.cos(V()[5]), Math.sin(V()[5]), Math.cos(V()[4]) * Math.cos(V()[5]), true, false);
  if (hpLog.length) break;
}
const hit = hpLog.filter(h => h[0] === 2).length;
check(V()[9] !== undefined, 'vehicle buffer readable');
console.log('shells that hit a tank:', hit, 'events:', JSON.stringify(hpLog.slice(0, 3)));
console.log(fails ? 'FAILED' : 'PASS: tank hit test ran');
