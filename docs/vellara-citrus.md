# Old Town gate plants

The [street references](visual-targets/README.md#gate-streets) show staggered pots, narrow bay leaves and citrus growing on warm walls. Compare the outer leaves on sunlit walls with the sheltered foliage under the west-facing windows. Young shoots should stay mostly green. Look for a little more curl, amber colour and movement at the older exposed tips.

## How exposure works

When the map loads, [the plant builder](../src/environment/vellara-citrus.js) checks the late-morning sun at a point 70% along each blade. The calculation accounts for the wall direction, the slope of the trained leaf and obstructions from house and perimeter bounds. A leaf facing the wall or sheltered by another building keeps its normal ageing pattern. Only the outer 48% of the blade takes on amber. The seed, pot positions, fruit and branching pattern stay fixed.

The idea comes from [PhysStudio’s plant wilting study](https://github.com/zju3dv/PhysStudio/blob/main/plant_wilting/README.md#L47-L55), which links water content to stiffness while anchoring the roots. SALVO approximates long-term exposure from one sun direction. It does not simulate water transport, leaf-on-leaf shadowing or a response to rain during a match. The implementation uses the existing WebGL2 foliage and shadow batches. No third-party code, models or simulation data were imported for this change.

## Review in game

Use Old Town at standing eye height. Try a 36° vertical field of view to inspect the tips, then 58° to check the scale against the doors. The engine supplies the floor and eye height. Coordinates are in metres.

| View | Camera X, Z | Look at X, Y, Z |
| --- | --- | --- |
| Sunlit citrus | 21.16, 16.93 | 20.89, 0.74, 16.14 |
| Shaded citrus | −24.86, −13.65 | −24.14, 0.74, −13.44 |
| Sunlit bay | 24.87, 13.21 | 24.14, 0.66, 13.44 |
| Bay above the drain | 18.53, −16.92 | 18.87, 0.74, −16.14 |

Run `node tools/test_vellara_citrus.cjs` for branch attachment, wind and sun exposure. The test compares one identical plant under open, partially blocked and fully blocked sunlight. Run `node tools/test_verge.cjs` for geometry, doorway clearance, destruction ownership, weather changes and draw batches.
