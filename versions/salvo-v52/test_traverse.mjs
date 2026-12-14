// Traversal: ledge hang from a jump, shimmy, climb up; drop off; and a drainpipe climb to a roof.
import fs from 'fs';
const { instance } = await WebAssembly.instantiate(fs.readFileSync('sim.wasm'), {}); const X = instance.exports;
const F = () => new Float32Array(X.memory.buffer);
let ok = true; const check = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); ok = ok && c; };
function setup(map) { X.sim_set_map(map); X.sim_set_mode(0); X.sim_spectate(0); X.sim_init(5, 0, 1, 0, 30); X.sim_spectate(0); X.sim_set_time_limit(0); X.sim_set_human(1, 1, 0, 4, 0, 0, 0, 0, 0, 0, 0, -1); }
function place(x, y, z) { X.sim_get_move(0); const f = F(), m = X.sim_move_buf() >> 2; f[m] = x; f[m + 1] = y; f[m + 2] = z; for (let k = 3; k < 6; k++) f[m + k] = 0; f[m + 6] = 1; X.sim_set_move(0); }
const st = () => { X.sim_get_move(0); const f = F(), m = X.sim_move_buf() >> 2; return { x: f[m], y: f[m + 1], z: f[m + 2], hang: f[m + 28], climb: f[m + 21], mantle: f[m + 13] }; };
function ticks(n, wx, wz, dx, dz, jumpAt = -1, crouchAt = -1) { const seen = []; for (let i = 0; i < n; i++) { X.sim_input_e(0, wx, wz, i === jumpAt ? 1 : 0, 0, 0, 0, 0, dx, 0, dz); X.sim_input2_e(0, i === crouchAt ? 1 : 0, 0, 0, 0, 0); X.sim_tick(); X.sim_clear_events(); seen.push(st()); } return seen; }
// Ferro Yard: single container, 2.6 m tall, z 12.2..14.64, x -12..-5.9; approach from the south facing +z
setup(1);
place(-9, 0, 11.3); ticks(10, 0, 0, 0, 1);
// run at the wall, jump, and let go of forward once the hands are on the edge
function grab() { for (let i = 0; i < 40; i++) { X.sim_input_e(0, 0, 1, i === 2 ? 1 : 0, 0, 0, 0, 0, 0, 0, 1); X.sim_input2_e(0, 0, 0, 0, 0, 0); X.sim_tick(); X.sim_clear_events(); const q = st(); if (q.hang > 0) return q; } return null; }
let s; const hung = grab();
check(!!hung, `jump at a 2.6 m container wall catches the ledge (hands at ${hung ? (hung.y + 1.72).toFixed(2) : '-'} m)`);
s = ticks(30, 1, 0, 0, 1); const sh = st();
check(sh.hang > 0 && sh.x > -9 + 0.3, `shimmy along the edge (x ${sh.x.toFixed(2)})`);
s = ticks(60, 0, 1, 0, 1); const top = st();
check(top.hang === 0 && Math.abs(top.y - 2.6) < 0.05, `climb up onto the top (y ${top.y.toFixed(2)})`);
place(-9, 0, 11.3); ticks(10, 0, 0, 0, 1); grab();
s = ticks(40, 0, 0, 0, 1, -1, 3); const dropped = st();
check(dropped.hang === 0 && dropped.y < 0.05, `crouch lets go and drops to the ground (y ${dropped.y.toFixed(2)})`);
// Ferro Yard: drainpipe on the double stack's south face at x -9, z 9 - 0.12, up to 5.2 m
place(-9, 0, 8.3); ticks(5, 0, 0, 0, 1);
s = ticks(150, 0, 1, 0, 1); const piped = s.some((q) => q.climb > 0), end = st();
check(piped && Math.abs(end.y - 5.2) < 0.05, `drainpipe climbs to the roof (y ${end.y.toFixed(2)})`);
// Vellara: drainpipe up the back of building G (x -12.12, z 1.5) to 5.2 m
setup(0);
place(-12.9, 0, 1.5); ticks(5, 0, 0, 1, 0);
s = ticks(220, 1, 0, 1, 0); const end2 = st();
check(s.some((q) => q.climb > 0) && Math.abs(end2.y - 5.2) < 0.05, `town drainpipe reaches the roof of G (y ${end2.y.toFixed(2)})`);
process.exit(ok ? 0 : 1);
