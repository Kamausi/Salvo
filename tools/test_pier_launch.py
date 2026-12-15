"""Exercise Classic's actual map picker, match, gameplay camera and Theater offline."""
import argparse
import os
from pathlib import Path
import shutil
from playwright.sync_api import sync_playwright
from test_environments import SETUP, serve

ROOT = Path(__file__).resolve().parents[1]


def test(browser, url, out):
    page = browser.new_page(viewport={"width": 960, "height": 540}, service_workers="block")
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)[:550]))
    page.on("console", lambda msg: errors.append(msg.text[:700]) if msg.type == "error" else None)
    page.set_default_timeout(120000)

    def isolated(route):
        if route.request.url == url:
            return route.continue_()
        if route.request.url == "http://localhost:8080/v1/leaderboard":
            return route.fulfill(json={"players": []}, headers={"Access-Control-Allow-Origin": "*"})
        if route.request.url.endswith("/favicon.ico"):
            return route.fulfill(status=204)
        errors.append("Unexpected request " + route.request.url[:100])
        route.abort()

    def snapshot(name):
        print(name, flush=True)
        if out:
            page.screenshot(path=str(out / (name + ".png")), timeout=30000)
        assert not errors, errors

    # The test advances fixed ticks manually. UI handlers, game state and
    # the unmodified drawing code still belong to the actual packed page.
    page.add_init_script("(" + SETUP + ")(3)")
    page.route("**/*", isolated)
    try:
        page.goto(url, wait_until="domcontentloaded")
        page.locator("#frontStart:enabled").click()
        page.locator("#frontChoices [data-route=multiplayer]").click()
        page.locator("#frontChoices [data-route=standard]").click()
        if not page.locator("#customBox").evaluate("d=>d.open"):
            page.locator("#customBox summary").click()
        assert page.locator("#optMap .map").count() == 8
        page.locator("#optMap .m7").click()
        page.wait_for_function("builtMap===7 && environmentTexturesReady()", polling=100)
        assert page.evaluate("""() => {
          const keys=[...document.querySelectorAll('#optMode .mode:not([hidden])')].map(b=>+b.dataset.v);
          return keys.length===SalvoPierLayout.modes.length && keys.every(SalvoPierLayout.supports) &&
            !document.getElementById('pierScope').hidden && CFG.team===4 && CFG.weather===0;
        }""")
        snapshot("selection")
        page.locator("#deploy").click()
        page.wait_for_function("STATE==='play' && MAPID===7 && REC.on", polling=100)
        assert page.evaluate("""THREE.REVISION==='187' && MATCH.pier===SalvoPierLayout.revision &&
          MATCH.team===4 && X.sim_ent_count()===8 && floorplan.solids===92 &&
          pierView.stats.triangles===307610 && zoneName(-6.5,3.5)==='Boat Workshop'""")
        assert page.url == url
        for step in range(2):
            assert page.evaluate("""() => {
              const commands=new Int16Array(RECW);
              commands[2]=32767;
              for(let i=0;i<60;i++){
                X.sim_clear_events();
                simTick(commands);
                recPush(commands);
              }
              writeInterp(1); frameRest(1/60,performance.now());
              return renderer.getContext().getError()===0;
            }""")
        snapshot("deployed")
        assert page.evaluate("""() => {
          recStop();
          const data=packReplay(LAST_REPLAY), replay=unpackReplay(data);
          if(replay.hdr.map!==7 || replay.n!==120)return false;
          openTheater(replay);
          for(let i=0;i<replay.n;i++){X.sim_clear_events();theaterTick();}
          return !TH.bad && TH.i===120 && X.sim_checksum()>>>0===replay.end;
        }""")
        assert page.evaluate("""() => {
          const old=pierView;
          Object.assign(CFG,{map:0,mode:0});
          startSim(true);
          return !old.ready() && !pierView && skyGroup.visible && builtMap===0 && floorplan.rooms.size===22;
        }""")
        assert not errors, errors
        print("Pier 07, 4v4, 120 ticks, replay and 22-building return passed", flush=True)
    except Exception:
        print(errors, flush=True)
        if out and not page.is_closed():
            page.screenshot(path=str(out / "failed.png"), timeout=10000)
        raise
    finally:
        page.close()


def main():
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument("--file", action="store_true", help="open a local file URL")
    cli.add_argument("--entry", type=Path, default=ROOT / "index.html")
    cli.add_argument("--out", type=Path)
    args = cli.parse_args()
    if args.out:
        args.out.mkdir(parents=True, exist_ok=True)
    mesa = os.getenv("PIER_MESA") == "1"
    flags = ["--ignore-gpu-blocklist", "--disable-dev-shm-usage"]
    flags += ["--use-gl=angle", "--use-angle=gl", "--disable-software-rasterizer"] if mesa else ["--enable-unsafe-swiftshader"]
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch(executable_path=os.getenv("CHROMIUM") or shutil.which("chromium"),
                                             headless=not mesa, args=flags)
        try:
            if args.file:
                test(browser, args.entry.resolve().as_uri(), args.out)
            else:
                with serve(args.entry.read_bytes()) as url:
                    test(browser, url, args.out)
        finally:
            browser.close()


if __name__ == "__main__":
    main()
