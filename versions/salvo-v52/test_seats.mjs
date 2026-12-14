// Passenger seats: ride on a bot-driven tank, shoot from the seat, get out; pick up a squad bot in a jeep. Deterministic.
import fs from 'fs';
const bytes = fs.readFileSync('sim.wasm');
let fails = 0; const check = (ok, msg) => { console.log((ok ? 'PASS ' : 'FAIL ') + msg); if (!ok) fails++; };
const EV_SHOT = 1;
async function world(seed) {
  const { instance } = await WebAssembly.instantiate(bytes, {}); const X = instance.exports;
  X.sim_set_map(4); X.sim_set_mode(0); X.sim_set_loadout(0); X.sim_init(seed, 7, 8, 0, 30); X.sim_set_time_limit(0);
  const V = () => new Float32Array(X.memory.buffer, X.sim_vehicles(), X.sim_vehicle_count() * 8);
  const E = () => new Float32Array(X.memory.buffer, X.sim_ents(), X.sim_ent_count() * X.sim_ent_stride());
  let myShots = 0;
  const step = (wx, wz, dx, dz, fire, use) => { X.sim_input(wx, wz, 0, 0, fire ? 1 : 0, 0, 0, dx, 0, dz); X.sim_input2(0, 0, use ? 1 : 0, 0, 0); X.sim_tick();
    const f = new Float32Array(X.memory.buffer), n = X.sim_event_count(), ep = X.sim_events() >> 2; for (let k = 0; k < n; k++) if (f[ep + k * 8] === EV_SHOT && ((f[ep + k * 8 + 7] >> 3) & 31) === 0) myShots++; X.sim_clear_events(); };
  const walkTo = (gx, gz, within, maxT) => { for (let t = 0; t < maxT; t++) { const e = E(); const dx = gx() - e[0], dz = gz() - e[2], d = Math.hypot(dx, dz); if (d < within) return true; step(dx / d, dz / d, dx / d, dz / d, false, false); } return false; };
  return { X, V, E, step, walkTo, shots: () => myShots };
}
{ // ride a tank
  const w = await world(4040), { X, V, E, step } = w;
  let tv = -1; for (let t = 0; t < 60 * 30 && tv < 0; t++) { step(0, 0, 1, 0, false, false); for (let v = 0; v < X.sim_vehicle_count(); v++) if (X.sim_vehicle_type(v) === 0 && (v & 1) === 0 && V()[v * 8 + 6] > 0) tv = v; }
  check(tv >= 0, `a bot tanker crews a friendly tank (slot ${tv})`);
  let seated = false;
  for (let tries = 0; tries < 40 && !seated; tries++) {
    w.walkTo(() => V()[tv * 8], () => V()[tv * 8 + 2], 3.5, 60 * 3);
    step(0, 0, 1, 0, false, true); step(0, 0, 1, 0, false, false);
    seated = (X.sim_vehicle_seats(tv) & 6) !== 0 && ((E()[23] | 0) & 8192) !== 0;
  }
  check(seated, `you take a passenger seat on the crewed tank (seats ${(X.sim_vehicle_seats(tv) >> 8)}, mask ${X.sim_vehicle_seats(tv) & 255})`);
  const a = Array.from(V().subarray(tv * 8, tv * 8 + 3)), me0 = [E()[0], E()[2]], s0 = w.shots();
  for (let k = 0; k < 240; k++) step(0, 0, 1, 0, k % 20 < 10, false);
  const b = V(), me1 = [E()[0], E()[2]], tankMoved = Math.hypot(b[tv * 8] - a[0], b[tv * 8 + 2] - a[2]), iMoved = Math.hypot(me1[0] - me0[0], me1[1] - me0[1]);
  const off = Math.hypot(me1[0] - b[tv * 8], me1[1] - b[tv * 8 + 2]);
  check(off > 1 && off < 3, `you ride on the deck, ${off.toFixed(2)} m from the hull centre`);
  check(Math.abs(iMoved - tankMoved) < 3, `you move with the tank (tank ${tankMoved.toFixed(1)} m, you ${iMoved.toFixed(1)} m)`);
  check(w.shots() - s0 >= 2, `you can fire from the seat (${w.shots() - s0} shots)`);
  step(0, 0, 1, 0, false, true); step(0, 0, 1, 0, false, false);
  check(((E()[23] | 0) & 8192) === 0 && (X.sim_vehicle_seats(tv) & 6) === 0, 'F gets you off again');
}
{ // squad pickup in a jeep
  const w = await world(77), { X, V, E, step } = w;
  step(0, 0, 1, 0, false, false);
  let jv = -1, bd = 1e9; for (let v = 0; v < X.sim_vehicle_count(); v++) if (X.sim_vehicle_type(v) === 1 && (v & 1) === 0) { const d = Math.hypot(V()[v * 8] - E()[0], V()[v * 8 + 2] - E()[2]); if (d < bd) { bd = d; jv = v; } }
  w.walkTo(() => V()[jv * 8], () => V()[jv * 8 + 2], 3, 60 * 40);
  for (let k = 0; k < 4 && V()[jv * 8 + 6] !== 0; k++) { step(0, 0, 1, 0, false, true); step(0, 0, 1, 0, false, false); }
  check(V()[jv * 8 + 6] === 0, 'you drive the jeep');
  // drive up to the nearest living friendly bot and stop beside it
  const ES = X.sim_ent_stride(), ne = X.sim_ent_count();
  const ally = () => { const e = E(); let bi = -1, bd2 = 1e9; for (let i = 1; i < ne; i++) { const o = i * ES; if (e[o + 7] <= 0 || e[o + 8] !== e[8] || ((e[o + 23] | 0) & (4096 | 8192))) continue; const d = Math.hypot(e[o] - V()[jv * 8], e[o + 2] - V()[jv * 8 + 2]); if (d < bd2) { bd2 = d; bi = i; } } return bi; };
  let riders = 0;
  for (let t = 0; t < 60 * 60 && riders === 0; t++) {
    const i = ally(); if (i < 0) { step(0, 0, 1, 0, false, false); continue; }
    const e = E(), o = i * ES, dx = e[o] - V()[jv * 8], dz = e[o + 2] - V()[jv * 8 + 2], d = Math.hypot(dx, dz);
    if (d < 4) step(0, 0, 1, 0, false, false); else step(dx / d, dz / d, dx / d, dz / d, false, false);
    riders = (X.sim_vehicle_seats(jv) & 14) ? 1 : 0;
  }
  check(riders > 0, `a friendly bot hops into the jeep (seats mask ${X.sim_vehicle_seats(jv) & 255})`);
  const yaw = V()[jv * 8 + 3]; let still = 0;
  for (let k = 0; k < 90; k++) { step(Math.sin(yaw), Math.cos(yaw), Math.sin(yaw), Math.cos(yaw), false, false); if (X.sim_vehicle_seats(jv) & 14) still++; }
  check(still >= 80, `the squad rides along while you drive (${still}/90 ticks)`);
  for (let k = 0; k < 60 * 5; k++) step(0, 0, 1, 0, false, false);
  check((X.sim_vehicle_seats(jv) & 14) === 0, 'they jump out once you stop');
}
{ const a = await world(9), b = await world(9); for (let k = 0; k < 3600; k++) { a.step(0.3, 0.7, 1, 0, k % 30 < 5, k % 200 === 0); b.step(0.3, 0.7, 1, 0, k % 30 < 5, k % 200 === 0); } check(a.X.sim_checksum() === b.X.sim_checksum(), 'deterministic'); }
console.log(fails ? `FAILED ${fails}` : 'PASS: seats work');
process.exit(fails ? 1 : 0);
