#!/usr/bin/env bash
# Build a native CLI without writing machine-specific files into the source tree.
set -eu
here=$(CDPATH='' cd -- "$(dirname -- "$0")" && pwd)
build=$(mktemp -d "${TMPDIR:-/tmp}/pier-bake.XXXXXX")
trap 'rm -f "$build/bake"; rmdir "$build"' EXIT
"${CXX:-c++}" -std=c++17 -O3 -pthread -ffp-contract=off "$here/bake.cpp" -o "$build/bake"
"$build/bake" "$@"
