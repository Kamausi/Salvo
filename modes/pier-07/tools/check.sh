#!/usr/bin/env bash
# Offline checks. The optional browser test requires a local Chromium installation.
set -eu
cd "$(dirname "$0")/.."
for file in src/*.mjs tools/*.mjs tests/*.mjs; do node --check "$file"; done
python3 tests/assets.py
python3 tests/bake.py
node tools/import-operator.mjs --check
node tests/world.mjs
node tests/environment.mjs
node tests/movement.mjs
node tests/pad.mjs
node tests/actors.mjs
node tests/take.mjs
node tests/audio.mjs
node tests/acoustics.mjs
