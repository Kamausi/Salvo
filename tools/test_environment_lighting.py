"""Offline checks for Classic's floating-point to RGBA8 light atlas conversion."""
import math
import struct
import unittest

from bake_environments import GRID, GROUND, LEVELS, PROBES, WIDTH, bindings, pack


class Transport(unittest.TestCase):
    def setUp(self):
        self.sky = [(1., 1., 1.), (1., 1., 1.)]
        self.ground = struct.pack('<3f', math.pi, math.pi/2, 0)*GROUND
        self.sh = bytearray(PROBES*48)

    def test_lattice_axis_order_and_moments(self):
        # The tracer iterates x, then height, then z. Each height plane
        # must become a separate tile in the same row in the shader.
        x,y,z=7,2,23
        p=x+GRID*(y+LEVELS*z)
        values=[.5,.25,.125,-1,-1,-1, .75,.75,.75, 0,0,0]
        struct.pack_into('<12f', self.sh,48*p,*(v*math.pi for v in values))
        image = pack(self.ground,self.sh,self.sky)
        offset = (z+WIDTH)*WIDTH+x+y*GRID
        def pixel(i):
            return list(image[4*i:4*i+4])
        self.assertEqual([128,64,0,255],pixel(GROUND-1))
        self.assertEqual([64,32,16,255],pixel(offset))
        self.assertEqual([32,200,128,255],pixel(offset+PROBES))
        self.assertEqual([128,128,128,255],pixel(offset+PROBES-1))
        self.assertEqual(len(image),4*(GROUND+2*PROBES))

    def test_reject_invalid_bake(self):
        with self.assertRaises(ValueError):
            pack(self.ground[4:],self.sh,self.sky)
        struct.pack_into('<f', self.sh,0,float('nan'))
        with self.assertRaises(ValueError):
            pack(self.ground,self.sh,self.sky)

    def test_bindings_respect_game_ids_when_baking_one_level(self):
        source=bindings({'varn':{},'vellara':{}})
        self.assertIn("  6: '@@SALVO_ASSET:assets/environment/lighting/varn.rgba@@'",source)
        self.assertNotIn("  1:",source)
        self.assertLess(source.find('vellara'),source.find('varn'))


if __name__=='__main__':
    unittest.main()
