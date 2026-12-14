# Saltline integration and coverage

> This document records an earlier release. The [active browser builds](docs/studio-stack.md#renderer-compatibility) now use Three.js r187 and WebGL 2.

Revision 111 adds a native Relay Assault mission, coordinated PvE attacks, a
cosmetic mission debrief, generated environmental acoustics, a build-time weapon
content contract, cached gun surfaces and explicit depth/effect budgets. These
have real game consumers. **The full forensic-audit request is not yet complete.**
`SALTLINE-COVERAGE.json` maps every numbered audit section and all eight reusable
systems to implementation and remaining work.

The target remains SALVO's C++/WASM simulation and Three.js r128 presentation.
The attachment's r180 renderer, minified project, authored port and robot/weapon
assets are not transplanted. New algorithms and material/audio recipes are
original implementations. Underflow, 67.js, Poolrooms, raft travel, hallucination
and route/combo campaign content are separate product ideas, not implemented
SALVO features. Existing Zombies remains its isolated local runtime. Existing
maps are reused; this pass does not overturn the map-building deferral.

## Revision 111 implementation

| System | Actual integration | Limits |
| --- | --- | --- |
| Runtime contracts/director | `runtime-contracts.js` provides bounded EventBus and snapshot-capable SeededRandom, consumed by `acoustic-scene.js`. `encounter-director.inc` supplies native tick queue, dependency mask, spawn-selection RNG and leases. | No second gameplay clock or universal eight-interface facade. The objective structure is three independent nodes unlocking extraction, not a campaign graph. |
| Mission/pacing | Native Relay Assault 26 appears under Extraction beside Intel Raid. It reuses reachable existing-map positions, soldiers, interaction, HUD and extraction. | Authored composition; no procedural map/mission generation or Saltline robot content. |
| AI coordination | Hostile soldiers in Holdout 15, Intel Raid 20 and Relay 26 lease attack roles; existing bots retain navigation, LOS/noise and objectives. | Firearm/melee/throw/streak activation is gated. Existing active gunships and mounted guns retain separate cooldowns. Versus modes are not gated. |
| Content/materials | `tools/compile_content.py` validates 11 native-linked weapon specifications and original cached gun surfaces; the frontend consumes metadata, sockets, actions, shot recipes and six texture images through its boot gate. | Two gun kernels only. Weapon LOD is original-only; collision bounds are visual AABBs. World materials and actual native collision remain their existing systems. |
| Audio | Generated stereo impulse response, two ambience loops and scene enclosure/intensity drive reverb, ambience, existing music and rain. | Approximate enclosure, not measured room acoustics. Music remains opt-in; no Underflow ambience catalog or global voice broker. |
| FX/rendering | 64 tracer/150 puff slots use priority/lifetime admission. Explicitly selected High quality captures world depth within an 80 m far plane for SSAO, bilateral filtering and soft puffs before the viewmodel; Auto does not enable this pass. Post allocations are explicit by tier. | Additional world-depth draw cost; no claim of a free performance gain. Full Saltline post parity is absent. |
| Viewmodel | Existing analytic additive motion, authored grips/idle, reload and pass 110 action handling consume the compiled specification. | No new finger articulation, complete animation library or geometry detail. |
| Diagnostics | Existing report gains FX, post/depth, rain and acoustic counters. Existing GPU queries and bounded traces remain. | Estimates/tests do not replace physical-device or player evidence. |

## Relay Assault rules and debrief

Relay supports local play and private online squads of up to four operators.
Its online menu hides and guards public Find match, makes Host private the
primary action and prevents a party from launching it as a public mode. Other
modes retain their public/private preferences.

A squad disables three uplinks, then extracts together. Each uplink requires
144 native ticks (2.4 seconds), range within 2.2 m and a facing dot product of at
least 0.65. Release or look-away in range drains two hold ticks per tick; damage,
conflicting combat actions or leaving cancels progress. The five supply caches
retain a one-second interaction.

The baseline has two 45 HP SMG soldiers and one 140 HP LMG soldier. Successive uplinks
queue 3+1,3+2 and 4+3 responses, followed by five pursuit reinforcements:24 authored
hostiles in total, at most 9 alive. The 32-slot FIFO uses at least 51 ticks between
response spawns and 420 ticks between pursuit spawns, including backpressure.
The 32 reachable spawn candidates must remain at least 18 m from every living
squad member; concealed positions are preferred. A blocked spawn waits instead
of being forced beside a player. These are SALVO soldiers, not Gulls/Hounds.

All three independent completion bits unlock extraction. The whole surviving
squad must hold the existing uncontested extraction for 8 seconds. Wipe or the
480-second deadline fails the mission. Native rewards remain 250 per uplink,
50 per supply cache and 1250 per successful survivor. The director does not
replace the existing survival or progression economy.

PvE attack admission uses 32 fixed actor slots, a 2-role budget (or 3 with at least
six eligible contenders),75 ticks between grants,180-tick leases and 45-tick
cooldowns. Round-robin choice and weapon-type preference reduce starvation and
repetition. Ineligible/dead actors release leases; terminal/reset state clears
owners. Queue, objective, lease, intensity, accuracy and RNG future state enter
native checksums for replay/parity.

`mission-report.js` presents time, accuracy, kills and scoped retry history.
Accuracy comes from native confirmed hitscan discharges, counting a shotgun
volley once; launchers, grenades and mounted guns are excluded. No shots means
unknown accuracy. Successful ratings use the supplied 270/400-second and 50/30%
thresholds, plus a no-retry bonus. Failure reads **Incomplete**.

Retries mean consecutive failed **local Relay attempts on the same map** through
Play again or auto-retry. Lobby entry or a different deployment resets this
counter. Online retry history is unknown, receives no retry bonus and is labeled
as a session assessment. The rating is cosmetic and grants no currency, score
or progression.

## Content and audio bounds

The compiler checks geometry/normal counts, native ballistic values, material
bindings, hand profiles, finite attachment sockets, normalized action/reload
phases, shot recipes and UI metadata. It does not rebake the hand meshes or
change native combat collision. Its cached visual AABBs are not hitboxes. Existing
hand high/low LOD rules remain 22/30 projected pixels; guns retain original LOD.
`make.py` rejects stale compiled metadata or missing/corrupt cached maps.

Two original seeded surface recipes produce six 128×128 PNGs: 52,102 compressed
file bytes, 393,216 decoded RGBA base bytes and approximately 524,288 bytes with
mips. Only albedo is sRGB; normals/roughness are linear. Existing dynamic wetness
and Paintshop remain. This converts stable gun surfaces, not the whole world.
The two cached surfaces were reduced from 256×256 to 128×128 to retain the
existing reviewable engineering budget: 147,021 fewer PNG bytes and 196,028
fewer base64 bytes, with one-quarter of the decoded texture memory. These size
targets are not user requirements or browser/platform limits. Useful visual
detail must be assessed separately; see `AAA-QUALITY.md`.
The final 128×128 surface sweep passed all 132 cases across both builds with
zero reported errors, eight dry/wet shader comparisons and unchanged simulation.
Matched 256/128 whole-weapon and receiver stills showed
subtle stochastic grain differences; reviewers found no useful authored detail
lost in that fixed fixture. This is a scoped visual comparison, not a claim of
pixel identity or universal equivalence across all views. The fourfold reduction
in decoded texture memory supports retaining 128×128 independently of the soft
download target. Final 128-pixel L40 bolt, B12 pump and K7 magazine poses were
also reviewed. Earlier grip/reload evidence applies through unchanged nonmaterial
contracts and native source, not an asserted rerun against every final shell byte.
The rebuilt standalone measures 19,943,759 bytes (+159,133 versus revision 110),
56,241 bytes below the unchanged 20,000,000-byte cap. Hosted assets total
15,443,915 bytes against a 16,000,000-byte cap. The root asset audit passed all
unchanged caps: menu assets 1,885,720/2,000,000 bytes and largest asset
5,158,394/6,000,000 bytes also pass. Final release verification remains separate
from this accepted asset-size gate.

The acoustic owner generates a stereo response at the AudioContext native sample
rate, up to 950 ms and capped at 91,200 frames; very high sample rates shorten it.
Two source loops remain 24 kHz. The three cached buffers use 623,160 bytes at 44.1 kHz
or 652,800 bytes at 48 kHz, with a hard 1,017,600-byte ceiling and at most two new loop
voices. The response alone is capped at 729,600 bytes. Matching the response to the context rate is required by ConvolverNode.
Five bounded physical probes estimate enclosure at the host's 150 ms cadence. The real native
Relay intensity, Holdout wave state, nearby PvE threats and combat feedback drive
an asymmetric smoothed envelope shared with music/rain. Pause, reconnect, hidden
state, focus loss and exit clear active nodes; permanent creation failure is
latched until explicit reset. Existing effect/UI/ambience/master volume ownership
and existing subsystem voice limits remain intact.

## Render bounds and remaining effects

`post-profile.js` declares resources and validates ordering/feedback. Medium uses
three bloom levels and up to 2×MSAA; High uses five and up to 4×MSAA, subject to
support. Low retains the existing direct path. These are actual allocation
choices, not menu-only quality labels.

`post-depth.js` is enabled only when the player explicitly selects High quality
and post-processing is enabled (`CFG.gfx === 3`). Auto, Medium and Low do not
enable this pass, even when Auto starts from High's ordinary render profile. It
is separate from the main depth attachment and creates real sampleable
packed-RGBA world depth at half resolution. It executes eight AO taps,
two five-tap bilateral filters and a world-only multiply before the viewmodel.
A separate depth camera preserves the source view/XY projection but limits its
far plane to 80 m. This limits the extra depth draw without changing the visible
world or gameplay camera. Puffs use depth for intersection fading inside that
range, blend back to ordinary alpha over the final 2 m, and remain ordinary alpha
at/beyond the horizon or over uncaptured background. Alpha cutouts and existing custom
soldier/destruction depth materials are respected; blended transparency and
custom shaders without a corresponding depth material are excluded. The three
targets cost an estimated 16 bytes per half-resolution pixel (about 8.3 MB at 1080p),
plus the captured world mesh draw calls and four fullscreen passes. Those draw
counts vary by map/view; the 80 m horizon does not bound object count by itself. Cache limits are
4096 objects and 512 material variants; scene reset releases cached variants and
targets. These are bounded implementation costs, not measured GPU-memory/FPS
claims. See `RENDER-EFFECTS.md` for contracts and fallback behavior.

Still absent from the full requested presentation stack:

- Volumetric lighting, planar reflections, motion blur and auto exposure.
- Lens dirt/flare, anamorphic streaks, FXAA, sharpening and a dedicated dithering pass.
- Local rain occlusion/droplet simulation and the full generated world-material library.
- New trigger-finger animation, a complete authored weapon/character clip library, weapon geometry LODs and instanced debris conversion.
- Underflow-specific acoustic/material zones, raft/panic motion, horror tokens and arcade route/campaign systems.

SALVO already has many features listed as missing from Saltline: profiles,
weapons/loadouts, progression, economy, co-op survival, multiplayer and multiple
modes. They are not new work delivered by this pass. The native melee input has a
combat consumer; Saltline's apparently unused melee binding is not copied.

## Verification and claims

The source audit verified the attachment's relay/wave/token/rifle/debrief
constants, material memory/time reporting, generated convolution graph and
external Google Fonts requests. It did not independently prove every absence
claim or every listed post effect in the bundled source. The exact no-download
claim is therefore not adopted.

Focused verification locations:

- Director: `tests/test_encounter_director.cpp`, `test_encounter_director_parity.mjs`, `test_all_modes_director_parity.mjs`, `server/test_relay_contract.mjs` and existing Holdout/Extraction regressions.
- Debrief: `test_mission_report.cjs`; the existing UI flow must also verify local retries, online unknown history and failure output.
- Audio/contracts: `test_runtime_contracts.cjs`, `test_acoustic_scene.cjs`, `test_acoustic_scene_browser.py`, music and combat-audio regressions.
- Content: `tests/test_content_compiler.py`, `test_content_assets.cjs`, `test_content_consumers.cjs`, weapon action/grip/attachment checks and boot/pack regressions. The consumer test executes actual UI/audio/viewmodel/socket/action/reload reads and checks changed-data propagation and baseline curve parity.
- Render: `test_fx_budget.cjs`, `test_post_profile.cjs`, `test_post_depth.cjs`, `test_post_depth_browser.py` and integrated quality/screenshots.

The recorded renderer checks cover two distinct snapshots. Before the horizon
change, all seven maps passed in both builds. After adding the 80 m depth limit,
maps 4 and 6 were checked again in both builds with an active puff: no page,
shader or GL errors and no native tick/checksum changes. In those matched views,
world-depth mesh draws fell from 427 to 111 on map 4 and from 416 to 144 on map 6,
plus four fullscreen passes; depth material counts were 232/234 against the
512 limit. These are fixed-frame software-WebGL correctness/cost observations,
not sustained hardware timings or a second complete seven-map horizon sweep.
The reports retain served-file fingerprints; the final release receipt controls
which checks apply to the sealed artifacts.

Relay also routes down/revive HUD, rescue map markers and objective/supply event
announcements through existing UI consumers. `test_team_survival_ui.cjs` and
`test_relay_event_ui.cjs` cover those adapters. `test_relay_online_ui.cjs`
executes the real menu/launch functions and request payloads for private-only
Relay hosting, four-player bounds, login/route transitions and restoring other
modes' public preferences. Final Relay browser checks passed both builds, covering
private-mode controls, Defenders/Hostiles debrief labels, objective hold/drain,
all three relays and FX pause/reset. The three ordinary smoke cases preceded the
last private-UI guard; no full final smoke rerun is claimed.

The final isolated copied-input deployment recipe passed all five stages with
368 source files and zero source drift. Compiled content, WASM, standalone,
hosted index and manifest exactly matched canonical build `m43ghh`; the PlayFab
native binary matched the GSDK-emulator-tested binary. This verifies the copied
recipe inputs and outputs, not an actual Docker image build or cloud deployment.

The matrix records implementation and test targets. It is not a claim that every
fresh packaged build passed: use the final execution evidence recorded with this
revision. C++ tests must be compiled, not invoked with Python. Rebuild both
standalone and hosted outputs after changes and check asset budgets. Physical
hardware, listening/encounter playtests and controlled competitor preference
remain pending under `AAA-QUALITY.md`; no competitive victory is claimed.

## Earlier reference/material/loading integration (revision 100)

The following retained notes describe the prior material/loading work and its
reference evidence. Their limited scope is superseded by the revision111 matrix
above, not a claim that the full current request was already complete.

The user supplied `Saltline _Copy_.html` (1,423,420 bytes) and
`Saltline _Copy_.md`. The HTML is a self-contained procedural FPS built around a
bundled Three.js r180 renderer. The Markdown contains only the title “SALTLINE”
and “Raising the terminal”; it contains no implementation instructions.

Source SHA-256 fingerprints:

| Attachment | SHA-256 |
| --- | --- |
| `Saltline _Copy_.html` | `1bd0a5edc4a9fb212aab7cdc8fa6fc31bcb4f8aa43a8f29da93a226d69e9edcb` |
| `Saltline _Copy_.md` | `8d5133aadd4e34ebd4e5469283f7c62db081629325fabf1b34f58fb4d207dbdf` |

The attachment is retained as the reference for this pass. SALVO continues to
use its existing licensed Three.js r128 runtime and asset pipeline. The material
hook below is newly written for those shader contracts; the r180 bundle is not
added to the runtime.

## Reference findings

The supplied game was opened in an isolated browser, reached its playable state
and produced no page errors. Its exposed runtime separates player, weapon,
combat, enemies, physics, level, effects, audio, HUD and quality modules. Source
inspection shows a rainy port mission with relay objectives, enemy waves using
gull/hound types and an extraction endpoint. Its geometry, materials and much of
its presentation are generated procedurally within the HTML.

| Finding | SALVO treatment in this pass |
| --- | --- |
| Material-specific roughness, fine normal detail and weather response | Adapted to the existing shared weapon materials and r128 shader contract. |
| Named loading stages and shader preparation | Adapted as actual asset counts, bounded startup and a recoverable failure gate. SALVO does not expose the reference's r180 `compileAsync` API. |
| Elapsed-time smoothing and bounded spring integration | SALVO uses analytic springs and exponential blends, verified across render cadences, while retaining its fixed simulation clock. |
| Detailed weapon construction and environmental composition | Recorded as asset work; shader changes cannot reproduce the reference's silhouettes, bevels or authored staging. |
| Relay mission, enemies and extraction logic | Analyzed as a separate local gameplay loop; not imported into SALVO's authoritative rules in this pass. |

`verification/combat-quality/saltline-inspection.json` records the inspected
runtime and `saltline-reference.jpg` preserves the view. The captured software
render used 494 draw calls, about 2.91 million submitted triangles and 143 textures
at 1088×612. These are one-frame diagnostic counts, not steady-state budgets or
physical-device performance measurements. The inspection blocked external font
requests; no external service, engine migration or new dependency was installed.

## Weapon surface response implemented

The reference's `Bf` material hook (approximately character 1,276,400 within its
single script) adds procedural surface coordinates, material-kind and rain
uniforms through `onBeforeCompile`. Its detail shader combines roughness
variation, small normal perturbations and rain-dependent roughness/darkening.
These are the concrete techniques adapted in `weapon-surface.js`.

