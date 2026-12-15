# Verify the Old Town texture bake

Run [the offline verifier](../tools/studio/old_town_textures.py) to reconstruct the 52 static WebPs used by the Vellara material cache and compare each one byte for byte with its game asset. It stages the existing cookers in a temporary tree without any shipped WebPs. Only a successful run publishes the rebuilt files and a checksum list. The checkout stays unchanged.

Seven WebPs keep their rectangular layouts. These are the three pan maps, the poster and album sheets, the damp tread mask and the open ledger. The renderer handles square WebGL pages separately. This command excludes runtime procedural materials, reflection captures and the C++ lighting bake.

## Inputs

Put these 42 files in one local directory. Keep the private originals outside Git. The verifier never downloads assets.

| Count | Files | Source |
| ---: | --- | --- |
| 5 | `album.png`, `prints.png`, `spall.png`, `travel.png`, `weave.png` | Original project PNGs, held separately from the game. Prints, spall and luggage retain the 1254 × 1254 layout at WebP quality 91, 92 and 87. The original weave is a dye plan for the larger yarn print below. The album keeps its 1536 × 1024 dimensions. |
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

### Bookseller and wall finishes

The verifier runs [paper.sh](../tools/studio/ledger-lamp/paper.sh) in its temporary tree. Each master is converted to sRGB, stripped of alpha and metadata, and scaled to 1024 × 1024. The left and right pages are joined in reading order to make `accounts.webp` at 2048 × 1024 and WebP quality 92. The cover sheet and distemper paint become `bookseller.webp` and `distemper.webp` at 1024 × 1024 and quality 94. All three use WebP method 6. Keep the two pages in their original order. A swapped page fails verification before encoding.

### Cooling rack and runners

The [crust baker](../tools/studio/crust.cjs) uses the [same seam solver](../tools/studio/surface-tile.cjs) as the shutters. It joins the image across a 128-pixel overlap and generates three 1024 × 1024 maps. The base carries sRGB colour, the lossless linear map carries XYZ tangent normals with positive Y up and the grayscale roughness map uses the green channel. The latter two are estimates from image detail. The mesh shapes the cuts, blisters and flattened undersides. To verify the three installed maps without the master, run

```sh
node tools/studio/crust.cjs --check src/assets/props/vellara
```

The [runner baker](../tools/studio/wool.cjs) resamples the two motifs with a Mitchell filter. It computes thread crossings and dye variation on the 2560 × 2560 output grid before encoding at WebP quality 90. A separate 512 × 512 pile map repeats every half metre along the fabric. The new colour includes actual additional yarn detail. The ornament still has the information content of the 1254 × 1254 original. The larger colour map costs approximately 25.3 MiB extra at RGBA8 with full mip levels.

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

From the repository root, choose a new or empty destination outside both the checkout and the originals directory.

```sh
python3 tools/studio/old_town_textures.py \
  --originals ../old-town-originals \
  --foil ../foil/target/release/foil \
  --out ../old-town-rebuilt
(cd ../old-town-rebuilt && sha256sum --check SHA256SUMS)
```

The output mirrors `src/assets/` and includes diffuse and OpenGL normal pairs, foliage, Pier 07 sheets, posters, household atlases, woven runners, the three bread maps, Modelli fashion studies, ledger pages, book covers, wall paint, shutter grain and relief, tread wetness, brass PBR textures and ewer ambient occlusion. A mismatch fails the run. Check the named source, recipe and tool versions before replacing any production assets.

## Optional private backup

Keep a separate copy of the twelve original project PNGs. This command packs only those masters, without the third-party inputs or executables. Keep the archive private and outside the checkout.

```sh
(cd ../old-town-originals && python3 -m zipfile -c ../old-town-private-masters.zip \
  album.png prints.png spall.png travel.png weave.png \
  ledger-left.png ledger-right.png covers.png distemper.png shutter.png crust.png modelli.png)
```

## Square textures in the renderer

Old Town keeps the original printed sheet, normal, roughness and packed channel coordinates. The [page builder](../src/environment/vellara-pages.js) splits rectangular designs into **1:1 WebGL 2 array layers**. It copies the native texels and adds 16 pixels of neighbouring artwork around each edge. At the outside border the copy follows the source texture's clamp, mirror or repeat setting. The shader takes derivatives before wrapping the UVs. Posters keep their printed proportions and the ceramic grooves still line up with their colour.

The normal pass, weather shaders and materials with packed channels use the same page layout as their matching colour maps. The tracer, original authoring files, shadow cutouts and non-art data retain their own layouts. The two 128 × 64 RGBE panoramas for Well Street and Little Square use spherical projections. A square layout would change how a pixel maps to a direction. Texture aspect ratio is separate from physical texel density, which still depends on the type and scale of each surface.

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

Each report records SHA-256 over the CPU base level and checks the bound sampler, WebGL handle and Three.js upload version. It cannot measure driver residency. The wet view has 161 square surface textures, including the two ten-layer Pier 07 arrays. Of these, 54 use 134 square layers for rectangular designs. The other 107 already have square dimensions. The 160 common bindings must agree between weather states. Only the damp tread mask is rain-specific.

The review excludes character textures, post-processing targets, simulation lookups and lighting atlases. Use the [tracer and probe instructions](studio-stack.md) to rebuild the lighting independently.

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
