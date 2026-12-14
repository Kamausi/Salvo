"""Find environment resources in pinned Markdown catalogs and preflight a local asset."""
import argparse
from hashlib import file_digest, sha256
import json
from pathlib import Path
import re
from urllib.parse import parse_qsl, urlencode, urlsplit, urlunsplit
from urllib.request import urlopen


# Only these upstream documents can be downloaded. Links inside them are data.
CATALOGS = {
    'fronkon': ('FronkonGames/Awesome-Gamedev', 'fc0f586ffe178305f9de183900ea21019e4ad5f8',
                '1d7483235dc9bb8968684b0fec2de58eb60283cf63f4d859b7b0f4e7c371d46d'),
    'toolkit': ('GameDev-Toolkit/awesome-GameDev-tool', '27f3c6640c77f37cadb35c6432b01f22b4438cbc',
                '876c8de1a3600dcc8c193e292c96daac8f546827bf08161fa81fb915c3e652c0'),
    'gravity': ('teamgravitydev/gamedev-free-resources', '076b1cb70532ae4ca3cef8b5d0910069151d517e',
                'd0f30ccd3dd96da1455f6af544aed785eaa269c9b8f9cc92697201edd6c101dc'),
}
TOPICS = {
    'surface': r'\b(textur\w*|materials|material (?:maker|editor|generation)|pbr|decals?|roughness|normal maps?|uv (?:map\w*|check\w*|unwrap\w*)|hdris?)\b',
    'scan': r'\b(photogrammetry|scans?|megascans|quixel|ambientcg|poly haven)\b',
    'blender': r'\bblender\w*',
    'prop': r'\b(props?|furniture|cabin|architectural|building generator|buildings|foliage|trees|tree (?:package|generator|collection)|vegetation|3d models?|fab)\b',
}
OFF_TOPIC = re.compile(r'\b((?:blend|asset|family) trees|characters?|monster\w*|weapons?|pixel art|facial animation|course materials)\b', re.I)
LINK = re.compile(r'(?<!!)\[([^\]]+)\]\((https?://[^\s)]+)\)')


def document(cache, key, fetch):
    repo, ref, expected = CATALOGS[key]
    path = cache / f'{key}.md'
    if fetch and not path.exists():
        with urlopen(f'https://raw.githubusercontent.com/{repo}/{ref}/README.md', timeout=30) as response:
            raw = response.read(1_000_000)
        if sha256(raw).hexdigest() != expected:
            raise ValueError(f'Unexpected download for {repo}')
        cache.mkdir(parents=True, exist_ok=True)
        with path.open('xb') as stream:
            stream.write(raw)
    raw = path.read_bytes()
    if sha256(raw).hexdigest() != expected:
        raise ValueError(f'Catalog hash mismatch for {path}')
    return raw.decode('utf-8')


def normalize(url):
    parts = urlsplit(url)
    if (parts.scheme not in ('http', 'https') or not parts.hostname or parts.username is not None
            or parts.port is not None or re.search(r'[\s\\\x00-\x1f]', url)):
        raise ValueError(f'Expected a public web link, found {url!r}')
    query = [(k, v) for k, v in parse_qsl(parts.query, keep_blank_values=True)
             if not k.lower().startswith('utm_')]
    return urlunsplit((parts.scheme, parts.hostname, parts.path.rstrip('/'), urlencode(query), ''))


def candidates(documents, query=''):
    """Keep the first title, aggregate categories and retain all matching source lines."""
    found = {}
    for key, text in documents.items():
        repo, ref, _ = CATALOGS[key]
        for i, line in enumerate(text.splitlines(), 1):
            # Fronkon uses a table with several separate links per line.
            for cell in line.split('|') if key == 'fronkon' else [line]:
                link = LINK.search(cell)
                if not link:
                    continue
                title, raw = link.groups()
                if key == 'fronkon':
                    title = cell[:link.start()].strip(' (*') or title
                words = title + ' ' + cell[link.end():]
                tags = [k for k, pattern in TOPICS.items() if re.search(pattern, words, re.I)]
                if not tags or OFF_TOPIC.search(words):
                    continue
                url = normalize(raw)
                parts = urlsplit(url)
                identity = parts.hostname.removeprefix('www.'), parts.path, parts.query
                row = found.setdefault(identity, dict(name=title, url=url, topics=[], references=[], match=False))
                row['topics'] = sorted(set(tags + row['topics']))
                row['references'].append(f'https://github.com/{repo}/blob/{ref}/README.md#L{i}')
                words = ' '.join([words, url, *tags]).casefold()
                row['match'] |= all(word in words for word in query.casefold().split())
    hits = [r for r in found.values() if r.pop('match')]
    return sorted(hits, key=lambda item: item['name'].casefold())


