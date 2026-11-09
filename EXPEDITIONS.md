# Battle Royale, Extraction and optional cover movement

These rules run in the shared C++ native/WASM simulation, not in menu-only JavaScript. Authoritative servers send loot, armor, circle, extraction and winner state through the existing 32-float mode snapshot block. Mode IDs are 19 and 20; protocol 2 and movement-state width 33 are unchanged. The new compiled replay build ID is required for deterministic re-simulation.

## Battle Royale

8, 16 or 32 solo contestants start on connected ground around one of the three valley maps (4–6), each with a sidearm. Eight one-use caches award a primary weapon, health and armor; hold Use for one uninterrupted second at a cache. Movement away, damage, firing, reloading, weapon switching or conflicting actions cancel the hold. Client loadout updates cannot replace the starter or scavenged weapons.

The perimeter begins closing after 25 seconds and reaches the center over 215 seconds. Outside damage increases from 12 to 35 per second late in the match. At 245 seconds the remaining arena becomes lethal. One life; last survivor wins, simultaneous elimination can draw. Armor absorbs half of eligible non-headshot incoming damage until depleted. No team-based alliance, dropship insertion, gulag or paid equipment.

## Extraction

One to four defenders face sixteen AI opponents on a valley map. The squad enters together with 50 armor; patrols start around the eight caches. Hostile damage against defenders is multiplied by 0.6 within this PvE mode. Three caches contain intel; at least one must be recovered. All surviving defenders must gather within five meters of the extraction beacon. Hold Use for eight seconds while no enemy is within six meters. Squad damage, leaving, losing ground contact or contesting interrupts progress. A squad wipe or eight-minute timeout loses the raid; successful extraction awards score according to recovered intel. There is one life and no timed respawn. In non-hardcore squads, a first eligible lethal body shot can down a defender for a teammate rescue; see TEAM-SURVIVAL.md. Downed survivors cannot complete extraction and must be recovered before the whole surviving squad can leave. Solo deaths remain ordinary deaths.

The existing class is used before finding a weapon cache; a scavenged weapon survives reconnect/class updates. Bots route toward supplies, intel, the perimeter and extraction using existing navigation and combat. An exit patrol responds to recovered intel; other hostile squads guard caches. There is **no persistent stash, loss of saved inventory, insurance, trader economy or opposing human extraction squad**. This is a PvE intel raid, not a complete DMZ/Tarkov system. Multiplayer lobbies require an actual running service/server; bundled executables do not provide hosting.

## Supply audio

Unopened caches now emit positional supply beacons. The default-off Visualize sound effects option adds gold crate icons to the existing sound ring; opened, distant and inaudible sources are removed. See WORLD-AUDIO.md for ranges, wall attenuation and lifecycle checks.

## Cover movement (custom rule bit 16)

Available under Standard → Custom match → Rules, or dedicated-server `--rules 16`. Off by default; ranked servers retain their existing enforced rules.

- Forward sprint with no firing, ADS or reload lowers the character's simulation height to 1.48 m, applies an 8% speed increase, slower acceleration and at least 0.24 s sprint-to-fire recovery. Sideways/backward sprint does not receive the lower posture.
- Crouch, stop and aim beside solid cover to brace. Spread is multiplied by 0.65 and recoil by 0.75. Real collision geometry within 0.62 m determines eligibility.
- Crouch near cover, move away and jump to push off. The movement starts on the ground and has a 1.1-second cooldown; it cannot reset jumps in the air.

Wall attachment, lateral travel, low/high peeks and outside-corner turns now extend this rule; see COVER-LOCOMOTION.md for controls, authoritative state and limits. Authored third-person wall-bounce animation and cinematic executions remain absent. Multiplayer active reload is a separate optional rule, documented in COMBAT-CONTRIBUTIONS.md. Local Zombies retains its separate implementation in SUBLEVEL-FIVE.md.

## Validation and limits

Native tests exercise reachable/unique caches, interaction cancellation, one-use rewards, armor, loadout enforcement, participant caps, lethal boundary, one-life results, extraction gathering/contest/damage interruption and terminal outcomes. Native/WASM parity covers all three maps. Real server tests cover headers, capacities, rejoin, snapshots and exact capture replay; the existing prediction harness can run with `SALVO_TEST_RULES=16`. Bots-only audits measure whether objectives are reached, without claiming human balance. See FRONT-END-VERIFICATION.json for this build's actual results. New modes and movement still need human playtesting.
