"""Embed the review figures and optional alternate views in a single offline file."""
import argparse
import base64
import json
from pathlib import Path
import subprocess

root=Path(__file__).resolve().parents[1]


def data_url(file):
    fmt='jpeg' if file.suffix=='.jpg' else 'png'
    return 'data:image/'+fmt+';base64,'+base64.b64encode(file.read_bytes()).decode()


def bundle(extra):
    page=(root/'docs/review.html').read_text()
    figures={file.stem:data_url(file) for file in sorted((root/'docs/stills').glob('*.jpg'))}
    figures['../references/target.png']=data_url(root/'references/target.png')
    if extra:
        cameras=json.loads(subprocess.check_output(
            ['node','tools/walk.mjs','--views'],cwd=root,text=True))
        for name in cameras:
            for step in range(1,6):
                key=f'{name}-{step}'
                figures[key]=data_url(extra/(key+'.jpg'))
    hook='<script src="walk.js"></script>'
    if page.count(hook)!=1:
        raise ValueError('Missing walk plan script in review document')
    replacement=('<script>'+(root/'docs/walk.js').read_text()+
                 'window.pierStills='+json.dumps(figures)+';</script>')
    return page.replace(hook,replacement)


if __name__=='__main__':
    cli=argparse.ArgumentParser(description=__doc__)
    cli.add_argument('output',type=Path)
    cli.add_argument('--turns',type=Path,metavar='DIRECTORY',
                     help='Include all alternate headings from stills.py --turns')
    args=cli.parse_args()
    args.output.write_text(bundle(args.turns),encoding='utf-8')
