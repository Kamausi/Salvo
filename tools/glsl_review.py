"""Package the linked shader stages of a trusted SALVO WebGL 2 review."""

import hashlib
import json
from pathlib import Path
import tempfile
import zipfile


REVIEW = Path(__file__).with_name('review_programs.js').read_text()


def archive(target, capture, **context):
    """Deduplicate source, then verify the saved program index and every stage."""
    files, index = {}, []
    for original in capture['programs']:
        program = original.copy()
        for key, suffix in [('vertex', 'vert'), ('fragment', 'frag')]:
            stage = program[key].encode()
            digest = hashlib.sha256(stage).hexdigest()
            filename = f'glsl/{digest}.{suffix}'
            files[filename] = stage
            program[key] = filename
        index.append(program)
    if not index:
        raise ValueError('Empty shader capture')
    report = dict(capture, programs=index, context=context)
    files['programs.json'] = (json.dumps(report, indent=2, sort_keys=True)+'\n').encode()
    target.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(dir=target.parent) as tmp:
        path = Path(tmp)/target.name
        with zipfile.ZipFile(path, 'w') as package:
            for name, data in sorted(files.items()):
                package.writestr(zipfile.ZipInfo(name), data, compress_type=zipfile.ZIP_DEFLATED)
        with zipfile.ZipFile(path) as package:
            if sorted(package.namelist()) != sorted(files) or any(
                    package.read(key) != value for key, value in files.items()):
                raise IOError(f'Shader readback failed for {target}')
        path.replace(target)
    return dict(filename=target.name, programs=len(index), stages=len(files)-1,
                sha256=hashlib.sha256(target.read_bytes()).hexdigest())
