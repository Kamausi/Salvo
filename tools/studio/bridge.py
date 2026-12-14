"""Drive the installed MCP server over stdio in a temporary local session."""
import asyncio
import importlib.util
import os
from pathlib import Path
import subprocess
import sys
import time

from mcp import ClientSession, StdioServerParameters
from mcp.client.stdio import stdio_client


async def request(port, recipe, work):
    env = {k: os.environ[k] for k in ('PATH','SystemRoot','LANG') if k in os.environ}
    env.update(BLENDER_HOST='127.0.0.1', BLENDER_PORT=str(port), DISABLE_TELEMETRY='true',
               BLENDER_MCP_SAFE_MODE='true', BLENDERMCP_NO_UPDATE_CHECK='1',
               HOME=str(work), USERPROFILE=str(work), NO_PROXY='*')
    server = StdioServerParameters(command=sys.executable, args=['-m','blender_mcp'],
                                   env=env, cwd=str(work))
    with (work/'mcp.log').open('w') as log:
        async with stdio_client(server, errlog=log) as (reader, writer):
            async with ClientSession(reader, writer) as session:
                await session.initialize()
                reply = await session.call_tool('execute_blender_code', {'code': recipe})
                summary = ' '.join(c.text for c in reply.content if c.type == 'text')
                if reply.isError or 'Vellara ewer ' not in summary:
                    raise ValueError('Blender rejected recipe. '+summary[:400])
                print(summary[:160].strip())


def run(cmd, work, env):
    spec = importlib.util.find_spec('blender_mcp')
    addon = Path(spec.origin).parent/'bundled'/'addon.py'
    # No persistent add-on install, auto-discovery of user profiles, or
    # listening socket after this process. Blender supplies its own Python.
    with (work/'blender.log').open('w') as out:
        process = subprocess.Popen([*cmd, str(addon)], env=env, stdout=out, stderr=out)
        try:
            deadline = time.monotonic()+60
            port_file = work/'port'
            while not port_file.exists() or not port_file.stat().st_size:
                if process.poll() is not None or time.monotonic()>deadline:
                    raise RuntimeError('Blender did not start. MCP requires a display or Xvfb.')
                time.sleep(.1)
            port = int(port_file.read_text())
            recipe = Path(__file__).with_name('ewer.py').read_text()
            asyncio.run(asyncio.wait_for(request(port, recipe, work), timeout=45))
            (work/'done').touch()
            if process.wait(timeout=30) or not (work/'mesh.json').exists():
                raise RuntimeError('Missing cooked mesh')
        except BaseException:
            for name in ('blender.log', 'mcp.log'):
                if (work/name).exists():
                    print((work/name).read_text()[-1100:], file=sys.stderr)
            raise
        finally:
            if process.poll() is None:
                process.terminate()
                try:
                    process.wait(timeout=6)
                except subprocess.TimeoutExpired:
                    process.kill()
                    process.wait()
