# Little Square ledger lamp

[lamp.json](lamp.json) describes an original banker's lamp in metres. The origin is the
centre of the felt foot, Y is up and the reader stands on the +Z side. The gallery
[dimension record](dossier/harp.txt) gives a 228.6 mm shade and a 381 mm height at
rest. We narrowed the foot to 145 mm to clear the books, and offset the shade 175 mm
toward the open ledger. The scene records which dimensions are inferred.

## Rebuild and check

Run from the Salvo root with Python 3.10+ and Node 24. Prepare a local copy of
[Construct 1.4.0](https://github.com/rtmandreyev/construct/tree/e94b1ff95b9a028a8dcf1cb06a984d2e4cc2e2aa)
(Apache-2.0) once. Salvo ships the cooked geometry. The build tool stays offline
after checkout.

```sh
work=$(mktemp -d)
git clone https://github.com/rtmandreyev/construct "$work/construct"
git -C "$work/construct" checkout --detach e94b1ff95b9a028a8dcf1cb06a984d2e4cc2e2aa
python3 tools/studio/ledger-lamp/export_lamp.py --construct "$work/construct" --out "$work/lamp.glb"
python3 tools/studio/ledger-lamp/cook_lamp.py --construct "$work/construct" --check
node tools/test_vellara_books.cjs
```

The exporter checks the Construct source digest, fit and shell audit, all 15 part
names and the three synchronized hinge tracks. The standalone GLB retains the
working hinge for inspection and [drawing checks](CAD.md). The reference export
on Python 3.12 has SHA-256
`51e06529cdc7f488e8eb828600a9cea8b4936f40aa1808342d22380af88c8622`.

The cooker exports a fresh GLB, then samples the end of the `open` clip with
Salvo's Three.js loader and animation mixer. The glass, opal diffuser and socket
turn together by −15°. It flattens the transforms into six material streams
sharing the same foot origin. The Classic map uses this fixed pose and batches
all 5,404 triangles with the cabinet's destruction ID.

Omit `--check` to regenerate `src/assets/props/vellara/ledger-*.bin`. Keep the
finish tints in [lamp.materials.json](lamp.materials.json) and `ledgerLampParts`
in `src/environment/props.js` in sync. The fixture checks the streams, tilt,
room reflection assignment, ownership and clearances on the actual counter.

## Paper and paint

The desk uses two curved page meshes over stitched signatures. The print dealer's case uses four quadrants of one illustrated cover sheet. Both book stacks share the existing binding atlas. The last square texture supplies the chalk mottling on Old Town's lower walls. The arrow and order slips are drawn by [the letterpress routine](../../../src/environment/vellara-bookseller.js).

The four square inputs are original image-generated SALVO art, 1254 × 1254 pixels each. The handwriting, the April 1917 accounts and the local addresses are fictional. The separate two-view concept is a reference only. Its pixels never enter the scene.

With the original masters in one directory, run the following from the repository root. Use the [full verifier](../../../docs/old-town-textures.md) for the complete district or to detect swapped inputs.

```sh
masters=../old-town-originals
sh tools/studio/ledger-lamp/paper.sh "$masters/ledger-left.png" "$masters/ledger-right.png" \
  "$masters/covers.png" "$masters/distemper.png"
node tools/test_vellara_pages.cjs
node tools/test_vellara_books.cjs
node tools/test_vellara_ledger_light.cjs
node tools/test_vellara_returns.cjs
```

The 2048 × 1024 ledger stores two square 1024-pixel layers side by side. The illustrated covers and distemper each use one 1024-pixel square. The artwork can be reviewed in the repository without the originals. The following hashes are for the reference cook with ImageMagick 7.1.1-43 and libwebp 1.5.0.

```text
e9b8fe318cdb5893e2c208baaac1d0c08339e4a9a6bc662e32851cb31e3477df  covers.png
c91ecf7fe8c5de70715399dc3cd40e63c765aac8de3d490f4770431a6a472d19  distemper.png
bc77420acdcedcbb914dba6bea01fd4128bcb7f02c76632ca7fde09871dba0e5  ledger-left.png
46f024b653fcbeb8099ab671ce7df729bfbf4c82680a82fe84c36ea5414960ed  ledger-right.png
7dcab7e52d1e6c20359d9bcb0a20c17de1022ba164a1c5027974ed3f3ed0d636  target.png

75b7961048dbea358ed722ac311cbd298eef8acb2bfd2a023e36da18401f3f26  accounts.webp
cf5e4ec6cb4d6d3525cc2f31abb4cc261d57229cac7ea68a65ee83c1c962732a  bookseller.webp
ba991dcefaca6f0565095fd2fa92c45fe3c097c0d35156cc3858fce83ab7c5b6  distemper.webp
```
