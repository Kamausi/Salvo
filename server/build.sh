#!/bin/sh
# Builds the dedicated match server from the same sim.cpp the browser runs.
# clang is required for the sim: its native float code is bit-identical to the clang WebAssembly build,
# which is what lets clients replay server matches exactly (gcc rounds a few expressions differently).
set -e
cd "$(dirname "$0")"
command -v clang++ >/dev/null || { echo "clang++ is required (the sim must match the WebAssembly build bit for bit)"; exit 1; }
clang++ -std=c++17 -O2 -DNATIVE -ffp-contract=off -c ../sim.cpp -o sim_native.o
# Salvo Script runs on the embedded QuickJS engine (vendor/quickjs, MIT licence); its objects are built once
Q=vendor/quickjs; mkdir -p obj
for f in quickjs libregexp libunicode cutils dtoa; do
  [ obj/$f.o -nt $Q/$f.c ] || clang -O2 -D_GNU_SOURCE -DCONFIG_VERSION="\"$(cat $Q/VERSION)\"" -w -c $Q/$f.c -o obj/$f.o
done
python3 gen_script_bundle.py
clang++ -std=c++17 -O2 -Wall -Wno-misleading-indentation -pthread match_server.cpp sim_native.o obj/*.o -lm -o match_server
echo "built server/match_server"
