# Pier 07 asset record

All packaged runtime dependencies are local. Check the asset inputs with `python3 tests/assets.py`. Run these commands in the Pier 07 directory.

## Image sources

- `references/target.png` is the original generated look target. The game never reads it. It sets the composition, material palette and atmosphere.
- `assets/harbor.png` and `assets/paving.png` are original image-generated texture sources created for this district. The committed pixels are the canonical inputs. Image generation itself is stochastic.
- `src/surfaces.mjs` extracts a 3×3 material grid and a tenth paving layer, blends tile boundaries, estimates relief gradients and roughness, and uploads mipmapped arrays. It decodes albedo in the shader. The height and normal channels are estimates derived from color. They are not calibrated scans.
- `docs/stills/first-light.jpg` is an archival early render. Re-running `python3 tools/stills.py` refreshes the ten unoccupied eye-height views. The gameplay still comes from frame zero of the recorded match. It predates the additional pendant lights and the revised hills. `quay-before.jpg` and `loading-before.jpg` preserve earlier renders of the same views. `loading.jpg` comes from `lane-3.jpg` in the separate 60-degree sweep.

## Operator

The source is the user's SALVO Sunbreak package. Nightshade is one rigged mesh reused with uniform variations. Its packed channels and JPEG maps are taken directly from the existing model. The browser reconstructs the skeleton and uses parent-relative animation derived from the supplied chest-relative arm tracks. No external character pack is fetched. The upstream source assets retain their original rights and terms.

| Original input | SHA-256 |
| --- | --- |
| operator-4.js | `1c72fcba84e3e14534fc855846b1d7ead322900af8afea7a70243eb798b3072c` |
| index.html in Sunbreak | `a82631c29efd5d7c3092212f30480ba6f2febe751d7d3afa751bac927b3e9c3c` |

`node tools/import-operator.mjs` reproduces the animation in `assets/operator-rig.json` from the retained skeleton and source clip in `references/nightshade.json`. Add `--check` to compare instead of rewriting. Passing a directory containing the original Sunbreak pair imports the raw channels, texture maps and clip again. The importer reads JSON segments without executing the original scripts.

The equipment model is original procedural game art. The movement events, environment sounds and score use synthesized audio.

## Renderer

Three.js [r187](https://github.com/mrdoob/three.js/releases/tag/r187) is vendored in `vendor/`. Its MIT notice is in `vendor/THREE-LICENSE` and in the HTML export. The environment, capture pipeline, C++ tracer and GLSL are project source.

For a byte-level check, install `three@0.187.0` and `esbuild@0.25.12` in a separate directory and set `DEPS` to its absolute `node_modules` path. The published package supplies unminified ES modules. Keep the core import and re-export on one shared module when minifying. This recipe writes only to a temporary directory.

```sh
set -eu
out=$(mktemp -d)
for part in core module; do
  sed "s|'\./three.core.js'|'./three.core.min.js'|g" "$DEPS/three/build/three.$part.js" |
    "$DEPS/.bin/esbuild" --minify --format=esm --legal-comments=inline > "$out/three.$part.min.js"
  cmp "$out/three.$part.min.js" "vendor/three.$part.min.js"
done
cmp "$DEPS/three/LICENSE" vendor/THREE-LICENSE
```

## Updating checksums

After deliberate regeneration and visual inspection, run the following on a host providing sha256sum.

```sh
sha256sum assets/* vendor/* references/* > assets.sha256
bash tools/check.sh
```

The recorded bake duration varies with CPU and load. The source scene digest in `assets/scene.json` covers exactly the triangles exported to the lighting tool. Distant scenery and cosmetic scatter have no effect on that digest.
