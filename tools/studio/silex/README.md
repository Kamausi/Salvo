# Old Town copper drain shoe

[Open the four-view drawing](outlet.svg) or edit [the Silex profile](outlet.slx). The drawing checks the copper outlet used by the four running drains in Vellara. It is a game geometry reference. The volume field in the title block has no physical meaning for this open surface.

![Front, side, top and isometric views of the rolled copper drain shoe](outlet.svg)

## Dimensions

The origin is at pavement height on the wall plane. Positive Y points up, positive Z away from the wall. Dimensions come from [vellaraOutlet](../../../src/environment/piazza.js) and the [rain assembly](../../../src/environment/vellara-rills.js).

| Measurement | Value |
| --- | --- |
| Shaft centre above paving and out from wall | 360 mm up, 115 mm out |
| Entry outside and inside diameters | 110 mm and 102 mm |
| Centreline bend | 150 mm radius through 1.10 radians |
| Straight length from tangent to lip | 116 mm |
| Widest rolled diameter | 122 mm |
| Overall width, height, depth | 122 × 239 × 267 mm, rounded |
| Water axis at exit | 5 mm from the lower inner lip |

## Check the recipe

Use the standalone [Silex v0.6.1 CLI](https://github.com/silex3d/silex/releases/tag/v0.6.1), source revision [f2f0880](https://github.com/silex3d/silex/tree/f2f0880f969d70d07877c872cdc4b49f066db3ee). The release Linux x64 executable requires glibc 2.43. If unavailable, use a native build of that revision. Run from the SALVO root with Node.js and a local executable.

```sh
node tools/studio/silex/check.cjs /path/to/silex
node tools/test_vellara_rills.cjs
```

The first command exports a temporary OBJ. It checks the 540 ordered positions within one micrometre, the full triangle winding after splitting the 520 quads and the four stream origins. Silex reports an open shell because the outer and inner skins have separate 20-edge contours where they join the shaft. Repairing or capping those edges would alter the joint. The final check regenerates the drawing and compares its bytes. The second command checks the installed Classic supports, rain impacts and reset.

After an intentional shape change, regenerate the drawing from the repository root. Silex evaluates the recipe's OBJ export during drawing, so run it in a scratch directory.

```sh
root="$PWD"
out="$(mktemp -d)"
(cd "$out" && /path/to/silex draw "$root/tools/studio/silex/outlet.slx" outlet.svg)
cp "$out/outlet.svg" tools/studio/silex/outlet.svg
```

## Tool credits

Silex runs as an external authoring tool. Its [grid API](https://github.com/silex3d/silex/blob/f2f0880f969d70d07877c872cdc4b49f066db3ee/src/script.rs#L2183-L2193) joins the stations around the circumference. The game uses its existing Three.js mesh and imports no Silex engine code, assets or binaries. The upstream tool offers [AGPL-3.0-only and commercial licensing](https://github.com/silex3d/silex/blob/f2f0880f969d70d07877c872cdc4b49f066db3ee/README.md#L71-L76).
