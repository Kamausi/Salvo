# Check a lighting toolchain change

Start with an unmodified checkout and keep the existing bake until the comparison passes. A CPU compiler can change irradiance bytes. A browser or driver can change how the linked shader reads them. These checks separate the two.

## Compare two builds of the tracer

Run from the repository root with Python 3.11 or later. Both compilers must be on the path, or pass absolute paths to the two executables.

```sh
python3 modes/pier-07/tests/bake.py
CXX=g++ SALVO_COMPARE_CXX=clang++ \
  python3 modes/pier-07/tests/bake.py Bake.test_compiler_parity
CXX=g++ SALVO_COMPARE_CXX=clang++ SALVO_COMPARE_LD=lld \
  python3 modes/pier-07/tests/bake.py Bake.test_compiler_parity
```

The optional [comparison](../modes/pier-07/tests/bake.py) compiles the [shipping C++ tracer](../modes/pier-07/tools/bake.cpp) twice with contraction and fast math disabled. Run it once with just the candidate compiler, then specify the candidate linker to isolate any change. Use different executables for the compiler comparison. The test rejects two paths to the same binary unless a linker was explicitly selected.

Eight planes cast partial shade on a mapped receiver. The 18 triangles exercise BVH traversal. The test checks the shadow gradient, finite RGB values and exact lengths of newly written files. It compares the full 16 × 16 atlas and the directional coefficients for a 2 × 2 × 3 probe lattice one byte at a time. The 64 occupied texels and 12 probes use 768 samples each at a depth of five bounces, giving 58,368 paths.

On Linux x86-64, GCC 14.2 and Clang 19.1.7 agreed, including a second Clang run with LLD 19.1.7. The fixture produced the following SHA-256 digests.

| Output | SHA-256 |
| --- | --- |
| Atlas | `e5c1d114cd908eebf19dee90640af109dadc738aa5ffd24f91f043b400b6e236` |
| Probes | `653c01c84d68207278d9092f3256651090e2355357c4f30ba0affb3ef148852f` |

A mismatch reports the first differing byte and largest absolute float error. Check target architecture, math library and flags before changing any reference. Repeat the [district bake](old-town-textures.md) and the camera review before adopting a toolchain. This fixture alone cannot establish production throughput or accuracy across a whole map.

## Read back the linked WebGL programs

Install Playwright and Chromium as in the [Walk workflow](../.github/workflows/old-town-walk.yml). These commands use the repository’s GLSL and the trusted Classic build. They only write review output.

```sh
python3 tools/test_walk_exposure.py --shader-review dist/exposure
python3 tools/test_environments.py index.html --map vellara --tier 3 \
  --view -21.84 25.8 -23.72 1.02 27.54 --shader-review --out dist/shop
```

The first review runs against the available render target. On a float-capable browser it repeats with float color attachments disabled. The second takes a player-height view in the map. Use `--rain` and a separate output directory to check the wet path. Browser automation defaults to headless Chromium. For desktop GL use `PIER_MESA=1` with a display.

1. Extract the ZIP and open `programs.json`. Look up the program by its name and declared material type. The index records active attributes, their binding locations, and the active uniform names, array lengths and numeric WebGL types.
2. Open the referenced `.vert` and `.frag` files. Each filename starts with the SHA-256 of the exact GLSL submitted to the driver, including Three.js defines, precision declarations and expanded includes. Identical stages share a file.
3. Compare captures on either side of a change. The [reviewer](../tools/review_programs.js) recompiles each pair in a temporary program on the same context, binds the observed attribute locations and compares the linked interface. The [packager](../tools/glsl_review.py) verifies every archive member by reading it back. A link failure or a changed interface fails the review. Programs already evicted from the renderer’s cache are outside the snapshot.

A successful link can still produce the wrong picture. The [exposure test](../tools/test_walk_exposure.py) uploads a packed unsigned-integer texture, extracts the high byte with shifts and masks, reverses BGR into RGB, then reads back the adapted gain. A CPU reference locates all 135 offset samples independently of GLSL matrix storage. A second card puts a brighter patch in the middle to check edge weights. Neutral grey alone cannot reveal a red/blue swap.

## Recover a damaged scene

Losing the WebGL context invalidates every graphics handle. Three.js r187 rebuilds its renderer caches on recovery. A hidden instance can still have a disposal callback pointing at the old vertex array. A match restart can then trigger `INVALID_OPERATION` even if the first recovered frame looked correct.

Classic releases the old instance, geometry and uploaded texture bindings during context loss. The release includes shader page arrays and masks, skips untouched source textures and leaves render targets to their owners. CPU geometry and material references survive. Sun shadows and planar reflections are invalidated for the first draw. The sky and shop filters refill their existing targets.

Run `node tools/test_reflection_precision.cjs` for hidden instances, shared textures, repeated cleanup and the stationary-camera mirror test. Then run the [window recovery sequence](environment-checks.md#east-well-street-window) from the packaged HTML. Compare the GPU output for every face and roughness level, render the broken window again, **then restart**. A successful texture readback alone misses errors during disposal.

## Where the external projects fit

[Filoppi’s HLSLDecompiler](https://github.com/Filoppi/HLSLDecompiler) targets the DirectX bytecode path. Classic owns its GLSL ES source. The optional archive gives us the linked inputs directly through WebGL 2 and keeps the game free of inspection hooks.

The [Angelo Python branch](https://github.com/call-me-sensei-app/cpython/blob/f6ca81992cb2b11072d350e4b9b52d15231cb48f/README.md) is a candidate for timing offline cooks. The [LLVM branch](https://github.com/call-me-sensei-app/llvm-project/blob/96dc7a7b946050a174cdc0e837b77f66d0fb006e/ANGELO_FORK.md) can be tested through the optional compiler inputs above. The current WebGL build has no SPIR-V compilation stage for [SPIRV-Tools](https://github.com/call-me-sensei-app/SPIRV-Tools/blob/98d7916db318dc56fe803ba33e0912e92a7bd0b0/ANGELO_FORK.md) or [SPIRV-Cross](https://github.com/call-me-sensei-app/SPIRV-Cross/blob/700922f83daf592bb36fdd66c1cfbd61599ea323/ANGELO_FORK.md). These forks were reviewed as references. The results above use stock compilers. Browser frame rates on Apple Silicon require a separate hardware run.
