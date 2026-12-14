#!/usr/bin/env python3
"""Run the viewer directly, or check inputs without launching a browser.

python3 -m unittest discover -s tools -p test_map_review.py
"""
import json
import os
from pathlib import Path
import shutil
import tempfile
import unittest

from collapse_review import SAMPLES, validate_phases
from map_review import CATEGORIES, LOCATIONS, data, review_gates


class ReviewInputs(unittest.TestCase):
    def setUp(self):
        self.fixture = dict(supports=[385, 388, 389, 390, 391, 393])
        self.rows = [dict(phase=name, tick=tick, pending=0, breaks=0, detached=0,
                          cover=0, impacts=0, active=0, chips=0) for name, tick in SAMPLES.items()]
        self.rows[1].update(breaks=6, detached=8, pending=8, active=45)
        self.rows[2].update(breaks=14, detached=8, active=57)
        self.rows[3].update(breaks=15, detached=8, impacts=42)
        self.rows[4].update(breaks=15, detached=8, impacts=57, cover=3)

    def test_release_count(self):
        validate_phases(self.rows, self.fixture)
        self.rows[1].update(pending=1)
        self.rows[2].update(breaks=7)
        with self.assertRaises(ValueError):
            validate_phases(self.rows, self.fixture)
        # Seven sections could already have fallen if recorded as breaks.
        self.rows[1].update(breaks=13)
        self.rows[2].update(breaks=14)
        validate_phases(self.rows, self.fixture)

    def test_unknown_or_duplicated_supports(self):
        for fixture in (None, {}, dict(supports=[385, 385])):
            with self.subTest(fixture=fixture), self.assertRaises(ValueError):
                validate_phases(self.rows, fixture)

    def test_queue_drains_by_fall_and_stays_empty(self):
        for i in range(2, 6):
            with self.subTest(phase=self.rows[i]['phase']), self.assertRaises(ValueError):
                validate_phases([dict(row, pending=1) if k == i else row
                                 for k, row in enumerate(self.rows)], self.fixture)

    def test_legacy_immediate_release(self):
        for row in self.rows:
            del row['pending']
        self.rows[1]['breaks'] = 14
        validate_phases(self.rows)
        validate_phases(self.rows, self.fixture)

    def test_all_numbered_steps_reach_viewer(self):
        protocol = '\n'.join(['- [ ] Walk'] * 6 + [f'{i}. Step {i}' for i in range(1, 11)])
        self.assertEqual(review_gates(protocol)[6:], [f'Step {i}' for i in range(1, 11)])
        with self.assertRaises(ValueError):
            review_gates(protocol.replace('4. Step 4\n', ''))


def check():
    from playwright.sync_api import sync_playwright

    src = data(True)
    payload = json.dumps(src, ensure_ascii=False).replace('<', r'\u003c')
    html = Path(__file__).with_name('map_review.html').read_text().replace('@@CATALOG@@', payload)
    with sync_playwright() as api, tempfile.TemporaryDirectory() as tmp:
        browser = api.chromium.launch(executable_path=os.getenv('CHROMIUM') or shutil.which('chromium'))
        page = browser.new_page(offline=True, accept_downloads=True)
        errors = []
        page.on('pageerror', lambda err: errors.append(str(err)))
        page.on('request', lambda req: errors.append(req.url) if req.url.startswith('http') else None)
        page.set_content(html)
        page.click("main > details:not(#proof) > summary")
        page.set_default_timeout(10000)
        total = sum(CATEGORIES.values())
        for i, key in enumerate(LOCATIONS):
            page.select_option('#location', key)
            page.wait_for_function("k=>document.querySelector('#name').textContent===k", arg=src['maps'][key]['name'])
            assert page.locator('.record:not(.label)').count() == total
            assert page.locator('#listing details').count() == 17
            assert page.locator('#proof').is_visible() == ('phases' in src['maps'][key])
            for viewport in (320, 768, 1400):
                page.set_viewport_size({'width': viewport, 'height': 810})
                assert page.evaluate('document.documentElement.scrollWidth <= innerWidth'), (key, viewport)
            if key != 'pier':
                page.click('#switch')
                assert page.locator('#reference').get_attribute('class') == 'sheet'
            page.evaluate("Promise.all(Array.from(document.images, img=>img.decode()))")
            if key != 'pier':
                page.click('#switch')
            page.fill('#notes', key)
            page.select_option('#protocol select >> nth=0', 'Verified' if i == 0 else 'Issue found')
            page.fill('#query', 'Cloud Shadows')
            assert page.locator('.record:not(.label)').count() == 2
            page.click('#reset')
        page.select_option('#location', 'ferro')
        page.wait_for_function("document.querySelector('#notes').value === 'ferro'")
        page.click('#game')
        assert page.locator('dialog').is_visible()
        page.keyboard.press('Escape')
        page.select_option('#status', 'gap')
        assert 0 < page.locator('.record:not(.label)').count() < total
        with page.expect_download() as capture:
            page.click('#export')
        path = Path(tmp) / 'review.json'
        capture.value.save_as(path)
        report = json.loads(path.read_text())
        assert report['gates'] == src['gates']
        for i, key in enumerate(LOCATIONS):
            entry = report['reports'][key]
            assert entry['notes'] == key
            assert entry['checks'][0] == ('Verified' if i == 0 else 'Issue found')
            assert entry['capture'] == src['maps'][key]['sha']
        assert not errors, errors
        browser.close()
        print(f'Offline viewer passed {len(LOCATIONS)} locations, {total} rows each, 3 widths, image loading, filters and export.')


if __name__ == '__main__':
    check()
