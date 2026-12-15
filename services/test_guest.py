"""Exercise the guest API, v52 launcher and active Classic host on Linux."""
from concurrent.futures import ThreadPoolExecutor
from hashlib import sha256
from http.client import HTTPConnection
import json
import os
from pathlib import Path
import re
import socket
import subprocess
import sys
import tempfile
from time import sleep

ROOT = Path(__file__).resolve().parents[1]
SERVICE = Path(os.environ.get("SALVO_GUEST_SERVICE", ROOT / "services/target/debug/salvo-services")).resolve()
HOST = Path(os.environ.get("SALVO_CLASSIC_SERVER", ROOT / "server/build/match_server")).resolve()
SIM = sha256((ROOT / "src/assets/sim.wasm").read_bytes()).hexdigest()
LOCAL = "127.0.0.1"
ORIGIN = f"http://{LOCAL}:8931"


def ports():
    for _ in range(20):
        with socket.socket() as api, socket.socket() as a, socket.socket() as b:
            api.bind((LOCAL, 0))
            a.bind((LOCAL, 0))
            first = a.getsockname()[1]
            try:
                b.bind((LOCAL, first + 1))
            except OSError:
                continue
            return api.getsockname()[1], first
    raise RuntimeError("No adjacent test ports available")


def request(port, route, data=None, expected=200, origin=ORIGIN, method=None):
    connection = HTTPConnection(LOCAL, port, timeout=6)
    try:
        headers = {"Content-Type": "application/json", "Origin": origin, "Connection": "close"}
        connection.request(method or ("GET" if data is None else "POST"), route,
                           None if data is None else json.dumps(data), headers)
        response = connection.getresponse()
        body = response.read()
        assert response.status == expected, (route, response.status, body)
        if route != "/status":
            allowed = response.getheader("Access-Control-Allow-Origin")
            assert allowed == (None if expected == 403 else origin), allowed
        return json.loads(body) if body else {}
    finally:
        connection.close()


def startup(port):
    for _ in range(100):
        try:
            health = request(port, "/v1/health")
            break
        except ConnectionRefusedError:
            sleep(.05)
    else:
        raise TimeoutError("Guest service did not start")
    assert health == dict(v=1, proto=2, simSha256=SIM, guest=True, ranked=False)


def exercise(port, first):
    def call(path, *args, **kwargs):
        return request(port, "/v1/" + path, *args, **kwargs)

    startup(port)
    call("matchmake", method="OPTIONS", expected=204)
    for origin in ("null", "http://example.invalid", "http://localhost.example.invalid"):
        call("matchmake", dict(v=1, mode=0), 403, origin)
    call("matchmake", dict(v=2, mode=0), 426)
    call("matchmake", dict(v=1, ranked=True), 501)
    call("matchmake", dict(v=1, mode=26), 400)
    call("private", dict(v=1, mode=0, map=7), 400)
    assert call("servers") == dict(v=1, servers=[])

    # Two requests must discover one server, even with no heartbeat.
    with ThreadPoolExecutor(max_workers=2) as pool:
        replies = list(pool.map(lambda _: call("matchmake", dict(v=1, mode=0)), range(2)))
    assert sorted(r["started"] for r in replies) == [False, True]
    assert all(r["url"] == f"ws://{LOCAL}:{first}" for r in replies)
    public, = call("servers")["servers"]
    assert public["url"] == replies[0]["url"] and public["players"] == 0
    assert "code" not in public and public["max"] > 0 and public["map"] == public["mode"] == 0
    assert request(first, "/status")["simSha256"] == SIM

    room = call("private", dict(v=1, mode=15, map=0, modifier=""))
    assert room["url"] == f"ws://{LOCAL}:{first+1}" and re.fullmatch("[A-Z2-9]{6}", room["code"])
    status = request(first + 1, "/status")
    assert status["private"] and status["mode"] == 15 and status["max"] == 4
    call("private/join", dict(v=1, code=""), 404)
    joined = call("private/join", dict(v=1, code=room["code"].lower()))
    assert joined == dict(v=1, code=room["code"], url=room["url"])
    assert call("servers") == dict(v=1, servers=[public])
    call("private", dict(v=1, mode=0, map=0), 503)
    subprocess.run(["node", ROOT / "services/test_capacity.mjs", f"http://{LOCAL}:{port}"],
                   env=dict(os.environ, SALVO_TEST_ROOM=json.dumps(dict(room, simSha256=SIM))),
                   check=True, timeout=15)


