# Evaluate a photo scan outside SALVO

The [pinned SDFleap license, section 3.3](https://github.com/ilia-chelak/SDFleap/blob/2f825f54b495c505dc07e8aeb2d8b7c8601c9535/LICENSE.txt) limits use of the work and derivatives to noncommercial research or evaluation. Keep this experiment outside the production asset pipeline. No SDFleap code, models, scans or training data ship with SALVO. Review the separate terms for photographs and model weights before evaluation.

## Plan a controlled capture

Use a stationary textured object, fixed focal length, steady diffuse light and overlapping photographs from several elevations. Measure two clearly identifiable points on the object for scale. Aim for 50–150 views. Use only photos you have permission to process.

Read the [upstream setup and requirements](https://github.com/ilia-chelak/SDFleap/blob/2f825f54b495c505dc07e8aeb2d8b7c8601c9535/README.md). Reconstruction requires Linux x86-64 or WSL2, an NVIDIA RTX GPU with compute capability 7.5+, driver 570+, CUDA 12.8+ and typically at least 12 GB VRAM. The first reconstruction can download about 5 GB of DA3 weights. Use a separate checkout at commit `2f825f54b495c505dc07e8aeb2d8b7c8601c9535` and the upstream Conda environment.

```sh
python3 tools/studio/sdfleap.py plan /lab/SDFleap /lab/pitcher/photos /lab/pitcher/trial-01
```

This local Python 3.11+ tool checks selected upstream scripts, configs and license against pinned Git blob IDs. It counts nonempty image files by extension and prints a shell command for review. It never runs the checkout. The trial directory must be new and its parent must exist. The command runs COLMAP then reconstructs an unmasked object. Use `--large` for a larger scene or `--sequential` for ordered frames. Check registered camera coverage and preview renders before trusting a mesh.

## Inspect the result offline

```sh
python3 tools/studio/sdfleap.py inspect /lab/pitcher/trial-01/result/mesh.ply
python3 tools/studio/sdfleap.py inspect /lab/pitcher/trial-01/result/mesh.ply --span 20 761 --metres 0.18
python3 -m unittest tools.studio.test_sdfleap
```

Replace the example span with two zero-based vertex IDs identified in the original mesh and their measured separation. Disable vertex reordering or welding in your viewer. COLMAP units have arbitrary scale. Only a supplied measurement enables metric extents, which follow the scan axes and include stray geometry. Validate against a second measurement and inspect holes, disconnected pieces and alignment visually.

The checker memory-maps the [pinned binary PLY layout](https://github.com/ilia-chelak/SDFleap/blob/2f825f54b495c505dc07e8aeb2d8b7c8601c9535/scripts/mesh_extract.py) and checks file length, finite positions, triangle counts, index ranges and zero-area faces. Its CPU tests use the existing Vellara pitcher as a scaled fixture. They exercise the reader and calibration independently of GPU reconstruction.
