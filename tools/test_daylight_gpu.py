"""Run the shipped Old Town kernels headlessly. Requires Playwright and Chromium."""
import asyncio
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
import os
from pathlib import Path
import shutil
from threading import Thread

from playwright.async_api import async_playwright

SOURCE = Path(__file__).resolve().parents[1] / "src/environment/daylight"
CHECK = r"""async () => {
  const {instance} = await WebAssembly.instantiate(await (await fetch("reach.wasm")).arrayBuffer());
  const cpu = instance.exports;
  const code = await (await fetch("reach.wgsl")).text();
  const gpu = await vellaraLightGPU({async requestAdapter(opts) {
    const adapter = await navigator.gpu.requestAdapter(opts);
    if (adapter?.info.architecture !== "swiftshader") throw Error("SwiftShader WebGPU required");
    return adapter;
  }}, code);
  // Non-zero byte offsets, dirty padding and shared boundaries catch layout mistakes.
  function pack(rows) {
    const data = new Uint32Array(3 + 8*rows.length).fill(0xdeadbeef).subarray(3);
    rows.forEach((row,i) => data.set(row,8*i));
    return data;
  }
  const roof = [-8000,-8000,8000,8000,256,1,0];
  const plates = pack([roof,[-8000,-8000,8000,8000,120,0,1],roof,
    [-8000,-8000,8000,8000,120,1,1],[31,-1,32,1,255,1,0],
    [-32,-1,-31,1,255,1,0],[-350,-430,0,320,341,1,0],[0,-430,340,320,341,0,0],
    [-115,-57,84,64,132,0,1]]);
  const probes = [[0,0,0,0,1],[0,0,0,0,2],[0,0,0,2,2],[0,0,0,3,1],
    [0,0,0,4,1],[-63,0,0,5,1],[0,256,0,0,1],[0,0,0,-1,2]];
  for (let i=0;i<122;i++) probes.push([i*71%510-255,i*13%310-70,i*43%387-198,6,2+i%2]);
  probes.push(probes[0]); // The last, partial workgroup must still write 32.
  const points = pack(probes);
  async function compare(p,r) {
    const n = p.length/8;
    new Uint32Array(cpu.memory.buffer,cpu.points(),p.length).set(p);
    new Uint32Array(cpu.memory.buffer,cpu.rects(),r.length).set(r);
    if (cpu.run(n,r.length/8)!==1) throw Error("WASM refused valid input");
    const expected = new Uint32Array(cpu.memory.buffer,cpu.output(),n).slice();
    const actual = await gpu.run(p,r);
    if (!(actual instanceof Uint32Array) || actual.length!==n) throw Error("GPU length/type mismatch");
    for (let i=0;i<n;i++) if (actual[i]!==expected[i])
      throw Error(`batch ${n}, probe ${i}: GPU ${actual[i]} vs WASM ${expected[i]}`);
    return actual;
  }
  try {
    const [full] = await Promise.all([131,65,64,63,1,0].map(n=>compare(points.subarray(0,8*n),plates)));
    const levels = new Set(full).size;
    if (full.slice(0,8).join()!=="32,0,32,0,1,1,0,0" || full[130]!==32 || levels<8)
      throw Error("Missing occlusion or fractional-edge coverage");
    // One sparse dispatch at both allocation limits, with the last receiver
    // referencing the last plate. A stale or rounded-down binding returns zero.
    const large = new Uint32Array(22000*8), roofs = new Uint32Array(1024*8);
    large.set([0,0,0,1023,1],large.length-8);
    roofs.set(roof,roofs.length-8);
    if ((await compare(large,roofs)).at(-1)!==32) throw Error("Incomplete full-size dispatch");
    for (let i=5;i<plates.length;i+=8) plates[i]=0;
    if ((await compare(points,plates)).some(Boolean)) throw Error("Stale light after repair");
    return "SwiftShader WebGPU = Rust WASM, 131 signed receivers, 9 plates, "+levels+" exposure levels, 22000/1024 limits and reset OK";
  } finally { gpu.dispose(); }
}"""


class Server(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


async def check(origin):
    async with async_playwright() as pw:
        browser = await pw.chromium.launch(executable_path=os.getenv("CHROMIUM") or shutil.which("chromium"), args=[
            "--enable-unsafe-webgpu", "--enable-unsafe-swiftshader", "--use-angle=swiftshader",
            "--use-vulkan=swiftshader", "--enable-features=Vulkan", "--disable-vulkan-surface"])
        try:
            page = await browser.new_page()
            errors = []
            page.on("pageerror", lambda e: errors.append(str(e)))
            await page.goto(origin, timeout=10000)
            await page.add_script_tag(url=origin+"compute.js")
            result = await asyncio.wait_for(page.evaluate(CHECK), timeout=20)
            if errors:
                raise RuntimeError(errors)
            print(result)
        finally:
            await browser.close()


if __name__ == "__main__":
    with ThreadingHTTPServer(("127.0.0.1", 0), partial(Server, directory=str(SOURCE))) as server:
        Thread(target=server.serve_forever, daemon=True).start()
        try:
            asyncio.run(check(f"http://127.0.0.1:{server.server_port}/"))
        finally:
            server.shutdown()
