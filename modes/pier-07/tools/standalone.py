"""Build a deterministic self-contained HTML file using the vendored ES modules."""
import base64
import json
import posixpath
import re
import sys
from pathlib import Path

root=Path(__file__).resolve().parents[1]


def encode(data):
    return base64.b64encode(data).decode('ascii')


def make_page():
    sources=[root/'tools/take.mjs']+sorted((root/'src').glob('*.mjs'))+sorted((root/'vendor').glob('*.js'))
    module_map={}
    # Blob/data modules have no filesystem base. Give every import a stable
    # bare specifier and resolve it via the native browser import map.
    for file in sources:
        path=file.relative_to(root).as_posix()
        def local(m):
            target=posixpath.normpath(posixpath.join(posixpath.dirname(path),m.group(2)))
            if root/target not in sources:
                raise FileNotFoundError(target)
            return m.group(1)+json.dumps('pier/'+target)
        code=re.sub(r'''(\bfrom\s*|\bimport\s*\(\s*)["'](\.\.?/[^"']+)["']''',local,file.read_text())
        module_map['pier/'+path]='data:text/javascript;base64,'+encode(code.encode())
    types={'.jpg':'image/jpeg','.png':'image/png','.bin':'application/octet-stream','.json':'application/json'}
    files={f.name:[types[f.suffix],encode(f.read_bytes())] for f in sorted((root/'assets').iterdir())
           if f.suffix in types and f.name not in {'bake.json','scene.json'}}
    files['worker']=['text/javascript',encode((root/'src/debris-worker.mjs').read_bytes())]
    script="""<script>
window.pierFiles={};
for(const [id,[type,encoded]] of Object.entries(FILES)){
  const src=atob(encoded),bytes=new Uint8Array(src.length);
  for(let i=0;i<src.length;i++)bytes[i]=src.charCodeAt(i);
  pierFiles[id]=URL.createObjectURL(new Blob([bytes],{type}));
}
document.currentScript.remove()
</script>
<script type="importmap">MAP</script>
<script type="module">import 'pier/src/main.mjs'</script>"""
    script=script.replace('MAP',json.dumps({'imports':module_map})).replace('FILES',json.dumps(files))
    page=(root/'index.html').read_text()
    page=page.replace('<link rel="stylesheet" href="src/pier.css">','<style>'+(root/'src/pier.css').read_text()+'</style>')
    page=page.replace('<script type="module" src="src/main.mjs"></script>',script)
    return page+'\n<!--\n'+(root/'vendor/THREE-LICENSE').read_text()+'\n-->\n'


if __name__=='__main__':
    dest=Path(sys.argv[1] if len(sys.argv)>1 else 'SALVO-Pier-07.html')
    dest.write_text(make_page(),encoding='utf-8')
    print(dest,dest.stat().st_size,'bytes')
