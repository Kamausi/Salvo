#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
# Lighting scratch may be a large noexec volume. Keep C++ compilation in TMPDIR.
work=$(mktemp -d "${LIGHTING_TMPDIR:-${TMPDIR:-/tmp}}/pier-light.XXXXXX")
trap 'rm -rf "$work"' EXIT
node tools/scene.mjs "$work/scene.txt" "$work/scene.json"
bash tools/bake.sh "$work/scene.txt" "$work/lightmap.bin" "$work/probes.bin" "${1:-768}" 5 "${2:-4}" > "$work/bake.json"
for f in lightmap.bin probes.bin scene.json bake.json; do cp "$work/$f" "assets/$f"; done
cat assets/bake.json
