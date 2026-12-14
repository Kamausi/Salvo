# Old Town masonry from DetailKit

The Old Town room builder places a fired-clay remnant on each of the eight rubble patches below exposed brickwork. Three wider patches include five loose chips each. The other 18 piles keep their existing lime and stone fragments. The wall scar belongs to the damaged wall. The debris belongs to the supporting floor, so removing the wall leaves the rubble in place and losing an upper floor takes the rubble with it.

## Source and terms

* [DetailKit v1.0.0](https://github.com/LucasQ520/DetailKit/tree/99a9a6b5c2156094492b77c0064fae8eb05677d8/extension/assets/starter) by DetailKit contributors provides the **Broken Brick** and **Brick and Chips** mesh assets under [CC0-1.0](https://github.com/LucasQ520/DetailKit/blob/99a9a6b5c2156094492b77c0064fae8eb05677d8/extension/assets/starter/ASSET-LICENSE.md).
* The [cooked manifest](../src/assets/props/vellara/detailkit.json) records both source IDs, the library digest, placement bounds in metres and output hashes.
* The importer uses Blender's native library reader. The separate GPL-3.0-or-later extension requires Blender 4.5 or newer. Its code and generators are outside the game and this build process.

## Reproduce

Run these offline checks from the repository root with Python 3.10+ and Node. They use the committed meshes.

```sh
python3 tools/studio/detailkit.py check
node tools/test_vellara_household.cjs
```

To reproduce the meshes, save the pinned [starter library](https://raw.githubusercontent.com/LucasQ520/DetailKit/99a9a6b5c2156094492b77c0064fae8eb05677d8/extension/assets/starter/native/DetailKit-Starter.blend) outside the checkout. The following commands assume it is in the parent directory. Blender 4.3.2 on Linux produced the reference bytes. Set `BLENDER` to select another executable.

```sh
python3 tools/studio/detailkit.py verify --library ../DetailKit-Starter.blend
```

The command verifies SHA-256 before opening the library in a disposable offline Blender scene with automatic script execution disabled. It rewelds the fracture seam, adds a 2.4 mm bevel to long sharp edges, seats each connected component independently and creates box-projected UVs. The game uses its existing mineral texture, contact shading and floor batch. No additional material pass, collision proxy or downloaded runtime file is required.

Use `build` in place of `verify` only to replace the two meshes and manifest after an intentional recipe change. Repeat both offline checks. Inspect the fired-clay edge in room 19 and the small cluster in room 5 with the existing capture tool.

```sh
python3 tools/test_environments.py --source --map vellara --tier 3 --fov 63 \
  --view 10.33 1.89 11.53 .067 1.89 --view 17.84 -21.67 17.84 .067 -20.47 \
  --out ../old-town-bricks
```

## Rain at the threshold

The [starter decal artwork](https://github.com/LucasQ520/DetailKit/tree/adc11a9ee81156b11ce890cf0db8a7b491633bb9/extension/decals/starter) has a separate revision and CC0 licence. Download `detail_wet_sole_print.png` and `ARTWORK-LICENSE.txt` from that directory to `../starter`. The [mask recipe](../tools/studio/damp.cjs) validates both hashes, then packs tread and moisture into a 512 × 2048 linear, lossless WebP. It samples the original 208 × 418 tread artwork at texel centres and evaluates contact pressure over the 42 cm strip. The [manifest](../src/assets/props/vellara/damp.json) includes the source notice.

```sh
work=$(mktemp -d)
node tools/studio/damp.cjs ../starter "$work"
cmp "$work/damp.webp" src/assets/props/vellara/damp.webp
node tools/test_vellara_damp.cjs
python3 tools/test_environments.py --source --map vellara --tier 3 --rain --portals \
  --width 1920 --height 1080 --fov 53 --out "$work/wet" \
  --view -10 10.96 -10 .065 9.90 --view -8.5 .95 -8.5 .04 2.0
```

The decoder uses ImageMagick with WebP support. Walk from the shop entrance toward the light and check the floor at a grazing angle. The marks change roughness, color and reflected light in the existing tile material. They are authored traces of past traffic, visible in rain at nine doorways. The shader reuses the street reflection pass. The dry version has no tread sampler.
