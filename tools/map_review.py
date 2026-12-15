#!/usr/bin/env python3
"""Build a portable, per-location comparison against Pier 07 from audited sources."""
import argparse
import base64
import json
from pathlib import Path
import re

from collapse_review import PHASES, TICK_RATE, validate_phases
from visual_review import ROOT, DOCS, KEYS, PIER, digest, encode

CATEGORIES = {
    'Lighting': 42, 'Shadows & Occlusion': 23, 'Reflections': 13,
    'Ray Tracing & Path Tracing': 15, 'Materials & Surfaces': 44, 'Geometry & Detail': 27,
    'Atmosphere & Sky': 20, 'Water': 12, 'Foliage & Nature': 16, 'Post-Processing & Camera': 27,
    'Anti-Aliasing & Upscaling': 13, 'Animation & Characters': 24, 'VFX & Physics': 15,
    'Game Feel': 14, 'Audio': 12, 'World Building': 17, 'Performance': 11,
}
STATES = ('present', 'partial', 'open', 'unsupported', 'na')
LOCATIONS = (*KEYS, 'pier', 'transfer')
STRUCTURAL_DISTRICTS = ('vellara', 'ferro')


def check_sources(catalog):
    categories = catalog['categories']
    if [c['name'] for c in categories] != list(CATEGORIES):
        raise ValueError('Missing, reordered or unexpected review category')
    for category in categories:
        names = [t['name'] for t in category['items']]
        label = category['name']
        if len(names) != CATEGORIES[label] or len(set(names)) != len(names):
            raise ValueError(f'{label} requires {CATEGORIES[label]} unique entries, found {len(names)}')
        for t in category['items']:
            overrides = t.get('overrides', {})
            if set(overrides) - set(KEYS):
                raise ValueError(f'Unknown Classic location in {t}')
            if not t['name'].strip() or not t['notes'].strip():
                raise ValueError(f'Missing technique name or evidence statement in {t}')
            states = [t['classic'], t['pier'], t['sublevel'], *overrides.values()]
            if set(states) - set(STATES) or not isinstance(t['sources'], list):
                raise ValueError(f'Invalid review record {t}')
            if {'present', 'partial'}.intersection(states) and not t['sources']:
                raise ValueError(f'Implementation claim lacks source in {t}')
            for s in t['sources']:
                path = (ROOT / s).resolve()
                if not path.is_relative_to(ROOT) or not path.is_file():
                    raise ValueError('Missing evidence file '+s)


def unpack(s):
    return re.sub(r'\[([^]]+)\]\([^)]+\)', r'\1', s).replace('**', '').strip()


def collapse_evidence(key, build, asset):
    """Check the two published stills against the full district sequence."""
    path = DOCS/(key+'-collapse.json')
    if not path.is_file():
        raise ValueError('Missing structural review for '+key)
    case = json.loads(path.read_text())
    if case['key'] != key or case['target'] != digest((DOCS/(key+'-collapse.png')).read_bytes()):
        raise ValueError('Stale breakaway target '+key)
    if case['build'] != build:
        raise ValueError('Record the collapse and district walk from the same build for '+key)
    # The viewer labels its samples by position. Reject swapped phases and
    # images from a different district even when both tests use the same build.
    if case['hz'] != TICK_RATE:
        raise ValueError('Invalid collapse timeline for '+key)
    validate_phases(case['phases'], case.get('fixture'))
    cameras = case['cameras']
    if set(cameras) != {'Main','Side','Reverse'}:
        raise ValueError('Missing collapse cameras for '+key)
    for angle, series in cameras.items():
        prefix = '' if angle == 'Main' else angle.lower()+'-'
        if tuple(series) != PHASES or any(
                frame['path'] != f'{KEYS.index(key)}-{key}-{prefix}{phase}.png'
                for phase, frame in series.items()):
            raise ValueError(f'Invalid {angle} collapse frames for {key}')
    result = dict(phases=case['phases'], build=build, hz=case['hz'])
    if 'fixture' in case:
        result['fixture'] = case['fixture']
    for phase in ('fall','settled'):
        shot = DOCS/'frames'/f'{key}-{phase}.webp'
        if digest(shot.read_bytes()) != cameras['Main'][phase]['webp']:
            raise ValueError('Changed gameplay still '+shot.name)
        result[phase] = asset(shot)
    return result