SALVO's implementation attaches only to `vmM.metal`, `vmM.dark`, `vmM.poly` and
`vmM.tan` in `game.template.html`. It adds broad, low-contrast roughness variation,
fine brushed metal or polymer stipple and a small derivative-based normal
perturbation. Fine detail fades as its screen footprint approaches subpixel
sizes. Existing diffuse maps, normal maps, roughness maps, UV transforms, colors,
metalness, emissive settings and Paintshop finish changes remain the inputs.
The additional response runs after Three's original normal-map calculation.

The existing `WET.value` weather signal reduces roughness and slightly darkens
the surface. Upward-facing surfaces receive more wet response. This is a
global weather response; it does not introduce local rain occlusion, droplets,
reflections, or indoor shelter detection.

The surface hook changes only material presentation. Gun and hand geometry,
grips, simulation, recoil, damage, audio, ammunition and hit registration are
untouched by this hook. Arms, sleeves,
wood, brass, shotgun hulls, optics and lenses are not attached to this hook.
The menu weapon preview uses the same shared weapon materials and receives the
same surface response.

## Three.js r128 compatibility and cost

The implementation uses existing r128 `MeshStandardMaterial.onBeforeCompile`,
`customProgramCacheKey`, `extensions.derivatives`, `normal_fragment_maps`,
`vViewPosition` and UV shader contracts. It checks required include markers
before editing a shader and guards UV references for untextured variants.
No r180 renderer, `compileAsync`, update-range APIs or new dependency is added.

