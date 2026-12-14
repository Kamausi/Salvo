#!/usr/bin/env python3
"""Exercise the offline review in Chromium without a web server or external assets."""
import json
import os
from pathlib import Path
import shutil
import tempfile

from playwright.sync_api import sync_playwright

from map_review import CATEGORIES, LOCATIONS, data


def check():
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
