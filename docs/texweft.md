# TexWeft mask exchange

The [offline bridge](../tools/studio/texweft.py) checks a Blender material against the published TexWeft `studio.handoff` recipe. Use it to prepare a Windows artist's inputs, compare a returned delivery or test the channel conversion locally. Nothing is uploaded. The game keeps its original material and has no TexWeft dependency.

## Run the reference check

Use Python 3.11 or later with Pillow and WebP support, Node 22.2 or later, and ImageMagick 7 (`magick` on PATH). Use a new output directory for each run.

```sh
python3 tools/studio/texweft.py /tmp/salvo-reference
python3 tools/studio/texweft_test.py -v
```

The default source is the [Old Town brass weight](../src/assets/props/vellara/weight_arm.webp). The bridge checks its hash against the [Blender cook manifest](../src/assets/props/vellara/brass.json). To check a different surface, pass `--source path/to/asset_arm.webp` or an RGB8 PNG. Supply 256 × 256 linear data in ORM order with a name made of letters, numbers, underscores and hyphens. The bridge rejects other sizes to avoid resampling masks.

| Salvo ORM source | Artist PNG | Published Unity HDRP 17 mask |
| --- | --- | --- |
| Red, occlusion | `weight_AO.png` | Green |
| Green, roughness | `weight_Roughness.png` | Alpha, 255 minus roughness |
| Blue, metalness | `weight_Metallic.png` | Red |
| Constant 255 | None | Blue, full detail |

The local reference TIFF uses straight data alpha. The bridge reads it back, checks every channel, then runs [Salvo’s material packer](../tools/studio/material.cjs) on the decoded scalar planes. It compares `gltf/orm.png` with the original pixels. Only a successful run writes `comparison.json` with file hashes and error counts.

**Recorded check.** For source SHA-256 `cd500616b79a835b56ea1bb744d059b98fe4f45f56ef44d950d765caf5d21327`, the local reference matched all 65,536 pixels across three channels. Maximum absolute error was zero. This tests the exported material data. The Windows application and Unity importer were not run.

## Verify an artist's delivery

1. An artist with their own licensed copy of TexWeft can import the output folder's `studio.texweft-spec` and the PNGs in `inputs/`. Keep the original files and use the same Python and Pillow installation for both checks. PNG encoder differences can change source hashes.
2. In TexWeft run preflight, deliver the material and save the JSON QA report. Keep the original delivery manifest and TIFF together.
3. Verify the return against the same source. Supply the folder that contains `manifest.json` and `weight_Mask.tif`. For other materials repeat the original `--source` argument.

```sh
python3 tools/studio/texweft.py /tmp/salvo-return \
  --delivery /tmp/artist/Maps/weight --report /tmp/artist/report.json
```

The verifier checks the selected row of a schema 3 report, the exact schema 2 manifest hash, the specification, source roles and hashes, and the output digest. An unrelated blocked material does not disqualify a valid delivery. Only an 8-bit RGBA TIFF with unassociated alpha and byte-exact channel values passes. Hashes establish file consistency. They cannot verify who created the files. The return test uses a synthetic receipt, since the publisher provides no matching source images or TIFF for the example report.

## Provenance and licence

The [three example files](../tools/studio/texweft/) come from [JulietteMilo/TexWeft, commit bbbe0d0](https://github.com/JulietteMilo/TexWeft/tree/bbbe0d019be2a3ca2f7af492f98181cd7873f6b5/examples). The original paths are `studio.texweft-spec`, `delivery-manifest/manifest.json` and `qa-report/report.json`. Preserve their bytes when copying. The regression checks the real Ceramic 12 receipt and rejects the blocked Broken row.

© 2026 Zerania Labs. The [published licence](https://github.com/JulietteMilo/TexWeft/blob/bbbe0d019be2a3ca2f7af492f98181cd7873f6b5/LICENSE.md) permits copying and adapting the example files. TexWeft itself is proprietary Windows software. No executable, application source or licence to run it is included.
