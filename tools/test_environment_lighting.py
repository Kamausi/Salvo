"""Offline checks for Classic's RGBA8 light atlases and bounce control."""
from base64 import b64encode
import json
import math
from pathlib import Path
import struct
from tempfile import TemporaryDirectory
import unittest
from unittest.mock import patch

import bake_environments as gi
from bake_environments import GRID, GROUND, LEVELS, OUT, PROBES, WIDTH, bindings, pack
from bounce_review import control, review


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

    def test_gallery_layout_keeps_both_height_axes_and_neutral_moments(self):
        west, east = (bytearray(8**3*48) for _ in range(2))
        # Deliberately choose a different floor and Z for each tower.
        for tower, x, y, z in [(west, 7, 4, 2), (east, 0, 2, 7)]:
            p = x+8*(y+8*z)
            rgb = (.5,.25,.125) if tower is west else (.25,.125,.5)
            values = (*rgb,-1,-1,-1,.75,.75,.75,0,0,0)
            struct.pack_into('<12f', tower, 48*p, *(v*math.pi for v in values))
        field = gi.pack_towers([west, east], self.sky)
        gi.mask_probes(field, ground=0)
        self.assertEqual(len(field), 4*128*16)
        self.assertEqual(field[:4], bytes(4))
        self.assertEqual(field[4096:4100], bytes([128,128,128,255]))
        for x, z, rgb in [(7+8*4, 2, [64,32,16]), (64+8*2, 7, [32,16,64])]:
            i = 4*(x+128*z)
            self.assertEqual(field[i:i+4], bytes(rgb+[255]))
            self.assertEqual(field[i+4096:i+4100], bytes([32,200,128,255]))
        for invalid in ([west], [west[:-48], east]):
            with self.assertRaises(ValueError):
                gi.pack_towers(invalid, self.sky)

    def test_gallery_metadata_and_support(self):
        manifest = json.loads((OUT/'manifest.json').read_text())
        self.assertIn('  towers:', bindings(manifest))
        field = (OUT/gi.TOWER_FILE).read_bytes()
        meta = manifest['vellara']['towers']
        self.assertEqual(meta, gi.tower_record(field, gi.BOUNCES))
        self.assertEqual(meta['paths'], 2*8**3*768)
        for side, center in enumerate((20, -20)):
            self.assertEqual(meta['origins'][side], [-1.575, 6.62, center-1.575])
            for level in range(8):
                values = [field[4*(x+8*level+64*side+128*z)+3]
                          for x in range(8) for z in range(8)]
                self.assertGreater(sum(w == 255 for w in values), 32)

    def test_reject_invalid_bake(self):
        with self.assertRaises(ValueError):
            pack(self.ground[4:],self.sh,self.sky)
        struct.pack_into('<f', self.sh,0,float('nan'))
        with self.assertRaises(ValueError):
            pack(self.ground,self.sh,self.sky)

    def test_vellara_wine_street_upper_probes(self):
        # The old 2.5 m pitch put the second slice at 3.0 m, inside the
        # 2.94–3.10 m deck. The shop's upper air samples now sit at 2.2 m.
        manifest = json.loads((OUT/'manifest.json').read_text())
        grid, origin, step = manifest['vellara']['environment'][:3]
        self.assertEqual(grid, [GRID, LEVELS, GRID])
        self.assertEqual((origin[1], step[1]), (.5, 1.7))
        self.assertEqual((OUT/'bindings.js').read_text(), bindings(manifest))
        atlas = (OUT/'vellara.rgba').read_bytes()
        for x in range(4, 7):
            for z in range(27, 31):
                with self.subTest(x=x, z=z):
                    # All landing samples should contribute to the blend.
                    offset = 4*(GROUND + z*WIDTH + GRID + x)
                    self.assertEqual(atlas[offset+3], 255)
                    self.assertTrue(any(atlas[offset:offset+3]), 'Buried Wine Street probe')

    def test_bindings_respect_game_ids_when_baking_one_level(self):
        profiles = {key: dict(environment=[[32,4,32],[-29,.5,-29],[2,step,2]])
                    for key,step in [('varn',2.5),('vellara',1.7)]}
        source=bindings(profiles)
        self.assertIn('probeY: {"0": [0.5, 1.7], "6": [0.5, 2.5]}',source)
        for invalid in (0, -1, math.inf, math.nan):
            profiles['vellara']['environment'][2][1]=invalid
            with self.assertRaises(ValueError):
                bindings(profiles)
        self.assertIn("  6: '@@SALVO_ASSET:assets/environment/lighting/varn.rgba@@'",source)
        self.assertNotIn("  1:",source)
        self.assertLess(source.find('vellara'),source.find('varn'))


