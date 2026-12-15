"""Attach original studies and published Pier 07 views to a matched Old Town walk."""
from hashlib import sha256
from math import dist
from pathlib import Path
import re
from zipfile import ZipInfo

if __package__:
    from .district_review import add_pier
    from .trade_views import TRADE_ROUTE
    from .trade_targets import TRADE_TARGETS
    from .visual_review import DOCS
else:
    from district_review import add_pier
    from trade_views import TRADE_ROUTE
    from trade_targets import TRADE_TARGETS
    from visual_review import DOCS


def attach(package, archive):
    """The caller has already matched camera, weather, renderer and build."""
    cameras = {name: (aim, fov) for name, aim, fov in TRADE_ROUTE}
    if TRADE_TARGETS.keys() != cameras.keys() or len(cameras) != len(TRADE_ROUTE):
        raise ValueError('Missing or duplicate Old Town camera study')
    if len({row[0] for row in TRADE_TARGETS.values()}) != len(TRADE_TARGETS):
        raise ValueError('Duplicate Old Town study title')

    def store(path, raw):
        name = 'references/' + path.name
        archive.writestr(ZipInfo(name), raw)
        return name

    boards, links = {}, {}
    for pair in package['pairs']:
        name = Path(pair['path']).stem.removeprefix('0-vellara-')
        if pair['id'] != 0 or name not in cameras:
            raise ValueError(f'Unknown Old Town study location {name}')
        (x, z, *target), fov = cameras[name]
        view = pair['old']
        # Refuse a renamed capture even when both weather runs agree.
        if (dist(view['feet'], [x, 0., z]) > .002 or dist(view['eye'], [x, 1.62, z]) > .002
                or view['target'] != target or view['fov'] != fov):
            raise ValueError(f'Wrong position or lens for {name}')
        label, file, rows, cell, pier, cue = TRADE_TARGETS[name]
        if (not re.fullmatch(r'vellara-[a-z0-9-]+\.(webp|png)', file) or rows not in (2, 3)
                or not 1 <= cell <= 2 * rows or not label.strip() or not cue.strip()):
            raise ValueError(f'Invalid reference for {name}')
        if file not in boards:
            path = DOCS/file
            if path.is_symlink() or not path.is_file():
                raise ValueError('Missing art target '+file)
            data = path.read_bytes()
            boards[file] = dict(rows=rows, sha256=sha256(data).hexdigest(), src=store(path, data))
        if boards[file]['rows'] != rows:
            raise ValueError('Different crop grids for '+file)
        wet = 4 if file == 'vellara-growth.webp' and cell == 3 else cell
        pair.update(label=label, board=file, cell=cell, rainCell=wet)
        links[label] = pier, cue
    run = dict(frames=package['pairs'])
    add_pier(run, links, store)
    package.update(boards=boards, pier=run['pier'])
