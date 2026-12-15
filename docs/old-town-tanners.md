# Old Town · Tanners’ Lane

Open the [Old Town walk](old-town-guide.md) and press **7**. Approach the counter, look down and follow the cotton thread from the little spool to the ivory cloth. Step to the side to see the inside of the flywheel. Look up at the wall, turn around and step back through the street door. The other workroom is across town, on the east side.

## The two workshops

The [workroom study](visual-targets/vellara-workrooms.png) sets the target for the light on the wall, the fabric, the dark outline of the machine and the height of the displays. The lower right panel is the tailor. The walk keeps the original stair, wall openings, window orientation and standing space in each shop.

| West workroom | East workroom |
| --- | --- |
| [![West counter](visual-targets/frames/vellara-tanners-shop.webp)](visual-targets/frames/vellara-tanners-shop.webp) | [![East entrance](visual-targets/frames/vellara-tanners-entry.webp)](visual-targets/frames/vellara-tanners-entry.webp) |
| [![Thread crossing the arm](visual-targets/frames/vellara-tanners-needle-west.webp)](visual-targets/frames/vellara-tanners-needle-west.webp) | [![The crank and wheel from the right](visual-targets/frames/vellara-tanners-wheel-east.webp)](visual-targets/frames/vellara-tanners-wheel-east.webp) |
| [![Sleeve and bodice](visual-targets/frames/vellara-tanners-prints.webp)](visual-targets/frames/vellara-tanners-prints.webp) | [![The second workroom’s fashion study](visual-targets/frames/vellara-tanners-red.webp)](visual-targets/frames/vellara-tanners-red.webp) |
| [![Five rolled bolts of cloth](visual-targets/frames/vellara-tanners-wicker.webp)](visual-targets/frames/vellara-tanners-wicker.webp) | [![Looking up the stairs from the workbench](visual-targets/frames/vellara-tanners-return.webp)](visual-targets/frames/vellara-tanners-return.webp) |
| [![West doorway from the counter](visual-targets/frames/vellara-tanners-west-door.webp)](visual-targets/frames/vellara-tanners-west-door.webp) | [![East doorway from the basket](visual-targets/frames/vellara-tanners-east-door.webp)](visual-targets/frames/vellara-tanners-east-door.webp) |

These are reduced 1440 × 810 copies of 3840 × 2160 Classic frames. The capture tool hides the HUD. Each view uses a standing eye height of 1.62 m. Close studies narrow the field of view to inspect small parts.

### What to look for

Compare the [west pattern rail from the side](visual-targets/frames/vellara-tanners-profile.webp) with the [east pattern pieces face on](visual-targets/frames/vellara-tanners-tissue.webp). On the [shaded east counter](visual-targets/frames/vellara-tanners-stock.webp), the handwheel and cabinet are harder to read against the wall. Check that view again before signing off the shop lighting.

