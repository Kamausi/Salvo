#!/usr/bin/env python3
"""Check the Pier BVH adapter on small deterministic scenes."""
import json
import math
from pathlib import Path
import subprocess
import sys
import tempfile

POINT = (0, 0, 0, 0, 1, 0)
BLACK = (0, 0, 0)
COPPER = (.82, .31, .10)
WHITE = (255, 255, 255)


def plate(y, color):
    a, b, c, d = [(x, y, z) for x, z in [(-1, -1), (1, -1), (1, 1), (-1, 1)]]
    return [a+b+c+color, c+d+a+color]


def write_rows(path, rows):
    path.write_text(f"{len(rows)}\n" + "".join(" ".join(map(str, row))+"\n" for row in rows))


def check(exe, folder):
    p, t, out = [folder/f for f in ("points.txt", "triangles.txt", "out.rgb")]

    def run(triangles, points=(POINT,), options=(), bad=False):
        write_rows(p, points)
        write_rows(t, triangles)
        result = subprocess.run([exe, p, t, out, *map(str, options)], text=True, capture_output=True)
        if bad:
            assert result.returncode == 1 and "nearfield:" in result.stderr, result
            return
        assert result.returncode == 0, result.stderr
        stats = json.loads(result.stdout)
        assert stats["samples"] == (options[0] if options else 768)
        assert stats["bounces"] == 5 and stats["radius"] == .1
        data = out.read_bytes()
        assert stats["points"] == len(points) and len(data) == 3*len(points)
        return list(zip(data[0::3], data[1::3], data[2::3]))

    assert run([]) == run(plate(0, BLACK)) == run(plate(.101, BLACK)) == [WHITE]
    assert run([(0,)*12]) == [WHITE]
    # Exact cosine-weighted integral of smoothstep(q / cos(theta)) over a
    # hemisphere, saturated outside a radius. No subsequent hit is possible.
    for y, kd in [(.003, BLACK), (.025, BLACK), (.075, BLACK), (.025, COPPER)]:
        q = (y-.00025)/.100
        ambient = q*q*(-3-6*math.log(q)+4*q)
        exact = [round(255*(ambient+(1-ambient)*c)) for c in kd]
        rgb, = run(plate(y, kd))
        assert all(abs(x-y) <= 1 for x, y in zip(rgb, exact)), (rgb, exact)
        print(f"plate {y*1000:g} mm  RGB {rgb}  analytic {exact}")

    # A sub-mm gap distinguishes the 0.25 mm offset from Pier's room bias.
    # Negligible falloff in this gap makes a five-hit path approach kd ** 5.
    kd = (.84, .75, .61)
    rgb, = run(plate(0, kd)+plate(.0005, kd))
    limit = [round(255*c**5) for c in kd]
    assert all(abs(x-y) <= 1 for x, y in zip(rgb, limit)), (rgb, limit)
    print(f"0.5 mm cavity  RGB {rgb}  five-hit limit {limit}")

    # A partial blocker creates angular variation, exposing normal sign-bit
    # errors, index-dependent scrambling or thread-dependent accumulation.
    triangles = plate(.009, COPPER)[:1]+plate(-.002, BLACK)+plate(.067, BLACK)
    points = [POINT]+[(i*.002, 0, 0, 0, 1, 0) for i in range(-12, 12)]+[(-0., 0, 0, 0, 1, -0.)]
    one = run(triangles, points, (97, 1))
    two = run(triangles, points, (97, 2))
    rev = run(triangles, points[::-1], (97, 2))
    assert one == two == rev[::-1] and one[0] == one[-1] and len(set(one)) > 5
    run(plate(.01, (1.01, 0, 0)), bad=True)
    run([], [(0,)*6], bad=True)
    run([], [POINT + (2,)], bad=True)
    run([], options=(0,), bad=True)
    print("Empty, coplanar, far, seam, order, thread and malformed-input checks passed.")


if __name__ == "__main__":
    with tempfile.TemporaryDirectory() as tmp:
        if len(sys.argv) > 1:
            exe = Path(sys.argv[1]).resolve()
        else:
            root = Path(__file__).resolve().parents[2]
            exe = Path(tmp) / "nearfield"
            subprocess.run(["c++", "-std=c++17", "-O2", "-pthread", "-I.",
                            "tools/studio/nearfield.cpp", "-o", exe], cwd=root, check=True)
        check(exe, Path(tmp))
