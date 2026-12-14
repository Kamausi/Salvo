# Procedural gun models for the three phase-3 weapons (original geometry, no third-party meshes).
# Output: appended to guns.b64.json in the same format as the Fab-derived guns:
#   gun -> role (body / stock / mag / act) -> material class -> {p: int16 xyz * 16000, n: int8 normals * 127}
# Units: metres, muzzle along -Z, +Y up, origin at the receiver centre (same frame the viewmodel code expects).
import base64, json, math, struct, sys

def rot_y(p, a):
    c, s = math.cos(a), math.sin(a)
    return (p[0] * c + p[2] * s, p[1], -p[0] * s + p[2] * c)

def add(v, p): return (v[0] + p[0], v[1] + p[1], v[2] + p[2])

def box(cx, cy, cz, sx, sy, sz, yaw=0.0):
    """Axis box (optionally yawed about its centre) -> 12 triangles as (tri list, flat normal per tri)."""
    hx, hy, hz = sx / 2, sy / 2, sz / 2
    corners = [(-hx, -hy, -hz), (hx, -hy, -hz), (hx, hy, -hz), (-hx, hy, -hz), (-hx, -hy, hz), (hx, -hy, hz), (hx, hy, hz), (-hx, hy, hz)]
    pts = [add(rot_y(c, yaw), (cx, cy, cz)) for c in corners]
    faces = [(0, 2, 1), (0, 3, 2), (4, 5, 6), (4, 6, 7), (0, 1, 5), (0, 5, 4), (2, 3, 7), (2, 7, 6), (1, 2, 6), (1, 6, 5), (0, 4, 7), (0, 7, 3)]
    out = []
    for f in faces:
        a, b, c = pts[f[0]], pts[f[1]], pts[f[2]]
        out.append((a, b, c))
    return out

def cyl(cx, cy, cz, r, length, axis='z', seg=10):
    """Cylinder along an axis, flat-shaded quads split into triangles."""
    tris = []
    for i in range(seg):
        a0, a1 = 2 * math.pi * i / seg, 2 * math.pi * (i + 1) / seg
        def ring(a, t):
            u, v = math.cos(a) * r, math.sin(a) * r
            if axis == 'z': return (cx + u, cy + v, cz + t)
            if axis == 'y': return (cx + u, cy + t, cz + v)
            return (cx + t, cy + u, cz + v)
        p0, p1, p2, p3 = ring(a0, -length / 2), ring(a1, -length / 2), ring(a1, length / 2), ring(a0, length / 2)
        tris += [(p0, p1, p2), (p0, p2, p3)]
    # end caps
    c0 = (cx, cy, cz - length / 2) if axis == 'z' else (cx, cy - length / 2, cz) if axis == 'y' else (cx - length / 2, cy, cz)
    c1 = (cx, cy, cz + length / 2) if axis == 'z' else (cx, cy + length / 2, cz) if axis == 'y' else (cx + length / 2, cy, cz)
    for i in range(seg):
        a0, a1 = 2 * math.pi * i / seg, 2 * math.pi * (i + 1) / seg
        def ring(a, c):
            u, v = math.cos(a) * r, math.sin(a) * r
            if axis == 'z': return (c[0] + u, c[1] + v, c[2])
            if axis == 'y': return (c[0] + u, c[1], c[2] + v)
            return (c[0], c[1] + u, c[2] + v)
        tris += [(c0, ring(a1, c0), ring(a0, c0)), (c1, ring(a0, c1), ring(a1, c1))]
    return tris

def limb(p0, p1, t, h):
    """A flat bar from p0 to p1 (for the crossbow prod): a box aligned to the segment."""
    dx, dz = p1[0] - p0[0], p1[2] - p0[2]
    L = math.hypot(dx, dz)
    yaw = math.atan2(-dz, dx)  # rotates the box's x axis onto the segment
    mid = ((p0[0] + p1[0]) / 2, (p0[1] + p1[1]) / 2, (p0[2] + p1[2]) / 2)
    return box(mid[0], mid[1], mid[2], L, h, t, yaw)

def encode(tris):
    P, N = [], []
    for a, b, c in tris:
        ux, uy, uz = b[0] - a[0], b[1] - a[1], b[2] - a[2]
        vx, vy, vz = c[0] - a[0], c[1] - a[1], c[2] - a[2]
        nx, ny, nz = uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx
        m = math.sqrt(nx * nx + ny * ny + nz * nz) or 1.0
        n = (max(-127, min(127, round(nx / m * 127))), max(-127, min(127, round(ny / m * 127))), max(-127, min(127, round(nz / m * 127))))
        for q in (a, b, c):
            P += [max(-32767, min(32767, round(q[0] * 16000))), max(-32767, min(32767, round(q[1] * 16000))), max(-32767, min(32767, round(q[2] * 16000)))]
            N += list(n)
    return {'p': base64.b64encode(struct.pack('<%dh' % len(P), *P)).decode(), 'n': base64.b64encode(struct.pack('<%db' % len(N), *N)).decode()}

