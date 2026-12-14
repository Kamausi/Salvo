"""Rebuild or verify Classic indirect light atlases with the Pier 07 tracer."""
import argparse
from hashlib import sha256
import json
from math import isfinite, pi
import os
from pathlib import Path
import struct
import subprocess
import tempfile

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / 'src/assets/environment/lighting'
MAPS = ('vellara', 'ferro', 'kessa', 'harra', 'kestrel', 'qarat', 'varn')
WIDTH, GRID, LEVELS = 128, 32, 4
SPP, BOUNCES = 768, 5
GROUND = WIDTH**2
PROBES = GRID*GRID*LEVELS
LUMA = (.2126, .7152, .0722)


def pack(irradiance, coefficients, sky):
    """Pack linear daylight ratios as RGB8, biased signed moment vectors as RGB8."""
    if len(irradiance) != 12*GROUND or len(coefficients) != 48*PROBES:
        raise ValueError('Unexpected lightmap or probe grid size')
    # Cosine integral of a linear horizon-to-zenith gradient.
    reference = [pi*(h+2*z)/3 for h,z in zip(sky[-2], sky[-1])]
    if len(reference) != 3 or not all(0 < c < 100 for c in reference):
        raise ValueError('Invalid open sky')
    atlas = bytearray()
    def store(channels, scale, bias=0):
        for c in channels:
            if not isfinite(c):
                raise ValueError('Nonfinite transport sample')
            atlas.append(max(0, min(255, round(c*scale)+bias)))
        atlas.append(255)
    for rgb in struct.iter_unpack('<3f', irradiance):
        store((x/r for x,r in zip(rgb,reference)),128)
    # Each height slice occupies a 32x32 square. Four sit side by side.
    # Retain RGB ambient and luminance-weighted first-order SH direction.
    points = list(struct.iter_unpack('<12f', coefficients))
    for directional in (False,True):
        for p in points:
            if directional:
                store((sum(LUMA[c]*p[i+c]/reference[c] for c in range(3))
                       for i in (3,6,9)),96,128)
            else:
                store((p[c]/reference[c] for c in range(3)),128)
    return atlas


def mask_probes(field, occupancy=None):
    """Weight missing Vellara samples before upload, with neutral SH moments.

    A reference run can see completely black rooms. Reuse the production
    mask there so the set of interpolated neighbours stays constant.
    """
    for i in range(4*GROUND, 4*(GROUND+PROBES), 4):
        valid = bool(occupancy[i+3]) if occupancy is not None else any(field[i:i+3])
        field[i+3] = 255 if valid else 0
        if not valid:
            field[i:i+3] = bytes(3)
            j = i+4*PROBES
            field[j:j+3] = bytes([128]*3)


def digest(data):
    return sha256(data).hexdigest()


def bindings(manifest):
    rows, levels = [], {}
    for i, key in enumerate(MAPS):
        if key not in manifest:
            continue
        env = manifest[key]['environment']
        origin, step = env[1][1], env[2][1]
        if not isfinite(origin) or not isfinite(step) or step <= 0:
            raise ValueError('Invalid vertical light probe spacing for '+key)
        levels[i] = [origin, step]
        rows.append(f"  {i}: '@@SALVO_ASSET:assets/environment/lighting/{key}.rgba@@',\n")
    return "{\n"+''.join(rows)+"  probeY: "+json.dumps(levels)+"\n}\n"


def verify(dest, bounces=BOUNCES):
    manifest = json.loads((dest/'manifest.json').read_text())
    if not manifest or tuple(manifest) != tuple(k for k in MAPS if k in manifest):
        raise ValueError('Level order changed')
    if (dest/'bindings.js').read_text()!=bindings(manifest):
        raise ValueError('Stale light atlas bindings')
    for key, meta in manifest.items():
        atlas = (dest/(key+'.rgba')).read_bytes()
        expected = dict(atlas=WIDTH,texels=GROUND,probes=PROBES,samples=SPP,
                        bounces=bounces,paths=SPP*(GROUND+PROBES),sha256=digest(atlas))
        if any(meta.get(k) != v for k,v in expected.items()):
            raise ValueError('Stale or incomplete lighting for '+key)
        if len(atlas)!=4*(GROUND+2*PROBES):
            raise ValueError('Bad RGBA layout for '+key)
        expected_atlas = bytearray(atlas)
        expected_atlas[3::4] = bytes([255])*(GROUND+2*PROBES)
        if key=='vellara':
            mask_probes(expected_atlas)
        if atlas != expected_atlas:
            raise ValueError('Bad lighting weights for '+key)
        red=atlas[:GROUND*4:4]
        if max(red)-min(red)<30 or meta['triangles']<128:
            raise ValueError('No usable lighting variation on '+key)
    print('Verified',len(manifest),'GI atlases,',len(manifest)*SPP*(GROUND+PROBES),'primary paths')


def bake(source, dest, maps, threads, *, reference=False):
    # A zero-bounce control still traces open sky, occluders and emissive
    # surfaces. Keep it out of the production manifest and browser package.
    if reference and (dest.resolve() == OUT.resolve() or (dest/'manifest.json').exists()):
        raise ValueError('The zero-bounce control needs a fresh, separate output directory')
    bounces = 0 if reference else BOUNCES
    dest.mkdir(exist_ok=True, parents=True)
    metadata = dest/'manifest.json'
    manifest = json.loads(metadata.read_text()) if metadata.exists() else {}
    with tempfile.TemporaryDirectory(prefix='salvo-gi-') as path:
        lib=Path(path)
        program=lib/'trace'
        tracer=ROOT/'modes/pier-07/tools/bake.cpp'
        subprocess.run([os.environ.get('CXX','c++'),'-std=c++17','-O3','-pthread',
                        '-ffp-contract=off',tracer,'-o',program], check=True)
        for key in maps:
            scene, env = (source/(key+suffix) for suffix in ('.scene','.env'))
            config=[list(map(float,row.split())) for row in env.read_text().splitlines()]
            if config[0] != [GRID,LEVELS,GRID] or len(config)!=7:
                raise ValueError('Unexpected environment '+key)
            print(key, scene.stat().st_size, 'scene bytes', flush=True)
            light, sh = lib/'ground', lib/'directions'
            run=subprocess.run([program,scene,light,sh,str(SPP),str(bounces),str(threads),env],
                               stdout=subprocess.PIPE, check=True)
            meta=json.loads(run.stdout)
            print(key,meta,flush=True)
            del meta['seconds']
            atlas=pack(light.read_bytes(),sh.read_bytes(),config)
            if key=='vellara':
                mask_probes(atlas)
            manifest[key]=dict(meta,sceneSha256=digest(scene.read_bytes()),
                               environment=config,sha256=digest(atlas))
            (dest/(key+'.rgba')).write_bytes(atlas)
            metadata.write_text(json.dumps({m:manifest[m] for m in MAPS if m in manifest},
                                           indent=2)+'\n')
            (dest/'bindings.js').write_text(bindings(manifest))
    verify(dest, bounces)


if __name__=='__main__':
    cli=argparse.ArgumentParser(description=__doc__)
    cli.add_argument('--source',type=Path,help='Directory from test_environments.py --export-light')
    cli.add_argument('--dest',type=Path,default=OUT)
    cli.add_argument('--maps',choices=MAPS,nargs='+',default=MAPS)
    cli.add_argument('--threads',type=int,default=4)
    args=cli.parse_args()
    if args.source:
        bake(args.source,args.dest,args.maps,args.threads)
    else:
        verify(args.dest)
