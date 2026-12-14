// ================= Salvo Script: a small, Verse-inspired language for custom game rules =================
// Original implementation for Salvo. The ideas follow the published Verse design (expressions everywhere, failure
// instead of exceptions, structured concurrency, live values, effect specifiers); the syntax is Salvo's own subset.
//
//   - everything is an expression; a block's value is its last expression
//   - failure, not booleans: comparisons, queries (X?), indexing and failable calls (F[...]) either succeed with a
//     value or fail. They may only appear in a failure context (an if/for condition, not, or a <decides> function).
//     A failed condition rolls back every `set` made while it ran, and any game action it queued, as one transaction.
//   - structured concurrency: sync (all arms, wait for all), race (first arm wins, the rest are cancelled),
//     rush (first arm wins, the rest keep going), branch (start a block and carry on), spawn{...} (detached task)
//   - effects are checked before the script runs: Sleep, Await and <suspends> functions only in <suspends> code
//   - live values: `live X := expr` recomputes when a var it read is set; BindHud shows it and keeps it current
//   - Verse structure: `using { … }` lines, definitions with = or :=, classes (`name := class(parent):`) with fields,
//     `var` fields, @editable defaults, methods with implicit Self, <override> checked against the parent, objects made
//     with `name{Field := value}`; `class(creative_device)` is created when the match starts and runs OnBegin
//   - Scene Graph: `class(component)` objects attach to soldiers (P.AddComponent / GetComponent[] / RemoveComponent)
//     with OnBeginSimulation, OnSimulate<suspends> (cancelled on removal) and OnEndSimulation; attaching is a game
//     action, so a failed condition undoes it
//   - maps `[key]value` (`map{K => V}`, failable lookup, `set M[K] = V`, `for (K -> V : M)`), `defer:` blocks, and
//     <computes> functions that the checker keeps free of game actions and global writes
//   - `enum{A, B}` values, `struct:` value types (immutable fields, compared by value), tuples `(A, B)` read as T(0),
//     `block:` expressions, and `case (X):` arms (`Pattern => result`, `_` for the rest); a case that can miss (no _,
//     not every enum value) can fail, so it belongs in a failure context like any other failable expression
//   - interfaces (`name := interface:` signatures, optional default bodies), several per class after one parent class,
//     implementations marked <override> with the same effects; `class<abstract>`; casts `Type[Value]` fail when the
//     object isn't one
//   - static types: written types (int, float, string, logic, agent, ?T, []T, [K]V, tuple(…), classes, enums) are
//     checked before running for declarations, sets, arguments, fields and returns; int widens to float, nothing
//     narrows; where a type can't be known (if/case values, any) the check stays quiet rather than guess
//   - generics: `F(X : []t where t : type) : t`, type variables bound per call (consistently) with `subtype(…)`
//     constraints; `event{}` / `event(t)` objects with Signal (a game action), Await and Subscribe; inline
//     `if (C) then A else B`
//   - built-in devices (devices.svs, parsed with every script): capture_zone, hazard_zone, weapon_granter,
//     countdown_timer, score_award, hud_banner; Points() gives the map's objective sites, MapIndex() which map it is (0-6, -1 unknown), MarkZone/ClearZone draw
//     zones for every player
//   - nested functions (closures over their block, recursion), named parameters with defaults `?Name : t = v` passed
//     as `?Name := v`, and task handles: `T := spawn{F()}`, `T.Await()`, `T.Cancel()`, `T.Active?`
//   - Scene Graph entities: `entity{}` or `class(entity)` prefabs with X/Y/Z/Yaw, children (AddEntity, turned with the
//     parent), components, Spawn()/Remove() lifecycle; mesh_component makes them visible (props sent to every player);
//     item_pickup and beacon are built-in prefabs
//   - saved player data: a top-level `var X : weak_map(agent, V) = map{}`, V built from int/float/string/logic, enums,
//     arrays, maps, options and struct<persistable> / class<persistable>; the host loads a player's slot when they sit
//     down (loadSlot) and saves it as JSON (saveSlot); replays carry the loads so the Theater sees the same data
//   - generic classes `box(t : type) := class:` built as `box(int){…}`; fields without defaults must be given;
//     <private> and <protected> members are enforced where the object's class is known
//   - collision_component makes a spawned entity solid (an axis-aligned box in the sim that blocks movement, bullets,
//     sight and bot paths; the barrier prefab is a sandbag wall); integer maths Verse-style: Mod[] and Quotient[] fail
//     on zero, Int[] fails on fractions, plus Ceil, Sqrt, Clamp, IntPow (no trig: engines may round it differently)
//   - collision may have Health (gunfire and blasts break it; BrokenEvent, RemoveOnBreak) and any Yaw (a row of boxes)
//   - Verse numbers: int / int is an exact rational (show "7/2"); Floor/Ceil/Round make ints, Float() a float; mixing
//     with a float is float maths; ints are exact 64-bit (plain numbers up to 2^53, BigInt beyond, literals included):
//     leaving -2^63 .. 2^63 - 1 is an error ("int overflow"), not a wrap; rationals keep BigInt parts
//   - PropHealth(E) reads a solid entity's health; DamageProp(E, N) wears it down (a game action; breaking fires its event)
//   - bots follow script objectives: BotGoal(Team, Slot, X, Z, Radius, Weight) sends a share of a team's bots to a spot,
//     BotTarget(Team, Slot, Prop, Weight) sends them at a prop and has them shoot it when solid and breakable (within 14 m
//     every third bot goes for it even mid-fight, the rest when their enemy is well beyond it), ClearBotGoal
//   - NearestOpen(X, Z) snaps a spot to ground soldiers can stand on (for placing props and goals)
//   - collision_component Team (0 or 1): that team's own bullets, grenades and shells don't wear the prop down
//   - @editable device fields can be set by the host (`params`, the server's --param), and the replay header carries
//     the settings so the Theater runs the same rules
// Time is the simulation's 60 Hz tick, randomness is seeded by the match seed, and game actions land between ticks,
// so a scripted match replays exactly.
const SalvoScript = (() => {
  // ---------- lexer ----------
  // ---------- ints are 64-bit and exact: plain numbers while they fit a double exactly, BigInt beyond that ----------
  const I64MIN = -(2n ** 63n), I64MAX = 2n ** 63n - 1n;
  const isBig = (v) => typeof v === "bigint";
  const isIntV = (v) => isBig(v) || Number.isInteger(v);
  function toInt(b, line) { // a BigInt result back to the int representation: range-checked, a plain number when it fits one exactly
    if (b < I64MIN || b > I64MAX) throw new ScriptError("int overflow (outside -2^63 .. 2^63 - 1)", line);
    return b >= -9007199254740991n && b <= 9007199254740991n ? Number(b) : b;
  }
  function intOp(op, a, b, line) {
    if (!isBig(a) && !isBig(b)) { const r = op === "+" ? a + b : op === "-" ? a - b : a * b; if (Number.isSafeInteger(r)) return r; }
    const x = BigInt(a), y = BigInt(b); return toInt(op === "+" ? x + y : op === "-" ? x - y : x * y, line);
  }
  const KW = new Set(["var", "set", "if", "else", "for", "loop", "break", "return", "and", "or", "not", "sync", "race", "rush", "branch", "spawn", "true", "false", "live", "array", "option", "class", "map", "defer", "struct", "enum", "case", "block", "interface"]);
  class ScriptError extends Error { constructor(msg, line) { super(msg); this.line = line; } }
  function lex(src) {
    const toks = [], lines = src.replace(/\t/g, "    ").split(/\r?\n/), indents = [0];
    let parenDepth = 0; const openers = [];
    for (let ln = 0; ln < lines.length; ln++) {
      const raw = lines[ln], L = ln + 1;
      let i = 0; while (i < raw.length && raw[i] === " ") i++;
      const rest = raw.slice(i);
      if (!rest.trim() || rest.trim()[0] === "#") continue;
      if (parenDepth === 0 && /^using\s*\{[^}]*\}\s*(#.*)?$/.test(rest)) { if (i) throw new ScriptError("using goes at the top level", L); continue; } // module imports: everything is in scope already
      if (parenDepth === 0) {
        if (i > indents[indents.length - 1]) { indents.push(i); toks.push({ t: "INDENT", line: L }); }
        while (i < indents[indents.length - 1]) { indents.pop(); toks.push({ t: "DEDENT", line: L }); }
        if (i !== indents[indents.length - 1]) throw new ScriptError("indentation doesn't line up with any block above", L);
      }
      let j = i;
      while (j < raw.length) {
        const c = raw[j];
        if (c === " ") { j++; continue; }
        if (c === "#") break;
        if (/[0-9]/.test(c) || (c === "." && /[0-9]/.test(raw[j + 1] || "") && raw[j - 1] !== ".")) {
          let k = j; while (k < raw.length && /[0-9_]/.test(raw[k])) k++;
          if (raw[k] === "." && /[0-9]/.test(raw[k + 1] || "")) { k++; while (k < raw.length && /[0-9]/.test(raw[k])) k++; }
          { const txt = raw.slice(j, k).replace(/_/g, ""), fl = txt.includes("."); let v = Number(txt);
            if (!fl && !Number.isSafeInteger(v)) { v = BigInt(txt); if (v > I64MAX) throw new ScriptError(`${txt} is bigger than an int can hold (2^63 - 1)`, L); } // exact 64-bit literal
            toks.push({ t: "NUM", v, fl, line: L }); } j = k; continue;
        }
        if (/[A-Za-z_]/.test(c)) {
          let k = j; while (k < raw.length && /[A-Za-z0-9_]/.test(raw[k])) k++;
          const w = raw.slice(j, k); toks.push({ t: KW.has(w) ? w : "ID", v: w, line: L }); j = k; continue;
        }
        if (c === '"') { // strings with {expr} interpolation; \{ \} \" \n escapes
          const parts = []; let buf = "", k = j + 1;
          while (k < raw.length && raw[k] !== '"') {
            if (raw[k] === "\\" && k + 1 < raw.length) { const n = raw[k + 1]; buf += n === "n" ? "\n" : n; k += 2; continue; }
            if (raw[k] === "{") { let d = 1, m = k + 1; while (m < raw.length && d) { if (raw[m] === "{") d++; else if (raw[m] === "}") d--; m++; } if (d) throw new ScriptError("unclosed { in a string", L);
              if (buf) parts.push(buf); buf = ""; parts.push({ src: raw.slice(k + 1, m - 1), line: L }); k = m; continue; }
            buf += raw[k]; k++;
          }
          if (raw[k] !== '"') throw new ScriptError("unclosed string", L);
          if (buf || !parts.length) parts.push(buf);
          toks.push({ t: "STR", parts, line: L }); j = k + 1; continue;
        }
        const two = raw.slice(j, j + 2);
        if ([":=", "+=", "-=", "*=", "/=", "<>", "<=", ">=", "..", "=>", "->"].includes(two)) { toks.push({ t: two, line: L }); j += 2; continue; }
        if ("+-*/(){}[],:.?<>=%@".includes(c)) { if ("([{".includes(c)) { parenDepth++; openers.push([c, L]); } if (")]}".includes(c)) { parenDepth = Math.max(0, parenDepth - 1); openers.pop(); } toks.push({ t: c, line: L }); j++; continue; }
        throw new ScriptError(`unexpected character '${c}'`, L);
      }
      if (parenDepth === 0) toks.push({ t: "NL", line: L });
    }
    if (openers.length) { const [c, L] = openers[openers.length - 1]; throw new ScriptError(`this ${c} is never closed`, L); }
    while (indents.length > 1) { indents.pop(); toks.push({ t: "DEDENT", line: lines.length }); }
    toks.push({ t: "EOF", line: lines.length });
    return toks;
  }
  // ---------- parser ----------
  function parse(src) {
    const T = lex(src); let p = 0;
    const peek = (o = 0) => T[p + o], next = () => T[p++], at = (t) => T[p].t === t;
    const eat = (t, what) => { if (T[p].t !== t) throw new ScriptError(`expected ${what || t} but found ${T[p].t === "ID" ? T[p].v : T[p].t === "NL" ? "end of line" : T[p].t}`, T[p].line); return T[p++]; };
    const skipNL = () => { while (at("NL")) p++; };
    function type() { // ?T option, []T array, [K]V map, tuple(A, B), or a name; checked by check() before the script runs
      const line = T[p].line;
      if (at("?")) { next(); return { opt: type(), line }; }
      if (at("[") && peek(1).t === "]") { p += 2; return { arr: type(), line }; }
      if (at("[")) { next(); const k = type(); eat("]", "] after a map's key type"); return { map: [k, type()], line }; }
      if (at("ID") && T[p].v === "tuple" && peek(1).t === "(") { p += 2; const xs = []; while (!at(")")) { xs.push(type()); if (!at(")")) eat(","); } eat(")"); return { tup: xs, line }; }
      if (at("ID")) { const nm = next().v; if (at("(") && nm === "weak_map") { next(); const k = type(); eat(","); const v = type(); eat(")"); return { map: [k, v], weak: true, line }; }
        if (at("(")) { next(); const args = []; while (!at(")")) { args.push(type()); if (!at(")")) eat(","); } eat(")"); return { name: nm, args, line }; } return { name: nm, line }; }
      if (at("array") || at("option") || at("map")) return { name: next().t, line };
      throw new ScriptError("expected a type", line);
    }
    const optType = () => { if (at(":") && peek(1).t !== "NL") { next(); return type(); } return null; };
    // specifiers on a name, <override> <public> …, and effects after a parameter list, <suspends> <decides> …
    function specs() { const s = new Set(); while (at("<") && peek(1).t === "ID" && peek(2).t === ">") { s.add(peek(1).v); p += 3; } return s; }
    const isDef = () => at(":=") || at("=");
    function isGenericClass() { let d = 0, j = p; for (; j < T.length; j++) { if (T[j].t === "(") d++; else if (T[j].t === ")") { d--; if (!d) break; } } return T[j + 1] && T[j + 1].t === ":=" && T[j + 2] && ["class", "struct"].includes(T[j + 2].t); }
    function isFnHead() { // Name(…) followed by <effects>, : type, = or := is a definition, not a call
      let d = 0, j = p + 1;
      for (; j < T.length; j++) { if (T[j].t === "(") d++; else if (T[j].t === ")") { d--; if (!d) break; } else if (T[j].t === "EOF") return false; }
      const a = T[j + 1]; if (!a) return false;
      if (a.t === "=" || a.t === ":=") return true;
      if (a.t === "<" && T[j + 2] && T[j + 2].t === "ID" && T[j + 3] && T[j + 3].t === ">") return true;
      return a.t === ":" && T[j + 2] && T[j + 2].t !== "NL";
    }
    function eatDef() { if (!isDef()) eat(":=", "= or :="); next(); }
    function block() {
      eat(":");
      if (at("NL")) { next(); eat("INDENT", "an indented block"); const body = []; while (!at("DEDENT") && !at("EOF")) { body.push(stmt()); skipNL(); } eat("DEDENT"); return { k: "block", body }; }
      const s = stmt(); return { k: "block", body: [s] };
    }
    function params() { // (A : t, B : []t where t : type, u : subtype(comparable))
      eat("("); const ps = []; ps.types = []; ps.tvars = new Map();
      while (!at(")")) {
        if (at("ID") && T[p].v === "where") { next(); for (;;) { const tl = T[p].line, tv = eat("ID", "a type variable").v; eat(":"); let con = null;
            if (at("ID") && T[p].v === "type") next(); else if (at("ID") && T[p].v === "subtype") { next(); eat("("); con = type(); eat(")"); } else throw new ScriptError("a type variable is `type` or `subtype(…)`", tl);
            ps.tvars.set(tv, { con, line: tl }); if (!at(",")) break; next(); }
          break; }
        const named = at("?"); if (named) next();
        const n = eat("ID", "a parameter name").v; ps.types.push(at(":") ? (next(), type()) : null); ps.push(n);
        if (named) { if (!isDef()) throw new ScriptError(`?${n} needs a default: ?${n} : type = value`, T[p].line); next(); (ps.named || (ps.named = new Map())).set(n, { index: ps.length - 1, def: expr() }); }
        else if (ps.named) throw new ScriptError("named parameters (?Name) come after the others", T[p].line);
        if (!at(")") && !(at("ID") && T[p].v === "where")) eat(",");
      }
      eat(")"); return ps;
    }
    const effects = specs;
    function fnDef(n, sp, line, sigOk) { // Name<specifiers>(params)<effects> : type = body   (:= works too); an interface may stop at the signature
      const ps = params(), fx = effects(), ret = optType();
      if (sigOk && (at("NL") || at("DEDENT"))) return { k: "fn", name: n, params: ps, ptypes: ps.types, tvars: ps.tvars, named: ps.named || null, ret, fx, sp, body: null, line };
      eatDef();
      let body; if (at("NL")) { p--; T[p] = { t: ":", line }; body = block(); } else body = { k: "block", body: [stmt()] };
      return { k: "fn", name: n, params: ps, ptypes: ps.types, tvars: ps.tvars, named: ps.named || null, ret, fx, sp, body, line };
    }
    function attrs() { const a = new Set(); while (at("@")) { next(); a.add(eat("ID", "an attribute name").v); skipNL(); } return a; }
    function top() {
      skipNL(); const line = T[p].line, at_ = attrs();
      if (at_.size) throw new ScriptError(`@${[...at_][0]} only goes on a class field`, line);
      if (at("var")) { next(); const n = eat("ID").v; const ty = at(":") ? (next(), type()) : null; eat("="); return { k: "gvar", name: n, ty, init: expr(), persist: !!(ty && ty.weak), line }; }
      if (at("live")) { next(); const n = eat("ID").v; eat(":="); return { k: "live", name: n, e: expr(), line }; }
      const n = eat("ID", "a definition").v, sp = specs();
      if (at("(") && isGenericClass()) { // box(t : type) := class: … a class with type parameters
        const ps = params(); const tparams = new Map();
        ps.forEach((x, i) => { const t = ps.types[i]; if (!t || t.name !== "type") throw new ScriptError(`a class's parameters are types: ${x} : type`, line); tparams.set(x, { con: null, line }); });
        const c = classDef(n, line); c.tparams = tparams; return c;
      }
      if (at("(")) return fnDef(n, sp, line);
      if (at(":=") && (peek(1).t === "class" || peek(1).t === "struct" || peek(1).t === "interface")) return classDef(n, line);
      if (at(":=") && peek(1).t === "enum") { // name := enum{A, B, C}
        next(); next(); eat("{"); const vals = []; while (!at("}")) { vals.push(eat("ID", "an enum value").v); if (!at("}")) eat(","); } eat("}");
        return { k: "enum", name: n, vals, line };
      }
      const ty = at(":") ? (next(), type()) : null;
      eatDef(); return { k: "const", name: n, ty, e: expr(), line };
    }
    // Name := class(parent): fields and methods. Parents: another class, creative_device (started with the match)
    // or component (attached to a soldier, the Scene Graph way: composition, not inheritance)
    function classDef(name, line) {
      next(); const what = next().t, isStruct = what === "struct", isIface = what === "interface"; const parents = [], pre = specs(); // class<abstract>(…)
      if (at("(")) { next(); while (!at(")")) { parents.push(eat("ID", "a parent").v); if (!at(")")) eat(","); } eat(")"); } // class(base, interface, …)
      if (isStruct && parents.length) throw new ScriptError("a struct has no parent", line);
      const csp = specs(); for (const x of pre) csp.add(x); eat(":"); eat("NL"); eat("INDENT", "an indented class body");
      const fields = [], methods = [];
      while (!at("DEDENT") && !at("EOF")) {
        const ml = T[p].line, a = attrs();
        if (at("var")) { next(); const fn = eat("ID", "a field name").v, fsp = specs(); const ty = at(":") ? (next(), type()) : null;
          if (ty && (at("NL") || at("DEDENT"))) fields.push({ name: fn, mut: true, attrs: a, sp: fsp, ty, init: null, line: ml });
          else { eatDef(); fields.push({ name: fn, mut: true, attrs: a, sp: fsp, ty, init: expr(), line: ml }); } }
        else {
          const fn = eat("ID", "a field or method").v, sp = specs();
          if (at("(")) { if (a.size) throw new ScriptError(`@${[...a][0]} only goes on a field`, ml); methods.push(fnDef(fn, sp, ml, isIface)); }
          else if (isIface) throw new ScriptError("an interface lists methods only", ml);
          else { const ty = at(":") ? (next(), type()) : null;
            if (ty && (at("NL") || at("DEDENT"))) { if (isIface) throw new ScriptError("an interface lists methods only", ml); fields.push({ name: fn, mut: false, attrs: a, sp, ty, init: null, line: ml }); } // no default: Name{Field := …} must give it
            else { eatDef(); fields.push({ name: fn, mut: false, attrs: a, sp, ty, init: expr(), line: ml }); } }
        }
        skipNL();
      }
      eat("DEDENT");
      return { k: "class", name, parents, parent: parents[0] || null, sp: csp, fields, methods, struct: isStruct, iface: isIface, line };
    }
    function value() { return at("sync") || at("race") || at("rush") || at("if") || at("case") || at("block") ? stmt() : expr(); } // block-valued expressions on the right of := and =
    function stmt() {
      const line = T[p].line;
      if (at("var")) { next(); const n = eat("ID").v; const ty = at(":") ? (next(), type()) : null; eat("="); return { k: "var", name: n, ty, init: value(), line }; }
      if (at("set")) { next(); const target = postfix(); const op = next(); if (!["=", "+=", "-=", "*=", "/="].includes(op.t)) throw new ScriptError("expected = or += after set", line); return { k: "set", target, op: op.t, e: value(), line }; }
      if (at("ID") && (peek(1).t === ":=" || (peek(1).t === ":" && peek(2).t !== "NL"))) { const n = next().v; const ty = at(":") ? (next(), type()) : null; eatDef(); return { k: "const", name: n, ty, e: value(), line }; }
      if (at("defer")) { next(); return { k: "defer", body: block(), line }; }
      if (at("ID") && peek(1).t === "(" && isFnHead()) { const n = next().v; return { k: "lfn", fn: fnDef(n, new Set(), line), line }; } // a nested function: a closure over this block
      if (at("block")) { next(); return block(); }
      if (at("case")) { // case (X): one arm per line, Pattern => result; _ matches anything
        next(); eat("("); const e = expr(); eat(")"); eat(":"); eat("NL"); eat("INDENT", "indented case arms");
        const arms = [];
        while (!at("DEDENT") && !at("EOF")) {
          const al = T[p].line; let pat = null;
          if (at("ID") && T[p].v === "_") next(); else pat = expr();
          eat("=>");
          let body;
          if (at("NL")) { next(); eat("INDENT", "an indented arm"); const b = []; while (!at("DEDENT") && !at("EOF")) { b.push(stmt()); skipNL(); } eat("DEDENT"); body = { k: "block", body: b }; }
          else body = { k: "block", body: [stmt()] };
          arms.push({ pat, body, line: al }); skipNL();
        }
        eat("DEDENT");
        if (!arms.length) throw new ScriptError("a case needs at least one arm", line);
        return { k: "case", e, arms, line };
      }
      if (at("if")) return ifExpr();
      if (at("for")) { next(); eat("("); const cl = clauses(); eat(")"); return { k: "for", cl, body: block(), line }; }
      if (at("loop")) { next(); return { k: "loop", body: block(), line }; }
      if (at("break")) { next(); return { k: "break", line }; }
      if (at("return")) { next(); return { k: "return", e: at("NL") || at("DEDENT") ? null : expr(), line }; }
      if (at("sync") || at("race") || at("rush")) { const kind = next().t; const b = block(); return { k: "conc", kind, arms: b.body, line }; }
      if (at("branch")) { next(); return { k: "branch", body: block(), line }; }
      return expr();
    }
    function clauses() { // if/for heads: comma-separated; `Name := expr` binds, `Name : iterable` iterates (for)
      const cl = [];
      while (!at(")")) {
        const line = T[p].line;
        if (at("ID") && peek(1).t === "->" && peek(2).t === "ID" && peek(3).t === ":") { const kn = next().v; next(); const n = next().v; next(); cl.push({ k: "iter", key: kn, name: n, e: expr(), line }); }
        else if (at("ID") && peek(1).t === ":=") { const n = next().v; next(); const e = expr(); cl.push(e.k === "range" ? { k: "iter", name: n, e, line } : { k: "bind", name: n, e, line }); }
        else if (at("ID") && peek(1).t === ":") { const n = next().v; next(); cl.push({ k: "iter", name: n, e: expr(), line }); }
        else if (at("set")) cl.push({ k: "cond", e: stmt(), line });
        else cl.push({ k: "cond", e: expr(), line });
        if (!at(")")) eat(",");
      }
      return cl;
    }
    function ifExpr() {
      const line = eat("if").line; eat("("); const cl = clauses(); eat(")");
      if (at("ID") && T[p].v === "then") { next(); const a = expr(); let e2 = null; if (at("else")) { next(); e2 = { k: "block", body: [expr()] }; } return { k: "if", cl, then: { k: "block", body: [a] }, els: e2, line }; }
      const then = block(); let els = null;
      const save = p; skipNL();
      if (at("else")) { next(); els = at("if") ? { k: "block", body: [ifExpr()] } : block(); } else p = save;
      return { k: "if", cl, then, els, line };
    }
    const BIN = [["or"], ["and"], ["=", "<>", "<", "<=", ">", ">="], [".."], ["+", "-"], ["*", "/", "%"]];
    function expr() { return binary(0); }
    function binary(lv) {
      if (lv === 1 && at("not")) { const line = next().line; return { k: "not", e: binary(1), line }; }
      if (lv >= BIN.length) return unary();
      let l = binary(lv + 1);
      while (BIN[lv].includes(T[p].t)) { const op = next(); const r = binary(lv + 1); l = op.t === ".." ? { k: "range", a: l, b: r, line: op.line } : { k: "bin", op: op.t, a: l, b: r, line: op.line }; }
      return l;
    }
    function unary() { if (at("-")) { const line = next().line; return { k: "neg", e: unary(), line }; } return postfix(); }
    function postfix() {
      let e = primary();
      for (;;) {
        const line = T[p].line;
        if (at("(")) { next(); const args = [], named = []; while (!at(")")) { if (at("?") && peek(1).t === "ID" && peek(2).t === ":=") { next(); const nm = next().v; next(); named.push({ name: nm, e: expr(), line: T[p].line }); } else { if (named.length) throw new ScriptError("named arguments (?Name := …) come last", T[p].line); args.push(expr()); } if (!at(")")) eat(","); } eat(")"); e = { k: "call", f: e, args, named, line }; }
        else if (at("[")) { next(); const args = [], named = []; while (!at("]")) { if (at("?") && peek(1).t === "ID" && peek(2).t === ":=") { next(); const nm = next().v; next(); named.push({ name: nm, e: expr(), line: T[p].line }); } else args.push(expr()); if (!at("]")) eat(","); } eat("]"); e = { k: "fcall", f: e, args, named, line }; }
        else if (at("{") && e.k === "call" && e.f.k === "id" && /^[a-z_]/.test(e.f.name) && !e.named.length) { // box(int){…}: a generic class with its type arguments
          const targs = e.args.map((a) => a.k === "id" ? { name: a.name, line: a.line } : null); e = { k: "id", name: e.f.name, line: e.line, targs }; continue; }
        else if (at("{") && e.k === "id") { // Name{Field := value, …}: a new object of class Name
          next(); const inits = []; while (!at("}")) { const fl = T[p].line, fn = eat("ID", "a field name").v; eatDef(); inits.push({ name: fn, e: expr(), line: fl }); if (!at("}")) eat(","); }
          eat("}"); e = { k: "new", cls: e.name, targs: e.targs || null, inits, line };
        }
        else if (at(".") ) { next(); e = { k: "member", o: e, name: eat("ID", "a member name").v, line }; }
        else if (at("?")) { next(); e = { k: "query", e, line }; }
        else return e;
      }
    }
    function primary() {
      const t = next(), line = t.line;
      if (t.t === "NUM") return { k: "num", v: t.v, fl: t.fl, line };
      if (t.t === "STR") return { k: "str", parts: t.parts.map((x) => (typeof x === "string" ? x : parseInterp(x))), line };
      if (t.t === "true" || t.t === "false") return { k: "logic", v: t.t === "true", line };
      if (t.t === "ID") return { k: "id", name: t.v, line };
      if (t.t === "(") { const e = expr(); if (!at(",")) { eat(")"); return e; } // (A, B, …) is a tuple; T(0) reads it
        const xs = [e]; while (at(",")) { next(); xs.push(expr()); } eat(")"); return { k: "tuple", xs, line }; }
      if (t.t === "array" || t.t === "option") { eat("{"); const xs = []; while (!at("}")) { xs.push(expr()); if (!at("}")) eat(","); } eat("}"); return t.t === "array" ? { k: "arr", xs, line } : { k: "opt", e: xs[0] || null, line }; }
      if (t.t === "if") { // inline: if (Condition) then A else B
        eat("("); const cl = clauses(); eat(")");
        if (!(at("ID") && T[p].v === "then")) throw new ScriptError("an if inside an expression reads: if (Condition) then A else B", line);
        next(); const a = expr(); let els = null; if (at("else")) { next(); els = { k: "block", body: [expr()] }; }
        return { k: "if", cl, then: { k: "block", body: [a] }, els, line };
      }
      if (t.t === "map") { eat("{"); const kv = []; while (!at("}")) { const k = expr(); eat("=>"); kv.push([k, expr()]); if (!at("}")) eat(","); } eat("}"); return { k: "map", kv, line }; }
      if (t.t === "spawn") { eat("{"); const e = expr(); eat("}"); return { k: "spawn", e, line }; }
      throw new ScriptError(`unexpected ${t.t === "NL" ? "end of line" : t.v || t.t}`, line);
    }
    function parseInterp(x) { const sub = parseExprSrc(x.src); fixLines(sub, x.line); return sub; }
    const items = []; skipNL();
    while (!at("EOF")) { items.push(top()); skipNL(); }
    return items;
  }
  function parseExprSrc(src) { const it = parse("__X := " + src); return it[0].e; }
  function fixLines(n, line) { if (n && typeof n === "object") { if ("line" in n) n.line = line; for (const k in n) if (typeof n[k] === "object") fixLines(n[k], line); } }

  // ---------- the API: name → { n: arity (or [min, max]), sus: suspends, fail: may fail, act: game action } ----------
  const API = {
    Print: { n: 1, out: true }, Announce: { n: 1, out: true }, Sleep: { n: 1, sus: true }, MatchTime: { n: 0 }, GetRandomInt: { n: 2 }, GetRandomFloat: { n: 2 },
    Abs: { n: 1 }, Min: { n: 2 }, Max: { n: 2 }, Floor: { n: 1 }, Round: { n: 1 }, Length: { n: 1 }, ToString: { n: 1 },
    Players: { n: 0 }, Player: { n: 0 }, Enemies: { n: 0 }, Allies: { n: 0 },
    AddScore: { n: 2, act: true }, TeamScore: { n: 1 }, EndMatch: { n: 0, act: true }, BindHud: { n: 2, out: true }, ShowHud: { n: 2, out: true },
    Find: { n: 2, fail: true }, BotGoal: { n: 6, act: true }, NearestOpen: { n: 2 }, BotTarget: { n: 4, act: true }, ClearBotGoal: { n: 2, act: true }, PropHealth: { n: 1 }, DamageProp: { n: 2, act: true }, Mod: { n: 2, fail: true }, Quotient: { n: 2, fail: true }, Int: { n: 1, fail: true }, Ceil: { n: 1 }, Sqrt: { n: 1 }, Float: { n: 1 }, Clamp: { n: 3 }, IntPow: { n: 2 }, Points: { n: 0 }, MapIndex: { n: 0 }, MarkZone: { n: 6, out: true }, ClearZone: { n: 1, out: true }, OnKill: { ev: true }, OnSpawn: { ev: true }, OnDamage: { ev: true },
  };
  const MEMBERS = { // soldier members; methods are game actions
    Name: 0, Team: 0, Health: 0, Kills: 0, Deaths: 0, Score: 0, Alive: 0, IsBot: 0, Position: 0, Weapon: 0, Streak: 0, Index: 0,
    Heal: 1, Damage: 1, GiveWeapon: 1, Await: 0, Subscribe: 1, Signal: 1, Cancel: 0, Active: 0, Spawn: 0, Remove: 0, MoveTo: 2, SetYaw: 1, AddEntity: 1, GetEntities: 0, GetParent: 0, DistanceTo: 1, Spawned: 0, AddComponent: 1, RemoveComponent: 1, GetComponent: 1, Entity: 0, X: 0, Y: 0, Z: 0, Killer: 0, Victim: 0, Headshot: 0, Amount: 0, Attacker: 0, Soldier: 0,
  };

  // built-in parents: a creative_device is created when the match starts and its OnBegin runs; a component is
  // attached to a soldier with AddComponent and lives with it (Scene Graph: entities are composed, not subclassed)
  // entity: a thing in the world (Scene Graph). It has a transform, children, components, and the same lifecycle hooks,
  // which run from Spawn() to Remove(); a mesh_component makes it visible to every player
  const LIFE = { OnBeginSimulation: "", OnSimulate: "suspends", OnEndSimulation: "" };
  const BASES = { creative_device: { hooks: { OnBegin: "suspends" } }, component: { hooks: LIFE, fields: [{ name: "Entity", mut: false, def: false }] },
    entity: { hooks: LIFE, fields: ["X", "Y", "Z", "Yaw"].map((n) => ({ name: n, mut: true, def: 0, set: true })) } };
  const ENTITY_NATIVE = new Set(["Spawn", "Remove", "MoveTo", "SetYaw", "AddEntity", "GetEntities", "GetParent", "DistanceTo", "AddComponent", "RemoveComponent", "GetComponent"]);
  const EFFECTS = ["suspends", "decides", "transacts", "computes", "converges", "reads", "writes", "allocates", "varies"];
  const SPECS = ["override", "public", "private", "protected", "internal", "final", "abstract", "concrete", "unique", "localizes", "native"];
  const classes_isStruct = (C, n) => C.has(n) && C.get(n).struct;
  // classes resolved: every field and method including inherited ones; errors go to errs
  function resolveClasses(items, errs) {
    const C = new Map();
    for (const it of items) if (it.k === "class") C.set(it.name, it);
    const out = new Map();
    const res = (c, seen) => {
      if (out.has(c.name)) return out.get(c.name);
      if (seen.has(c.name)) { errs.push(new ScriptError(`class ${c.name} inherits from itself`, c.line)); return null; }
      seen.add(c.name);
      let base = null, fields = new Map(), methods = new Map(), kind = c.iface ? "interface" : "";
      const ifaces = new Set(c.iface ? [c.name] : []), required = new Map(); // interface methods this class must have: name → signature
      let baseName = null;
      for (const pn of c.parents || []) {
        const pd = C.get(pn);
        if (pd && pd.iface) { const ir = res(pd, seen); if (ir) { for (const x of ir.ifaces) ifaces.add(x); for (const [mn, m] of ir.methods) if (!required.has(mn)) required.set(mn, m); } continue; }
        if (c.iface) { errs.push(new ScriptError(`an interface can only extend interfaces, and ${pn} isn't one`, c.line)); continue; }
        if (baseName) { errs.push(new ScriptError(`a class has one parent class (${baseName}); the others must be interfaces`, c.line)); continue; }
        baseName = pn;
        if (BASES[pn]) { kind = pn; for (const f of BASES[pn].fields || []) fields.set(f.name, { name: f.name, mut: f.mut, def: f.def, settable: !!f.set, builtin: true, attrs: new Set() }); }
        else if (pd) { base = res(pd, seen); if (base) { kind = base.kind; fields = new Map(base.fields); methods = new Map(base.methods); for (const x of base.ifaces) ifaces.add(x); } }
        else errs.push(new ScriptError(`unknown parent class '${pn}'`, c.line));
      }
      for (const f of c.fields) { if (fields.has(f.name)) errs.push(new ScriptError(`field '${f.name}' is already defined${base ? " by " + c.parent : ""}`, f.line)); f.owner = c.name; fields.set(f.name, f);
        for (const x of f.sp || []) if (!["public", "private", "protected", "internal"].includes(x)) errs.push(new ScriptError(`unknown field specifier <${x}>`, f.line));
        for (const at of f.attrs) if (at !== "editable") errs.push(new ScriptError(`unknown attribute @${at}`, f.line)); }
      const own = new Set();
      for (const m of c.methods) {
        if (own.has(m.name)) errs.push(new ScriptError(`method '${m.name}' is defined twice`, m.line)); own.add(m.name);
        const inherited = methods.has(m.name) || required.has(m.name) || (BASES[kind] && BASES[kind].hooks[m.name] !== undefined);
        const sig = required.get(m.name);
        if (sig) { if (sig.params.length !== m.params.length) errs.push(new ScriptError(`${m.name} takes ${sig.params.length} parameter${sig.params.length === 1 ? "" : "s"} in ${sig.cls}`, m.line));
          for (const fx of ["suspends", "decides"]) if (sig.fx.has(fx) !== m.fx.has(fx)) errs.push(new ScriptError(`${m.name} must ${sig.fx.has(fx) ? "" : "not "}be <${fx}>, as ${sig.cls} declares it`, m.line)); }
        if (c.iface && m.sp.has("override") && !required.has(m.name)) errs.push(new ScriptError(`${m.name} is <override> but no parent interface declares it`, m.line));
        if (inherited && !m.sp.has("override")) errs.push(new ScriptError(`${m.name} replaces the parent's: mark it ${m.name}<override>`, m.line));
        if (!inherited && m.sp.has("override")) errs.push(new ScriptError(`${m.name} is <override> but no parent defines it`, m.line));
        if (BASES[kind] && BASES[kind].hooks[m.name] !== undefined) { const want = BASES[kind].hooks[m.name]; if (want && !m.fx.has(want)) errs.push(new ScriptError(`${m.name} must be <${want}>`, m.line)); if (!want && m.fx.has("suspends")) errs.push(new ScriptError(`${m.name} runs at once, so it can't be <suspends>`, m.line)); }
        if (m.params.length && BASES[kind] && BASES[kind].hooks[m.name] !== undefined) errs.push(new ScriptError(`${m.name} takes no parameters`, m.line));
        methods.set(m.name, Object.assign(m, { cls: c.name }));
      }
      // what the interfaces ask for and the class doesn't define: their default bodies, or an error
      for (const [mn, sig] of required) if (!methods.has(mn)) { if (sig.body || c.iface || c.sp.has("abstract")) methods.set(mn, sig); else errs.push(new ScriptError(`${c.name} must define ${mn}, which ${sig.cls} declares`, c.line)); }
      if (c.struct) { kind = "struct"; for (const f of c.fields) if (f.mut) errs.push(new ScriptError(`struct fields can't be var: ${c.name} is a value`, f.line)); for (const m of c.methods) errs.push(new ScriptError("a struct has fields only; put methods in a class", m.line)); }
      if (c.parent && classes_isStruct(C, c.parent)) errs.push(new ScriptError(`${c.parent} is a struct, and structs can't be inherited from`, c.line));
      // a concrete class may not inherit a signature with no body (from an <abstract> parent that left it open)
      if (!c.iface && !c.sp.has("abstract")) for (const [mn, m] of methods) if (!m.body && !required.has(mn)) errs.push(new ScriptError(`${c.name} must define ${mn}, which ${m.cls} leaves open`, c.line));
      for (const x of c.sp) if (!["abstract", "concrete", "final", "unique", "public", "internal", "persistable"].includes(x)) errs.push(new ScriptError(`unknown class specifier <${x}>`, c.line));
      const r = { name: c.name, def: c, kind, base, fields, methods, ifaces, abstract: c.sp.has("abstract"), tparams: c.tparams || new Map(), line: c.line };
      out.set(c.name, r); return r;
    };
    for (const c of C.values()) res(c, new Set());
    // the plain entity, for entity{} without a class of your own
    out.set("entity", { name: "entity", def: { fields: [], methods: [], sp: new Set() }, kind: "entity", base: null, ifaces: new Set(), methods: new Map(), abstract: false, line: 0,
      fields: new Map(BASES.entity.fields.map((f) => [f.name, { name: f.name, mut: true, def: 0, settable: true, builtin: true, attrs: new Set() }])) });
    const isA = (r, name) => { if (r.ifaces.has(name)) return true; for (let x = r; x; x = x.base) if (x.name === name) return true; return false; };
    for (const r of out.values()) r.isA = (n) => isA(r, n);
    return out;
  }

  // ---------- static types: what can be known before running is checked; what can't (if/case values, any) passes ----------
  const SOLDIER = { Name: "string", Team: "int", Health: "int", Kills: "int", Deaths: "int", Score: "int", Alive: "logic", IsBot: "logic", Position: "vector3", Weapon: "string", Index: "int", Streak: "int" };
  const PAYLOADS = { kill_event: { Killer: "agent", Victim: "agent", Headshot: "logic", Weapon: "string" }, spawn_event: { Soldier: "agent" }, damage_event: { Victim: "agent", Attacker: "agent", Amount: "int" } };
  const EVENT_OF = { OnKill: "kill_event", OnSpawn: "spawn_event", OnDamage: "damage_event" };
  const PRIM = new Set(["int", "float", "string", "logic", "void", "any", "comparable", "agent", "vector3", "kill_event", "spawn_event", "damage_event", "event", "task", "rational"]);
  const ALIAS = { player: "agent", soldier: "agent", fort_character: "agent" };
  const N = (name) => ({ name });
  const API_T = { // argument types and result; "num" means int or float and the result follows the arguments
    Sleep: [["float"], "void"], Print: [["any"], "void"], Announce: [["any"], "void"], MatchTime: [[], "float"], GetRandomInt: [["int", "int"], "int"], GetRandomFloat: [["float", "float"], "float"],
    Abs: [["num"], "num"], Min: [["num", "num"], "num"], Max: [["num", "num"], "num"], Floor: [["num"], "int"], Round: [["num"], "int"], Length: [["any"], "int"], ToString: [["any"], "string"],
    Players: [[], { arr: N("agent") }], Enemies: [[], { arr: N("agent") }], Allies: [[], { arr: N("agent") }], Player: [[], "agent"],
    BotGoal: [["int", "int", "float", "float", "float", "float"], "void"], NearestOpen: [["float", "float"], "vector3"], BotTarget: [["int", "int", "any", "float"], "void"], ClearBotGoal: [["int", "int"], "void"],
    Points: [[], { arr: N("vector3") }], MapIndex: [[], "int"], PropHealth: [["any"], "float"], DamageProp: [["any", "float"], "void"], MarkZone: [["string", "float", "float", "float", "int", "string"], "void"], ClearZone: [["string"], "void"],
    Mod: [["int", "int"], "int"], Quotient: [["int", "int"], "int"], Int: [["float"], "int"], Ceil: [["num"], "int"], Sqrt: [["num"], "float"], Float: [["num"], "float"], Clamp: [["num", "num", "num"], "num"], IntPow: [["num", "int"], "num"],
    AddScore: [["int", "int"], "void"], TeamScore: [["int"], "int"], EndMatch: [[], "void"], BindHud: [["int", "any"], "void"], ShowHud: [["int", "any"], "void"], Find: [["any", "any"], "int"],
  };
  const fmt = (t) => !t ? "?" : t.name ? t.name : t.opt ? "?" + fmt(t.opt) : t.arr ? "[]" + fmt(t.arr) : t.map ? `[${fmt(t.map[0])}]${fmt(t.map[1])}` : t.tup ? `tuple(${t.tup.map(fmt).join(", ")})` : "?";
  function typecheck(items, classes, enums, errs) {
    const norm = (t) => { if (!t) return null; if (typeof t === "string") return N(ALIAS[t] || t); if (t.name) { const r = N(ALIAS[t.name] || t.name); if (t.args && t.args.length) r.args = t.args.map(norm); if (t.tv) r.tv = true; return r; } if (t.opt) return { opt: norm(t.opt) }; if (t.arr) return { arr: norm(t.arr) }; if (t.map) return { map: [norm(t.map[0]), norm(t.map[1])] }; if (t.tup) return { tup: t.tup.map(norm) }; return null; };
    const known = (n) => PRIM.has(n) || ALIAS[n] || classes.has(n) || enums.has(n);
    let tvScope = null; // the type variables of the generic function being checked
    const validate = (t) => { if (!t) return; if (t.name) { if (!known(t.name) && !(tvScope && tvScope.has(t.name))) errs.push(new ScriptError(`unknown type '${t.name}'`, t.line)); if (t.args) t.args.forEach(validate);
        const gc = classes.get(t.name); if (gc && gc.tparams && gc.tparams.size && t.args && t.args.length !== gc.tparams.size) errs.push(new ScriptError(`${t.name} takes ${gc.tparams.size} type argument${gc.tparams.size === 1 ? "" : "s"}`, t.line)); } else if (t.opt) validate(t.opt); else if (t.arr) validate(t.arr); else if (t.map) { validate(t.map[0]); validate(t.map[1]); } else if (t.tup) t.tup.forEach(validate); };
    // generics: a call binds each type variable from its arguments (consistently), then the result is the return type with them filled in
    const subst = (t, b) => { if (!t) return null; t = norm(t); if (t.name) return b.has(t.name) ? b.get(t.name) : t; if (t.opt) return { opt: subst(t.opt, b) }; if (t.arr) return { arr: subst(t.arr, b) }; if (t.map) return { map: [subst(t.map[0], b), subst(t.map[1], b)] }; if (t.tup) return { tup: t.tup.map((x) => subst(x, b)) }; return t; };
    function unify(pt, at, tv, b, f, line) {
      pt = norm(pt); at = norm(at); if (!pt || !at) return;
      if (pt.name && tv.has(pt.name)) {
        const prev = b.get(pt.name);
        if (prev === undefined || prev === null) { b.set(pt.name, at); const con = tv.get(pt.name).con; if (con && !fits(con, at)) errs.push(new ScriptError(`${f.name}: ${pt.name} must be a subtype of ${fmt(norm(con))}, and ${fmt(at)} isn't`, line)); }
        else if (!fits(prev, at)) { if (fits(at, prev)) b.set(pt.name, at); else errs.push(new ScriptError(`${f.name}: ${pt.name} is ${fmt(prev)} from an earlier argument, so this can't be ${fmt(at)}`, line)); }
        return;
      }
      if (pt.opt && at.opt) unify(pt.opt, at.opt, tv, b, f, line); else if (pt.arr && at.arr) unify(pt.arr, at.arr, tv, b, f, line);
      else if (pt.map && at.map) { unify(pt.map[0], at.map[0], tv, b, f, line); unify(pt.map[1], at.map[1], tv, b, f, line); }
      else if (pt.tup && at.tup) pt.tup.forEach((x, i) => unify(x, at.tup[i], tv, b, f, line));
    }
    const generic = (f) => f.tvars && f.tvars.size;
    const hasTv = (t, tv) => !!t && (t.name ? tv.has(t.name) : t.opt ? hasTv(t.opt, tv) : t.arr ? hasTv(t.arr, tv) : t.map ? hasTv(t.map[0], tv) || hasTv(t.map[1], tv) : t.tup ? t.tup.some((x) => hasTv(x, tv)) : false);
    function instantiate(f, args, sc, line, report) { // bindings for one call of a generic f
      const b = new Map(); const before = errs.length;
      args.forEach((a, i) => { if (f.ptypes && f.ptypes[i]) unify(f.ptypes[i], ty(a, sc), f.tvars, b, f, a.line || line); });
      if (!report) errs.length = before;
      return b;
    }
    const fits = (want, got) => { // can a value of type got go where want is expected?
      want = norm(want); got = norm(got); if (!want || !got) return true;
      if (want.name === "any" || want.name === "void" || got.name === "any" || want.name === "comparable") return true;
      if (want.name && !known(want.name)) return true; // already reported as an unknown type
      if (want.name) { if (!got.name) return false; if (want.name === got.name) return !(want.args && got.args && classes.has(want.name)) || want.args.every((w, i) => fits(w, got.args[i]) && fits(got.args[i], w)); if (want.name === "float" && got.name === "int") return true; if (want.name === "rational" && got.name === "int") return true; const c = classes.get(got.name); return !!(c && c.isA && c.isA(want.name)); }
      if (want.opt) return got.opt ? fits(want.opt, got.opt) : fits(want.opt, got);
      if (want.arr) return !!got.arr && fits(want.arr, got.arr);
      if (want.map) return !!got.map && fits(want.map[0], got.map[0]) && fits(want.map[1], got.map[1]);
      if (want.tup) return !!got.tup && got.tup.length === want.tup.length && want.tup.every((w, i) => fits(w, got.tup[i]));
      return true;
    };
    const isNum = (t) => t && (t.name === "int" || t.name === "float" || t.name === "rational");
    const fns = new Map(); for (const it of items) if (it.k === "fn") fns.set(it.name, it);
    const globalsT = new Map();
    const fieldT = (c, f, args) => { const fd = c.fields.get(f); if (!fd) return null; if (fd.builtin) return fd.def === 0 ? N("float") : null;
      if (fd.ty) { const tp = c.tparams; if (tp && tp.size) { const b = new Map([...tp.keys()].map((k, i) => [k, args && args[i] ? norm(args[i]) : null])); const r = subst(fd.ty, b); return r && r.name && tp.has(r.name) ? null : r; } return norm(fd.ty); } if (fd.$inferred === undefined) { fd.$inferred = null; fd.$inferred = ty(fd.init, null); } return fd.$inferred; };
    const lookupT = (sc, name) => { for (let s = sc; s; s = s.up) if (s.t.has(name)) return s.t.get(name); return globalsT.has(name) ? globalsT.get(name) : null; };
    const want = (w, g, what, line) => { if (!fits(w, g)) errs.push(new ScriptError(`${what} needs ${art(fmt(norm(w)))}, not ${art(fmt(norm(g)))}`, line)); };
    const art = (t) => (/^[aeiou]/i.test(t) ? "an " : "a ") + t;
    const retOf = (f, args, sc) => { if (!f.ret) return null; if (generic(f)) { if (!args) return null; const r = subst(f.ret, instantiate(f, args, sc, 0, false)); return r && r.name && f.tvars.has(r.name) ? null : r; } return norm(f.ret); };
    function memberT(ot, name, o) {
      if (o && o.k === "id" && enums.has(o.name)) return N(o.name);
      if (!ot || !ot.name) return null;
      if (ot.name === "agent") return SOLDIER[name] ? N(SOLDIER[name]) : null;
      if (PAYLOADS[ot.name]) return PAYLOADS[ot.name][name] ? N(PAYLOADS[ot.name][name]) : null;
      if (ot.name === "vector3") return ["X", "Y", "Z"].includes(name) ? N("float") : null;
      if (ot.name === "task") return name === "Active" ? N("logic") : null;
      { const c = classes.get(ot.name); if (c && c.kind === "entity" && !c.fields.has(name)) return name === "Position" ? N("vector3") : name === "Spawned" ? N("logic") : null; }
      const c = classes.get(ot.name); if (c) return fieldT(c, name, ot.args);
      return null;
    }
    function ty(n, sc) { // the type of an expression, or null when it can't be known here
      if (!n) return null;
      switch (n.k) {
        case "num": return N(n.fl || (typeof n.v !== "bigint" && !Number.isInteger(n.v)) ? "float" : "int");
        case "str": return N("string"); case "logic": return N("logic");
        case "id": return lookupT(sc, n.name);
        case "neg": return ty(n.e, sc);
        case "arr": return { arr: n.xs.length ? ty(n.xs[0], sc) : null };
        case "map": return { map: n.kv.length ? [ty(n.kv[0][0], sc), ty(n.kv[0][1], sc)] : [null, null] };
        case "tuple": return { tup: n.xs.map((x) => ty(x, sc)) };
        case "opt": return { opt: n.e ? ty(n.e, sc) : null };
        case "spawn": return N("task");
        case "new": { const t = N(n.cls); if (n.targs && n.targs.length) t.args = n.targs.map(norm); return t; } // event{} included: a plain event, whose payload is unknown
        case "query": { const t = ty(n.e, sc); return t && t.opt ? t.opt : t; }
        case "member": return memberT(ty(n.o, sc), n.name, n.o);
        case "bin": {
          if (["=", "<>", "<", "<=", ">", ">="].includes(n.op)) return ty(n.a, sc);
          if (n.op === "and" || n.op === "or") return null;
          const a = ty(n.a, sc), b = ty(n.b, sc);
          if (n.op === "+" && ((a && a.name === "string") || (b && b.name === "string"))) return N("string");
          // Verse numbers: int / int is an exact rational; int + - * int stays int (and must fit); a float anywhere makes a float
          const isR = (t) => t && t.name === "rational", isI = (t) => t && t.name === "int";
          if (n.op === "/") { if (isI(a) && isI(b)) { n.rat = true; return N("rational"); } if ((isI(a) || isR(a)) && (isI(b) || isR(b))) return N("rational"); if (isR(a) || isR(b)) n.fl = true; return isNum(a) || isNum(b) ? N("float") : null; }
          if (isI(a) && isI(b) && ["+", "-", "*"].includes(n.op)) { n.intop = true; return N("int"); }
          if (n.op === "%") return isI(a) && isI(b) ? N("int") : isNum(a) && isNum(b) ? N("float") : null;
          if ((isR(a) || isI(a)) && (isR(b) || isI(b))) return N("rational");
          if (isNum(a) && isNum(b)) { if (isR(a) || isR(b)) n.fl = true; return N("float"); } // mixing a rational with a float: float maths
          return null;
        }
        case "call": case "fcall": {
          if (n.f.k === "id") {
            if (lookupT(sc, n.f.name)) { const t = lookupT(sc, n.f.name); if (n.k === "call" && t.tup) { const i = n.args[0]; return i && i.k === "num" ? t.tup[i.v] || null : null; } if (n.k === "fcall") return t.arr ? t.arr : t.map ? t.map[1] : t.name === "string" ? N("string") : null; return null; }
            if (sc && sc.cls && sc.cls.methods.has(n.f.name)) return retOf(sc.cls.methods.get(n.f.name), n.args, sc);
            if (fns.has(n.f.name)) return retOf(fns.get(n.f.name), n.args, sc);
            if (API_T[n.f.name]) { const r = API_T[n.f.name][1]; if (r === "num") { const ts = n.args.map((a) => ty(a, sc)); return ts.every((t) => t && t.name === "int") ? N("int") : ts.some((t) => t && t.name === "float") ? N("float") : null; } return norm(r); }
            if (classes.has(n.f.name) && n.k === "fcall") return N(n.f.name);
            if (sc && sc.cls && sc.cls.methods.has(n.f.name)) return retOf(sc.cls.methods.get(n.f.name));
            return null;
          }
          if (n.f.k === "member") {
            const m = n.f.name;
            if (m === "Await" && n.f.o.k === "id" && EVENT_OF[n.f.o.name]) return N(EVENT_OF[n.f.o.name]);
            const ot = ty(n.f.o, sc);
            if (ot && ot.name === "event") return m === "Await" && ot.args && ot.args[0] ? ot.args[0] : null;
            if (ot && ot.name === "agent" && m === "GetComponent" && n.args[0] && n.args[0].k === "id") return N(n.args[0].name);
            const c = ot && ot.name ? classes.get(ot.name) : null; if (c && c.methods.has(m)) return retOf(c.methods.get(m), n.args, sc);
            return null;
          }
          const ft = ty(n.f, sc); if (ft && ft.tup && n.k === "call") { const i = n.args[0]; return i && i.k === "num" ? ft.tup[i.v] || null : null; }
          if (ft && n.k === "fcall") return ft.arr ? ft.arr : ft.map ? ft.map[1] : null;
          return null;
        }
      }
      return null;
    }
    const n_named = (args) => args.$named || [];
    // <private> members: only inside the class that declares them; <protected>: that class and its subclasses
    function access(d, sc, line) {
      if (!d || !d.sp) return; const owner = d.owner || d.cls; const here = sc && sc.cls;
      if (d.sp.has("private") && !(here && here.name === owner)) errs.push(new ScriptError(`${d.name} is <private> to ${owner}`, line));
      else if (d.sp.has("protected") && !(here && here.isA && here.isA(owner))) errs.push(new ScriptError(`${d.name} is <protected>: only ${owner} and its subclasses can use it`, line));
    }
    const memberDef = (t, name) => { const c = t && t.name ? classes.get(t.name) : null; return c ? (c.fields.get(name) || c.methods.get(name) || null) : null; };
    const argsCheck = (f, args, sc, line) => { if (!f.ptypes) return; const b = generic(f) ? instantiate(f, args, sc, line, true) : null;
      for (const a of n_named(args)) if (f.named && f.named.has(a.name)) { const i = f.named.get(a.name).index; if (f.ptypes[i] && !(b && hasTv(f.ptypes[i], f.tvars))) want(f.ptypes[i], ty(a.e, sc), `${f.name}'s ?${a.name}`, a.line || line); }
      args.forEach((a, i) => { if (f.ptypes[i]) { if (b && hasTv(f.ptypes[i], f.tvars)) return; const w = f.ptypes[i]; want(w, ty(a, sc), `${f.name}'s parameter ${f.params[i]}`, a.line || line); } }); };
    function walk(n, sc, ret) {
      if (!n || typeof n !== "object") return;
      const child = () => ({ t: new Map(), up: sc, cls: sc && sc.cls });
      switch (n.k) {
        case "block": { const s = child(); for (const x of n.body) walk(x, s, ret); return; }
        case "var": case "const": { const e = n.k === "var" ? n.init : n.e; walk(e, sc, ret); validate(n.ty); if (n.ty && n.ty.weak) errs.push(new ScriptError("a weak_map holds saved player data, so it is declared at the top level", n.line)); const g = ty(e, sc); if (n.ty) want(n.ty, g, `${n.name}`, n.line); if (sc) sc.t.set(n.name, n.ty ? norm(n.ty) : g); return; }
        case "set": {
          walk(n.e, sc, ret); const t = n.target, g = ty(n.e, sc); let w = null;
          if (t.k === "id") w = lookupT(sc, t.name); else if (t.k === "member") { walk(t.o, sc, ret); const ot = ty(t.o, sc); access(memberDef(ot, t.name), sc, n.line); w = memberT(ot, t.name, t.o); } else if (t.k === "fcall") { const ct = ty(t.f, sc); w = ct ? (ct.arr || (ct.map && ct.map[1]) || null) : null; if (ct && ct.map) want(ct.map[0], ty(t.args[0], sc), "the map key", n.line); }
          if (n.op === "=") want(w, g, "this set", n.line);
          else if (w && w.arr && n.op === "+=") want(w, g, "+= on this array", n.line);
          else { if (w && !isNum(w)) errs.push(new ScriptError(`${n.op} needs a number, and this is ${fmt(w)}`, n.line)); else if (w && w.name === "int" && g && g.name === "float") errs.push(new ScriptError(`an int can't take ${n.op} a float`, n.line)); }
          return;
        }
        case "return": walk(n.e, sc, ret); if (ret && n.e && ret.name !== "void") want(ret, ty(n.e, sc), "this function's result", n.line); return;
        case "if": case "for": {
          const s = child();
          for (const c of n.cl) {
            walk(c.e, s, ret);
            if (c.k === "iter") { const it = ty(c.e, s); if (c.e.k === "range") s.t.set(c.name, N("int")); else if (it && it.arr) { s.t.set(c.name, it.arr); if (c.key) s.t.set(c.key, N("int")); } else if (it && it.map) { s.t.set(c.name, it.map[1]); if (c.key) s.t.set(c.key, it.map[0]); } else if (it && it.name) errs.push(new ScriptError(`can't iterate over a ${it.name}`, c.line)); else { s.t.set(c.name, null); if (c.key) s.t.set(c.key, null); } }
            else if (c.name) s.t.set(c.name, ty(c.e, s));
          }
          walk(n.k === "if" ? n.then : n.body, s, ret); if (n.els) walk(n.els, sc, ret); return;
        }
        case "new": { const c = classes.get(n.cls); if (n.targs) n.targs.forEach((t) => t ? validate(t) : null);
          if (c && c.tparams && c.tparams.size && n.targs && n.targs.length !== c.tparams.size) errs.push(new ScriptError(`${n.cls} takes ${c.tparams.size} type argument${c.tparams.size === 1 ? "" : "s"}`, n.line));
          for (const i of n.inits) { walk(i.e, sc, ret); if (c && c.fields.has(i.name)) { const ft = fieldT(c, i.name, n.targs); if (ft) want(ft, ty(i.e, sc), `${n.cls}.${i.name}`, i.line); access(c.fields.get(i.name), sc, i.line); } } return; }
        case "call": case "fcall": {
          for (const a of n.args) walk(a, sc, ret);
          if (n.f.k === "id") {
            const name = n.f.name;
            if (lookupT(sc, name)) return;
            const tagged = Object.assign(n.args.slice(), { $named: n.named || [] });
            if (fns.has(name)) argsCheck(fns.get(name), tagged, sc, n.line);
            else if (sc && sc.cls && sc.cls.methods.has(name)) argsCheck(sc.cls.methods.get(name), tagged, sc, n.line);
            else if (API_T[name]) API_T[name][0].forEach((w, i) => { const g = n.args[i] ? ty(n.args[i], sc) : null; if (w === "num") { if (g && !isNum(g)) errs.push(new ScriptError(`${name} takes numbers, not ${fmt(g)}`, n.line)); } else want(w, g, `${name}'s argument ${i + 1}`, n.line); });
          } else if (n.f.k === "member") {
            walk(n.f.o, sc, ret); const ot = ty(n.f.o, sc), m = n.f.name;
            if (ot && ot.name === "event") { if (m === "Signal" && ot.args && ot.args[0] && n.args[0]) want(ot.args[0], ty(n.args[0], sc), "Signal", n.line); else if (!["Signal", "Await", "Subscribe"].includes(m)) errs.push(new ScriptError(`an event has Signal, Await and Subscribe, not ${m}`, n.line)); }
            else if (ot && ot.name === "agent") { const g = n.args[0] ? ty(n.args[0], sc) : null;
              if (m === "Heal" || m === "Damage") want("float", g, m, n.line); else if (m === "GiveWeapon") want("string", g, m, n.line);
              else if (m === "AddComponent" && g && g.name) { const c = classes.get(g.name); if (c && c.kind !== "component") errs.push(new ScriptError(`AddComponent takes a component, and ${g.name} isn't one`, n.line)); } }
            else if (ot && ot.name && !PRIM.has(ot.name) && !classes.has(ot.name) && !enums.has(ot.name)) {}
            else if (ot && ot.name && classes.has(ot.name)) { const c = classes.get(ot.name); access(memberDef(ot, m), sc, n.line); if (c.methods.has(m)) argsCheck(c.methods.get(m), Object.assign(n.args.slice(), { $named: n.named || [] }), sc, n.line); else if (!c.fields.has(m) && !(c.kind === "entity" && ENTITY_NATIVE.has(m))) errs.push(new ScriptError(`${ot.name} has no method ${m}`, n.line)); }
            else if (ot && ot.name === "task") { if (!["Await", "Cancel"].includes(m)) errs.push(new ScriptError(`a task has Await and Cancel, not ${m}`, n.line)); }
            else if (ot && ot.name && PRIM.has(ot.name) && ot.name !== "any" && !PAYLOADS[ot.name] && ot.name !== "agent") errs.push(new ScriptError(`a ${ot.name} has no method ${m}`, n.line));
          } else walk(n.f, sc, ret);
          return;
        }
        case "member": { walk(n.o, sc, ret); const ot = ty(n.o, sc); access(memberDef(ot, n.name), sc, n.line);
          if (ot && ot.name && n.o.k !== "id" || (ot && ot.name && !(n.o.k === "id" && enums.has(n.o.name)))) {
            if (ot.name === "agent" && !SOLDIER[n.name] && !["Heal", "Damage", "GiveWeapon", "AddComponent", "RemoveComponent", "GetComponent"].includes(n.name)) errs.push(new ScriptError(`a soldier has no member ${n.name}`, n.line));
            else if (PAYLOADS[ot.name] && !PAYLOADS[ot.name][n.name]) errs.push(new ScriptError(`a ${ot.name} has no member ${n.name} (it has ${Object.keys(PAYLOADS[ot.name]).join(", ")})`, n.line));
            else if (classes.has(ot.name)) { const c = classes.get(ot.name); if (!c.fields.has(n.name) && !c.methods.has(n.name) && !(c.kind === "entity" && (ENTITY_NATIVE.has(n.name) || n.name === "Position" || n.name === "Spawned"))) errs.push(new ScriptError(`${ot.name} has no member ${n.name}`, n.line)); }
          }
          return; }
        case "str": for (const x of n.parts) if (typeof x !== "string") walk(x, sc, ret); return;
        case "case": walk(n.e, sc, ret); for (const a of n.arms) { walk(a.pat, sc, ret); walk(a.body, sc, ret); } return;
        case "conc": for (const a of n.arms) walk(a, child(), ret); return;
        case "branch": case "loop": case "defer": walk(n.body, sc, ret); return;
        case "spawn": walk(n.e, sc, ret); return;
        case "lfn": { const save = tvScope; body(n.fn, sc && sc.cls); tvScope = save; return; }
        default: if (n.k === "bin") ty(n, sc); // marks int / int and int arithmetic for the runtime
          for (const k of ["a", "b", "e", "init"]) if (n[k]) walk(n[k], sc, ret); if (n.xs) for (const x of n.xs) walk(x, sc, ret); if (n.kv) for (const [a, b] of n.kv) { walk(a, sc, ret); walk(b, sc, ret); }
      }
    }
    // globals first (in order), then every function and method body with its parameters typed
    // saved player data: a module-level var of type weak_map(agent, V), V made of persistable parts
    const persistable = (t, seen) => { t = norm(t); if (!t) return false;
      if (t.name) { if (["int", "float", "string", "logic"].includes(t.name) || enums.has(t.name)) return true; const c = classes.get(t.name); if (!c || !c.def.sp || !c.def.sp.has("persistable")) return false; if (seen.has(t.name)) return true; seen.add(t.name); for (const [, f] of c.fields) if (!f.ty || !persistable(f.ty, seen)) return false; return true; }
      if (t.opt) return persistable(t.opt, seen); if (t.arr) return persistable(t.arr, seen); if (t.map) return persistable(t.map[0], seen) && persistable(t.map[1], seen); if (t.tup) return t.tup.every((x) => persistable(x, seen)); return false; };
    for (const it of items) if (it.k === "gvar" && it.persist) {
      const [k, v] = it.ty.map;
      if (norm(k).name !== "agent") errs.push(new ScriptError(`a weak_map is keyed by agent (a soldier), not ${fmt(norm(k))}`, it.line));
      if (!persistable(v, new Set())) errs.push(new ScriptError(`${it.name} can't be saved: use int, float, string, logic, enums, arrays, maps, options, or a struct<persistable> / class<persistable> whose fields all have written types`, it.line));
    }
    for (const it of items) if (it.k === "gvar" || it.k === "const") { validate(it.ty); const g = ty(it.init || it.e, null); if (it.ty) want(it.ty, g, it.name, it.line); globalsT.set(it.name, it.ty ? norm(it.ty) : g); }
    else if (it.k === "live") globalsT.set(it.name, ty(it.e, null));
    const body = (f, cls) => { tvScope = f.tvars && f.tvars.size ? f.tvars : null;
      if (tvScope) for (const [tv, d] of tvScope) { if (known(tv)) errs.push(new ScriptError(`type variable ${tv} hides the type of the same name`, d.line)); if (d.con) validate(d.con); }
      validate(f.ret); (f.ptypes || []).forEach(validate);
      const blank = new Map(tvScope ? [...tvScope.keys()].map((k) => [k, null]) : []); // inside a generic body its type variables are opaque: nothing is assumed about them
      const sc = { t: new Map(f.params.map((x, i) => [x, f.ptypes && f.ptypes[i] ? (tvScope ? subst(f.ptypes[i], blank) : norm(f.ptypes[i])) : null])), up: null, cls };
      if (cls) { sc.up = { t: new Map([["Self", N(cls.name)], ...[...cls.fields.keys()].map((k) => [k, fieldT(cls, k)])]), up: null, cls }; }
      if (f.body) walk(f.body, sc, tvScope ? subst(f.ret, blank) : retOf(f)); tvScope = null; };
    for (const it of items) {
      if (it.k === "fn") body(it, null);
      else if (it.k === "class") { const c = classes.get(it.name); if (!c) continue; const tp = c.tparams && c.tparams.size ? c.tparams : null;
        for (const f of it.fields) { tvScope = tp; validate(f.ty); tvScope = null; if (f.ty && !(tp && hasTv(f.ty, tp))) want(f.ty, ty(f.init, null), `${it.name}.${f.name}`, f.line); }
        for (const m of it.methods) { if (tp) { m.tvars = new Map([...(m.tvars || new Map()), ...tp]); } body(m, c); } }
    }
  }

  // ---------- static checks: names, set targets, arity, effects, failure contexts ----------
  function check(items) {
    const errs = [], fns = new Map(), globals = new Map();
    for (const it of items) {
      const n = it.name;
      if (fns.has(n) || globals.has(n)) errs.push(new ScriptError(`'${n}' is defined twice`, it.line));
      if (API[n] || BASES[n]) errs.push(new ScriptError(`'${n}' is a built-in and can't be redefined`, it.line));
      if (it.k === "fn") { fns.set(n, it); for (const x of it.sp) errs.push(new ScriptError(`<${x}> only applies to class members`, it.line)); }
      else globals.set(n, it);
    }
    const classes = resolveClasses(items, errs);
    const enums = new Map(); for (const it of items) if (it.k === "enum") { enums.set(it.name, it); const seen = new Set(); for (const v of it.vals) { if (seen.has(v)) errs.push(new ScriptError(`${it.name} lists ${v} twice`, it.line)); seen.add(v); } if (!it.vals.length) errs.push(new ScriptError("an enum needs at least one value", it.line)); }
    const devices = [...classes.values()].filter((c) => c.kind === "creative_device");
    if (!fns.has("OnBegin") && !devices.some((d) => d.methods.has("OnBegin"))) errs.push(new ScriptError("a script needs an entry point: OnBegin()<suspends> : void = …, or a class(creative_device) with OnBegin<override>()<suspends>", 1));
    else if (fns.has("OnBegin") && !fns.get("OnBegin").fx.has("suspends")) errs.push(new ScriptError("OnBegin must be <suspends>", fns.get("OnBegin").line));
    const allFns = [...fns.values()]; for (const c of classes.values()) for (const m of c.def.methods) allFns.push(m);
    for (const f of allFns) { for (const fx of f.fx) if (!EFFECTS.includes(fx)) errs.push(new ScriptError(`unknown effect <${fx}>`, f.line)); for (const x of f.sp) if (!SPECS.includes(x)) errs.push(new ScriptError(`unknown specifier <${x}>`, f.line));
      if ((f.fx.has("computes") || f.fx.has("converges")) && f.fx.has("suspends")) errs.push(new ScriptError(`${f.name} can't be both <computes> and <suspends>`, f.line)); }
    // member names any object might have: soldier members, every class's fields and methods
    const userMembers = new Map(); for (const c of classes.values()) { for (const f of c.fields.keys()) if (!userMembers.has(f)) userMembers.set(f, []); for (const [m, d] of c.methods) { if (!userMembers.has(m)) userMembers.set(m, []); userMembers.get(m).push(d); } }
    for (const e of enums.values()) for (const v of e.vals) if (!userMembers.has(v)) userMembers.set(v, []);
    const memberOk = (m) => m in MEMBERS || userMembers.has(m);
    const lookupLocal = (sc, name) => { for (let s = sc; s; s = s.up) if (s.v.has(name)) return true; return false; };
    const walk = (n, sc, ctx) => {
      if (!n || typeof n !== "object") return;
      const err = (m) => errs.push(new ScriptError(m, n.line));
      const lookup = (name) => { for (let s = sc; s; s = s.up) if (s.v.has(name)) return s.v.get(name); return globals.has(name) ? (globals.get(name).k === "gvar" ? "var" : "const") : fns.has(name) ? "fn" : API[name] ? "api" : classes.has(name) ? "class" : null; };
      const child = () => ({ v: new Map(), up: sc });
      const failable = (what) => { if (!ctx.fail) err(`${what} can fail, so it needs a failure context: put it in an if or for condition, or under not`); };
      const impure = (what) => { if (ctx.pure) err(`${what} changes the game, so it isn't allowed in <computes> code`); };
      const callee = (f, k) => { // effects and arity of a user function or method being called
        const pos = f.params.length - (f.named ? f.named.size : 0);
        if (pos !== n.args.length) err(`${f.name} takes ${pos} argument${pos === 1 ? "" : "s"}${f.named ? " (plus named ones)" : ""}, not ${n.args.length}`);
        for (const a of n.named || []) if (!f.named || !f.named.has(a.name)) err(`${f.name} has no named parameter ?${a.name}`);
        if (n.named) { const seen = new Set(); for (const a of n.named) { if (seen.has(a.name)) err(`?${a.name} is given twice`); seen.add(a.name); } }
        if (f.fx.has("suspends") && !ctx.sus) err(`${f.name} is <suspends>, so it can only be called from <suspends> code (or with spawn{...})`);
        if (f.fx.has("decides") && k === "call") err(`${f.name} is <decides>: call it with square brackets, ${f.name}[...]`);
        if (!f.fx.has("decides") && k === "fcall") err(`${f.name} isn't <decides>, so call it with ( )`);
        if (ctx.pure && !(f.fx.has("computes") || f.fx.has("converges"))) err(`${f.name} isn't <computes>, so a <computes> function can't call it`);
      };
      switch (n.k) {
        case "block": { const s = child(); for (const x of n.body) walk(x, s, ctx); return; }
        case "var": walk(n.init, sc, ctx); sc.v.set(n.name, "var"); return;
        case "const": walk(n.e, sc, ctx); sc.v.set(n.name, "const"); return;
        case "set": {
          const t = n.target;
          if (t.k === "id") { const kd = lookup(t.name); if (!kd) err(`unknown name '${t.name}'`); else if (kd === "field") err(`'${t.name}' isn't a var field, so it can't be set (declare it with var)`); else if (kd !== "var" && kd !== "vfield") err(`'${t.name}' isn't a var, so it can't be set (declare it with var)`); else if (ctx.pure && kd === "vfield") err("a <computes> method can't set fields"); else if (ctx.pure && kd === "var" && !(() => { for (let s = sc; s; s = s.up) if (s.v.has(t.name)) return true; return false; })()) err(`a <computes> function can't set the global '${t.name}'`); }
          else if (t.k === "member") { walk(t.o, sc, ctx); if (!userMembers.has(t.name)) err(`'${t.name}' isn't a field that can be set`); impure("setting a field"); }
          else if (t.k === "fcall" && t.args.length === 1) { walk(t.f, sc, ctx); walk(t.args[0], sc, ctx); const base = t.f.k === "id" ? lookup(t.f.name) : "x"; if (t.f.k === "id" && base !== "var" && base !== "vfield") err(`'${t.f.name}' isn't a var, so its elements can't be set`); }
          else err("set needs a var, a field or an element (X[Key]) on the left");
          walk(n.e, sc, ctx); return;
        }
        case "id": { const kd = lookup(n.name); if (!kd) err(`unknown name '${n.name}'`); return; }
        case "new": { if (n.cls === "event") { if (n.inits.length) err("event{} takes no fields"); return; } const c = classes.get(n.cls); if (!c) { err(`unknown class '${n.cls}'`); return; } if (c.kind === "creative_device") err(`${n.cls} is a creative_device: the match creates it`); if (c.kind === "interface") err(`${n.cls} is an interface: make an object of a class that implements it`); if (c.abstract) err(`${n.cls} is <abstract>: make an object of a class that fills it in`);
          for (const [fn, fd] of c.fields) if (!fd.builtin && !fd.init && !n.inits.some((i) => i.name === fn)) err(`${n.cls}{} needs ${fn} := … (it has no default)`);
          for (const i of n.inits) { if (!c.fields.has(i.name)) errs.push(new ScriptError(`${n.cls} has no field '${i.name}'`, i.line)); else if (c.fields.get(i.name).builtin && !c.fields.get(i.name).settable) errs.push(new ScriptError(`${i.name} is set by the game`, i.line)); walk(i.e, sc, ctx); } return; }
        case "map": for (const [k, v] of n.kv) { walk(k, sc, ctx); walk(v, sc, ctx); } return;
        case "defer": { if (ctx.inDefer) err("defer inside defer"); walk(n.body, sc, Object.assign({}, ctx, { sus: false, fail: false, loop: false, inDefer: true })); return; }
        case "if": case "for": {
          const s = child(), c2 = Object.assign({}, ctx, { fail: true, sus: false, inCond: true });
          for (const c of n.cl) { walk(c.e, s, c.k === "iter" ? Object.assign({}, ctx, { fail: c.e.k === "range" ? false : ctx.fail }) : c2); if (c.name) s.v.set(c.name, "const"); if (c.key) s.v.set(c.key, "const"); }
          walk(n.k === "if" ? n.then : n.body, s, Object.assign({}, ctx, { loop: n.k === "for" || ctx.loop })); if (n.els) walk(n.els, sc, ctx); return;
        }
        case "loop": walk(n.body, sc, Object.assign({}, ctx, { loop: true })); return;
        case "break": if (!ctx.loop) err("break outside a loop"); return;
        case "return": if (ctx.inDefer) err("return inside defer"); walk(n.e, sc, ctx); return;
        case "conc": if (!ctx.sus) err(`${n.kind} suspends, so it is only allowed in <suspends> code`); if (n.arms.length < 2) err(`${n.kind} needs at least two arms (one per line)`); for (const a of n.arms) walk(a, child(), ctx); return;
        case "branch": if (!ctx.sus) err("branch is only allowed in <suspends> code"); walk(n.body, sc, ctx); return;
        case "spawn": { if (n.e.k !== "call") err("spawn{...} takes a call to a <suspends> function"); walk(n.e, sc, Object.assign({}, ctx, { sus: true, spawnArg: true })); return; }
        case "not": walk(n.e, sc, Object.assign({}, ctx, { fail: true })); failable("not"); return;
        case "query": failable("a query (?)"); walk(n.e, sc, ctx); return;
        case "bin": if (["=", "<>", "<", "<=", ">", ">="].includes(n.op)) failable(`the comparison ${n.op}`); if (n.op === "and" || n.op === "or") { walk(n.a, sc, Object.assign({}, ctx, { fail: true })); walk(n.b, sc, Object.assign({}, ctx, { fail: true })); failable(n.op); return; } walk(n.a, sc, ctx); walk(n.b, sc, ctx); return;
        case "call": case "fcall": {
          if (n.k === "fcall") { failable("indexing or a [ ] call"); }
          if (n.f.k === "id") {
            const name = n.f.name, kd = lookup(name);
            if (!kd) err(`unknown function '${name}'`);
            else if (kd === "api") { const a = API[name]; if (a.sus && ctx.inCond) err(`${name} suspends, and a condition can't wait`); if (a.ev) err(`${name} is an event: use ${name}.Await() or ${name}.Subscribe(Handler)`); else { if (a.n !== n.args.length) err(`${name} takes ${a.n} argument${a.n === 1 ? "" : "s"}, not ${n.args.length}`); if (a.sus && !ctx.sus) err(`${name} suspends, so it can only be called from <suspends> code`); if (a.fail && n.k === "call") err(`${name} can fail: call it with square brackets, ${name}[...]`); if (a.act || a.out) impure(name); } }
            else if (kd === "fn") callee(fns.get(name), n.k);
            else if (kd && kd.lfn) callee(kd.lfn, n.k);
            else if (kd === "method") callee(ctx.cls.methods.get(name), n.k);
            else if (kd === "class" && n.k === "call") err(`${name} is a class: make one with ${name}{}, or cast with ${name}[Value]`);
            else if (kd === "class" && n.args.length !== 1) err(`a cast takes one value: ${name}[Value]`);
          } else if (n.f.k === "member") {
            walk(n.f.o, sc, ctx);
            const m = n.f.name;
            if (!memberOk(m)) err(`unknown member '${m}'`);
            else if (m === "Await" && !ctx.sus) err("Await suspends, so it can only be used in <suspends> code");
            else if (["Heal", "Damage", "GiveWeapon", "AddComponent", "RemoveComponent"].includes(m) && !userMembers.has(m)) impure(m);
            else if (userMembers.has(m) && !(m in MEMBERS)) { const ds = userMembers.get(m); if (ds.length && ds.every((d) => d.fx.has("suspends")) && !ctx.sus) err(`${m} is <suspends>, so it can only be called from <suspends> code`); if (ds.length === 1) callee(ds[0], n.k); }
          } else walk(n.f, sc, ctx);
          for (const a of n.args) walk(a, sc, ctx);
          for (const a of n.named || []) walk(a.e, sc, ctx);
          if (n.named && n.named.length && !(n.f.k === "id" && (["fn", "method"].includes(lookup(n.f.name)) || (lookup(n.f.name) || {}).lfn)) && !(n.f.k === "member" && userMembers.has(n.f.name))) err("named arguments go to your own functions and methods");
          return;
        }
        case "lfn": { // a nested function sees the block it is in; its own effects decide what its body may do
          const f = n.fn; sc.v.set(f.name, { lfn: f });
          for (const x of f.sp) err(`<${x}> doesn't apply to a nested function`);
          const fs = { v: new Map(f.params.map((x) => [x, "const"])), up: sc };
          if (f.named) for (const [, d] of f.named) walk(d.def, sc, Object.assign({}, ctx, { sus: false, fail: false }));
          walk(f.body, fs, { sus: f.fx.has("suspends"), fail: f.fx.has("decides"), loop: false, pure: f.fx.has("computes") || f.fx.has("converges"), cls: ctx.cls });
          return;
        }
        case "member": walk(n.o, sc, ctx);
          if (n.o.k === "id" && enums.has(n.o.name) && !lookupLocal(sc, n.o.name)) { if (!enums.get(n.o.name).vals.includes(n.name)) err(`${n.o.name} has no value ${n.name}`); return; }
          if (!memberOk(n.name)) err(`unknown member '${n.name}'`); return;
        case "case": {
          walk(n.e, sc, ctx);
          let wild = false; const covered = new Set(); let en = null;
          for (const a of n.arms) { if (!a.pat) wild = true; else { walk(a.pat, sc, ctx); if (a.pat.k === "member" && a.pat.o.k === "id" && enums.has(a.pat.o.name)) { en = en === null || en === a.pat.o.name ? a.pat.o.name : "?"; covered.add(a.pat.name); } else en = "?"; } walk(a.body, sc, ctx); }
          const exhaustive = wild || (en && en !== "?" && enums.get(en).vals.every((v) => covered.has(v)));
          if (!exhaustive) failable("a case with no _ arm (and not every enum value listed)");
          return;
        }
        case "str": for (const x of n.parts) if (typeof x !== "string") walk(x, sc, ctx); return;
        default: for (const k of ["a", "b", "e", "init"]) if (n[k]) walk(n[k], sc, ctx); if (n.xs) for (const x of n.xs) walk(x, sc, ctx);
      }
    };
    const walkDefaults = (f, sc0, extra) => { if (f.named) for (const [, d] of f.named) walk(d.def, sc0, Object.assign({ sus: false, fail: false, pure: false }, extra || {})); };
    const fctx = (f, extra) => Object.assign({ sus: f.fx.has("suspends"), fail: f.fx.has("decides"), loop: false, pure: f.fx.has("computes") || f.fx.has("converges") }, extra || {});
    for (const it of items) {
      if (it.k === "fn") { const sc = { v: new Map(it.params.map((x) => [x, "const"])), up: null }; walkDefaults(it, null); walk(it.body, sc, fctx(it)); }
      else if (it.k === "class") {
        const c = classes.get(it.name); if (!c) continue;
        const csc = { v: new Map([["Self", "const"]]), up: null };
        for (const [fn, f] of c.fields) csc.v.set(fn, f.mut ? "vfield" : "field");
        for (const mn of c.methods.keys()) csc.v.set(mn, "method");
        if (c.kind === "entity") for (const nm of ENTITY_NATIVE) if (!csc.v.has(nm)) csc.v.set(nm, "native"); // Spawn(), AddComponent(…) … on Self
        for (const f of it.fields) walk(f.init, null, { sus: false, fail: false, pure: true, cls: c });
        for (const m of it.methods) { const sc = { v: new Map(m.params.map((x) => [x, "const"])), up: csc }; walkDefaults(m, csc, { cls: c }); walk(m.body, sc, fctx(m, { cls: c })); }
      }
      else if (it.k === "live") walk(it.e, null, { sus: false, fail: false });
      else walk(it.init || it.e, null, { sus: false, fail: false });
    }
    if (!errs.length) typecheck(items, classes, enums, errs); // types after names: an unknown name would only repeat as a type error
    return errs.sort((a, b) => a.line - b.line);
  }
  // the built-in devices (devices.svs, bundled here by make.py and the server build) are parsed with every script
  const DEVICES = /*__DEVICES__*/"";
  function compile(src) {
    let items;
    try { items = parse(src); } catch (e) { if (e instanceof ScriptError) return { ok: false, errors: [e] }; throw e; }
    if (DEVICES) { let pre; try { pre = parse(DEVICES); } catch (e) { return { ok: false, errors: [new ScriptError("built-in devices: " + e.message, 0)] }; }
      const mine = new Set(items.map((it) => it.name)), clash = pre.find((it) => mine.has(it.name));
      if (clash) { const it = items.find((x) => x.name === clash.name); return { ok: false, errors: [new ScriptError(`'${clash.name}' is a built-in device's name; pick another`, it.line)] }; }
      for (const it of pre) it.builtin = true;
      items = pre.concat(items); }
    const errors = check(items);
    items.classes = errors.length ? null : resolveClasses(items, []);
    return { ok: !errors.length, errors, items };
  }

  // ---------- runtime ----------
  const FAIL = { fail: true }, BREAK = { brk: true };
  class Ret { constructor(v) { this.v = v; } }
  const isEnt = (v) => v && v.$ent !== undefined;
  function show(v) {
    if (v === true) return "true"; if (v === false) return "false"; if (v === null || v === undefined) return "";
    if (typeof v === "number") return Number.isInteger(v) ? String(v) : v.toFixed(2).replace(/\.?0+$/, "");
    if (typeof v === "bigint") return v.toString();
    if (Array.isArray(v)) return "array{" + v.map(show).join(", ") + "}";
    if (isEnt(v)) return v.host.name(v.$ent);
    if (v.$opt !== undefined) return v.$opt === null ? "false" : "option{" + show(v.$opt) + "}";
    if (v.$vec) return `(${show(v.X)}, ${show(v.Y)}, ${show(v.Z)})`;
    if (v.$fn) return v.$fn.name + "()";
    if (v.$event) return "event{}";
    if (v.$task) return "task";
    if (v.$enumv) return v.name;
    if (v.$enum) return v.$enum.name;
    if (v.$tuple) return "(" + v.$tuple.map(show).join(", ") + ")";
    if (v.$rat) return v.$rat[0] + "/" + v.$rat[1];
    if (v.$obj && v.cls.kind === "struct") return v.cls.name + "{" + [...v.cls.fields.keys()].map((k) => `${k} := ${show(v.f.get(k).v)}`).join(", ") + "}";
    if (v.$obj) return v.cls.name + "{}";
    if (v.$class) return v.$class.name;
    if (v.$map) return "map{" + [...v.$map.values()].map(([k, x]) => show(k) + " => " + show(x)).join(", ") + "}";
    return String(v);
  }
  // maps are values (a set copies), keyed by number, string, logic or soldier; iteration keeps insertion order
  const mkey = (k, line) => { if (typeof k === "bigint") return "number:" + k.toString(); if (typeof k === "number" || typeof k === "string" || typeof k === "boolean") return typeof k + ":" + k; if (isEnt(k)) return "e:" + k.$ent; throw new ScriptError(`${show(k)} can't be a map key`, line); };
  const isMap = (v) => v && v.$map instanceof Map;
  // exact rationals (Verse's int / int): kept reduced with a positive denominator; a whole result is just an int
  // numerator and denominator are BigInts (any size the 64-bit ints can make); a whole result is just an int
  const bgcd = (a, b) => { if (a < 0n) a = -a; if (b < 0n) b = -b; while (b) [a, b] = [b, a % b]; return a || 1n; };
  const isRat = (v) => v && v.$rat !== undefined;
  function mkRat(n, d, line) { n = BigInt(n); d = BigInt(d); if (d === 0n) throw new ScriptError("division by zero", line); if (d < 0n) { n = -n; d = -d; } const g = bgcd(n, d); n /= g; d /= g;
    if (d === 1n) return toInt(n, line); if (n > I64MAX * I64MAX || n < -(I64MAX * I64MAX) || d > I64MAX * I64MAX) throw new ScriptError("a rational grew too large", line); return { $rat: [n, d] }; }
  const ratParts = (v) => (isRat(v) ? v.$rat : [BigInt(v), 1n]);
  const exactNum = (v) => isRat(v) || isIntV(v);
  const bfloor = (n, d) => (n >= 0n ? n / d : -((-n + d - 1n) / d)); // d > 0
  // exact order of two numbers when both are ints or rationals; doubles otherwise
  function cmpNum(a, b, num, line) { if (exactNum(a) && exactNum(b) && (isRat(a) || isRat(b) || isBig(a) || isBig(b))) { const [p1, q1] = ratParts(a), [p2, q2] = ratParts(b), l = p1 * q2, r = p2 * q1; return l < r ? -1 : l > r ? 1 : 0; }
    if (isBig(a) || isBig(b)) { return a < b ? -1 : a > b ? 1 : 0; } const x = num(a, line), y = num(b, line); return x < y ? -1 : x > y ? 1 : 0; }
  // host: { tick(), seed, ents(), name(i), act(kind, ...args), print(s), announce(s), hud(slot, s), err(e) }
  function Runtime(items, host) {
    const R = { tasks: [], hud: [], live: new Map(), stopped: false, steps: 0, error: null, devices: [], zones: new Map() };
    // @editable settings from the host: { "Field": v } or { "device.Field": v }, numbers, strings or logic
    const params = new Map(), used = new Set();
    for (const [k, v] of Object.entries(host.params || {})) if (/^[A-Za-z_][\w]*(\.[A-Za-z_]\w*)?$/.test(k) && ["number", "string", "boolean"].includes(typeof v)) params.set(k, v);
    let rs = (host.seed >>> 0) || 1;
    const rnd = () => { rs ^= rs << 13; rs >>>= 0; rs ^= rs >>> 17; rs ^= rs << 5; rs >>>= 0; return rs / 4294967296; };
    // transactions: every set inside a failure context is logged; game actions inside one wait for the outermost commit
    const tx = [];
    const writeCell = (c, v) => { if (tx.length) tx[tx.length - 1].log.push([c, c.v]); c.v = v; for (const L of c.dependents || []) markLive(L); };
    const act = (...a) => { if (tx.length) tx[tx.length - 1].acts.push(a); else doAct(a); };
    // game actions go to the host; component attach/detach are the runtime's own and commit the same way
    function doAct(a) { if (a[0] === "$add") attach(a[1], a[2], a[3]); else if (a[0] === "$remove") detach(a[1], a[2]); else if (a[0] === "$spawn") spawnE(a[1], a[2]); else if (a[0] === "$propdmg") propDamage(a[1], a[2]);
      else if (a[0] === "$botgoal") { if (host.botGoal) host.botGoal(a[1], a[2], a[3], a[4], a[5], a[6], a[7], a[8]); }
      else if (a[0] === "$bottarget") { syncBoxes(); const e = a[3], w = worldOf(e), b = simBoxes.get(e.$id); if (host.botGoal) host.botGoal(a[1], a[2], w.x, w.z, 2.5, a[4], 0, b && b.idxs.length ? b.idxs[0] : -1); } else if (a[0] === "$despawn") despawnE(a[1]);
      else if (a[0] === "$adopt") { const [, p, c] = a; c.$parent = p; (p.$kids || (p.$kids = [])).push(c); if (p.$spawned) spawnE(c, a[3]); } else if (a[0] === "$signal") signal(a[1], a[2]); else host.act(...a); }
    function signal(o, v) {
      const ws = o.waiters; o.waiters = [];
      for (const t of ws) if (!t.done && t.wait && t.wait.obj === o) { t.wait = null; t.resume = v; t.ready = true; }
      for (const f of o.subs) newTask(callBound(f, [v], f.$fn.line), null);
    }
    function* attempt(gen) { // run a failable piece; on failure undo its writes and drop its actions
      tx.push({ log: [], acts: [] });
      let v;
      const commit = (t) => { if (tx.length) { tx[tx.length - 1].log.push(...t.log); tx[tx.length - 1].acts.push(...t.acts); } else for (const a of t.acts) doAct(a); };
      try { v = yield* gen; } catch (e) { const t = tx.pop(); if (e === FAIL) { for (let i = t.log.length - 1; i >= 0; i--) t.log[i][0].v = t.log[i][1]; return FAIL; } commit(t); throw e; }
      commit(tx.pop());
      return { ok: v };
    }
    // live values: recomputed on read when a var they used has been set since
    let tracking = null;
    function markLive(L) { if (!L.dirty) { L.dirty = true; for (const b of R.hud) if (b && b.L === L) b.dirty = true; for (const D of L.dependents) markLive(D); } }
    function readLive(L) {
      if (L.dirty) { const prev = tracking; tracking = L; L.sources.forEach((c) => c.dependents.delete(L)); L.sources.clear();
        try { L.v = runSync(ev(L.e, genv)); } finally { tracking = prev; } L.dirty = false; }
      return L.v;
    }
    function runSync(g, what) { let r = g.next(); if (!r.done) { try { g.return(); } catch (e) {} throw new ScriptError(`${what || "a live value"} can't suspend`, 0); } return r.value; }
    const genv = { v: new Map(), up: null };
    const fns = new Map(), classes = items.classes || new Map();
    for (const it of items) if (it.k === "fn") fns.set(it.name, it);
    const objScope = (o) => ({ v: o.f, up: genv, obj: o });
    function lookup(env, name, line) {
      for (let s = env; s; s = s.up) {
        if (s.v.has(name)) { const c = s.v.get(name); if (tracking && c.dependents) { c.dependents.add(tracking); tracking.sources.add(c); } if (c.live) return readLive(c); return c.v; }
        if (s.obj && s.obj.cls.methods.has(name)) return { $fn: s.obj.cls.methods.get(name), self: s.obj };
      }
      if (fns.has(name)) return { $fn: fns.get(name) };
      if (classes.has(name)) return { $class: classes.get(name) };
      if (API[name] && API[name].ev) return { $ev: name };
      throw new ScriptError(`unknown name '${name}'`, line);
    }
    const shadowed = (env, name) => { for (let s = env; s; s = s.up) if (s.v.has(name) || (s.obj && s.obj.cls.methods.has(name))) return true; return false; }; // a method or local named like a built-in wins
    const cellOf = (env, name) => { for (let s = env; s; s = s.up) if (s.v.has(name)) return s.v.get(name); return null; };
    // events: tasks waiting with Await, and subscribers
    const waiters = { OnKill: [], OnSpawn: [], OnDamage: [] }, subs = { OnKill: [], OnSpawn: [], OnDamage: [] }; // subs: bound functions { $fn, self }
    function newTask(gen, parent) { const t = { gen, wait: null, done: false, value: undefined, kids: [], cancelled: false, resume: undefined }; if (parent) parent.kids.push(t); R.tasks.push(t); return t; }
    function cancel(t) { if (t.done) return; t.cancelled = true; t.done = true; for (const k of t.kids) cancel(k); try { t.gen.return(); } catch (e) {} }
    let curTask = null;
    function* callFn(f, args, line, self, named, cenv) {
      const pos = f.params.length - (f.named ? f.named.size : 0);
      if (args.length !== pos) throw new ScriptError(`${f.name} takes ${pos} argument${pos === 1 ? "" : "s"}, not ${args.length}`, line);
      const env = { v: new Map(), up: cenv || (self ? objScope(self) : genv) }; for (let i = 0; i < pos; i++) env.v.set(f.params[i], { v: args[i] });
      if (f.named) for (const [nm, d] of f.named) { // ?Name: what the caller gave, else the default (which can read the earlier parameters)
        if (named && named.has(nm)) env.v.set(nm, { v: named.get(nm) }); else env.v.set(nm, { v: yield* ev(d.def, env) }); }
      else if (named && named.size) throw new ScriptError(`${f.name} has no named parameters`, line);
      if (++R.steps > 200000) throw new ScriptError("the script ran too long without waiting (add a Sleep in loops)", line);
      try { return yield* ev(f.body, env); } catch (e) { if (e instanceof Ret) return e.v; throw e; }
    }
    function* evalArgs(n, env) { const args = []; for (const a of n.args) args.push(yield* ev(a, env)); let named = null; if (n.named && n.named.length) { named = new Map(); for (const a of n.named) named.set(a.name, yield* ev(a.e, env)); } return { args, named }; }
    const callBound = (f, args, line, named) => callFn(f.$fn, args, line, f.self, named, f.env); // a function value: method (self), nested function (env) or plain
    function ent(i) { return { $ent: i, host }; }
    R.ent = ent;
    // ---------- objects ----------
    function* construct(c, inits, env, line) {
      const o = { $obj: true, cls: c, f: new Map() };
      o.f.set("Self", { v: o });
      const given = new Map(); for (const i of inits) given.set(i.name, yield* ev(i.e, env));
      for (const [name, fd] of c.fields) {
        if (!given.has(name) && !fd.builtin && !fd.init) throw new ScriptError(`${c.name}{} needs ${name} := …`, line);
        let v = given.has(name) ? given.get(name) : fd.builtin ? (fd.def === undefined ? false : fd.def) : yield* ev(fd.init, genv);
        if (c.kind === "creative_device" && fd.attrs && fd.attrs.has("editable")) { // the server's tuning (in the replay header) beats the default
          const key = params.has(c.name + "." + name) ? c.name + "." + name : params.has(name) ? name : null;
          if (key) { const pv = params.get(key); used.add(key); if (typeof pv !== typeof v) throw new ScriptError(`setting ${key} is a ${typeof pv === "boolean" ? "logic" : typeof pv}, but ${c.name}.${name} is a ${typeof v === "boolean" ? "logic" : typeof v}`, fd.line); v = pv; }
        }
        o.f.set(name, { v, dependents: new Set(), mut: fd.mut });
      }
      return o;
    }
    // ---------- Scene Graph components on soldiers: one per class, with OnBeginSimulation / OnSimulate / OnEndSimulation ----------
    const comps = new Map(); // soldier index → [component objects]
    const compsOf = (i) => { if (!comps.has(i)) comps.set(i, []); return comps.get(i); };
    // a component's owner is a soldier (by index) or an entity object; on an entity it runs only while the entity is spawned
    const live_ = (i) => typeof i === "number" || !!i.$spawned;
    function startLife(o, line) { const m = o.cls.methods;
      if (m.has("OnBeginSimulation")) runSync(callFn(m.get("OnBeginSimulation"), [], line, o), "OnBeginSimulation");
      if (m.has("OnSimulate")) o.$task = newTask(callFn(m.get("OnSimulate"), [], line, o), null); }
    function endLife(o) { if (o.$task) { cancel(o.$task); o.$task = null; } if (o.cls.methods.has("OnEndSimulation")) runSync(callFn(o.cls.methods.get("OnEndSimulation"), [], 0, o), "OnEndSimulation"); }
    function attach(i, o, line) {
      const list = compsOf(i);
      if (list.includes(o)) return;
      if (o.$entity !== undefined) throw new ScriptError(`this ${o.cls.name} is already on ${typeof o.$entity === "number" ? host.name(o.$entity) : show(o.$entity)}`, line);
      const same = list.find((x) => x.cls === o.cls); if (same) detach(i, o.cls);
      o.$entity = i; o.f.get("Entity").v = typeof i === "number" ? ent(i) : i; list.push(o);
      if (live_(i)) startLife(o, line);
    }
    function detach(i, c) {
      const list = compsOf(i), k = list.findIndex((x) => x.cls === c); if (k < 0) return;
      const o = list[k]; list.splice(k, 1);
      if (live_(i)) endLife(o);
      o.$entity = undefined; o.f.get("Entity").v = false;
    }
    // ---------- entities ----------
    let entSeq = 0; const spawned = new Set();
    function spawnE(e, line) {
      if (e.$spawned) return;
      if (e.$parent && !e.$parent.$spawned) throw new ScriptError(`spawn the parent ${show(e.$parent)} first`, line);
      if (spawned.size >= 256) throw new ScriptError("too many entities in the world (256)", line);
      e.$spawned = true; if (!e.$id) e.$id = ++entSeq; spawned.add(e);
      startLife(e, line); for (const c of compsOf(e).slice()) startLife(c, line);
      for (const k of e.$kids || []) spawnE(k, line);
    }
    function despawnE(e) {
      if (!e.$spawned) return;
      for (const k of (e.$kids || []).slice()) despawnE(k);
      for (const c of compsOf(e).slice()) endLife(c); endLife(e);
      e.$spawned = false; spawned.delete(e);
    }
    function worldOf(e) { // world transform: a child's X/Z/Y are offsets in its parent's frame, turned by the parent's Yaw
      const f = (k) => e.f.get(k).v; let x = f("X"), y = f("Y"), z = f("Z"), yaw = f("Yaw");
      if (e.$parent) { const P = worldOf(e.$parent), a = (P.yaw * Math.PI) / 180, c = Math.cos(a), s = Math.sin(a); return { x: P.x + x * c - z * s, y: P.y + y, z: P.z + x * s + z * c, yaw: P.yaw + yaw }; }
      return { x, y, z, yaw };
    }
    // collision: a spawned entity with an enabled collision_component is solid in the sim. Quarter turns swap its sides;
    // any other yaw is covered by a row of small boxes along its long side. A Health above 0 makes it breakable.
    const simBoxes = new Map(); // entity id → { key, idxs, comp, e }
    function solidOf(e) {
      const c = compsOf(e).find((x) => x.cls.isA("collision_component")); if (!c || !c.f.get("Enabled").v) return null;
      const w = worldOf(e), r2 = (v) => Math.round(v * 100) / 100, g = (k) => num(c.f.get(k).v, 0);
      let hx = g("HalfX"), hz = g("HalfZ"); const h = g("Height"), hp = g("Health"), team = g("Team") | 0;
      const turn = ((w.yaw % 360) + 360) % 360, q = Math.round(turn / 90), off = Math.abs(turn - q * 90);
      const boxes = [];
      if (off < 1) { if (q % 2 === 1) [hx, hz] = [hz, hx]; boxes.push({ x: r2(w.x), z: r2(w.z), hx: r2(hx), hz: r2(hz) }); }
      else {
        const along = hx >= hz, L = along ? hx : hz, T = along ? hz : hx, n = Math.min(16, Math.max(1, Math.ceil(L / Math.max(T, 0.25))));
        const a = (w.yaw * Math.PI) / 180, ux = along ? Math.cos(a) : -Math.sin(a), uz = along ? Math.sin(a) : Math.cos(a), seg = L / n;
        const half = r2(Math.max(seg, T) * 0.5 * (Math.abs(ux) + Math.abs(uz)) + 0.01); // each piece's square, turned, then boxed
        for (let k = 0; k < n; k++) { const t = -L + seg * (2 * k + 1); boxes.push({ x: r2(w.x + ux * t), z: r2(w.z + uz * t), hx: half, hz: half }); }
      }
      return { boxes, y0: r2(w.y), y1: r2(w.y + h), hp: r2(hp), team, comp: c, h: r2(h), hx: r2(hx), hz: r2(hz) };
    }
    function syncBoxes() {
      if (!host.boxAdd) return;
      const want = new Map(); for (const e of spawned) { const b = solidOf(e); if (b) want.set(e.$id, Object.assign(b, { e })); }
      const key = (b) => JSON.stringify([b.boxes, b.y0, b.y1, b.hp, b.team]);
      for (const [id, b] of simBoxes) { const w = want.get(id); if (!w || key(w) !== b.key) { for (const i of b.idxs) host.boxRemove(i); simBoxes.delete(id); } }
      for (const [id, w] of want) if (!simBoxes.has(id)) { const idxs = []; for (const q of w.boxes) { const i = host.boxAdd(q.x, q.z, q.hx, q.hz, w.y0, w.y1, w.hp); if (i >= 0) { idxs.push(i); if (w.team >= 0 && host.boxTeam) host.boxTeam(i, w.team); } } simBoxes.set(id, { key: key(w), idxs, comp: w.comp, e: w.e }); }
    }
    // the sim broke a script box (its health ran out): the whole prop goes, its BrokenEvent fires, and by default it is removed
    function propDamage(e, n) { const b = simBoxes.get(e.$id); if (!b || !b.idxs.length || !(n > 0)) return; const i = b.idxs[0]; host.boxDamage(i, n); if (host.boxHp(i) <= 0) R.boxBroken(i); }
    R.boxBroken = (idx) => {
      for (const [id, b] of simBoxes) if (b.idxs.includes(idx)) {
        for (const i of b.idxs) if (i !== idx) host.boxRemove(i);
        simBoxes.delete(id); writeCell(b.comp.f.get("Enabled"), false);
        signal(b.comp.f.get("BrokenEvent").v, b.e);
        if (b.comp.f.get("RemoveOnBreak").v) despawnE(b.e);
        return;
      }
    };
    let lastProps = "[]";
    function emitProps() { // what players see: every spawned entity with a mesh_component, after each tick's script pass
      syncBoxes();
      const out = [];
      for (const e of spawned) { const m0 = compsOf(e).find((c) => c.cls.isA("mesh_component")), m = m0 && m0.f.get("Visible").v ? m0 : null, sb = solidOf(e);
        if (!m && !sb) continue; // solid but unseen still goes out, so online players' movement prediction knows about it
        const w = worldOf(e), r2 = (v) => Math.round(v * 100) / 100;
        out.push(Object.assign({ id: e.$id, mesh: m ? String(m.f.get("Mesh").v) : "", x: r2(w.x), y: r2(w.y), z: r2(w.z), yaw: r2(w.yaw), s: m ? r2(m.f.get("Scale").v) : 1 }, sb ? { boxes: sb.boxes.map((q) => [q.x, q.z, q.hx, q.hz]), bh: sb.h } : {})); }
      const j = JSON.stringify(out); if (j !== lastProps) { lastProps = j; if (host.props) host.props(out); }
    }
    function member(o, name, line) {
      if (o && o.$obj) {
        const c = o.f.get(name); if (c) { if (tracking && c.dependents) { c.dependents.add(tracking); tracking.sources.add(c); } return c.v; }
        if (o.cls.methods.has(name)) return { $fn: o.cls.methods.get(name), self: o };
      }
      else if (isMap(o) && name === "Length") return o.$map.size;
      else if (o && o.$task && name === "Active") return !o.$task.done;
      if (o && o.$obj && o.cls.kind === "entity") { if (name === "Position") { const w = worldOf(o); return { $vec: true, X: w.x, Y: w.y, Z: w.z }; } if (name === "Spawned") return !!o.$spawned; }
      else if (o && o.$enum) { const v = o.$enum.values.get(name); if (v) return v; }
      else if (o && o.$vec) { if (name in o) return o[name]; }
      else if (isEnt(o)) { const v = host.get(o.$ent, name); if (v !== undefined) return v; }
      else if (o && o.$payload) { if (name in o.$payload) return o.$payload[name]; }
      else if (Array.isArray(o) && name === "Length") return o.length;
      throw new ScriptError(`${show(o)} has no member ${name}`, line);
    }
    function num(v, line) { if (v && v.$rat) return Number(v.$rat[0]) / Number(v.$rat[1]); if (typeof v === "bigint") return Number(v); if (typeof v !== "number") throw new ScriptError(`expected a number, got ${show(v)}`, line); return v; }
    function eq(a, b) {
      if (isEnt(a) && isEnt(b)) return a.$ent === b.$ent;
      if (a && b && a.$class && b.$class) return a.$class === b.$class;
      if (isRat(a) || isRat(b) || isBig(a) || isBig(b)) { if (!exactNum(a) || !exactNum(b)) return false; const [p1, q1] = ratParts(a), [p2, q2] = ratParts(b); return p1 === p2 && q1 === q2; }
      if (a && b && a.$tuple && b.$tuple) return a.$tuple.length === b.$tuple.length && a.$tuple.every((x, i) => eq(x, b.$tuple[i]));
      if (a && b && a.$obj && b.$obj && a.cls.kind === "struct" && a.cls === b.cls) { for (const k of a.cls.fields.keys()) if (!eq(a.f.get(k).v, b.f.get(k).v)) return false; return true; } // structs compare by value
      return a === b;
    }
    function* ev(n, env) {
      switch (n.k) {
        case "num": return n.v;
        case "logic": return n.v;
        case "str": { let s = ""; for (const x of n.parts) s += typeof x === "string" ? x : show(yield* ev(x, env)); return s; }
        case "id": return lookup(env, n.name, n.line);
        case "arr": { const out = []; for (const x of n.xs) out.push(yield* ev(x, env)); return out; }
        case "opt": return { $opt: n.e ? yield* ev(n.e, env) : null };
        case "neg": { const v = yield* ev(n.e, env); if (isBig(v)) return toInt(-v, n.line); if (isRat(v)) return mkRat(-v.$rat[0], v.$rat[1], n.line); return -num(v, n.line); }
        case "block": { // defer: blocks that run when this one is left, however it is left (finished, failed, returned, cancelled)
          const sc = { v: new Map(), up: env }; let v;
          try { for (const x of n.body) v = yield* ev(x, sc); }
          finally { if (sc.defers) for (let i = sc.defers.length - 1; i >= 0; i--) runSync(ev(sc.defers[i], sc), "defer"); }
          return v;
        }
        case "defer": { (env.defers || (env.defers = [])).push(n.body); return true; }
        case "new": { if (n.cls === "event") return { $event: true, waiters: [], subs: [] }; const c = classes.get(n.cls); return yield* construct(c, n.inits, env, n.line); }
        case "tuple": { const out = []; for (const x of n.xs) out.push(yield* ev(x, env)); return { $tuple: out }; }
        case "case": {
          const v = yield* ev(n.e, env);
          for (const a of n.arms) if (!a.pat || eq(v, yield* ev(a.pat, env))) return yield* ev(a.body, env);
          throw FAIL;
        }
        case "map": { const m = new Map(); for (const [ke, ve] of n.kv) { const k = yield* ev(ke, env), v = yield* ev(ve, env); m.set(mkey(k, n.line), [k, v]); } return { $map: m }; }
        case "var": { const c = { v: yield* ev(n.init, env), dependents: new Set() }; env.v.set(n.name, c); return c.v; }
        case "const": { const v = yield* ev(n.e, env); env.v.set(n.name, { v }); return v; }
        case "set": {
          const t = n.target, combine = (old, v) => { if (n.op === "=") return v; if (n.op === "+=" && Array.isArray(old)) { if (!Array.isArray(v)) throw new ScriptError("+= on an array takes an array: set A += array{X}", n.line); return old.concat(v); } const o = num(old, n.line); v = num(v, n.line); return n.op === "+=" ? o + v : n.op === "-=" ? o - v : n.op === "*=" ? o * v : o / v; };
          if (t.k === "id") { const c = cellOf(env, t.name); const v = combine(c.v, yield* ev(n.e, env)); writeCell(c, v); return v; }
          if (t.k === "member") {
            const o = yield* ev(t.o, env); if (!o || !o.$obj) throw new ScriptError(`${show(o)} has no fields to set`, n.line);
            const c = o.f.get(t.name); if (!c) throw new ScriptError(`${o.cls.name} has no field ${t.name}`, n.line); if (!c.mut) throw new ScriptError(`${o.cls.name}.${t.name} isn't a var field`, n.line);
            const v = combine(c.v, yield* ev(n.e, env)); writeCell(c, v); return v;
          }
          // X[Key] = value: arrays and maps are values, so the var gets a changed copy; an array index out of range fails
          let c; if (t.f.k === "id") c = cellOf(env, t.f.name); else if (t.f.k === "member") { const o = yield* ev(t.f.o, env); c = o && o.$obj ? o.f.get(t.f.name) : null; if (c && !c.mut) throw new ScriptError(`${o.cls.name}.${t.f.name} isn't a var field`, n.line); }
          if (!c) throw new ScriptError("can't set an element of that", n.line);
          const key = yield* ev(t.args[0], env), cur = c.v;
          if (Array.isArray(cur)) { const i = num(key, n.line); if (!Number.isInteger(i) || i < 0 || i >= cur.length) throw FAIL; const v = combine(cur[i], yield* ev(n.e, env)); const cp = cur.slice(); cp[i] = v; writeCell(c, cp); return v; }
          if (isMap(cur)) { const mk = mkey(key, n.line), old = cur.$map.get(mk); if (n.op !== "=" && !old) throw FAIL; const v = combine(old ? old[1] : 0, yield* ev(n.e, env)); const m = new Map(cur.$map); m.set(mk, [key, v]); writeCell(c, { $map: m }); return v; }
          throw new ScriptError(`${show(cur)} has no elements to set`, n.line);
        }
        case "query": { const v = yield* ev(n.e, env); if (v === false || v === null || v === undefined) throw FAIL; if (v && v.$opt !== undefined) { if (v.$opt === null) throw FAIL; return v.$opt; } return v; }
        case "not": { const r = yield* attempt(ev(n.e, env)); if (r === FAIL) return true; throw FAIL; }
        case "bin": {
          if (n.op === "and") { yield* ev(n.a, env); return yield* ev(n.b, env); }
          if (n.op === "or") { const r = yield* attempt(ev(n.a, env)); if (r !== FAIL) return r.ok; return yield* ev(n.b, env); }
          const a = yield* ev(n.a, env), b = yield* ev(n.b, env);
          if (n.rat && isIntV(a) && isIntV(b)) return mkRat(a, b, n.line);
          if (n.fl && "+-*/".includes(n.op)) { const x = num(a, n.line), y = num(b, n.line); if (n.op === "/" && y === 0) throw new ScriptError("division by zero", n.line); return n.op === "+" ? x + y : n.op === "-" ? x - y : n.op === "*" ? x * y : x / y; }
          if ((isRat(a) || isRat(b)) && exactNum(a) && exactNum(b) && "+-*/".includes(n.op)) { const [p1, q1] = ratParts(a), [p2, q2] = ratParts(b);
            switch (n.op) { case "+": return mkRat(p1 * q2 + p2 * q1, q1 * q2, n.line); case "-": return mkRat(p1 * q2 - p2 * q1, q1 * q2, n.line); case "*": return mkRat(p1 * p2, q1 * q2, n.line); case "/": return mkRat(p1 * q2, q1 * p2, n.line); } }
          if (n.intop && isIntV(a) && isIntV(b)) return intOp(n.op, a, b, n.line);
          if ((isBig(a) || isBig(b)) && isIntV(a) && isIntV(b)) { // an untyped sum that happens to hold big ints
            if ("+-*".includes(n.op)) return intOp(n.op, a, b, n.line); if (n.op === "/") return mkRat(a, b, n.line);
            if (n.op === "%") { const x = BigInt(a), y = BigInt(b); if (y === 0n) throw new ScriptError("division by zero", n.line); return toInt(((x % y) + y) % y, n.line); } }
          switch (n.op) {
            case "+": return Array.isArray(a) && Array.isArray(b) ? a.concat(b) : typeof a === "string" || typeof b === "string" ? show(a) + show(b) : num(a, n.line) + num(b, n.line);
            case "-": return num(a, n.line) - num(b, n.line);
            case "*": return num(a, n.line) * num(b, n.line);
            case "/": { const d = num(b, n.line); if (d === 0) throw new ScriptError("division by zero", n.line); return num(a, n.line) / d; }
            case "%": return ((num(a, n.line) % num(b, n.line)) + num(b, n.line)) % num(b, n.line);
            case "=": if (eq(a, b)) return a; throw FAIL;
            case "<>": if (!eq(a, b)) return a; throw FAIL;
            case "<": if (cmpNum(a, b, num, n.line) < 0) return a; throw FAIL;
            case "<=": if (cmpNum(a, b, num, n.line) <= 0) return a; throw FAIL;
            case ">": if (cmpNum(a, b, num, n.line) > 0) return a; throw FAIL;
            case ">=": if (cmpNum(a, b, num, n.line) >= 0) return a; throw FAIL;
          }
          return;
        }
        case "range": return { $range: [num(yield* ev(n.a, env), n.line), num(yield* ev(n.b, env), n.line)] };
        case "member": return member(yield* ev(n.o, env), n.name, n.line);
        case "if": {
          const sc = { v: new Map(), up: env };
          const r = yield* attempt((function* () { for (const c of n.cl) { const v = yield* ev(c.e, sc); if (c.k === "bind") sc.v.set(c.name, { v }); } return true; })()); // the whole head is one transaction
          if (r !== FAIL) return yield* ev(n.then, sc);
          return n.els ? yield* ev(n.els, env) : false;
        }
        case "for": {
          const out = [];
          const go = function* (i, sc) {
            if (i === n.cl.length) { out.push(yield* ev(n.body, sc)); return; }
            const c = n.cl[i];
            if (c.k === "iter") {
              const it = yield* ev(c.e, sc);
              const list = it && it.$range ? Array.from({ length: Math.max(0, Math.floor(it.$range[1]) - Math.ceil(it.$range[0]) + 1) }, (_, k) => Math.ceil(it.$range[0]) + k) : Array.isArray(it) ? it.map((x, k) => [k, x]) : isMap(it) ? [...it.$map.values()] : null;
              if (!list) throw new ScriptError(`can't iterate over ${show(it)}`, c.line);
              for (let x of list) { let key; if (!it.$range) { key = x[0]; x = x[1]; }
                const s2 = { v: new Map([[c.name, { v: x }]]), up: sc }; if (c.key) s2.v.set(c.key, { v: it.$range ? x : key }); if (++R.steps > 200000) throw new ScriptError("the script ran too long without waiting", c.line); yield* go(i + 1, s2); }
            } else {
              const s2 = { v: new Map(), up: sc };
              const r = yield* attempt(ev(c.e, s2));
              if (r !== FAIL) { if (c.k === "bind") s2.v.set(c.name, { v: r.ok }); yield* go(i + 1, s2); }
            }
          };
          try { yield* go(0, env); } catch (e) { if (e !== BREAK) throw e; }
          return out;
        }
        case "loop": { try { for (;;) { if (++R.steps > 200000) throw new ScriptError("a loop ran too long without waiting (add a Sleep)", n.line); yield* ev(n.body, env); } } catch (e) { if (e === BREAK) return false; throw e; } }
        case "break": throw BREAK;
        case "return": throw new Ret(n.e ? yield* ev(n.e, env) : false);
        case "spawn": { // a detached task; the value is its handle: H.Await(), H.Cancel(), H.Active?
          const call = n.e; let f;
          if (call.f.k === "member") { const o = yield* ev(call.f.o, env); f = o && o.$obj && o.cls.methods.has(call.f.name) ? { $fn: o.cls.methods.get(call.f.name), self: o } : null; }
          else f = yield* ev(call.f, env);
          const { args, named } = yield* evalArgs(call, env); if (!f || !f.$fn) throw new ScriptError("spawn takes a function call", n.line);
          return { $task: newTask(callBound(f, args, n.line, named), null) }; }
        case "lfn": { env.v.set(n.fn.name, { v: { $fn: n.fn, env } }); return true; }
        case "branch": { newTask(ev(n.body, env), curTask); return true; }
        case "conc": {
          const kids = n.arms.map((a) => newTask(ev(a, { v: new Map(), up: env }), curTask));
          const res = yield { join: n.kind, kids };
          return res;
        }
        case "call": case "fcall": {
          if (n.f.k === "member") { // methods: soldier actions, events
            const o = yield* ev(n.f.o, env), m = n.f.name, { args, named } = yield* evalArgs(n, env);
            if (o && o.$task) { // spawn{…} gives a task: Await its result, Cancel it, or ask Active?
              if (m === "Await") return yield { join: "one", kids: [o.$task] };
              if (m === "Cancel") { cancel(o.$task); return true; }
            }
            if (o && o.$event) { // event{}: Signal(V) wakes every Await and runs every subscriber, as a game action (undone by a failed condition)
              if (m === "Await") return yield { awaitObj: o };
              if (m === "Signal") { act("$signal", o, args.length ? args[0] : false); return true; }
              if (m === "Subscribe") { if (!args[0] || !args[0].$fn) throw new ScriptError("Subscribe takes a function", n.line); if (args[0].$fn.params.length !== 1) throw new ScriptError(`${args[0].$fn.name} must take one parameter (the signalled value)`, n.line); o.subs.push(args[0]); return true; }
            }
            if (o && o.$ev) {
              if (m === "Await") { return yield { await: o.$ev }; }
              if (m === "Subscribe") { if (!args[0] || !args[0].$fn) throw new ScriptError("Subscribe takes a function", n.line); if (args[0].$fn.params.length !== 1) throw new ScriptError(`${args[0].$fn.name} must take one parameter (the event)`, n.line); subs[o.$ev].push(args[0]); return true; }
            }
            if (o && o.$obj && o.cls.methods.has(m)) { // a method: Obj.Method(…), or Obj.Method[…] when it is <decides>
              const fn = o.cls.methods.get(m);
              if (fn.fx.has("decides") && n.k === "fcall") { const r = yield* attempt(callFn(fn, args, n.line, o, named)); if (r === FAIL) throw FAIL; return r.ok; }
              return yield* callFn(fn, args, n.line, o, named);
            }
            const isE = o && o.$obj && o.cls.kind === "entity";
            if (isEnt(o) || isE) { // components, on soldiers and on entities
              const key = isE ? o : o.$ent;
              if (m === "AddComponent") { const c = args[0]; if (!c || !c.$obj || c.cls.kind !== "component") throw new ScriptError("AddComponent takes a component object (a class(component) made with Name{})", n.line); act("$add", key, c, n.line); return true; }
              if (m === "RemoveComponent" || m === "GetComponent") { const c = args[0]; if (!c || !c.$class) throw new ScriptError(`${m} takes a component class name`, n.line);
                if (m === "RemoveComponent") { act("$remove", key, c.$class); return true; }
                const found = (comps.get(key) || []).find((x) => x.cls.isA(c.$class.name)); if (!found) throw FAIL; return found; }
            }
            if (isE) {
              if (m === "Spawn") { act("$spawn", o, n.line); return true; }
              if (m === "Remove") { act("$despawn", o); return true; }
              if (m === "MoveTo") { writeCell(o.f.get("X"), num(args[0], n.line)); writeCell(o.f.get("Z"), num(args[1], n.line)); return true; }
              if (m === "SetYaw") { writeCell(o.f.get("Yaw"), num(args[0], n.line)); return true; }
              if (m === "AddEntity") { const c = args[0]; if (!c || !c.$obj || c.cls.kind !== "entity") throw new ScriptError("AddEntity takes an entity", n.line); if (c.$parent || c === o) throw new ScriptError(`${show(c)} already has a parent`, n.line); for (let x = o; x; x = x.$parent) if (x === c) throw new ScriptError("an entity can't hold its own ancestor", n.line); act("$adopt", o, c, n.line); return true; }
              if (m === "GetEntities") return (o.$kids || []).slice();
              if (m === "GetParent") { if (!o.$parent) throw FAIL; return o.$parent; }
              if (m === "DistanceTo") { const w = worldOf(o), t = args[0]; let tx, tz; if (isEnt(t)) { const q = host.get(t.$ent, "Position"); tx = q.X; tz = q.Z; } else if (t && t.$obj && t.cls.kind === "entity") { const q = worldOf(t); tx = q.x; tz = q.z; } else if (t && t.$vec) { tx = t.X; tz = t.Z; } else throw new ScriptError("DistanceTo takes a soldier, an entity or a position", n.line); return Math.hypot(w.x - tx, w.z - tz); }
            }
            if (isEnt(o)) {
              if (m === "Heal") { act("heal", o.$ent, num(args[0], n.line)); return true; }
              if (m === "Damage") { act("damage", o.$ent, num(args[0], n.line)); return true; }
              if (m === "GiveWeapon") { act("weapon", o.$ent, String(args[0])); return true; }
            }
            throw new ScriptError(`${show(o)} has no method ${m}`, n.line);
          }
          if (n.f.k === "id" && ENTITY_NATIVE.has(n.f.name) && !shadowed(env, n.f.name)) { // inside an entity's method, Spawn() means Self.Spawn()
            let self = null; for (let x = env; x; x = x.up) if (x.obj) { self = x.obj; break; }
            if (self && self.cls.kind === "entity") { if (!n.$self) n.$self = { k: n.k, f: { k: "member", o: { k: "id", name: "Self", line: n.line }, name: n.f.name, line: n.line }, args: n.args, named: n.named, line: n.line }; return yield* ev(n.$self, env); }
          }
          if (n.f.k === "id" && API[n.f.name] && !API[n.f.name].ev && !shadowed(env, n.f.name)) { const args = []; for (const a of n.args) args.push(yield* ev(a, env)); return yield* builtin(n.f.name, args, n); }
          const f = yield* ev(n.f, env), { args, named } = yield* evalArgs(n, env);
          if (f && f.$tuple && n.k === "call") { const i = args.length === 1 ? args[0] : -1; if (!Number.isInteger(i) || i < 0 || i >= f.$tuple.length) throw new ScriptError(`this tuple has ${f.$tuple.length} elements: index 0 to ${f.$tuple.length - 1}`, n.line); return f.$tuple[i]; }
          if (f && f.$fn) { const fn = f.$fn; if (fn.fx.has("decides") && n.k === "fcall") { const r = yield* attempt(callBound(f, args, n.line, named)); if (r === FAIL) throw FAIL; return r.ok; } return yield* callBound(f, args, n.line, named); }
          if (n.k === "fcall") { // indexing
            if (isMap(f)) { const e = f.$map.get(mkey(args[0], n.line)); if (!e) throw FAIL; return e[1]; }
            if (f && f.$class) { const o = args[0]; if (o && o.$obj && o.cls.isA(f.$class.name)) return o; throw FAIL; } // Type[Value]: succeeds when the object is one
            if (Array.isArray(f)) { const i = num(args[0], n.line); if (!Number.isInteger(i) || i < 0 || i >= f.length) throw FAIL; return f[i]; }
            if (typeof f === "string") { const i = num(args[0], n.line); if (!Number.isInteger(i) || i < 0 || i >= f.length) throw FAIL; return f[i]; }
            throw new ScriptError(`${show(f)} can't be indexed`, n.line);
          }
          throw new ScriptError(`${show(f)} isn't a function`, n.line);
        }
      }
      throw new ScriptError("can't evaluate " + n.k, n.line);
    }
    function* builtin(name, a, n) {
      const L = n.line;
      switch (name) {
        case "Print": host.print(show(a[0])); return true;
        case "Announce": host.announce(show(a[0])); return true;
        case "Sleep": { const s = num(a[0], L); return yield { sleep: Math.max(1, Math.round(s * 60)) }; }
        case "MatchTime": return host.tick() / 60;
        case "GetRandomInt": { const lo = Math.ceil(num(a[0], L)), hi = Math.floor(num(a[1], L)); return lo + Math.floor(rnd() * (hi - lo + 1)); }
        case "GetRandomFloat": { const lo = num(a[0], L), hi = num(a[1], L); return lo + rnd() * (hi - lo); }
        case "Abs": if (isBig(a[0])) return toInt(a[0] < 0n ? -a[0] : a[0], L); if (isRat(a[0])) return a[0].$rat[0] < 0n ? mkRat(-a[0].$rat[0], a[0].$rat[1], L) : a[0]; return Math.abs(num(a[0], L));
        case "Min": if (exactNum(a[0]) && exactNum(a[1]) && (isBig(a[0]) || isBig(a[1]) || isRat(a[0]) || isRat(a[1]))) return cmpNum(a[0], a[1], num, L) <= 0 ? a[0] : a[1]; return Math.min(num(a[0], L), num(a[1], L));
        case "Max": if (exactNum(a[0]) && exactNum(a[1]) && (isBig(a[0]) || isBig(a[1]) || isRat(a[0]) || isRat(a[1]))) return cmpNum(a[0], a[1], num, L) >= 0 ? a[0] : a[1]; return Math.max(num(a[0], L), num(a[1], L));
        case "Floor": if (isRat(a[0])) return toInt(bfloor(a[0].$rat[0], a[0].$rat[1]), L); if (isBig(a[0])) return a[0]; return Math.floor(num(a[0], L));
        case "Round": if (isRat(a[0])) return toInt(bfloor(2n * a[0].$rat[0] + a[0].$rat[1], 2n * a[0].$rat[1]), L); if (isBig(a[0])) return a[0]; return Math.round(num(a[0], L));
        case "Length": return Array.isArray(a[0]) || typeof a[0] === "string" ? a[0].length : isMap(a[0]) ? a[0].$map.size : num(a[0], L);
        case "ToString": return show(a[0]);
        case "Players": return host.ents().map(ent);
        case "Player": return ent(0);
        case "Allies": return host.ents().filter((i) => host.get(i, "Team") === 0).map(ent);
        case "Enemies": return host.ents().filter((i) => host.get(i, "Team") !== 0).map(ent);
        case "AddScore": act("score", num(a[0], L) ? 1 : 0, num(a[1], L)); return true;
        case "TeamScore": return host.teamScore(num(a[0], L) ? 1 : 0);
        case "EndMatch": act("end"); return true;
        case "ShowHud": { const s = Math.max(0, Math.min(5, num(a[0], L) | 0)); R.hud[s] = { text: show(a[1]) }; host.hud(R.hud); return true; }
        case "BindHud": { const s = Math.max(0, Math.min(5, num(a[0], L) | 0)); const id = n.args[1]; const c = id.k === "id" ? cellOf(genv, id.name) : null;
          if (!c || !c.live) throw new ScriptError("BindHud takes a live value's name", L); R.hud[s] = { L: c, dirty: true }; refreshHud(); return true; }
        // a solid entity's remaining health (its weakest box), and wearing it down; breaking it fires its BrokenEvent here
        case "PropHealth": { const e = a[0]; const b = e && e.$obj ? simBoxes.get(e.$id) : null; if (!b || !b.idxs.length) return 0; let m = Infinity; for (const i of b.idxs) m = Math.min(m, host.boxHp(i)); return Math.round(m * 100) / 100; }
        case "DamageProp": { const e = a[0]; if (!e || !e.$obj || e.cls.kind !== "entity") throw new ScriptError("DamageProp takes an entity", L); act("$propdmg", e, num(a[1], L)); return true; }
        // bot objectives for a team (slots 0 to 3): BotGoal walks and holds near a spot; BotTarget attacks a prop, shooting
        // it when solid and breakable. Weight is the share of a bot's patrol choices that go there
        case "NearestOpen": { const x = num(a[0], L), z = num(a[1], L), r2 = (v) => Math.round(v * 100) / 100; return host.open ? { $vec: true, X: r2(host.open(x, z, 0)), Y: 0, Z: r2(host.open(x, z, 1)) } : { $vec: true, X: x, Y: 0, Z: z }; }
        case "BotGoal": { const t = num(a[0], L) | 0, sl = num(a[1], L) | 0; act("$botgoal", t, sl, num(a[2], L), num(a[3], L), num(a[4], L), num(a[5], L), 1, -1); return true; }
        case "BotTarget": { const t = num(a[0], L) | 0, sl = num(a[1], L) | 0, e = a[2]; if (!e || !e.$obj || e.cls.kind !== "entity") throw new ScriptError("BotTarget takes an entity", L); act("$bottarget", t, sl, e, num(a[3], L)); return true; }
        case "ClearBotGoal": act("$botgoal", num(a[0], L) | 0, num(a[1], L) | 0, 0, 0, 0, 0, 1, -1); return true;
        case "MapIndex": return host.map ? host.map() : -1;
        case "Points": return (host.points ? host.points() : []).map((q) => ({ $vec: true, X: q.x, Y: 0, Z: q.z }));
        case "MarkZone": { const key = show(a[0]); R.zones.set(key, { x: num(a[1], L), z: num(a[2], L), r: num(a[3], L), team: num(a[4], L) | 0, label: show(a[5]).slice(0, 24) }); if (host.zone) host.zone(key, R.zones.get(key)); return true; }
        case "ClearZone": { const key = show(a[0]); if (R.zones.delete(key) && host.zone) host.zone(key, null); return true; }
        // Verse-style integer maths: Mod and Quotient fail on a zero divisor; Int[X] fails unless X is a whole number.
        // No sin/cos/pow on purpose: engines may round those differently, and scripts must replay bit for bit.
        case "Mod": { if (!isIntV(a[0]) || !isIntV(a[1])) throw new ScriptError("Mod takes ints", L); const x = BigInt(a[0]), y = BigInt(a[1]); if (y === 0n) throw FAIL; const m = y < 0n ? -y : y; return toInt(((x % m) + m) % m, L); }
        case "Quotient": { if (!isIntV(a[0]) || !isIntV(a[1])) throw new ScriptError("Quotient takes ints", L); const x = BigInt(a[0]), y = BigInt(a[1]); if (y === 0n) throw FAIL; return toInt(y > 0n ? bfloor(x, y) : bfloor(-x, -y), L); }
        case "Int": { if (isIntV(a[0])) return a[0]; const v = num(a[0], L); if (!Number.isInteger(v)) throw FAIL; const b = BigInt(v); if (b < I64MIN || b > I64MAX) throw FAIL; return toInt(b, L); }
        case "Float": return num(a[0], L); // a rational (or int) as a float
        case "Ceil": if (isRat(a[0])) return toInt(-bfloor(-a[0].$rat[0], a[0].$rat[1]), L); if (isBig(a[0])) return a[0]; return Math.ceil(num(a[0], L));
        case "Sqrt": { const v = num(a[0], L); if (v < 0) throw new ScriptError("Sqrt of a negative number", L); return Math.sqrt(v); }
        case "Clamp": { const v = num(a[0], L), lo = num(a[1], L), hi = num(a[2], L); return Math.min(hi, Math.max(lo, v)); }
        case "IntPow": { const e = num(a[1], L); if (!Number.isInteger(e) || e < 0 || e > 64) throw new ScriptError("IntPow takes a whole exponent from 0 to 64", L);
          if (isIntV(a[0])) { let r = 1n; const b0 = BigInt(a[0]); for (let k = 0; k < e; k++) { r *= b0; if (r > I64MAX || r < I64MIN) throw new ScriptError("int overflow (outside -2^63 .. 2^63 - 1)", L); } return toInt(r, L); }
          let r = 1; const b0 = num(a[0], L); for (let k = 0; k < e; k++) r *= b0; return r; }
        case "Find": { const arr = a[0]; if (!Array.isArray(arr)) throw new ScriptError("Find takes an array", L); const i = arr.findIndex((x) => eq(x, a[1])); if (i < 0) throw FAIL; return i; }
      }
      throw new ScriptError(`unknown function ${name}`, L);
    }
    function refreshHud() { let any = false; for (const b of R.hud) if (b && b.L && b.dirty) { b.text = show(readLive(b.L)); b.dirty = false; any = true; } if (any) host.hud(R.hud); }
    // ---------- scheduler ----------
    function step(t, val) {
      if (t.done) return;
      curTask = t;
      let r;
      try { r = t.gen.next(val); }
      catch (e) { t.done = true; curTask = null; if (e === FAIL) return fatal(new ScriptError("a failable expression failed outside a failure context", 0)); if (e === BREAK) return fatal(new ScriptError("break outside a loop", 0)); return fatal(e); }
      curTask = null;
      if (r.done) { t.done = true; t.value = r.value; return; }
      const w = r.value;
      if (w.sleep) t.wait = { until: host.tick() + w.sleep };
      else if (w.await) { t.wait = { ev: w.await }; waiters[w.await].push(t); }
      else if (w.awaitObj) { t.wait = { obj: w.awaitObj }; w.awaitObj.waiters.push(t); }
      else if (w.join) t.wait = { join: w.join, kids: w.kids };
    }
    function fatal(e) { if (R.stopped) return; R.stopped = true; R.error = e; for (const t of R.tasks) cancel(t); host.err(e); }
    R.fire = (name, payload) => {
      if (R.stopped) return;
      const ws = waiters[name]; waiters[name] = [];
      for (const t of ws) if (!t.done && t.wait && t.wait.ev === name) { t.wait = null; t.resume = { $payload: payload }; t.ready = true; }
      for (const f of subs[name]) newTask(callBound(f, [{ $payload: payload }], f.$fn.line), null);
    };
    R.run = () => { // one pass per tick: wake sleepers, settle joins, run until everything is waiting again
      if (R.stopped) return;
      R.steps = 0;
      const now = host.tick();
      for (let guard = 0; guard < 1000 && !R.stopped; guard++) {
        let progressed = false;
        for (const t of R.tasks.slice()) {
          if (t.done) continue;
          if (!t.wait && !t.started) { t.started = true; step(t); progressed = true; continue; }
          if (t.ready) { t.ready = false; const v = t.resume; t.resume = undefined; step(t, v); progressed = true; continue; }
          const w = t.wait; if (!w) continue;
          if (w.until !== undefined && w.until <= now) { t.wait = null; step(t, false); progressed = true; }
          else if (w.join) {
            const k = w.kids, doneK = k.filter((x) => x.done && !x.cancelled);
            if (w.join === "one" && k[0].done) { t.wait = null; step(t, k[0].cancelled ? false : k[0].value); progressed = true; }
            else if (w.join === "sync" && doneK.length === k.length) { t.wait = null; step(t, k.map((x) => x.value)); progressed = true; }
            else if ((w.join === "race" || w.join === "rush") && doneK.length) { t.wait = null; if (w.join === "race") for (const x of k) if (!x.done) cancel(x); step(t, doneK[0].value); progressed = true; }
          }
        }
        R.tasks = R.tasks.filter((t) => !t.done);
        if (!progressed) break;
      }
      refreshHud(); emitProps();
    };
    // ---------- saved player data: weak_map(agent, V) vars, loaded per soldier slot and saved back as JSON ----------
    const pvars = items.filter((it) => it.k === "gvar" && it.persist).map((it) => it.name);
    R.persists = pvars.length > 0;
    function encode(v) {
      if (v === null || v === undefined || typeof v === "number" || typeof v === "string" || typeof v === "boolean") return v;
      if (typeof v === "bigint") return { i: v.toString() };
      if (isRat(v)) return { q: [v.$rat[0].toString(), v.$rat[1].toString()] };
      if (Array.isArray(v)) return { a: v.map(encode) };
      if (isMap(v)) return { m: [...v.$map.values()].filter(([k]) => !isEnt(k)).map(([k, x]) => [encode(k), encode(x)]) };
      if (v.$opt !== undefined) return { o: v.$opt === null ? null : encode(v.$opt) };
      if (v.$enumv) return { e: v.enum, v: v.name };
      if (v.$tuple) return { t: v.$tuple.map(encode) };
      if (v.$obj) { const f = {}; for (const k of v.cls.fields.keys()) f[k] = encode(v.f.get(k).v); return { c: v.cls.name, f }; }
      return null;
    }
    function decode(j) {
      if (j === null || typeof j !== "object") return j;
      if (j.i !== undefined) { try { return toInt(BigInt(j.i), 0); } catch (e) { return 0; } }
      if (j.q) { try { return mkRat(BigInt(j.q[0]), BigInt(j.q[1]), 0); } catch (e) { return 0; } }
      if (j.a) return j.a.map(decode);
      if (j.m) { const m = new Map(); for (const [k, x] of j.m) { const kk = decode(k); m.set(mkey(kk, 0), [kk, decode(x)]); } return { $map: m }; }
      if ("o" in j) return { $opt: j.o === null ? null : decode(j.o) };
      if (j.e) { const en = genv.v.get(j.e); const ev_ = en && en.v.$enum && en.v.$enum.values.get(j.v); return ev_ || false; }
      if (j.t) return { $tuple: j.t.map(decode) };
      if (j.c) { const c = classes.get(j.c); if (!c) return false; const o = { $obj: true, cls: c, f: new Map() }; o.f.set("Self", { v: o }); // fields saved by an older script fall back to their defaults
        for (const [name, fd] of c.fields) o.f.set(name, { v: name in j.f ? decode(j.f[name]) : fd.builtin || !fd.init ? false : runSync(ev(fd.init, genv), "a field default"), dependents: new Set(), mut: fd.mut }); return o; }
      return false;
    }
    R.loadSlot = (slot, json) => { // between ticks only: what this soldier slot's player has saved (null clears it)
      let data = null; try { data = json ? JSON.parse(json) : null; } catch (e) { data = null; }
      for (const name of pvars) { const c = genv.v.get(name); if (!c || !isMap(c.v)) continue;
        const m = new Map(c.v.$map), k = mkey(ent(slot), 0);
        if (data && name in data) { try { m.set(k, [ent(slot), decode(data[name])]); } catch (e) { m.delete(k); } } else m.delete(k);
        writeCell(c, { $map: m }); }
    };
    R.saveSlot = (slot) => { // JSON of this slot's entries in every weak_map, or "" when there are none
      const out = {}; let any = false;
      for (const name of pvars) { const c = genv.v.get(name); const e = c && isMap(c.v) && c.v.$map.get(mkey(ent(slot), 0)); if (e) { out[name] = encode(e[1]); any = true; } }
      const j = any ? JSON.stringify(out) : ""; return j.length > 4096 ? "" : j;
    };
    R.start = () => {
      try {
        for (const it of items) if (it.k === "enum") { const d = { name: it.name, values: new Map() }; for (const v of it.vals) d.values.set(v, { $enumv: true, name: v, enum: it.name }); genv.v.set(it.name, { v: { $enum: d } }); }
        for (const it of items) {
          if (it.k === "gvar") genv.v.set(it.name, { v: runSync(ev(it.init, genv)), dependents: new Set() });
          else if (it.k === "const") genv.v.set(it.name, { v: runSync(ev(it.e, genv)) });
          else if (it.k === "live") genv.v.set(it.name, { live: true, e: it.e, dirty: true, sources: new Set(), dependents: new Set(), v: undefined });
        }
        if (fns.has("OnBegin")) newTask(callFn(fns.get("OnBegin"), [], 1), null);
        // every creative_device in the script is created when the match starts, in the order written, and its OnBegin runs
        for (const it of items) if (it.k === "class") { const c = classes.get(it.name); if (c.kind !== "creative_device") continue;
          const o = runSync(construct(c, [], genv, it.line), "a device's fields"); R.devices.push(o); if (c.methods.has("OnBegin")) newTask(callFn(c.methods.get("OnBegin"), [], it.line, o), null); }
        for (const k of params.keys()) if (!used.has(k)) throw new ScriptError(`setting ${k} matches no @editable field of a creative_device`, 0);
      } catch (e) { fatal(e); }
    };
    return R;
  }
  // ---------- the game host, shared by the browser and the match server ----------
  // S reads and changes the sim with raw slot indices and team numbers (never remapped for a viewer):
  //   { tick(), count(), get(i, field), teamScore(t), heal(i, n), damage(i, n), score(t, n), end(), weapon(i, w) }
  // o: { seed, weapons: [{ short, name }], name(i), print(s), announce(s), hud(lines), err(e) }
  // Both sides build the host here, so a script reads the same values online, offline and in the Theater.
  const F_ = { X: 0, Y: 1, Z: 2, Health: 3, Alive: 4, Team: 5, Kills: 6, Deaths: 7, Score: 8, Weapon: 9, IsBot: 10, Benched: 11 };
  function simHost(S, o) {
    const W = o.weapons, r2 = (v) => Math.round(v * 100) / 100;
    const WN = (s) => { const k = String(s).toLowerCase(); return W.findIndex((w) => w.short.toLowerCase() === k || w.name.toLowerCase() === k); };
    return {
      seed: o.seed >>> 0, params: o.params || {},
      tick: () => S.tick(),
      ents: () => { const out = [], n = S.count(); for (let i = 0; i < n; i++) if (!S.get(i, F_.Benched)) out.push(i); return out; },
      name: (i) => o.name(i),
      get: (i, m) => { switch (m) {
        case "Name": return o.name(i); case "Team": return S.get(i, F_.Team) | 0; case "Health": return Math.round(S.get(i, F_.Health));
        case "Kills": case "Deaths": case "Score": return S.get(i, F_[m]) | 0; case "Alive": return S.get(i, F_.Alive) > 0; case "IsBot": return S.get(i, F_.IsBot) > 0;
        case "Index": return i; case "Weapon": { const w = W[S.get(i, F_.Weapon) | 0]; return w ? w.short : ""; }
        case "Position": return { $vec: true, X: r2(S.get(i, 0)), Y: r2(S.get(i, 1)), Z: r2(S.get(i, 2)) }; } return undefined; },
      teamScore: (t) => S.teamScore(t) | 0,
      act: (k, a, b) => {
        if (k === "heal") S.heal(a, b); else if (k === "damage") S.damage(a, b); else if (k === "score") S.score(a, b | 0); else if (k === "end") S.end();
        else if (k === "weapon") { const w = WN(b); if (w < 0) throw new ScriptError(`no weapon called "${b}"`, 0); S.weapon(a, w); }
      },
      props: o.props || (() => {}),
      boxAdd: S.boxAdd ? (x, z, hx, hz, y0, y1, hp) => S.boxAdd(x, z, hx, hz, y0, y1, hp || 0) : null, boxRemove: (i) => { if (S.boxRemove) S.boxRemove(i); },
      boxDamage: (i, n) => { if (S.boxDamage) S.boxDamage(i, n); }, boxTeam: (i, t) => { if (S.boxTeam) S.boxTeam(i, t); },
      open: S.open ? (x, z, axis) => S.open(x, z, axis) : null,
      botGoal: (t, sl, x, z, r, w, kind, box) => { if (S.botGoal) S.botGoal(t, sl, x, z, r, w, kind, box); }, boxHp: (i) => (S.boxHp ? S.boxHp(i) : 0),
      map: () => (S.mapId ? S.mapId() : -1),
      points: () => { const out = [], n = S.pointCount ? S.pointCount() : 0; for (let k = 0; k < n; k++) out.push({ x: Math.round(S.point(k, 0) * 100) / 100, z: Math.round(S.point(k, 1) * 100) / 100 }); return out; },
      zone: o.zone || (() => {}),
      print: o.print, announce: o.announce, hud: o.hud, err: o.err,
    };
  }
  // this tick's sim events (raw, 8 numbers each: ev[k*8]) become script events; call between ticks, then R.run()
  function pump(R, ev, from, to, W) {
    for (let k = from; k < to; k++) {
      const b = k * 8, type = ev[b];
      if (type === 3) { const v = ev[b + 1] | 0, a = ev[b + 2] | 0, src = ev[b + 3] | 0; R.fire("OnKill", { Killer: R.ent(a), Victim: R.ent(v), Headshot: (src & 3) === 1, Weapon: (src & 3) < 2 && W[src >> 2] ? W[src >> 2].short : (src & 3) === 2 ? "Explosive" : "Streak" }); }
      else if (type === 4) R.fire("OnSpawn", { Soldier: R.ent(ev[b + 1] | 0) });
      else if (type === 2) R.fire("OnDamage", { Victim: R.ent(ev[b + 1] | 0), Attacker: R.ent(ev[b + 2] | 0), Amount: Math.round(ev[b + 5]) });
      else if (type === 23 && (ev[b + 2] | 0) >= 3 && (ev[b + 6] | 0) === 28 && R.boxBroken) R.boxBroken(ev[b + 1] | 0);
    }
  }
  // a server match's seat log, [[tick, slot, name], …]: the name a script saw in that slot at that tick ("" for a bot)
  function seatName(log, slot, tick) { let n = ""; for (const e of log || []) if (e[1] === slot && e[0] < tick) n = String(e[2]); return n; }
  return { compile, Runtime, show, API, ScriptError, lex, simHost, pump, seatName };
})();
