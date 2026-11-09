# Control and Demolition

Open **Multiplayer → Standard → Control & Demolition**, or select either in Custom match. Both also join Core quick play. Modes 24 and 25 use the same C++ rules in native servers and browser WASM, all seven existing maps, objective-aware bots, existing SALVO world/minimap markers, held-action bar, results, career records and Theater.

## Rules

| | Control (24) | Demolition (25) |
| --- | --- | --- |
| Objective | Attack both zones, in either order | Attack both bomb sites, in either order |
| Opening clock | 90 seconds | 120 seconds |
| Time extension | 60 seconds per completed zone | 60 seconds after first site destruction |
| Clock pause | Uncontested active capture | While either bomb is armed |
| Respawn | 4 seconds, with a shared 30-death budget per team | 4 seconds, unlimited during combat |
| Actions | Three retained 6-second segments; 18 seconds solo per zone | Hold Use for 3 seconds to plant, 5 seconds to defuse; 35-second fuse |
| Round result | Both zones captured, enemy budget exhausted, or defense holds the timer | Both sites destroyed, or defense holds at least one until timeout |
| Match target | First to 3 by default; custom 2 or 4 | First to 2, fixed |
| Sides | Swap each round | Swap after round 1; a 1–1 tie enters neutral overtime |

Control capture accelerates with teammates, capped at twice solo speed. Both teams in a zone contest it; progress stops and the round clock continues. Defenders alone erase the incomplete segment at two capture-seconds per second; completed segments remain. Capture requires reachable ground within 3.5 metres. Depleting the 30-death budget ends the round, including if surviving teammates remain; this is not a reserve-respawn counter. Simultaneous depletion draws the round.

All Demolition attackers carry planting capability. Defusing clears that site and allows another plant; it does not end the round. Both sites can be armed simultaneously. Held interactions require grounded, stationary actors within 2.4 metres and an unobstructed ground path. Movement, firing, jumping, reloads, invalid posture, death, released Use, switching sites or seat handoff cancels progress. Multiple players cannot combine planting/defusing progress. A fuse expiring before a defuse completes destroys the site. Plant/detonation ownership persists if the planter dies.

At 1–1, Demolition moves to one neutral site, both teams can plant, and the first detonation wins. Either side can defuse the other's charge. Overtime starts at 180 seconds, pauses while armed, and draws the match if it expires without a winner. Every round also has a six-minute absolute simulation-time cap: defenders win a normal round; neutral overtime draws. Control additionally caps matches at nine rounds to bound repeated simultaneous-death draws. These are SALVO safeguards, not claims about another game's implementation.

Both modes use four-second intermissions, connected ground objectives and separated team spawn patches. Vehicles and killstreaks are disabled. The featured playlist is 4v4; custom matches support 2v2/4v4/8v8/16v16. New modes remain outside the existing ranked pool (Domination, Hardpoint, Search & Destroy). Human map, spawn and team-size balance testing remains open.

## State and integration

`objective-rounds.inc` owns fixed-capacity state and all timers. No JavaScript task timers, new client script editor or network prediction VM is added. Bots select both objectives, reprioritize hostile planted charges and stop moving while interacting. A stuck-bot recovery cannot refill a life or restore health. Falls debit Control's budget through ordinary damage.

The existing 32-float mode block carries round/phase/clock/break (0–3), viewer-relative attacker/overtime (4–5), own/enemy budgets (6–7), relative result/reason/target (8–10), local action site/kind/progress (11–13), A and B position/state/progress-or-fuse/relative owner (14–23), living counts (24–25), remaining absolute clock (26), clock pause (27), action duration (28) and fuse duration (29). Existing slots 30–31 remain Cranked time and rule bits. Site states are 0 idle, 1 capturing/armed, 2 contested (Control only), 3 captured/destroyed. Events 50–54 carry round starts/results, capture, plant/defuse and detonation; team fields are remapped per viewer.

No binary snapshot version bump or database migration is needed. **Update client, match server and services together:** supported mode IDs now end at 25. Older clients/services reject these IDs. Current native operation recordings require the matching WASM build; captured-frame replay retains its existing compatibility rules.

Control records completed zones, secured segments and defenders' eliminations inside uncaptured zones. Demolition records plants, defuses and successful detonations. The existing eight-counter contribution schema and signed account report pipeline persist these values; device-only matches remain in the separate local history. Reconnecting does not revive a player, replenish tickets or resume a partially completed interaction.

## Primary references and adaptation

- [Dan Herrera, Black Ops 6 Control guide, 23 October 2024](https://www.callofduty.com/guides/blackops6/modes/call-of-duty-guides-black-ops-6-multiplayer-mode-guide-control): retained segments, two zones, 30 lives, capture-paused clock and first-to-three public matches.
- [Daniel Noel, Mode Recon: Demolition, 5 May 2020](https://blog.activision.com/call-of-duty/2020-05/Mode-Recon-Demolition): universal attacker bombs, respawns, nonterminal defuses, timer extensions and neutral overtime.

Retrieved 6 November 2026; observations and concise quotations are recorded in `research/objective-rounds/evidence.json`. Implementation is original SALVO code. Demolition's exact interaction/fuse/duration settings, bounded rounds, connected placement, bot heuristics and visual geometry are SALVO choices. These COD rules are not evidence for the unrelated Gears modes with similar names.

## Verification

- `tests/test_objective_rounds.cpp`: all seven maps at four team sizes; segment retention/contest, budgets, phase freezes, interrupted actions, concurrent actors, side swaps, neutral overtime, contribution attribution and checksums.
- `test_objective_rounds.mjs` and `tests/test_objective_rounds_parity.cpp`: actual public-input captures/plants/defuses/detonations on all maps, 588,000 bot ticks and 4,900 exact native/WASM checkpoints.
- `server/test_objective_rounds.mjs`: real WebSocket headers/snapshots, opposing views, reconnect, large teams, exact replay and ranked isolation.
- `server/test_versus_services.mjs` and `server/test_career_services.mjs`: directory, public/private/party allocation, sharing, signed result persistence and all 26 career modes.
- `test_objective_rounds_browser.py`: actual menu deployment, action HUD, full objective-driven results, desktop/touch bounds, native Theater playback and seeking in standalone and modular builds.

Current release results, screenshots, source hashes and limitations are in `FRONT-END-VERIFICATION.json`. Browser tests use headless Chromium software WebGL and emulated touch; they do not establish physical-device performance or human competitive balance. Hosted production servers, persistent Extraction inventory, Zombies co-op/Theater, seasonal event scheduling and authored animations remain separate work.
