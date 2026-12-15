"""Offline transport checks. Run 'python3 tests/bake.py' from any directory."""
from pathlib import Path
import hashlib
import json
import math
import os
import shutil
import struct
import subprocess
import tempfile
import unittest

ROOT = Path(__file__).resolve().parents[1]
BLACK = (0, 0, 0)


def plane(y, radius, *, mapped=False, albedo=BLACK, emit=BLACK):
    # The cross product points upward. Leave a four-texel border on the atlas.
    r = radius
    v = [(-r, y, -r, .25, .25), (-r, y, r, .25, .75),
         (r, y, r, .75, .75), (r, y, -r, .75, .25)]
    mat = (*albedo, *emit, int(mapped))
    return [(*v[a], *v[b], *v[c], *mat) for a, b, c in ((0, 1, 2), (0, 2, 3))]


def compile_baker(cxx, output, linker=None):
    # Keep the shipping compiler settings, including the order of FP flags.
    # An optional linker belongs only to the comparison binary.
    command = [cxx, "-std=c++17", "-O3", "-pthread", "-fno-fast-math", "-ffp-contract=off"]
    if linker:
        command.append("-fuse-ld=" + linker)
    subprocess.run(command + [str(ROOT / "tools/bake.cpp"), "-o", str(output)], check=True)


def partial_cover():
    scene = plane(0, 1, mapped=True)
    for i in range(8):
        scene += plane(.25+i*.25, .2+i*.05, albedo=(.36, .12, .05))
    return scene


