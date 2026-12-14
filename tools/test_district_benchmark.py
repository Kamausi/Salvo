#!/usr/bin/env python3
"""Check Pier 07 benchmark provenance and viewer state offline, without a browser."""
from base64 import b64decode
import json
from pathlib import Path
import subprocess
import tempfile
import unittest
from unittest.mock import patch

import district_review as review
import rain_review
import window_review as windows
import visual_review as visual


class WindowReview(unittest.TestCase):
    def shop_fixtures(self):
        fixtures = []
        for room, u, faces, centre, step in [
            (10, 3, ('-x','+x'), (-23.91,-8.5), (-.64,0)),
            (12, -3, ('+z','-z'), (-22.5,-22.09), (0,.64)),
            (16, 1.5, ('+z','-z'), (-8.5,15.91), (0,.64)),
        ]:
            for i, face in enumerate(faces):
                sign = 1 if i == 0 else -1
                line = dict(u=u)
                for side, d in [('inside',-1), ('outside',1)]:
                    line[side] = [sign*(p+d*s) for p, s in zip(centre, step)]
                fixtures.append(dict(room=room+i, face=face, group='windows', u=u,
                                     floor=0, width=1.4, bottom=1, top=2.24, open=line))
        district = dict(windows=6, doors=0, trials=24, fixtures=fixtures)
        return district

    def test_counter_marks_clear_both_jambs_and_sill(self):
        district = self.shop_fixtures()
        shots = windows.marks(district, counters=True)
        self.assertEqual(len(shots), 13)
        for i in (0, 2):
            (_, a), (_, b) = shots[i:i+2]
            self.assertEqual(a[1:], b[1:])
            self.assertEqual(b[0]-a[0], .5)
        a, b = shots[0][1], shots[5][1]
        self.assertEqual(b, [-a[0]-.25, -a[1], -a[2], a[3], -a[4]])
        for room, key, value in [(16, 'width', .28), (17, 'bottom', 1.52)]:
            data = self.shop_fixtures()
            next(f for f in data['fixtures'] if f['room'] == room)[key] = value
            with self.assertRaisesRegex(ValueError, 'mark blocked in room '+str(room)):
                windows.marks(data, counters=True)

    def test_shop_walk_checks_opposite_sides_and_half_turns(self):
        district = self.shop_fixtures()
        fixtures = district['fixtures']
        shots = windows.marks(district, all_shops=True)
        self.assertEqual(len(shots), 16)
        for start, axis, direction in [(4,0,1), (6,1,1), (8,1,-1), (10,1,1), (12,1,-1)]:
            (_, outside), (_, inside) = shots[start:start+2]
            self.assertEqual(outside[2:], inside[2:])
            self.assertAlmostEqual(direction*(outside[axis]-inside[axis]), 2.84)
        for west, east in [(6,8), (7,9), (10,12), (11,13)]:
            a, b = shots[west][1], shots[east][1]
            self.assertEqual(b, [-a[0], -a[1], -a[2], a[3], -a[4]])
        with self.assertRaisesRegex(ValueError, 'Missing ground window 17'):
            windows.marks(dict(district, fixtures=fixtures[:-1], windows=5, trials=20), all_shops=True)

    def test_window_coverage_and_parallax(self):
        def fixture(room, face, u, inside, outside):
            return dict(room=room, face=face, group='windows', u=u, floor=0,
                        width=1.4, bottom=1, top=2.24, open=dict(u=u, inside=inside, outside=outside))
        district = dict(windows=2, doors=0, trials=8, fixtures=[
            fixture(10, '-x', 3, [-23.27, -8.5], [-24.55, -8.5]),
            fixture(12, '+z', -3, [-22.5, -22.73], [-22.5, -21.45])])
        with self.assertRaisesRegex(ValueError, 'Incomplete'):
            windows.marks(dict(district, trials=7))
        shots = windows.marks(district)
        self.assertEqual(len(shots), 7)
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            views = []
            for i, (_, v) in enumerate(shots, start=1):
                path = root/f'0-vellara-view{i}.png'
                path.write_bytes(bytes([i]))
                x, z = v[:2]
                views.append(dict(path=path.name, width=1280, height=720, fov=65,
                                  sha256=review.digest(path.read_bytes()), eye=[x, 1.62, z],
                                  feet=[x, 0, z], target=v[2:], blackSquare=0, renderedTriangles=123))
            data = dict(sha256='a'*64, tier=3, failures=[], maps=[dict(
                id=0, weather=0, portals=2, views=views)])

            def run():
                (root/'environments.json').write_text(json.dumps(data))
                windows.review(root, district, shots, None, False)

            run()
            page = root/'windows.html'
            initial = page.read_bytes()
            self.assertEqual(initial.count(b'data:image/png;base64,'), 7)
            views[2]['eye'][1] += .1
            with self.assertRaisesRegex(ValueError, 'elevated'):
                run()
            views[2]['eye'][1] = 1.62
            for key in ('feet','eye'):
                views[0][key][2] += .02
            with self.assertRaisesRegex(ValueError, 'sidestep'):
                run()
            self.assertEqual(page.read_bytes(), initial)


