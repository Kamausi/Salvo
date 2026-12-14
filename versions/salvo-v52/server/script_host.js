// Match-server side of Salvo Script. Evaluated by the embedded QuickJS after salvoscript.js; __sim is native.
// The host is SalvoScript.simHost, the same one the browser uses, so the Theater replays a server match's script
// exactly: same raw reads, same events, same order (inputs, tick, script, then the tick's events go out).
var __R = null;
function __start(src, seed, params) {
  __R = null;
  var c = SalvoScript.compile(src);
  if (!c.ok) return "line " + c.errors[0].line + ": " + c.errors[0].message;
  var name = function (i) { var n = __sim.name(i); return n || NAMES[(i + NAMES.length - 1) % NAMES.length]; };
  __R = SalvoScript.Runtime(c.items, SalvoScript.simHost(__sim, {
    seed: seed, weapons: WEAPONS, name: name, params: JSON.parse(params || "{}"),
    print: function (s) { __sim.out("print", JSON.stringify({ s: s })); },
    announce: function (s) { __sim.out("announce", JSON.stringify({ s: s })); },
    zone: (function () { var Z = {}; return function (key, z) { if (z) Z[key] = z; else delete Z[key]; var list = []; for (var k in Z) list.push({ key: k, x: Z[k].x, z: Z[k].z, r: Z[k].r, team: Z[k].team, label: Z[k].label }); __sim.out("zones", JSON.stringify({ list: list })); }; })(),
    props: function (list) { __sim.out("props", JSON.stringify({ list: list })); },
    hud: function (lines) { __sim.out("hud", JSON.stringify({ lines: lines.map(function (x) { return x && x.text !== undefined ? String(x.text) : ""; }) })); },
    err: function (e) { __sim.out("err", JSON.stringify({ s: "Script stopped" + (e.line ? " at line " + e.line : "") + ": " + e.message })); },
  }));
  __R.start(); __R.run();
  return "";
}
function __after() {
  if (!__R || __R.stopped) return;
  var ev = __sim.events();
  SalvoScript.pump(__R, ev, 0, ev.length / 8, WEAPONS);
  try { __R.run(); } catch (e) { __R.stopped = true; __sim.out("err", JSON.stringify({ s: "Script stopped: " + e.message })); }
}
// compile, then a dry start (devices built, settings applied) so a bad --param is caught before any match
function __check(src, params) {
  var c = SalvoScript.compile(src); if (!c.ok) return "line " + c.errors[0].line + ": " + c.errors[0].message;
  var msg = "", nop = function () {};
  var R = SalvoScript.Runtime(c.items, { seed: 1, params: JSON.parse(params || "{}"), tick: function () { return 0; }, ents: function () { return []; }, name: function () { return ""; }, get: nop, teamScore: function () { return 0; }, act: nop, print: nop, announce: nop, hud: nop, err: function (e) { msg = e.message; } });
  R.start(); return msg;
}

// saved player data (weak_map vars): the server loads a seated player's blob, saves it when they leave or the match ends
function __persists() { return __R && !__R.stopped && __R.persists ? "1" : ""; }
function __load(slot, json) { if (__R && !__R.stopped) __R.loadSlot(slot, json || null); }
function __save(slot) { return __R && __R.persists ? __R.saveSlot(slot) : ""; }
