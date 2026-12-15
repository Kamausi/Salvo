# SALVO studio tools

**Vellara Old Town.** Keep Three.js and Rapier in the game, Sculta and MCP for Blender in the art tools and Playwright in tests. Both standalone HTML builds must run a local match offline without authoring tools.

## Three selected projects

| Upstream | Role and evidence | How to verify |
| --- | --- | --- |
| 1. [Three.js](https://github.com/mrdoob/three.js) | [Classic](../src/index.html) and [Sublevel Five](../src/modes/sublevel-five/index.html) embed [r187](../src/vendor/three-r187.js). [Pier 07](../modes/pier-07/src/engine.mjs) imports the [same revision](../modes/pier-07/vendor/three.module.min.js) as ES modules. | Check the [renderer contracts](#renderer-compatibility), [test offline launch](../tools/test_pier_launch.py) and [compare eye-height views](map-reviews.md). |
| 2. [Rapier JS](https://github.com/dimforge/rapier.js) | The original repository is archived. [dimforge/rapier](https://github.com/dimforge/rapier) now supplies [`@dimforge/rapier3d-compat` 0.21.0](../licenses/Rapier-PROVENANCE.json). Rapier drives [local debris](../src/environment/destruction.js). The native simulation owns movement, damage and solid cover. | [Verify the bundle and license](../tools/vendor_rapier.py). [Test all 22 Old Town buildings](../tools/test_vellara_collapse.cjs) for support loss, glass, cover and local replay consistency. |
| 3. [MCP for Blender](https://github.com/ahujasid/mcp-for-blender) | Optional prop authoring. [Studio dependencies](../tools/studio/pyproject.toml) pin `mcp-for-blender` 2.5.3 and `mcp` 1.29.0. Use an isolated Blender 4.3.2 instance. The [scene driver](../tools/studio/scene.py) clears the scene and runs Python. | Check versions against the [lockfile](../tools/studio/uv.lock). Compare the [Vellara pitcher](../tools/studio/ewer.py) mesh and UVs from direct and MCP runs, then inspect it at player height. |

## Other projects reviewed

| Upstream | Decision for this pass |
| --- | --- |
| 4. [Codex](https://github.com/openai/codex) | Keep using the existing development session. A second CLI installation adds no asset or runtime capability. |
| 5. [OpenAI plugins](https://github.com/openai/plugins) | Defer. Local authoring needs one Blender connection. No additional integration is required. |
| 6. [OpenAI skills](https://github.com/openai/skills) | Skip the deprecated catalog. Use the repository’s [capture and comparison procedure](visual-targets/README.md). |
| 7. [React Three Fiber](https://github.com/pmndrs/react-three-fiber) | Defer. [Classic](../src/game.js) already owns the scene lifecycle and frame loop. Adding a React renderer would change both. |
| 8. [Drei](https://github.com/pmndrs/drei) | Defer the Fiber helpers. [Room construction](../src/environment/stairs.js) already shares placement data with the native layout. |
| 9. [PlayCanvas](https://github.com/playcanvas/engine) | Skip a second engine and asset loader. Preserve offline packaging and the current material pipeline. |
| 10. [Babylon.js](https://github.com/BabylonJS/Babylon.js) | Skip a renderer migration. The existing lightmaps, shadow hooks and geometry batches depend on Three.js. |
| 11. [Godot](https://github.com/godotengine/godot) | Defer. Its scene and web export workflow would require a separate port of the playable map. |
| 12. [Phaser](https://github.com/phaserjs/phaser) | Skip. Old Town needs 3D interiors and surface detail. A 2D game loop would duplicate input and scene management. |
| 13. [PixiJS](https://github.com/pixijs/pixijs) | Defer. The current HTML and canvas HUD already overlays gameplay without a second renderer. |
| 14. [Postprocessing](https://github.com/pmndrs/postprocessing) | Defer. Compare [Classic effects](../RENDER-EFFECTS.md) and [Pier’s post stack](../modes/pier-07/src/post.mjs) before adding another compositor or render targets. |
| 15. [UIKit](https://github.com/pmndrs/uikit) | Skip a 3D UI layer. The [front end](../src/styles/front-end.css) uses HTML and CSS. In-world signs belong to the environment. |
| 16. [Colyseus](https://github.com/colyseus/colyseus) | Defer. The existing host controls online collision and replay compatibility. Adding a room server would not synchronize local structural changes. |
| 17. [Tone.js](https://github.com/Tonejs/Tone.js) | Defer. [World audio](../WORLD-AUDIO.md) already handles environmental voices and mixing. No sequencer change is needed. |
| 18. [ZzFX](https://github.com/KilledByAPixel/ZzFX) | Skip a second synthesizer. Review glass and debris cues through the [existing acoustic scene](../ACOUSTIC-SCENE.md). |
| 19. [Playwright](https://github.com/microsoft/playwright) | Keep the existing Python integration for [map captures and portal checks](../tools/test_environments.py). No duplicate Node runner or player dependency. |
| 20. [Zustand](https://github.com/pmndrs/zustand) | Defer. Introducing another state store would duplicate match and replay state without addressing environment quality. |

Revisit a deferred project when a reproducible map or workflow problem needs it. Compare the same route before and after, including the offline build, and record visual and timing evidence separately.

## Building the Old Town rooms

The room pass uses the Classic floor plan, existing material batches and the same damage ownership records as the shell. Preserve the following order when adding a room.

1. Reserve the actual stair turns, openings and walkable decks in [the room planner](../src/environment/vellara-household.js). Attach the lamp, conduit, clamps and switch to the same surviving panel.
2. Use the existing cabinet footprint for a [table and chairs](../src/environment/vellara-supper.js). Seat dishes and food on the tabletop. Put [civilian travel cases](../src/environment/vellara-baggage.js) against a clear wall. The cellar date alone cannot date every possession in town.
3. Align the rug's wear path to traffic. Bind [broken plaster](../src/environment/vellara-damage.js) to the wall and loose stone to the surface below it. Check the room again after losing a floor.
4. Run [material checks and the eye-height capture](visual-targets/README.md#old-town-household-review). The [surface manifest](../src/assets/props/vellara/household.json) records the three original sRGB sheets. The tool checks the WebP container, cell dimensions, alpha requirement, runtime links and content hashes. The build consumes the checked-in sheets offline.

### Old Town produce

[Infinigen](https://github.com/princeton-vl/infinigen) generates the apple skins on the West Market stall and in the indoor baskets. The [cooker](../tools/studio/infinigen_fruit.py) uses Princeton's `FruitFactoryApple` in a standalone Blender Python process. It keeps the dimple and shoulder of each fruit, aligns Blender's vertical axis with the game and fits the fruit to the existing basket. [Three seeds](../src/assets/props/vellara/orchard.json) produce a 14,412-byte mesh library. Classic builds different resolutions for loose fruit, visible basket fruit and the bottom layer. The same peel atlas, stems, leaves, lighting and damage ownership apply to all three.

Use Python 3.11 on Linux x86-64 for the isolated authoring environment. The tested versions include Infinigen 1.27.0 and Blender's bpy 4.2.0. The optional Infinigen terrain module may log an import warning. This recipe only uses its fruit generator. [Infinigen licence](../licenses/Infinigen.txt).

```sh
studio=$(mktemp -d)
uv venv --python 3.11 "$studio/env"
uv pip sync --python "$studio/env/bin/python" tools/studio/infinigen-requirements.txt
"$studio/env/bin/python" tools/studio/infinigen_fruit.py verify
```

Use `cook` in place of `verify` to intentionally replace the mesh and manifest. Run the following offline checks on any machine with Python and Node. They check the asset hashes, packing envelope, seam closure, triangle winding, stem contact, atlas margins and malformed files.

```sh
python3 tools/studio/infinigen_fruit.py check
node tools/test_vellara_orchard.cjs
```

### Bounced light review

The lighting test follows the walk-and-compare method in [Building a photorealistic browser game with GPT-6.3 Astra](https://developers.openai.com/blog/building-afterlight-with-astra). Compare the shade under the market awning, the plaster behind the table and the exterior on Well Street. Look for light crossing a solid partition, a tiled floor losing its reflection near a wall or colored light changing when only the camera moves.

Start with a fresh scene export. Run from the repository root with the [browser capture requirements](visual-targets/README.md), a C++17 compiler and ImageMagick with WebP support. The second command below refreshes the **shipping Vellara atlas**. Skip it when checking an unchanged map. Rebuild the browser package after any asset change.

```sh
work=$(mktemp -d)
python3 tools/test_environments.py --source --map vellara --tier 3 --export-light --out "$work/scene"
python3 tools/bake_environments.py --source "$work/scene" --maps vellara --threads 3
python3 tools/bounce_review.py "$work/scene" "$work/light" --width 1920
python3 tools/bundle.py
```

Open `$work/light/bounce.html` offline. Press **G** to alternate between zero and five diffuse bounces, **S** to split the view and the arrow keys to walk the five stops. These shortcuts belong to the review file. The game keeps its regular controls.

Both runs trace the same 16,384 ground texels, 4,096 district probes and 1,024 tower probes at 768 samples each. The control keeps the sky, occlusion, visible emitters and real-time sunlight. The five-bounce bake defines interpolation weights for **both** runs. A dark but valid indoor probe must keep its weight when diffuse bounces are disabled. The script rejects stale scene or sky data and mismatched exposure, camera, render settings or draw counts. It substitutes the control atlas only in a temporary build. Full-size PNGs and their capture manifests stay beside the self-contained WebP viewer.

Use `python3 tools/bounce_review.py "$work/scene" "$work/towers" --towers --width 1920` for the upper galleries. The same C++ BVH code resolves the two additional volumes using the exported opaque triangles, skylight and sun. See [the walk checks](visual-targets/README.md#old-town-body-camera) for the live camera and the fixed controls.

### Environment tools

| Tool | What it contributes |
| --- | --- |
| [DetailKit](detailkit.md) | Broken brick and chips for eight damaged rooms and a rain mask on nine entrances. The game reads the cooked CC0 assets offline. |
| [BuildingNodes](buildingnodes.md) | An editable Blender study of all 88 exterior elevations. The checker tests sightlines through each physical opening against the native layout. |
| [TexWeft](texweft.md) | Material exchange and channel verification against published examples. Running the proprietary Windows application is an optional artist step. |
| [Source search](sources.md) | Search three pinned catalogs and verify locally sourced textures. A catalog entry still needs an individual licence check. |
| [UE5 Procedural Building](https://github.com/bendemott/UE5-Procedural-Building), [Shader Graph examples](https://github.com/UnityTechnologies/ShaderGraph_ExampleLibrary) and [advanced shader tutorials](https://github.com/Habrador/Unity-Advanced-Shaders-Tutorial) | Engineering references for modular facades and surface response. Classic renders the actual rooms through windows. |

A 4K capture measures the render canvas. Individual asset sheets have their own resolutions. Movable table clutter, interactive switches and footprints emitted by moving players remain open.

## Old Town paper and plaster

[Street views](visual-targets/README.md#street-writing-and-upstairs-rooms) cover eight original paintings and ten pasted sheets in Vellara. The two older prints commemorate Italian war loans in 1917. The originals are Enrico Lionne’s *Banca Italiana di Sconto* and Achille Lucien Mauzan’s *Sottoscrivete!* The [print register](../licenses/Vellara-Prints.json) identifies the scans, dates, permissions, dimensions, hashes, and the original fictional household album.

- [Graffiti](../src/environment/vellara-graffiti.js) uses hand-drawn paths in a seeded brush atlas. An exterior panel carries the brush coordinates in its existing opaque batch. A wall going down also removes its lettering. When changing districts, check that the shared lime and stone materials return to their ordinary shaders.
- [Pasted paper](../src/environment/vellara-paste.js) retains its ink coordinates and projects the backing wall’s own surface coordinates through the print. The shared mineral scans produce the same mortar joints and plaster chips on both sides of a torn edge. Contact weakens with distance from the wall. Two overlapping bills use different depths. Upper edges and sun-facing sheets fade faster in the material treatment. This weathering is fixed in place.
- [Household pictures](../src/environment/vellara-keepsakes.js) sit behind gilt trim in separate frames. Keep those, interior shop signs and all 16 loose leaflets out of the paste shader. The [coat rails](../src/environment/vellara-overcoat.js) use the existing canvas weave and drape at rest.

Run these checks offline from the repository root.

```sh
python3 tools/studio/keepsakes.py
node tools/test_vellara_paste.cjs
node tools/test_vellara_fronts.cjs
node tools/test_vellara_keepsakes.cjs
node tools/test_vellara_overcoat.cjs
```

To reproduce the loan sheet, download the two source files linked in the register. Use the filenames in the register and the recorded ImageMagick build. For the household album, the shipped WebP is self-contained. Re-encoding requires the original generation PNG. The checker accepts either set independently.

```sh
python3 tools/studio/keepsakes.py --posters /tmp/scans --cook /tmp/poster-atlas
python3 tools/studio/keepsakes.py --album /tmp/album.png --cook /tmp/album-atlas
```

## Evaluating photo scans

The [SDFleap evaluation guide](sdfleap.md) covers a separate experiment on a CUDA workstation. The offline mesh checker reads the pinned PLY layout and measures geometry against a known span. It runs in the repository checks using the existing Well Street pitcher. The game package contains neither SDFleap nor any reconstructed scans from that workflow.

## Old Town tile material

Export one repeat of the entrance floor as glTF 2.0. Use Node 22.2 or newer and a fresh output directory. The optional Blender check imports the file with factory settings, checks the dimensions, UVs and material connections, then exits without saving.

```sh
node tools/studio/material.cjs cotto /tmp/vellara-floor
node tools/studio/test_material.cjs
blender --background --factory-startup --offline-mode --disable-autoexec \
  --python-exit-code 1 --python tools/studio/check_cotto.py -- /tmp/vellara-floor/Cotto.gltf
```

The exporter runs [the game's seeded field](../src/environment/vellara-glaze.js). The 2.24 m square carries eight 28 cm tiles along each edge. Classic uploads canvas rows in reverse order, so the exporter reverses the rows once and preserves the green normal channel. The test compares all 1,048,576 texels. The geometry, base colour, normals and dry finish are portable. At runtime the finish texture keeps roughness in green. Red marks dirt traps and blue marks exposed high spots. The game uses the original doorway widths and wall normals to grade the worn areas. The portable export uses only the green channel to pack its standard ORM map. Room lighting, contact shadows, wax reflections, tracked rain and wear tied to specific doorways apply during play.

| File | Interpretation |
| --- | --- |
| `base.png` | sRGB, unlit clay and glass colour |
| `normal.png` | Linear tangent-space normal, positive Y |
| `orm.png` | Linear red occlusion, green roughness, blue metalness. This floor uses neutral occlusion and zero metalness. |
| `material.json` | Dimensions, channel provenance, colour spaces and SHA-256 digests |

For a separate asset with matching UVs, supply equal-size 8-bit greyscale or grey RGB PNGs. Packing external files also uses ImageMagick 7. Omit the occlusion or metalness flag for a neutral white or black channel respectively.

```sh
node tools/studio/material.cjs pack /tmp/packed-surface \
  --occlusion ao.png --roughness rough.png --metalness metal.png
```

Inspect the source licence and UV sets before importing. For example, the ewer's painted finish and occlusion use different coordinates and should stay separate. Packing a sheet does not register it in the game. Run the asset checks again after adding a runtime binding.

## Cast bronze lights with Sculta

The market and spring houses use an original [five-line Sculta drawing](../tools/studio/rosette.sculta). Twelve openings cut through a seven-millimetre disc with a shallow bevel. The player sees the opal glass through those openings. Walk from one side of the room to the other and check how the bronze masks the light. The opal, spun rim, fasteners and screen must leave together when the wall falls.

[Sculta v0.4.7](https://github.com/wrong-nebula/sculta/releases/tag/v0.4.7) is a GPL-3.0-or-later authoring tool. The game contains the [packed result](../src/assets/props/vellara/rosette.json). The binary, MCP server and CLI libraries stay outside the repository. The pinned executable below is for x86-64 Linux. Checking the asset and running the placement tests need no Sculta installation.

```sh
python3 tools/studio/rosette.py check
node tools/test_vellara_rosette.cjs
node tools/test_vellara_exits.cjs
```

For an independent build of the drawing, fetch the [release](https://github.com/wrong-nebula/sculta/commit/72f85d57e766fcaab7cf7d23e638c77cd653566a) once. From the repository root run the following in Bash.

```sh
set -e
work=$(mktemp -d)
curl -fL https://github.com/wrong-nebula/sculta/releases/download/v0.4.7/sculta-linux-x86_64-musl.tar.gz -o "$work/sculta.tgz"
echo "6372c368ff2fd2c5525d400ef1746ea8765617c0c0f701809933027d6d107f29  $work/sculta.tgz" | sha256sum -c -
tar -xOzf "$work/sculta.tgz" sculta > "$work/sculta"
echo "34f0cfbb95359c78fa35e7bf4b84ea00ee40f2796a068c8bb4d3a6394fe35330  $work/sculta" | sha256sum -c -
chmod 700 "$work/sculta"
python3 tools/studio/rosette.py verify --sculta "$work/sculta"
```

Use `build` in place of `verify` only to replace the mesh and manifest after a drawing change. The [cooker](../tools/studio/rosette.py) exports the final solid alone. It converts millimetres to metres, retains the authored face normals and checks closed edges after packing. The local drawing uses +Z toward the room. The placement code re-centres the game’s floor pivot on the spindle.

After a lighting export, pass the exported `vellara.scene` path to `node tools/test_vellara_rosette.cjs` to check the four diffuse discs. The tracer approximates each perforated light with an equal-flux disc. The runtime tests use real triangles on both sides of town, including the hardware, panel ownership, side labels and door openings.

### Other art and animation tools considered

| Area | Choice for Old Town |
| --- | --- |
| Scene reviews | [GameDev Agent Skills](https://github.com/gamedev-skills/awesome-gamedev-agent-skills) and [Blender Skills](https://github.com/arjun988/blender-skills) cover iteration and authoring. Use the existing native walking tests, independent asset rebuilds and matched eye-height views for sign-off. |
| Film references | [C++ 3D Styles](https://github.com/petergpt/cpp-3d-styles), [REA Video](https://github.com/JuneYaooo/rea-video), [Motion Skills](https://github.com/iart-ai/motion-skills), [Animation Skills](https://github.com/artemnovitckii/claude-animation-skills) and [Manim](https://github.com/3b1b/manim) can inform shot planning. Keep gameplay footage in the game renderer. |
| Models | [TRELLIS.2](https://github.com/microsoft/TRELLIS.2), [Meshy MCP](https://github.com/meshy-dev/meshy-mcp-server) and [Astra Prompts](https://github.com/TripoGrowthLab/awesome-astra-prompts) are candidates for concept work. The mounting clearance and perforations here require dimensioned geometry. [LDraw Nova](https://github.com/anteloc/ldraw-nova) targets construction sets. |
| Scene delivery | [React Three Fiber](https://github.com/pmndrs/react-three-fiber), [Open 3D Skills](https://github.com/Moh4696/open-3d-skills), [Model Viewer](https://github.com/google/model-viewer), [Spark](https://github.com/sparkjsdev/spark) and [Godogen](https://github.com/htdt/godogen) would add a separate presentation or authoring path. Use the existing Three.js batcher for support ownership, baked lighting and offline output. |
| Actors and debris | The local collapse scene already uses [Rapier](https://github.com/dimforge/rapier). [UniRig](https://github.com/VAST-AI-Research/UniRig) and [Procedural Animals](https://github.com/majidmanzarpour/threejs-procedural-animals) are outside the architectural pass. |

## Review a local Fab cache

SALVO can read completed download folders from [fab-megascans-mcp 0.1.0](https://github.com/GuangminJu/fab-megascans-mcp/tree/55f6bf976ca66f2bbc85728d70562dfcd6a38a47). This optional Python 3.11+ tool works offline. It reads each [asset manifest](https://github.com/GuangminJu/fab-megascans-mcp/blob/55f6bf976ca66f2bbc85728d70562dfcd6a38a47/src/app/asset-service.ts) inside `assets/<listing>/<format-and-tier>/`. Keep the cache outside this checkout. The tool never starts a browser, signs in, claims a listing or copies source files.

Give `--cache` the directory containing `assets/`. Omitting it uses `FAB_CACHE_DIR`, then `FAB_DATA_DIR/cache`, then the plugin's platform default.

```sh
python3 tools/studio/fab.py --cache /path/to/cache --query plaster --verify
python3 -m unittest tools.studio.test_fab
```

1. Match by title, seller or listing ID. Compare the listed models and surfaces with the current district study. For Old Town, look for lime plaster repairs, worn limestone and timber joinery. Check scale and repeat distance from both sides of a window.
2. Inspect the file roles. Names provide hints only. Check which channel holds roughness on packed maps and confirm normal conventions before converting to OpenGL. A generic normal filename leaves the convention unknown.
3. With `--verify`, compare the SHA-256 of a retained download with its manifest. If the plugin discarded a ZIP, the report says `not retained`. The individual file hashes record the local versions. They cannot verify a discarded ZIP. Missing files, unsafe paths and mismatched hashes return an error.
4. Confirm the specific listing's license at acquisition and record the seller, listing, permitted use, attribution and changes before incorporating anything. The **MIT license covers the plugin**. The [Fab EULA](https://www.fab.com/eula) separately covers assets. Standard-licensed game distribution requires restricting extraction and use outside the project. Keep such sources out of public Git and freely extractable HTML. Check attribution for CC BY listings. Review older Quixel acquisitions under their original terms.

The upstream cache record has no license field. This inventory cannot clear an asset for publication. No Fab account or downloaded scans are required to build or play SALVO.

## Reproduce the Well Street pitcher

The [SALVO studio skill](../.agents/skills/salvo-studio/SKILL.md) ties the authoring steps to in-game review. The [original Blender recipe](../tools/studio/ewer.py) builds a turned body, open rim, spout and loop handle. The exporter converts Blender Z-up to game Y-up and preserves smooth shading across the UV seam. The [game](../src/environment/props.js) applies the painted ceramic finish at load time. The editable Blender file contains the geometry and UVs.

From the repository root, check the committed mesh offline with Python and Node. Building from source requires Blender 4.3.2 on PATH or a BLENDER executable path.

```sh
python3 tools/studio/asset.py check
node tools/test_studio.cjs
python3 tools/studio/asset.py verify
```

To compare the same recipe over MCP, install the pinned optional authoring dependencies using uv and a Python 3.11 to 3.13 interpreter. Only the sync needs package access. The second command requires a display. On a headless Linux machine with Xvfb, prefix it with `xvfb-run -a`.

```sh
uv sync --project tools/studio --locked --no-build
uv run --project tools/studio --no-sync python tools/studio/asset.py verify --mcp
```

Both verification paths must match the [mesh manifest](../src/assets/props/vellara/ewer.json) byte for byte. Add `--blend /tmp/ewer.blend` to either verification command to keep a new editable copy. Choose an unused path. After intentionally editing the recipe, rebuild the mesh with `asset.py build`, regenerate its [secondary UVs and occlusion](#foil-and-pitcher-occlusion) and repeat both comparisons.

Blender runs a disposable factory scene. The [bridge](../tools/studio/bridge.py) starts an isolated stdio MCP client and a local add-on on a temporary loopback port. The scene allows one execution of the checked-in recipe per run. Review recipe changes before use. The port closes with Blender. No global add-on or Codex settings change.

For the in-game check, run `python3 tools/test_environments.py --source --map vellara --tier 3 --portals --view -22.18 -28.01 -23.625 1.30 -28.86 --out /tmp/well-street`. Review the shelf, contact shadows and ceramic glaze at player height. The portal audit also checks that both pitchers sit on their own counters and disappear with their supporting parts.

## Market brass

The [balance pan and weight](../tools/studio/brass_scene.py) use SALVO’s [procedural brass material](../tools/studio/wear.py). Object-space tool marks, pits, tarnish and polished edges control color, relief, roughness and metalness. The [cooker](../tools/studio/brass.py) runs Blender Cycles on CPU and uses FFmpeg with libwebp. It preserves the bottom-left UV origin and packs each mesh in the same 16-bit format as the pitcher.

Cycles bakes the pan at 1024 × 512 and the weight at 512 × 512 from the original geometry and UVs. Only `diff` is sRGB. The OpenGL `nor_gl` map uses positive Y. The packed `arm` map stores neutral white in red, roughness in green and metalness in blue. Both data maps are lossless. The cooker decodes each WebP and compares all data channels to the bake. The [prop loader](../src/environment/props.js) enables vertical flipping for these textures.

Run these checks from the repository root. The `check` commands need only Python and committed assets. The optional `--output` on `build` or `verify` retains editable scenes, raw maps and mesh data in a fresh directory. Use `build` only to replace assets after a deliberate recipe change.

```sh
python3 tools/studio/brass.py check
python3 tools/studio/occlusion.py check
python3 -m unittest tools.studio.test_uv_quality
work=$(mktemp -d)
python3 tools/studio/brass.py verify --output "$work/brass"
```

Compare the [brass manifest](../src/assets/props/vellara/brass.json) with the mesh and texture hashes. Inspect the rim, contact shadow and scale against the counter from both sides in play.

**Patinel review.** The SHA-256 of [v1.0.0](https://github.com/egenbearo1986/patinel-shader/releases/tag/v1.0.0) archive `patinel-shader.zip` matched the published digest `d2a14944c952605ac6c7ae66f3eed0b7e32f319af7d581a6e96da24b50b26315`. Its manifest identified `mcp_for_blender_pro`. Review stopped at archive inspection. The team installed no add-on from this archive and used none of its code.

## Foil and pitcher occlusion

The painted pitcher reuses texture space. Baking ambient occlusion (AO) into those coordinates would give different surfaces the same shading. Keep the painted **Glaze** UVs and add **Foil** as a second, non-overlapping atlas for AO. The [importer](../tools/studio/unwrap.py) checks the original triangle order and positions. The [runtime](../src/environment/props.js) splits vertices only at chart boundaries and copies original positions, normals and paint coordinates.

Build the pinned [Foil CLI](https://github.com/codepawl/foil/tree/0ab1d816331d7870a829746404ef6e0852ccd86e) outside the game checkout. This first step needs Git, Rust, Cargo and access to the sources. Subsequent trials and bakes run locally. Use Blender 4.3.2 and FFmpeg for the bake.

```sh
work=$(mktemp -d)
git clone https://github.com/codepawl/foil.git "$work/foil"
git -C "$work/foil" checkout --detach 0ab1d816331d7870a829746404ef6e0852ccd86e
cargo build --locked --release -p foil-cli --manifest-path "$work/foil/Cargo.toml" --target-dir "$work/target"
foil="$work/target/release/foil"
for prop in weight pan ewer
do
  python3 tools/studio/unwrap.py "src/assets/props/vellara/$prop.bin" --foil "$foil" --out "$work/$prop"
done
python3 tools/studio/occlusion.py verify --foil "$foil" --output "$work/occlusion"
```

Each trial writes `review.json`. These results compare normalized UV coordinates before 16-bit packing on a 512 × 512 trial atlas. [Stretch](../tools/studio/uv_quality.py) is the area-weighted 95th percentile of the ratio of largest to smallest linear scale. A value of 1 indicates isotropic scaling. This metric excludes the pan’s rectangular texture aspect ratio.

| Prop | Overlapping pairs, original → Foil | Stretch, original → Foil | Tile use, original → Foil | Seam length, original → Foil |
| --- | ---: | ---: | ---: | ---: |
| Weight | 0 → 0 | 2.86 → 1.45 | 90.3% → 52.3% | 0.17 → 1.40 m |
| Pan | 0 → 0 | 8.80 → 1.35 | 90.3% → 26.1% | 0.29 → 2.47 m |
| Pitcher | 4,160 → 0 | 5.37 → 1.36 | 96.0% → 38.3% | 0.87 → 3.46 m |

The brass assets keep their existing UVs because they already have zero overlaps, shorter seams and higher tile use. The pitcher gets the additional atlas. For a changed pitcher, run `python3 tools/studio/occlusion.py build --foil "$foil"` before verification.

The [cooker](../tools/studio/occlusion.py) checks for overlaps, inverted faces, collapsed faces and out-of-bounds coordinates again after quantization. It uses a four-pixel packing margin. The [Cycles bake](../tools/studio/occlusion_scene.py) uses 64 CPU samples, three pixels of edge extension and only the pitcher for occlusion. In Blender, undo the primary V flip once and keep Foil bottom-up. The game embeds `ewer.uv2` and the lossless non-color `ewer_ao.webp`. Keep the [verification report](../src/assets/props/vellara/ewer_ao.json) alongside these files in the repository.

## Well Street reflection

The brass and ceramic finishes share one static [room capture](../src/assets/props/vellara/well-street.rgbe). The [capture script](../tools/export_shop_probe.js) renders six linear views above the counter in building 12, hiding materials that consume the probe to prevent feedback. It packs a 128 × 64 RGBE panorama. Classic filters it for rough reflections and keeps it separate from the changing sky. It cannot track moving props or a collapsing room.

After editing the room or lighting, use the [browser capture setup](visual-targets/README.md) on WebGL 2 with floating-point color buffers.

```sh
probe=$(mktemp -d)
python3 tools/test_environments.py --source --map vellara --tier 3 --shop-probe --out "$probe"
```

Check `shopProbe` in `environments.json`, including the eye coordinates and SHA-256. Review the room and highlight placement before replacing `src/assets/props/vellara/well-street.rgbe` with the new 32,768-byte file. Rebundle and repeat the Well Street view.

## Little Square reflection

The bookshop's [separate linear RGBE capture](../src/assets/props/vellara/bookseller.rgbe) is centred inside the green lamp at (6.356, 1.243, −28.634) metres. Its six views exclude the glass, opal diffuser, inkstand and lamp brass. This keeps the probe free of self-reflection. The live shade shader varies the optical path through glass with viewing angle. The lamp metal and inkstand use the filtered capture too. The reflection is static through changes in weather or structure.

```sh
probe=$(mktemp -d)
python3 tools/test_environments.py --source --map vellara --tier 3 --bookseller-probe --out "$probe"
sha256sum "$probe/bookseller.rgbe" src/assets/props/vellara/bookseller.rgbe
node tools/test_vellara_skies.cjs
```

Compare the counter and both exits with the [bookshop reference](old-town-bookseller.md) before adopting a new capture. The [panorama check](old-town-textures.md#capture-the-ten-panoramas) compares the 128 × 64 captures with the files shipped in Classic. Capture pixels can vary between renderers.

## Tanners’ Lane reflections

The [west](../src/assets/props/vellara/tanners-west.rgbe) and [east](../src/assets/props/vellara/tanners-east.rgbe) workbenches have different windows. Capture both after the daylight bake. The eye sits above each counter between the viewer and the arched casting. Both workshops hide the receivers while the tool renders six linear views. This keeps the enamel and metal out of their own reflections.

```sh
work=$(mktemp -d)
for site in tanners-west tanners-east
do
  python3 tools/test_environments.py --source --map vellara --tier 3 \
    --tailor-probe "$site" --out "$work/$site"
  sha256sum "$work/$site/$site.rgbe" "src/assets/props/vellara/$site.rgbe"
done
node tools/test_vellara_skies.cjs
```

Inspect the eye, linear peak and checksum for each export in `environments.json`. Each 128 × 64 file occupies 32,768 bytes. After replacing a capture, rerun the decoder test and the [standing views](old-town-tanners.md). Confirm that both pieces of hardware reflect the right room in the live surface report. The two finishes in each room share a prefiltered texture.

| Workroom | Capture position in metres (X, Y, Z) | Peak linear channel | RGBE SHA-256 |
| --- | --- | ---: | --- |
| West | −8.428, 1.202, −25.544 | 1.318 | `3892ea318d0b357bac028d1b8cbc30c09df490bf9e3ad1404f14ae634bedc239` |
| East | 8.428, 1.202, 25.544 | 1.302 | `b8b61e305e51a7f4e173232c950670ffa0c85af7e21f063219075c8d3031bc1c` |

These measurements used Chromium 156 and Mesa. The encoded samples retain highlights above display white. The [exporter](../tools/export_shop_probe.js) captures the intact rooms. The highlights move with the viewer, but breaking a wall does not recapture the room.

## Old Town plants

The [plant cooker](../tools/studio/weeds.mjs) calls `getPlantData` from [WeedsJS 0.15.0](https://github.com/maxliebscher/WeedsJS/tree/5c34b7bf8db015abe195578842bc20dd0d61504c). Keep the [MIT notice](../licenses/WeedsJS.txt) with the generated assets. The cooker stages hash-checked source files and Three.js r187 in a temporary directory before importing either package. Only the cooked geometry and vertex data ship in the game.

Run `node tools/studio/weeds.mjs --check` offline from the repository root with Node alone. This checks the recipe, notice and binary against [plants.json](../src/assets/props/vellara/plants.json), including bounds, normals, indices and collapsed triangles.

For a byte-for-byte rebuild, set `WEEDS_DIR` to the existing pinned checkout and `THREE_187_DIR` to the extracted [three@0.187.0](https://registry.npmjs.org/three/-/three-0.187.0.tgz) package directory containing `package.json` and `build/`. Both inputs stay outside the game. Verification runs offline and leaves the shipped files untouched.

```sh
test "$(git -C "$WEEDS_DIR" rev-parse HEAD)" = "5c34b7bf8db015abe195578842bc20dd0d61504c" &&
  node tools/studio/weeds.mjs --verify "$WEEDS_DIR" "$THREE_187_DIR"
```

After an intentional recipe change, run `node tools/studio/weeds.mjs --cook "$WEEDS_DIR" "$THREE_187_DIR"` to replace `plants.bin`, `plants.json` and the notice. Repeat both checks before bundling.

**What ships.** The 166,718-byte pack contains seven templates totaling 6,459 vertices and 6,219 triangles. Seed 1123 and variant 0 give one fixed detail level per species, near for sage and mid for the rest. Each record stores bounds in metres, 16-bit positions, normals, UVs and indices, plus 8-bit linear RGB and transmission. The root is at the origin with +Y up and +Z facing out from walls. Packing clamps some daisy and stonecrop colors and some ivy and sage UVs. Inspect changes to the manifest’s component counts before accepting new templates.

**In game.** [Piazza planters](../src/environment/piazza.js) place 14 sage, plantain, white clover and daisy plants per tree bed. [Façades](../src/environment/facades.js) place ivy, stonecrop and wall ferns on exposed joints clear of openings. [The decoder](../src/environment/verge.js) darkens roots and reuses the UV channel for transmission and wind amplitude. The double-sided material approximates backlighting and shares leaf motion with the shadow pass. These plants add no collision. Check wall contact from all four directions, clear entrances, moving shadows and plant removal and return after support loss and reset.

## Keeping a broken roof recognizable

In Old Town, find the roof by its native owner. When that support fails, [the fracture code](../src/environment/fracture-skin.js) measures pairs of broad horizontal faces, including overhangs and soffits. It closes each exposed edge through the combined thickness of the overlapping layers. Adjacent cells agree on each bend because they share the wall ID and the coordinates of the cut. Each face keeps its painted UVs and its lightmap channel. Thin tile slopes, chimneys and eaves retain their original thickness.

New local Old Town matches pair `fracture=3` with `cascade=2`. The [support graph](../src/environment/support.js) tracks each exterior side with its own bit, propagating it from ground walls through connected parts. A floor or roof needs two distinct sides. Removing a plate can cut the support path to a higher floor, so the graph repeats this check until no further plates fail. The [bearing test](../tools/test_vellara_bearings.cjs) checks this rule against the surveyed buildings.

The [rubble pool](../src/environment/rubble.js) tips the visible cells at different angles. In `cascade=2`, the existing per-cell seed and the position of the failed support also vary each roof section’s initial vertical speed. This changes impact timing. The [recorded cascade version](vertical-access.md#scope-and-compatibility) keeps earlier replays on their original release rules and speeds. Axis-aligned Rapier sweeps govern contact, damage and settlement, so the tilt of a visible edge has no effect on collision.

The [market test](../tools/check_collapse.js) checks that multiple closed pieces appear during the fall, cast shadows and disappear after settlement. Run the [paired camera sequence](visual-targets/README.md#old-town-with-one-side-standing) alongside the geometry and sweep tests.

| Public reference | Relevance to SALVO |
| --- | --- |
| [OpenFracture](https://github.com/dgreenheck/OpenFracture) | Use its distinction between preserving outside UVs and closing freshly cut surfaces as a review criterion. SALVO uses its own Three.js geometry routines. |
| [Stress-Based Destruction](https://github.com/JonathanBenz/Stress-Based-Destruction) | Check support dependencies, top-down loading and secondary impacts separately. The current support graph models lost bearings and staged release. It has no per-link stress solver. |
| [Shattergrid](https://github.com/JulianDr14/shattergrid) | Godot, Jolt and voxel rendering would change the collision and content pipelines. Keep the existing room parts and Rapier bodies. |
| [Thermite](https://github.com/BredaUniversityGames/thermite) | Its ray-traced voxel world would require a different renderer and asset representation. The current page still loads offline in WebGL. |

The comparison used the projects’ public documentation. The game includes no new third-party destruction code or extracted game data.

## Renderer compatibility

All active game documents require **Three.js r187 and WebGL 2**. They work offline with the checked-in files. A separate [v52 snapshot](../versions/salvo-v52/) retains its original dependencies. Historical captures and release records describe the builds that produced them.

Use Node 22 or newer to run the offline checks. The first command checks the active pins, entry points, loader types, color handling, buffer updates, multisampling and shader hooks. The second confirms both embedded HTML documents match the source.

```sh
node tools/check_three.mjs
python3 tools/bundle.py --check
```

To reproduce the vendor files from npm, use a fresh directory outside the checkout. Only the install step needs network access.

```sh
deps=$(mktemp -d)
npm install --prefix "$deps" --ignore-scripts --no-audit --no-fund --save-exact three@0.187.0 esbuild@0.25.12
node tools/vendor_three.mjs "$deps" --check
node tools/check_three.mjs "$deps/node_modules/three/build/three.module.js"
```

Omit `--check` on the vendor command to regenerate the shared browser script, both Pier modules and the two license notices. Run `python3 tools/bundle.py` after changing the shared script. Check Pier with `(cd modes/pier-07 && bash tools/check.sh)`. For a future update, read the [migration guide](https://github.com/mrdoob/three.js/wiki/Migration-Guide) and test the candidate module before changing pins. Review the Pier hashes and the separate [plant recipe](../tools/studio/weeds.mjs) on every update.

| Game | Compatibility checks in the rendered game |
| --- | --- |
| Classic | The palette helper already converts sRGB to linear. Classic disables automatic color conversion for numeric colors and tags albedo textures as sRGB. Sky and counter RGBE captures decode into linear half floats for prefiltered cubemaps. Check the [counter and brass UVs](../tools/check_portals.js), shadows in Ferro, bloom, the [leaf shader](../src/environment/verge.js), wet reflections and [debris uploads](../src/environment/wreckage.js). |
| Sublevel Five | The [room mask](../src/modes/sublevel-five/environment.js) targets the r187 point-light call. Check the floor, lamp spill and the host material handoff on powered and unpowered routes. |
| Pier 07 | The standalone and hosted versions share the same ESM core. Repeat the [ten walking views](../modes/pier-07/docs/measurements/README.md), local match and history reset. |

Follow the [district review commands](map-reviews.md) and save the renderer version with each capture. A matching shader signature alone cannot establish visual parity or hardware performance.

## Old Town water and painted glaze

The [fountain](../src/environment/piazza.js) uses the existing WebGL 2 standard material, clock and weather state. Two waves change slope with water depth. At the spouts, the shader bends the view into the tiled bed, attenuates colour over the refracted distance and moves narrow bands of light across the tiles. Rain adds two overlapping fields of expanding ripples. The fountain still receives scene shadows. The projected light on the tiles is an approximation.

The [five imported functions](../src/vendor/water.glsl) come from [Shader Skills](https://github.com/gokayfem/shader-skills/blob/6b5b79a60355a65126fede68501b22306bfc43be/skills/shader-art-coding/glsl/water.glsl) under the [MIT license](../licenses/Shader-Skills.txt). The file expands the upstream TAU constant. To verify the selection against a local checkout, pass the upstream water.glsl path as the optional argument below. The offline checks need no checkout.

```sh
node tools/test_vellara_water.cjs
node tools/test_vellara_water.cjs "$skills/skills/shader-art-coding/glsl/water.glsl"
node tools/test_studio.cjs
```

The [capillary wave](https://github.com/gokayfem/glsl-studies/blob/fbd8580b87b6b29578f3a4a0f9249128a7de64c9/liquids/lib/02_expanding_capillary_wave_packet.glsl), [rain rings](https://github.com/gokayfem/glsl-studies/blob/fbd8580b87b6b29578f3a4a0f9249128a7de64c9/liquids/lib/14_rain_rings_on_a_pond.glsl) and [ceramic crazing](https://github.com/gokayfem/glsl-studies/blob/fbd8580b87b6b29578f3a4a0f9249128a7de64c9/ceramics/lib/01_crazed_celadon_crackle_glaze.glsl) studies informed the original rain and glaze code. At the [Well Street counter](../src/environment/props.js), the fine lines wrap around the painted belly of the pitcher while the foot remains bare. Inspect the pottery from both sides and check that the lines fade as you back away. Check the fountain from the rim in clear weather and rain, looking across the sunlit and shaded halves.