def test_capacity():
    port, first = ports()
    env = dict(os.environ, SALVO_PORT=str(port), SALVO_PORTS=f"{first}-{first+1}",
               SALVO_CLASSIC_SERVER=str(HOST))
    with tempfile.TemporaryDirectory() as cwd, subprocess.Popen([SERVICE], cwd=cwd, env=env) as api:
        try:
            exercise(port, first)
            pids = subprocess.check_output(["ps", "-o", "pid=", "--ppid", str(api.pid)], text=True).split()
            assert len(pids) == 2, pids
        finally:
            api.terminate()
            try:
                api.wait(timeout=5)
            except subprocess.TimeoutExpired:
                api.kill()
                raise
        assert api.returncode == 0, api.returncode
        assert all(not Path("/proc", pid).exists() for pid in pids), pids
    for p in (first, first + 1):
        for _ in range(40):
            with socket.socket() as s:
                if s.connect_ex((LOCAL, p)):
                    break
            sleep(.05)
        else:
            raise AssertionError(f"Match child still bound on {p}")
    print("Classic guest directory passed. Public reuse, private Holdout, five guest seats, local origins, host fingerprint and cleanup.")


def test_presets():
    # Check the menu against the archive. A new preset needs an explicit review.
    text = (ROOT / "src/game.js").read_text()
    menu, _ = json.JSONDecoder().raw_decode(text.split("const MODIFIERS =", 1)[1].lstrip())
    ids = [entry["id"] for entry in menu]
    scripts = ROOT / "versions/salvo-v52/server/scripts"
    assert len(ids) == 10 and set(ids) == {p.stem for p in scripts.glob("*.svs")}

    # Even a file with a valid name and working program must match a pinned source.
    with tempfile.TemporaryDirectory() as directory:
        edited = Path(directory) / "salvo-script-edited.svs"
        edited.write_bytes((scripts / "hill.svs").read_bytes() + b"\n")
        result = subprocess.run([SERVICE, "--check-script", edited], timeout=5, capture_output=True,
                                env=dict(os.environ, TMPDIR=directory, SALVO_CLASSIC_SERVER=str(HOST)))
        assert result.returncode and b"unrecognized Classic preset" in result.stderr

    # Run a plain public room and each private preset on a single match port,
    # with a fresh guest process per case. No account or saved profile needed.
    for preset in [None, *ids]:
        port, first = ports()
        with tempfile.TemporaryDirectory() as cwd:
            env = dict(os.environ, TMPDIR=cwd, SALVO_PORT=str(port), SALVO_PORTS=f"{first}-{first}",
                       SALVO_CLASSIC_SERVER=str(HOST))
            log = Path(cwd) / "host.log"
            with log.open("wb") as output, subprocess.Popen([SERVICE], cwd=cwd, env=env, stderr=output) as api:
                try:
                    startup(port)
                    payload = dict(v=1, mode=0, map=0)
                    if preset is None:
                        for invalid in ("custom", "Vampire", "../hill", "hill.svs", " ", None, 0, {}, []):
                            request(port, "/v1/private", dict(payload, modifier=invalid), 400)
                        for key in ("path", "script", "params", "source"):
                            request(port, "/v1/private", dict(payload, modifier="hill", **{key: "x"}), 400)
                        request(port, "/v1/matchmake", dict(payload, modifier="hill"), 400)
                        assert not request(port, "/v1/servers")["servers"]
                        room = request(port, "/v1/matchmake", payload)
                        assert not request(port, "/v1/matchmake", payload)["started"]
                        assert len(request(port, "/v1/servers")["servers"]) == 1
                    else:
                        room = request(port, "/v1/private", dict(payload, modifier=preset))
                        assert re.fullmatch("[A-Z2-9]{6}", room["code"])
                        request(port, "/v1/private/join", dict(v=1, code=room["code"], modifier=preset), 400)
                        joined = request(port, "/v1/private/join", dict(v=1, code=room["code"]))
                        assert joined == dict(v=1, code=room["code"], url=room["url"])
                        assert not request(port, "/v1/servers")["servers"]
                    assert set(room) == {"v", "url", "started", "code"}
                    assert room["url"] == f"ws://{LOCAL}:{first}" and room["started"]
                    status = request(first, "/status")
                    assert status["private"] == bool(preset) and "script" not in status
                    assert "OnBegin" not in json.dumps(status)
                    staged, = Path(cwd).glob("salvo-presets-*")
                    assert not staged.stat().st_mode & 0o077 and not list(staged.iterdir())
                    case = dict(room, simSha256=SIM, scripted=bool(preset))
                    subprocess.run(["node", ROOT / "services/test_capacity.mjs", f"http://{LOCAL}:{port}"],
                                   env=dict(os.environ, SALVO_TEST_ROOM=json.dumps(case)),
                                   check=True, timeout=10)
                except Exception as exc:
                    raise AssertionError(f"Guest test for {preset or 'public'} failed\n{log.read_text()}") from exc
                finally:
                    api.terminate()
                    api.wait(timeout=5)
                assert api.returncode == 0
            assert not list(Path(cwd).glob("salvo-presets-*"))
            errors = ("script not run", "script engine stopped", "script err", "script engine failed")
            assert not any(e in log.read_text() for e in errors), (preset, log.read_text())
    print("Public rules and ten private modifiers passed. Checked guest joins, privacy and file cleanup.")


if __name__ == "__main__":
    if not SERVICE.is_file() or not HOST.is_file():
        raise FileNotFoundError("Build both services/ and server/ before running this test")
    if sys.argv[1:] != ["--presets-only"]:
        test_capacity()
    test_presets()