# ---- K-9 burst rifle: compact receiver, short barrel with a flash hider, handguard, box magazine, folding-look stock
def k9():
    dark = box(0, 0.02, -0.10, 0.058, 0.085, 0.34) + box(0, 0.075, -0.10, 0.02, 0.016, 0.20)   # receiver and sight rail
    poly = box(0, 0.024, -0.37, 0.05, 0.05, 0.20) + box(0, -0.035, 0.02, 0.034, 0.10, 0.045) + box(0, -0.012, 0.13, 0.024, 0.02, 0.04)  # handguard, grip, guard
    metal = cyl(0, 0.024, -0.52, 0.011, 0.26, 'z', 10) + cyl(0, 0.024, -0.66, 0.016, 0.04, 'z', 10)  # barrel and flash hider
    act = box(0, 0.02, -0.02, 0.062, 0.06, 0.24)              # moving carrier on the receiver
    stock = box(0, 0.0, 0.25, 0.04, 0.07, 0.24) + box(0, 0.0, 0.14, 0.05, 0.09, 0.08)
    mag = box(0, -0.085, -0.13, 0.04, 0.12, 0.06)              # box magazine (origin = magazine well)
    return {'body': {'dark': encode(dark), 'poly': encode(poly), 'metal': encode(metal)},
            'act': {'poly': encode(act)},
            'stock': {'poly': encode(stock)},
            'mag': {'poly': encode(mag)}}

# ---- R-4 revolver: frame, cylinder with a cylinder band, short barrel, round butt
def r4():
    frame = box(0, 0.012, -0.10, 0.034, 0.05, 0.20) + box(0, -0.008, -0.26, 0.03, 0.035, 0.05)
    metal = cyl(0, 0.024, -0.10, 0.026, 0.08, 'z', 12) + cyl(0, 0.022, -0.30, 0.0095, 0.16, 'z', 8) + box(0, 0.042, -0.31, 0.006, 0.012, 0.01)
    grip = box(0, -0.075, 0.0, 0.036, 0.13, 0.05, 0.0) + box(0, -0.02, 0.0, 0.034, 0.06, 0.05)
    hammer = box(0, 0.046, 0.0, 0.012, 0.024, 0.02)
    guard = box(0, -0.03, -0.03, 0.01, 0.02, 0.07)
    return {'body': {'dark': encode(frame + hammer + guard), 'metal': encode(metal), 'poly': encode(grip)}}

# ---- X-1 crossbow: stock and tiller, prod (two limbs), string, scope, trigger grip, bolt groove
def x1():
    tiller = box(0, 0.0, -0.18, 0.05, 0.06, 0.66) + box(0, 0.0, 0.12, 0.05, 0.11, 0.26)
    stock_p = box(0, -0.005, 0.14, 0.05, 0.10, 0.32)
    prod = []
    for sg in (-1, 1):
        pts = [(0, 0.0, -0.50), (sg * 0.10, 0.004, -0.53), (sg * 0.26, 0.012, -0.55), (sg * 0.36, 0.02, -0.56)]
        for i in range(len(pts) - 1):
            prod += limb(pts[i], pts[i + 1], 0.024, 0.03)
    string = box(0, 0.035, -0.56, 0.72, 0.004, 0.006)
    scope = cyl(0, 0.078, -0.26, 0.016, 0.16, 'z', 10) + box(0, 0.06, -0.26, 0.03, 0.03, 0.12)
    grip = box(0, -0.085, 0.06, 0.036, 0.13, 0.05)
    groove = box(0, 0.035, -0.22, 0.012, 0.012, 0.44)
    return {'body': {'dark': encode(tiller + scope), 'metal': encode(prod + groove), 'poly': encode(grip)},
            'stock': {'poly': encode(stock_p), 'tan': encode(string)}}

if __name__ == '__main__':
    path = sys.argv[1]
    guns = json.load(open(path))
    base = len(guns)
    guns = guns[:8]
    # K-9 reuses the carbine's place in the list, but has its own geometry (above)
    guns += [k9(), r4(), x1()]
    json.dump(guns, open(path, 'w'))
    print('guns:', len(guns), 'appended from', base)
