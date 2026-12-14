// T-34 tank: boarding, driving, turret aim, main gun with reload, leaving, and determinism between two runs.
import fs from 'fs';
const bytes = fs.readFileSync('sim.wasm');
const EV_TANK = 25;
let fails = 0;
const check = (ok, msg) => { console.log((ok ? 'PASS ' : 'FAIL ') + msg); if (!ok) fails++; };
const TICK = 1 / 60;
async function run(seed) {
  const { instance } = await WebAssembly.instantiate(bytes, {}); const X = instance.exports;
  X.sim_set_map(0); X.sim_set_mode(0); X.sim_set_loadout(0);
  X.sim_init(seed, 0, 0, 0, 30); X.sim_set_time_limit(0);
  const veh = () => { const v = new Float32Array(X.memory.buffer, X.sim_vehicles(), X.sim_vehicle_count() * 8); return [0, 1].map(k => Array.from(v.subarray(k * 8, k * 8 + 8))); };
  const ent0 = () => { const f = new Float32Array(X.memory.buffer, X.sim_ents(), X.sim_ent_stride() * 2); return { x: f[0], z: f[2], alive: f[7] }; };
  const log = { boarded: false, moved: 0, tYawAfter: 0, shots: [], exited: false, sum: 0 };
  return { X, veh, ent0, log };
}
// one scripted match: walk to the tank, board, drive, turn, fire twice, step out
async function scripted(seed) {
  const { X, veh, ent0, log } = await run(seed);
  const step = (wx, wz, dx, dz, fire, use) => {
    X.sim_input(wx, wz, 0, 0, fire ? 1 : 0, 0, 0, dx, 0, dz);
    X.sim_input2(0, 0, use ? 1 : 0, 0, 0);
    X.sim_tick();
    const f = new Float32Array(X.memory.buffer), cnt = X.sim_event_count(), ep = X.sim_events() >> 2;
    for (let k = 0; k < cnt; k++) if (f[ep + k * 8] === EV_TANK) log.shots.push(tick);
    X.sim_clear_events();
  };
  let tick = 0;
  // walk toward the team-0 tank, aiming at it, until we are close enough to press use
  for (; tick < 60 * 60; tick++) {
    const t = veh()[0], me = ent0();
    const dx = t[0] - me.x, dz = t[2] - me.z, d = Math.hypot(dx, dz);
    if (d < 3.0) break;
    step(dx / d, dz / d, dx / d, dz / d, false, false); // soldier wish is world-space: walk at the tank
  }
  // press use (edge) to board
  let boarded = false;
  for (let k = 0; k < 10 && !boarded; k++) {
    step(0, 0, 0, 1, false, true); tick++;
    step(0, 0, 0, 1, false, false); tick++;
    boarded = veh()[0][6] === 0;
  }
  check(boarded, `seed ${seed}: team-0 soldier boards the tank with use (driver slot ${veh()[0][6]})`);
  if (!boarded) return null;
  // drive forward for 2 s and check the hull moved along its heading
  const v0 = veh()[0]; const yaw = v0[3];
  for (let k = 0; k < 120; k++) { step(Math.sin(yaw), Math.cos(yaw), 1, 0, false, false); tick++; } // hull forward
  const v1 = veh()[0];
  const moved = Math.hypot(v1[0] - v0[0], v1[2] - v0[2]);
  const along = (v1[0] - v0[0]) * Math.sin(yaw) + (v1[2] - v0[2]) * Math.cos(yaw);
  check(moved > 3 && along > 3, `drive forward: moved ${moved.toFixed(2)} m, ${along.toFixed(2)} m along the hull`);
  // turn the turret toward +x: the turret yaw should reach atan2(1, 0) = pi/2
  for (let k = 0; k < 240; k++) { step(0, 0, 1, 0, false, false); tick++; }
  const tY = veh()[0][4];
  check(Math.abs(tY - Math.PI / 2) < 0.05, `turret turns to aim: yaw ${tY.toFixed(3)} (want ${(Math.PI / 2).toFixed(3)})`);
  // fire: one shot, then nothing for the reload, then another
  const shotsBefore = log.shots.length;
  step(0, 0, 1, 0, true, false); tick++;
  for (let k = 0; k < 30; k++) { step(0, 0, 1, 0, true, false); tick++; }
  const first = log.shots.length - shotsBefore;
  check(first === 1, `fire: one main-gun shot while held for half a second (got ${first})`);
  for (let k = 0; k < 60 * 6; k++) { step(0, 0, 1, 0, true, false); tick++; }
  const second = log.shots.length - shotsBefore;
  check(second === 2, `fire: the reload lets a second shot through after about 4.5 s (total ${second})`);
  // step out with a fresh press of use
  for (let k = 0; k < 4; k++) { step(0, 0, 1, 0, false, k === 0 ? true : false); tick++; }
  check(veh()[0][6] === -1, 'leave: driver cleared after pressing use');
  return X.sim_checksum();
}
const a = await scripted(90210);
const b = await scripted(90210);
if (a !== null && b !== null) check(a === b, `deterministic: two runs match (${a} / ${b})`);
console.log(fails ? `FAILED ${fails}` : 'PASS: tank works');
process.exit(fails ? 1 : 0);