def review_gates(text):
    gates = [unpack(s[6:]) for s in text.splitlines() if s.startswith('- [ ] ')]
    steps = re.findall(r'^(\d+)\. +(.+)$', text, re.MULTILINE)
    if (len(gates) < 6 or len(steps) < 4 or
            any(int(n) != i for i, (n, _) in enumerate(steps, 1))):
        raise ValueError('Incomplete walk and collapse protocol')
    gates.extend(unpack(step) for _, step in steps)
    return gates


def data(standalone):
    catalog = json.loads((DOCS / 'techniques.json').read_text())
    check_sources(catalog)
    text = (DOCS.parent / 'map-reviews.md').read_text()
    ledger = json.loads((DOCS / 'captures.json').read_text())
    gates = review_gates(text)
    images = {}

    def asset(path):
        name = path.name
        if name not in images:
            if standalone:
                content = path.read_bytes() if path.suffix == '.webp' else encode(path, 1600)
                images[name] = 'data:image/webp;base64,' + base64.b64encode(content).decode()
            else:
                if not path.is_file():
                    raise ValueError('Missing review image '+name)
                images[name] = (str(path.relative_to(DOCS)) if path.is_relative_to(DOCS)
                                else '../../' + str(path.relative_to(ROOT)))
        return name

    maps = {}
    # District notes can include other tables with linked first columns.
    # Read only the location register, up to its first blank line.
    register = text.partition('| Location and game frame |')[2].split('\n\n', 1)[0]
    for line in register.splitlines():
        if not line.startswith('| ['):
            continue
        title, evidence, walk, damage = (s.strip() for s in line.strip('|').split('|'))
        key = 'pier' if 'pier-07/' in title else Path(title.split('](')[1][:-1]).stem
        frame = PIER/'docs/stills/entry.jpg' if key == 'pier' else DOCS/'frames'/(key+'.webp')
        sha = digest(frame.read_bytes())
        if key != 'pier' and ledger['views'][key]['webp'] != sha:
            raise ValueError('Untracked game capture for '+key)
        index = -1 if key == 'pier' else (*KEYS, 'transfer').index(key)
        target = PIER/'references/target.png' if key == 'pier' else DOCS/('coast.webp' if index < 4 else 'inland.webp')
        maps[key] = dict(name=unpack(title), frame=asset(frame), sha=sha, target=asset(target),
                         quadrant=index if index < 4 else index-4, evidence=unpack(evidence),
                         walk=unpack(walk), damage=unpack(damage),
                         engine={'pier':'pier','transfer':'sublevel'}.get(key,'classic'))
        if key in STRUCTURAL_DISTRICTS or (key in KEYS and (DOCS/(key+'-collapse.json')).is_file()):
            maps[key].update(collapse_evidence(key, ledger['views'][key]['source'], asset))
    if set(maps) != set(LOCATIONS):
        raise ValueError('The review register must cover all eight Classic maps and Sublevel Five')
    return dict(maps=maps, gates=gates, categories=catalog['categories'], images=images,
                repo='https://github.com/Kamausi/Salvo/blob/main/' if standalone else '../../')


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    group = parser.add_mutually_exclusive_group()
    group.add_argument('--check', action='store_true')
    group.add_argument('--standalone', type=Path, help='Embed the reference images for an offline review')
    args = parser.parse_args()
    payload = data(bool(args.standalone))
    source = Path(__file__).with_suffix('.html').read_text()
    serialized = json.dumps(payload, ensure_ascii=False, separators=(',', ':')).replace('<', r'\u003c')
    result = source.replace('@@CATALOG@@', serialized)
    path = args.standalone or DOCS/'review.html'
    if args.check:
        if not path.is_file() or result != path.read_text():
            raise SystemExit('Stale map review. Run python3 tools/map_review.py')
    else:
        path.write_text(result)
    n = sum(len(c['items']) for c in payload['categories'])
    print(f'{len(payload["maps"])} maps × {len(CATEGORIES)} categories × {len(payload["gates"])} walk checks. '
          f'{n} techniques per map. {path}')


if __name__ == '__main__':
    main()
