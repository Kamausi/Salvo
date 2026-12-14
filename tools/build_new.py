# New weapon classes from the low-poly pack (untextured): LMG (fusil_3, big box magazine) and marksman rifle (fusil_6, scope).
# Converts to Salvo's frame (metres, muzzle -z, up +y), gives triangles gun materials by region, finds the pistol grip,
# magazine well, muzzle and sight line automatically, and appends both guns to guns.b64.json (indices 5 and 6).
import sys, json, base64, numpy as np
sys.path.insert(0, "/home/claude/wpn/tool"); from glb import GLB
g = GLB("/home/claude/wpn/lowpoly.glb")
NEW = {
  "lmg": dict(body="^fusil_3_", mag="^fusil_charguer_3", scope=None, length=1.08),
  "dmr": dict(body="^fusil_6_", mag="^fusil_charguer_6", scope="^fusil_scope_6", length=1.10),
}
SCALE, GT = 0.7, np.array([0, -0.085, 0.085])  # viewmodel weapon scale, grip point in g-units
def tris(pat):
    out = []
    for m in g.meshes(pat):
        T = m["P"][m["I"].reshape(-1, 3)]; N = m["N"][m["I"].reshape(-1, 3)] if m["N"] is not None else np.tile([0, 1, 0], (len(T), 3, 1)).astype(float)
        out.append((T, N))
    return np.vstack([t for t, _ in out]), np.vstack([n for _, n in out])