class CaptureLedger(unittest.TestCase):
    def test_repeated_reviews_keep_the_original_menu_source(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            frames = root/'frames'
            tiles = root/'tiles'
            frames.mkdir()
            tiles.mkdir()
            image, tile = frames/'vellara.webp', tiles/'vellara.webp'
            tile.write_bytes(b'old menu')
            ledger = root/'captures.json'
            first = dict(tile=visual.digest(tile.read_bytes()), source='a'*64)
            ledger.write_text(json.dumps(dict(views=dict(vellara=first))))
            camera = root/'0-vellara-target.png'
            camera.write_bytes(b'game frame')
            view = dict(path=camera.name, width=1280, height=720,
                        sha256=visual.digest(camera.read_bytes()))
            with patch.multiple(visual, DOCS=root, TILES=tiles, FRAMES=frames,
                                encode=lambda _: b'new capture'):
                for build in ['b'*64, 'c'*64]:
                    report = dict(tier=3, failures=[], browser='local', sha256=build,
                                  maps=[dict(id=0, weather=0, views=[view])])
                    (root/'environments.json').write_text(json.dumps(report))
                    visual.update(root, keep_tile=True)
                    meta = json.loads(ledger.read_text())['views']['vellara']
                    self.assertEqual(meta['tileSource'], first['source'])
                    self.assertEqual(meta['source'], build)
                    self.assertEqual(meta['webp'], visual.digest(image.read_bytes()))
                    self.assertEqual(tile.read_bytes(), b'old menu')
                saved = ledger.read_bytes()
                tile.write_bytes(b'changed')
                with self.assertRaisesRegex(ValueError, 'Changed map thumbnail'):
                    visual.update(root, keep_tile=True)
                self.assertEqual(ledger.read_bytes(), saved)


class DistrictBenchmark(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        preset = json.loads((review.DOCS/'vellara-views.json').read_text(encoding='utf-8'))
        _, names = review.camera_args('vellara', preset)
        cls.run_data = dict(name='Vellara', build='0'*64, weather=0, tier=preset['tier'],
                            board='study', detailBoard='detail', roomBoard='room', frames=[
                                dict(v, path=name, src=name) for v, name in zip(preset['views'], names)])
        review.add_pier(cls.run_data)

    def test_every_stop_has_a_published_pier_still(self):
        data = self.run_data
        self.assertEqual(len(data['frames']), 29)
        self.assertEqual(set(review.VELLARA_PAIRS), {v['label'] for v in data['frames']})
        self.assertEqual(set(data['pier']), {'entry', 'lane', 'inland', 'quay', 'warehouse',
                                             'workshop', 'bench', 'plans', 'boat', 'slip'})
        for frame in data['frames']:
            self.assertTrue(frame['cue'])
            self.assertIn(frame['pier'], data['pier'])
        for key, still in data['pier'].items():
            path = review.PIER/'docs/stills'/f'{key}.jpg'
            self.assertEqual(review.ROOT/still['path'], path)
            mime, raw = still['src'].split(',')
            self.assertEqual(mime, 'data:image/jpeg;base64')
            original = path.read_bytes()
            self.assertEqual(still['sha256'], review.digest(original))
            self.assertEqual(b64decode(raw, validate=True), original)

    def test_rejects_unknown_camera_or_hud_substitution(self):
        with self.assertRaisesRegex(ValueError, 'Missing Pier'):
            review.add_pier(dict(frames=[dict(label='Missing view')]))
        with patch.dict(review.VELLARA_PAIRS, {'New shot': ('gameplay', 'HUD')}):
            with self.assertRaisesRegex(ValueError, 'Missing Pier'):
                review.add_pier(dict(frames=[dict(label='New shot')]))

    def test_rebuild_rejects_incomplete_run_without_replacing_review(self):
        with tempfile.TemporaryDirectory() as tmp, patch.object(subprocess, 'run') as launcher:
            out = Path(tmp)
            (out/'review.html').write_text('original')
            (out/'environments.json').write_text(json.dumps(dict(
                failures=[], tier=3, sha256='0'*64, maps=[dict(id=0, weather=0, portals=1, views=[])])))
            with self.assertRaises(ValueError):
                review.capture('vellara', out, review=True)
            launcher.assert_not_called()
            self.assertEqual((out/'review.html').read_text(), 'original')

    def test_capture_forwards_rain_only_when_requested(self):
        # Stop at the launch boundary and inspect the exact CLI. No game runs.
        with tempfile.TemporaryDirectory() as tmp:
            for rain in (False, True):
                argv = ['district_review.py', '--capture', 'vellara', '--source', '--out', tmp]
                if rain:
                    argv.append('--rain')
                with self.subTest(rain=rain), patch('sys.argv', argv), \
                        patch.object(subprocess, 'run', side_effect=StopIteration) as launch:
                    with self.assertRaises(StopIteration):
                        review.main()
                    command = launch.call_args.args[0]
                    self.assertEqual(command.count('--rain'), int(rain))
                    self.assertEqual(command.count('--view')+command.count('--landing'), 29)

    def test_custom_board_cli_keeps_positional_arguments(self):
        for rain in (False, True):
            argv = ['district_review.py', 'board.png', 'captures', 'review.html',
                    '--labels', 'A', 'B', 'C', 'D', 'E', 'F']
            if rain:
                argv.append('--rain')
            with self.subTest(rain=rain), patch('sys.argv', argv), patch.object(review, 'build') as build:
                review.main()
                self.assertEqual(build.call_args.args[:3], tuple(map(Path, argv[1:4])))
                self.assertEqual(build.call_args.kwargs['rain'], rain)

    def test_weather_validation(self):
        for rain in (False, True):
            review.verify_weather({'weather': int(rain)}, rain)
            for observed in (int(not rain), None, 2, str(int(rain)), rain, float(rain)):
                with self.subTest(rain=rain, observed=observed), self.assertRaisesRegex(ValueError, 'weather'):
                    review.verify_weather({'weather': observed}, rain)

    def test_review_checks_weather_before_processing_cached_images(self):
        preset = json.loads((review.DOCS/'vellara-views.json').read_text(encoding='utf-8'))
        with tempfile.TemporaryDirectory() as tmp, patch.object(subprocess, 'run') as launcher:
            out = Path(tmp)
            (out/'review.html').write_text('original')
            for observed in (0, 1):
                level = dict(id=0, weather=observed, portals=1, views=[dict(path='wrong')]*len(preset['views']))
                (out/'environments.json').write_text(json.dumps(dict(
                    failures=[], tier=3, sha256='0'*64, maps=[level])))
                for rain in (False, True):
                    argv = ['district_review.py', '--review', 'vellara', '--out', tmp]
                    if rain:
                        argv.append('--rain')
                    # With matching weather this incomplete fixture will fail
                    # on camera paths. Mismatched weather must fail earlier.
                    with self.subTest(observed=observed, rain=rain), patch('sys.argv', argv), \
                            patch('argparse.ArgumentParser.error', side_effect=ValueError) as error:
                        with self.assertRaises(ValueError):
                            review.main()
                        message = error.call_args.args[0]
                        self.assertIn('camera' if observed==rain else 'weather', message)
                        self.assertEqual((out/'review.html').read_text(), 'original')
            launcher.assert_not_called()

    def test_room_coverage(self):
        preset = json.loads((review.DOCS/'vellara-views.json').read_text())
        self.assertEqual(review.preset_board(preset['roomBoard']).name, 'vellara-workrooms.png')
        self.assertEqual([v.get('roomCell') for v in preset['views'][23:27]], [1, 2, 3, 4])
        for invalid in (False, 0, 5, '2', None):
            preset['views'][23]['roomCell'] = invalid
            with self.assertRaises(ValueError):
                review.camera_args('vellara', preset)

    def test_rain_board_requires_matching_cells(self):
        preset = json.loads((review.DOCS/'vellara-views.json').read_text())
        for v in preset['views']:
            v.pop('rainCell', None)
        preset['rainBoard'] = 'weather.png'
        with self.assertRaises(ValueError):
            review.camera_args('vellara', preset, rain=True)
        for invalid in (False, True, 0, 5, -1, 1.5, '2', None):
            preset['views'][0]['rainCell'] = invalid
            with self.subTest(cell=invalid), self.assertRaises(ValueError):
                review.camera_args('vellara', preset, rain=True)
        preset['views'][0]['rainCell'] = 1
        del preset['rainBoard']
        with self.assertRaises(ValueError):
            review.camera_args('vellara', preset, rain=True)

    def test_rain_marks_and_contrast(self):
        preset = json.loads((review.DOCS/'vellara-views.json').read_text())
        self.assertEqual(review.preset_board(preset['rainBoard']).name, 'vellara-rain.png')
        views = [v for v in preset['views'] if 'rainCell' in v]
        self.assertEqual(views, preset['views'][14:23])
        cells = {v['label']: v['rainCell'] for v in views}
        self.assertEqual([cells[name] for name in rain_review.PATCHES], [1, 2, 3, 4])
        self.assertEqual(rain_review.relief(bytes([161, 163, 165])*100 + bytes([0, 255])*5), 4)
        self.assertEqual(rain_review.relief(bytes([87, 105, 113])*100), 26)

    def test_courtyard_coverage(self):
        preset = json.loads((review.DOCS/'vellara-views.json').read_text())
        self.assertEqual(review.preset_board(preset['courtBoard']).name, 'vellara-court.png')
        self.assertEqual([(i, v['label'], v['courtCell']) for i, v in enumerate(preset['views'], 1)
                          if 'courtCell' in v], [(21, 'East courtyard · return', 2), (22, 'Bell Tower · rear', 1)])
        for invalid in (False, 0, 5, '2', None):
            preset['views'][20]['courtCell'] = invalid
            with self.subTest(cell=invalid), self.assertRaises(ValueError):
                review.camera_args('vellara', preset)

    def test_only_matching_weather_board_is_embedded(self):
        # Rebuild a small preset without launching a browser or writing images.
        views = [dict(label=str(i), cell=i, view=[i, 0], target=[0, 1, 0]) for i in range(1, 7)]
        for i in range(4):
            views[i]['rainCell'] = i+1
        views[0]['courtCell'], views[1]['courtCell'] = 2, 1
        preset = dict(board='study.png', rainBoard='weather.png', courtBoard='court.png', views=views,
                      width=1280, height=720, fov=65, tier=3, portals=False)
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp).resolve()
            (root/'ferro-views.json').write_text(json.dumps(preset))
            (root/'study.png').write_bytes(b'study')
            for rain in (False, True):
                # The other weather's board is deliberately absent.
                path = root/('weather.png' if rain else 'court.png')
                path.write_bytes(b'rain reference' if rain else b'court reference')
                run = dict(weather=int(rain), frames=[dict(path=str(i)) for i in range(6)])
                with self.subTest(rain=rain), patch.object(review, 'DOCS', root), \
                        patch.object(review, 'encode', side_effect=lambda p, quality: p.name.encode()), \
                        patch.object(review, 'load_run', return_value=run):
                    review.capture('ferro', root, review=True, rain=rain)
                    page = (root/'review.html').read_text()
                    data = json.loads(page.split('type="application/json">')[1].split('</script>')[0])
                    self.assertTrue(data['board'].startswith('data:image/webp;base64,'))
                    included, absent = ('rainBoard', 'courtBoard') if rain else ('courtBoard', 'rainBoard')
                    mime, payload = data[included].split(',')
                    self.assertEqual(mime, 'data:image/webp;base64')
                    self.assertEqual(b64decode(payload, validate=True), path.name.encode())
                    self.assertEqual(data[included+'Hash'], review.digest(path.read_bytes()))
                    self.assertNotIn(absent, data)
                    self.assertNotIn(absent+'Hash', data)
                    cells = [frame.get('rainCell') for frame in data['frames']]
                    self.assertEqual(cells, [1, 2, 3, 4, None, None] if rain else [None]*6)
                    cells = [frame.get('courtCell') for frame in data['frames']]
                    self.assertEqual(cells, [None]*6 if rain else [2, 1, None, None, None, None])
                path.unlink()

    def test_page_navigation(self):
        # Run the real inline viewer with only the DOM operations it uses.
        # The JPEGs are verified above. Use short source markers for Node.
        stills = {k: dict(v, src=k) for k, v in self.run_data['pier'].items()}
        script = review.PAGE.split('<script>')[1].split('</script>')[0]
        dom = r"""
const assert=require('node:assert/strict');
const node=(dataset={})=>({dataset,style:{},classList:{toggle(){}},append(){},contains(){return false},
  setAttribute(k,v){this[k]=v}});
const nodes=new Map(),handlers={},getNode=s=>{
  if(!nodes.has(s))nodes.set(s,node());
  return nodes.get(s);
};
class Image{}
const document={querySelector:getNode,createElement:()=>node(),addEventListener:(k,f)=>handlers[k]=f,
  querySelectorAll:s=>s==='[data-ref]'?['board','detailBoard','roomBoard','courtBoard','rainBoard','pier'].map(ref=>node({ref})):[]};
"""
        check = r"""
const press=key=>handlers.keydown({key,preventDefault(){}});
assert.equal(sheet.src,'study');
assert.equal(get('#place').textContent,'Vellara · '+(run.weather?'Rain':'Dry'));
assert(document.title.includes(get('#place').textContent));
const [study, detailRef, room, court, rain, pier]=refs;
assert.equal(rain.hidden,true);
pier.onclick();
for(const v of frames){
  assert.equal(get('#capture').src,v.path);
  assert.equal(get('#benchmark').src,v.pier);
  assert.equal(get('#benchmark').hidden,false);
  assert.equal(get('#cue').textContent,v.cue);
  assert.equal(crop.hidden,true);
  assert.equal(pier['aria-pressed'],true);
  get('#next').onclick();
}
assert.equal(index,0);
press('ArrowLeft');
assert.equal(get('#benchmark').src,frames.at(-1).pier);
buttons[7].onclick();
assert.equal(get('#benchmark').src,'slip');
press('p');
assert.equal(sheet.src,'detail');
assert.equal(crop.hidden,false);
assert.equal(get('#benchmark').hidden,true);
study.onclick();
assert.equal(sheet.src,'study');
get('#next').onclick();
assert.equal(detailRef.hidden,true);
press('p');
assert.equal(get('#benchmark').src,'slip');
assert(get('#hashes').textContent.includes(run.pier.slip.sha256));
for(let i=0;i<4;i++){
  buttons[23+i].onclick();
  press('p');
  assert.equal(sheet.src,'room');
  assert.equal(sheet.style.left,-(i%2)*100+'%');
  assert.equal(sheet.style.top,-Math.floor(i/2)*100+'%');
  assert.equal(room.hidden,false);
  press('p');
}
press('p');
detailRef.onclick();
assert.equal(sheet.src,'detail');
room.onclick();
assert.equal(sheet.src,'room');
get('#next').onclick();
assert.equal(room.hidden,true);
assert.equal(sheet.src,'study');
for(let i=0;i<4;i++){
  buttons[14+i].onclick();
  assert.equal(rain.hidden,!run.weather);
  assert.equal(sheet.src,run.weather?'rain':(i<2?'detail':'study'));
  if(!run.weather)continue;
  assert.equal(sheet.style.left,-(i%2)*100+'%');
  assert.equal(sheet.style.top,-Math.floor(i/2)*100+'%');
  assert.match(get('#cue').textContent,/mist layers.*wet cobbles.*roof separation/i);
  assert(get('#hashes').textContent.includes(run.rainBoardHash));
  if(i<2){
    assert.equal(detailRef.hidden,false);
    detailRef.onclick();
    assert.equal(sheet.src,'detail');
    assert.equal(get('#cue').textContent,'');
  }
  study.onclick();
  assert.equal(sheet.src,'study');
  rain.onclick();
  assert.equal(sheet.src,'rain');
  press('p');
  assert.equal(get('#cue').textContent,frames[14+i].cue);
  press('p');
  assert.equal(sheet.src,'rain');
}
for(const i of [20,21]){
  buttons[i].onclick();
  assert.equal(court.hidden,!!run.weather);
  assert.equal(rain.hidden,!run.weather);
  const active=run.weather?'rain':'court';
  assert.equal(sheet.src,active);
  const rightColumn=run.weather?i===21:i===20;
  assert.equal(sheet.style.left,rightColumn?'-100%':'0%');
  assert.equal(sheet.style.top,run.weather?'-100%':'0%');
  if(!run.weather){
    assert.equal(court['aria-pressed'],true);
    assert(get('#hashes').textContent.includes(run.courtBoardHash));
    assert.match(get('#cue').textContent,/greenery|cart/);
    study.onclick();
    assert.equal(sheet.src,'study');
    court.onclick();
    assert.equal(sheet.src,'court');
  }
  press('p');
  assert.equal(get('#benchmark').src,frames[i].pier);
  press('p');
  assert.equal(sheet.src,active);
}
buttons[0].onclick();
assert.equal(court.hidden,true);
assert.equal(rain.hidden,true);
assert.equal(sheet.src,'study');
assert.equal(get('#cue').textContent,'');
"""
        # Use synthetic rain marks to exercise overlapping detail/rain
        # targets independently of which stops the live art study depicts.
        for weather in (0, 1):
            data = dict(self.run_data, pier=stills, weather=weather,
                        frames=[dict(v) for v in self.run_data['frames']])
            for v in data['frames']:
                v.pop('courtCell' if weather else 'rainCell', None)
            if weather:
                data.update(rainBoard='rain', rainBoardHash='rain-digest')
                for i in range(4):
                    data['frames'][14+i]['rainCell'] = i+1
            else:
                data.update(courtBoard='court', courtBoardHash='court-digest')
            program = dom+"getNode('#run').textContent="+json.dumps(json.dumps(data))+";\n"+script+check
            subprocess.run(['node', '-'], input=program, text=True, check=True)


if __name__ == '__main__':
    unittest.main()
