# Vellara plane trees

The London plane leaf in `plane.png` is an original image-generated texture.
The game embeds one 512 × 512 WebP packed from the 1254 × 1254 original.
The PNG stays in the art directory so the build runs offline.

Reproduce the texture from the repository root with ImageMagick and libwebp.

```sh
python3 tools/environment_assets.py --repack-foliage
node tools/test_vellara_trees.cjs
```

The crowns retain the seeded interior sprays. Each outer blade is folded
around a central vein and pinned to a branch tip by its stem. The same
texture and cutoff drive the sun shadow. Inspect the crown against both clock
faces and from under the eastern arcade whenever changing the leaf or the
position of a branch. The geometry test conservatively treats every cutout
as opaque. The browser review also checks the shadow material bindings.
