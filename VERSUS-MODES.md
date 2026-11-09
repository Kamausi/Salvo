# Guardian, Dodgeball and Gridiron

These three infantry modes run in SALVO's shared C++ simulation, compiled to native dedicated matches and browser WASM. They are available in **Multiplayer → Standard**: **Squad elimination** offers Guardian and Dodgeball; **Gridiron** has its own playlist. The quick playlists use 4v4 on maps 0–3. Custom matches and dedicated servers support all seven maps and explicit team sizes up to sixteen per team. The existing dedicated-server limit of twelve human connections remains; larger simulation rosters include bots. Competitive retains its existing validated pool.

## Guardian — mode 21

Protect your designated leader. Other teammates can respawn after four seconds while that leader lives. The leader has one life; their death locks the team's remaining respawns. Eliminate the opposing team to earn one round point. Leadership rotates through the roster each round. The HUD identifies leaders and surviving/waiting teammates; enemy minimap leaders obey existing radar visibility.

Rounds last three minutes. At timeout, a surviving leader beats a team whose leader has died; otherwise the larger surviving team wins, with equal states drawing. Match-length settings 20/30/50 map to first-to 3/4/6 points.

## Dodgeball — mode 22

An enemy elimination releases the oldest eliminated teammate from the waiting queue. Each elimination releases at most one teammate; suicides and friendly kills grant no return. Already scheduled returns cannot be bought twice. A scheduled two-second return keeps the team eligible until it arrives, preventing the round from ending during its return countdown.

Eliminate the other team with no return pending to earn one point. Two-minute rounds resolve by remaining viable teammates at timeout, with ties drawing. Match-length settings select first-to 3/4/6 points. The two-second delay follows the official Hyper Dodgeball event pacing; FIFO selection and pending-return viability are explicit SALVO rules, not a claim of exact behavior in every Gears playlist.

## Gridiron — mode 23

Collect the neutral relay and hold it inside the opposing endzone for **five continuous seconds** to score a touchdown. Carrying it does not restrict weapons or movement. A down, death or disconnect drops the relay; a dropped relay resets to the neutral position after fifteen seconds. Leaving the endzone resets touchdown progress.

Touchdowns and team elimination award **two points**. Possession at the two-minute timeout awards **one point**; an unclaimed relay draws. Match-length settings select first-to 6/10/13 points. The HUD shows attack/defend zones, carrier state, round scores and capture progress.

The 2/2/1 scoring, two-minute round, five-second hold and unrestricted carrier come from the official Gears 5 Gridiron announcement. See COMPETITOR-COVERAGE-EXPANSION.md for primary sources. SALVO's layouts, spawn placement, weapon systems and selectable match lengths are its own adaptation.

## Shared behavior

- Four-second intermissions freeze combat. A thirty-round cap resolves persistent stalemates using the accumulated score.
- Existing connected navigation ground determines spawn anchors and objective placement. Larger maps use central combat lanes. Vehicles are disabled.
- Bots protect or attack leaders, hunt remaining opponents, recover the relay and escort or intercept its carrier.
- One-life restrictions survive class updates/reconnection, and recovery paths cannot silently respawn eliminated players.
- The existing 32-float mode block carries authoritative round, leader, queue and objective state. Packet protocol and movement schema remain unchanged; the compiled replay build ID changes with this simulation update.
- Services, private sessions, server listings, PlayFab allocation and captured Theater playback accept these mode IDs. Unsupported modes remain excluded from ranked allocation/results/rotation.

These are functional SALVO implementations with the shared downed-state and revive rules in TEAM-SURVIVAL.md. They do not include Gears assets, cinematic executions or a sticky-cover animation system. Hosted production servers, human balance testing, authored wall-bounce transitions, fortification building, expanded seasonal modes and other gaps in CURRENT-BACKLOG.md remain separate work.

## Verification

The initial versus pass (archived in verification/versus-verification.json) covered native rule fixtures, 378,000 all-bot ticks on the three modes across all seven maps, 3,150 native/WASM checksum checkpoints, a short checksum comparison against all 21 preceding modes, and 84 spawn configurations. Real dedicated-server tests cover eight sessions, reconnects and exact replay. Services tests exercise allocation, private/party sessions, replay sharing, signed results and ranked rejection; the official PlayFab GSDK emulator is checked separately. Browser tests exercise both formats and authentic native Theater playback beyond ten seconds, including a corrupted-checkpoint rejection. See FRONT-END-VERIFICATION.json for final results, hashes and limitations.

Bot balance remains open: the seed-73 run finished every match, but Gridiron on maps 5 and 6 ended by elimination without relay pickup, and only map 4 produced a touchdown. Six additional natural matches on maps 0, 5 and 6, using seeds 123 and 718, all finished by elimination with no touchdowns; only one map-0 match recorded relay pickups. Direct gameplay fixtures verify pickup, interrupted/complete timed touchdowns and drops on every map; that is rules validation, not proof that bots prioritize the objective well enough or that human matches are balanced.

The current team-survival pass reruns the native/WASM versus sessions with the new rules. Its current validation and build hashes are in FRONT-END-VERIFICATION.json; the older balance observations above describe the pre-revive build.
