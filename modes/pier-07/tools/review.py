"""Embed the review figures for a single-file offline comparison."""
from pathlib import Path
import sys
import base64
import json

root=Path(__file__).resolve().parents[1]
page=(root/'docs/review.html').read_text()
page=page.replace('<script src="walk.js"></script>',
                  '<script>'+ (root/'docs/walk.js').read_text()+'</script>')
figures={}
for file in sorted((root/'docs/stills').glob('*.jpg'))+[root/'references/target.png']:
    key=file.stem if file.suffix=='.jpg' else '../references/target.png'
    fmt='jpeg' if file.suffix=='.jpg' else 'png'
    figures[key]='data:image/'+fmt+';base64,'+base64.b64encode(file.read_bytes()).decode()
start=page.index('function path(')
end=page.index('views.forEach', start)
out=page[:start]+'const figures='+json.dumps(figures)+';function path(s){return figures[s]}\n'+page[end:]
Path(sys.argv[1]).write_text(out)