class Bake(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.temp = tempfile.TemporaryDirectory()
        cls.folder = Path(cls.temp.name)
        cls.bin = cls.folder / "bake"
        compile_baker(os.environ.get("CXX", "c++"), cls.bin)

    @classmethod
    def tearDownClass(cls):
        cls.temp.cleanup()

    def bake(self, triangles, *args, expected_probes=12*4*17, executable=None):
        def read(path, n):
            raw = path.read_bytes()
            self.assertEqual(len(raw), 12*n)
            pixels = list(struct.iter_unpack("<3f", raw))
            self.assertTrue(all(math.isfinite(c) for p in pixels for c in p))
            return pixels

        src, atlas, probes = [self.folder / n for n in ["scene", "atlas", "probes"]]
        # A run that omits one of the two files must fail even if the
        # preceding invocation produced the expected bytes.
        atlas.unlink(missing_ok=True)
        probes.unlink(missing_ok=True)
        lines = [" ".join(map(str, tri)) for tri in triangles]
        src.write_text(f"16 {len(lines)}\n" + "\n".join(lines) + "\n")
        run = subprocess.run([executable or self.bin, src, atlas, probes, *map(str, args)],
                             capture_output=True, text=True, check=True)
        report = json.loads(run.stdout)
        self.assertEqual(report["texels"], 64)
        self.assertEqual(report["probes"], expected_probes)
        self.assertEqual(report["paths"], report["samples"] * (64+expected_probes))
        return read(atlas, 16*16), read(probes, expected_probes*4), report

    def test_custom_lattice_and_sky(self):
        env = self.folder/'environment'
        sky = (.25,.5,.75)
        rows = ['2 2 3', '-1 .5 -2', '1 2.5 1', '0 1 0', '1 1 1',
                '.25 .5 .75', '.25 .5 .75']
        env.write_text('\n'.join(rows))
        args = [plane(0, 5, mapped=True), 768, 5, 2, env]
        rgb, sh, _ = self.bake(*args, expected_probes=12)
        for k, value in enumerate(sky):
            self.assertAlmostEqual(rgb[8*16+8][k], math.pi*value, delta=.001)
            self.assertAlmostEqual(sh[0][k], .5*math.pi*value, delta=.01)
        for bad in ['0 2 3', '2 2 129', '2 2 3 extra']:
            env.write_text('\n'.join([bad,*rows[1:]]))
            with self.assertRaises(subprocess.CalledProcessError):
                self.bake(*args, expected_probes=12)

    def test_sky_and_padding(self):
        # Integral of (h - d*cos(theta))*cos(theta) over an upper hemisphere.
        pixels, sh, report = self.bake(plane(0, 1, mapped=True))
        self.assertEqual((report["samples"], report["bounces"]), (768, 5))
        self.assertEqual(pixels[8*16+1], BLACK)
        self.assertEqual(pixels[8*16+2], pixels[8*16+4])
        self.assertEqual(pixels[13*16+13], pixels[11*16+11])
        for ch, (h, d) in enumerate(zip((.475, .505, .545), (.16, .119, .041))):
            ref = math.pi*(h - 2*d/3)
            for y in range(4,12):
                for x in range(4,12):
                    self.assertAlmostEqual(pixels[16*y+x][ch], ref, delta=.005)
            # L1 expansion of the sky, including zero lower hemisphere.
            self.assertAlmostEqual(sh[0][ch], math.pi*(h/2-d/4), delta=.005)
            self.assertAlmostEqual(sh[1][ch], 0, delta=.025)
            self.assertAlmostEqual(sh[2][ch], math.pi*(h/2-d/3), delta=.005)
            self.assertAlmostEqual(sh[3][ch], 0, delta=.025)

    def test_bvh_occlusion_and_five_diffuse_bounces(self):
        # Near-infinite parallel plates. Every path meets the same radiance
        # at each bounce, minus the known albedo factor. A hidden bright
        # ceiling would invalidate the analytic solution if the BVH leaked.
        emit = (.25, .125, .0625)
        kd = (.5, .25, .125)
        tris = plane(0, 50000, mapped=True, albedo=kd, emit=emit)
        tris += plane(1, 50000, albedo=kd, emit=emit)
        for i in range(9):
            tris += plane(3+i, 50000, emit=(7, 7, 7))
        # Large plates also enlarge the mapped UV patch. Interior sample
        # points stay over one kilometre away from any open edge.
        for depth in (0, 1, 5):
            result, _, report = self.bake(tris, 128, depth, 2)
            self.assertGreater(report["bvhNodes"], 0)
            for ch in range(3):
                expected = math.pi*emit[ch]*sum(kd[ch]**k for k in range(1+depth))
                self.assertAlmostEqual(result[8*16+8][ch], expected, delta=.0002)

    def test_reproducible_across_threads(self):
        scene = partial_cover()
        one = self.bake(scene, 96, 5, 1)
        many = self.bake(scene, 96, 5, 4)
        self.assertEqual(one[:2], many[:2])
        self.assertLess(one[0][8*16+8][0], one[0][4*16+4][0])

    @unittest.skipUnless(os.getenv("SALVO_COMPARE_CXX"), "No second compiler requested")
    def test_compiler_parity(self):
        """Read back both raw float buffers, including the signs of zeroes."""
        reference = os.environ.get("CXX", "c++")
        candidate = os.environ["SALVO_COMPARE_CXX"]
        other = self.folder / "candidate"
        linker = os.getenv("SALVO_COMPARE_LD")
        versions = [subprocess.check_output([compiler, "--version"], text=True).splitlines()[0]
                    for compiler in (reference, candidate)]
        if not linker:
            self.assertFalse(os.path.samefile(shutil.which(reference), shutil.which(candidate)),
                             "Both compiler commands resolve to the same binary")
        compile_baker(candidate, other, linker)
        lattice = self.folder / "lattice"
        lattice.write_text("2 2 3\n-.18 .11 -.32\n.56 .49 .36\n0 1 0\n1 1 1\n.51 .49 .41\n.27 .39 .6\n")

        def capture(executable):
            pixels, _, run = self.bake(partial_cover(), 768, 5, 1, lattice,
                                       expected_probes=12, executable=executable)
            self.assertGreater(run["bvhNodes"], 1)
            self.assertEqual(run["paths"], 58368)
            self.assertEqual(run["bounces"], 5)
            self.assertLess(pixels[8*16+8][0], pixels[4*16+4][0])
            return {name: (self.folder / name).read_bytes() for name in ("atlas", "probes")}

        original, trial = capture(self.bin), capture(other)
        result = dict(compilers=versions, candidateLinker=linker, paths=58368, sha256={})
        for name, expected in original.items():
            actual = trial[name]
            if expected != actual:
                where = next(i for i, (a,b) in enumerate(zip(expected, actual)) if a != b)
                pairs = zip(struct.iter_unpack("<f", expected), struct.iter_unpack("<f", actual))
                delta = max(abs(a[0]-b[0]) for a, b in pairs)
                self.fail(f"{versions} differ in {name} at byte {where}, max absolute delta {delta}")
            result["sha256"][name] = hashlib.sha256(actual).hexdigest()
        print(json.dumps(result, sort_keys=True))

    def test_probe_grid_and_band_order(self):
        # Enclose one probe in an emissive cube. Its incident field is
        # isotropic, so the first-order directional terms must nearly vanish.
        scene = plane(0, 1, mapped=True)
        xyz, emission = (7, 4.5, -7), (.8, .4, .2)
        for axis in range(3):
            for side in (-1, 1):
                vertices = []
                for u, v in ((-1, -1), (-1, 1), (1, 1), (1, -1)):
                    point = list(xyz)
                    for j, val in enumerate((side, u, v)):
                        point[(axis+j) % 3] += val * .2
                    vertices.append((*point, 0, 0))
                for i in (1, 2):
                    scene.append((*vertices[0], *vertices[i], *vertices[i+1],
                                  *BLACK, *emission, 0))
        _, sh, _ = self.bake(scene, 768, 0, 2)
        k = 4 * (9 + 12 * (2 + 4 * 6))
        for ch in range(3):
            self.assertAlmostEqual(sh[k][ch], math.pi*emission[ch], delta=.001)
            for band in range(1, 4):
                self.assertAlmostEqual(sh[k+band][ch], 0, delta=.04)
        self.assertLess(sh[k+4][0], sh[k][0] * .5)

    def test_truncated_input_rejected(self):
        with self.assertRaises(subprocess.CalledProcessError):
            self.bake([(0, 0, 0)])


if __name__ == "__main__":
    unittest.main(verbosity=2)
