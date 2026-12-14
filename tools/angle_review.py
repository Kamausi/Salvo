"""Make a standalone review from eight exterior or interior camera marks."""
from base64 import b64encode
import json
from pathlib import Path
import sys

from visual_review import DOCS, KEYS, digest, encode


def build(source, out):
    record = json.loads((source/'environments.json').read_text())
    if record['failures'] or len(record['maps']) != 1:
        raise ValueError('Supply a passing single-level run')
    level, = record['maps']
    i = level['id']
    key = KEYS[i]
    if i < 0 or len(level['views']) != 8:
        raise ValueError('Supply eight camera marks for one level')
    captures = []
    for view in level['views']:
        name = view['path']
        if Path(name).name != name or not name.startswith(f'{i}-{key}-') or not name.endswith('.png'):
            raise ValueError('Unexpected capture name')
        frame = source/name
        if digest(frame.read_bytes()) != view['sha256']:
            raise ValueError('Stale capture '+name)
        label = name[len(f'{i}-{key}-'):-4]
        if not label.replace('-','').isalnum():
            raise ValueError('Bad label')
        title = label.capitalize()
        if label == 'target':
            title = 'Main view'
        elif label.startswith('turn-'):
            title = 'Turn '+label.split('-')[1]+'°'
        elif label.startswith('landing-'):
            _, building, floor, _ = label.split('-')
            title = f'Building {building} · Level +{floor}'
        elif label.startswith('view'):
            title = 'Approach ' + label[4:]
        description = ('Eye height %.2f m · %.0f° vertical field of view · %d draw calls' %
                       (view['eye'][1]-view['feet'][1],view['fov'],view['drawCalls']))
        if label.startswith('landing-'):
            description = 'Landing %.2f m · ' % view['feet'][1] + description
        data = b64encode(encode(frame,quality=94)).decode()
        captures.append([title,'data:image/webp;base64,'+data,description])
    template = (DOCS/'index.html').read_text()
    sheet = 'coast.webp' if i < 4 else 'inland.webp'
    board = b64encode((DOCS/sheet).read_bytes()).decode()
    template = template.replace("'"+sheet+"'", "'data:image/webp;base64,"+board+"'")
    # The two Vellara pages in the general gallery share one city name.
    n = i+1 if i else i
    intro = 'const locationInfo=pages['+str(n)+'];\n'
    intro += 'const angles='+json.dumps(captures)+';\n'
    intro += """pages.length=0;
for(const [label,src,summary] of angles){
  const [city,district,title,sheet,index,,goal]=locationInfo;
  pages.push([city,district,label==='Main view'?title:label,sheet,index,src,
    label==='Main view'?goal:label.startsWith('Building ')?'The player walked upstairs to this landing. The camera shows the view at standing eye height.':'The main composition sets the lighting and material direction. This camera checks a different sightline.',summary]);
}
"""
    template = template.replace('const get=s=>',intro+'const get=s=>')
    template = template.replace("city==='Vellara'?'Vellara / '+district:city", 'angles[i][0]')
    template = template.replace('Choose a location','Choose a viewpoint')
    out.write_text(template)


if __name__=='__main__':
    if len(sys.argv)!=3:
        raise SystemExit('Usage: python3 tools/angle_review.py CAPTURE_DIR OUTPUT.html')
    build(Path(sys.argv[1]),Path(sys.argv[2]))
