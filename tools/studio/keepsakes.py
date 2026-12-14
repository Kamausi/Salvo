"""Verify Vellara print atlases offline or rebuild them from checked local originals."""
import argparse
from hashlib import file_digest
import json
from pathlib import Path
import subprocess
from tempfile import TemporaryDirectory


ROOT = Path(__file__).resolve().parents[2]
MANIFEST = ROOT / 'licenses/Vellara-Prints.json'


def verify(path, expected):
    with path.open('rb') as stream:
        actual = file_digest(stream, 'sha256').hexdigest()
    if actual != expected:
        raise ValueError(f'SHA-256 mismatch for {path}. Expected {expected}, got {actual}')
    print(f'{actual}  {path.name}')


def inputs(data, posters, album):
    """Verify every requested original before handing any paths to ImageMagick."""
    jobs = {}
    if posters:
        loans = data['loans']
        panels = []
        for source in loans['sources']:
            path = posters.resolve() / source['file']
            verify(path, source['sourceSHA256'])
            # One scan has malformed XML metadata. Ignore profiles when decoding these pinned JPEGs.
            panels.extend(['(', '-define', 'profile:skip=*', path, '-strip',
                           '-resize', loans['resize'], '-gravity', 'center',
                           '-background', source['background'], '-extent', loans['extent'], ')'])
        jobs['loans'] = [*panels, '+append']
    if album:
        verify(album, data['album']['sourceSHA256'])
        jobs['album'] = [album.resolve(), '-strip']
    return jobs


def cook(data, jobs, output):
    output.mkdir(parents=True, exist_ok=True)
    with TemporaryDirectory(dir=output.resolve()) as scratch:
        staged = []
        for key, args in jobs.items():
            path = Path(scratch) / Path(data[key]['file']).name
            subprocess.run(['magick', *args, '-quality', str(data['quality']), path], check=True)
            verify(path, data[key]['sha256'])
            staged.append(path)
        for path in staged:
            path.replace(output / path.name)


def main():
    parser = argparse.ArgumentParser(description=__doc__,
        epilog='With no arguments, verify both shipped WebPs. Only --cook needs ImageMagick 7. '
               'See licenses/Vellara-Prints.json for source links and exact encoder versions.')
    parser.add_argument('--posters', type=Path, metavar='DIR',
                        help='Check sconto-original.jpg and credito.jpg in DIR')
    parser.add_argument('--album', type=Path, metavar='PNG', help='Check the original album PNG')
    parser.add_argument('--cook', type=Path, metavar='OUT',
                        help='Rebuild the supplied originals into OUT and verify before publishing')
    args = parser.parse_args()
    if args.cook and not (args.posters or args.album):
        parser.error('--cook requires --posters or --album')
    try:
        data = json.loads(MANIFEST.read_text(encoding='utf-8'))
        jobs = inputs(data, args.posters, args.album)
        if args.cook:
            cook(data, jobs, args.cook)
        else:
            for key in ('loans', 'album'):
                verify(ROOT / data[key]['file'], data[key]['sha256'])
    except (OSError, ValueError, KeyError, subprocess.CalledProcessError) as exc:
        parser.error(str(exc))


if __name__ == '__main__':
    main()