There are no new textures, geometry, varyings, draw calls, render passes, timers
or per-frame allocations. The active detail branch uses a fixed six sine
evaluations, derivatives and scalar/vector arithmetic per weapon fragment;
there are no loops or noise octaves. Medium and High use the detail branch.
Existing Low quality sets its uniform gain to zero and bypasses that branch;
the program still contains the hook. These are code-level bounds, not a
measured frame-rate or GPU-time claim.

`make.py` embeds the small module at `/*__WEAPON_SURFACE__*/`. No attachment
images, models or large bundle are embedded as part of this adaptation.

## Loading clarity adapted to SALVO

The reference has a named boot sequence and progress bar: stages include
“Loading tracers and smoke”, “Checking the rifle” and “Waiting for first light”.
Its renderer also uses r180's `compileAsync` after level preparation. SALVO adapts
the staged feedback to its existing start gate and dependencies; it does not
import that boot script, progress percentages, shader-compilation API or mission.

`asset-pack.js` reports actual completed pack counts before the modular app
loads. `game.template.html` then tracks models/textures and WASM, using the shared
45-second deadline established by the bootstrap. Standalone establishes that
deadline within its embedded app. Phase changes do not restart the clock. The
existing button displays Loading game assets, Loading combat systems, Loading
models and textures, then Preparing battlefield as applicable. On successful
startup it returns to Press any button to start.

