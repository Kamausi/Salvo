"""Open the actual Classic lobby and join a guest room over loopback."""
import os
from pathlib import Path
import shutil
import subprocess
import sys
import tempfile
import time

from playwright.sync_api import sync_playwright
from test_guest import HOST, ROOT, SERVICE, SIM, ports, request

sys.path.insert(0, str(ROOT / "tools"))
from test_environments import SETUP, serve


def join(browser, game, directory):
    problems = []
    page = browser.new_page(viewport={"width": 960, "height": 540}, service_workers="block")
    page.on("pageerror", lambda error: problems.append(str(error)[:180]))
    page.set_default_timeout(90000)
    page.add_init_script("(" + SETUP + ")(1)")

    def isolate(route):
        url = route.request.url
        if url == game or url.startswith(directory + "/"):
            return route.continue_()
        # Guest services don't publish ranked results.
        if url == "http://localhost:8080/v1/leaderboard":
            return route.fulfill(json={"players": []}, headers={"Access-Control-Allow-Origin": "*"})
        if url.endswith("/favicon.ico"):
            return route.fulfill(status=204)
        problems.append("Unexpected request " + url[:120])
        route.abort()

    page.route("**/*", isolate)
    try:
        page.goto(game, wait_until="domcontentloaded")
        page.locator("#frontStart:enabled").click()
        page.set_default_timeout(16000)
        page.locator("#frontChoices [data-route=multiplayer]").click()
        page.locator("#frontChoices [data-route=standard]").click()
        compact = page.locator("#frontOnlineCompact > summary")
        if compact.is_visible():
            compact.click()
        page.locator("#onlineCard .netadv summary").click()
        page.locator("#svcUrl").fill(directory)
        page.locator("#svcUrl").press("Tab")
        assert page.evaluate("SVC.url") == directory
        page.locator("#netFind").click()
        page.wait_for_function("NET.on && STATE==='play' && NET.snapsN>=10", polling=100, timeout=45000)
        assert page.evaluate("MATCH.simSha256") == SIM
        assert page.evaluate("NET.lastTick>0 && !NET.ranked && MAPID===0 && MATCH.mode===0")
        assert not problems, problems
        print("Classic joined a real guest match from the lobby and received live server snapshots.")
    except Exception:
        print("Browser errors", problems, page.evaluate("document.getElementById('netSt')?.innerText"))
        raise
    finally:
        page.close()


def main():
    if not SERVICE.is_file() or not HOST.is_file():
        raise FileNotFoundError("Run make online before the browser check")
    port, first = ports()
    env = dict(os.environ, SALVO_PORT=str(port), SALVO_PORTS=f"{first}-{first+1}",
               SALVO_CLASSIC_SERVER=str(HOST))
    with tempfile.TemporaryDirectory() as cwd, subprocess.Popen([SERVICE], cwd=cwd, env=env) as api:
        try:
            for _ in range(100):
                try:
                    assert request(port, "/v1/health")["simSha256"] == SIM
                    break
                except ConnectionRefusedError:
                    time.sleep(.05)
            else:
                raise TimeoutError("Directory offline")
            mesa = os.getenv("PIER_MESA") == "1"
            flags = ["--ignore-gpu-blocklist", "--disable-dev-shm-usage"]
            flags += ["--use-gl=angle", "--use-angle=gl"] if mesa else ["--enable-unsafe-swiftshader"]
            with sync_playwright() as playwright, serve((ROOT / "index.html").read_bytes()) as game:
                browser = playwright.chromium.launch(executable_path=os.getenv("CHROMIUM") or shutil.which("chromium"),
                                                      headless=not mesa, args=flags)
                try:
                    join(browser, game, f"http://127.0.0.1:{port}")
                finally:
                    browser.close()
        finally:
            api.terminate()
            api.wait(timeout=10)


if __name__ == "__main__":
    main()
