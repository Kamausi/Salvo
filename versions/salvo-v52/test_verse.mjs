// Salvo Script, Verse-style structure: classes, creative_device entry points with @editable fields and <override>,
// Scene Graph components on soldiers, maps, defer and <computes> checks. Runs on a mock host and on the real sim.
import fs from 'fs';
const S = new Function(fs.readFileSync('salvoscript.js', 'utf8').replace('/*__DEVICES__*/""', JSON.stringify(fs.readFileSync('devices.svs', 'utf8'))) + ';return SalvoScript;')();
let fails = 0; const check = (ok, msg) => { console.log((ok ? 'PASS ' : 'FAIL ') + msg); if (!ok) fails++; };
const run = (src, ticks = 120, ents = [0, 1, 2], fire) => { const out = []; let tick = 0; const c = S.compile(src); if (!c.ok) return { out: c.errors.map((e) => `E${e.line}: ${e.message}`) };
  const host = { tick: () => tick, seed: 7, ents: () => ents, name: (i) => 'S' + i, get: (i, m) => (m === 'Team' ? i % 2 : m === 'Alive' ? true : m === 'Kills' ? i * 2 : m === 'Name' ? 'S' + i : m === 'Health' ? 50 : undefined), act: (...a) => out.push('act ' + a.join(' ')), print: (s) => out.push(s), announce: (s) => out.push('! ' + s), hud: (h) => out.push('hud ' + h.filter(Boolean).map((x) => x.text).join('|')), err: (e) => out.push('ERR ' + e.message), teamScore: () => 0 };
  const R = S.Runtime(c.items, host); R.start(); for (; tick < ticks; tick++) { if (fire) fire(R, tick); R.run(); } return { out, R }; };
const errs = (src) => S.compile(src).errors.map((e) => `${e.line}: ${e.message}`).join(' | ');

// 1. the UEFN shape: using lines, a creative_device with @editable and var fields, OnBegin<override>, '=' definitions
let r = run(`using { /Fortnite.com/Devices }
using { /Verse.org/Simulation }

lock_manager := class(creative_device):
    @editable
    RequiredLevel : int = 3
    var IsLocked : logic = true
    var Opens : int = 0

    OnBegin<override>()<suspends> : void =
        Print("Lock manager ready")
        Scan(2)
        Scan(4)
        Sleep(0.5)
        Scan(5)
        Print("opened {Opens} times, locked: {Locked()}")

    Scan(Level : int) : void =
        if (Level >= RequiredLevel):
            Toggle()
        else:
            Print("Access denied at level {Level}")

    Toggle() : void =
        if (IsLocked?):
            set IsLocked = false
            set Opens += 1
            Print("Unlocked")
        else:
            set IsLocked = true
            Print("Locked again")

    Locked()<computes> : string =
        if (IsLocked?) then "yes" else "no"
`.replace(/if \(IsLocked\?\) then "yes" else "no"/, 'if (IsLocked?):\n            "yes"\n        else:\n            "no"'));
check(r.out.join(',') === 'Lock manager ready,Access denied at level 2,Unlocked,Locked again,opened 1 times, locked: yes', 'a creative_device starts with the match; fields, implicit Self, else, = definitions: ' + r.out.join(','));