class BounceControl(unittest.TestCase):
    def test_zero_radiance_keeps_a_valid_neighbour(self):
        start = 4*GROUND
        moment = start+4*PROBES
        production = bytearray([0, 0, 0, 255])*(GROUND+2*PROBES)
        production[start+1] = 1  # A dim room, followed by a buried sample.
        production[moment:moment+3] = bytes([126, 130, 128])
        gi.mask_probes(production)
        self.assertEqual(production[start:start+8], bytes([0, 1, 0, 255, 0, 0, 0, 0]))
        self.assertEqual(production[moment:moment+8], bytes([126, 130, 128, 255, 128, 128, 128, 255]))

        # Both samples are black at zero bounces. Only the second must
        # drop out of the interpolation. Ground texels never lose weight.
        reference = bytearray([0, 0, 0, 255])*(GROUND+2*PROBES)
        gi.mask_probes(reference)
        self.assertEqual(reference[start+3], 0)
        gi.mask_probes(reference, production)
        self.assertEqual(reference[start:start+8], bytes([0, 0, 0, 255, 0, 0, 0, 0]))
        self.assertEqual(reference[3::4], production[3::4])
        self.assertEqual(reference[start-1], 255)
        self.assertEqual(reference[moment-1], 0)
        self.assertEqual(reference[-4:], bytes([128, 128, 128, 255]))

    def test_cached_reference_checks_sky_and_mesh(self):
        with TemporaryDirectory() as tmp:
            root = Path(tmp)
            dest = root/'reference'
            dest.mkdir()
            record = dict(sceneSha256=gi.digest(b'scene'), environment=[[1, 2, 3]])
            (dest/'manifest.json').write_text(json.dumps({'vellara':record}))
            for scene, env in [(b'scene', '1 2 4'), (b'changed', '1 2 3')]:
                (root/'vellara.scene').write_bytes(scene)
                (root/'vellara.env').write_text(env)
                with self.subTest(scene=scene), self.assertRaisesRegex(ValueError, 'Changed scene'):
                    review(root, root, 960, 1)

    def test_reference_cannot_overwrite_production_or_existing_manifest(self):
        with TemporaryDirectory() as tmp:
            root = Path(tmp)
            production = root/'production'
            (root/'manifest.json').write_text('{}')
            with patch.object(gi, 'OUT', production):
                for path in (production, root):
                    with self.subTest(path=path), self.assertRaises(ValueError):
                        gi.bake(root, path, ['vellara'], 1, reference=True)
            self.assertFalse(production.exists())
            self.assertEqual((root/'manifest.json').read_text(), '{}')

    def test_control_requires_distinct_atlas_and_matching_transport_inputs(self):
        # A black probe in a temporary control must retain its shipping
        # weight during substitution, even though the raw control drops it.
        with TemporaryDirectory() as tmp:
            dest = Path(tmp)
            meta = json.loads((OUT/'manifest.json').read_text())['vellara']
            field = bytearray((OUT/'vellara.rgba').read_bytes())
            original = b64encode(field)
            index = next(i for i in range(4*GROUND,4*(GROUND+PROBES),4) if field[i+3])
            field[index:index+3] = bytes(3)
            gi.mask_probes(field)
            (dest/'vellara.rgba').write_bytes(field)
            meta.update(bounces=0, sha256=gi.digest(field))
            tower = bytearray((OUT/gi.TOWER_FILE).read_bytes())
            original_tower = b64encode(tower)
            probe = next(i for i in range(0, 4096, 4) if tower[i+3])
            tower[probe:probe+3] = bytes(3)
            gi.mask_probes(tower, ground=0)
            (dest/gi.TOWER_FILE).write_bytes(tower)
            meta['towers'] = gi.tower_record(tower, 0)
            (dest/'bindings.js').write_text(bindings({'vellara':meta}))
            manifest = dest/'manifest.json'
            manifest.write_text(json.dumps({'vellara':meta}))
            field[index+3] = 255
            tower[probe+3] = 255
            source = original+b':'+original_tower
            self.assertEqual(control(source, dest), b64encode(field)+b':'+b64encode(tower))
            with self.assertRaises(ValueError):
                gi.verify(dest)  # A control cannot pass shipping verification.
            for source in (b'', original+original):
                with self.subTest(size=len(source)), self.assertRaises(ValueError):
                    control(source, dest)
            for key, value in [('bounces', 5), ('sceneSha256', '0'*64),
                               ('environment', meta['environment'][:-1]),
                               ('bvhNodes', meta['bvhNodes']+1)]:
                manifest.write_text(json.dumps({'vellara':dict(meta, **{key:value})}))
                with self.subTest(field=key), self.assertRaises(ValueError):
                    control(source, dest)


if __name__=='__main__':
    unittest.main()
