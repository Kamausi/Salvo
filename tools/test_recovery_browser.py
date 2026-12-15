"""Recover two recordings inside the actual offline Classic game."""
import argparse
import json
import os
from pathlib import Path
import shutil
import subprocess
import tempfile

from playwright.sync_api import sync_playwright
from test_environments import SETUP, serve

ROOT = Path(__file__).resolve().parents[1]


def test(browser, url, fixtures, out, recording=None):
    page = browser.new_page(viewport={"width": 960, "height": 540}, service_workers="block")
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)[:120]))
    page.set_default_timeout(120000)
    page.add_init_script("(" + SETUP + ")(1)")
    page.route("**/*", lambda route: route.continue_() if route.request.url == url else route.abort())
    try:
        page.goto(url, wait_until="domcontentloaded")
        page.context.set_offline(True)
        page.locator("#frontStart:enabled").click()
        page.locator("#frontChoices [data-route=multiplayer]").click()
        page.locator("#frontChoices [data-route=standard]").click()
        page.locator('#mtabs [data-tab=career]').click()
        page.set_default_timeout(30000)
        button = page.locator("#thRecover")
        file = page.locator("#thLegacy")
        status = page.locator("#thRecoveryStatus")
        button.scroll_into_view_if_needed()
        print("Recovery control", button.is_visible(), status.inner_text(), flush=True)
        if out:
            page.screenshot(path=out / "career.png")

        def load(path):
            with page.expect_file_chooser() as chooser:
                button.click()
            chooser.value.set_files(path)
            page.wait_for_function("!document.getElementById('thLegacy').disabled", polling=100)
            print(path.name, status.text_content(), flush=True)

        original = page.evaluate("localStorage.getItem('salvo.replay')")
        corrupt = json.loads((fixtures / "local.json").read_text())
        corrupt["end"] ^= 1
        damaged = fixtures / "bad.json"
        damaged.write_text(json.dumps(corrupt))
        load(damaged)
        assert "checksum" in status.inner_text().lower() and page.evaluate("STATE==='menu'")
        sources = [(name, fixtures / (name + ".json")) for name in ("local", "server")]
        if recording:
            sources.append(("original", recording))
        for name, source in sources:
            ticks = json.loads(source.read_text())["n"]
            load(source)
            assert page.evaluate("n => STATE==='theater' && !!TH.r.capture && TH.r.n===n", ticks)
            assert page.evaluate("""() => {
              const n = TH.r.n;
              for (const t of [Math.floor(n/2), Math.floor(n/8), n]) {
                theaterSeek(t);
                const c=TH.r.capture, row=c.frames[SalvoCapture.index(c.frames,t)];
                if (TH.i!==t || TH.bad || F[X.sim_ents()>>2]!==row.data[SalvoCapture.prefix]) return false;
              }
              return true;
            }""")
            with page.expect_download() as saved:
                page.locator("#thSave").click()
            copy = fixtures / ("restored-" + name + ".json")
            saved.value.save_as(copy)
            assert json.loads(copy.read_text())["capture"]["end"] == ticks
            page.evaluate("closeTheater()")
            page.locator("#thFile").set_input_files(copy)
            page.wait_for_function("STATE==='theater' && !!TH.r.capture", polling=100)
            page.evaluate("closeTheater()")
            assert page.evaluate("localStorage.getItem('salvo.replay')") == original
            assert not errors, errors
            assert not file.is_disabled()
        print("Offline restoration, checksum rejection, seek, save, reopen and storage isolation passed.")
    except Exception:
        print(errors, flush=True)
        if out:
            page.screenshot(path=out / "failed.png")
        raise
    finally:
        page.close()


def main():
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument("--out", type=Path)
    cli.add_argument("--recording", type=Path, help="An additional original v52 recording to verify")
    args = cli.parse_args()
    if args.out:
        args.out.mkdir(parents=True, exist_ok=True)
    mesa = os.getenv("PIER_MESA") == "1"
    flags = ["--ignore-gpu-blocklist", "--disable-dev-shm-usage"]
    flags += ["--use-gl=angle", "--use-angle=gl"] if mesa else ["--enable-unsafe-swiftshader"]
    with tempfile.TemporaryDirectory() as tmp, sync_playwright() as p:
        subprocess.run(["node", ROOT/"tools/test_v52_replay.cjs", "--fixtures", tmp], check=True)
        browser = p.chromium.launch(executable_path=os.getenv("CHROMIUM") or shutil.which("chromium"),
                                    headless=not mesa, args=flags)
        try:
            with serve((ROOT / "index.html").read_bytes()) as url:
                test(browser, url, Path(tmp), args.out, args.recording)
        finally:
            browser.close()


if __name__ == "__main__":
    main()
