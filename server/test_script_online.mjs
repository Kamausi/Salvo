// Salvo Script on the match server: the server runs a script every match through its embedded engine, seated
// players see what it announces and its HUD, and the server replay (whose header carries the script) rebuilt in the
// WebAssembly sim with the browser's own host matches the server at every checkpoint.
import fs from 'fs';
import { spawn, spawnSync } from 'node:child_process';
const port = 7816, dir = '/tmp/claude-0'; fs.mkdirSync(dir, { recursive: true });
let fails = 0; const check = (ok, msg) => { console.log((ok ? 'PASS ' : 'FAIL ') + msg); if (!ok) fails++; };
const script = `# Server rules: gun rush, vampire, a random bonus, a kill board
Guns := array{"L-40", "B-12", "H-50"}
var Current : string = "K-7"
var Kills : int = 0
live Board := "Kills this match: {Kills}"

OnBegin()<suspends> : void :=
    BindHud(0, Board)
    Announce("Server rules are on")
    OnSpawn.Subscribe(Equip)
    OnKill.Subscribe(Counted)
    loop:
        if (Gun := Guns[GetRandomInt(0, 2)]):
            set Current = Gun
            for (P : Players()):
                P.GiveWeapon(Gun)
            Announce("Everyone gets the {Gun}")
        AddScore(GetRandomInt(0, 1), GetRandomInt(1, 2))
        for (P : Players(), P.Alive?, P.Health < 60):
            P.Heal(15)
        Sleep(6.0)

Equip(E : spawn_event) : void :=
    E.Soldier.GiveWeapon(Current)

Counted(K : kill_event) : void :=
    set Kills += 1
    K.Killer.Heal(25)`;
const custom = process.env.SCRIPT ? fs.readFileSync(process.env.SCRIPT, 'utf8') : null; // SCRIPT=server/scripts/x.svs: replay check for that modifier
fs.writeFileSync(dir + '/rules.svs', custom || script);
// a broken script stops the server before it opens a port, with the line
fs.writeFileSync(dir + '/broken.svs', 'OnBegin()<suspends> : void :=\n    Print(Nope)\n');
const bad = spawnSync('./server/match_server', ['--port', String(port + 1), '--script', dir + '/broken.svs'], { encoding: 'utf8', timeout: 5000 });
check(bad.status === 2 && /line 2/.test(bad.stderr), 'a script that does not compile stops the server with its line: ' + JSON.stringify(bad.stderr.trim().split('\n').pop()));

