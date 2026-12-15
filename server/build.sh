#!/bin/sh
# Linux. Install the distribution's wabt package with its matching wasm2c
# runtime, GCC/G++, Python 3 and patch. All generated code stays in the build.
set -eu
here=$(CDPATH= cd -- "$(dirname "$0")" && pwd)
old="$here/../versions/salvo-v52"
out=${1:-"$here/build"}
cc=${CC:-gcc}
cxx=${CXX:-g++}
prefix=${WABT_PREFIX:-/usr}
if [ ! -x "$prefix/bin/wasm2c" ] || [ ! -f "$prefix/src/wasm2c/wasm-rt-impl.c" ]; then
  echo 'Install wabt (tested on Ubuntu 24.04 / Debian 13) or set WABT_PREFIX to its usr directory.' >&2
  exit 1
fi
prefix=$(CDPATH= cd -- "$prefix" && pwd)
runtime="$prefix/src/wasm2c"
mkdir -p "$out"
cd "$out"
# Stage the inputs so both the archive and the browser assets stay read-only.
cp "$here/../src/assets/sim.wasm" simulation.wasm
"$prefix/bin/wasm2c" -n salvo simulation.wasm -o simulation.c
# Compile the module and runtime with identical explicit bounds checks.
# Do not let the optimizer fuse expressions across WebAssembly operations.
objects=""
for file in simulation.c "$runtime"/wasm-rt-*-impl.c "$runtime"/wasm-rt-impl.c; do
  "$cc" -std=gnu11 -O1 -ffp-contract=off -fno-strict-aliasing -DWASM_RT_USE_MMAP=0 \
    -I"$runtime" -c "$file" -o "$(basename "$file" .c).o"
  objects="$objects $(basename "$file" .c).o"
done
q="$old/server/vendor/quickjs"
for part in quickjs libregexp libunicode cutils dtoa; do
  "$cc" -std=gnu11 -O1 -D_GNU_SOURCE -DCONFIG_VERSION="\"$(cat "$q/VERSION")\"" \
    -c "$q/$part.c" -o "$part.o"
done
mkdir -p scripts/server
cp "$old"/salvoscript.js "$old"/devices.svs "$old"/game.template.html scripts/
cp "$old"/server/gen_script_bundle.py "$old"/server/script_host.js scripts/server/
python3 scripts/server/gen_script_bundle.py
patch --batch --fuzz=0 -o match_server.cpp "$old/server/match_server.cpp" < "$here/classic.patch"
python3 "$here/bindings.py"
"$cc" -std=gnu11 -O2 -fno-strict-aliasing -DWASM_RT_USE_MMAP=0 \
  -I. -I"$runtime" -c "$here/bridge.c" -o bridge.o
"$cxx" -std=c++17 -O2 -ffp-contract=off -fno-strict-aliasing -DWASM_RT_USE_MMAP=0 \
  -I. -I"$runtime" -Iscripts/server -I"$old/server" -pthread \
  match_server.cpp bridge.o $objects \
  quickjs.o libregexp.o libunicode.o cutils.o dtoa.o -lm -o match_server
