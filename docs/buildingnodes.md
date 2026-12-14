# Old Town facade studies in Blender

Use this optional authoring tool to study the Vellara exterior wall modules and to check new trim against the playable openings. It builds the current Old Town houses, shops, annexes and bell towers from the local simulation. It leaves the game, collision data, window art and map layout untouched.

## Generate the study

Use Python 3.10+, Node.js 20+ and Blender **4.3.2** on the command path. From the repository root, download the single reviewed upstream source file into a temporary directory.

```sh
work=$(mktemp -d)
revision=30d54052261de75d07b92e3381a777ce6afbe0b6
curl --fail --location "https://raw.githubusercontent.com/Durman/BuildingNodes/$revision/__init__.py" \
  --output "$work/BuildingNodes.py"
python3 tools/studio/buildingnodes.py "$work/BuildingNodes.py" "$work/facades" --render
```

The Python wrapper verifies SHA-256 `a0ff97fddb6ecd1ad78e6b1fec89389cff6b109f6c4f0ea137b5126d975ae432` before launching Blender. A matching local file works offline. Blender starts with factory settings and automatic script execution disabled. The worker calls the add-on's `BuildingStyleNode.execute` in memory without registering UI classes or timers. There is no persistent install.

- **old-town.blend** contains editable meshes grouped by building. One Blender unit is one metre. Salvo coordinates `(x,y,z)` map to `(x,-z,y)`. The four albedo and OpenGL normal plates are packed in the file.
- **plan.json** records the installed native layout, simulation and floorplan hashes, aperture coordinates and wall collider readback.
- **review.json** records the verified geometry counts. A failed check exits with an error and produces no success report.
- **bakers-row.png** is an optional Cycles CPU render of West Bakers’ Row, room 10. Omit `--render` to skip it. The camera isolates this house for the facade study. All other buildings remain available in the viewport. This is a shell review, with roofs, interiors, glazing and gameplay deliberately excluded.

## Edit and check

Use the nested **Study trim** collections to adjust beveled jambs, lintels, drip edges and sills. Keep the `sim_id` custom property on each masonry panel. Save a new Blender file and check it against the current native survey. The check needs no copy of BuildingNodes.

```sh
python3 tools/studio/buildingnodes.py --check "$work/facades/old-town.blend" "$work/recheck"
```

Each command expects a new output directory. Substitute the edited file path when validating changes. The checker uses the active scene and view layer. Keep the study meshes visible in that layer.

The current `storeys-1-fracture3` plan covers **22 buildings, 88 elevations and 216 native wall slots**. The style divides the walls at each jamb, head and sill. Empty BuildingNodes panel shells reserve openings. The resulting 444 masonry panels must fill their assigned native footprints and height intervals to within 0.02 mm. The check compares evaluated bounds, so it detects a shifted or missing wall but cannot certify arbitrary topology.

A Blender BVH checks the evaluated mesh surfaces, including trim. Nine rays per opening cross the wall at the center and near the edges, 2 mm inside each opening. All 630 rays across 42 doors and 28 windows must pass. These samples can miss thin obstructions between rays. Inspect any new modeled detail from both sides before using it in the game.

## Sources

[BuildingNodes 1.0.2](https://github.com/Durman/BuildingNodes/blob/30d54052261de75d07b92e3381a777ce6afbe0b6/__init__.py) by Soluyanov Sergey declares GPLv3. Its external Python source stays out of the game bundle and generated scene. Existing CC0 Poly Haven plates use Rob Tuytel’s plaster and Amal Kumar’s monastery stone. See the [texture receipts](../src/assets/environment/riviera/materials.json).