// 2. inheritance and override rules, checked before running
check(/mark it Scan<override>/.test(errs(`base := class:\n    Scan() : void =\n        Print("a")\nkid := class(base):\n    Scan() : void =\n        Print("b")\nOnBegin()<suspends> : void =\n    Sleep(0.0)`)), 'overriding without <override> is rejected');
check(/no parent defines it/.test(errs(`d := class(creative_device):\n    Nope<override>() : void =\n        Print("x")\n    OnBegin<override>()<suspends> : void =\n        Sleep(0.0)`)), '<override> with nothing to override is rejected');
check(/unknown parent class 'gadget'/.test(errs(`d := class(gadget):\n    X : int = 1\nOnBegin()<suspends> : void =\n    Sleep(0.0)`)), 'an unknown parent class is rejected');
check(/isn't a var field/.test(errs(`d := class(creative_device):\n    Max : int = 3\n    OnBegin<override>()<suspends> : void =\n        set Max = 4`)), 'setting a non-var field is rejected');
check(/OnBegin must be <suspends>/.test(errs(`d := class(creative_device):\n    OnBegin<override>() : void =\n        Print("x")`)), "a device's OnBegin must be <suspends>");
check(/isn't allowed in <computes>/.test(errs(`Score(P : agent)<computes> : int =\n    P.Heal(5)\n    1\nOnBegin()<suspends> : void =\n    Sleep(0.0)`)), '<computes> functions may not change the game');
check(/a <computes> function can't set the global/.test(errs(`var N : int = 0\nBump()<computes> : int =\n    set N += 1\n    N\nOnBegin()<suspends> : void =\n    Sleep(0.0)`)), '<computes> functions may not set globals');
r = run(`base := class:\n    var Hits : int = 0\n    Hit() : void =\n        set Hits += 1\n    Name() : string =\n        "base"\nkid := class(base):\n    Name<override>() : string =\n        "kid with {Hits} hits"\nOnBegin()<suspends> : void =\n    K := kid{Hits := 2}\n    K.Hit()\n    Print(K.Name())\n    set K.Hits = 10\n    Print(K.Hits)`);
check(r.out.join(',') === 'kid with 3 hits,10', 'inheritance, archetype construction Name{Field := v}, methods and set Obj.Field: ' + r.out.join(','));

// 3. Scene Graph: components on soldiers, with lifecycle hooks; attaching is transactional like any game action
r = run(`bleed := class(component):
    Rate : int = 5
    var Ticks : int = 0
    OnBeginSimulation<override>() : void =
        Print("bleeding starts on {Entity}")
    OnSimulate<override>()<suspends> : void =
        loop:
            Sleep(0.25)
            set Ticks += 1
            Entity.Damage(Rate)
    OnEndSimulation<override>() : void =
        Print("bleeding stopped after {Ticks} ticks")

OnBegin()<suspends> : void =
    if (P := Players()[1]):
        P.AddComponent(bleed{Rate := 7})
        Sleep(1.1)
        if (B := P.GetComponent[bleed]):
            Print("found it at {B.Ticks}")
        P.RemoveComponent(bleed)
        if (not P.GetComponent[bleed]):
            Print("gone")
    if (Q := Players()[2], Q.AddComponent(bleed{}), Q.Kills > 100):
        Print("never")
    if (Q := Players()[2], not Q.GetComponent[bleed]):
        Print("rolled back")`);
check(r.out.join(',') === 'bleeding starts on S1,act damage 1 7,act damage 1 7,act damage 1 7,act damage 1 7,found it at 4,bleeding stopped after 4 ticks,gone,rolled back',
  'a component attaches, simulates (OnSimulate), is found, detaches (OnEndSimulation); a failed condition undoes AddComponent: ' + r.out.join(','));

// 4. maps: literals, failable lookup, set adds, values copy, K -> V iteration in insertion order
r = run(`OnBegin()<suspends> : void =
    var Kills : [string]int = map{"Vale" => 2}
    set Kills["Orin"] = 5
    set Kills["Vale"] += 1
    Copy := Kills
    set Kills["Teo"] = 1
    for (Name -> N : Kills):
        Print("{Name}={N}")
    Print(Length(Copy))
    if (X := Kills["Nobody"]):
        Print("no")
    else:
        Print("missing fails")`);
check(r.out.join(',') === 'Vale=3,Orin=5,Teo=1,2,missing fails', 'maps: set, += , value copies, ordered iteration, failing lookup: ' + r.out.join(','));

// 5. defer: runs when its block is left, including when a race cancels it
r = run(`OnBegin()<suspends> : void =
    W := race:
        Slow()
        Fast()
    Print("winner {W}")
Slow()<suspends> : int =
    defer:
        Print("slow cleaned up")
    Sleep(2.0)
    1
Fast()<suspends> : int =
    defer:
        Print("fast cleaned up")
    Sleep(0.5)
    2`);
check(r.out.join(',') === 'fast cleaned up,slow cleaned up,winner 2', 'defer runs on finishing and on cancellation: ' + r.out.join(','));


// 7. enums, structs (values), case (exhaustive over an enum, or failable), block, tuples
r = run(`phase := enum{Warmup, Fight, Sudden}
score_line := struct:
    Name : string = ""
    Points : int = 0
Describe(P : phase) : string =
    case (P):
        phase.Warmup => "warming up"
        phase.Fight => "fighting"
        phase.Sudden =>
            X := "sudden"
            "{X} death"
Named(N : int)<decides> : string =
    case (N):
        8 => "eight"
OnBegin()<suspends> : void =
    Print(Describe(phase.Fight))
    Print(Describe(phase.Sudden))
    A := score_line{Name := "Vale", Points := 3}
    if (A = score_line{Name := "Vale", Points := 3}):
        Print("equal: {A}")
    T := (1, "two", phase.Warmup)
    Print("{T} {T(1)}")
    N := block:
        Y := 4
        Y * 2
    if (R := Named[N], not Named[3]):
        Print(R)`);
check(r.out.join(',') === 'fighting,sudden death,equal: score_line{Name := Vale, Points := 3},(1, two, Warmup) two,eight', 'enums, struct values, case arms, block, tuples: ' + r.out.join(','));
check(/can fail/.test(errs(`phase := enum{A, B}\nOnBegin()<suspends> : void =\n    case (phase.A):\n        phase.A => Print("a")`)), 'a case that misses an enum value (and has no _) must be in a failure context');
check(/struct fields can't be var/.test(errs(`p := struct:\n    var X : int = 0\nOnBegin()<suspends> : void =\n    Sleep(0.0)`)), 'struct fields are immutable');
check(/has no value Purple/.test(errs(`c := enum{Red, Blue}\nOnBegin()<suspends> : void =\n    Print(c.Purple)`)), 'unknown enum values are caught before running');
// 8. @editable settings: the host's (in the replay header) override defaults, checked by name and type
const tuned = (params) => { const out = []; const c = S.compile(`d := class(creative_device):\n    @editable\n    Rate : float = 1.0\n    @editable\n    Label : string = "x"\n    OnBegin<override>()<suspends> : void =\n        Print("{Label} {Rate}")`);
  const R = S.Runtime(c.items, { params, seed: 1, tick: () => 0, ents: () => [], name: () => '', get: () => undefined, teamScore: () => 0, act: () => {}, print: (s) => out.push(s), announce: () => {}, hud: () => {}, err: (e) => out.push('ERR ' + e.message) }); R.start(); R.run(); return out.join(','); };
check(tuned({ Rate: 2.5, 'd.Label': 'tuned' }) === 'tuned 2.5', '@editable fields take the server settings: ' + tuned({ Rate: 2.5, 'd.Label': 'tuned' }));
check(/is a string, but d.Rate is a number/.test(tuned({ Rate: 'fast' })) && /matches no @editable field/.test(tuned({ Speed: 3 })), 'a setting of the wrong type or for no field stops the script with a clear message');

// 9. interfaces: several per class, default bodies, required <override> and matching effects, casts Type[Value]
r = run(`scorer := interface:
    Points() : int
    Label() : string =
        "worth {Points()}"
pickup := class:
    Value : int = 1
kill_bonus := class(pickup, scorer):
    Points<override>() : int =
        Value * 10
plain := class(scorer):
    Points<override>() : int =
        3
    Label<override>() : string =
        "plain"
OnBegin()<suspends> : void =
    Things := array{kill_bonus{Value := 2}, plain{}, pickup{}}
    for (T : Things):
        if (S := scorer[T]):
            Print(S.Label())
        else:
            Print("not a scorer")
    if (P := pickup[Things[0]]):
        Print("a kill_bonus is a pickup")`);
check(r.out.join(',') === 'worth 20,plain,not a scorer,a kill_bonus is a pickup', 'interfaces with default bodies, a class with a parent and an interface, and failable casts: ' + r.out.join(','));
check(/broken must define Points, which scorer declares/.test(errs(`scorer := interface:\n    Points() : int\nbroken := class(scorer):\n    Value : int = 1\nOnBegin()<suspends> : void =\n    Sleep(0.0)`)), 'a class that skips an interface method is rejected');
check(/must be <suspends>, as waiter declares it/.test(errs(`waiter := interface:\n    Wait()<suspends> : void\nw := class(waiter):\n    Wait<override>() : void =\n        Print("x")\nOnBegin()<suspends> : void =\n    Sleep(0.0)`)), "an implementation must keep the interface's effects");
check(/one parent class/.test(errs(`a := class:\n    X : int = 1\nb := class:\n    Y : int = 1\nc := class(a, b):\n    Z : int = 1\nOnBegin()<suspends> : void =\n    Sleep(0.0)`)), 'only one parent may be a class');
check(/is an interface: make an object/.test(errs(`i := interface:\n    F() : int\nOnBegin()<suspends> : void =\n    X := i{}`)) && /is <abstract>/.test(errs(`i := interface:\n    F() : int\na := class<abstract>(i):\n    G() : int =\n        1\nOnBegin()<suspends> : void =\n    X := a{}`)), 'interfaces and <abstract> classes cannot be constructed');
check(/k must define F/.test(errs(`i := interface:\n    F() : int\na := class<abstract>(i):\n    G() : int =\n        1\nk := class(a):\n    H() : int =\n        2\nOnBegin()<suspends> : void =\n    Sleep(0.0)`)), 'a concrete class must fill in what its <abstract> parent left open');

// 10. static types: declared types are checked before the script runs (int widens to float; nothing narrows)
const Wrap = (b) => 'OnBegin()<suspends> : void =\n' + b.split('\n').map((l) => '    ' + l).join('\n');
const typeErrs = [
  [Wrap('var N : int = 1.5'), /N needs an int, not a float/],
  [Wrap('var N : int = 0\nset N = "x"'), /this set needs an int, not a string/],
  [Wrap('var N : int = 0\nset N += 0.5'), /an int can't take \+= a float/],
  [Wrap('Sleep("soon")'), /Sleep's argument 1 needs a float, not a string/],
  [`Add(A : int, B : int) : int =\n    A + B\n` + Wrap('Print(Add(1, "2"))'), /Add's parameter B needs an int, not a string/],
  [Wrap('var M : [string]int = map{"a" => 1}\nset M[3] = 2'), /the map key needs a string, not an int/],
  [Wrap('X : widget = 3'), /unknown type 'widget'/],
  [`pt := struct:\n    X : int = 0\n` + Wrap('P := pt{X := "far"}'), /pt.X needs an int, not a string/],
  [`Half(N : int) : int =\n    return N / 2\n` + Wrap('Print(Half(4))'), /result needs an int, not a rational/],
  [Wrap('for (P : Players()):\n    P.Heal("lots")'), /Heal needs a float, not a string/],
  [Wrap('T := (1, "a")\nvar S : string = T(0)'), /S needs a string, not an int/],
  [Wrap('K := OnKill.Await()\nvar V : int = K.Victim'), /V needs an int, not an agent/],
];
for (const [src, re] of typeErrs) { const m = errs(src); check(re.test(m), `type error: ${m.replace(/^\d+: /, '')}`); }
check(errs(Wrap('X : float = 2\nvar Hp : float = 0.0\nfor (P : Players(), P.Alive?):\n    set Hp += P.Health')) === '', 'int widens to float in declarations, sets and += ');

// 11. generics: type variables bound per call from the arguments, with subtype constraints
const G = `First(Xs : []t where t : type)<decides> : t =
    Xs[0]
Pair(A : t, B : t where t : type) : []t =
    array{A, B}
`;
r = run(G + `OnBegin()<suspends> : void =
    if (F := First[array{"a", "b"}]):
        var S : string = F
        Print(S)
    Print(Pair(1, 2))
    Print(if (Length(Pair(1, 2)) = 2) then "inline if" else "no")`);
check(r.out.join(',') === 'a,array{1, 2},inline if', 'generic functions run, and inline if-then-else: ' + r.out.join(','));
check(/S needs a string, not an int/.test(errs(G + `OnBegin()<suspends> : void =\n    if (F := First[array{1, 2}]):\n        var S : string = F`)), 'a generic result takes the type of its arguments');
check(/t is int from an earlier argument, so this can't be string/.test(errs(G + `OnBegin()<suspends> : void =\n    P := Pair(1, "x")`)), 'one type variable binds one type per call');
check(/must be a subtype of agent/.test(errs(`Hurt(X : t where t : subtype(agent)) : void =\n    Print("x")\nOnBegin()<suspends> : void =\n    Hurt(3)`)), 'subtype constraints are checked at the call');
check(/unknown type 'u'/.test(errs(`Bad(X : u where t : type) : t =\n    X\nOnBegin()<suspends> : void =\n    Sleep(0.0)`)), 'an undeclared type variable is an unknown type');
// 12. events as objects: Signal wakes Await and runs subscribers; a failed condition undoes a Signal
r = run(`OnBegin()<suspends> : void =
    Done : event(int) = event{}
    branch:
        V := Done.Await()
        Print("awaited {V}")
    Done.Subscribe(Seen)
    Sleep(0.5)
    if (Done.Signal(1), 1 > 2):
        Print("never")
    Done.Signal(7)
    Sleep(0.1)
Seen(V : int) : void =
    Print("subscriber {V}")`);
check(r.out.join(',') === 'awaited 7,subscriber 7', 'event{}: Await, Subscribe, and a rolled-back Signal: ' + r.out.join(','));
check(/Signal needs an int, not a string/.test(errs(`OnBegin()<suspends> : void =\n    E : event(int) = event{}\n    E.Signal("x")`)), 'event(t) types what Signal takes');
check(/a built-in device's name/.test(errs(`capture_zone := class:\n    X : int = 1\nOnBegin()<suspends> : void =\n    Sleep(0.0)`)), "a script can't redefine a built-in device");

// 13. nested functions (closures), named arguments with defaults, task handles
r = run(`Greet(Name : string, ?Punct : string = "!", ?Times : int = 1) : string =
    var S : string = ""
    for (I := 1..Times):
        set S = S + Name + Punct
    S
Slow(N : int)<suspends> : int =
    Sleep(0.5)
    N * 2
OnBegin()<suspends> : void =
    Print(Greet("hi"))
    Print(Greet("hi", ?Times := 2, ?Punct := "?"))
    var Count : int = 0
    Bump(By : int) : void =
        set Count += By
    Bump(2)
    Bump(3)
    Fact(N : int) : int =
        if (N <= 1) then 1 else N * Fact(N - 1)
    Print("count {Count}, 5! = {Fact(5)}")
    T := spawn{Slow(7)}
    V := T.Await()
    U := spawn{Slow(1)}
    U.Cancel()
    Print("task gave {V}; cancelled one active: {if (U.Active?) then "yes" else "no"}")`);
check(r.out.join(',') === 'hi!,hi?hi?,count 5, 5! = 120,task gave 14; cancelled one active: no', 'named arguments, closures over a block, recursion, task Await/Cancel/Active: ' + r.out.join(','));
check(/F has no named parameter \?C/.test(errs(`F(A : int, ?B : int = 0) : int =\n    A + B\nOnBegin()<suspends> : void =\n    Print(F(1, ?C := 2))`)), 'unknown named arguments are rejected');
check(/F's \?B needs an int, not a string/.test(errs(`F(A : int, ?B : int = 0) : int =\n    A + B\nOnBegin()<suspends> : void =\n    Print(F(1, ?B := "x"))`)), 'named arguments are type checked');
check(/W is <suspends>/.test(errs(`OnBegin()<suspends> : void =\n    W()<suspends> : void =\n        Sleep(1.0)\n    G() : void =\n        W()\n    G()`)), 'nested functions keep their effects');
// 14. Scene Graph entities: transforms, children, components, lifecycle, and what players see (props)
{
  const out = [], props = []; let tick = 0;
  const c = S.compile(`crate_stack := class(entity):
    OnBeginSimulation<override>() : void =
        AddComponent(mesh_component{Mesh := "crate"})
        Print("crate up at {X}")
    OnEndSimulation<override>() : void =
        Print("crate gone")
OnBegin()<suspends> : void =
    C := crate_stack{X := 5.0, Z := 1.0}
    Top := entity{X := 1.0, Y := 1.0}
    Top.AddComponent(mesh_component{Mesh := "barrel"})
    C.AddEntity(Top)
    C.Spawn()
    C.SetYaw(90.0)
    Print("top at {Top.Position}, spawned with its parent: {if (Top.Spawned?) then "yes" else "no"}")
    if (P := Top.GetParent[], P = C):
        Print("parent found")
    Sleep(0.1)
    C.Remove()
    Print("after remove: {if (Top.Spawned?) then "yes" else "no"}")`);
  if (!c.ok) console.log(c.errors);
  const R = S.Runtime(c.items, { tick: () => tick, seed: 1, ents: () => [], name: () => '', get: () => undefined, teamScore: () => 0, act: () => {}, print: (s) => out.push(s), announce: () => {}, hud: () => {}, err: (e) => out.push('ERR ' + e.message), props: (l) => props.push(l) });
  R.start(); for (; tick < 30; tick++) R.run();
  check(out.join(',') === 'crate up at 5,top at (5, 1, 2), spawned with its parent: yes,parent found,crate gone,after remove: no', 'entities: lifecycle hooks, a child turned with its parent, GetParent, Remove takes children too: ' + out.join(','));
  check(props.length === 2 && props[0].length === 2 && props[0].find((p) => p.mesh === 'barrel').x === 5 && props[0].find((p) => p.mesh === 'barrel').z === 2 && props[1].length === 0, `props reach the host only when they change: ${JSON.stringify(props)}`);
}
check(/crate_stack must define|has no method Fly/.test(errs(`b := class(entity):\n    X2 : int = 0\nOnBegin()<suspends> : void =\n    E := b{}\n    E.Fly()`)) || /unknown member 'Fly'/.test(errs(`b := class(entity):\n    X2 : int = 0\nOnBegin()<suspends> : void =\n    E := b{}\n    E.Fly()`)), 'entity methods are checked');

// 15. saved player data: weak_map(agent, struct<persistable>) round-trips through JSON, slot by slot
{
  const career = fs.readFileSync('server/scripts/career.svs', 'utf8');
  const play = (blob, kills) => { const out = []; let tick = 0; const c = S.compile(career); if (!c.ok) throw new Error(c.errors[0].message);
    const R = S.Runtime(c.items, { tick: () => tick, seed: 1, ents: () => [0, 1], name: (i) => 'S' + i, get: (i, m) => (m === 'IsBot' ? i !== 0 : m === 'Name' ? 'S' + i : undefined), teamScore: () => 0, act: () => {}, print: () => {}, announce: (x) => out.push(x), hud: () => {}, err: (e) => out.push('ERR ' + e.message) });
    R.start(); R.run(); R.loadSlot(0, blob); R.loadSlot(1, null);
    for (let k = 0; k < 300; k++) { tick++; R.run(); }
    for (let k = 0; k < kills; k++) { R.fire('OnKill', { Killer: R.ent(0), Victim: R.ent(1), Headshot: false, Weapon: '' }); tick++; R.run(); }
    return { out, save: R.saveSlot(0), bot: R.saveSlot(1), persists: R.persists }; };
  const m1 = play(null, 4), m2 = play(m1.save, 2);
  const j2 = JSON.parse(m2.save).Careers;
  check(m1.persists && m1.bot === '' && JSON.parse(m1.save).Careers.f.Kills === 4 && j2.f.Kills === 6 && j2.f.Matches === 2 && j2.f.BestStreak === 4, `a career saved after one match loads into the next: ${m2.save}`);
  check(m2.out.includes('S0: match 2, 4 career kills') && m1.out.includes('S0 set a new best streak: 3'), 'and the script greets the returning player from the saved record: ' + m2.out.slice(1).join(' / '));
  check(/can't be saved/.test(errs(`stats := struct:\n    K : int = 0\nvar Saved : weak_map(agent, stats) = map{}\nOnBegin()<suspends> : void =\n    Sleep(0.0)`)), 'only <persistable> structs can be saved');
  check(/keyed by agent/.test(errs(`var Saved : weak_map(string, int) = map{}\nOnBegin()<suspends> : void =\n    Sleep(0.0)`)), 'a weak_map is keyed by soldier');
  check(/declared at the top level/.test(errs(`OnBegin()<suspends> : void =\n    var S : weak_map(agent, int) = map{}`)), 'saved data lives at the top level');
}

// 16. generic classes, fields without defaults, and access specifiers
const BOX = `box(t : type) := class:\n    Value : t\n    Get() : t =\n        Value\n`;
r = run(BOX + `OnBegin()<suspends> : void =\n    B := box(int){Value := 3}\n    var N : int = B.Value\n    Print(N + B.Get())`);
check(r.out.join(',') === '6', 'a generic class box(t) built as box(int){Value := 3}: ' + r.out.join(','));
check(/box.Value needs an int, not a string/.test(errs(BOX + `OnBegin()<suspends> : void =\n    B := box(int){Value := "x"}`)), "a generic class's fields take its type arguments");
check(/N needs an int, not a string/.test(errs(BOX + `OnBegin()<suspends> : void =\n    B := box(string){Value := "x"}\n    var N : int = B.Value`)), 'and so do reads of them');
check(/needs Value := … \(it has no default\)/.test(errs(BOX + `OnBegin()<suspends> : void =\n    B := box(int){}`)), 'a field with no default must be given');
const ACCT = `acct := class:\n    var Balance<private> : int = 0\n    Deposit(N : int) : void =\n        set Balance += N\n    Secret<protected>() : int =\n        Balance\nsavings := class(acct):\n    Peek() : int =\n        Secret()\n`;
check(errs(ACCT + `OnBegin()<suspends> : void =\n    A := acct{}\n    A.Deposit(5)`) === '', '<private> and <protected> members work inside their class and subclasses');
const accErr = errs(ACCT + `OnBegin()<suspends> : void =\n    A := acct{}\n    Print(A.Balance)\n    set A.Balance = 9\n    Print(A.Secret())`);
check(/Balance is <private> to acct/.test(accErr) && /Secret is <protected>/.test(accErr), 'and are refused outside: ' + accErr);

// 17. integer maths the Verse way: Mod and Quotient fail on zero, Int[] fails on fractions; arrays grow with +=
r = run(`OnBegin()<suspends> : void =
    if (A := Mod[-7, 3], B := Quotient[-7, 3], C := Int[4.0]):
        Print("{A} {B} {C}")
    if (not Mod[1, 0], not Int[2.5]):
        Print("zero divisor and fractions fail")
    var L : []int = array{1}
    set L += array{2, 3}
    Print("{L} {Sqrt(16.0)} {Clamp(12, 0, 10)} {IntPow(2, 10)} {Ceil(1.2)}")`);
check(r.out.join(',') === '2 -3 4,zero divisor and fractions fail,array{1, 2, 3} 4 10 1024 2', 'Mod, Quotient, Int[], Sqrt, Clamp, IntPow, Ceil and array += : ' + r.out.join(','));

// 18. Verse numbers: int / int is an exact rational; Floor/Round/Ceil turn it back into an int; int arithmetic can't overflow
r = run(`OnBegin()<suspends> : void =
    Q := 7 / 2
    Third := 1 / 3
    Print("{Q} {Floor(Q)} {Ceil(Q)} {Round(Q)} {Third + Third + Third} {Q * 2} {Floor(-7 / 2)}")
    if (Third * 3 = 1):
        Print("exact")
    var F : float = Float(Q)
    Print("{F} {Q * 1.5}")`);
check(r.out.join(',') === '7/2 3 4 4 1 7 -4,exact,3.5 5.25', 'rationals: exact, reduced, turned into ints by Floor/Ceil/Round, into floats by Float(): ' + r.out.join(','));
check(/needs an int, not a rational/.test(errs(`OnBegin()<suspends> : void =\n    var N : int = 7 / 2`)) && /needs a float, not a rational/.test(errs(`OnBegin()<suspends> : void =\n    var F : float = 7 / 2`)), 'a rational is not an int until rounded, nor a float until Float()');
r = run(`OnBegin()<suspends> : void =\n    var N : int = 1\n    loop:\n        set N = N * 1000`);
check(r.out.some((x) => /int overflow \(outside -2\^63/.test(x)), 'ints overflow only past 64 bits: ' + r.out.join(','));
// 19. the full 64-bit range, exactly: past 2^53 a double would round, these don't
r = run(`OnBegin()<suspends> : void =
    Big := 9223372036854775807
    Print(Big)
    Print(Big - 1)
    Huge := 4611686018427387903 * 2 + 1
    Print(Huge)
    Odd := 9007199254740993
    Print("{Odd} {Odd + 2} {Odd * 3}")
    if (Odd > 9007199254740992, Odd <> 9007199254740992):
        Print("exact comparisons")
    if (M := Mod[Big, 10], Q := Quotient[Big, 1000000000000]):
        Print("{M} {Q}")
    Print("{IntPow(2, 62)} {Big / 2} {Floor(Big / 2)}")
    var Saved : int = -9223372036854775807 - 1
    Print(Saved)
    if (X := Int[1000000000000000000.0]):
        Print(X)`);
check(r.out.join('|') === '9223372036854775807|9223372036854775806|9223372036854775807|9007199254740993 9007199254740995 27021597764222979|exact comparisons|7 9223372|4611686018427387904 9223372036854775807/2 4611686018427387903|-9223372036854775808|1000000000000000000',
  '64-bit ints are exact at both ends, in literals, sums, products, Mod/Quotient, IntPow, rationals and Int[]: ' + r.out.join(' | '));
check(/bigger than an int can hold/.test(errs(`OnBegin()<suspends> : void =\n    Print(9223372036854775808)`)), 'a literal past 2^63 - 1 is refused');
r = run(`OnBegin()<suspends> : void =\n    Print(9223372036854775807 + 1)`);
check(r.out.some((x) => /int overflow/.test(x)), 'and 2^63 - 1 + 1 overflows');

{ // saved data keeps 64-bit ints and rationals exactly
  const c = S.compile(`var Bank : weak_map(agent, int) = map{}\nOnBegin()<suspends> : void =\n    Sleep(0.0)`); const mk = () => S.Runtime(c.items, { tick: () => 0, seed: 1, ents: () => [0], name: () => 'S0', get: () => undefined, teamScore: () => 0, act: () => {}, print: () => {}, announce: () => {}, hud: () => {}, err: () => {} });
  const R1 = mk(); R1.start(); R1.loadSlot(0, JSON.stringify({ Bank: { i: '9223372036854775807' } })); const j = R1.saveSlot(0);
  check(j === '{"Bank":{"i":"9223372036854775807"}}', 'a saved 64-bit int round-trips exactly: ' + j);
}
// 6. bound methods as event handlers, on a real match
const bytes = fs.readFileSync('sim.wasm'), W = ['K-7', 'V-9', 'B-12', 'L-40', 'P-2', 'H-50', 'R-7', 'T-3', 'K-9', 'R-4', 'X-1'].map((s) => ({ short: s, name: s }));
async function match(src, seed) {
  const { instance } = await WebAssembly.instantiate(bytes, {}); const X = instance.exports;
  X.sim_set_map(3); X.sim_set_mode(0); X.sim_init(seed, 3, 4, 1, 60); X.sim_set_time_limit(0);
  const F = () => new Float32Array(X.memory.buffer), log = [];
  const SIM = { boxAdd: (x, z, hx, hz, y0, y1, hp) => X.sim_sc_box_add(x, z, hx, hz, y0, y1, hp || 0), boxRemove: (i) => X.sim_sc_box_remove(i), boxDamage: (i, n) => X.sim_sc_box_damage(i, n), boxTeam: (i, t) => X.sim_sc_box_team(i, t), botGoal: (t, sl, x, z, r, w, k, b) => X.sim_sc_bot_goal(t, sl, x, z, r, w, k, b), open: (x, z, a) => X.sim_sc_open(x, z, a), boxHp: (i) => X.sim_box_hp(i), pointCount: () => X.sim_sc_point_count(), mapId: () => X.sim_map_id(), point: (k, a) => X.sim_sc_point(k, a), tick: () => X.sim_tick_count(), count: () => X.sim_ent_count(), get: (i, f) => X.sim_sc_get(i, f), teamScore: (t) => X.sim_sc_team_score(t), heal: (i, n) => X.sim_sc_heal(i, n), damage: (i, n) => X.sim_sc_damage(i, n), score: (t, n) => X.sim_sc_score(t, n), end: () => X.sim_sc_end(), weapon: (i, w) => X.sim_sc_weapon(i, w) };
  const c = S.compile(src); if (!c.ok) throw new Error(c.errors[0].line + ': ' + c.errors[0].message);
  const R = S.Runtime(c.items, S.simHost(SIM, { seed, weapons: W, name: (i) => 'S' + i, print: (s) => log.push(s), announce: (s) => log.push('! ' + s), hud: () => {}, zone: (k, z) => log.push('zone ' + k + ' ' + (z ? z.team : 'off')), props: (l) => log.push('props ' + l.length), err: (e) => log.push('ERR ' + e.message) }));
  R.start(); R.run();
  for (let t = 0; t < 60 * 60; t++) { X.sim_input(0, 0, 0, 0, 0, 0, 0, 1, 0, 0); X.sim_input2(0, 0, 0, 0, 0); const e0 = X.sim_event_count(); X.sim_tick(); S.pump(R, F().subarray(X.sim_events() >> 2), e0, X.sim_event_count(), W); R.run(); X.sim_clear_events(); }
  const W0 = X.sim_sc_get(0, 9) | 0;
  return { w0: W0, sum: X.sim_checksum() >>> 0, log, score: [X.sim_sc_team_score(0), X.sim_sc_team_score(1)] };
}
const jug = fs.readFileSync('server/scripts/juggernaut.svs', 'utf8');
const a = await match(jug, 21), b = await match(jug, 21);
check(a.log.some((x) => /^! .+ is the Juggernaut$/.test(x)) && !a.log.some((x) => x.startsWith('ERR')), `the Juggernaut modifier (device + component) runs on the sim: ${a.log.filter((x) => x.startsWith('!')).slice(0, 3).join(' / ')}`);
check(a.sum === b.sum, `and a match with it is deterministic (${a.sum})`);

const hill = fs.readFileSync('server/scripts/hill.svs', 'utf8');
const h1 = await match(hill.replace('MoveEvery : float = 60.0', 'MoveEvery : float = 20.0'), 9), h2 = await match(hill.replace('MoveEvery : float = 60.0', 'MoveEvery : float = 20.0'), 9);
const zoneLog = h1.log.filter((x) => x.startsWith('zone')), held = h1.log.filter((x) => /holds the hill/.test(x));
check(zoneLog.length >= 3 && held.length >= 1 && !h1.log.some((x) => x.startsWith('ERR')), `King of the Hill: a capture_zone device is marked, moves and is taken (${zoneLog.length} zone updates, ${held.length} captures, score ${h1.score.join('-')})`);
check(h1.sum === h2.sum && JSON.stringify(h1.log) === JSON.stringify(h2.log), 'and the device-driven match is deterministic');

const drop = `OnBegin()<suspends> : void =
    Sleep(0.5)
    if (Me := Players()[0]):
        Pos := Me.Position
        Gun := item_pickup{Kind := "weapon", Weapon := "L-40", X := Pos.X, Z := Pos.Z, Radius := 3.0, RespawnTime := 5.0}
        Gun.PickedUpEvent.Subscribe(Took)
        Gun.Spawn()
        Mark := beacon{WithCrate := true, X := Pos.X + 4.0, Z := Pos.Z}
        Mark.Spawn()
Took(P : agent) : void =
    Print("{P} took the pickup")`;
const d1 = await match(drop, 4), d2 = await match(drop, 4);
check(d1.log.some((x) => /^S\d+ took the pickup$/.test(x)) && d1.log.some((x) => x === 'props 3') && !d1.log.some((x) => x.startsWith('ERR')), `a pickup prefab on the sim: collected, hidden, with a beacon and its child crate shown (${d1.log.filter((x) => !x.startsWith('zone')).slice(0, 6).join(' / ')})`);
check(d1.sum === d2.sum && JSON.stringify(d1.log) === JSON.stringify(d2.log), 'and entity-driven matches stay deterministic');

// MapIndex(): which map the match is on, from the sim; -1 with no sim behind the host
{
  const seen = [];
  for (const m of [0, 4, 6]) {
    const { instance } = await WebAssembly.instantiate(bytes, {}); const X = instance.exports;
    X.sim_set_map(m); X.sim_set_mode(0); X.sim_init(5, 3, 4, 1, 60);
    const out = []; const c = S.compile(`OnBegin()<suspends> : void =\n    Print("map {MapIndex()}")`);
    const R = S.Runtime(c.items, S.simHost({ mapId: () => X.sim_map_id(), tick: () => 0, count: () => 0, get: () => 0 }, { seed: 1, weapons: W, name: () => '', print: (x) => out.push(x), announce: () => {}, hud: () => {}, err: (e) => out.push('ERR ' + e.message) }));
    R.start(); R.run(); seen.push(out.join());
  }
  const bare = []; const c0 = S.compile(`OnBegin()<suspends> : void =\n    Print("map {MapIndex()}")`); const R0 = S.Runtime(c0.items, { tick: () => 0, print: (x) => bare.push(x) }); R0.start(); R0.run();
  check(seen.join('|') === 'map 0|map 4|map 6' && bare[0] === 'map -1', `MapIndex() reads the match's map (${seen.join(', ')}; with no sim: ${bare[0]})`);
}

// collision: a barrier prefab is a box in the sim; it blocks sight between two soldiers and leaves when removed
{
  const { instance } = await WebAssembly.instantiate(bytes, {}); const X = instance.exports;
  X.sim_set_map(3); X.sim_set_mode(0); X.sim_init(5, 3, 4, 1, 60); X.sim_set_time_limit(0);
  const SIM = { boxAdd: (x, z, hx, hz, y0, y1, hp) => X.sim_sc_box_add(x, z, hx, hz, y0, y1, hp || 0), boxRemove: (i) => X.sim_sc_box_remove(i), boxDamage: (i, n) => X.sim_sc_box_damage(i, n), boxTeam: (i, t) => X.sim_sc_box_team(i, t), botGoal: (t, sl, x, z, r, w, k, b) => X.sim_sc_bot_goal(t, sl, x, z, r, w, k, b), open: (x, z, a) => X.sim_sc_open(x, z, a), boxHp: (i) => X.sim_box_hp(i), pointCount: () => X.sim_sc_point_count(), mapId: () => X.sim_map_id(), point: (k, a) => X.sim_sc_point(k, a), tick: () => X.sim_tick_count(), count: () => X.sim_ent_count(), get: (i, f) => X.sim_sc_get(i, f), teamScore: (t) => X.sim_sc_team_score(t), heal: () => {}, damage: () => {}, score: () => {}, end: () => {}, weapon: () => {} };
  const px = X.sim_sc_point(0, 0), pz = X.sim_sc_point(0, 1), props = [];
  const c = S.compile(`var Wall : barrier = barrier{}\nOnBegin()<suspends> : void =\n    Sleep(0.1)\n    set Wall = barrier{X := ${px.toFixed(2)}, Z := ${pz.toFixed(2)}, Yaw := 90.0, Length := 3.0}\n    Wall.Spawn()\n    Tall := entity{X := ${px.toFixed(2)}, Z := ${pz.toFixed(2)}}\n    Tall.AddComponent(collision_component{HalfX := 0.3, HalfZ := 1.5, Height := 3.0})\n    Tall.Spawn()\n    Sleep(0.5)\n    Wall.Remove()\n    Tall.Remove()`);
  if (!c.ok) console.log(c.errors);
  const R = S.Runtime(c.items, S.simHost(SIM, { seed: 1, weapons: W, name: () => '', print: () => {}, announce: () => {}, hud: () => {}, err: (e) => console.log('ERR', e.message), props: (l) => props.push(l) }));
  const blockedCells = () => { const g = new Uint8Array(X.memory.buffer, X.sim_grid(), X.sim_grid_size() ** 2); let n = 0; for (const v of g) n += v; return n; };
  const seeAcross = () => { X.sim_dbg_place(1, px - 3, pz, 0); X.sim_dbg_place(2, px + 3, pz, 0); return X.sim_dbg_cansee(1, 2); };
  R.start(); R.run(); const before = seeAcross(), cells0 = blockedCells();
  for (let t = 0; t < 12; t++) { X.sim_tick(); R.run(); X.sim_clear_events(); }
  const during = seeAcross(), cells1 = blockedCells(), shown = props[props.length - 1];
  for (let t = 0; t < 40; t++) { X.sim_tick(); R.run(); X.sim_clear_events(); }
  const after = seeAcross(), cells2 = blockedCells();
  check(before === 1 && during === 0 && after === 1 && cells1 > cells0 && cells2 === cells0, `a solid entity blocks sight while spawned (see: ${before} → ${during} → ${after}) and the nav grid (${cells0} → ${cells1} → ${cells2} blocked cells)`);
  check(shown && shown.filter((q) => q.mesh === 'sandwall').length === 4 && shown.filter((q) => q.boxes).length === 2 && props[props.length - 1].length === 0, `players see 4 sandwall segments and get both solid boxes for prediction (${JSON.stringify(shown.filter((q) => q.boxes))})`);
}

// breakable and turned collision: a barrier at 45 degrees is a row of boxes; with Health it breaks under fire and goes
{
  const { instance } = await WebAssembly.instantiate(bytes, {}); const X = instance.exports;
  X.sim_set_map(3); X.sim_set_mode(0); X.sim_init(5, 3, 4, 1, 60); X.sim_set_time_limit(0);
  const SIM = { boxAdd: (x, z, hx, hz, y0, y1, hp) => X.sim_sc_box_add(x, z, hx, hz, y0, y1, hp || 0), boxRemove: (i) => X.sim_sc_box_remove(i), boxDamage: (i, n) => X.sim_sc_box_damage(i, n), boxTeam: (i, t) => X.sim_sc_box_team(i, t), botGoal: (t, sl, x, z, r, w, k, b) => X.sim_sc_bot_goal(t, sl, x, z, r, w, k, b), open: (x, z, a) => X.sim_sc_open(x, z, a), boxHp: (i) => X.sim_box_hp(i), pointCount: () => X.sim_sc_point_count(), mapId: () => X.sim_map_id(), point: (k, a) => X.sim_sc_point(k, a), tick: () => X.sim_tick_count(), count: () => X.sim_ent_count(), get: (i, f) => X.sim_sc_get(i, f), teamScore: (t) => X.sim_sc_team_score(t), heal: () => {}, damage: () => {}, score: () => {}, end: () => {}, weapon: () => {} };
  const px = X.sim_sc_point(0, 0), pz = X.sim_sc_point(0, 1), props = [], said = [];
  const c = S.compile(`OnBegin()<suspends> : void =\n    Wall := entity{X := ${px.toFixed(2)}, Z := ${pz.toFixed(2)}, Yaw := 45.0}\n    C := collision_component{HalfX := 2.0, HalfZ := 0.3, Height := 3.0, Health := 200.0}\n    C.BrokenEvent.Subscribe(Gone)\n    Wall.AddComponent(C)\n    Wall.AddComponent(mesh_component{Mesh := "crate"})\n    Wall.Spawn()\nGone(E : entity) : void =\n    Print("the wall came down")`);
  if (!c.ok) console.log(c.errors);
  const R = S.Runtime(c.items, S.simHost(SIM, { seed: 1, weapons: W, name: () => '', print: (x) => said.push(x), announce: () => {}, hud: () => {}, err: (e) => said.push('ERR ' + e.message), props: (l) => props.push(l) }));
  const F = () => new Float32Array(X.memory.buffer);
  const step = (from) => { const e0 = from === undefined ? X.sim_event_count() : from; X.sim_tick(); S.pump(R, F().subarray(X.sim_events() >> 2), e0, X.sim_event_count(), W); R.run(); X.sim_clear_events(); };
  // along the turned wall's normal (-45°): two soldiers either side of its middle
  const nx = -Math.SQRT1_2, nz = Math.SQRT1_2, see = () => { X.sim_dbg_place(1, px + nx * 3, pz + nz * 3, 0); X.sim_dbg_place(2, px - nx * 3, pz - nz * 3, 0); return X.sim_dbg_cansee(1, 2); };
  R.start(); R.run(); for (let t = 0; t < 3; t++) step();
  const segs = props[props.length - 1][0].boxes.length, blockedTurned = see();
  { const e0 = X.sim_event_count(); X.sim_dbg_blast(px, pz, 4, 150); step(e0); } const stillUp = props[props.length - 1].length;
  { const e0 = X.sim_event_count(); X.sim_dbg_blast(px, pz, 4, 400); step(e0); } step();
  check(segs >= 4 && blockedTurned === 0, `a wall turned 45° is ${segs} boxes and blocks sight across it`);
  check(stillUp === 1 && props[props.length - 1].length === 0 && said.includes('the wall came down') && see() === 1, `with Health 200 it survives one blast, breaks on the next, fires BrokenEvent and is removed (${said.join(', ')})`);
}

// Fortress: an enemy standing at the west core wears it down; it breaks, scores, comes back; the HUD tracks it
{
  const { instance } = await WebAssembly.instantiate(bytes, {}); const X = instance.exports;
  X.sim_set_map(3); X.sim_set_mode(0); X.sim_init(8, 3, 4, 1, 200); X.sim_set_time_limit(0);
  const SIM = { boxAdd: (x, z, hx, hz, y0, y1, hp) => X.sim_sc_box_add(x, z, hx, hz, y0, y1, hp || 0), boxRemove: (i) => X.sim_sc_box_remove(i), boxDamage: (i, n) => X.sim_sc_box_damage(i, n), boxTeam: (i, t) => X.sim_sc_box_team(i, t), botGoal: (t, sl, x, z, r, w, k, b) => X.sim_sc_bot_goal(t, sl, x, z, r, w, k, b), open: (x, z, a) => X.sim_sc_open(x, z, a), boxHp: (i) => X.sim_box_hp(i), pointCount: () => X.sim_sc_point_count(), mapId: () => X.sim_map_id(), point: (k, a) => X.sim_sc_point(k, a), tick: () => X.sim_tick_count(), count: () => X.sim_ent_count(), get: (i, f) => X.sim_sc_get(i, f), teamScore: (t) => X.sim_sc_team_score(t), heal: (i, n) => X.sim_sc_heal(i, n), damage: (i, n) => X.sim_sc_damage(i, n), score: (t, n) => X.sim_sc_score(t, n), end: () => X.sim_sc_end(), weapon: (i, w) => X.sim_sc_weapon(i, w) };
  const said = [], huds = [], props = [];
  const src = fs.readFileSync('server/scripts/fortress.svs', 'utf8');
  const R = S.Runtime(S.compile(src).items, S.simHost(SIM, { seed: 3, params: { CoreHealth: 300, SabotagePerSecond: 200, RebuildTime: 4 }, weapons: W, name: (i) => 'S' + i, print: () => {}, announce: (x) => said.push(x), hud: (h) => huds.push(h[0] && h[0].text), err: (e) => said.push('ERR ' + e.message), props: (l) => props.push(l) }));
  const F = () => new Float32Array(X.memory.buffer), wx = X.sim_sc_point(0, 0), wz = X.sim_sc_point(0, 1);
  let enemy = -1; for (let i = 0; i < X.sim_ent_count(); i++) if (X.sim_sc_get(i, 5) === 1) { enemy = i; break; }
  R.start(); R.run(); const s0 = X.sim_sc_team_score(1);
  for (let t = 0; t < 60 * 9; t++) { const core = (props.find((l) => l.some((q) => q.mesh === 'crate')) || []).find((q) => q.mesh === 'crate'); if (t < 60 * 3 && core) X.sim_dbg_place(enemy, core.x + 1.6, core.z, 0); const e0 = X.sim_event_count(); X.sim_tick(); S.pump(R, F().subarray(X.sim_events() >> 2), e0, X.sim_event_count(), W); R.run(); X.sim_clear_events(); }
  const solidMax = Math.max(...props.map((l) => l.filter((q) => q.boxes).length));
  check(said.includes('The West core is down: +10 to East') && X.sim_sc_team_score(1) - s0 >= 10 && said.includes('The West core is rebuilt') && !said.some((x) => x.startsWith('ERR')), `Fortress: sabotage wrecks the west core, East scores ${X.sim_sc_team_score(1) - s0}, and it is rebuilt (${said.join(' / ')})`);
  check(huds.some((h) => /^West core \d+ {3}· {3}East core 300$/.test(h || '')) && huds.some((h) => /^West core down/.test(h || '')), `the HUD shows both cores' health and "down" (${[...new Set(huds)].slice(0, 4).join(' | ')})`);
  check(solidMax === 10, `two cores and eight breakable walls are solid (${solidMax})`);
}

// bots and script objectives: in a bots-only Fortress the script points each side's bots at the enemy core
{
  const runF = async (goals, seed) => { const { instance } = await WebAssembly.instantiate(bytes, {}); const X = instance.exports;
    X.sim_set_map(4); X.sim_set_mode(0); X.sim_spectate(0); X.sim_init(seed, 3, 4, 1, 200); X.sim_spectate(0); X.sim_set_time_limit(0); X.sim_set_human(0, 0, 0, 4, 0, 0, 0, 1, 0, 0, 0, -1);
    const SIM = { boxAdd: (x, z, hx, hz, y0, y1, hp) => X.sim_sc_box_add(x, z, hx, hz, y0, y1, hp || 0), boxRemove: (i) => X.sim_sc_box_remove(i), boxDamage: (i, n) => X.sim_sc_box_damage(i, n), boxTeam: (i, t) => X.sim_sc_box_team(i, t), botGoal: (t, sl, x, z, r, w, k, b) => goals && X.sim_sc_bot_goal(t, sl, x, z, r, w, k, b), open: (x, z, a) => X.sim_sc_open(x, z, a), boxHp: (i) => X.sim_box_hp(i), pointCount: () => X.sim_sc_point_count(), mapId: () => X.sim_map_id(), point: (k, a) => X.sim_sc_point(k, a), tick: () => X.sim_tick_count(), count: () => X.sim_ent_count(), get: (i, f) => X.sim_sc_get(i, f), teamScore: (t) => X.sim_sc_team_score(t), heal: (i, n) => X.sim_sc_heal(i, n), damage: (i, n) => X.sim_sc_damage(i, n), score: (t, n) => X.sim_sc_score(t, n), end: () => X.sim_sc_end(), weapon: (i, w) => X.sim_sc_weapon(i, w) };
    const said = [], huds = []; const F = () => new Float32Array(X.memory.buffer);
    const R = S.Runtime(S.compile(fs.readFileSync('server/scripts/fortress.svs', 'utf8')).items, S.simHost(SIM, { seed: 3, params: { CoreHealth: 900 }, weapons: W, name: (i) => 'S' + i, print: () => {}, announce: (x) => said.push(Math.round(X.sim_tick_count() / 60) + 's ' + x), hud: (h) => huds.push(h[0] && h[0].text), err: (e) => said.push('ERR ' + e.message) }));
    R.start(); R.run();
    for (let t = 0; t < 60 * 150; t++) { const e0 = X.sim_event_count(); X.sim_tick(); S.pump(R, F().subarray(X.sim_events() >> 2), e0, X.sim_event_count(), W); R.run(); X.sim_clear_events(); }
    // damage dealt to cores: 900 per wreck, plus what the standing cores have lost
    const last = huds[huds.length - 1] || '', m = [...last.matchAll(/core (\d+|down)/g)].map((x) => (x[1] === 'down' ? 900 : +x[1]));
    const wrecks = said.filter((x) => /core is down/.test(x)).length;
    return { wrecks, dealt: wrecks * 900 + m.reduce((a, h) => a + (900 - h), 0), last, sum: X.sim_checksum() >>> 0 }; };
  let won = 0, woff = 0, son = 0, soff = 0, sums = [];
  for (const seed of [11, 12, 13, 14, 15, 16, 17, 18]) { const a = await runF(true, seed), b = await runF(false, seed); won += a.dealt; woff += b.dealt; son += a.wrecks; soff += b.wrecks; if (seed === 11) sums.push(a.sum); }
  sums.push((await runF(true, 11)).sum);
  check(won > woff * 2, `with BotTarget/BotGoal bots deal ${won} damage to cores in eight 150 s bot matches (${son} wrecks), without them ${woff} (${soff})`);
  check(sums[0] === sums[1], 'and bots chasing script objectives stay deterministic');
}

{ // a prop with Team set ignores that team's blasts and bullets, and takes the other team's
  const { instance } = await WebAssembly.instantiate(bytes, {}); const X = instance.exports;
  X.sim_set_map(3); X.sim_set_mode(0); X.sim_init(5, 3, 4, 1, 60);
  const px = X.sim_sc_point(1, 0) + 3, pz = X.sim_sc_point(1, 1) + 3, i = X.sim_sc_box_add(px, pz, 0.7, 0.7, 0, 1.4, 500); X.sim_sc_box_team(i, 0);
  X.sim_dbg_blast_team(px, pz, 4, 200, 0); const own = X.sim_box_hp(i);
  X.sim_dbg_blast_team(px, pz, 4, 200, 1); const foe = X.sim_box_hp(i);
  check(own === 500 && foe < 500, `a team's own explosions leave its prop alone (${own}); the enemy's wear it down (${Math.round(foe)})`);
}
for (const f of fs.readdirSync('server/scripts')) { const c = S.compile(fs.readFileSync('server/scripts/' + f, 'utf8')); check(c.ok, `modifier ${f} compiles${c.ok ? '' : ': ' + c.errors[0].line + ' ' + c.errors[0].message}`); }
console.log(fails ? `${fails} FAILED` : 'ALL PASS'); process.exit(fails ? 1 : 0);
