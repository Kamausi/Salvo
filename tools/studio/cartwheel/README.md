# Vellara cartwheel

The stock pattern has twelve oak spokes. The 800 mm iron tyre sits on the paving, 400 mm below the axle. Both ends of the spoke meet solid material. Its inner end enters the hub at a radius of 60 mm and its outer end reaches the centreline of the wooden rim at 334 mm. The metal cap sits 78.5 mm outside the axle centre.

## Change the design

Open `Wheelwright.html` from the exhibit ZIP. Drag or use the arrow keys to inspect the wheel. Scroll or press **+** and **−** to zoom. Try four, eight, twelve or sixteen spokes. Each choice offers a textured GLB and the Python program that describes it. The viewer renders the actual exported GLB in studio lighting. Only the twelve-spoke design is used on the street.

With Python 3.11 or later, run these commands from the extracted folder. The basic geometry and solid colours need only the standard library. The textured version uses the three local JPEG maps supplied with the exhibit.

```sh
python3 build.py stock.glb
python3 build.py study.glb --spokes 16 --textures textures
```

Edit `return wheel(12)` in `wheel.py` to change the default. To use a program downloaded from the viewer, save it as `wheel.py` beside `build.py` in a separate working folder. The `--spokes` switch overrides the default. Four through sixteen leave clearance between the staves outside the hub. Print studies and exports leave the four carts, collision shapes, light bake and match logic in Classic alone.

## Reproduce from the repository

```sh
node tools/studio/cartwheel/measure.cjs
node tools/studio/cartwheel/check.cjs
python3 tools/studio/cartwheel/exhibit.py dist/Wheelwright.zip
```

The first command runs Classic’s own cart builder against the four placements from the WebAssembly map and reads the matrices before batching. The second regenerates three models twice and opens the binary files with Classic’s Three.js r187 GLTFLoader. It tests winding, spacing, vertex normals, dimensions, triangle counts and reproducibility. The stock check requires a unique match for each of 618 positions within 20 µm. Three.js nudges its up axis when it points exactly along a vertical spoke. This accounts for the measured 13.79 µm maximum difference from the analytic model.

The exhibit builder requires ImageMagick. It makes 512-pixel JPEG versions of the in-game oak, OpenGL normal and roughness maps for portability in core glTF 2.0. The source textures stay at 1024 pixels. Classic uses its own batched timber and metal materials. Separate GLB parts retain names for reworking the assembly.

## Provenance

The geometry is original SALVO work measured from `src/environment/piazza.js`. The editable approach follows [Code Any Shape](https://dyfcalid.github.io/code-any-shape/) and its [GeoFunc 1.0 vocabulary](https://github.com/dyfcalid/code-any-shape/blob/b521f486e72572512efc164ecaa60268fd5bb3ed/geofunc/docs/api.md). Its [CAS-600K dataset](https://huggingface.co/datasets/Dyfcalid/CAS-600K) has [source-specific terms](https://huggingface.co/datasets/Dyfcalid/CAS-600K/blob/main/LICENSE.md). No dataset models, generated programs, model weights or Blender installation are used.

`wheel.py` describes the wheel in XY with the axle pointing along +Z. Our exporter preserves those axes so the wheel stands vertically in Y-up Classic. It supplies exactly the four operations used here. Official GeoFunc execution in Blender 5.0.1 has not been verified. Only run the trusted local source. The exporter executes Python in the current process and offers no sandbox.

The viewer embeds Three.js r187 and GLTFLoader under the MIT licence. The source repository and the exhibit both carry the Three.js notice.
