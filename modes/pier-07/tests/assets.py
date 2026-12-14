"""Read back packaged assets without a network or image library."""
from pathlib import Path
from hashlib import sha256
import json
import math
import struct
import unittest

ROOT=Path(__file__).resolve().parents[1]
ASSETS=ROOT/'assets'


class AssetTests(unittest.TestCase):
    def test_manifest(self):
        checked=set()
        for row in (ROOT/'assets.sha256').read_text().splitlines():
            expected,name=row.split(maxsplit=1)
            f=ROOT/name
            self.assertEqual(sha256(f.read_bytes()).hexdigest(),expected,name)
            checked.add(f)
        for directory in [ASSETS,ROOT/'references',ROOT/'vendor']:
            self.assertFalse(set(directory.glob('*'))-checked)

    def test_surfaces(self):
        for folder,name in [(ASSETS,'harbor'),(ASSETS,'paving'),(ROOT/'references','target')]:
            header=(folder/(name+'.png')).read_bytes()[:24]
            self.assertEqual(header[:8],b'\x89PNG\r\n\x1a\n')
            w,h=struct.unpack_from('>II',header,16)
            self.assertGreaterEqual(w,1024)
            if name!='target':
                self.assertEqual(w,h)
            if name=='harbor':
                self.assertEqual(w%3,0)

    def test_operator(self):
        rig=json.loads((ASSETS/'operator-rig.json').read_text())
        mesh=(ASSETS/'operator-mesh.bin').read_bytes()
        n=rig['count']
        self.assertGreater(n,10000)
        self.assertEqual((len(mesh)-21*n)%6,0)
        indices=struct.iter_unpack('<H',mesh[n*21:])
        self.assertLess(max(i[0] for i in indices),n)
        self.assertLess(max(mesh[13*n:17*n]),len(rig['skeleton']))
        self.assertTrue(all(abs(sum(v)-255)<=2 for v in struct.iter_unpack('4B',mesh[n*17:n*21])))
        for frame in rig['frames']:
            self.assertEqual(len(frame),24)
            for j in range(0,24,4):
                self.assertAlmostEqual(math.hypot(*frame[j:j+4]),1,places=5)
        for name in ['albedo','orm','normal']:
            data=(ASSETS/f'operator-{name}.jpg').read_bytes()
            self.assertEqual(data[:2],b'\xff\xd8')
            self.assertEqual(data[-2:],b'\xff\xd9')

    def test_irradiance(self):
        bake=json.loads((ASSETS/'bake.json').read_text())
        self.assertEqual((bake['bounces'],bake['samples']),(5,768))
        for name,n in [('lightmap',bake['atlas']**2),('probes',bake['probes']*4)]:
            data=(ASSETS/f'{name}.bin').read_bytes()
            self.assertEqual(len(data),n*12)
            floats=struct.unpack(f'<{len(data)//4}f',data)
            self.assertTrue(all(map(math.isfinite,floats)))
            self.assertGreater(max(floats),.5)
            if name=='lightmap':
                self.assertGreaterEqual(min(floats),0)
            else:
                self.assertLess(min(floats),0)


if __name__=='__main__':
    unittest.main()
