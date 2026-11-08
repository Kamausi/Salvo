# Holdout supply progression

Holdout (mode 15) has an authoritative, match-local economy on all seven maps. Select **Solo, Duo, Trio or Squad**, and **10 waves, 20 waves or Endless**, in the existing match setup. It uses SALVO's soldiers, maps, supply props and gunships; new enemy models, new maps and door-unlocking systems are separate work.

## Playing

Four fixed fortification sites now add barricades and sentries with construction, repairs, rearming and three grades. See [HOLDOUT-FORTIFICATIONS.md](HOLDOUT-FORTIFICATIONS.md) for costs and controls. They use the same match credits as the depots below.

One to four defending soldiers start with 600 credits each. Earn one credit per ten effective infantry damage dealt (fractional credit carries over), 100 per kill, 50 for a headshot kill and 50 per assist. Shooting down an enemy gunship awards 300 credits once. Living defenders receive 100 + 25 × wave number when a wave is cleared, with the reward's wave multiplier capped at 100. Credits cap at 99,999 and reset next match; they are not account currency or ranked progression.

A 25-second preparation period precedes each wave. Fallen defenders return for the break; surviving defenders receive free health, ammunition, lethal and tactical restocks when the next wave starts. A squad wipe ends the match. Enemy counts and boss/aircraft health scale with the configured defending squad, including bot-filled seats. Rush, marksman and mixed heavy infantry waves recur. Bosses arrive every fifth wave. Every fourth wave also attempts an enemy gunship, subject to the shared two-aircraft pool. Shoot it down or survive until it withdraws after 32 seconds; a wave remains open until its aircraft is gone.

Later waves feed a bounded reinforcement queue through the existing sixteen hostile slots rather than creating unbounded entities. A vacant slot is replenished at most once per 0.8 seconds after an initial one-second delay. The largest squad budget is 96 infantry plus one aircraft; health/difficulty growth is capped. Endless has no victory-wave target; it continues until a wipe.

Five depots stand near the original squad spawn, on open ground connected to it. Their world markers and minimap symbols use the existing SALVO style. Walk within 2.4 metres and hold the bound Use key (F by default), controller X, or touch Use for 0.8 seconds.

| Marker | Purchase | Cost | Result |
| --- | --- | ---: | --- |
| + | Resupply | 150 | Restore health, both magazines, lethal grenades and equipped non-stim tactical charges. Existing unlimited reserve ammunition remains. |
| A | Armor | 350 | Restore 75 armor. It absorbs half of incoming non-headshot damage until depleted; self-damage bypasses it. |
| W | Armory unlock | 1,000 | Unlock the squad's shared random weapon cache for this match. The unlock does not also give a weapon. |
| W | Random primary | 600 | After unlocking, replace the primary with a seeded random weapon different from either equipped weapon. Clears that primary's attachments and grade. |
| U | Weapon upgrade | 900 / 1,600 / 2,400 | Upgrade the held slot through grades 1–3: +20%, +40%, +60% direct weapon damage. Grenades, melee and streak damage receive no upgrade bonus. |
| S | Support | Varies | Fill the first empty slot in the equipped Assault or Support package. Activate it using the existing streak controls. |

Assault offers Radar sweep (650), Airstrike (1,400), then Gunship (2,400). Support offers Counter radar (750), Radar sweep (650), then Squad supplies (400). Ready slots are skipped, so using the first slot makes that offer available again. Full inventories and the Specialist package cannot buy support. Package or slot changes during a hold cancel the quote and require release.

Armor is lost on respawn. Purchased weapons and grades survive deaths and reconnects. The economy belongs to a soldier's match slot; its replacement bot inherits it, as does a later player taking that seat. Bots visit affordable armor/upgrade depots during preparation, can unlock the armory and buy support, and retain streaks until combat resumes. They do not spend credits rolling random weapons. Support follows the existing streak death/reset rules.

Hold Use to buy once, then release before buying again. Leaving range or attacking/reloading interrupts progress. A changed offer (including a teammate unlocking the cache, or switching the weapon being upgraded) requires release and another hold. A nearby depot takes precedence over entering a parked vehicle. Controller X retains its usual reload behavior away from a depot.

## Authority and replay

`sim.cpp` owns prices, range/line-of-ground checks, eligibility, hold time, rewards, armor, upgrades, random rolls and all deductions. No client-supplied purchase price, wallet, item result or timing is accepted. Failed purchases do not consume credits or draw random numbers. Full supplies/armor and maximum grades cannot be repurchased.

