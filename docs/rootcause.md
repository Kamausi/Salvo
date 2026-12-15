# Rootcause understory for Old Town

The [offline cooker](../tools/studio/rootcause.cjs) grows three woodland ferns and three fescue clumps with [Rootcause 0.1.0](https://github.com/wrong-nebula/rootcause/tree/3c993c50bb1ac86576d937660b1fc7a65131b9a1). The six templates use 631,179 bytes before bundling. Their placement belongs to Vellara. Streets, shop footprints and the existing square trees retain their original geometry.

## Sources and adaptation

Rootcause is MIT licensed. Keep [the notice](../licenses/Rootcause.txt) with the cooked assets. The [manifest](../src/assets/props/vellara/rootcause/fronds.json) records each input script, upstream geometry hash, GLB digest, packed digest and exact vertex and triangle counts. Rootcause supplies procedural plant geometry and colour. No external scan library, reference photographs or online service is involved.

The build checks the upstream license, JavaScript wrapper and WebAssembly bytes against pinned SHA-256 values. It checks that the module has zero imports. Each recipe starts a fresh session, requests summer foliage in metres, and exports a Y-up Three.js GLB. The reader is specific to the pinned exporter’s untransformed leaf arrays. It will need review before an upstream update.

- **Dryopteris** uses fourteen arched strips from the generator. To preserve the silhouette at grazing angles, the cooker follows each strip’s centre line with a narrow triangular stem. It measures the cupped edges to form thirteen pairs of folded leaflets. Some of the crown and blade thickness are artistic choices. The frond cutouts cast geometry shadows.
- **Festuca** keeps the shape, lean, colour and taper of 105 seeded blades. The seven root clusters converge at the paving scale. All bases touch the soil and a slight centre fold catches light along the blade.
- **In Classic** the [loader](../src/environment/vellara-fronds.js) uses the same quantized layout as [other props](../src/environment/props.js), plus three bytes of linear colour per vertex. The UV pair holds light transmission and normalized wind weight. Root vertices remain stationary. The existing [town herb shader](../src/environment/verge.js) and its depth pass share the same wind clock. The player downloads neither the authoring engine nor the GLBs.

## Placement

Call `vellaraFronds(species, x, groundY, z, yaw, scale, seed)` from Old Town’s decoration pass. The three optional arguments default to zero radians, unit scale and seed zero. The unsigned seed modulo three chooses the template. Use the actual local soil height and inherit the owner of the planter or permanent ground. Multiply the following clearances by scale. They include full gust displacement at unit scale.

| Species | Suitable location | Root radius | Canopy radius | Height limit | Triangles per plant |
| --- | --- | ---: | ---: | ---: | ---: |
| `fern` | Damp or shaded ground | 7 mm | 350 mm | 173 mm | 8,260 |
| `tussock` | Sunny paving joints and soil margins | 56 mm | 310 mm | 205 mm | 1,680 |

## Rebuild and verify

The offline checks run from the repository root with Node.js and the bundled Three.js r187.

```sh
node tools/studio/rootcause.cjs --check
node tools/test_vellara_fronds.cjs
node tools/test_verge.cjs
```

For a fresh bake, obtain the pinned source once. The following commands use a separate work directory.

```sh
work=$(mktemp -d)
git clone https://github.com/wrong-nebula/rootcause.git "$work/rootcause"
git -C "$work/rootcause" checkout --detach 3c993c50bb1ac86576d937660b1fc7a65131b9a1
node tools/studio/rootcause.cjs --verify "$work/rootcause"
```

`--verify` regenerates the six GLBs and compares the packed bytes, metadata and license entirely in memory. Use `--cook` with the same checkout to write the reviewed output after changing a recipe. Rerun the three checks and rebuild Classic with `python3 tools/bundle.py`.

The checks exercise the actual loading, material and batching paths. They verify the six silhouettes’ dimensional limits, grounded roots, triangle winding, normal lengths, UV and colour ranges, wet and dry material variants, matching wind in colour and shadow passes, shared source caching and deterministic rescaling. Inspect the resulting plants at player height in dry and rainy scenes to assess composition and contact with the local paving.
