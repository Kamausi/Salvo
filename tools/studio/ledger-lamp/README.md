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
