#!/bin/sh
# Compile the simulation core to a standalone WebAssembly module (no Emscripten needed).
# -ffp-contract=off: never fuse a*b+c, so this build and the native match server (clang, same flag) are bit-identical.
clang++ --target=wasm32 -O3 -flto -nostdlib -ffreestanding -fno-exceptions -fno-rtti \
  -mbulk-memory -std=c++17 -Wall -Wno-unused-function -ffp-contract=off \
  -Wl,--no-entry -Wl,--export-dynamic -Wl,--lto-O3 -Wl,-z,stack-size=262144 \
  -o sim.wasm sim.cpp
