# Find and check Old Town environment assets

Use Python 3.11+ from the repository root. The first command with `--fetch` downloads three pinned README files to a private cache outside the checkout. Every search verifies their SHA-256 hashes and runs locally. The script never visits a listed site, executes downloaded code, or installs an asset.

```sh
cache="$HOME/.cache/salvo/catalogs"
python3 tools/studio/sources.py "$cache" --fetch --topic scan
python3 tools/studio/sources.py "$cache" --topic prop --query fruit --json
python3 tools/studio/sources.py "$cache" --topic surface --query cc0
python3 tools/studio/sources.py "$cache" --topic blender --query pbr
python3 -m unittest tools.studio.sources_test
```

For the abandoned dining tables, the fruit search locates a food prop pack. Inspect the listing for format, scale, material quality and licensing before considering it for the game. For walls and floors, start with the scan and surface results. Searches match every word within an entry. JSON includes the upstream line links for duplicate listings. The results include tools and tutorials as well as providers.

## Provenance

| Cache file | Exact source |
| --- | --- |
| `fronkon.md` | [FronkonGames](https://github.com/FronkonGames/Awesome-Gamedev/blob/fc0f586ffe178305f9de183900ea21019e4ad5f8/README.md) |
| `toolkit.md` | [GameDev Toolkit](https://github.com/GameDev-Toolkit/awesome-GameDev-tool/blob/27f3c6640c77f37cadb35c6432b01f22b4438cbc/README.md) |
| `gravity.md` | [TeamGravity](https://github.com/teamgravitydev/gamedev-free-resources/blob/076b1cb70532ae4ca3cef8b5d0910069151d517e/README.md) |

Offline machines can use copies of these exact raw files. If a cache hash fails, inspect the file and retry in an empty directory. To update a pin, review upstream changes and update both the commit and raw byte digest in [sources.py](../tools/studio/sources.py). Keep catalogs and source downloads out of Git.

## Check one local asset

```sh
assets=src/assets/environment/riviera
python3 tools/studio/sources.py "$cache" --check "$assets/materials.json" "$assets/clay_roof_tiles_02_diff.webp"
```

Use the [existing manifest](../src/assets/environment/riviera/materials.json) as a template. Each record in `textures` identifies one file by basename, its HTTPS listing on an indexed domain, creator credits and both SHA-256 digests. Supply `terms` and `license` on that record or as shared defaults. The checker hashes the selected file. Add `--original /path/to/upstream-file` to verify the original download too. Require `originalChecked` to be true for new imports.

Catalog inclusion and a “free” label confer no rights. For Poly Haven's documented CC0 1.0 listings the existing manifest fields suffice. For other listings, including Fab and ambientCG, record a per-item `clearance` object with the reviewer's name in `reviewer` and explicit booleans `commercialUse` and `redistributionInGame`. Both must be true. Keep evidence of the terms, entitlement and attribution with the review. The tool checks the declaration and file integrity. A human must confirm the license covers the specific files and shipping format, including extractable assets in a standalone HTML build. For downloaded Fab slots also [verify the local cache](studio-stack.md#review-a-local-fab-cache).