The existing Use input carries intent. The native server seats all Holdout humans on team 0 and advertises the actual defender capacity (one to four). Existing reconnect reservations still apply. Configure a server with `--mode 15 --team 1` through `--team 4`; higher team settings cap at four defenders. The existing `--lim` field maps values up to 20 to ten waves, up to 30 to twenty waves, and above 30 to endless. For example: `./match_server --mode 15 --team 3 --lim 50 --map 4`. Browser offline selections do not reconfigure an already-running online host.

The 32-float mode snapshot retains fields 0–5 for wave state, with field 5 carrying the wave target (0/10/20). Additional fields: 6 credits, 7 armor, 8–9 grades, 10 nearby depot (-1 if none), 11 offer status (available/insufficient/full/busy), 12 price, 13 hold progress, 14 shared armory unlock, 15 completed purchases, 16–23 original depot x/z positions, 24 preparation duration, 25 cooldown, 26 release latch, 27 held weapon slot, 28–29 support depot x/z. Fields 30–31 remain the existing cranked timer/rules. Values are relative to the snapshot recipient. Event 26/kind 12 carries actor, result, cost, weapon and grade; result 4 means team unlock, and 5–7 identify purchased support slots. Wave-start event 26/kind 8 field 5 indicates an actual airborne threat. Actor and boss indices are remapped for the viewer.

All economy and pending-purchase state participates in replay checksums. The new compiled simulation changes the replay build ID; older deterministic input replays retain the existing build-compatibility restriction. Recorded presentation playback still uses captured state. The interactive wallet is hidden in Theater, since recorded mode state is not a per-spectated-player wallet.

## Verification

- `tests/test_holdout.cpp`: seven maps × sixteen seeds; reachable, separated placement; prices, hold/release/cancellation, invalid purchase states, cooldown, restock, shared-unlock race, quote changes during weapon switching, grade cap, duplicate-type weapon slots, reconnect/death/replacement, armor and credit limits; bots buy during preparation on every map.
- `tests/test_survival.cpp`: one-to-four scaling, five depots, support prices/eligibility/changed offers, 10/20/endless progression, reinforcement limits, aircraft damage/crash/reward, normalized aircraft health and late-wave bounds.
- `tests/test_holdout_parity.cpp` + `test_holdout.mjs`: 25,200 ticks and 420 matching native/WASM checkpoints covering real purchase input, separate supplies, seat handoff and wave transitions. Also exercises all ten waves, both boss waves, preparation reinforcements, victory and squad-wipe defeat on every map. Optional prior-build comparison covers all other 18 modes.
- `tests/test_survival_parity.cpp` + `test_survival_parity.mjs`: 34,000 native/WASM ticks through recurring airborne waves, solo/trio sessions and support purchase/activation.
- `server/test_holdout.mjs`: actual native servers on maps 0, 1 and 4; one to four defending humans, excess-player rejection, wave targets, advertised capacity, physical movement to a depot, per-player wallet, purchase receipt, reconnect, exact replay in WASM.
- `test_holdout_browser.py`: standalone and modular builds; real keyboard events, gamepad input handling, held touch purchase, rebound-key label, depot meshes, mobile bounds and cleanup; desktop/mobile screenshots.
- `test_survival_rendering_browser.py`: both shipped formats, support purchase/activation, shared equipment assets, fixed light counts and native-size HUD under render scaling. See [SURVIVAL-RENDERING.md](SURVIVAL-RENDERING.md).
- Existing native, browser-JS/script and delayed-network regression suites remain part of release verification.

Balance still needs human matches. The automated results establish behavior and reproducibility, not difficulty or economy balance with real players. Production hosting remains separate.

## Defender rescues

Non-hardcore squads now use the native/WASM downed-state and three-second teammate rescue described in TEAM-SURVIVAL.md. Hostiles never enter that state. Rescue takes priority over nearby purchase depots; solo deaths remain ordinary deaths. Remaining casualties recover at preparation, and the next wave resets the one-down allowance.

## Squad roles

The lobby now offers Vanguard, Medic, Engineer and Support, each using the existing field-upgrade button during combat. Roles can change during preparation. Medic revives take two seconds and restore 60% health; other defenders retain three seconds and 40%. Engineer prices are 25% lower at fortification sites, and Support resupply costs 100 CR. See HOLDOUT-ROLES.md for all effects, limits, network compatibility and tests.
