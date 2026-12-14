# Rendering and effect contracts

> This document records an earlier release. The [active browser builds](docs/studio-stack.md#renderer-compatibility) now use Three.js r187 and WebGL 2.

These modules extend SALVO's current Three.js r128 renderer. They do not change
the fixed 60 Hz simulation, gameplay RNG, hit registration, or replay rules.
They are clean implementations of rendering patterns discussed in the Saltline
audit; no bundled Saltline renderer code was imported.

## Priority effects

`SalvoFxBudget.create({capacity})` allocates its typed arrays once. `claim(priority,
lifetimeSeconds)` returns a slot index or `-1`. Inactive slots are preferred;
otherwise the oldest member of the lowest priority is replaced only when the
incoming effect has equal or greater priority. Suggested ranks are
`PRIORITY.ambient`, `normal`, and `critical`.

`advance(seconds)` expires slots. Pass zero while presentation is paused or
reconnecting. Rendering code owns visibility and mesh state; it should hide a
slot when `active(index)` becomes false. `age`, `remaining`, and `priority` are
allocation-free queries. The original capacities remain 64 tracers and 150
puffs. Admission scans at most the fixed capacity and does not sort or allocate.

`token(index)` identifies the current owner. `release(index, token)` cannot release
a replacement from an old callback. `reset()` invalidates every active slot but
does not restart ownership tokens; call it at session/replay discontinuities.
`reset(true)` also clears admission counters. Do not reset world effects merely
because a local soldier respawns. `stats()` allocates a small diagnostics snapshot
only when requested.

## Core post profile

`SalvoPostProfile.plan({width,height,level,webgl2,colorBufferFloat,maxSamples,
maxTextureSize,enabled})` is called during allocation or profile changes.

| Profile | Bloom levels | Maximum MSAA | Fullscreen post draws | Rain density |
|---|---:|---:|---:|---:|
| Low | 0 | 0 | 0 | .35 |
| Medium | 3 | 2 | 6 | .65 |
| High | 5 | 4 | 10 | 1 |

Actual samples are capability-clamped; non-WebGL2 uses zero, and unsupported
floating color targets use RGBA8. The returned dimensions must be used by the
actual targets if device limits clamp the requested drawing-buffer dimensions.
The returned key includes dimensions, quality, enabled state, samples and format.
Recreate targets when this key changes and dispose their previous attachments.

`resources` and `passes` describe the executed bloom and final-grade work. A pass
may load an attachment it writes (additive bloom) but may not sample a texture it
is writing. `validate` rejects undeclared resources, reads before writes,
destination feedback and invalid attachment loads/clears. `sceneDepth` in this
plan is a depth attachment; it is **not** a sampleable world-depth texture. It is
cleared before the viewmodel and cannot be used as world occlusion afterward.

`estimatedAttachmentBytes` includes color/depth and estimated multisample
attachments; it excludes driver padding and unobservable transient resources.
It is not measured GPU memory. Existing GPU timer-query diagnostics remain the
performance evidence; pass counts and CPU timings are not substitutes for them.

## Optional world depth, SSAO and soft puffs

`SalvoPostDepth.create(THREE, renderer)` starts disabled. Enable only under the
selected high-quality policy. Its renderer integration order is mandatory:

1. Update camera and world transforms.
2. `depth.capture(scene, camera)` before rendering the normal world.
3. Render the world into the current scene-color target.
4. `depth.composeWorld(renderer.getRenderTarget())`.
5. Clear depth and render the separate weapon/viewmodel scene.
6. Execute the existing bloom/grade final passes.

The world composite multiplies the current color attachment using destination
color blending. It samples only the AO texture, so there is no render-target
feedback and no full-resolution copy buffer. The viewmodel renders afterward,
which prevents world AO from darkening the weapon.

The explicit depth pipeline is:

| Pass | Inputs | Output | Bound |
|---|---|---|---|
| World depth | World geometry/material cutouts | Packed RGBA depth | One extra world draw pass, half resolution |
| SSAO | Packed depth, inverse projection | AO A | 8 radial samples, 24-pixel maximum radius |
| Bilateral X | AO A, packed depth | AO B | 5 taps |
| Bilateral Y | AO B, packed depth | AO A | 5 taps |
| World composite | AO A | Existing scene color | One multiply draw before viewmodel |
| Soft puff | Shared puff map, packed depth | Scene color | One depth sample per puff fragment |

Depth uses a separate camera with an 80-metre maximum far plane. Its world matrix
and XY projection match the source camera; only projection depth terms change.
The source camera and its native-visible world remain unchanged. Geometry beyond
this horizon is frustum-culled only for the extra depth pass. Diagnostics expose
the actual source/capture far planes and an exclusion estimate from available
geometry bounds; the estimate does not control visibility. Soft puffs transition
back to ordinary alpha over the last two metres and retain ordinary alpha at/beyond
the horizon or over background depth, so distant particles do not disappear.

Depth is RGBA8 packed by r128 `RGBADepthPacking`, with nearest sampling; it does
not require a depth-texture extension. Two RGBA8 AO targets use linear sampling.
At half resolution the three targets estimate 16 bytes per half-resolution pixel,
including the depth attachment (about 8.3 MB at a 1920×1080 drawing buffer). This
adds three half-resolution fullscreen passes, one world composite draw, and the
actual depth-capture mesh draws reported by `stats()`. The stats count executed
passes, not merely planned passes. Quarter resolution is an explicit constructor
option; arbitrary dynamic sample counts are not supported.

Depth variants retain standard material map, alphaMap, alphaTest, side, opacity,
skinning, morph targets and displacement settings. Existing `customDepthMaterial`
objects take precedence and must produce matching packed RGBA depth. Ordinary
blended transparency, sprites, lines, points, and custom shader geometry without
a depth material do not occlude AO/puffs. This is an explicit silhouette limit,
not full transparent-depth support. Capture temporarily substitutes materials
and restores them, visibility, background, target, viewport, scissor, clear state,
autoClear and shadow-update state even after a failure.

`puffMaterial({map,color,opacity,softness})` creates an explicit billboard shader
compatible with the existing Sprite slots. Its `.color` and `.opacity` interface
matches current call sites. All slots share the provided texture rather than
cloning it. The fade uses view-space distance between the billboard and opaque
world depth, not nonlinear depth-buffer subtraction. Fog and normal color output
remain supported. Disabled/failed depth capture uses the ordinary alpha result.
The billboard contract uses the pool's existing centered, unrotated sprites.

Caches are capped at 4,096 changed objects, 4,096 temporarily hidden objects,
512 depth material variants and 512 material arrays (64 entries per array).
Budget/renderer/contract failures expose a reason through `stats()`, report a
warning, and latch off until reset or a quality transition instead of retraversing
the scene unsuccessfully every frame. `reset()` disposes targets and cached depth
variants; call it on map/session discontinuities and context recovery. Disabling
also releases these resources. `dispose()` additionally releases fullscreen
geometry/materials. Callers own and dispose any returned puff materials.

## Verification and limits

- `node test_fx_budget.cjs`: saturation, expiry, stable replacement, pause, invalid
  inputs, stale ownership, reset and a bounded 50,000-admission soak.
- `node test_post_profile.cjs`: profiles, capability fallback, dimension bounds,
  resource estimates and pass feedback hazards.
- `node test_post_depth.cjs`: real r128 resource objects with a controlled renderer,
  cutout retention, cache bounds, state restoration and failure/reset contracts.
- `python3 test_post_depth_browser.py`: isolated software WebGL pixel checks for
  actual AO shading, untouched subsequent viewmodel, soft Sprite fading, shader
  errors, and repeated-reset resource stability. Artifacts default to
  `/tmp/salvo-pass111/depth-effects`.

Whole-game integration, desktop/mobile screenshots, real hardware frame cost and
authoritative replay parity must also be verified by the main build workflow.
This module does not implement volumetric lighting, planar reflections, motion
blur, auto-exposure, lens dirt/flare, FXAA or sharpening. Those remain separate
features with separate cost and validation requirements.
