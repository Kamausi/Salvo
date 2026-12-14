# TexWeft mask exchange

The [offline bridge](../tools/studio/texweft.py) checks a Blender material against the published TexWeft `studio.handoff` recipe. Use it to prepare a Windows artist's inputs, compare a returned delivery or test the channel conversion locally. Nothing is uploaded. The game keeps its original material and has no TexWeft dependency.

## Run the reference check

Use Python 3.11 or later with Pillow and WebP support, Node 22.2 or later, and ImageMagick 7 (`magick` on PATH). Use a new output directory for each run.

```sh
python3 tools/studio/texweft.py /tmp/salvo-reference
python3 tools/studio/texweft_test.py -v
```

The default source is the [Old Town brass weight](../src/assets/props/vellara/weight_arm.webp). To check the balance pan, add `--source src/assets/props/vellara/pan_arm.webp`. The bridge checks each of these assets against the [Blender cook manifest](../src/assets/props/vellara/brass.json). Other RGB8 PNG or WebP surfaces must supply linear ORM data at 256 × 256, 512 × 512 or 1024 × 512. Use filenames containing letters, numbers, underscores and hyphens.

The published recipe specifies 256 × 256. The bridge sends one material for a source of that size. Larger bakes are split into exact 256 × 256 crops, four for the weight and eight for the pan. Tile indices start at the top left with `x0_y0` and increase rightwards and downwards. Each tile has three input planes. The verifier checks each return and rejoins the masks at their original pixel offsets without resampling.

| Salvo ORM source | Artist PNG | Published Unity HDRP 17 mask |
| --- | --- | --- |
| Red, occlusion | `weight_x0_y0_AO.png` | Green |
| Green, roughness | `weight_x0_y0_Roughness.png` | Alpha, 255 minus roughness |
| Blue, metalness | `weight_x0_y0_Metallic.png` | Red |
| Constant 255 | None | Blue, full detail |

The local reference TIFF uses straight data alpha. The bridge reads it back, checks every channel, then runs [Salvo’s material packer](../tools/studio/material.cjs) on the decoded scalar planes. It compares `gltf/orm.png` with the original pixels. Only a successful run writes `comparison.json` with file hashes and error counts.

**Recorded checks**

| Source | SHA-256 | Pixels compared | Maximum channel error |
| --- | --- | ---: | ---: |
| Weight | `fbd0c82b57aa79c73af81b270b1780bffff92fc7bc3ac5c2b19aca57a90dd37a` | 262,144 | 0 |
| Pan | `0a1432f3cdf83f28b6a4806d03f679f2b469a4ee4c1bddfa2d86194830f6edcb` | 524,288 | 0 |

This tests the exported material data. The Windows application and Unity importer were not run.

## Verify an artist's delivery

1. An artist with their own licensed copy of TexWeft can import the output folder's `studio.texweft-spec` and the PNGs in `inputs/`. Keep the original files and use the same Python and Pillow installation for both checks. PNG encoder differences can change source hashes.
2. In TexWeft run preflight, deliver all tiles and save the JSON QA report. Keep each delivery manifest and TIFF together in its original folder.
3. Verify the return against the same source. For the weight, supply the parent `Maps` directory containing `weight_x0_y0/manifest.json`, `weight_x0_y0/weight_x0_y0_Mask.tif` and the three sibling tile directories. A 256 × 256 source still takes its own `Maps/<material>` directory. Repeat any original `--source` argument.

```sh
python3 tools/studio/texweft.py /tmp/salvo-return \
  --delivery /tmp/artist/Maps --report /tmp/artist/report.json
```

The verifier checks the selected row of a schema 3 report, the exact schema 2 manifest hash, the specification, source roles and hashes, and the output digest. An unrelated blocked material does not disqualify a valid delivery. Only an 8-bit RGBA TIFF with unassociated alpha and byte-exact channel values passes. Hashes establish file consistency. They cannot verify who created the files. The return test uses a synthetic receipt, since the publisher provides no matching source images or TIFF for the example report.

## Provenance and licence

The [three example files](../tools/studio/texweft/) come from [JulietteMilo/TexWeft, commit bbbe0d0](https://github.com/JulietteMilo/TexWeft/tree/bbbe0d019be2a3ca2f7af492f98181cd7873f6b5/examples). The original paths are `studio.texweft-spec`, `delivery-manifest/manifest.json` and `qa-report/report.json`. Preserve their bytes when copying. The regression checks the real Ceramic 12 receipt and rejects the blocked Broken row.

© 2026 Zerania Labs. The [published licence](https://github.com/JulietteMilo/TexWeft/blob/bbbe0d019be2a3ca2f7af492f98181cd7873f6b5/LICENSE.md) permits copying and adapting the example files. TexWeft itself is proprietary Windows software. No executable, application source or licence to run it is included.
