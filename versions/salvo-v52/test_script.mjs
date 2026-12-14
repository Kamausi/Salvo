// Salvo Script: the language (failure, transactions, concurrency, live values, effect checks) and scripted matches
// that change the game and still replay exactly.
import fs from 'fs';
const S = new Function(fs.readFileSync('salvoscript.js', 'utf8') + ';return SalvoScript;')();
const bytes = fs.readFileSync('sim.wasm');
let fails = 0; const check = (ok, msg) => { console.log((ok ? 'PASS ' : 'FAIL ') + msg); if (!ok) fails++; };
const run = (src, ticks = 120, ents = [0, 1, 2]) => { const out = []; let tick = 0; const c = S.compile(src); if (!c.ok) return { errors: c.errors.map((e) => `${e.line}: ${e.message}`) };
  const host = { tick: () => tick, seed: 7, ents: () => ents, name: (i) => 'S' + i, get: (i, m) => (m === 'Team' ? i % 2 : m === 'Alive' ? true : m === 'Kills' ? i * 2 : m === 'Name' ? 'S' + i : undefined), act: (...a) => out.push('act ' + a.join(' ')), print: (s) => out.push(s), announce: (s) => out.push('! ' + s), hud: (h) => out.push('hud ' + h.filter(Boolean).map((x) => x.text).join('|')), err: (e) => out.push('ERR ' + e.message), teamScore: () => 0 };
  const R = S.Runtime(c.items, host); R.start(); for (; tick < ticks; tick++) R.run(); return { out, R }; };
