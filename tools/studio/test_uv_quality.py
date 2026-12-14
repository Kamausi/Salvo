"""Run with python3 -m unittest tools.studio.test_uv_quality."""
import json
import math
import unittest

if __package__:
    from .uv_quality import measure
else:
    from uv_quality import measure


SQUARE = [(0, 0), (1, 0), (1, 1), (0, 1)]
FLAT = [(x, y, 0) for x, y in SQUARE]


class AtlasTests(unittest.TestCase):
    def test_touching_edges_and_reversed_winding(self):
        m = measure(FLAT, SQUARE, [0, 1, 2, 0, 3, 2])
        self.assertEqual(m['overlapPairs'], 0)
        self.assertEqual(m['invertedFaces'], 1)
        self.assertEqual(m['utilization'], 1)
        self.assertEqual(m['stretchMean'], 1)
        self.assertEqual(m['boundaryLengthM'], 4)
        self.assertEqual(m['seamLengthM'], 0)

    def test_stacked_and_mirrored_count_union_once(self):
        m = measure(FLAT, SQUARE, [0, 1, 2, 0, 2, 1, 0, 1, 2])
        self.assertEqual(m['overlapPairs'], 3)
        self.assertEqual(m['overlappingFaces'], 3)
        self.assertEqual(m['uvArea'], 1.5)
        self.assertEqual(m['utilization'], .5)
        self.assertEqual(m['nonManifoldEdges'], 3)

    def test_crossing_and_containment(self):
        uv = [(0, 0), (1, 0), (.5, 1), (0, 1), (1, 1), (.5, 0)]
        m = measure(FLAT[:3]*2, uv, list(range(6)))
        self.assertEqual(m['overlapPairs'], 1)
        self.assertEqual(m['utilization'], .75)
        uv[3:] = [(.4, .4), (.6, .4), (.5, .5)]
        m = measure(FLAT[:3]*2, uv, list(range(6)))
        self.assertEqual(m['overlapPairs'], 1)
        self.assertEqual(m['utilization'], .5)

    def test_sliver_vs_vertex_contact(self):
        uv = [(0, 0), (1, 0), (0, 1), (.5, .5), (1, .5), (.5, 1)]
        self.assertEqual(measure(FLAT[:3]*2, uv, list(range(6)))['overlapPairs'], 0)
        uv[3] = (.5, math.nextafter(.5, 0))
        self.assertEqual(measure(FLAT[:3]*2, uv, list(range(6)))['overlapPairs'], 1)

    def test_uniformly_tiny_island_preserves_shape(self):
        s = math.nextafter(0., 1.)
        m = measure(FLAT, [(x*s, y*s) for x, y in SQUARE], [0, 1, 2, 0, 2, 3])
        self.assertEqual(m['stretchMean'], 1)
        self.assertEqual(m['degenerateUVFaces'], 0)
        self.assertEqual(m['overlapPairs'], 0)

    def test_clipped_tile_and_collapsed_faces(self):
        m = measure(FLAT[:3], [(-1, -1), (3, -1), (-1, 3)], [0, 1, 2])
        self.assertEqual(m['outOfBoundsVertices'], 3)
        self.assertEqual(m['outOfBoundsFaces'], 1)
        self.assertEqual(m['uvArea'], 8)
        self.assertEqual(m['utilization'], 1)
        m = measure(FLAT[:3]+[FLAT[0]]*3, [(0, 0)]*3+SQUARE[:3], list(range(6)))
        self.assertEqual(m['degenerateUVFaces'], 1)
        self.assertEqual(m['degenerate3DFaces'], 1)
        self.assertIsNone(m['stretchMean'])
        json.dumps(m, allow_nan=False)

    def test_area_weighted_stretch(self):
        p = [(0, 0, 0), (1, 0, 0), (0, 1, 0), (2, 0, 0), (5, 0, 0), (2, 1, 0)]
        uv = [(0, 0), (.25, 0), (0, .25), (1, 1), (1, .75), (.75, 1)]
        m = measure(p, uv, list(range(6)))
        self.assertEqual(m['surfaceAreaM2'], 2)
        self.assertEqual(m['stretchMean'], 2.5)
        self.assertEqual(m['stretchP95'], 3)
        p[4] = (2.03125, 0, 0)
        m = measure(p, uv, list(range(6)))
        self.assertEqual(m['stretchP95'], 1)
        self.assertEqual(m['stretchMax'], 32)

    def test_welded_seams_and_crease_proxy(self):
        p = [FLAT[i] for i in [0, 1, 2, 0, 3, 2]]
        uv = [v[:2] for v in p]
        self.assertEqual(measure(p, uv, list(range(6)))['seamLengthM'], 0)
        uv[3] = (.125, .25)
        flat = measure(p, uv, list(range(6)))
        self.assertEqual(flat['smoothSeamLengthM'], math.sqrt(2))
        self.assertEqual(flat['creasedSeamLengthM'], 0)
        p[4] = (.5, .5, 1)
        fold = measure(p, uv, list(range(6)))
        self.assertEqual(fold['creasedSeamLengthM'], math.sqrt(2))
        self.assertEqual(fold['seamLengthM'], math.sqrt(2))

    def test_malformed_inputs(self):
        with self.assertRaises(ValueError):
            measure(FLAT, SQUARE, [-1, 1, 2])
        with self.assertRaises(ValueError):
            measure(FLAT, SQUARE, [1, 2])
        with self.assertRaises(ValueError):
            measure(FLAT, SQUARE[:3]+[(math.nan, 0)], [1, 2, 3])


if __name__ == '__main__':
    unittest.main()
