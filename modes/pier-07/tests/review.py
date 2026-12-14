"""Validate a packaged Pier 07 comparison with the network disabled."""
import argparse
import os
from pathlib import Path
import shutil

from playwright.sync_api import sync_playwright

URL = 'http://127.0.0.1/review'
CHECK = """async expectTurns=>{
  const menu=[...document.querySelectorAll('nav button')];
  const image=document.querySelector('#stopImage');
  const pins=[...document.querySelectorAll('#plan button')];
  const seen=new Set();
  const check=(ok,message)=>{if(!ok)throw Error(message)};
  async function checkStop(width,pin){
    await image.decode();
    check(image.naturalWidth===width && image.naturalHeight===width*9/16,pin.title+' size');
    check(pin.getAttribute('aria-pressed')==='true',pin.title+' marker');
    check(document.documentElement.scrollWidth<=innerWidth,'Overflow at '+pin.title);
    seen.add(image.src);
  }
  check(pins.length===10 && menu.length===10,'Review coverage changed');
  for(const button of menu.slice(0,-1)){
    button.click();
    await Promise.all([...document.querySelectorAll('figure img')].map(img=>img.decode()));
    check(document.querySelector('#walk').hidden,'Unexpected overlay');
  }
  menu.at(-1).click();
  check(!document.querySelector('#turns').hidden===expectTurns,'Missing turn controls');
  for(const pin of pins){
    pin.click();
    await checkStop(1920,pin);
    if(!expectTurns)continue;
    for(let i=0;i<5;i++){
      document.querySelector('#turnRight').click();
      await checkStop(1280,pin);
    }
    document.querySelector('#turnRight').click();
    await checkStop(1920,pin);
  }
  check(seen.size===(expectTurns?60:10),'Missing or repeated view');
  return seen.size;
}"""


def run(path, turns):
    failures = []
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=os.getenv('CHROMIUM') or shutil.which('chromium'),
                                     args=['--disable-gpu'])
        for width,height in ((1344,850),(390,844)):
            page = browser.new_page(viewport={'width':width,'height':height}, offline=True)
            page.on('pageerror',lambda error: failures.append(str(error)[:300]))
            page.on('request',lambda req: failures.append(req.url[:100]) if req.url!=URL else None)
            page.route(URL,lambda route:route.fulfill(path=path,content_type='text/html'))
            page.goto(URL,timeout=120000)
            count=page.evaluate(CHECK,turns)
            if turns:
                page.locator('#turnLeft').click()
                assert page.locator('#bearing').inner_text()=='300°'
            page.locator('#next').click()
            assert page.locator('#stopTitle').inner_text()=='Arrival'
            page.locator('#prev').click()
            assert page.locator('#stopTitle').inner_text()=='Open quay'
            page.locator('nav button').first.click()
            slider=page.locator('input[type=range]')
            slider.press('End')
            assert slider.input_value()=='100'
            assert not failures,failures[:5]
            print(f'{width} × {height} OK. Verified {count} walking views offline.',flush=True)
            page.close()
        browser.close()


if __name__=='__main__':
    cli=argparse.ArgumentParser(description=__doc__)
    cli.add_argument('file',type=Path)
    cli.add_argument('--turns',action='store_true',help='Expect the full 60-view review')
    args=cli.parse_args()
    run(args.file.resolve(),args.turns)
