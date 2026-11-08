# Cover locomotion

The optional **Cover movement** rule (bit 16) includes wall attachment, lateral movement, low-cover aiming, high-cover edge peeking, outside-corner turns, inside-corner transfers and nearby low- and high-cover bot tactics. Select **Multiplayer → Standard → Custom match → Rules → Cover movement**, or run a dedicated server with `--rules 16`. It stays off by default and outside ranked. The existing low sprint, stationary brace and grounded push-off remain.

## Controls

- Face solid cover within 0.62 m and press **Crouch** to attach. Already-crouched players can move into the wall to attach.
- Move along the wall with the normal movement controls. The wall constrains movement; aiming remains under the player's control.
- At low cover, **Aim** raises your actual body and camera. At tall cover's edge, **Aim + movement toward the edge** exposes your body around it; release Aim to return. These are physical movements, so opponents can hit the exposed player.
- At an unobstructed end, press **Use** to sweep around the outside corner in 0.42 seconds. Shooting is blocked during the turn. Holding Use cannot chain turns.
- Where an adjoining perpendicular wall stops lateral movement, release Aim and press **Use** to transfer to that wall. Movement along the new wall uses the normal controls. The body stays at the shared clearance intersection; a collision-checked slide finishes any small alignment. Holding Use cannot bounce between the walls. Detached props, gaps, ledges and blocked clearance do not qualify.
- Press **Crouch**, **Prone**, **Sprint**, or pull away to leave cover. Jump toward vaultable low cover to mantle; move away and jump for the existing grounded push-off.

The compact prompt sits near the bottom of the HUD and uses current keyboard bindings, the selected controller stance button (B in Standard / R3 in Tactical) and X Use, or touch labels. Touch **Use** appears at a valid corner. Controller X prioritizes a corner turn over starting a reload; an already-running reload retains its timing input. Low-cover character poses follow the real collision height. Theater first-person follow now uses the followed soldier’s actual stance height, including non-player bots.

## Shared simulation and network contract

`cover-movement.inc` runs in the shared C++ native/WASM simulation. Candidate selection uses existing solid boxes. Turns precheck the path and sweep it each substep, refusing blocked corners, ledges and insufficient clearance. Invalid/destroyed cover, downing, revival interactions and vehicle boarding release attachment. There is no new physics engine, random number source, asynchronous timer or dynamically allocated prediction task.

Inside transfers select the adjoining box deterministically, require contact between the physical boxes and begin within 0.14 m of the shared clearance intersection. They use the existing box/face fields and 0.3-second re-entry lock. This is a change of attachment with swept alignment, not an authored character-turn animation.

## Bot tactics

`bot-cover.inc` lets combat bots select protective low cover within 1.4 m, approach it over a clear path, aim above it and duck during reloads. A candidate must obstruct a ray toward the crouched torso while allowing a standing shot at the known enemy. Ordinary crouching/path-following does not automatically attach bots to walls.

Tall cover requires a reachable position 0.22 m inside an edge, a torso-shielding wall and a clear crouched sightline from the exposed position. Bots move through the existing attachment/peek controls and retreat inside the edge while reloading. They cannot shoot through the wall or choose an edge using an unseen opponent’s current coordinates. Their horizontal last-known position is used for at most 1.5 seconds (three seconds during an attached reload). Blocked peeks, absent/stale memory and distant wall ends reject the tactic.

Attached bots can now choose one nearby outside turn or inside transfer when the adjoining face better protects them from the known threat. The approach is limited to 1.4 m and must fit, with the turn and a safety margin, into the remaining four-second hold window. The destination must shield the torso and provide a clear standing shot or a reachable tall-cover firing edge. Face alignment must improve by more than 0.2 and reach at least 0.55; the existing cooldown and this improvement threshold prevent repeated switching at one corner.

Bots walk to the corner, lower their aim and use the same validated transfer routine as human movement. They do not issue a generic Use action that might buy supplies, board a vehicle or activate an objective. Reloading, weapon switching and strong stun prevent a new transfer. Outside turns remain physical, swept and unable to fire. This is local adjoining-face selection, not route planning around buildings or across disconnected cover.

