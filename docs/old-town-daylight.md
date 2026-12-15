# Daylight in Old Town

A damaged room can lose its roof, a large deck, and a narrow landing at different times. The original diffuse bake held the colour of the intact ceiling even when an entire floor opened to the sky. The renderer now keeps the daylight through that opening separate from direct sunlight and live shadows.

## Reproduce the lighting

Use the same dry, high-quality export for all three states. Run from the repository root with Chromium, Playwright, a C++17 compiler, Python and Node. The two bakes update only Vellara when run as shown. `--source` on the capture command loads the current source tree directly.

```sh
work=$(mktemp -d)
python3 tools/test_environments.py --source --map vellara --tier 3 \
  --width 960 --height 540 --export-light --out "$work/scene"
python3 tools/bake_environments.py --maps vellara --source "$work/scene" --threads 3
python3 tools/bake_vellara_daylight.py --source "$work/scene" --threads 3
python3 tools/bake_vellara_daylight.py --check-source "$work/scene"
python3 tools/bundle.py
```

The [exporter](../tools/export_lighting.js) writes the scene, sky and a parallel list of triangle indices. Each list follows the actual roof, floor and landing IDs. It includes the small emitter patches that stand in for ceiling fittings. The [baker](../tools/bake_vellara_daylight.py) removes those rows before running the same [Pier 07 path tracer](../modes/pier-07/tools/bake.cpp). The intact export stays byte-identical. Each state has 16,384 ground receivers, 4,096 district probes and 1,024 tower probes at 768 samples and five bounces. The [manifest](../src/assets/environment/lighting/daylight/daylight.json) records both alternate fields and the hash of the ownership data.

| Reference field | Static shell | Primary paths |
| --- | --- | ---: |
| Original | Roof and decks present | 16,515,072 |
| `roof.rgba` | Roof removed, decks present | 16,515,072 |
| `open.rgba` | Roof, decks and landings removed | 16,515,072 |

### Shop and stair lights

The two spring houses have low lights beside the stair cupboards. Check both the cabinet doors and the bottles below the shade. The light follows the supporting step when a flight fails. Cabinet and wall lights follow their own panels. The local light across the stock disappears as soon as its support goes. The small diffuse contribution in the static field remains.

Compare the 22 paired triangles in the scene file with the 22 light positions used by the renderer. Each pair must face down and cover its own fitting. The test also removes and restores room parts.

```sh
node tools/test_vellara_bench.cjs "$work/scene/vellara.scene"
```

### Bookshop task light

At the East Little Square desk, the exporter keeps the 104 triangles of the tilted opal lens. Its 26 downward faces emit over 0.02732 m². The rim and back absorb light. This exception matters because a normal size cutoff would remove the entire light. The [lamp test](../tools/test_vellara_ledger_light.cjs) checks area, tilt, hidden geometry and deck ownership. The district bake captures the diffuse bounce. A separate three-strip approximation adds the local pool of light across the worktop and paper vertices. The counter, lamp and pool share the same destruction ID. Removing the cabinet removes the local pool. The small, indirect lamp contribution in the district bake persists until the level resets.

## At runtime

The [controller](../src/environment/daylight/sky.js) uses room coordinates and current native part IDs. The first roof loss saves the original atlas. Each room reads from fixed reference data, so reversing a change restores the original bytes without cumulative rounding. The shader samples the existing RGBA8 texture, including the directional component. Validity weights do not change.

With a partial opening, each receiver tests 32 cosine-weighted directions. The two limiting visibility counts are cached per lot. If an intermediate floor still intersects a direction, it blocks that sample. Above a deck, upward rays may see exactly the same sky before and after the floor falls. The colour of the bounce at these probes follows the fraction of deck area lost below them. The same cached fields serve clear and rainy weather with the usual in-game weather weighting.

The WebGPU kernel runs when available. A local Rust WebAssembly kernel handles unsupported browsers, adapter startup and device loss. Both use integer centimetres and the same quantised directions. Late GPU results are ignored after a newer change or a restart. Updates run on structural changes. No computation runs per rendered frame.

## Check the result

```sh
python3 tools/bake_vellara_daylight.py
node tools/test_vellara_daylight_kernel.cjs
node tools/test_vellara_daylight.cjs
python3 tools/test_daylight_gpu.py
```

The Node tests cover all 22 buildings, Holdout slot shifts, dry and wet lighting, replacement of a floor by another with an unchanged count, stale results, device loss and a map switch. The headless Chromium test checks the real compute dispatch against the Rust output on SwiftShader. It measures software correctness only. Rebuild the embedded kernel offline with Rust 1.85.1 and the `wasm32-unknown-unknown` standard library installed.

```sh
python3 tools/studio/daylight.py --check
# After intentional kernel or direction changes
python3 tools/studio/daylight.py --write
python3 tools/bundle.py
```

## Limits

These are whole-district lighting references applied to the receivers inside a changed lot. Individual walls, temporarily falling fragments, moved furniture and new rubble do not trigger a new path trace. The 1.875 m district spacing allows some interpolation across adjoining walls. The local tower volumes use finer sampling. This system handles diffuse skylight only. The existing WebGL 2 renderer keeps its live sunlight, reflections, fog and HDR post-processing.