params = {}; guns = json.load(open("/home/claude/salvo/guns.b64.json"))[:5]
for name, cfg in NEW.items():
    TB, NB = tris(cfg["body"]); TM, NM = tris(cfg["mag"])
    TS, NS = tris(cfg["scope"]) if cfg["scope"] else (np.zeros((0, 3, 3)), np.zeros((0, 3, 3)))
    allP = np.vstack([TB.reshape(-1, 3), TM.reshape(-1, 3)]); S = cfg["length"] / np.ptp(TB[:, :, 2])
    o = np.array([np.median(TB[:, :, 0]), allP[:, 1].min(), allP[:, 2].min()])
    f = lambda T: (T - o) * S
    TB, TM, TS = f(TB), f(TM), f(TS)
    cB = TB.mean(1); zmin, zmax = TB[:, :, 2].min(), TB[:, :, 2].max(); L = zmax - zmin
    magTop, magZ0, magZ1 = TM[:, :, 1].max(), TM[:, :, 2].min(), TM[:, :, 2].max()
    # pistol grip: hangs below the receiver, a little behind the magazine
    cand = (cB[:, 1] < magTop - 0.01) & (cB[:, 2] > magZ1 + 0.02) & (cB[:, 2] < magZ1 + 0.3)
    V = TB[cand].reshape(-1, 3); gy = V[:, 1].max() - 0.025
    band = V[(V[:, 1] > gy - 0.06) & (V[:, 1] <= gy + 0.03)]
    A = np.array([0.0, gy, band[:, 2].mean()])
    G = lambda P: (P - A) / SCALE + GT
    # materials by region: barrel and muzzle steel, receiver dark, furniture (grip, stock, forend underside) polymer
    def mat(c, n):
        zr = (c[2] - zmin) / L
        if zr < 0.18: return "metal"
        if zr > 0.72 or (c[1] < magTop - 0.01 and c[2] > magZ1): return "poly"
        return "dark"
    gun = {}
    def put(role, T, N, k):
        d = gun.setdefault(role, {}).setdefault(k, {"P": [], "N": []}); d["P"].append(G(T).reshape(-1, 3)); d["N"].append(N.reshape(-1, 3))
    stockZ = 0.13
    for T, N in zip(TB, NB):
        c = T.mean(0); role = "stock" if (c[2] - A[2]) / SCALE + GT[2] > stockZ else "body"; put(role, T, N, mat(c, N))
    for T, N in zip(TS, NS): put("body", T, N, "dark" if T.mean(0)[2] > TS[:, :, 2].mean() - 0.02 or True else "optic")
    # scope lens: the two end caps read as glass
    if len(TS):
        sz0, sz1 = TS[:, :, 2].min(), TS[:, :, 2].max()
        for role in ("body",):
            for T, N in zip(TS, NS):
                if abs(N[:, 2].mean()) > 0.9 and (abs(T[:, 2].mean() - sz0) < 0.01 or abs(T[:, 2].mean() - sz1) < 0.01): put(role, T, N, "optic")
    for T, N in zip(TM, NM): put("mag", T, N, "poly" if name == "lmg" else "dark")
    out = {}
    for role, cl in gun.items():
        for k, v in cl.items():
            P = np.vstack(v["P"]); Nn = np.vstack(v["N"])
            out.setdefault(role, {})[k] = {"p": base64.b64encode(np.round(P * 16000).astype(np.int16).tobytes()).decode(), "n": base64.b64encode(np.round(np.clip(Nn, -1, 1) * 127).astype(np.int8).tobytes()).decode()}
    guns.append(out)
    # numbers the page needs (g-units)
    m0 = TB[:, :, 2].reshape(-1); P0 = TB.reshape(-1, 3); front = P0[m0 < zmin + 0.015]
    flash = G(np.array([0, front[:, 1].mean(), zmin - 0.01]))
    if len(TS): sight = G(np.array([0, (TS[:, :, 1].min() + TS[:, :, 1].max()) / 2 + 0.006, 0]))[1]
    else:
        top = P0[(P0[:, 2] > magZ0) & (P0[:, 2] < A[2] + 0.05)]; sight = G(np.array([0, top[:, 1].max() + 0.004, 0]))[1]
    magwell = G(np.array([np.median(TM[:, :, 0]), magTop, (magZ0 + magZ1) / 2]))
    fz = magZ0 - 0.13; fore = P0[np.abs(P0[:, 2] - fz) < 0.03]; foreGrip = G(np.array([0, fore[:, 1].min() + 0.012, fz]))
    params[name] = dict(scale_m=round(S, 4), flashAt=flash.round(3).tolist(), sightY=round(float(sight), 3), magwell=magwell.round(3).tolist(), leftHand=foreGrip.round(3).tolist(),
                        bbox_g=[G(np.array([0, allP[:, 1].min() * 0 + TB[:, :, 1].min(), zmin])).round(3).tolist(), G(np.array([0, TB[:, :, 1].max(), zmax])).round(3).tolist()],
                        tris={r: {k: sum(len(x) for x in v["P"]) for k, v in cl.items()} for r, cl in gun.items()})
json.dump(guns, open("/home/claude/salvo/guns.b64.json", "w"))
print(json.dumps(params, indent=1))

# ---------- T-3 launcher: built from primitives (no model in the packs), directly in g-units ----------
def cyl(r0, r1, z0, z1, y=0.0, x=0.0, seg=16, cap=True):
    T, N = [], []
    for i in range(seg):
        a0, a1 = 2 * np.pi * i / seg, 2 * np.pi * (i + 1) / seg
        p = lambda a, r, z: np.array([x + np.cos(a) * r, y + np.sin(a) * r, z])
        n = lambda a: np.array([np.cos(a), np.sin(a), (r1 - r0) / max(1e-6, abs(z1 - z0)) * np.sign(z1 - z0) * -1 * 0])
        q = [p(a0, r0, z0), p(a1, r0, z0), p(a1, r1, z1), p(a0, r1, z1)]
        for tri in ((0, 1, 2), (0, 2, 3)):
            T.append([q[k] for k in tri]); N.append([n(a0 if k in (0, 3) else a1) for k in tri])
        if cap:
            for (r, z, s) in ((r0, z0, 1), (r1, z1, -1)):
                c = np.array([x, y, z]); T.append([c, p(a1, r, z), p(a0, r, z)] if s > 0 else [c, p(a0, r, z), p(a1, r, z)]); N.append([[0, 0, s]] * 3)
    return np.array(T), np.array(N, float)
