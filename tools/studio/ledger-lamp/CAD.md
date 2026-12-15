# Ledger lamp clearance drawing

The offline drawing reads the articulated **Construct GLB** before mesh merging. It writes editable millimetre geometry at full size with an A2 sheet at 1:2. This is a placement check for Old Town. No CAD dependency runs in the browser.

## Rebuild

Use Python 3.12 with NumPy 2.3.5, ezdxf 1.4.5 and Matplotlib 3.10.8. The reviewed [OmniCAD source](https://github.com/Haruhi764/OmniCAD-Skill/tree/f717b5b64c79ae8d09d4aa793aac70e9698e6696) is pinned below. If needed, prepare an isolated environment once.

```sh
work=$(mktemp -d)
python3 -m venv "$work/venv"
. "$work/venv/bin/activate"
python -m pip install numpy==2.3.5 ezdxf==1.4.5 matplotlib==3.10.8 \
  'omnicad-skill @ git+https://github.com/Haruhi764/OmniCAD-Skill.git@f717b5b64c79ae8d09d4aa793aac70e9698e6696'
```

From the repository root, first verify the current desk geometry with Node, then generate the drawing in a fresh output directory. Both steps run offline. For a local OmniCAD checkout, set `PYTHONPATH=/path/to/OmniCAD-Skill/src` and use a Python environment with the three pinned dependencies.

```sh
node tools/test_vellara_books.cjs
out=$(mktemp -d)/drawing
python tools/studio/ledger-lamp/drawing.py /path/to/lamp.glb "$out"
python -m omnicad audit "$out/manifest.json" "$out/lamp.dxf"
python -m omnicad oqa --mode light --domain mechanical --job "$out/manifest.json" "$out/lamp.dxf"
```

Inspect `review.png` at sheet scale and zoom in on the chain, tilt, and book gap. Edit a copy of `lamp.dxf` with its OMNICAD IDs intact. Re-run the last two commands with the edited file. Keep the original manifest for comparison. A deliberate shape change needs a new source export and a separate review of the limits.

## What is checked

* The [Harp Gallery listing](https://www.harpgallery.com/p/emeralite-office-or-library-antique-banker-lamp-green-glass-shade/39110) supplies the 381 mm height and 228.6 mm shade width. The 145 mm base is an adaptation of the 203.2 mm reference foot. The glass depth, hinge position and travel are game design choices.
* The script measures the GLB vertices and reads the X-axis animation. It checks the full sweep by evaluating each moving vertex at both endpoints and any intervening height or depth extremum. The shelf lip is conservatively extended over the entire shade. Minimum vertical clearance is 142.65 mm rounded, compared with 147 mm at rest.
* Centre the base 311 mm left of counter centre, 176 mm from the rear. The plan allows 6.5 mm to the worst book run and 35.5 mm to the approved ledger envelope. The Node test measures the assembled vertices from `src/environment/vellara-ledger.js`. The bevelled board reaches 201 mm from centre, leaving 37.5 mm to the base. The printed sheet clears by 43.9 mm. Its crest rises 42.375 mm above the desk, leaving at least 246.89 mm of vertical clearance over the full lamp tilt. Recheck the drawing constants against the test if the room changes.
* The elevations use projected part envelopes, preserving turned profiles at ring heights. The cropped plan shows stock limits. The script reopens the DXF and compares all ten native dimensions to the underlying entities. A separate copy moves only the foot 10 mm towards the books. The label remains 6.5 mm, while measurement detects 3.5 mm of overlap and OmniCAD flags the centre.
* `oqa.json` records the four automated OQA Light checks. `evidence.json` contains source and drawing hashes, builder fingerprints, geometric readback, the audit, requirement mapping and the failed-edit control. Compare measurements across builds because timestamps and DXF handles may change. The check covers the authored placement and pose range, with no manufacturing or native DWG certification.