def preflight(rows, manifest, asset, original=None):
    """Check rights evidence and a selected local file. Never open paths from a manifest."""
    meta = json.loads(manifest.read_text(encoding='utf-8'))
    matches = [item for item in meta['textures'] if item['file'] == asset.name]
    if len(matches) != 1:
        raise ValueError('Expected one record for the supplied asset')
    item = matches[0]
    source = urlsplit(normalize(item['source']))
    host = source.hostname.removeprefix('www.')
    domains = {urlsplit(row['url']).hostname.removeprefix('www.') for row in rows}
    if host not in domains or not (source.path or source.query) or source.scheme != 'https':
        raise ValueError('Expected an individual listing from an indexed provider')
    if host == 'fab.com' and not re.fullmatch(r'/(?:[\w-]+/)?listings/[\w-]+', source.path):
        raise ValueError('Provide the Fab listing URL')
    if host == 'polyhaven.com' and not re.fullmatch(r'/a/[\w-]+', source.path):
        raise ValueError('Provide the Poly Haven listing URL')
    if host == 'ambientcg.com' and not (re.fullmatch(r'/a/[\w-]+', source.path) or
                                      (source.path == '/view' and dict(parse_qsl(source.query)).get('id'))):
        raise ValueError('Provide the ambientCG listing URL')
    terms = normalize(item.get('terms', meta.get('terms', '')))
    license_name = item.get('license', meta.get('license', ''))
    if (not isinstance(license_name, str) or not license_name.strip() or not isinstance(item['credits'], dict)
            or not item['credits'] or not all(name.strip() for name in item['credits'])):
        raise ValueError('Supply individual license and creator credits')
    # Existing Poly Haven scans have a documented public-domain dedication.
    # Every other source requires explicit review of this listing's terms.
    if not (host == 'polyhaven.com' and license_name == 'CC0 1.0' and terms == 'https://polyhaven.com/license'):
        review = item.get('clearance', {})
        if (not review.get('reviewer', '').strip() or review.get('commercialUse') is not True
                or review.get('redistributionInGame') is not True):
            raise ValueError('Individual commercial use and redistribution review required')
    if not re.fullmatch('[0-9a-f]{64}', item['sourceSHA256']):
        raise ValueError('Missing upstream SHA-256')
    if original is not None:
        with original.open('rb') as stream:
            if file_digest(stream, 'sha256').hexdigest() != item['sourceSHA256']:
                raise ValueError('Upstream file hash mismatch')
    with asset.open('rb') as stream:
        if file_digest(stream, 'sha256').hexdigest() != item['sha256']:
            raise ValueError('Local file hash mismatch')
    return dict(file=asset.name, listing=item['source'], license=license_name, terms=terms,
                originalChecked=original is not None, verifiedSHA256=item['sha256'])


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('cache', type=Path)
    parser.add_argument('--fetch', action='store_true', help='Download missing pinned README files only')
    parser.add_argument('--query', default='', help='Match all words in title, description, URL or tags')
    parser.add_argument('--topic', choices=TOPICS)
    parser.add_argument('--json', action='store_true', help='Include source line links for each candidate')
    parser.add_argument('--check', nargs=2, type=Path, metavar=('MANIFEST', 'FILE'))
    parser.add_argument('--original', type=Path, help='Also verify the upstream bytes during --check')
    args = parser.parse_args()
    if args.original and not args.check:
        parser.error('--original requires --check')
    if args.check and (args.topic or args.query):
        parser.error('Choose either catalog search or --check')
    try:
        rows = candidates({key: document(args.cache, key, args.fetch) for key in CATALOGS}, args.query)
        if args.check:
            print(json.dumps(preflight(rows, *args.check, args.original), indent=2))
            return
        hits = [r for r in rows if not args.topic or args.topic in r['topics']]
        if args.json:
            print(json.dumps(hits, indent=2))
        else:
            print(f'{len(hits)} candidates. Check each asset’s license before use.')
            for r in hits:
                print(f"{r['name']}  [{', '.join(r['topics'])}]  {r['url']}")
    except (OSError, ValueError, KeyError, TypeError, AttributeError) as exc:
        parser.error(str(exc))


if __name__ == '__main__':
    main()