const srv = spawn('./server/match_server', ['--port', String(port), '--time', '1', '--team', '3', '--mode', '0', '--map', process.env.MAP || '0', '--script', dir + '/rules.svs', ...(process.env.PARAMS ? process.env.PARAMS.split(' ').flatMap((x) => ['--param', x]) : [])], { stdio: ['ignore', 'ignore', 'pipe'] });
let srvLog = ''; srv.stderr.on('data', (d) => (srvLog += d));
await new Promise((r) => setTimeout(r, 400));
function join(name, cls) {
  return new Promise((res) => {
    const ws = new WebSocket(`ws://127.0.0.1:${port}`); ws.binaryType = 'arraybuffer'; const st = { ws, seq: 0, msgs: [] };
    ws.onopen = () => ws.send(JSON.stringify({ t: 'hello', proto: 2, name, cls }));
    ws.onmessage = (m) => { if (typeof m.data === 'string') { const j = JSON.parse(m.data); if (j.t === 'script') st.msgs.push(j); if (j.t === 'welcome' && !st.w) { st.w = j; res(st); } if (j.t === 'end') st.ended = true; } };
  });
}
const a = await join('Alpha', { primary: 2, secondary: 4, att0: 5, att1: 0, perks: 9, lethal: 2, stims: 0, lethalType: 1, tactType: 1, fu: 0 });
const b = await join('Bravo', { primary: 3, secondary: 4, att0: 1, att1: 0, perks: 0, lethal: 1, stims: 1, lethalType: 0, tactType: 0, fu: -1 });
check(a.w.hdr.script === (custom || script), 'the welcome header carries the script, byte for byte');
let k = 0;
const iv = setInterval(() => {
  for (const c of [a, b]) {
    const buf = new ArrayBuffer(19), dv = new DataView(buf), t = k * 0.03 + (c === b ? 2 : 0);
    dv.setUint8(0, 1); dv.setUint32(1, ++c.seq, true);
    dv.setInt16(5, Math.round(Math.sin(t) * 30000), true); dv.setInt16(7, Math.round(Math.cos(t * 0.7) * 30000), true);
    dv.setInt16(9, Math.round(Math.cos(t * 1.3) * 32000), true); dv.setInt16(11, 1200, true); dv.setInt16(13, Math.round(Math.sin(t * 1.3) * 32000), true);
    dv.setInt16(15, (k % 120 < 70 ? 4 : 0) | (k % 90 === 0 ? 1 : 0) | 2, true); dv.setInt16(17, 0, true);
    if (c.ws.readyState === 1) c.ws.send(buf);
  }
  k++;
  if (k === 1200) b.ws.close();
}, 1000 / 60);
await new Promise((r) => setTimeout(r, 30000));
// someone joining mid-match gets the current HUD at once
const late = await join('Charlie', { primary: 0, secondary: 4, att0: 0, att1: 0, perks: 0, lethal: 1, stims: 0, lethalType: 0, tactType: 0, fu: -1 });
await new Promise((r) => setTimeout(r, 400));
clearInterval(iv);
const txt = await (await fetch(`http://127.0.0.1:${port}/replay/current`)).text();
srv.kill();
const ann = a.msgs.filter((m) => m.k === 'announce').map((m) => m.s), hud = a.msgs.filter((m) => m.k === 'hud');
if (!custom) check(ann.length >= 3 && ann.some((s) => /^Everyone gets the (L-40|B-12|H-50)$/.test(s)), `players see the script's announcements (${ann.length}: ${ann.slice(0, 3).join(' / ')})`);
if (!custom) check(hud.length >= 1 && /^Kills this match: \d+$/.test(hud[hud.length - 1].lines[0]), `the live HUD line reaches players (${hud.length} updates, last "${hud.length && hud[hud.length - 1].lines[0]}")`);
if (!custom) check(late.msgs.some((m) => m.k === 'hud'), 'a late joiner gets the HUD as it stands');
check(!/script (err|engine)/.test(srvLog), 'no script errors on the server');
if (custom && /item_pickup|beacon|entity|barrier/.test(custom)) { const ps = a.msgs.filter((m) => m.k === 'props'); check(ps.length >= 1 && ps.some((m) => m.list.length >= 2 && m.list.every((q) => Number.isInteger(q.id) && typeof q.mesh === 'string')), `players get the script's props (${ps.length} updates, meshes ${[...new Set(ps.flatMap((m) => m.list.map((q) => q.mesh || 'solid')))].join(', ')}, ${ps.length ? ps[ps.length - 1].list.filter((q) => q.boxes).length : 0} solid)`); check(late.msgs.some((m) => m.k === 'props'), 'a late joiner gets the props as they stand'); }
if (custom && /capture_zone|hazard_zone|MarkZone/.test(custom)) { const zs = a.msgs.filter((m) => m.k === 'zones'); check(zs.length >= 1 && zs.some((m) => m.list.length === 1 && Number.isFinite(m.list[0].x) && m.list[0].r > 0), `players get the script's zones (${zs.length} updates, last ${JSON.stringify(zs.length && zs[zs.length - 1].list[0])})`); check(late.msgs.some((m) => m.k === 'zones'), 'a late joiner gets the zones as they stand'); }
const o = JSON.parse(txt); fs.writeFileSync(dir + '/last_script_replay.json', txt);
check(o.hdr.script === (custom || script), 'the server replay header carries the script');
if (process.env.PARAMS) check(Object.keys(o.hdr.params || {}).length === process.env.PARAMS.split(' ').length, `and its @editable settings: ${JSON.stringify(o.hdr.params)}`);
// rebuild in WebAssembly, running the script exactly as the browser's Theater does (shared SalvoScript.simHost)
const S = new Function(fs.readFileSync('salvoscript.js', 'utf8').replace('/*__DEVICES__*/""', JSON.stringify(fs.readFileSync('devices.svs', 'utf8'))) + ';return SalvoScript;')();
const page = fs.readFileSync('game.template.html', 'utf8');
const NAMES = JSON.parse(/const NAMES = (\[[^\]]*\])/.exec(page)[1]);
const WEAPONS = [...page.slice(page.indexOf('const WEAPONS = ['), page.indexOf('\n];', page.indexOf('const WEAPONS = ['))).matchAll(/\{ name: "([^"]+)", short: "([^"]+)"/g)].map((m) => ({ name: m[1], short: m[2] }));
const { instance } = await WebAssembly.instantiate(fs.readFileSync('sim.wasm'), {}); const X = instance.exports;
const h = o.hdr, F = () => new Float32Array(X.memory.buffer), seen = [];
X.sim_set_loadout(0); X.sim_set_class(0, 4, 0, 0, 0, 1, 0); X.sim_set_gear(0, 0, -1); X.sim_set_map(h.map); X.sim_set_mode(h.mode);
X.sim_spectate(0); X.sim_set_rules(h.rules | 0); X.sim_init(h.seed, h.team - 1, h.team, h.diff, h.lim); X.sim_spectate(0); X.sim_set_time_limit(h.time);
const SIM = { boxAdd: (x, z, hx, hz, y0, y1, hp) => X.sim_sc_box_add(x, z, hx, hz, y0, y1, hp || 0), boxRemove: (i) => X.sim_sc_box_remove(i), boxDamage: (i, n) => X.sim_sc_box_damage(i, n), boxTeam: (i, t) => X.sim_sc_box_team(i, t), botGoal: (t, sl, x, z, r, w, k, b) => X.sim_sc_bot_goal(t, sl, x, z, r, w, k, b), open: (x, z, a) => X.sim_sc_open(x, z, a), boxHp: (i) => X.sim_box_hp(i), pointCount: () => X.sim_sc_point_count(), mapId: () => X.sim_map_id(), point: (k, a) => X.sim_sc_point(k, a), tick: () => X.sim_tick_count(), count: () => X.sim_ent_count(), get: (i, f) => X.sim_sc_get(i, f), teamScore: (t) => X.sim_sc_team_score(t),
  heal: (i, n) => X.sim_sc_heal(i, n), damage: (i, n) => X.sim_sc_damage(i, n), score: (t, n) => X.sim_sc_score(t, n), end: () => X.sim_sc_end(), weapon: (i, w) => X.sim_sc_weapon(i, w) };
const c = S.compile(h.script);
const R = S.Runtime(c.items, S.simHost(SIM, { seed: h.seed, params: h.params, weapons: WEAPONS, name: (i) => S.seatName(o.nameLog, i, X.sim_tick_count()) || NAMES[(i + NAMES.length - 1) % NAMES.length],
  print: () => {}, announce: (s) => seen.push(s), hud: () => {}, err: (e) => seen.push('ERR ' + e.message) }));
R.start(); R.run();
X.sim_set_human(0, 0, 0, 4, 0, 0, 0, 1, 0, 0, 0, -1);
const bin = Buffer.from(o.ops, 'base64'), W = o.opSize, ops = [];
for (let p = 0; p + W <= bin.length; p += W) { const v = []; for (let q = 0; q < 10; q++) v.push(bin.readInt16LE(p + 6 + q * 2)); ops.push({ tick: bin.readUInt32LE(p), kind: bin[p + 4], slot: bin[p + 5], v }); }
let oi = 0, badAt = -1;
for (let i = 0; i < o.n; i++) {
  const tc = X.sim_tick_count();
  while (oi < ops.length && ops[oi].tick <= tc) {
    const op = ops[oi++], v = op.v, s = op.slot;
    if (op.kind === 1) { const b = v[5]; X.sim_input2_e(s, b & 32 ? 1 : 0, b & 64 ? 1 : 0, b & 128 ? 1 : 0, b & 256 ? 1 : 0, b & 512 ? 1 : 0); X.sim_input_e(s, v[0] / 32767, v[1] / 32767, b & 1, b & 2 ? 1 : 0, b & 4 ? 1 : 0, b & 8 ? 1 : 0, b & 16 ? 1 : 0, v[2] / 32767, v[3] / 32767, v[4] / 32767); if (v[6]) X.sim_request_e(s, v[6] & 7, (v[6] >> 3) - 1); }
    else if (op.kind === 2) X.sim_set_human(s, 1, ...v);
    else if (op.kind === 3) X.sim_set_human(s, 0, 0, 4, 0, 0, 0, 1, 0, 0, 0, -1);
    else if (op.kind === 4) X.sim_set_rewind(s, v[0]);
  }
  const e0 = X.sim_event_count(); X.sim_tick();
  S.pump(R, F().subarray(X.sim_events() >> 2), e0, X.sim_event_count(), WEAPONS); R.run();
  X.sim_clear_events();
  const t = X.sim_tick_count(), E = o.sumEvery || 60; if (t % E === 0 && badAt < 0 && o.sums[t / E - 1] !== X.sim_checksum() >>> 0) badAt = t;
}
const same = badAt < 0 && (X.sim_checksum() >>> 0) === o.end;
check(same, `the Theater rebuild with the script matches the server: ${o.sums.length} checkpoints over ${o.n} ticks${same ? '' : ', diverged at tick ' + badAt}`);
// the match's first announcements went out before anyone was seated; everything a player saw is the rebuild's tail
check((custom || seen[0] === 'Server rules are on') && JSON.stringify(seen.slice(seen.length - ann.length)) === JSON.stringify(ann), `the rebuild announces the same things in the same order (${seen.length} rebuilt, the last ${ann.length} seen live)`);
console.log(fails ? `${fails} FAILED` : 'ALL PASS'); process.exit(fails ? 1 : 0);
