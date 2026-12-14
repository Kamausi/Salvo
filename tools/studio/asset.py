#!/usr/bin/env python3
"""Cook an original prop using SALVO's 16-bit mesh format, or check it offline."""
import argparse
import hashlib
import json
import os
from pathlib import Path
import shutil
import subprocess
import sys
import tempfile

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent))
from cook_props import HEADER, check_mesh, pack_geometry, require

ASSETS = HERE.parents[1]/'src'/'assets'/'props'/'vellara'


def record(binary):
    count, indices, *bounds = HEADER.unpack_from(binary)
    require(0.275 < bounds[4] < 0.28 and 0.23 < 2*bounds[3] < 0.235 and .18 < 2*bounds[5] < .20,
            'Unexpected pitcher scale or up axis')
    sha = lambda b: hashlib.sha256(b).hexdigest()
    data = dict(name='ewer', vertices=count, indices=indices, bounds=bounds, units='metres',
                bytes=len(binary), sha256=sha(binary), recipeSha256=sha((HERE/'ewer.py').read_bytes()))
    check_mesh(binary, data)
    return json.dumps(data, indent=2)+'\n'


def cook(args):
    blender = shutil.which(os.environ.get('BLENDER','blender'))
    require(blender, 'Install Blender or set BLENDER to the executable path')
    with tempfile.TemporaryDirectory(prefix='salvo-asset-') as tmp:
        work = Path(tmp)
        if args.blend:
            (work/'keep').touch()
        startup = ['--window-geometry','0','0','800','600'] if args.mcp else ['--background']
        cmd = [blender,*startup,'--factory-startup','--offline-mode','--disable-autoexec',
               '--threads','2','--python-exit-code','1','--python',str(HERE/'scene.py'),'--',tmp]
        env = dict(os.environ, BLENDER_USER_CONFIG=tmp, BLENDERMCP_NO_UPDATE_CHECK='1',
                   DISABLE_TELEMETRY='true', BLENDER_MCP_SAFE_MODE='true')
        if args.mcp:
            import bridge
            bridge.run(cmd,work,env)
        else:
            subprocess.run(cmd, env=env, check=True, timeout=90)
        binary = pack_geometry(**json.loads((work/'mesh.json').read_text()))
        record(binary)
        if args.blend:
            with args.blend.open('xb') as out:
                out.write((work/'ewer.blend').read_bytes())
        return binary


def main():
    cli=argparse.ArgumentParser(description=__doc__)
    cli.add_argument('action', choices=['build','verify','check'])
    cli.add_argument('--mcp',action='store_true', help='Use the pinned MCP bridge in a disposable viewport')
    cli.add_argument('--blend',type=Path,help='Also keep a new editable source file')
    args=cli.parse_args()
    mesh=ASSETS/'ewer.bin'
    manifest=ASSETS/'ewer.json'
    if args.action=='check':
        if args.mcp or args.blend:
            cli.error('Use build or verify to launch Blender')
        binary=mesh.read_bytes()
    else:
        binary=cook(args)
    metadata=record(binary)
    if args.action=='build':
        ASSETS.mkdir(parents=True,exist_ok=True)
        mesh.write_bytes(binary)
        manifest.write_text(metadata)
    else:
        require(mesh.read_bytes()==binary and manifest.read_text()==metadata,'Ewer differs from assets or recipe')
    print('Vellara ewer', args.action, len(binary),'bytes',hashlib.sha256(binary).hexdigest())


if __name__=='__main__':
    main()