def box(cx, cy, cz, sx, sy, sz, rx=0.0):
    hx, hy, hz = sx / 2, sy / 2, sz / 2; V = np.array([[x, y, z] for x in (-hx, hx) for y in (-hy, hy) for z in (-hz, hz)])
    F = [((0, 1, 3, 2), (-1, 0, 0)), ((4, 6, 7, 5), (1, 0, 0)), ((0, 4, 5, 1), (0, -1, 0)), ((2, 3, 7, 6), (0, 1, 0)), ((0, 2, 6, 4), (0, 0, -1)), ((1, 5, 7, 3), (0, 0, 1))]
    c, s = np.cos(rx), np.sin(rx); R = np.array([[1, 0, 0], [0, c, -s], [0, s, c]])
    T, N = [], []
    for (a, b, cc, d), n in F:
        for tri in ((a, b, cc), (a, cc, d)):
            T.append([R @ V[k] + [cx, cy, cz] for k in tri]); N.append([R @ np.array(n, float)] * 3)
    return np.array(T), np.array(N)
L = {}
def add(role, k, TN):
    d = L.setdefault(role, {}).setdefault(k, {"P": [], "N": []}); d["P"].append(TN[0].reshape(-1, 3)); d["N"].append(TN[1].reshape(-1, 3))
TY = 0.03
add("body", "poly", cyl(0.066, 0.066, -0.92, 0.5, TY, seg=18))            # launch tube
add("body", "dark", cyl(0.074, 0.074, -0.95, -0.86, TY, seg=18))          # muzzle sleeve
add("body", "dark", cyl(0.072, 0.072, -0.2, -0.12, TY, seg=18))           # band
add("stock", "dark", cyl(0.068, 0.09, 0.5, 0.66, TY, seg=18))             # rear flare
add("body", "dark", box(0, -0.095, 0.095, 0.034, 0.12, 0.05, rx=0.28))    # pistol grip (the hand closes at G)
add("body", "dark", box(0, -0.05, 0.02, 0.012, 0.012, 0.11))              # trigger guard
add("body", "dark", box(0, -0.035, 0.08, 0.04, 0.03, 0.17))               # grip mount
add("body", "dark", box(0, -0.1, -0.38, 0.034, 0.13, 0.045))              # foregrip
add("body", "dark", box(0, -0.035, -0.38, 0.04, 0.03, 0.1))
add("body", "dark", box(0, 0.11, -0.12, 0.05, 0.04, 0.16))                # optic housing
add("body", "optic", box(0, 0.115, -0.205, 0.04, 0.03, 0.006))            # objective lens
add("body", "optic", box(0, 0.115, -0.037, 0.034, 0.026, 0.006))          # eyepiece
add("body", "dark", box(0, 0.105, 0.2, 0.03, 0.02, 0.12))                 # shoulder rest
add("mag", "tan", cyl(0.05, 0.05, -1.1, -0.92, TY, seg=14))              # rocket: body
add("mag", "metal", cyl(0.0, 0.05, -1.24, -1.1, TY, seg=14))             # rocket: nose
lau = {}
for role, cl in L.items():
    for k, v in cl.items():
        P = np.vstack(v["P"]); Nn = np.vstack(v["N"]); Nn = Nn / (np.linalg.norm(Nn, axis=1, keepdims=True) + 1e-9)
        lau.setdefault(role, {})[k] = {"p": base64.b64encode(np.round(P * 16000).astype(np.int16).tobytes()).decode(), "n": base64.b64encode(np.round(np.clip(Nn, -1, 1) * 127).astype(np.int8).tobytes()).decode()}
guns.append(lau)
json.dump(guns, open("/home/claude/salvo/guns.b64.json", "w"))
print("launcher: magwell", [0, TY, -0.92], "flashAt", [0, TY, -0.95], "sightY", 0.115, "foregrip", [0, -0.07, -0.38], "guns", len(guns))
