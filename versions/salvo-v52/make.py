# Bundle: compile output sim.wasm -> base64 inside one self-contained HTML page.
import base64, sys, re
wasm = open('sim.wasm', 'rb').read()
page = open('game.template.html').read()
# three.js ships inside the page, so the game has no CDN dependency at runtime
three = open('vendor/three.r128.min.js').read()
assert '</script' not in three
tag = '<script src="https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js"></script>'
assert page.count(tag) == 1
page = page.replace(tag, '<script>/* three.js r128, MIT licence, (c) 2010-2021 three.js authors */\n' + three + '\n</script>')
gl = open('vendor/GLTFLoader.js').read()
assert '</script' not in gl
page = page.replace('<!--GLTF_LOADER-->', '<script>/* GLTFLoader, three.js r128 examples, MIT licence */\n' + gl + '\n</script>')
import base64 as _b64
for key, path in (('__TANK_HULL__', 'tank_hull.glb'), ('__TANK_TURRET__', 'tank_turret.glb'), ('__WOODPACK__', 'woodpack.glb')):
    assert page.count(key) == 1, key
    page = page.replace(key, _b64.b64encode(open(path, 'rb').read()).decode())
page = page.replace('/*__SALVOSCRIPT__*/', open('salvoscript.js').read().replace('/*__DEVICES__*/""', __import__('json').dumps(open('devices.svs').read())))
# built-in match modifiers: the same rule scripts the match servers run (server/scripts), in a fixed order
import json as _json, os as _os
_mods = []
for _id in ('vampire', 'headhunter', 'gun-rush', 'bounty', 'juggernaut', 'hill', 'supply', 'career', 'fortress', 'overtime'):
    _src = open(_os.path.join('server', 'scripts', _id + '.svs')).read().rstrip() + '\n'
    _m = re.match(r'#\s*([^:\n]+):\s*(.*)', _src)
    _mods.append({'id': _id, 'name': _m.group(1).strip(), 'desc': _m.group(2).strip()[:1].upper() + _m.group(2).strip()[1:], 'src': _src})
assert page.count('/*__MODIFIERS__*/') == 1
page = page.replace('/*__MODIFIERS__*/', 'const MODIFIERS = ' + _json.dumps(_mods).replace('</', '<\\/') + ';')
page = page.replace('__CHAR__', open('char.b64.json').read())
page = page.replace('__GUNS__', open('guns.b64.json').read())
page = page.replace('__SKY__', open('sky.b64.json').read())
page = page.replace('__VEH_ASSETS__', open('vehassets.b64.json').read())
page = page.replace('__WASM__', base64.b64encode(wasm).decode()).replace('__WASM_SIZE__', str(len(wasm)))
open('salvo.html', 'w').write(page)
print('salvo.html', len(page), 'bytes, wasm', len(wasm))