// language
let r = run(`var X : int = 1\nOnBegin()<suspends> : void :=\n    if (set X = 50, X > 100):\n        Print("no")\n    Print("X {X}")\n    if (X < 5, Y := array{1,2,3}[2]):\n        Print("Y {Y}")`);
check(r.out.join(',') === 'X 1,Y 3', 'a failed condition rolls back its set; bindings in conditions: ' + r.out.join(','));
r = run(`OnBegin()<suspends> : void :=\n    R := race:\n        Slow()\n        Fast()\n    Print("race {R} at {Floor(MatchTime() * 60)}")\nSlow()<suspends> : int :=\n    Sleep(1.0)\n    Print("slow finished")\n    1\nFast()<suspends> : int :=\n    Sleep(0.25)\n    2`);
check(r.out.join(',') === 'race 2 at 15', 'race: the first arm wins at its tick and the other is cancelled: ' + r.out.join(','));
r = run(`OnBegin()<suspends> : void :=\n    V := sync:\n        W(0.5)\n        W(0.25)\n    Print("{V} at {Floor(MatchTime() * 60)}")\nW(T : float)<suspends> : float :=\n    Sleep(T)\n    T`);
check(r.out.join(',') === 'array{0.5, 0.25} at 30', 'sync waits for every arm and returns all results: ' + r.out.join(','));
r = run(`var N : int = 0\nlive L := "n={N}"\nOnBegin()<suspends> : void :=\n    BindHud(0, L)\n    Sleep(0.1)\n    set N = 4\n    Sleep(0.1)\n    set N += 1`);
check(r.out.filter((x) => x.startsWith('hud')).join(',') === 'hud n=0,hud n=4,hud n=5', 'a live value updates the HUD whenever its var is set: ' + r.out.join(','));
r = run(`OnBegin()<suspends> : void :=\n    for (P : Players(), P.Team = 1):\n        P.Heal(10)\n    branch:\n        Sleep(0.5)\n        Print("branch done")\n    Print("carried on")`);
check(r.out.join(',') === 'act heal 1 10,carried on,branch done', 'for with a filter, and branch carries on at once: ' + r.out.join(','));
const errs = (src) => S.compile(src).errors.map((e) => e.message).join(' | ');
check(/failure context/.test(errs(`OnBegin()<suspends> : void :=\n    A := Players()[0]`)), 'indexing outside a failure context is rejected before running');
check(/<suspends>/.test(errs(`F() : void :=\n    Sleep(1.0)\nOnBegin()<suspends> : void :=\n    F()`)), 'Sleep in a non-suspends function is rejected (effect check)');
check(/isn't a var/.test(errs(`X := 1\nOnBegin()<suspends> : void :=\n    set X = 2`)), 'set on a constant is rejected');
r = run(`OnBegin()<suspends> : void :=\n    loop:\n        Print("x")`);
check(r.out.some((x) => /ran too long/.test(x)), 'a loop that never waits is stopped with a clear message');
// a scripted match on the real simulation
async function match(src, seed) {
  const { instance } = await WebAssembly.instantiate(bytes, {}); const X = instance.exports;
  X.sim_set_map(3); X.sim_set_mode(0); X.sim_init(seed, 3, 4, 1, 30); X.sim_set_time_limit(0);
  const F = () => new Float32Array(X.memory.buffer); const log = []; const W = ['K-7', 'V-9', 'B-12', 'L-40', 'P-2', 'H-50', 'R-7', 'T-3', 'K-9', 'R-4', 'X-1'];
  const c = S.compile(src); if (!c.ok) throw new Error(c.errors[0].message);
  const host = { seed, tick: () => X.sim_tick_count(), ents: () => Array.from({ length: X.sim_ent_count() }, (_, i) => i), name: (i) => 'S' + i,
    get: (i, m) => { const o = (X.sim_ents() >> 2) + i * 24, f = F(); return { Team: f[o + 8] | 0, Health: Math.round(f[o + 6]), Kills: f[o + 14] | 0, Alive: f[o + 7] > 0, Name: 'S' + i, Weapon: W[f[o + 16] | 0] }[m]; },
    teamScore: (t) => F()[(X.sim_state() >> 2) + 5 + t] | 0,
    act: (k, a, b) => { log.push(k); if (k === 'heal') X.sim_sc_heal(a, b); else if (k === 'damage') X.sim_sc_damage(a, b); else if (k === 'score') X.sim_sc_score(a, b); else if (k === 'end') X.sim_sc_end(); else if (k === 'weapon') X.sim_sc_weapon(a, W.indexOf(b)); },
    print: () => {}, announce: () => {}, hud: () => {}, err: (e) => log.push('ERR ' + e.message) };
  const R = S.Runtime(c.items, host); R.start(); R.run();
  for (let t = 0; t < 60 * 90; t++) {
    X.sim_input(0, 0, 0, 0, 0, 0, 0, 1, 0, 0); X.sim_input2(0, 0, 0, 0, 0);
    const e0 = X.sim_event_count(); X.sim_tick();
    const f = F(), n = X.sim_event_count(), p = X.sim_events() >> 2;
    for (let k = e0; k < n; k++) { const o = p + k * 8; if (f[o] === 4) R.fire('OnSpawn', { Soldier: R.ent(f[o + 1] | 0) }); if (f[o] === 3) R.fire('OnKill', { Killer: R.ent(f[o + 2] | 0), Victim: R.ent(f[o + 1] | 0), Headshot: ((f[o + 3] | 0) & 3) === 1, Weapon: '' }); }
    R.run(); X.sim_clear_events();
  }
  const o0 = X.sim_ents() >> 2, f = F();
  return { sum: X.sim_checksum() >>> 0, log, weapons: Array.from({ length: X.sim_ent_count() }, (_, i) => W[f[o0 + i * 24 + 16] | 0]), score: [f[(X.sim_state() >> 2) + 5], f[(X.sim_state() >> 2) + 6]] };
}
const rush = `# Gun Rush\nGuns := array{"L-40", "B-12"}\nvar Current : string = "K-7"\nOnBegin()<suspends> : void :=\n    OnSpawn.Subscribe(Equip)\n    loop:\n        if (Gun := Guns[GetRandomInt(0, 1)]):\n            set Current = Gun\n            for (P : Players()):\n                P.GiveWeapon(Gun)\n        Sleep(20.0)\nEquip(E : spawn_event) : void :=\n    E.Soldier.GiveWeapon(Current)`;
const a = await match(rush, 11), b = await match(rush, 11), plain = await match(`OnBegin()<suspends> : void :=\n    Sleep(1.0)`, 11);
check(a.weapons.every((w) => w === a.weapons[0]) && ['L-40', 'B-12'].includes(a.weapons[0]), `Gun Rush: everyone carries the same gun (${a.weapons[0]})`);
check(a.sum === b.sum && a.sum !== plain.sum, `a scripted match is deterministic (${a.sum} twice) and differs from an unscripted one (${plain.sum})`);
const vamp = await match(`OnBegin()<suspends> : void :=\n    loop:\n        K := OnKill.Await()\n        K.Killer.Heal(50)`, 5);
check(vamp.log.filter((x) => x === 'heal').length > 3 && !vamp.log.some((x) => x.startsWith('ERR')), `Vampire heals on kills (${vamp.log.filter((x) => x === 'heal').length} heals)`);
const ot = await match(`OnBegin()<suspends> : void :=\n    Sleep(30.0)\n    AddScore(0, 100)`, 5);
check(ot.score[0] >= 100, `AddScore reaches the limit and ends the match (score ${ot.score.join('-')})`);
console.log(fails ? `${fails} FAILED` : 'ALL PASS'); process.exit(fails ? 1 : 0);
