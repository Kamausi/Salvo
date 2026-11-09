# Sublevel Five sound occlusion

Spatial Zombies sounds now account for the level's solid walls and closed doors. Obstructed sounds are quieter and lose high frequencies; opening a purchased door allows subsequent sounds through its opening. The existing distance limits still apply. This improves the eight positional categories described in ZOMBIES-AUDIO.md without adding another settings toggle.

Optional sound captions and directional cues use the same post-occlusion audibility threshold. A sound that becomes too quiet behind cover does not produce a caption or indicator. Muting effects or running without Web Audio does not disable the accessibility calculation. Both accessibility options remain independent and default off.

The calculation reads collision geometry and door state at sound emission. It does not find enemies, alter enemy perception, modify collision, or simulate sound reflections. Existing brief cue lifetimes remain emission-based; an already emitted cue is not a continuously tracked source. Own weapons, global round stingers and ambient audio remain outside this positional path.

## Bounds and approximation

The trace follows the authored one-metre collision grid with at most 96 cell samples per emission, including corner neighbours to avoid diagonal holes. A contiguous wall span multiplies gain by 0.42 and applies a 950 Hz low-pass filter; a closed door uses 0.62 and 1700 Hz. Additional separated barriers attenuate further, with a minimum multiplier of 0.08 and a cutoff of at most 650 Hz after two barriers. Exhausted or invalid traces use the conservative 0.08/600 Hz result. There is no cross-frame geometry cache or added timer.

This is a two-dimensional full-wall approximation. Window apertures, their boards and low props stay acoustically open. Source/listener endpoint cells are excluded to avoid muffling sounds mounted in a sill; exact axis-aligned grid boundaries use their floor-side cell. Height and individual mesh/material transmission are not modelled.

Captions/cues require a final pre-volume level of at least 0.03. The underlying eligible sound calls still execute at their attenuated level, preserving the original random draws and their order. Accessibility options do not change this path. Completed sources disconnect their private filters, gain nodes and panners while retaining the shared master output.

## Scope and verification

`test_zombies_occlusion.cjs` exercises geometry, attenuation and resource bounds. `test_zombies_occlusion_browser.py` tests actual runtime geometry and sound functions in both shipped builds. Existing audio, gameplay, offline and local-clock checks cover integration. Exact assertions and build fingerprints are recorded in FRONT-END-VERIFICATION.json.

The original supplied HTML is unchanged. The C++/WASM simulation, services and replay format are unchanged. Zombies remains browser-local; this is not native/WASM parity or network co-op. Human listening, physical-device performance, material-specific transmission, reflections, diffraction and missing companion assets remain separate work.
