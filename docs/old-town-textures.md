# Verify the Old Town texture bake

Old Town has **62 static WebPs across two rebuilds**. Run the commands in this guide from the repository root.

| Check | Coverage |
| --- | --- |
| [Main offline rebuild](#run-offline) | 56 WebPs across 26 district scans, 27 shop and household textures, two Pier 07 sheets and one plane tree image |
| [Kogus rebuild](#kogus-crockery) | Six WebPs from two source GLBs, plus the two packed meshes |
| [Shelf and delivery contact lighting](#shelf-and-delivery-contact-lighting) | Two sets of per-vertex diffuse lighting data, baked separately with C++ |
| [Browser review](#square-textures-in-the-renderer) | Static and runtime materials, including generated artwork and square array layers |
| [Shop reflections](#shop-reflections) | Ten HDR panoramas, their filtered cubemaps and the loaded sky cache |

Seven WebPs keep rectangular layouts. These are the three pan maps, the poster and album sheets, the damp tread mask and the open ledger. The renderer handles square WebGL pages separately.

## Inputs

Put these 41 inputs for the main rebuild in one local directory. Keep the private originals outside Git. The verifier never downloads assets. The oak and label artwork ships in the repository. The [two Kogus originals](#kogus-crockery) have their own input folder.

| Count | Files | Source |
| ---: | --- | --- |
| 4 | `album.png`, `prints.png`, `spall.png`, `travel.png` | Original project PNGs, held separately from the game. Prints, spall and luggage retain the 1254 × 1254 layout at WebP quality 91, 92 and 87. The album keeps its 1536 × 1024 dimensions. |
| 4 | `ledger-left.png`, `ledger-right.png`, `covers.png`, `distemper.png` | Four original 1254 × 1254 paintings for the bookseller and interior walls. The verifier checks each file against its pinned SHA-256. |
| 1 | `modelli.png` | Original 1536 × 1024 double fashion plate. [Pattern sheet recipe](../src/assets/props/vellara/modelli.json) |
| 1 | `crust.png` | Original 1254 × 1254 crust master. [Input and output checksums](../src/assets/props/vellara/crust.json) |
| 1 | `shutter.png` | Original 1254 × 1254 painted timber image. Keep both the grain and the exposed wood. [Recipe and SHA-256 hashes](../src/assets/props/vellara/shutter.json) |
| 2 | `credito.jpg`, `sconto-original.jpg` | [Print sources and checksums](../licenses/Vellara-Prints.json) |
| 2 | `detail_wet_sole_print.png`, `ARTWORK-LICENSE.txt` | [Pinned DetailKit starter artwork](https://github.com/LucasQ520/DetailKit/tree/adc11a9ee81156b11ce890cf0db8a7b491633bb9/extension/decals/starter) |
| 2 | `plaster_stone_wall_02` at 4K | [Campane manifest](../src/assets/environment/campane/materials.json) |
| 8 | `clay_roof_tiles_02`, `worn_cracked_plaster` and `cobblestone_square` at 1K, `plastered_wall_03` at 2K | [Riviera manifest](../src/assets/environment/riviera/materials.json) |
| 8 | `rough_plaster_broken`, `worn_cracked_plaster` and `cobblestone_square` at 2K, `monastery_stone_floor` at 4K | [Old Town manifest](../src/assets/environment/fontana/materials.json) |
| 4 | `rough_plaster_broken`, `plaster_stone_wall_02` at 1K | [Oasis manifest](../src/assets/environment/oasis/materials.json) |
| 4 | `weathered_brown_planks`, `plywood` at 1K | [Common manifest](../src/assets/environment/common/materials.json) |

For each of the last five rows, use both original JPEGs per surface. Keep the filename at the end of each manifest's `url` field, including `_diff_` or `_nor_gl_` and the resolution suffix. The checkout supplies the Pier 07 material PNGs, plane tree foliage, ewer mesh and Blender recipes.

### Plaster, stone and timber

The wall and street scans share the original UV registration. A darker limewash covers parts of the broken plaster. The relief beneath glued notices comes from the same pair of scans and the same wall coordinates. The [material binder](../src/environment/vellara-surfaces.js) switches colour, normal and coating together when leaving Old Town. The rebuild also checks the compact originals that initialise these shared materials. Sublevel Five keeps its own original stone floor.

| Surface | Original JPEG pair | Square in-game pair | OpenGL normal encoding |
| --- | ---: | ---: | --- |
| Interior wall finish | 2048 | 2048 | Lossless |
| Worn exterior coat | 2048 | 2048 | Lossless |
| Exposed plaster | 2048 | 2048 | Quality 95 |
| Cobbles | 2048 | 1536 | Quality 95 |
| Dressed stone | 4096 | 2560 | Quality 95 |

The five colour maps use quality 89. On the plaster and topcoat, a lossless normal encode preserves small changes in slope at grazing angles. Large stone blocks and paving use filtered scans. The game builds its walnut and trim at 1024 × 1024. Upstairs it draws 16 courses of floorboards at 1280 × 1280, one 150 mm course per 80 pixels. No extra geometry is needed for these finishes.

The [oak baker](../tools/studio/oak.cjs) starts from SALVO’s [original image-generated 1254 × 1254 master](../art/vellara/oak.png). It uses the same 128-pixel seam overlap as the bread and estimates surface relief and wear from the grain. The [three 1024 × 1024 maps](../src/assets/props/vellara/oak.json) contain sRGB colour at quality 95, lossless OpenGL tangent normals and lossless roughness in green. The shelf caps and delivery furniture repeat all three channels together every 1.2 metres.

To reproduce just the oak set with ImageMagick 7 and Node, compare the new files with the installed versions.

```sh
oak=$(mktemp -d)
node tools/studio/oak.cjs art/vellara/oak.png "$oak"
node tools/studio/oak.cjs --check src/assets/props/vellara
for file in oak.json oak.webp oak-nor.webp oak-rough.webp
do
  cmp "$oak/$file" "src/assets/props/vellara/$file" || exit 1
done
```

### Wine labels

The [original label art](../art/vellara/labels.png) contains two fictional vintages. Vellara’s tower and La Riva’s boats share a 1254 × 1254 sRGB sheet. Each label spans 16 consecutive facets of the blown bottle. [The cooper’s bench](../src/environment/vellara-cooper.js) reads back the two rings of the actual glass to seat the stock, leaving 0.26 mm of paper and a lifted corner. The [fixture test](../tools/test_vellara_deliveries.cjs) checks face orientation, reading direction, separation, atlas boundaries and both sides of the district.

```sh
labels=$(mktemp -d)
magick art/vellara/labels.png -strip -define webp:method=6 -quality 90 "$labels/labels.webp"
cmp "$labels/labels.webp" src/assets/props/vellara/labels.webp
```

### Bookseller and wall finishes

The verifier runs [paper.sh](../tools/studio/ledger-lamp/paper.sh) in its temporary tree. Each master is converted to sRGB, stripped of alpha and metadata, and scaled to 1024 × 1024. The left and right pages are joined in reading order to make `accounts.webp` at 2048 × 1024 and WebP quality 92. The cover sheet and distemper paint become `bookseller.webp` and `distemper.webp` at 1024 × 1024 and quality 94. All three use WebP method 6. Keep the two pages in their original order. A swapped page fails verification before encoding.

### Cooling rack and runners

The [crust baker](../tools/studio/crust.cjs) uses the [same seam solver](../tools/studio/surface-tile.cjs) as the shutters. It joins the image across a 128-pixel overlap and generates three 1024 × 1024 maps. The base carries sRGB colour, the lossless linear map carries XYZ tangent normals with positive Y up and the grayscale roughness map uses the green channel. The latter two are estimates from image detail. The mesh shapes the cuts, blisters and flattened undersides. To verify the three installed maps without the master, run

```sh
node tools/studio/crust.cjs --check src/assets/props/vellara
```

The [runner baker](../tools/studio/wool.cjs) draws two designs in code at 1280 × 2560 each. On the madder runner, three stepped medallions lead to small pendants at either end. The sage runner alternates pale and dark stars. The baker draws both guard stripes, changes the dye in horizontal bands and offsets the stitches with the pull of the thread. Worn patches reveal undyed fibres. The atlas keeps its 2560 × 2560 dimensions and uses WebP quality 80.

The old 1254 × 1254 master left 27 of 42 runners below 512 ornament texels per metre. The new motifs and yarn share the full output grid. The [household test](../tools/test_vellara_household.cjs) checks the width and length of each flat cut independently. The lowest density on either axis is 572.7 texels per metre. The [browser review](../tools/pier_materials.py) checks the folded surface by triangle area and measures the independent 512 × 512 pile map on its own half-metre repeat.

Reproduce the atlas from the checkout with Node and ImageMagick 7.

```sh
runners=$(mktemp -d)
node tools/studio/wool.cjs "$runners"
cmp "$runners/weave.webp" src/assets/props/vellara/weave.webp
node tools/test_vellara_household.cjs
```

### Workroom patterns

[Modelli](../tools/studio/modelli.cjs) places two original 768 × 1024 portraits beside each other at their native size. Each portrait covers a 204 × 272 mm sheet in the room. The remaining two 768 × 512 cells hold sleeve and bodice markings at 12 pixels per centimetre. The 1536 × 1536 WebP retains both portrait proportions. Mesh outlines cut the tissue, so the artwork needs no opacity map.

The [separate 2048 × 2048 cloth and enamel sheet](../src/environment/vellara-tailor.js) is drawn at runtime. It supplies the six fabric prints, thread, measuring tape and gilt transfer. The plate and the lettering have separate UVs. See [Tanners’ Lane](old-town-tanners.md) for the two reflection captures and the physical checks.

### Painted shutters

The [shutter baker](../tools/studio/shutter.cjs) scales the original to 1152 × 1152 with a Lanczos filter. It joins opposite edges through a 128-pixel overlap along a path that minimises colour differences. A narrow blend leaves the wood grain and worn edges intact. Both outputs repeat at 1024 × 1024.

| File | Sampling | Purpose |
| --- | --- | --- |
| `shutter.webp` | sRGB, WebP quality 96 | Faded olive paint with ochre wood showing through. The [shutter material](../src/environment/vellara-shutters.js) uses red and green contrast to locate bare wood. |
| `shutter-profile.webp` | Linear data, lossless WebP | Red and green hold tangent-space normal X and Y with OpenGL's positive Y convention. Decode each byte as `(byte - 128) / 127`. Blue holds roughness from 164 to 242 on a 0–255 scale. |

The baker estimates relief from local luminance and exposed wood, taking differences across the repeat boundary. The derived normal and roughness represent the same surface as the colour map. To check the shipped pair without private art, run the command below. It verifies both file hashes, dimensions, repeat edges, normal lengths and roughness limits.

```sh
node tools/studio/shutter.cjs --check src/assets/props/vellara
```

## Run offline

The reference run used Linux x86-64, Python 3.12, Node 24, ImageMagick 7.1.1-43 Q16 with `magick` and `convert`, libjpeg-turbo 2.1.5, libwebp 1.5.0, FFmpeg 7.1.5, Blender 4.3.2 and the [pinned Foil CLI](https://github.com/codepawl/foil/tree/0ab1d816331d7870a829746404ef6e0852ccd86e). Install these tools before going offline. Python 3.11 or later is required. Encoder and Blender versions can affect byte reproducibility.

Choose a new or empty destination outside both the checkout and the originals directory. The [offline verifier](../tools/studio/old_town_textures.py) stages the cookers without any shipped WebPs. It compares each rebuilt file byte for byte with the checkout and checks for one corresponding source binding. Only a successful run publishes the output and checksum list.

```sh
python3 tools/studio/old_town_textures.py \
  --originals ../old-town-originals \
  --foil ../foil/target/release/foil \
  --out ../old-town-rebuilt
(cd ../old-town-rebuilt && sha256sum --check SHA256SUMS)
```

The output mirrors `src/assets/`. The 56 lines in `SHA256SUMS` include the bread, oak and label sets. The verifier scans only the top level of `src/assets/props/vellara/` for workshop WebPs. Check the named source, recipe and tool versions if a comparison fails.

## Kogus crockery

[Kogus Crockery](https://crockery.kogus.dev/) supplies the terracotta jug and ochre bowl. The CC0 1.0 dedication covers their geometry and textures. The [manifest](../src/assets/props/vellara/kogus/kogus.json) records the source URLs, SHA-256 hashes, mesh dimensions in metres, sampler settings and output hashes. The [cooker](../tools/studio/kogus.cjs) checks the source licence metadata, preserves each original 1024 × 1024 sRGB glaze WebP and simplifies the jug to 15,000 triangles and the bowl to 11,000.

Each vessel also has two lossless 512 × 512 data maps. The cooker averages 2 × 2 samples and normalises the resulting tangent normals. The other map stores ambient occlusion in red, roughness in green and metalness in blue. Classic uses glTF UVs with `flipY=false`, horizontal repeat, vertical clamp and a derivative normal scale of `[1, -1]`.

Check the installed files with Node alone using `node tools/studio/kogus.cjs --check`. To reproduce them, save the [jug](https://crockery.kogus.dev/ceramic-26-terracotta-jug-cc0.glb?v=5c0057111bfd3457) and [bowl](https://crockery.kogus.dev/ceramic-18-ochre-bowl-cc0.glb?v=76c6696ebaf04783) GLBs in `../kogus-originals/` under their original filenames, dropping the query strings. Extract the `three@0.187.0` npm package under `../three-r187/` with its `package/` directory intact. The cooker checks both GLBs and the Meshopt decoder and simplifier against pinned hashes. Use a little-endian host with Node 22 or later and ImageMagick 7 with WebP support.

```sh
vessels=$(mktemp -d)
node tools/studio/kogus.cjs --bake ../kogus-originals \
  ../three-r187/package/examples/jsm/libs "$vessels"
for file in "$vessels"/*
do
  cmp "$file" "src/assets/props/vellara/kogus/$(basename "$file")" || exit 1
done
```

## Shelf and delivery contact lighting

The [shelf baker](../tools/studio/shelves.cjs) uses the installed vessel meshes and the oak caps in rooms 4, 5, 12, 13, 20 and 21. The [delivery baker](../tools/studio/deliveries.cjs) builds six arrangements on each side of town. Both use the [Pier 07 near-field tracer](../tools/studio/nearfield.cpp) at 768 samples per vertex, up to five diffuse bounces and a 100 mm transfer radius. The tracer uses estimated material colours. The RGB8 output captures local contact shading. The [district lighting bake](studio-stack.md) supplies the wider environment.

Check the installed layouts, colour data and support geometry without a compiler. The [shelf test](../tools/test_vellara_crockery.cjs) checks all nine vessels against their actual supports and neighbouring joinery across both playlists and four room plans.

```sh
node tools/studio/shelves.cjs --check
node tools/studio/deliveries.cjs --check
node tools/test_vellara_crockery.cjs
node tools/test_vellara_plots.cjs
node tools/test_vellara_deliveries.cjs
```

Rebuild both sets from the checkout into a temporary directory. The shelf tool reads the checked-in meshes even when a separate Kogus rebuild exists. Compare those meshes first.

```sh
contact=$(mktemp -d)
c++ -std=c++17 -O2 -pthread -I. tools/studio/nearfield.cpp -o "$contact/nearfield"
node tools/studio/shelves.cjs --bake "$contact/nearfield" "$contact/kogus"
node tools/studio/deliveries.cjs --bake "$contact/nearfield" "$contact"
for file in kogus/shelves.rgb kogus/shelves.json deliveries.rgb deliveries.json
do
  cmp "$contact/$file" "src/assets/props/vellara/$file" || exit 1
done
```

## Optional private backup

Keep a separate copy of the eleven project PNGs required by the current rebuild. Keep the former `weave.png` separately for older builds. This command packs only those masters, without the third-party inputs or executables. Keep the archive private and outside the checkout.

```sh
(cd ../old-town-originals && python3 -m zipfile -c ../old-town-private-masters.zip \
  album.png prints.png spall.png travel.png \
  ledger-left.png ledger-right.png covers.png distemper.png shutter.png crust.png modelli.png)
```

## Square textures in the renderer

Old Town keeps the original printed sheet, normal, roughness and packed channel coordinates. The [page builder](../src/environment/vellara-pages.js) splits rectangular designs into **square WebGL 2 array layers**. It copies the native texels and adds 16 pixels of neighbouring artwork around each edge. At the outside border the copy follows the source texture's clamp, mirror or repeat setting. The shader takes derivatives before wrapping the UVs. Posters keep their printed proportions and the ceramic grooves still line up with their colour.

The normal pass, weather shaders and materials with packed channels use the same page layout as their matching colour maps. The tracer, original authoring files, shadow cutouts and non-art data retain their own layouts. The ten 128 × 64 RGBE panoramas use spherical projections. A square layout would change how a pixel maps to a direction. Texture aspect ratio is separate from physical texel density, which still depends on the type and scale of each surface.

Run the [offline page test](../tools/test_vellara_pages.cjs) with Node. It checks the packed dimensions of the three bookseller and wall textures. It compares 20,552,960 texels, including the clamped ledger spread, seams, both row orientations and the extra rows of uneven sheets. It also checks that one packed map serves all three material slots and that leaving the district restores the original program.

```sh
node tools/test_vellara_pages.cjs
python3 tools/bundle.py
work=$(mktemp -d)
for weather in clear rain
do
  set --
  if [ "$weather" = rain ]
  then
    set -- --rain
  fi
  python3 tools/test_environments.py index.html --map vellara --tier 3 --portals \
    --texture-hashes --width 1280 --height 720 --fov 65 "$@" --out "$work/$weather" \
    --view -22.18 -28.01 -23.625 1.30 -28.86 --view -1.25 -7.51 -.16 2.18 0 \
    --view 21.96 28.13 17.97 .98 23.22 --view 19 8.4 18.91 1.44 7.25 \
    --view -22.91 10.06 -22.947 2.22 11.045 --view -27.57421 23.54055 -25.9 1.84 1.65 \
    --room 9 1 21.1 -9.91 20.397 -8.898 20.397 4.147 -8.318 \
    --room 4 1 -18.1 26.8 -19.5 26.22 -17.2 3.96 27.23
done
python3 tools/pier_materials.py --review "$work/rain" --dry "$work/clear"
```

The browser harness requires [Playwright and Chromium](visual-targets/README.md). Install ImageMagick with WebP support for the checks against decoded artwork. On a short route, the browser may have skipped some off-screen materials. After the requested images are saved the test turns a separate camera from the last eye position. It records every extra turn and the names of the newly compiled materials under `surfaceCoverage`.

Each report records SHA-256 over the CPU base level and checks the bound sampler, WebGL handle and Three.js upload version. It cannot measure driver residency. The [comparison](../tools/pier_materials.py) verifies each saved frame against its own report. Both weather runs must use the same build, check 70 openings and bind identical shared textures to the same material slots. The 184 shared textures include the slates and tile borders on one 1536 × 1536 sheet, the label atlas, the three oak maps, three runtime newspaper maps and six Kogus maps. Only the damp tread mask is rain-specific.

| Weather | Surface textures | Rectangular designs | Square layers for those designs | Already square, including two ten-layer Pier 07 arrays |
| --- | ---: | ---: | ---: | ---: |
| Clear | 184 | 54 | 134 | 130 |
| Rain | 185 | 55 | 138 | 130 |

The [standing-height review](old-town-benchmark.md) adds ten shared surfaces to the earlier set of 174. The market canvas has colour and normal maps. The spring-house and citrus sheet has colour, normal and roughness. The fishmonger sign, pressed plants, needlework, cutting patterns and hand-tinted prints each have a colour sheet. The wallpaper and plaster sample the same contact atlas. The contribution fades on the lifted edge of a paper tear. The two façade sign plates and the bedroom porcelain have separate material keys.

The review excludes character textures, post-processing targets, simulation lookups and lighting atlases. Use the [tracer and probe instructions](studio-stack.md) to rebuild the lighting independently.

## Shop reflections

### Capture the ten panoramas

Capture the intact shops after updating their geometry, finishes and daylight bake. Use [Playwright and Chromium](visual-targets/README.md) with WebGL 2 and `EXT_color_buffer_float`. Each command builds Classic from source in memory. Run on High in clear weather with no camera or surface audit options. Each destination gets its own `environments.json` so one capture cannot overwrite another report.

```sh
probes=$(mktemp -d)
python3 tools/test_environments.py --source --map vellara --tier 3 \
  --counter-probes --out "$probes/counters"
python3 tools/test_environments.py --source --map vellara --tier 3 \
  --delivery-probe all --out "$probes/deliveries"
sha256sum "$probes"/*/*.rgbe src/assets/props/vellara/*.rgbe
```

| Files | Capture point | How the exporter prevents self-reflection |
| --- | --- | --- |
| `well-street.rgbe` | Room 12 counter | Hides the balance, ewer and fountain receivers |
| `bookseller.rgbe` | Inside the Little Square lamp | Hides the shade, diffuser, brass and inkstand |
| `tanners-west.rgbe`, `tanners-east.rgbe` | Above each workbench | Hides the enamel and polished trim in both workshops |
| `wine-west.rgbe`, `wine-east.rgbe`, `fruit-west.rgbe`, `fruit-east.rgbe`, `well-west.rgbe`, `well-east.rgbe` | Six delivery positions in rooms 4, 5, 8, 9, 12 and 13 | Omits the whole delivery set before batching the room |

The [bottle material](../src/environment/vellara-deliveries.js) projects the reflected and transmitted rays onto the room’s interior box. It then samples the panorama from the same eye used to capture it. This corrects parallax at the walls. The approximation cannot resolve an object moving in front of the bottle or the exact distance to small props inside the room. Broad specular lobes gradually return to the original unprojected lookup.

The shallow tasting glasses above the Wine Street ledges use their own shop’s reflection and blend over the visible print. The opaque labels, corks and wicker around the filled bottles retain their original depth ordering. During capture, shelf glass uses a diffuse substitute so it cannot reflect a previous bake.

Use a single site stem such as `--delivery-probe well-west` to repeat one delivery capture. Room 12 has separate views for the counter and the floor stock. The [exporter](../tools/export_shop_probe.js) reads six linear 112 × 112 faces before tone mapping and averages four directions per panorama texel. A raw RGBE file is 32,768 bytes. The harness rejects empty or non-finite faces, unexpected file sizes and encoded peaks at or below 1.0. Inspect the eye position, peak and SHA-256 in `maps[0].counterProbes` for the four counters or `maps[0].deliveryProbes` for the six deliveries. Single captures still use `maps[0].shopProbe`.

Compare the matching filenames and review differences before replacing a capture. Renderer changes can affect the bytes. The exporter leaves the checkout untouched. After installing any approved files in `src/assets/props/vellara/`, rebuild Classic and review the corresponding rooms. View-dependent highlights use the static capture even after a weather change or a wall collapse.

### Verify PMREM recovery

[Classic](../src/game.js) decodes each RGBE source to a linear half-float texture. Three.js r187 filters it into a prefiltered mipmapped radiance environment map (PMREM) for different roughness levels. Each shop keeps its own cubemap when the sky changes. On context loss, Classic releases the GPU bindings. On restoration it refills only previously requested targets, preserving the texture references held by materials.

Run the two Node checks first. They verify packed HDR samples, exercise the shipped PMREM generator with a stub renderer, and check face and mip submissions across menu startup, weather switches and repeated context losses. They cannot verify GPU pixels.

```sh
node tools/test_vellara_skies.cjs
node tools/test_reflection_precision.cjs
```

For GPU readback, use a test browser that supports `WEBGL_lose_context`. The [restore check](../tools/check_reflection_restore.js) runs after a normal camera capture. Run a separate browser session for each weather state.

```sh
recovery=$(mktemp -d)
python3 tools/test_environments.py --source --map vellara --tier 3 \
  --shelves --restore-check --out "$recovery/clear"
python3 tools/test_environments.py --source --map vellara --tier 3 \
  --shelves --rain --restore-check --out "$recovery/rain"
```

Inspect `maps[0].restored` in each `environments.json`. Expect all ten shop names and the startup sky `sky-0` after loading Old Town. Rain also loads `sky-2`. The check visits every cached half-float cubemap, binds each face at each mip level and reads floating-point RGBA with `gl.readPixels`. It checks the cache reference, WebGL errors, finite samples and a minimum of 25% lit texels. It then forces context loss, requests restoration after 100 ms and repeats the readback. Restoration must complete within 60 seconds and each SHA-256 must match its own pre-loss result in that session.

The [current Chromium 156 review](old-town-benchmark.md#supports-lighting-and-recovery) covered 11 targets in daylight and 12 in rain. Each had six faces, six mip levels starting at 256 × 256 and 524,160 lit texels across the chain. These hashes cover the filtered GPU data. They differ from the RGBE file hashes and exclude the separate planar reflections, shadow maps and final frame. Check the player views separately for visible seams, clipped highlights and reflections from the wrong room.

## Cabinet hardware

Four upstairs key cabinets use the [editable brass plate](../tools/studio/escutcheon.scad). The original is 26 × 64 × 3.2 mm. One closed shell has 916 triangles, two countersinks and a keyhole. The [cooker](../tools/studio/escutcheon.py) checks the welded edges and the dimensions after packing. The header specifies metres.

```sh
python3 tools/studio/escutcheon.py check
node tools/test_vellara_keepsakes.cjs
```

To reproduce the CAD comparison, use OpenSCAD 2021.01 and the [AgentSCAD CLI](https://github.com/Kevoyuan/AgentSCAD/tree/1d7c58e97655f2ac2315bbc5c3e0b562c48006d8). Both operations work locally without a model provider. The wider casting demonstrates a parameter change. Only the 26 mm version goes into the game.

```sh
work=$(mktemp -d)
agentscad rebuild tools/studio/escutcheon.scad --out "$work/base" --no-preview
agentscad inspect "$work/base/escutcheon.stl" --json
agentscad rebuild tools/studio/escutcheon.scad --set plate_width=28 --out "$work/wide" --no-preview
agentscad inspect "$work/wide/escutcheon.stl" --json
python3 tools/studio/escutcheon.py verify --agent-stl "$work/base/escutcheon.stl"
```

[Foil](studio-stack.md#foil-and-pitcher-occlusion) unwraps the pitcher's separate ambient occlusion atlas. Its painted UVs and the two non-overlapping brass layouts remain intact. Foil reduced the pitcher's overlapping pairs from 4,160 to zero. Applying the same unwrap to the balance pan more than quadrupled its seam length and reduced its atlas coverage.