Bots retain only bounded recent target memory while ducked, and stop firing while their actual eye-level sightline is blocked. Deterministic staggered windows cap an uninterrupted hold at four seconds, followed by two seconds for ordinary combat movement. Nearby grenades, rescues, squad orders, carried objectives, urgent objective movement, close enemies and destroyed cover release attachment. A flanking threat releases attachment if no valid adjoining face qualifies. These tactics introduce no extra random draws or replicated fields.

The existing 33-float movement block and 32-float mode block are unchanged. Clients negotiate `coverStateVersion: 1` alongside weapon state. A separate **K1** extension adds seven floats (30 bytes including its tag): box index plus one, wall face, target face plus one, turn progress, re-entry cooldown, previous Use input and peek side. Reconciliation restores all seven before replaying the existing bounded input history. Ordinary matches retain legacy compatibility; cover-rule servers reject clients that cannot restore cover state.

Entity flags expose attached (524288), peeking (1048576) and turning (2097152) for presentation. Captured backend-script matches record seven floats per soldier, allowing seek/follow without running scripts in the browser. Older captures omit these optional fields. Native replay checksums include cover state only when rule 16 is active; recordings require the matching compiled build.

On disconnect, the existing server policy hands the soldier to a bot. It retains cover only if the current cover combat conditions qualify; otherwise it leaves. Rejoining restores the current authoritative state, not a saved client position.

## Verification and remaining work

- 78 native/WASM fixtures cover four wall faces, eight inside-corner directions, held-Use protection, movement/turn/peek/exit paths, blocked and destroyed cover, vaults, bot approach/reload/escape priorities and suitable geometry on all seven maps.
- Those fixtures include 3,840 predicted-versus-authoritative ticks with movement, weapon and cover-state equality, and checks that prediction does not advance world time, events, other soldiers or RNG.
- 28 additional native/WASM fixtures cover all eight tall-wall edge orientations, actual shots from exposure, reload retreats, obstruction/memory/priority exits, frozen state and 2,112 reload samples across all weapons, difficulties and two loadouts.
- 38 bot-corner fixtures add 32 inside/outside orientation-and-height combinations using the real bot brain, movement and firing. They also check obstruction, unavailable firing edges, hidden-target motion, stale memory, interrupt priorities, timing limits, freeze and disabling the rule. Native/WASM checksums match; AddressSanitizer and UndefinedBehaviorSanitizer check the same fixtures.
- Twenty-one 60-second, eight-bot matches cover all seven maps at all three difficulties with both optional rules. Native/WASM cover counts, turn/transfer counts, reload outcomes and complete checksums agree. This seed produces one completed outside turn and no inside transfers; the latter are exercised by the explicit geometry fixtures. Not every match produced cover use. These short seeded samples establish execution and parity, not balance.
- An unmodified native server runs a full all-bot match with both rules. The shipped WASM reproduces every server checkpoint, a completed outside turn, physical peeks and reload successes/misses. Theater verifies the turn and its completion, backward seek, complete replay and the crouched follow-camera height on desktop/mobile in both builds.
- A real native server test walks from a seeded spawn to a Town wall using normal inputs, then exercises attachment, turning and peeking with 160 ms ordered round-trip delay, two omitted input messages, deliberately wrong local state, reconnect and exact WASM replay. Scripted presentation capture includes an actual corner turn.
- A second real-input server session reaches Town's building/wing inside corner, transfers with 160 ms ordered round-trip delay, checks held-Use protection and movement along the adjoining wall, then audits exact WASM replay snapshots. No server teleport/setup hook is used in this session.
- Browser checks use the production standalone and cached web builds, real touch Use routing, desktop/mobile layouts, low-cover aim/vault and captured replay seek/follow. See FRONT-END-VERIFICATION.json for the current evidence and hashes.

This is a first-person adaptation using the existing procedural rig. Authored wall-bounce animations, cinematic executions, moving-platform cover and longer bot cover routes remain open. Physical-device controller/touch tests and human movement/balance testing remain open. Delay/omitted-message tests do not emulate IP packet loss. No map builder, player scripting, asset replacement or Unreal port is introduced.
