# Adds a CC0 Poly Haven HDRI to sky.b64.json as a 128x64 RGBE equirect, turned so its sun sits at the map's sun azimuth
# and scaled to the same mean brightness as the first sky. Usage: sky_add.py in.hdr sunX sunY sunZ [index]
import sys, json, base64, numpy as np
sys.path.insert(0, '/home/claude/hdri'); from rgbe import read_hdr
def dec(b64, w, h):
    u = np.frombuffer(base64.b64decode(b64), np.uint8).reshape(h, w, 4).astype(np.float32)
    f = np.where(u[..., 3] > 0, np.ldexp(1.0, u[..., 3].astype(int) - 136), 0); return u[..., :3] * f[..., None]
def enc(img):
    m = img.max(-1); e = np.zeros(m.shape, np.int32); mant, ex = np.frexp(np.maximum(m, 1e-32)); e = ex
    sc = np.where(m > 1e-32, mant * 256.0 / np.maximum(m, 1e-32), 0)
    out = np.zeros(img.shape[:2] + (4,), np.uint8)
    out[..., :3] = np.clip(img * sc[..., None], 0, 255).astype(np.uint8); out[..., 3] = np.where(m > 1e-32, e + 128, 0)
    return base64.b64encode(out.tobytes()).decode()
def lum(i): return 0.2126 * i[..., 0] + 0.7152 * i[..., 1] + 0.0722 * i[..., 2]
def sun_col(img):  # column of the brightest region in the upper half
    L = lum(img[: img.shape[0] // 2]); y, x = np.unravel_index(np.argmax(L), L.shape); return x
D = json.load(open('/home/claude/salvo/sky.b64.json')); W, H = D['w'], D['h']
src = read_hdr(sys.argv[1]); sh, sw = src.shape[:2]
img = src.reshape(H, sh // H, W, sw // W, 3).mean((1, 3))
sx, sy, sz = map(float, sys.argv[2:5])
# three.js equirect lookup: column = (atan2(z, x) / 2pi + 0.5) * W (checked against skies 0 and 1)
ref = dec(D['maps'][0], W, H); c0 = sun_col(ref)
want = (np.arctan2(sz, sx) / (2 * np.pi) + 0.5) * W
shift = int(round(want - sun_col(img))) % W
img = np.roll(img, shift, axis=1)
img *= lum(ref).mean() / max(lum(img).mean(), 1e-6)
idx = int(sys.argv[5]) if len(sys.argv) > 5 else len(D['maps'])
if idx < len(D['maps']): D['maps'][idx] = enc(img)
else: D['maps'].append(enc(img))
json.dump(D, open('/home/claude/salvo/sky.b64.json', 'w'), separators=(',', ':'))
print('sky', idx, 'sun col', sun_col(img), 'ref col', c0, 'shift', shift)
