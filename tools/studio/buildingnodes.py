"""Make an offline Blender review of Old Town using a local, pinned BuildingNodes file."""
import argparse
from hashlib import sha256
import os
from pathlib import Path
import subprocess
from tempfile import TemporaryDirectory

HERE = Path(__file__).resolve().parent
COMMIT = '30d54052261de75d07b92e3381a777ce6afbe0b6'
SHA = 'a0ff97fddb6ecd1ad78e6b1fec89389cff6b109f6c4f0ea137b5126d975ae432'


def main():
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument('source', type=Path, help='BuildingNodes/__init__.py at '+COMMIT+' or an edited .blend with --check')
    ap.add_argument('out', type=Path, help='New directory for the .blend and review evidence')
    mode = ap.add_mutually_exclusive_group()
    mode.add_argument('--check', action='store_true', help='Check an existing .blend without loading BuildingNodes')
    mode.add_argument('--render', action='store_true', help='Render West Bakers’ Row using Cycles on CPU')
    opt = ap.parse_args()
    if opt.check:
        if not opt.source.is_file() or opt.source.suffix != '.blend':
            ap.error('--check expects an existing .blend')
    else:
        code = opt.source.read_bytes()
        if sha256(code).hexdigest() != SHA:
            ap.error('Wrong BuildingNodes source. Use the exact upstream bytes at '+COMMIT)
    plan = subprocess.check_output(['node', HERE/'buildingnodes.cjs'], timeout=30)
    out = opt.out.resolve()
    out.mkdir()
    (out/'plan.json').write_bytes(plan)
    with TemporaryDirectory(prefix='salvo-buildingnodes-') as temp:
        # Launch a clean process. Do not install or register the add-on.
        source = Path(temp)/'BuildingNodes.py'
        if not opt.check:
            source.write_bytes(code)
        env = {**os.environ, 'BLENDER_USER_CONFIG':temp, 'BLENDER_USER_SCRIPTS':temp,
               'XDG_CACHE_HOME':temp, 'TMPDIR':temp}
        subprocess.run(['blender', '--background', '--factory-startup', '--disable-autoexec',
                        '--threads', '2', '--python-exit-code', '1',
                        *([opt.source.resolve()] if opt.check else []), '--python',
                        HERE/'buildingnodes_scene.py', '--', source, COMMIT, out,
                        *(['--check'] if opt.check else []),
                        *(['--render'] if opt.render else [])], check=True, env=env, timeout=180)


if __name__ == '__main__':
    main()
