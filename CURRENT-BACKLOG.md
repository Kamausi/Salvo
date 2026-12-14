# Source-checked backlog — updated 15 November 2026

> This document records an earlier release. The [active browser builds](docs/studio-stack.md#renderer-compatibility) now use Three.js r187 and WebGL 2.

The pasted v52 inventory is useful historical context, but it is not an exhaustive or current specification. Earlier passes checked the items below directly; the dated quality section records current work. Unchecked items are not claimed absent or complete.

## Saltline systems — pass 111, integration delivered; full audit coverage remains partial

The supplied Saltline audit now has concrete SALVO consumers: **Extraction → Relay
Assault** is native mode 26, with three held/facing uplinks, bounded escalating
responses, safe reinforcements, whole-squad extraction and a cosmetic mission
debrief. Online Relay uses private squads of at most four: its menu and party
launch guard the service's private-only policy. Native attack leases coordinate hostile soldier firearm, melee, throw
and streak activation in Holdout, Intel Raid and Relay Assault. Active gunships
and mounted weapons retain their existing separate cooldown budgets. Versus
rules are not token-gated. This is a three-node mission on existing maps, not a
procedural campaign or a transplant of Saltline's port, robots or bundled engine.

Renderer-independent event/RNG foundations now have real acoustic consumers.
Generated convolution, room/exterior layers and the shared intensity envelope
feed existing audio buses, optional music and rain. An offline content compiler
validates 11 native-linked weapon specifications, consumes the actual viewmodel,
hand/socket/action/reload/audio/UI data and caches two original gun material
recipes. Six 128×128 PNG maps total **52,102 bytes**; world texture generation,
original weapon LOD and native collision remain their existing systems.

Fixed priority/lifetime admission now serves 64 tracers and 150 puffs. Explicitly
selected **High** quality with post-processing enables half-resolution world
depth, eight-tap SSAO, bilateral filtering and soft puffs within an 80 m capture
far plane. Auto does not enable the extra depth pass. Farther puffs retain normal
alpha. Quality resource plans, bounded caches and runtime diagnostic counters
are exercised by rendering, not only exposed as settings. All new Saltline-inspired
code and recipes are original clean implementations for SALVO's existing
C++/WASM and Three.js r128 architecture.

Verified so far: Relay native/WASM parity covers **10,800 ticks and 180 identical
checkpoints across three maps**; the all-mode suite covers **27 modes, 48,600 ticks
and 810 identical checkpoints**. Fresh native, server and Rust builds completed;
Rust passed 48 tests and network/service coverage passed 12 checks. Actual browser
checks for audio, Relay and front-end flow passed in both distributions. Rendering
passed isolated pixel/lifecycle checks, an initial seven-map/both-build sweep,
then a scoped post-horizon check of maps 4 and 6 in both builds. The latter is not
a second full seven-map sweep. Compiler/consumer and weapon grip/reload checks
passed. The final 128×128 weapon-surface sweep passed all 132 cases across both
builds with zero reported errors, eight dry/wet shader comparisons and unchanged
simulation. Matched whole-weapon/receiver stills showed
only subtle stochastic grain differences, with no useful authored detail loss
observed in that fixture; this is not universal visual equivalence. Final Relay
browser checks passed both builds, including private controls, debrief labels,
all three objective holds/drains and FX pause/reset. Only the two
stable surface recipes changed resolution; geometry, hands, lobby and authored
UI/grip/reload data are unchanged. Earlier grip/reload evidence is scoped to
those unchanged contracts rather than a complete final-shell rerun. The final
isolated copied-input Docker recipe passed five stages, copied 368 sources with
zero drift and exactly matched canonical compiled content, WASM, standalone and
hosted artifacts. The PlayFab native binary matched its GSDK-emulator-tested
binary. No Docker image build or cloud deployment is claimed. The three ordinary smoke cases
preceded the final private-UI guard; no full final smoke rerun is claimed.

The rebuilt standalone is **19,943,759 bytes**, **159,133 bytes above revision 110**;
the new WASM/replay build ID is **`m43ghh`**. It is 56,241 bytes below the unchanged
20,000,000-byte cap; hosted assets total 15,443,915 bytes, below their 16,000,000-byte
cap. The root asset audit passed these unchanged limits and the menu
(1,885,720/2,000,000 bytes) and largest-asset (5,158,394/6,000,000 bytes) limits.
This closes the asset-size gate; final release verification remains separate.
The size budgets are reviewable engineering targets, not a user-specified
maximum or platform constraint. The 128-pixel cache uses one-quarter of the
previous decoded texture memory; the matched visual review supports retaining
it independently of the soft size target.
The previous revision's complete-rebuild and size statements below remain historical
evidence, not proof for this new artifact.

Still open from the full audit: broader world/Poolrooms material kernels, weapon
geometry LODs and authored animation/fingers, instanced debris, volumetric
lighting, planar reflections, motion blur, auto exposure, lens dirt/flare,
anamorphic streaks, FXAA, sharpening and dedicated dithering. The concrete
runtime foundations do not constitute all eight proposed abstract interfaces or
a general mission/campaign graph. Underflow/67.js, raft/panic motion, horror token
categories and arcade route/campaign systems remain separate project work.
Physical hardware, listening/encounter balance and controlled competitor
preference remain unmeasured; this pass makes no AAA or competitor-victory claim.
See [SALTLINE-INTEGRATION.md](SALTLINE-INTEGRATION.md) and
[SALTLINE-COVERAGE.json](SALTLINE-COVERAGE.json) for the complete implemented/open
matrix. Final artifact applicability belongs to the release verification receipt.

## Historical source checks

| Historical claim | Current evidence/status |
| --- | --- |
| Bots only understand script objectives | Incorrect historical claim: native mode/flag/squad goals already exist. This pass adds Hardpoint rotation, Standoff/Siege urgency, last-chance defusing and objective-transition replanning. See OBJECTIVE-AI.md; human balance testing remains open. |
| No replay links | Account-owned public replay links, seven-day expiry, deletion and direct Theater loading now exist with storage/download limits. Requires reachable game/services hosting. See REPLAY-SHARING.md. |
| No friends list | Persistent consent-based friends, requests, search, removal, preferences, direct party invitations and a recipient inbox are implemented. Accepted friends now have expiring lobby/playing/away/offline status, an Online friends filter and saved activity visibility. Private accepted-friend messages now include bounded persistent history, unread counts and an account preference. Clans remain separate. See FRIENDS.md, PARTY-INVITATIONS.md, FRIEND-PRESENCE.md and DIRECT-MESSAGES.md. |
| No final killcam | Results and Theater now offer an optional final-kill segment from the attacker’s view. New local recording metadata and complete server captures are supported; older local and truncated captures are not. See FINAL-KILL.md. |
| No server browser | Public directory browser now supports filters, favorites, pagination and revalidated joining against the existing services endpoint. Actual hosting remains separate. See SERVER-BROWSER.md. |
| No photo mode | Theater now provides replay-only free-camera photo mode, framing/exposure controls, touch movement and clean PNG export. See PHOTO-MODE.md. |
| No music | Original procedural menu/results and match arrangements, independent default-off music volume, combat ducking and lifecycle cleanup. See MUSIC.md. |
| No account recovery | Optional saved recovery keys now support one-use password reset, session revocation and existing-account migration. Email delivery and recovery without a pre-saved key remain absent. See ACCOUNT-RECOVERY.md. |
| No login rate limit | Already implemented: `services/src/main.rs` limits login to ten attempts per IP per minute and registration to five. A real endpoint test verifies HTTP 429. This is a single-process fixed-window limiter, not distributed abuse protection. |
| No deployment setup | Docker, Compose, Caddy, PlayFab integration and container smoke tests already exist under `deploy/`. This pass fixes the game-image COPY list to include the new playback and player-tools modules. |
| Rust services never rebuilt | Fresh locked-source build/test verification is recorded in the release verification report; do not infer success solely from an old binary or cached image. |
| Spawn starts on the next scheduler turn | Already corrected: `salvoscript.js` explicitly starts new tasks until their first suspension. Existing language regression tests cover scheduler semantics. |
| No practice/training functionality | Practice rules and time-to-kill/hit readouts already existed. This pass adds guided steps and a dedicated menu entry; no new training-map assets. |
| Install as an app | Modular web target now includes an opt-in install flow, verified offline shell and deferred updates. HTTPS/localhost and browser support required; standalone HTML stays separate. See PWA.md. |
| Audio accessibility | Text caption stack removed at user request. Optional, default-off visual sound arcs/icons implemented for existing gunfire, explosions, grenade bounces and helicopters. Material footsteps, native BR/Extraction supply beacons and occupied tank/jeep engines now have optional directional cues. Gold supply and white vehicle icons share the existing ring and remain default-off; see WORLD-AUDIO.md. Independent, default-off subtitle-area sound captions now cover the same events with a two-line limit; see SOUND-CAPTIONS.md. Sublevel Five now has its own opt-in captions and directional cues; see ZOMBIES-AUDIO.md. Dialogue and animal sounds remain separate. |
| No full leaderboard screen | Implemented: live and archived season ladders with server-side name/division filters, global ranks, ten-row pages, match statistics and My rank navigation. Startup preserves old scores before resets; surviving pre-upgrade records are labelled Partial. Old-service fallback remains explicit. Per-playlist ladders and automatic season scheduling/rewards remain separate; see LEADERBOARD.md and RANKED-HISTORY.md. |
| No text chat | Authoritative match/team chat, authenticated lobby party chat and persistent accepted-friend messages now exist. Public lobby chat and voice chat remain open. See PARTY-CHAT.md and DIRECT-MESSAGES.md. |
| Scripted replays need client-side scripts | The preceding pass added bounded server-recorded presentation playback. Old script-only recordings remain unsupported. |
| Player scripting / device editor | Intentionally absent. Scripting is backend-only. |
| Map builder | Explicitly deferred until assets are ready. |

## Weapon handling — pass 110, focused checks complete

The L-40 first-person operating hand now reaches the measured bolt-knob center, follows the existing knob travel with restrained wrist roll, and returns to its firing grip. Its glove and sleeve move together from their saved neutral transforms. Bolt and pump motion now closes without the late-cycle reopening caused by unclamped easing input. The action/casing presentation pauses with play, resets at the relevant cancellation boundaries, and owns its mechanical audio. The X-1 no longer runs a firearm action or emits per-shot brass or muzzle flashes; first- and third-person flash rendering respect that presentation choice. The R-4 no longer ejects brass on each shot, while its flash and shot audio remain.

All 15 focused checks passed. 3 modular mobile smoke scenarios passed. Scoped review covers 79 current captures (20 action, 25 grip, 6 reload, 16 idle, 12 smoke). The independent rebuild reproduced all 42 outputs from 142 copied current inputs. The standalone is 19,784,626 bytes (+5,095). Canonical hand meshes, topology and authored model/menu/audio data remain unchanged; both Blender sculpt prototypes are unshipped. Of 34 web manifest entries, 32 match revision109 exactly; generated runtime JavaScript and bootstrap entries change.
See WEAPON-HANDLING.md for exact fixtures and evidence limits.

The existing `NEXT-GEOMETRY` and `P100-CASING` issue IDs carry these scoped continuations. Geometry and authored reload choreography remain partial; `NEXT-RELOAD` retains its pass-101 timing result. All 21 issue IDs and pass100–109 evaluation records remain. Physical hardware, human listening and controlled competitor preference remain unmeasured.

## Lobby action separation — pass 109, focused checks complete

The Play lobby now separates its scrolling briefs/options from the action/status row on bounded desktop layouts (width at least 1001px and height at least 561px). The body scrolls within the available space while the existing action stack occupies its own row. In other layouts, both remain in normal content flow and actions are reached by scrolling. At widths through 760px, the operator caption stacks its subtitle and kit selector and allows wrapping within the pane. The existing theme, navigation rail, column arrangement and action handlers are retained.

All 8 focused checks passed, including the 48-case lobby comparison and existing responsive regression on both builds. 3 modular mobile smoke scenarios passed. Scoped review covers all 70 current captures: 58 focused (32 lobby and 26 responsive) plus 12 smoke. The independent rebuild reproduced all 42 outputs from 142 copied current inputs. The standalone is 19,779,531 bytes (+893), without new artwork or audio.
See LOBBY-ACTIONS.md for fixtures and evidence boundaries.

The existing `P102-FOCUS-VISIBILITY` issue carries this continuation and retains its pass-102 and pass-108 repair history. The previously retained taller-screen overlaps are repaired within the recorded route/viewport matrix; this is bounded verification, not an exhaustive viewport claim. All 21 issue IDs and pass100–108 evaluation records remain. Physical input and hardware measurements, authored hands/animation and controlled human preference remain open.

## Short-lobby clearance — pass 108, focused checks complete

At viewport heights of 560px or less, the lobby action/status stack now stays in the normal scroll flow. Briefs and options can scroll past it without being covered. Lobby columns include padding inside their declared widths, containing the narrow right-column overhang. Short-screen users scroll to reach actions; the existing desktop layout, visual theme and action handlers are retained.

All 8 focused checks passed, including the 30-case lobby comparison and existing responsive regression on both builds. 3 modular mobile smoke scenarios passed. Scoped review covers all 54 current captures: 42 focused (16 lobby and 26 responsive) plus 12 smoke. The independent rebuild reproduced all 42 outputs from 142 copied current inputs. The standalone is 19,778,638 bytes (+338), without new artwork or audio.
See LOBBY-CLEARANCE.md for fixtures and evidence boundaries.

The existing `P102-FOCUS-VISIBILITY` issue carries this continuation and retains its pass-102 repair history. Its pass-108 clearance verification is limited to heights through 560px; taller pinned-action overlaps remain open. All 21 issue IDs and pass100–107 evaluation records remain. Physical input and hardware measurements, authored hands/animation and controlled human preference remain open.

## Landscape touch readability — pass 107, focused checks complete

The native landscape layout now continues across the old 420px height cutoff.
A bounded six-row action bank, consistent practice lane and readable weapon grid
replace taller-screen control clipping and the extra 0.62 weapon shrink.
Tablets at least 960×600px retain their 100px minimap and requested HUD scaling;
the weapon area keeps a minimum readable scale and grows above 100%. The local
portrait rotate/pause safeguard and existing native input handlers remain.

All nine focused checks passed, including 42 touch gameplay cases and four orientation sequences across both builds, the existing 54-case legibility suite and density regression. Three modular mobile smoke scenarios passed, and all 92 current captures received scoped review. A separate modular-web boundary audit passed six geometry cases and 18 score-profile subchecks; nine subchecks use synthetic practice CSS states. It adds no runner checks or screenshots. The independent rebuild reproduced all 42 outputs from 142 copied current inputs. The standalone is 19,778,300 bytes, up 1,999 bytes, without new artwork or audio.
The new comparison retains control inventory, profile visibility, settings,
progression and native snapshots. Protected short-landscape geometry remains
within 0.5px; taller lanes deliberately move. See TOUCH-HUD-READABILITY.md for
fixtures, packaging boundaries and compressed evidence paths.

`NEXT-HUD-SECONDARY-READABILITY` remains partial. The readability issue remains partial: other small mode, zone, health, feed and contextual labels are not comprehensively resolved. Physical touch ergonomics, floating-joystick gesture origins, sustained hardware profiling and controlled human comparison remain unmeasured. Existing short-lobby/footer cropping and the sampled generic Survival artwork fallback remain outside this repair.
Short-lobby overflow and authored hands/animation remain separate work. No
competitor preference result is claimed.

## Weapon and compass legibility — pass 106, focused checks complete

This repairs the native weapon/compass subset of
`NEXT-HUD-SECONDARY-READABILITY`. Short landscape touch uses a bounded 196×55px
weapon area with 12px names, 24px magazine counts and at least 10px secondary
text while retaining saved scales. Ordinary/Active Reload and Holdout role
information share contextual space. Charcoal backings and lighter warnings
support contrast. The three-row compass follows displayed dimensions, caps
backing DPR at 2 and keeps objective text opaque while crowded labels yield.

All eight focused checks, 54 before/after cases across the standalone and modular builds, three modular mobile smoke scenarios and scoped review of 64 current captures passed. The independent rebuild reproduced all 42 outputs from 142 copied current inputs. The standalone is 19,776,301 bytes, up 8,928 bytes, without new artwork or audio.
The focused matrix preserves protected control/readout geometry within 0.5px,
visibility, saved preferences, progression and native state. Measured label
contrast is at least 4.614:1 under the analytical worst-white model. See
HUD-LEGIBILITY.md for fixtures, compressed evidence paths and measurement limits.

At pass106 completion, taller touch viewports still retained the legacy 0.62 weapon transform; pass107 above addresses that scoped follow-up. Other HUD microcopy, compass hardware profiling and human comparison remain open.
Authored hands/contact and animation, short-menu scrolling and lobby footer
content are separate remaining work. No competitor preference win is claimed.

## Menu artwork readiness — pass 105, focused checks complete

`NEXT-MENU-ART-READINESS` now has early per-route preparation, publication after
decode and main-art fallback while a requested image is pending or failed.
Navigation remains synchronous; a role gets at most two attempts per document.
The new suite passed six fresh standalone/hosted contexts across cold, delayed,
failed and stale-navigation cases without browser-test pre-decoding. Sixteen
pixel checks cover 6,880 sample points; all six native/progression snapshots are
unchanged. Returning to Survival preserves card geometry exactly.

All eight focused checks, three modular mobile smoke scenarios and the independent
142-input rebuild passed; all 42 compared outputs match. Scoped review covers 45
current captures (18 readiness, 15 legacy artwork and 12 smoke). The standalone
is 19,767,373 bytes, up 1,914 bytes; the same nine WebP files total 1,885,720 bytes.
The readiness test buffers actual HTTP document bytes before fulfilling them
unchanged, so these results are not a streaming or loading-performance benchmark.
See MENU-ART-READINESS.md for failure fixtures and evidence boundaries.

Short menus, especially 568 px layouts, still need scrolling. Current 844×390
Standard/BR lobby secondary information partly behind the pinned footer, tiny
secondary HUD text, first-person hand anatomy, authored animation, hardware
measurements and controlled human comparison remain open. The issue IDs and
prior evidence remain in the scorecard; this closes only the scoped card-art gap.

## HUD contrast — pass 104, focused checks complete

The next measured issue is pale native HUD microcopy over bright scenery.
Existing mode, zone, points and health labels now use SALVO ivory over compact
charcoal backings without changing their dimensions or positions. All 48
old/new browser cases preserve geometry, visibility, settings and native state.
The 216 visible text samples measure 7.708–8.787:1 analytically over white.
All eight focused checks, three modular mobile smoke cases and an independent
142-input rebuild passed; all 42 compared outputs match. Scoped review covers
68 current captures. The standalone grows by 599 bytes without new art/audio.
See HUD-CONTRAST.md for fixture limits and verification evidence.

`NEXT-HUD-SECONDARY-READABILITY` retains minimum-scale legibility and untreated
ammo/weapon/compass text over bright scenery. `NEXT-MENU-ART-READINESS` records
the Survival card's blank first-display capture: its unchanged art appears in
the subsequent Zombies lobby, but first-display readiness needs a separate
reproduction and fix. Authored assets, hardware and human comparison remain open.

## Interface density — pass 103, focused checks complete

This scoped repair addresses the two presentation issues recorded by the
pass-102 screenshot review. `touch-interface.css` fits native controls, streaks
and score information into separate regions on short landscape touch screens,
using safe-area dimensions while retaining the requested saved scales. A 72 px
minimap, separate five-row feed band, fitted ordinary/practice left readouts and
wrapping lower capture prompt keep these displays within that layout. Readout
anchors compensate for smaller HUD scales to retain their safe-area clearances.
`front-end.css` gives all private-server modifier labels a wrapping two-column
grid with the existing segmented styling and selection behavior.
See INTERFACE-DENSITY.md for the current implementation and fixture boundaries.

All eight focused runner entries passed, including density and responsive
browser checks on both builds. The density suite covers all 11 modifiers across
five viewports, 32 HUD matrix cases and 12 additional cases; both suites produced
62 focused captures. Three modular mobile smoke scenarios passed, and all 74
current captures (62 focused and 12 smoke) received scoped review. An independent
rebuild from 142 copied current inputs reproduced all 42 compared outputs,
including 34 web assets. The standalone HTML grew by 9,350 bytes, with no added
artwork or audio. The two scoped repairs are complete; their issue IDs retain
the pass-102 history in the scorecard. Native rules, progression and the separate
Zombies controls are unchanged. Bright-scene HUD contrast, physical-device
measurements, authored assets and human preference remain open.

## Responsive quality — pass 102, focused checks complete

The follow-up measured four specific defects: practice guidance overlaps touch
controls at 844×390; the Play lobby information card shrinks and clips its own
content on desktop; the six Custom Match rule buttons overflow their column;
and the sticky deploy panel hides a keyboard-focused custom modifier at 844×390. The scoped repairs and exact fixture limits are in RESPONSIVE-QUALITY.md.
The responsive suite passed both builds at five menu viewports, with 26 HUD
cases, eight CDP inset cases and two session-boundary fixtures. All eight focused
runner entries, three modular mobile smoke scenarios and the independent browser
rebuild passed; 54 captures (42 focused and 12 smoke) received scoped review. On touch landscape
screens no taller than 420 px, the practice readout stacks
between health and ammunition with safe-area spacing. Affected practice HUD
groups cap visual scale at 100% while keeping the saved scale and smaller settings
intact; taller touch layouts retain the interior dock.
Fresh session setup also clears stale practice feedback before a non-practice
match; its focused fixture is not an actual online-service test.
Existing Career bottom rows were reachable through normal scrolling and remain
regression coverage, not a newly fixed defect.

The pass-102 review identified a crowded top score/streak/touch cluster
at 568 px and 844 px with 130% HUD requested, plus partially clipped left labels
in the horizontal modifier strip at 1280 px and 568 px. Modifier focus is reachable;
readability/discoverability became the pass-103 repair scope above. The final responsive captures are linked
from the scorecard. Authored hand/weapon geometry, physical-device input and
sustained performance, listening and controlled human preference also remain open.

## Prior quality follow-up — pass 101, focused checks complete

Three confirmed pass-100 issues now have scoped repairs. Ordinary first- and
third-person reload choreography uses effective native/captured duration, with
an observed-timer fallback for live remote actors and killcam. The menu operator
uses the existing upright idle across Play, Loadout and Career. Rain and delayed
thunder now have bounded ownership and shared lifecycle cancellation. See
QUALITY-FOLLOWUP.md for contracts, fixtures and remaining limits. All 15 focused
runner entries passed, including five browser suites on both builds. Three
modular 844×390 menu/combat/Zombies smoke scenarios also passed; 32 captures
received scoped visual review. The scorecard retains the original issue IDs and
pass-100 evidence.

Authored weapon bevels, hand proportions/contact and locomotion/reload clips
remain major visual work. Other weapon-shot/action audio tails, physical-device
measurements, human listening and controlled player preference remain open.
The still-image review identified mobile practice crowding and lower content
clipping for follow-up. Pass-102 inspection separates real Play card/focus defects
from Career rows that were already reachable by scrolling.
Native simulation, packet layouts and the full SALTLINE mission are unchanged.

## Prior quality iteration — pass 100, focused checks complete

The quality program now prioritizes reliability, combat response, character motion,
frame pacing, readability/audio, front-end finish and encounter quality. The gates
and controlled player-comparison procedure are in AAA-QUALITY.md; the development
scorecard is tests/playtest/aaa-scorecard.json. No competitor preference win or
physical-device performance result is claimed.

This pass implements render-cadence-independent recoil/charm springs, camera/sway
and character blends, between-tick local/Theater interpolation, fresh-pose casing
origins with an eye-proximity cutoff, and lifecycle cleanup for helicopter rotor
voices. SALTLINE-informed weapon surface response and bounded staged boot feedback
are implemented. Focused unit/browser checks passed both builds; surfaces cover
66 weapon/quality/weather combinations per build, and boot covers normal startup
plus four modular failure/reload cases. See COMBAT-PRESENTATION.md and
verification/combat-quality/ for exact fixture scopes. Native simulation/protocol
changes are outside this pass. The three modular mobile menu/combat/Zombies smoke
scenarios also passed; the full matrix and physical/human gates remain separate.

This audit identified ordinary reload choreography using nominal duration,
low-aim lobby operators outside Loadout and rain/thunder lifecycle ownership;
pass 101 addresses those issues above. The full SALTLINE port mission was not
imported: pass 100 adapted material/loading ideas for the existing renderer,
without a Three.js upgrade.

## Latest gameplay additions

Daily and weekly challenge history now retains up to 30 daily sets and 12 weekly sets in the existing Challenges dialog. History records saved counters at rollover, merges later saved progress for the same goals and leaves current sets, rewards and HUD pins alone. Matches keep their start-period sets across reconnects; superseded results update their own archived period. See CHALLENGE-HISTORY.md. Older discarded records cannot be reconstructed; account synchronization, multi-tab transactions, server-owned rewards and seasonal scheduling remain open.

Native controller settings now support up to eight optional profiles for browser-reported controller identifiers, automatically selecting a saved profile when that controller is selected. Shared settings remain the fallback; creating a profile copies the shared tuning, edits/reset affect only the active scope, and saved entries can be removed explicitly. Matching browser identifiers share a profile and are not treated as unique physical serial numbers. See CONTROLLER-PROFILES.md. Native rules, progression, menu controls and the separate Zombies runtime are unchanged; arbitrary axis remapping and physical-device validation remain open.

Native controller vibration is now optional and off by default, with saved 60% strength and an explicit Test vibration button in Controls. Compatible dual-rumble devices receive bounded local shot/damage feedback only in live native matches and practice. Lifecycle transitions and setting changes stop current output; unsupported or failed devices retain normal controls without vibration. Existing version-1 profiles preserve bindings/layout/curve settings. See CONTROLLER-HAPTICS.md. Zombies vibration and physical-controller validation remain separate.

Native match results now fit compact portrait and landscape screens, with fixed heading/actions and scrollable rewards, standings and map votes. Focused Space activates the selected control, and standard controllers can navigate actions and scroll results using physical menu controls with held-input guards. The desktop width and SALVO theme are preserved. See RESULTS-LAYOUT.md; physical-controller and human usability checks remain separate.

Practice and guided training now isolate legacy combat statistics, weapon mastery, unlock thresholds and double-XP time from earned progression. Fresh-session objective/medal/mastery state is reset without clearing a reconnect to the same match; hit/TTK feedback and training completion remain available. Fresh matches also restore the local player’s output view after Theater, preventing replay-participant state from driving new-match feedback. Existing saved totals are preserved. See PRACTICE-PROGRESSION.md.

Damage screen effect now offers device-saved Standard, Reduced and Off choices in Accessibility, shared with Zombies and its pause controls. Reduced halves only the red overlay; Off hides it. Health, directional damage indicators, flashbangs and simulation rules are preserved. See DAMAGE-FEEDBACK.md. Human comfort/device validation and broader visual-effect controls remain separate.

Controller stick layouts now offer Standard, Southpaw, Legacy and Legacy Southpaw independently of button presets. Movement/look deadzones and vertical inversion follow the mapped action; existing version-1 profiles default to Standard without losing tuning or custom buttons. Menus, Theater and Zombies retain their existing controls. See CONTROLLER-SETTINGS.md. Arbitrary axis bindings and physical-device validation remain open.

Create a Class now compares entire saved loadouts: both weapons and attachment sets, lethal/tactical slots, field upgrade, three perk tiers, wildcards, streak package and Pick 10 totals. Differences can be highlighted or shown alone. Browsing is read-only; Use class validates the saved candidate again and switches its selected slot without copying or rewriting either build. See CLASS-COMPARISON.md. Live measured comparison remains separate.

Weapon comparison now has an expandable Damage at range preview for equipped and candidate builds. It uses native weapon constants and attachment modifiers for body/head damage, 100/30 HP shots-to-kill, magazine size, reload and handling. Timing is an ideal nominal-RPM estimate, not measured match TTK; shotgun pellets and launcher explosions do not receive misleading kill-time estimates. Whole-class comparison is covered above; live measured comparison remains open. See WEAPON-COMPARISON.md.

Custom controller layouts now reassign 14 native gameplay actions, including aim/fire, with conflict-swapping so no action becomes unbound. Reload/use and stance tap/hold retain their paired behavior; gameplay prompts follow the chosen buttons. Standard/Tactical defaults, physical menu/pause/Theater controls and the separate Zombies runtime are preserved. See CONTROLLER-SETTINGS.md. Arbitrary axis remapping and physical-device validation remain open.

Menu dialogs now support controller navigation for Career records, leaderboards, Friends, conversations, party chat, public servers, account recovery and shared replays. D-pad/stick focus, selection adjustment, explicit A activation and B/Start cancellation use the existing controls and lifecycle handlers. Nested dialogs and changing lists retain input ownership; text entry still uses keyboard or touch. See DIALOG-NAVIGATION.md. This closes an input-navigation gap without changing live-match bindings or adding a virtual keyboard.

Native matches now have saved Standard/Tactical/Custom controller layouts, independent look/aim sensitivity, vertical inversion and separate move/look deadzones. Look response offers Classic, Linear, Precision and Custom exponents from 1 to 3, with a preview computed by the live response helper. Classic preserves the exact previous signed-square arithmetic. Additive version-1 migration keeps existing tuning and defaults missing curve fields to Classic/2; initial legacy sensitivity seeding remains one-time. Keyboard/mouse, menus, Theater and Zombies retain their own behavior. Cover prompts follow the selected stance button, and disconnect/replacement clears held pad input. See CONTROLLER-SETTINGS.md. Arbitrary axis remapping and physical-device validation remain open.

Create a Class now compares the equipped weapon with an isolated candidate attachment build, including adjusted ratings, attachment benefits/penalties and resulting Pick 10 cost. Apply build validates ownership, levels, attachment caps and slot eligibility before saving weapon and attachments together. Locked previews spend nothing; same-weapon attachment changes can be applied explicitly. Keyboard/controller/touch and existing loadout geometry are retained. See WEAPON-COMPARISON.md. Whole-class comparison and the analytical range preview are documented above. Live measured damage/TTK comparison remains separate.

Native match families now have independent Classic, Compact and Minimal HUD choices in Settings and pause. Classic retains the existing default; the alternatives reduce secondary decoration while preserving combat information, objectives, interactions and explicit daily tracking. Remote mode/competitive context, reconnects, Hardcore, training/Theater and the independent Zombies layout have explicit boundaries. See HUD-LAYOUTS.md. Free-position editing, account-synced profiles and human/device validation remain open.

Daily and weekly challenges now share one compact picker and one explicit, default-off HUD pin. Weekly sets contain three goals and rotate on the local Monday boundary. Both periods show provisional progress and bank rewards once through the existing local result path. Matches retain their start-day and start-week sets across rollover and same-session reconnects; the periods have independent completion latches. See DAILY-CHALLENGES.md and WEEKLY-CHALLENGES.md. Device-local history is covered in CHALLENGE-HISTORY.md; server-owned challenge progression and seasonal scheduling remain open.

Theater now offers optional Auto camera selection based on recorded combat activity, objective carrying, reviving and nearby opponents. Replay-tick evaluation, a minimum shot length and a score margin limit cuts; manual camera/player selection takes control immediately. Local, native and captured recordings share bounded selection without changing simulation or replay data. See THEATER-DIRECTOR.md. Live spectators, cinematic direction, multi-camera production and Zombies recording remain open.

Theater now offers a compact Players roster with direct participant selection and team/alive filters. Recorded status and combat totals stay tied to the current replay timeline, with canonical server seats and historical name changes respected on seeks. See THEATER-OBSERVER.md. Live spectator seats and the rest of a full broadcast suite remain open; bounded automatic selection is covered above.

Sublevel Five now muffles positional sounds through solid walls and closed doors. Purchased openings affect subsequent emissions, and optional captions/cues share the post-occlusion audibility gate even when sound is muted. Work is bounded and confined to browser presentation. See ZOMBIES-OCCLUSION.md. Material-specific transmission, reflections, diffraction and human listening/device performance remain open.

Ranked history now preserves old-season SR, wins and matches before live resets, including inactive and unplaced accounts. A bounded season selector keeps search, division filters and My rank within the selected archive. Fresh Rust services pass 46 tests, with real rollover/restart/rollback checks and both browser builds verified at desktop/mobile sizes. Historical scores are fixed; public ranks still reflect current account bans and names. Lost pre-upgrade records cannot be recovered. See RANKED-HISTORY.md. Per-playlist ladders, automatic scheduling/rewards and hosted validation remain open.

Sublevel Five now inherits the independent, default-off sound-caption and visual-cue preferences, with saved pause-menu controls. Eight actual sound categories feed bounded, local-clock presentation: footsteps, groans, board tears, shrieks, burning undead, explosions, monkey cymbals and grenade bounces. Audio panning follows the view and explosions attenuate with distance. Lifecycle, option-on/off gameplay parity, offline deployment and desktop/touch layouts are checked in both browser builds; see ZOMBIES-AUDIO.md. Dialogue, animals, missing companion art, network co-op and Theater recording remain open.

Optional sound captions now have a separate default-off setting and inline preview. Existing audible events produce at most two lines in the lower subtitle area, independently of the directional ring; cache/vehicle captions disappear immediately with their source. Pause, retry, replay seek, photo mode and session changes discard stale state. Both browser builds are checked with muted/no audio context, native audio fixtures and desktop/mobile layouts. See SOUND-CAPTIONS.md. Sublevel Five now shares the saved opt-in settings and has mode-specific audio hooks; see ZOMBIES-AUDIO.md. Dialogue and animals remain open.

Friends now supports private conversations with accepted friends, 200-message persistent history, 30-row pages, unread counts and an account preference. Both clients use the existing SALVO dialogs; closing or changing account/service clears local content, and unchanged manual retries avoid duplicate inserts. Removing a friendship clears its shared history. See DIRECT-MESSAGES.md for migration 14, limits and tests. Public lobby chat, voice, clans and hosted operations remain separate.

Nearby unopened BR/Extraction caches now emit positional supply beacons, while occupied tanks and jeeps have engine audio. Optional gold supply and white vehicle icons use the existing default-off sound ring. Actual cache opening, vehicle exit/destruction, wall attenuation, four-voice budgeting and lifecycle cleanup are verified in both browser builds; no audio downloads or simulation/protocol changes are added. See WORLD-AUDIO.md. Human mix tuning and animal sounds remain open; optional subtitle-area captions are covered in SOUND-CAPTIONS.md.

The seasonal leaderboard now browses beyond the former 50-player cutoff. Server-side search and division filters preserve global ranks; My rank opens the signed-in player’s page. Exact-SR ties use name/ID ordering, and placements/bans remain authoritative. Both clients retain old-service fallback and the existing SALVO layout. See LEADERBOARD.md for query limits, migration and verification, and RANKED-HISTORY.md for archived seasons. Per-playlist rankings and hosted performance remain separate.

Friends now includes live activity, online/name filters and saved account visibility. Authenticated, bounded heartbeats expire after 60 seconds, aggregate multiple tabs and reject older instance updates. Pending requests and unrelated accounts receive no status; service restarts clear transient activity while preserving preferences and friendships. Both clients retain old-server fallback. See FRIEND-PRESENCE.md. This is client-reported activity, separate from match/join authority; multi-replica hosting and clans remain open.

Zombies now has device-local run history in the existing Career dialog and a Run records entry in its lobby. The latest 50 runs and lifetime difficulty totals retain completed/reached rounds, kills, headshots, points, play time and deployed options. Completion, overrun, early exit and retry results are validated and counted once. Existing bests remain visible; account progression stays separate. See ZOMBIES-RECORDS.md. Network co-op, authoritative Zombies records and Theater recording remain open.

Bots now plan nearby outside-corner turns and inside transfers to adjoining walls when the new face provides better protection and a viable firing position. They share player collision checks, use bounded enemy memory and stop for combat/objective interruptions. All directions and both cover heights have native/WASM fixtures; production-map parity and a real server replay cover an actual outside turn. See COVER-LOCOMOTION.md. Longer cover routes, authored animations and human tuning remain open.

Bots now select protected tall-cover edges, physically peek to fire and retreat while reloading, with clear-path checks and bounded last-known target memory. Standard/Veteran bots also attempt optional active reloads through the normal timing rules; Recruit bots use ordinary reloads. Theater follow cameras now use each soldier’s actual stance height. Native/WASM fixtures, all seven maps at all three difficulties and a real native-server replay verify the behaviors; see COVER-LOCOMOTION.md and COMBAT-CONTRIBUTIONS.md. Longer bot cover routes, authored animations and human tuning remain open.

Optional cover movement now supports inside-corner transfers between adjoining walls and nearby low- and high-cover bot tactics with adjoining-face transfers. Bots approach, peek and duck to reload, then release for grenades, rescues, orders and objectives. The existing seven-field cover snapshot, HUD prompts and controls carry the changes. See COVER-LOCOMOTION.md for native/WASM prediction, production-map and real-server replay evidence. Authored animations, moving platforms, longer bot cover routes remain open.

The developer playtest runner now produces bounded desktop/mobile browser scenarios, screenshots, strict error results, build-identity checks and asset-size gates. Its touch scenario found and fixed the start gate accidentally activating Multiplayer underneath the first tap. The 51-repository AI workflow review is in AI-GAME-WORKFLOW-AUDIT.md; tool usage and limits are in PLAYTESTING.md. This adds no runtime AI or player scripting, and does not replace native/WASM parity or human/device playtests.

Control and Demolition now close two original mode gaps. Control has two segmented capture zones, shared team lives and side swaps. Demolition has both bomb sites, all-attacker planting, repeat defuses, unlimited respawns and neutral-site overtime. Both have objective bots, current-theme HUD, native/WASM parity, server sessions, replay and career contributions; see OBJECTIVE-ROUNDS.md. They are Standard modes pending human balance tests.

All five operator kits and the 30 catalog weapon finishes now replicate by canonical online seat, with consistent seeded body variations, primary/secondary rendering, reconnect preservation and mixed-mode reseating. New local/server/captured replays and historical killcams retain appearances, including backward seeks. Explicit departures now broadcast the replacement bot's roster immediately. See OPERATOR-APPEARANCE.md. Custom Paintshop images, stickers, emblems and charms remain local; server-owned cosmetic entitlements and human/device validation remain open.

Holdout now has Vanguard, Medic, Engineer and Support roles, combat abilities, Medic rescue bonuses, Engineer fortification discounts and Support depot pricing. Lobby/preparation selection, bot decisions, authoritative H1 snapshots, cooldowns and replay are connected. See HOLDOUT-ROLES.md. Permanent class progression, authored ability animations and human squad balance remain open.

Career now includes persistent account records and paginated match history for all 26 native modes, mode-specific objective totals, explicit outcomes and a separate bounded offline history. Signed reports, rewards and ranked penalties commit atomically and deduplicate retries. Native records follow connected account intervals across reconnects, excluding replacement-bot contributions. See CAREER-RECORDS.md. Historical missing objectives stay unknown; Zombies now has separate device-local records (ZOMBIES-RECORDS.md); production hosting remains separate.

Holdout now includes two barricade and two sentry sites, match-credit construction, shared repairs/rearming/upgrades, destructible collision and bot shopping/attacks. Native/WASM rules, F1 snapshots, prediction collision restoration, replay and themed keyboard/controller/touch prompts are connected. See HOLDOUT-FORTIFICATIONS.md. Movable/free-placement defenses, permanent role progression and human economy tuning remain open.

Optional cover locomotion adds wall attachment, lateral travel, low/high peeks, collision-checked outside turns, inside transfers, nearby low- and high-cover bots and explicit exits to rule 16. Shared native/WASM state, prediction, negotiated snapshots, replay and keyboard/controller/touch prompts are implemented. See COVER-LOCOMOTION.md. Authored animations, moving platforms, longer bot cover routes remain open.

Optional active reload now runs in shared native/WASM combat, with server validation, local prediction/reconciliation and replay state. Standard, Holdout and Extraction lobbies expose it; ranked excludes it. Match scoreboards now show authoritative mode-specific contributions, including leader kills, teammate returns, deliveries/stops, rescues, intel and earned credits. Late joins/reconnects recover the full totals. See COMBAT-CONTRIBUTIONS.md; persistent account statistics are now covered by CAREER-RECORDS.md; bot timing attempts are now implemented; human tuning remains separate.

Sublevel Five now has a bounded 60 Hz clock and input queue, paused effects and retry/exit cancellation. Multiplayer reconciliation uses a fixed 180-frame ring and restores authoritative down/revive flags. General browser-side SalvoScript replication, native Zombies parity and network Zombies co-op remain separate. Epic's newer UE5.9 Web-target announcement is confirmed; see RUNTIME-BOUNDARIES.md for corrected sources and implementation boundaries.

Guardian, Dodgeball and Gridiron are implemented as shared native/WASM modes 21–23, with Standard playlists, bots, round rules, HUD/minimap state, services and replay support. See VERSUS-MODES.md and the expanded source audit COMPETITOR-COVERAGE-EXPANSION.md. They remain outside ranked pending human balance validation. Shared downed-state and teammate revives now work in these modes and in Holdout/Extraction; see TEAM-SURVIVAL.md. Authored cover animations, cinematic executions, free-placement fortifications, permanent role progression and additional seasonal variants remain open.

The operations front end now has a start gate, four main choices, Standard/Competitive multiplayer paths and dedicated Zombies, Holdout, Battle Royale and Extraction lobbies; Contagion is in Standard multiplayer. Searchable settings, reward pages and an earned-credit Armory are implemented. Native Battle Royale (solo) and Extraction (PvE intel raids), plus optional Cover movement, are described in FRONT-END.md and EXPEDITIONS.md. The dated competitor/Gears audit is in COMPETITOR-UI-RESEARCH.md; it explicitly records historical coverage gaps. Human balance testing, persistent extraction inventory and the remaining cover limitations in COVER-LOCOMOTION.md remain open.

Holdout now offers solo/duo/trio/squad and 10/20/endless waves, with scaled infantry budgets, bounded reinforcements, recurring boss/gunship attacks and a fifth support depot. Gunships use the existing damage/crash system and award shoot-down credits. Equipment geometry is shared across instances; an attributed Claude-of-Duty light pool and measured automatic render scaling reduce avoidable rendering work. See HOLDOUT.md and SURVIVAL-RENDERING.md. Human balance and device performance remain unverified.

Nightshade uses the supplied Meshy model, replacing the Fern approximation with a green bob,
mask and quad-optic helmet direction, a covered fitted outfit, a Blender source
asset, shared rig and existing weapon grips. It is selectable in the current
Loadout UI and appears in local and network rosters. See NIGHTSHADE.md and
OPERATOR-APPEARANCE.md for scope and checks; custom image/decal replication and
server-owned cosmetic entitlements remain separate.

Payload (mode 18) now has two escort legs, a moving cargo objective, checkpoints, forward spawn anchors, contesting, rollback, overtime and distance/time victory targets on all seven maps. Native/WASM bots, the existing HUD/minimap, services, PlayFab and replays support it. See PAYLOAD.md; human balance and route-quality testing remain open.

Holdout (mode 15) now adds earned match credits, supply/armor depots, a shared armory unlock, seeded random primary purchases and three weapon grades. All seven maps have reachable depot placement, squad shopping bots, server-authoritative holds and replayed economy. Co-op server seating and advertised capacity now stay on the defending squad. See HOLDOUT.md; balance needs human playtests.

Headquarters (mode 17) now includes capture/disable cycles, owner-only respawn locks, site rotation, objective bots, the existing HUD, services, PlayFab sessions and replays. Both Headquarters and Oddball are in Core quick play. See HEADQUARTERS.md; human balance testing remains open.

Oddball (mode 16) is implemented across shared native/WASM rules, objective bots, the existing HUD/minimap, services, PlayFab sessions and replay sharing. See ODDBALL.md. Human balance testing remains open.

## Still separate work

Hosted production servers require deployment to an actual account; local packages are not a live service. Human playtesting, asset quality, translations, broader visual-audio coverage, email-based account recovery, expanded social features and additional modes remain separate work streams.

## Verified backend language progress

| Area | Implemented | Remaining limits |
| --- | --- | --- |
| Collections | For-as-value, Slice, RemoveElement, Insert, ReplaceElement, Shuffle, Concatenate, Join, Lerp, string .Length; Find already existed | Global helper spellings, bounded operations; not complete Verse compatibility |
| Spatial values | Vector construction/arithmetic, 3D helpers, quaternion rotations and transform math | Rendered entity tilt/full transforms, physics and spatial save-slot persistence remain separate |
| Function values | Inline function types, typed callbacks, bound methods, escaping closures and effect checks | Function-type aliases and generic callback signatures require separate work |
| Overloads | Static root/module function overloads; ambiguous calls rejected | Methods, generic signatures and named/default-parameter overloads are unsupported |
| Modules | Local functions/constants/state, nesting, public exports and validated imports | Module classes/enums and external package loading remain unsupported |
| Trigonometry | Fixed-table Sin/Cos/Tan/Atan2, angle conversions and axis-angle rotations | Bounded angles, approximate results, failable poles/zero axes; existing scene yaw math is separate |
| Messages | Distinct message type, localized functions/constants/methods, named placeholders, translation maps and fallback | Match-wide backend selection; no full UI translations, per-player locale negotiation, pluralization or saved messages |
| Constructors | Initializer blocks, typed factories, defaults, module exports and positional overloads | Generic constructors, inheritance clauses and implicit superclass chaining remain unsupported |

The supported subsets now cover the original core language-gap categories. Broader Verse compatibility and the limitations listed above still need separate implementation/verification passes. See BACKEND-SCRIPTING.md for supported syntax and limitations. The old inventory is not an exhaustive specification, and this file does not claim every older absence has been rechecked.


Open-source integrations must be assessed using their actual licenses. A blanket assertion that Epic-authored code cannot be used is inaccurate: this workspace already uses Epic's Lore tooling. Proprietary game assets and third-party source remain separate licensing decisions.

## Technical integration pass

See INTEGRATION-STATUS.md for the source-checked roadmap. Meshoptimizer v0.23, screen-size hand LOD, independently cached hand data, asynchronous GPU diagnostics and Perfetto-compatible CPU render events are implemented. The standalone and modular builds remain compatible with replay build rjqu6v. Physical-device performance validation, compressed textures and broader animation/navmesh integration remain open.

## Shared combat prediction pass

See WEAPON-PREDICTION.md. Native/WASM weapon prediction, ammunition/reload/switch reconciliation, trigger-based shot identities, bounded backlog recovery and negotiated legacy compatibility are now implemented. Round-freeze/match-end queued firing is corrected. This changes the compiled simulation build ID; the asset-only pass above describes the preceding build. No hosted service or player scripting was added.


Sublevel Five is now integrated under **Survival → Zombies** as a local solo mode, with its original round economy, barricades, power, perks and special enemies. **Contagion is Multiplayer → Standard.** See [SUBLEVEL-FIVE.md](SUBLEVEL-FIVE.md) for controls, implementation and the missing companion-model list. Network co-op and Theater recording for Zombies remain open.