- **Patterns.** The two [fashion studies](../src/assets/props/vellara/modelli.json) each occupy 204 × 272 mm of paper. The card and swatch mount above the stair sign. Farther along the wall, notches interrupt the clothier’s sleeve pattern. A beech rule hangs from a pin through its upper brass shoe. The [paper geometry](../src/environment/vellara-taglio.js) keeps wall ownership separate from the cabinet.
- **Fabrics.** See how the tape curves over the stack and the cloth passes beneath the foot. Look down into the basket. Forty uprights hold 21 alternating rows of wicker. Five bolts lean away from one another, with wound edges around hollow cores. The baskets take the two existing luggage positions on the shop floors. The bedroom luggage stays in place.
- **Metal.** The Vellara machine is a fictional hand-crank model. The [reference photographs](credits.md) informed the dipped arm, gilt lettering, dark lacquer, polished rim and wooden handle. The transfer wraps continuously around the arm and down to the foot. Walk to the side to check the highlight across the curve. The static captures cover a room each. They do not track moving objects or a newly opened roof.
- **Light.** [Daylight](old-town-daylight.md) still comes through the actual openings. Each workshop has a [separate reflection](studio-stack.md#tanners-lane-reflections) for the enamel and hardware. A short-range diffuse bake adds local contact and colour between the objects on each bench. The game keeps shadows under these small items fixed to the bench when the room changes.

## Rebuild the short-range lighting

[The exporter](../tools/studio/workroom.cjs) runs the game’s own workbench generator with Three.js r187. It emits local positions, normals, triangle corners and approximate diffuse colours. Fabric uses average dye colours. A [small C++ adapter](../tools/studio/nearfield.cpp) reuses the [Pier 07 tracer’s](../modes/pier-07/tools/bake.cpp) BVH, sample sequence and cosine-weighted directions. The bake uses 768 paths per vertex, up to five bounces, a 0.25 mm surface offset and a smooth fade to neutral at 100 mm per segment. Direct sun and distant room light stay in their existing passes.

Both shops emit 32,770 vertices and 47,730 input triangles each. The [196,620-byte transfer](../src/assets/props/vellara/workroom.rgb) stores west then east, with three linear bytes per vertex. The renderer blends 72% of that response with 28% unoccluded fill as it builds the colour buffer. Shelf spools reuse their geometry without inheriting the counter’s shadows.

Run from the repository root with Node, Python 3 and a C++17 compiler.

```sh
work=$(mktemp -d)
c++ -std=c++17 -O2 -pthread -I. tools/studio/nearfield.cpp -o "$work/nearfield"
python3 tools/studio/test_nearfield.py "$work/nearfield"
node tools/studio/workroom.cjs --bake "$work/nearfield" "$work/out"
node tools/studio/workroom.cjs --check
cmp "$work/out/workroom.rgb" src/assets/props/vellara/workroom.rgb
```

The [manifest](../src/assets/props/vellara/workroom.json) pins the ordered vertices, faces and output. Compare the binary on the same toolchain. Floating-point differences across platforms can change individual bytes. The analytic test covers empty space, coplanar contacts, coloured bounce, a submillimetre gap and repeatability across thread counts. The asset check samples three 52 mm squares on the cutting board. The average raw response in this bake was 1.000 on an open corner, 0.229 under the wooden plinth and 0.183 beneath the cushion base.

At the front of the board, check the ivory cloth between the printed flowers. A fold crossed the edge by 1.29 mm and showed two brown flecks. The [surface check](../tools/test_vellara_tailor.cjs) now clips each triangle edge against the front of the board. The lowest cloth clearance above the worktop measures 1.06 mm. The hanging tape clears it by 1.78 mm.

After changing the geometry or dyes, review the two layouts and replace both transfer files together. Refresh the [room lighting](old-town-daylight.md), then the [two workshop captures](studio-stack.md#tanners-lane-reflections). Rebuild Classic before reviewing the new frames.

## Repeat the visual check

```sh
node tools/test_vellara_tailor.cjs
node tools/test_vellara_hamper.cjs
node tools/test_vellara_taglio.cjs
node tools/test_vellara_workshops.cjs
node tools/test_vellara_skies.cjs

work=$(mktemp -d)
git show df5bd07e81a40a15cdbcf9b9b6c1d9541e3a95ac:index.html > "$work/before.html"
for pass in before after
do
  entry=index.html
  if [ "$pass" = before ]; then entry="$work/before.html"; fi
  python3 tools/test_environments.py "$entry" --map vellara --tanners-lane \
    --portals --tier 3 --texture-hashes --width 3840 --height 2160 --out "$work/$pass"
done
python3 tools/compare_environments.py "$work/before" "$work/after" --walk \
  --out "$work/tanners.html"
```

[The approach test](../tools/test_vellara_workshops.cjs) starts each walk on the street and crosses the door using the native simulation. It checks stance, body clearance and line of sight against the map boxes at both the requested and reached positions. It repeats all 16 walks in the static layout, the intact destructible layout and after both roofs open. Inspect smaller objects and the view back into the street in the captures.