Failure aborts pending pack fetches, settles tracked waits and clears their
timers, releases operator blob URLs and latches the failed gate. The existing
button becomes Reload game; a late model response cannot silently open Play.
The r128 model loader does not abort every underlying model request, so its late
callbacks are guarded instead. JavaScript deadlines cannot preempt synchronous
parsing or world construction; this is a bound on asynchronous waiting, not a
guaranteed maximum loading time or a performance result.

The unit checks are `test_asset_pack.cjs` and `test_boot_loading.cjs`.
`verification/combat-quality/boot-loading-browser.json` records normal startup
in standalone/modular builds and four modular resource cases: model failure,
model timeout, WASM timeout and pack timeout. Each failed case recovered through
the existing reload action; the late-model case stayed failed until reload.
The timeout clock is advanced by Playwright and is identified as a fixture.

## Verification and comparison

`node test_weapon_surface.cjs` tests the actual vendored r128 shader contract,
existing-hook chaining, idempotent attachment, material/finish preservation,
uniform updates without recompilation, finite/clamped wetness, UV guards and
fail-closed behavior for an incompatible shader layout.

For a controlled browser comparison, keep the same camera, light, weapon,
finish and weather, then set `window.__salvoWeaponSurfaceOff = true` to bypass
the added response. Set it to `false` to restore the response. This is a
developer comparison switch, not a new player setting. Low quality also
bypasses the response.

`verification/combat-quality/weapon-surface-browser.json` records 66 rendered
combinations per build: 11 weapons × three quality levels × dry/wet. The
standalone and modular runs preserved source maps/finishes and draw/resource
counts, with no page or shader errors. Dry/wet A/B screenshots were reviewed.
These SwiftShader checks establish shader compatibility and bounded resource
behavior in the tested cases, not physical GPU performance or a competitor
blind-test preference win.
