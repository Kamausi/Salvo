// ---------- renderer ----------
const canvas = $("view");
const renderer = new THREE.WebGLRenderer({ canvas, antialias: !TOUCH, powerPreference: "high-performance" });
renderer.setPixelRatio(Math.min(devicePixelRatio || 1, TOUCH ? 1.5 : 1.75));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputEncoding = THREE.sRGBEncoding;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.0;
renderer.autoClear = false;
const ANISO = Math.min(8, renderer.capabilities.getMaxAnisotropy());

// Colours are authored as sRGB hex; the renderer works in linear light, so convert every one.
const COLC = new Map();
function lin(hex) { let c = COLC.get(hex); if (!c) { c = new THREE.Color(hex).convertSRGBToLinear(); COLC.set(hex, c); } return c; }

const SUN = new THREE.Vector3(-0.62, 0.66, 0.42).normalize();
const FOG_HEX = "#cdd6d8";
const scene = new THREE.Scene();
scene.fog = new THREE.Fog(lin(FOG_HEX), 55, 300);
const camera = new THREE.PerspectiveCamera(74, 1, 0.05, 900);
const vmScene = new THREE.Scene();
const vmCam = new THREE.PerspectiveCamera(58, 1, 0.01, 10);

// ---------- light: warm noon sun, cool sky fill, warm bounce off the stone ----------
const hemi = new THREE.HemisphereLight(lin("#c3d6ea"), lin("#9c8462"), 0.62);
scene.add(hemi);
const sun = new THREE.DirectionalLight(lin("#ffe7c7"), 3.1);
sun.position.copy(SUN).multiplyScalar(100);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -42, right: 42, top: 42, bottom: -42, near: 1, far: 240 });
sun.shadow.bias = -0.0003; sun.shadow.normalBias = 0.04;
scene.add(sun);
const bounce = new THREE.DirectionalLight(lin("#e8c39a"), 0.42);
bounce.position.set(-SUN.x, 0.25, -SUN.z).multiplyScalar(50);
scene.add(bounce);
const flashLight = new THREE.PointLight(0xffc27a, 0, 9, 2);
scene.add(flashLight);

vmScene.add(new THREE.HemisphereLight(lin("#d7e3ee"), lin("#8a7458"), 0.9));
const vmSun = new THREE.DirectionalLight(lin("#ffe7c7"), 2.2); vmSun.position.set(-1, 2, 1); vmScene.add(vmSun);

// ---------- canvas texture kit ----------
const rr = (a, b) => a + Math.random() * (b - a);
const rgba = (r, g, b, a = 1) => `rgba(${r | 0},${g | 0},${b | 0},${a})`;
function canvasTex(w, h, draw, srgb = true) {
  const c = document.createElement("canvas"); c.width = w; c.height = h;
  draw(c.getContext("2d"), w, h);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; if (srgb) t.encoding = THREE.sRGBEncoding; t.anisotropy = ANISO;
  return t;
}
function grain(g, w, h, amt) {
  const im = g.getImageData(0, 0, w, h), d = im.data;
  for (let i = 0; i < d.length; i += 4) { const n = (Math.random() - 0.5) * amt; d[i] += n; d[i + 1] += n; d[i + 2] += n; }
  g.putImageData(im, 0, 0);
}
function wrap9(w, h, fn) { for (const dx of [-w, 0, w]) for (const dy of [-h, 0, h]) fn(dx, dy); }
function rrect(g, x, y, w, h, r) {
  r = Math.min(r, w / 2, h / 2);
  g.beginPath(); g.moveTo(x + r, y); g.lineTo(x + w - r, y); g.quadraticCurveTo(x + w, y, x + w, y + r);
  g.lineTo(x + w, y + h - r); g.quadraticCurveTo(x + w, y + h, x + w - r, y + h); g.lineTo(x + r, y + h);
  g.quadraticCurveTo(x, y + h, x, y + h - r); g.lineTo(x, y + r); g.quadraticCurveTo(x, y, x + r, y); g.closePath();
}
// stones laid in rows whose widths wrap seamlessly across the tile edge
function rows(w, h, rowH, minW, maxW, fn) {
  for (let y = 0; y < h; y += rowH) {
    let x = rr(0, maxW), start = x;
    const end = start + w;
    while (x < end) {
      let sw = rr(minW, maxW);
      if (end - x - sw < minW) sw = end - x;
      fn(x, y, sw, rowH); fn(x - w, y, sw, rowH);
      x += sw;
    }
  }
}
const TX = {
  plaster: canvasTex(512, 512, (g, w, h) => {
    g.fillStyle = "#f4f1eb"; g.fillRect(0, 0, w, h);
    for (let k = 0; k < 80; k++) {
      const x = rr(0, w), y = rr(0, h), r = rr(18, 120), a = rr(0.02, 0.07);
      wrap9(w, h, (dx, dy) => { const gr = g.createRadialGradient(x + dx, y + dy, 0, x + dx, y + dy, r); gr.addColorStop(0, rgba(120, 98, 70, a)); gr.addColorStop(1, rgba(120, 98, 70, 0)); g.fillStyle = gr; g.fillRect(x + dx - r, y + dy - r, 2 * r, 2 * r); });
    }
    for (let k = 0; k < 16; k++) { // rain streaks
      const x = rr(0, w), sw = rr(4, 18), len = rr(60, 260), y = rr(0, h);
      wrap9(w, h, (dx, dy) => { const gr = g.createLinearGradient(0, y + dy, 0, y + dy + len); gr.addColorStop(0, rgba(90, 80, 64, 0.07)); gr.addColorStop(1, rgba(90, 80, 64, 0)); g.fillStyle = gr; g.fillRect(x + dx, y + dy, sw, len); });
    }
    for (let k = 0; k < 3; k++) { // patches of exposed brick
      const x = rr(0, w), y = rr(0, h), pw = rr(50, 110), ph = rr(26, 60);
      wrap9(w, h, (dx, dy) => {
        g.save(); g.beginPath(); g.ellipse(x + dx, y + dy, pw / 2, ph / 2, rr(-0.3, 0.3), 0, 7); g.clip();
        g.fillStyle = "#8a5a3c"; g.fillRect(x + dx - pw, y + dy - ph, 2 * pw, 2 * ph);
        for (let by = -ph; by < ph; by += 9) for (let bx = -pw + ((by / 9) & 1) * 9; bx < pw; bx += 18) { g.fillStyle = rgba(rr(150, 185), rr(85, 105), rr(55, 70)); g.fillRect(x + dx + bx, y + dy + by, 16, 7); }
        g.restore();
      });
    }
    g.strokeStyle = "rgba(70,60,48,0.22)"; g.lineWidth = 1;
    for (let k = 0; k < 10; k++) { let x = rr(0, w), y = rr(0, h); g.beginPath(); g.moveTo(x, y); for (let s = 0; s < 8; s++) { x += rr(-10, 10); y += rr(4, 14); g.lineTo(x, y); } g.stroke(); }
    grain(g, w, h, 16);
  }),
  stone: canvasTex(512, 512, (g, w, h) => {
    g.fillStyle = "#9b917f"; g.fillRect(0, 0, w, h);
    rows(w, h, 64, 90, 160, (x, y, sw, sh) => {
      const v = rr(-14, 14); g.fillStyle = rgba(222 + v, 212 + v, 192 + v); g.fillRect(x + 2, y + 2, sw - 4, sh - 4);
      g.fillStyle = "rgba(255,255,255,0.12)"; g.fillRect(x + 2, y + 2, sw - 4, 3);
      g.fillStyle = "rgba(0,0,0,0.10)"; g.fillRect(x + 2, y + sh - 6, sw - 4, 4);
    });
    grain(g, w, h, 20);
  }),
  cobble: canvasTex(512, 512, (g, w, h) => {
    g.fillStyle = "#5c554a"; g.fillRect(0, 0, w, h);
    rows(w, h, 32, 26, 46, (x, y, sw, sh) => {
      const v = rr(-20, 20), warm = rr(0, 12);
      rrect(g, x + 1.5, y + 1.5, sw - 3, sh - 3, 7); g.fillStyle = rgba(134 + v + warm, 126 + v, 112 + v - warm); g.fill();
      const gr = g.createLinearGradient(x, y, x + sw * 0.6, y + sh); gr.addColorStop(0, "rgba(255,255,255,0.20)"); gr.addColorStop(0.5, "rgba(255,255,255,0)"); gr.addColorStop(1, "rgba(0,0,0,0.30)"); g.fillStyle = gr; g.fill();
    });
    grain(g, w, h, 12);
  }),
  flag: canvasTex(512, 512, (g, w, h) => {
    g.fillStyle = "#7e735f"; g.fillRect(0, 0, w, h);
    rows(w, h, 128, 110, 220, (x, y, sw, sh) => {
      const v = rr(-12, 12); g.fillStyle = rgba(200 + v, 188 + v, 162 + v); g.fillRect(x + 2.5, y + 2.5, sw - 5, sh - 5);
      for (let k = 0; k < 6; k++) { g.fillStyle = rgba(150, 135, 110, rr(0.04, 0.1)); g.beginPath(); g.ellipse(x + rr(0, sw), y + rr(0, sh), rr(6, 30), rr(4, 18), rr(0, 3), 0, 7); g.fill(); }
    });
    grain(g, w, h, 14);
  }),
  roof: canvasTex(256, 256, (g, w, h) => {
    g.fillStyle = "#6b3420"; g.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 32) for (let k = 0; k < 9; k++) {
      const x = k * 32 + ((y / 32) & 1) * 16 - 16, v = rr(-22, 22);
      for (const dx of [0, w]) {
        const gr = g.createLinearGradient(x + dx, 0, x + dx + 30, 0);
        gr.addColorStop(0, rgba(110 + v, 50 + v / 2, 28)); gr.addColorStop(0.5, rgba(190 + v, 98 + v / 2, 58)); gr.addColorStop(1, rgba(110 + v, 50 + v / 2, 28));
        g.fillStyle = gr; rrect(g, x + dx + 1, y + 1, 30, 31, 10); g.fill();
        g.fillStyle = "rgba(0,0,0,0.28)"; g.fillRect(x + dx + 2, y + 28, 28, 4);
      }
    }
    grain(g, w, h, 16);
  }),
  wood: canvasTex(256, 256, (g, w, h) => {
    for (let y = 0; y < h; y += 32) {
      const v = rr(-18, 18); g.fillStyle = rgba(150 + v, 108 + v, 70 + v); g.fillRect(0, y, w, 32);
      g.strokeStyle = rgba(90, 60, 36, 0.35); g.lineWidth = 1;
      for (let k = 0; k < 5; k++) { const yy = y + rr(4, 28); g.beginPath(); g.moveTo(0, yy); for (let x = 0; x <= w; x += 16) g.lineTo(x, yy + Math.sin(x * 0.05 + k) * 2); g.stroke(); }
      g.fillStyle = "rgba(40,24,12,0.6)"; g.fillRect(0, y, w, 2);
    }
    grain(g, w, h, 14);
  }),
  slats: canvasTex(128, 128, (g, w, h) => {
    g.fillStyle = "#efefef"; g.fillRect(0, 0, w, h);
    for (let y = 8; y < h - 8; y += 9) { g.fillStyle = "#8d8d8d"; g.fillRect(8, y + 6, w - 16, 2); g.fillStyle = "#ffffff"; g.fillRect(8, y, w - 16, 1); }
    g.strokeStyle = "#c4c4c4"; g.lineWidth = 8; g.strokeRect(4, 4, w - 8, h - 8);
    grain(g, w, h, 10);
  }),
  door: canvasTex(128, 256, (g, w, h) => {
    g.fillStyle = "#e9e9e9"; g.fillRect(0, 0, w, h);
    const panel = (x, y, pw, ph) => { g.fillStyle = "#cfcfcf"; g.fillRect(x, y, pw, ph); g.fillStyle = "#ffffff"; g.fillRect(x, y, pw, 3); g.fillRect(x, y, 3, ph); g.fillStyle = "#9a9a9a"; g.fillRect(x, y + ph - 3, pw, 3); g.fillRect(x + pw - 3, y, 3, ph); };
    panel(14, 50, 42, 80); panel(72, 50, 42, 80); panel(14, 146, 42, 92); panel(72, 146, 42, 92);
    g.fillStyle = "#2c3236"; g.fillRect(14, 12, 100, 28);
    g.fillStyle = "#555"; g.beginPath(); g.arc(104, 140, 4, 0, 7); g.fill();
    g.fillStyle = "#7a7a7a"; g.fillRect(62, 0, 4, h);
    grain(g, w, h, 12);
  }),
  glass: canvasTex(128, 192, (g, w, h) => {
    const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, "#a9bcc4"); gr.addColorStop(0.4, "#55666d"); gr.addColorStop(1, "#1d2427");
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
    g.fillStyle = "rgba(255,255,255,0.10)"; g.beginPath(); g.moveTo(10, h); g.lineTo(60, 0); g.lineTo(84, 0); g.lineTo(34, h); g.fill();
    g.fillStyle = "rgba(225,215,195,0.30)"; g.fillRect(0, 24, 26, h - 24); // a curtain inside
    g.fillStyle = "#e7e1d4"; g.fillRect(w / 2 - 3, 0, 6, h); g.fillRect(0, h * 0.36 - 3, w, 6);
    g.strokeStyle = "#e7e1d4"; g.lineWidth = 8; g.strokeRect(0, 0, w, h);
  }),
  stripe: canvasTex(128, 128, (g, w, h) => {
    for (let x = 0; x < w; x += 32) { g.fillStyle = "#ffffff"; g.fillRect(x, 0, 16, h); g.fillStyle = "#b9b9b9"; g.fillRect(x + 16, 0, 16, h); }
    grain(g, w, h, 8);
  }),
  crate: canvasTex(256, 256, (g, w, h) => {
    g.fillStyle = "#b08a5a"; g.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 32) { g.fillStyle = rgba(rr(150, 185), rr(112, 138), rr(70, 90)); g.fillRect(0, y + 1, w, 30); }
    g.strokeStyle = "#6e4f2e"; g.lineWidth = 20; g.strokeRect(10, 10, w - 20, h - 20);
    g.beginPath(); g.moveTo(14, 14); g.lineTo(w - 14, h - 14); g.stroke();
    grain(g, w, h, 18);
  }),
};
TX.cobble.repeat.set(1, 1);

const std = (o) => new THREE.MeshStandardMaterial(Object.assign({ roughness: 0.92, metalness: 0, vertexColors: true }, o));
const MAT = {
  plaster: std({ map: TX.plaster }),
  stone: std({ map: TX.stone, roughness: 0.88 }),
  roof: std({ map: TX.roof, roughness: 0.82, side: THREE.DoubleSide }),
  wood: std({ map: TX.wood, roughness: 0.85 }),
  slats: std({ map: TX.slats, roughness: 0.7 }),
  glass: std({ map: TX.glass, roughness: 0.15, metalness: 0.15 }),
  door: std({ map: TX.door, roughness: 0.7 }),
  metal: std({ roughness: 0.5, metalness: 0.35 }),
  cloth: std({ map: TX.stripe, roughness: 1, side: THREE.DoubleSide }),
  fabric: std({ roughness: 1, side: THREE.DoubleSide }),
  plain: std({}),
  leaf: std({ flatShading: true, roughness: 1 }),
  crate: std({ map: TX.crate, roughness: 0.85 }),
  lamp: new THREE.MeshBasicMaterial({ vertexColors: true }),
  water: std({ roughness: 0.06, metalness: 0.15, transparent: true, opacity: 0.84 }),
};

// ---------- geometry batching: thousands of small parts, one draw call per material ----------
const DUMMY = new THREE.Object3D();
const _v = new THREE.Vector3(), _n = new THREE.Vector3(), _nm = new THREE.Matrix3();
const smooth = (t) => t * t * (3 - 2 * t);
const AOF = (y) => 0.52 + 0.48 * smooth(Math.min(1, Math.max(0, y / 1.9)));
class Batch {
  constructor() { this.p = []; this.n = []; this.u = []; this.c = []; }
  add(geo, m, color, ao) {
    const g = geo.index ? geo.toNonIndexed() : geo;
    const P = g.attributes.position, N = g.attributes.normal, U = g.attributes.uv, c = lin(color);
    _nm.getNormalMatrix(m);
    for (let i = 0; i < P.count; i++) {
      _v.fromBufferAttribute(P, i).applyMatrix4(m);
      this.p.push(_v.x, _v.y, _v.z);
      _n.fromBufferAttribute(N, i).applyMatrix3(_nm).normalize();
      this.n.push(_n.x, _n.y, _n.z);
      if (U) this.u.push(U.getX(i), U.getY(i)); else this.u.push(0, 0);
      const k = ao ? AOF(_v.y) : 1;
      this.c.push(c.r * k, c.g * k, c.b * k);
    }
  }
  mesh(mat, cast = true) {
    if (!this.p.length) return null;
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute("normal", new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute("uv", new THREE.Float32BufferAttribute(this.u, 2));
    g.setAttribute("color", new THREE.Float32BufferAttribute(this.c, 3));
    g.computeBoundingSphere();
    const m = new THREE.Mesh(g, mat); m.castShadow = cast; m.receiveShadow = true; m.matrixAutoUpdate = false;
    return m;
  }
}
let BK = {};
function box(mat, w, h, d, x, y, z, col, o = {}) {
  const g = new THREE.BoxGeometry(w, h, d, 1, o.segH || 1, 1);
  if (!o.stretch) {
    const P = g.attributes.position, N = g.attributes.normal, U = g.attributes.uv, tu = o.tu || 1, tv = o.tv || tu;
    const ox = o.local ? 0 : x, oy = o.local ? 0 : y, oz = o.local ? 0 : z;
    for (let i = 0; i < P.count; i++) {
      const px = P.getX(i) + ox, py = P.getY(i) + oy, pz = P.getZ(i) + oz, nx = N.getX(i), ny = N.getY(i), nz = N.getZ(i);
      if (Math.abs(ny) > 0.5) U.setXY(i, px / tu, pz / tv);
      else if (Math.abs(nx) > 0.5) U.setXY(i, (nx > 0 ? -pz : pz) / tu, py / tv);
      else U.setXY(i, (nz > 0 ? px : -px) / tu, py / tv);
    }
  }
  DUMMY.position.set(x, y, z); DUMMY.rotation.set(o.rx || 0, o.ry || 0, o.rz || 0, "YXZ"); DUMMY.scale.set(1, 1, 1); DUMMY.updateMatrix();
  BK[mat].add(g, DUMMY.matrix, col, o.ao);
}
function put(mat, geo, x, y, z, col, o = {}) {
  DUMMY.position.set(x, y, z); DUMMY.rotation.set(o.rx || 0, o.ry || 0, o.rz || 0, "YXZ");
  DUMMY.scale.set(o.sx || 1, o.sy || 1, o.sz || 1); DUMMY.updateMatrix();
  BK[mat].add(geo, DUMMY.matrix, col, o.ao);
}
function seg(mat, a, b, th, col) {
  DUMMY.position.copy(a).add(b).multiplyScalar(0.5); DUMMY.scale.set(1, 1, 1); DUMMY.lookAt(b); DUMMY.updateMatrix();
  BK[mat].add(new THREE.BoxGeometry(th, th, a.distanceTo(b)), DUMMY.matrix, col, false);
}

// deterministic randomness so the town looks the same every visit
function rng32(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
let RND = rng32(7);
const pick = (arr) => arr[Math.floor(RND() * arr.length)];
const hash3 = (x, y, z, s) => { const v = Math.sin(x * 127.1 + y * 311.7 + z * 74.7 + s * 19.3) * 43758.5453; return v - Math.floor(v); };

// ---------- facades ----------
const WALLS = ["#e9d6ae", "#e6bd8e", "#dba57e", "#f0e5cb", "#d2c09d", "#ebd0bd", "#cdcfae", "#e2c79c", "#dcb8a3", "#e8dcc0"];
const SHUTTERS = ["#3f6a4c", "#2f5d78", "#6a4a33", "#6f8668", "#8c3f30", "#465f70", "#9a6c38", "#2f4f45"];
const DOORS = ["#5a3b28", "#3f5a45", "#2e4a5e", "#6b2f26", "#4b3a2a", "#36454f"];
const AWNINGS = ["#a8322b", "#2f6a52", "#2f557d", "#b07a24", "#7a3b5a"];
const SIGNS = ["#2f4a3c", "#6b2f26", "#273a52", "#e6dcc4", "#4a3a2a"];
function mixHex(a, b, t) { const A = new THREE.Color(a), B = new THREE.Color(b); return "#" + A.lerp(B, t).getHexString(); }
function makeStyle() {
  const wall = pick(WALLS);
  return {
    wall, band: mixHex(wall, "#ffffff", 0.35), plinth: mixHex(wall, "#6d6252", 0.55), stone: "#ddd3c1", trim: "#efe9dd",
    cornice: mixHex(wall, "#fff7ea", 0.45), shutter: pick(SHUTTERS), door: pick(DOORS), awning: pick(AWNINGS),
    shutters: RND() < 0.86, roof: RND() < 0.55 ? "gable" : "flat",
  };
}
let SOLIDS = [];
function exposed(x, z) {
  if (Math.abs(x) > HALF + 0.01 || Math.abs(z) > HALF + 0.01) return false;
  for (const s of SOLIDS) if (x > s.x0 - 0.01 && x < s.x1 + 0.01 && z > s.z0 - 0.01 && z < s.z1 + 0.01) return false;
  return true;
}
function face(id, cx, cz, nx, nz, W) { const yaw = Math.atan2(nx, nz); return { id, cx, cz, nx, nz, W, yaw, tx: Math.cos(yaw), tz: -Math.sin(yaw) }; }
function facesOf(b) {
  const xc = (b.x0 + b.x1) / 2, zc = (b.z0 + b.z1) / 2;
  return [face("+x", b.x1, zc, 1, 0, b.z1 - b.z0), face("-x", b.x0, zc, -1, 0, b.z1 - b.z0), face("+z", xc, b.z1, 0, 1, b.x1 - b.x0), face("-z", xc, b.z0, 0, -1, b.x1 - b.x0)];
}
function fbox(mat, fa, u, y, out, w, h, d, col, o = {}) {
  box(mat, w, h, d, fa.cx + fa.tx * u + fa.nx * out, y, fa.cz + fa.tz * u + fa.nz * out, col, Object.assign({}, o, { ry: fa.yaw + (o.ry || 0), local: true }));
}
function fput(mat, geo, fa, u, y, out, col, o = {}) {
  put(mat, geo, fa.cx + fa.tx * u + fa.nx * out, y, fa.cz + fa.tz * u + fa.nz * out, col, Object.assign({}, o, { ry: fa.yaw + (o.ry || 0) }));
}
const fpoint = (fa, u, out) => [fa.cx + fa.tx * u + fa.nx * out, fa.cz + fa.tz * u + fa.nz * out];

const FLOWERS = ["#c8324a", "#e88fb0", "#f1c84b", "#d9542c", "#f4f0e6", "#9b5fc0"];
const GREENS = ["#4f7a3a", "#5d8a3f", "#46692f", "#6e8f45"];
function flowerBox(fa, u, yb, ww) {
  fbox("wood", fa, u, yb + 0.06, 0.2, ww, 0.18, 0.22, "#7a5636", { tu: 1 });
  for (let k = 0; k < 7; k++) {
    const r = 0.08 + RND() * 0.06;
    fput("leaf", new THREE.IcosahedronGeometry(r, 0), fa, u - ww / 2 + 0.1 + RND() * (ww - 0.2), yb + 0.2 + RND() * 0.08, 0.2 + (RND() - 0.5) * 0.12, k < 3 ? pick(GREENS) : pick(FLOWERS));
  }
}
function windowAt(fa, u, yb, S, tall, ground) {
  const wh = tall ? 2.15 : 1.45, ww = 0.95, yc = yb + wh / 2;
  fbox("glass", fa, u, yc, 0.015, ww, wh, 0.03, "#ffffff", { stretch: true });
  fbox("plain", fa, u, yb + wh + 0.04, 0.05, ww + 0.16, 0.08, 0.1, S.trim);
  fbox("plain", fa, u - ww / 2 - 0.04, yc, 0.05, 0.08, wh + 0.08, 0.1, S.trim);
  fbox("plain", fa, u + ww / 2 + 0.04, yc, 0.05, 0.08, wh + 0.08, 0.1, S.trim);
  fbox("stone", fa, u, yb + wh + 0.17, 0.06, ww + 0.4, 0.18, 0.12, S.stone, { tu: 1.2 });
  if (!tall) fbox("stone", fa, u, yb - 0.04, 0.1, ww + 0.32, 0.08, 0.22, S.stone, { tu: 1.2 });
  if (ground && RND() < 0.45) { // iron grille on street-level windows
    for (let k = 0; k < 5; k++) fbox("metal", fa, u - ww / 2 + 0.12 + k * (ww - 0.24) / 4, yc, 0.12, 0.025, wh, 0.025, "#2f2f2c");
    fbox("metal", fa, u, yc, 0.12, ww, 0.03, 0.03, "#2f2f2c");
    return;
  }
  const st = RND();
  if (S.shutters && st < 0.88) {
    if (st < 0.52) for (const s of [-1, 1]) fbox("slats", fa, u + s * (ww / 2 + 0.08 + 0.24), yc, 0.035, 0.47, wh + 0.02, 0.035, S.shutter, { stretch: true });
    else if (st < 0.74) for (const s of [-1, 1]) fbox("slats", fa, u + s * (ww / 4), yc, 0.07, ww / 2 - 0.01, wh, 0.035, S.shutter, { stretch: true });
    else {
      const a = 1.0;
      fbox("slats", fa, u - ww / 4, yc, 0.07, ww / 2 - 0.01, wh, 0.035, S.shutter, { stretch: true });
      fbox("slats", fa, u + ww / 2 - Math.cos(a) * ww / 4, yc, 0.07 + Math.sin(a) * ww / 4, ww / 2 - 0.01, wh, 0.035, S.shutter, { stretch: true, ry: a });
    }
  }
  if (!tall && !ground && RND() < 0.18) flowerBox(fa, u, yb, ww);
}
function wallLamp(fa, u, y) {
  fbox("metal", fa, u, y, 0.14, 0.05, 0.05, 0.28, "#2c2c2a");
  fbox("metal", fa, u, y - 0.12, 0.3, 0.2, 0.26, 0.2, "#2c2c2a");
  fbox("lamp", fa, u, y - 0.13, 0.3, 0.14, 0.18, 0.14, "#ffe2a6");
}
function doorAt(fa, u, S) {
  fbox("door", fa, u, 1.15, 0.02, 1.1, 2.3, 0.06, S.door, { stretch: true });
  fbox("stone", fa, u - 0.68, 1.25, 0.06, 0.26, 2.5, 0.14, S.stone, { tu: 1.2 });
  fbox("stone", fa, u + 0.68, 1.25, 0.06, 0.26, 2.5, 0.14, S.stone, { tu: 1.2 });
  fbox("stone", fa, u, 2.6, 0.06, 1.62, 0.28, 0.16, S.stone, { tu: 1.2 });
  fbox("stone", fa, u, 0.05, 0.22, 1.5, 0.1, 0.45, S.stone, { tu: 1.2 });
  if (RND() < 0.5) wallLamp(fa, u + 1.0, 2.75);
  if (RND() < 0.25) { // house number plate
    fbox("plain", fa, u + 0.85, 1.9, 0.02, 0.2, 0.14, 0.02, "#e8e1d0");
    fbox("plain", fa, u + 0.85, 1.9, 0.031, 0.1, 0.07, 0.01, "#2a4f8a");
  }
}
function shopAt(fa, u, sp, S) {
  const w = Math.min(sp - 0.5, 2.4);
  fbox("glass", fa, u, 1.45, 0.02, w, 1.9, 0.03, "#ffffff", { stretch: true });
  fbox("wood", fa, u, 0.25, 0.05, w + 0.12, 0.5, 0.1, S.door, { tu: 1 });
  fbox("wood", fa, u, 2.45, 0.05, w + 0.12, 0.12, 0.1, S.door, { tu: 1 });
  fbox("wood", fa, u - w / 2, 1.35, 0.05, 0.1, 2.3, 0.1, S.door, { tu: 1 });
  fbox("wood", fa, u + w / 2, 1.35, 0.05, 0.1, 2.3, 0.1, S.door, { tu: 1 });
  const sc = pick(SIGNS);
  fbox("plain", fa, u, 2.78, 0.05, w + 0.2, 0.42, 0.06, sc);
  const ink = sc === "#e6dcc4" ? "#2c2a26" : "#efe6cf", n = 3 + Math.floor(RND() * 4), lw = (w - 0.4) / n;
  for (let k = 0; k < n; k++) fbox("plain", fa, u - (w - 0.4) / 2 + lw * (k + 0.5), 2.78, 0.085, lw * 0.7, 0.16, 0.01, ink);
  const a = 0.38, dep = 1.15, y0 = 3.16;
  fbox("cloth", fa, u, y0 - Math.sin(a) * dep / 2, Math.cos(a) * dep / 2 + 0.05, w + 0.45, 0.03, dep, S.awning, { rx: a, tu: 0.6 });
  fbox("cloth", fa, u, y0 - Math.sin(a) * dep - 0.13, Math.cos(a) * dep + 0.05, w + 0.45, 0.26, 0.02, S.awning, { tu: 0.6 });
}
function balconyAt(fa, u, yf, S) {
  fbox("stone", fa, u, yf + 0.06, 0.45, 1.7, 0.12, 0.9, S.stone, { tu: 1.2 });
  for (const s of [-1, 1]) fbox("stone", fa, u + s * 0.6, yf - 0.12, 0.25, 0.1, 0.24, 0.5, S.stone);
  fbox("metal", fa, u, yf + 1.05, 0.87, 1.7, 0.045, 0.045, "#2f2f2c");
  for (const s of [-1, 1]) fbox("metal", fa, u + s * 0.83, yf + 1.05, 0.45, 0.045, 0.045, 0.85, "#2f2f2c");
  for (let x = -0.8; x <= 0.81; x += 0.135) fbox("metal", fa, u + x, yf + 0.6, 0.87, 0.022, 0.9, 0.022, "#2f2f2c");
  for (const s of [-1, 1]) for (let z = 0.15; z < 0.85; z += 0.17) fbox("metal", fa, u + s * 0.83, yf + 0.6, z, 0.022, 0.9, 0.022, "#2f2f2c");
  windowAt(fa, u, yf + 0.12, S, true, false);
  if (RND() < 0.6) for (let k = 0; k < 3; k++) { // potted plants on the balcony
    const pu = u + (k - 1) * 0.55;
    fbox("plain", fa, pu, yf + 0.3, 0.7, 0.24, 0.26, 0.24, "#a5583a");
    fput("leaf", new THREE.IcosahedronGeometry(0.2, 0), fa, pu, yf + 0.58, 0.7, k === 1 ? pick(FLOWERS) : pick(GREENS));
  }
}
function acUnit(fa, u, y) {
  fbox("metal", fa, u, y, 0.2, 0.72, 0.48, 0.36, "#d9d9d4");
  fbox("plain", fa, u, y, 0.385, 0.5, 0.36, 0.01, "#6c6c68");
}

// Gable roof: two sloped planes plus plaster gable ends; ridge parallel to x when alongX.
function gableRoof(x0, x1, z0, z1, y, alongX, rise, ov, wallCol) {
  const P = [], N = [], U = [], GP = [], GN = [], GU = [];
  const V = (a, b, c) => new THREE.Vector3(a, b, c);
  const tri = (arrP, arrN, arrU, a, b, c, hint, uvf) => {
    const n = new THREE.Vector3().subVectors(b, a).cross(new THREE.Vector3().subVectors(c, a)).normalize();
    if (n.dot(hint) < 0) { const t = b; b = c; c = t; n.negate(); }
    for (const v of [a, b, c]) { arrP.push(v.x, v.y, v.z); arrN.push(n.x, n.y, n.z); const t = uvf(v); arrU.push(t[0], t[1]); }
  };
  // work in (a = along ridge, b = across) then map back to x/z
  const A0 = alongX ? x0 : z0, A1 = alongX ? x1 : z1, B0 = alongX ? z0 : x0, B1 = alongX ? z1 : x1;
  const bm = (B0 + B1) / 2, half = (B1 - B0) / 2, ye = y - rise * ov / half;
  const W = (a, yy, b) => (alongX ? V(a, yy, b) : V(b, yy, a));
  const a0 = A0 - ov * 0.6, a1 = A1 + ov * 0.6;
  for (const side of [-1, 1]) {
    const be = side < 0 ? B0 - ov : B1 + ov;
    const p1 = W(a0, ye, be), p2 = W(a1, ye, be), p3 = W(a1, y + rise, bm), p4 = W(a0, y + rise, bm);
    const hint = alongX ? V(0, 1, side) : V(side, 1, 0);
    const uvf = (v) => [(alongX ? v.x : v.z) / 2, Math.hypot((alongX ? v.z : v.x) - be, v.y - ye) / 2];
    tri(P, N, U, p1, p2, p3, hint, uvf); tri(P, N, U, p1, p3, p4, hint, uvf);
  }
  for (const end of [-1, 1]) {
    const a = end < 0 ? A0 : A1;
    const hint = alongX ? V(end, 0, 0) : V(0, 0, end);
    tri(GP, GN, GU, W(a, y, B0), W(a, y, B1), W(a, y + rise, bm), hint, (v) => [(alongX ? v.z : v.x) / 3, v.y / 3]);
  }
  const mk = (p, n, u) => { const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(p, 3)); g.setAttribute("normal", new THREE.Float32BufferAttribute(n, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(u, 2)); return g; };
  const I = new THREE.Matrix4();
  BK.roof.add(mk(P, N, U), I, "#ffffff", false);
  BK.plaster.add(mk(GP, GN, GU), I, wallCol, false);
  // ridge cap
  if (alongX) box("roof", a1 - a0, 0.14, 0.26, (a0 + a1) / 2, y + rise + 0.04, bm, "#c9c0b8", { tu: 2 });
  else box("roof", 0.26, 0.14, a1 - a0, bm, y + rise + 0.04, (a0 + a1) / 2, "#c9c0b8", { tu: 2 });
}

function roofFor(b, S, ridgeX) {
  const w = b.x1 - b.x0, d = b.z1 - b.z0, cx = (b.x0 + b.x1) / 2, cz = (b.z0 + b.z1) / 2, h = b.h;
  if (S.roof === "pyramid") {
    box("stone", w + 0.5, 0.32, d + 0.5, cx, h + 0.1, cz, S.stone, { tu: 2 });
    const r = (Math.max(w, d) / 2 + 0.45) * Math.SQRT2;
    put("roof", new THREE.ConeGeometry(r, 3.2, 4, 1), cx, h + 0.26 + 1.6, cz, "#ffffff", { ry: Math.PI / 4 });
    put("metal", new THREE.CylinderGeometry(0.03, 0.03, 1.5, 5), cx, h + 3.5 + 0.55, cz, "#33332f");
    put("metal", new THREE.BoxGeometry(0.55, 0.05, 0.05), cx, h + 3.5 + 0.9, cz, "#33332f");
    return;
  }
  if (S.roof === "gable") {
    box("plaster", w + 0.24, 0.2, d + 0.24, cx, h - 0.06, cz, S.cornice, { tu: 3 });
    gableRoof(b.x0, b.x1, b.z0, b.z1, h, ridgeX === undefined ? w >= d : ridgeX, Math.min(w, d) * 0.27, 0.45, S.wall);
    if (RND() < 0.6) { const chx = b.x0 + 0.8 + RND() * (w - 1.6), chz = b.z0 + 0.8 + RND() * (d - 1.6); box("plaster", 0.55, 2.2, 0.55, chx, h + 1.1, chz, S.wall, { tu: 3 }); box("stone", 0.7, 0.1, 0.7, chx, h + 2.25, chz, S.stone); }
    return;
  }
  box("stone", w + 0.34, 0.26, d + 0.34, cx, h + 0.02, cz, S.cornice, { tu: 2 });
  box("plaster", w - 0.2, 0.02, d - 0.2, cx, h + 0.16, cz, "#b9b0a2", { tu: 3 });
  for (let k = 0; k < 2; k++) { const chx = b.x0 + 0.8 + RND() * (w - 1.6), chz = b.z0 + 0.8 + RND() * (d - 1.6); box("plaster", 0.6, 1.1, 0.6, chx, h + 0.55, chz, S.wall, { tu: 3 }); box("stone", 0.76, 0.1, 0.76, chx, h + 1.12, chz, S.stone); }
  if (RND() < 0.6) put("metal", new THREE.CylinderGeometry(0.45, 0.45, 0.9, 12), b.x0 + 1 + RND() * (w - 2), h + 0.6, b.z0 + 1 + RND() * (d - 2), "#c9c9c2");
  if (RND() < 0.5) { const ax = b.x0 + 0.6 + RND() * (w - 1.2), az = b.z0 + 0.6 + RND() * (d - 1.2); put("metal", new THREE.CylinderGeometry(0.02, 0.02, 2, 4), ax, h + 1.1, az, "#4a4a46"); put("metal", new THREE.BoxGeometry(0.9, 0.03, 0.03), ax, h + 1.8, az, "#4a4a46"); }
}

function towerFace(fa, b, S) {
  const h = b.h;
  // belfry opening on the top stage
  fbox("plain", fa, 0, h - 1.85, 0.02, 1.1, 1.5, 0.04, "#211d19");
  fput("plain", new THREE.CircleGeometry(0.55, 14, 0, Math.PI), fa, 0, h - 1.1, 0.041, "#211d19");
  fbox("stone", fa, -0.66, h - 1.6, 0.05, 0.22, 2.0, 0.12, S.stone);
  fbox("stone", fa, 0.66, h - 1.6, 0.05, 0.22, 2.0, 0.12, S.stone);
  fbox("stone", fa, 0, h - 2.65, 0.08, 1.7, 0.12, 0.2, S.stone);
  fbox("stone", fa, 0, 3.1 * 2 - 0.1, 0.05, fa.W + 0.1, 0.18, 0.1, S.stone);
  fbox("glass", fa, 0, 3.1 + 1.4, 0.015, 0.45, 1.2, 0.03, "#ffffff", { stretch: true });
  // clock on the faces that look toward the square
  const towardCentre = fa.nx * -fa.cx + fa.nz * -fa.cz > 0;
  if (towardCentre) {
    const y = h - 3.7;
    fput("plain", new THREE.CircleGeometry(0.92, 28), fa, 0, y, 0.03, "#3b352f");
    fput("plain", new THREE.CircleGeometry(0.8, 28), fa, 0, y, 0.045, "#efe8d8");
    for (let k = 0; k < 12; k++) { const a = k * Math.PI / 6; fbox("plain", fa, Math.sin(a) * 0.68, y + Math.cos(a) * 0.68, 0.05, 0.05, 0.12, 0.01, "#2a2622", { rz: -a }); }
    const hand = (a, L, wdt) => fbox("plain", fa, Math.sin(a) * L / 2, y + Math.cos(a) * L / 2, 0.058, wdt, L, 0.01, "#1e1b18", { rz: -a });
    hand(0.2, 0.62, 0.05); hand(2.1, 0.42, 0.07);
  }
}

function house(b, S, onlyFace, ridgeX) {
  const w = b.x1 - b.x0, d = b.z1 - b.z0, cx = (b.x0 + b.x1) / 2, cz = (b.z0 + b.z1) / 2, h = b.h;
  box("plaster", w, h, d, cx, h / 2, cz, S.wall, { tu: 3, ao: true, segH: Math.max(2, Math.ceil(h / 0.6)) });
  box("stone", w + 0.08, 0.6, d + 0.08, cx, 0.3, cz, S.plinth, { tu: 1.6, ao: true, segH: 2 });
  const floors = Math.max(1, Math.floor((h - 0.5) / 3.1));
  for (let k = 1; k < floors; k++) box("plaster", w + 0.1, 0.14, d + 0.1, cx, k * 3.1, cz, S.band, { tu: 3 });
  for (const fa of facesOf(b)) {
    if (onlyFace && fa.id !== onlyFace) continue;
    if (fa.W < 1.6) continue;
    if (S.tower) {
      const [px, pz] = fpoint(fa, 0, 0.7);
      if (!exposed(px, pz)) continue;
      towerFace(fa, b, S);
      if (fa.nx * -fa.cx + fa.nz * -fa.cz > 0) doorAt(fa, 0, S);
      continue;
    }
    const nb = Math.max(1, Math.floor(fa.W / 2.5)), sp = fa.W / nb;
    for (let i = 0; i < nb; i++) {
      const u = -fa.W / 2 + sp * (i + 0.5);
      const [px, pz] = fpoint(fa, u, 0.7);
      if (!exposed(px, pz)) continue;
      const r = RND();
      if (r < 0.3) doorAt(fa, u, S);
      else if (r < 0.52 && sp >= 2.3) shopAt(fa, u, sp, S);
      else if (r < 0.94) windowAt(fa, u, 1.0, S, false, true);
      for (let k = 1; k < floors; k++) {
        const yb = k * 3.1 + 0.85;
        if (yb + 1.6 > h - 0.2) break;
        if (k === 1 && RND() < 0.2 && sp >= 1.9) balconyAt(fa, u, k * 3.1, S);
        else if (RND() < 0.94) windowAt(fa, u, yb, S, false, false);
        if (RND() < 0.06 && sp > 2.4) acUnit(fa, u + (RND() < 0.5 ? -1 : 1) * 0.95, yb + 0.4);
      }
    }
    if (RND() < 0.5) {
      const ue = (RND() < 0.5 ? -1 : 1) * (fa.W / 2 - 0.2), [qx, qz] = fpoint(fa, ue, 0.7);
      if (exposed(qx, qz)) fput("metal", new THREE.CylinderGeometry(0.055, 0.055, h - 0.1, 6), fa, ue, (h - 0.1) / 2, 0.09, "#8b8a82");
    }
  }
  roofFor(b, S, ridgeX);
}

// ---------- props built on the simulation's collision boxes ----------
function blobGeo(r, seed) {
  const g = new THREE.IcosahedronGeometry(1, 1), P = g.attributes.position;
  for (let i = 0; i < P.count; i++) {
    const x = P.getX(i), y = P.getY(i), z = P.getZ(i), k = 0.78 + 0.44 * hash3(Math.round(x * 50), Math.round(y * 50), Math.round(z * 50), seed);
    P.setXYZ(i, x * k * r, y * k * r * 0.86, z * k * r);
  }
  g.computeVertexNormals();
  return g;
}
function tree(x, y, z, s) {
  put("wood", new THREE.CylinderGeometry(0.08 * s, 0.14 * s, 2.4 * s, 7), x, y + 1.2 * s, z, "#6a5038");
  for (let k = 0; k < 6; k++) {
    const a = k * 1.1 + RND(), rad = (0.25 + RND() * 0.55) * s;
    put("leaf", blobGeo((0.75 + RND() * 0.5) * s, k + x), x + Math.cos(a) * rad, y + (2.5 + RND() * 0.9) * s, z + Math.sin(a) * rad, pick(GREENS));
  }
}
function cypress(x, z, s) {
  put("wood", new THREE.CylinderGeometry(0.1 * s, 0.14 * s, 1.2 * s, 6), x, 0.6 * s, z, "#5a4430");
  put("leaf", new THREE.ConeGeometry(0.85 * s, 7 * s, 8), x, 4.3 * s, z, "#39522c");
}
const PRODUCE = ["#e8892a", "#c8302a", "#7fae3a", "#f2c440", "#6d2a5a", "#e6d6a8"];
function stall(bx) {
  const { cx, cz, w, d } = bx, alongX = w >= d, awn = pick(AWNINGS);
  box("wood", w, 0.08, d, cx, 0.91, cz, "#b48c60", { tu: 1.5 });
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) box("wood", 0.07, 0.87, 0.07, cx + sx * (w / 2 - 0.08), 0.435, cz + sz * (d / 2 - 0.08), "#7d5a3a");
  if (alongX) for (const s of [-1, 1]) box("cloth", w, 0.62, 0.02, cx, 0.56, cz + s * d / 2, awn, { tu: 0.6 });
  else for (const s of [-1, 1]) box("cloth", 0.02, 0.62, d, cx + s * w / 2, 0.56, cz, awn, { tu: 0.6 });
  const L = alongX ? w : d, n = Math.floor((L - 0.1) / 0.5);
  for (let k = 0; k < n; k++) {
    const t = -L / 2 + 0.3 + k * 0.5, px = alongX ? cx + t : cx, pz = alongX ? cz : cz + t, col = pick(PRODUCE);
    box("wood", alongX ? 0.44 : 0.9, 0.14, alongX ? 0.9 : 0.44, px, 1.02, pz, "#a37b4f", { tu: 1 });
    for (let j = 0; j < 6; j++) {
      const a = (j % 3 - 1) * 0.13, b2 = (Math.floor(j / 3) - 0.5) * 0.3;
      put("plain", new THREE.SphereGeometry(0.075, 7, 5), px + (alongX ? a : b2), 1.13, pz + (alongX ? b2 : a), col);
    }
  }
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) put("metal", new THREE.CylinderGeometry(0.025, 0.025, 1.5, 6), cx + sx * (w / 2 - 0.05), 1.7, cz + sz * (d / 2 - 0.05), "#3a3a36");
  box("cloth", w + 0.5, 0.03, d + 0.7, cx, 2.45, cz, awn, { tu: 0.6, rx: alongX ? 0.12 : 0, rz: alongX ? 0 : 0.12 });
}
function cart(bx) {
  const { cx, cz, w, d } = bx, alongX = w >= d;
  box("wood", w, 0.12, d, cx, 0.72, cz, "#8a6440", { tu: 1.2 });
  if (alongX) { for (const s of [-1, 1]) box("wood", w, 0.36, 0.06, cx, 0.96, cz + s * (d / 2 - 0.03), "#7a5636", { tu: 1.2 }); for (const s of [-1, 1]) box("wood", 0.06, 0.36, d, cx + s * (w / 2 - 0.03), 0.96, cz, "#7a5636"); }
  else { for (const s of [-1, 1]) box("wood", 0.06, 0.36, d, cx + s * (w / 2 - 0.03), 0.96, cz, "#7a5636", { tu: 1.2 }); for (const s of [-1, 1]) box("wood", w, 0.36, 0.06, cx, 0.96, cz + s * (d / 2 - 0.03), "#7a5636"); }
  const wheel = new THREE.CylinderGeometry(0.45, 0.45, 0.09, 16), hub = new THREE.CylinderGeometry(0.08, 0.08, 0.16, 8);
  for (const s of [-1, 1]) {
    const wx = alongX ? cx : cx + s * (w / 2 + 0.06), wz = alongX ? cz + s * (d / 2 + 0.06) : cz;
    put("wood", wheel, wx, 0.45, wz, "#5d4128", alongX ? { rx: Math.PI / 2 } : { rz: Math.PI / 2 });
    put("metal", hub, wx, 0.45, wz, "#2f2f2c", alongX ? { rx: Math.PI / 2 } : { rz: Math.PI / 2 });
  }
  for (const s of [-1, 1]) {
    const a = alongX ? new THREE.Vector3(cx + w / 2, 0.78, cz + s * (d / 2 - 0.12)) : new THREE.Vector3(cx + s * (w / 2 - 0.12), 0.78, cz + d / 2);
    const b2 = alongX ? new THREE.Vector3(cx + w / 2 + 1.0, 0.3, cz + s * (d / 2 - 0.12)) : new THREE.Vector3(cx + s * (w / 2 - 0.12), 0.3, cz + d / 2 + 1.0);
    seg("wood", a, b2, 0.07, "#7a5636");
  }
  const L = alongX ? w : d;
  for (let k = 0; k < 3; k++) {
    const t = -L / 2 + 0.45 + k * (L - 0.9) / 2;
    put("plain", new THREE.SphereGeometry(0.3, 10, 7), alongX ? cx + t : cx, 1.02, alongX ? cz : cz + t, "#cdbb94", { sx: 1.15, sy: 0.62, sz: 0.9, ry: RND() });
  }
}
function barrel(bx) {
  const { cx, cz } = bx;
  put("wood", new THREE.CylinderGeometry(0.29, 0.31, 1.0, 14), cx, 0.5, cz, "#8b6238");
  for (const y of [0.18, 0.82]) put("metal", new THREE.CylinderGeometry(0.318, 0.318, 0.05, 14), cx, y, cz, "#4a4640");
  put("wood", new THREE.CylinderGeometry(0.28, 0.28, 0.02, 14), cx, 1.0, cz, "#6e4c2c");
}
function planter(bx) {
  const { cx, cz, w, d, h } = bx;
  box("stone", w, h, d, cx, h / 2, cz, "#d6cbb7", { tu: 1.5, ao: true });
  box("stone", w + 0.1, 0.08, d + 0.1, cx, h, cz, "#e6ddcb", { tu: 1.5 });
  box("plain", w - 0.14, 0.04, d - 0.14, cx, h + 0.03, cz, "#4a3a2a");
  tree(cx, h, cz, 1);
}
function fountain() {
  const H = 0.7, T = 0.35, S = 1.9;
  for (const s of [-1, 1]) {
    box("stone", 2 * S, H, T, 0, H / 2, s * (S - T / 2), "#d9cfbb", { tu: 1.6, ao: true });
    box("stone", T, H, 2 * S - 2 * T, s * (S - T / 2), H / 2, 0, "#d9cfbb", { tu: 1.6, ao: true });
    box("stone", 2 * S + 0.12, 0.1, T + 0.14, 0, H + 0.05, s * (S - T / 2), "#ebe2d0", { tu: 1.6 });
    box("stone", T + 0.14, 0.1, 2 * S - 2 * T, s * (S - T / 2), H + 0.05, 0, "#ebe2d0", { tu: 1.6 });
  }
  box("stone", 2 * S - 2 * T, 0.1, 2 * S - 2 * T, 0, 0.1, 0, "#7f776a", { tu: 1.6 });
  box("water", 2 * S - 2 * T, 0.02, 2 * S - 2 * T, 0, 0.56, 0, "#4c8c90", { tu: 2 });
  put("stone", new THREE.CylinderGeometry(0.24, 0.34, 1.7, 16), 0, 0.85, 0, "#d9cfbb");
  put("stone", new THREE.CylinderGeometry(0.98, 0.38, 0.34, 22), 0, 1.75, 0, "#e3d9c6");
  put("water", new THREE.CylinderGeometry(0.86, 0.86, 0.02, 22), 0, 1.9, 0, "#4c8c90");
  put("stone", new THREE.CylinderGeometry(0.11, 0.16, 0.5, 12), 0, 2.15, 0, "#d9cfbb");
  put("stone", new THREE.SphereGeometry(0.17, 12, 8), 0, 2.48, 0, "#e3d9c6");
  for (let k = 0; k < 8; k++) { // water spilling from the bowl
    const a = k * Math.PI / 4;
    seg("water", new THREE.Vector3(Math.cos(a) * 0.97, 1.86, Math.sin(a) * 0.97), new THREE.Vector3(Math.cos(a) * 1.22, 0.57, Math.sin(a) * 1.22), 0.05, "#8fc4c6");
  }
}
function sagPoints(a, b, sag, n) {
  const out = [];
  for (let i = 0; i <= n; i++) { const t = i / n, p = a.clone().lerp(b, t); p.y -= sag * 4 * t * (1 - t); out.push(p); }
  return out;
}
const LAUNDRY = ["#f4f2ec", "#9cb8d6", "#e8b4b0", "#f0d68a", "#7c94a6", "#ffffff", "#c86b52", "#a7c49a"];
function laundry(a, b) {
  const pts = sagPoints(a, b, 0.35, 10);
  for (let i = 0; i < pts.length - 1; i++) seg("metal", pts[i], pts[i + 1], 0.014, "#3b3b38");
  const yaw = Math.atan2(-(b.z - a.z), b.x - a.x);
  let t = 0.1 + RND() * 0.1;
  while (t < 0.88) {
    const w = 0.35 + RND() * 0.4, h = 0.4 + RND() * 0.5, p = a.clone().lerp(b, t);
    p.y -= 0.35 * 4 * t * (1 - t);
    box("fabric", w, h, 0.012, p.x, p.y - h / 2 - 0.01, p.z, pick(LAUNDRY), { ry: yaw, stretch: true });
    t += (w + 0.1) / a.distanceTo(b) + RND() * 0.08;
  }
}
const BUNTING = ["#c8322b", "#f2c440", "#2f6a9a", "#f4f0e6", "#3f8a52"];
function bunting(a, b) {
  const pts = sagPoints(a, b, 0.55, 16);
  for (let i = 0; i < pts.length - 1; i++) seg("metal", pts[i], pts[i + 1], 0.014, "#3b3b38");
  const yaw = Math.atan2(-(b.z - a.z), b.x - a.x), L = a.distanceTo(b), tg = new THREE.BufferGeometry();
  tg.setAttribute("position", new THREE.Float32BufferAttribute([-0.17, 0, 0, 0.17, 0, 0, 0, -0.38, 0], 3));
  tg.setAttribute("normal", new THREE.Float32BufferAttribute([0, 0, 1, 0, 0, 1, 0, 0, 1], 3));
  let k = 0;
  for (let t = 0.03; t < 0.97; t += 0.42 / L) {
    const p = a.clone().lerp(b, t); p.y -= 0.55 * 4 * t * (1 - t);
    put("fabric", tg, p.x, p.y, p.z, BUNTING[k++ % BUNTING.length], { ry: yaw });
  }
}

// ---------- ground with baked contact shadows ----------
function bakeAO(foot) {
  const S = 10, N = Math.round(2 * HALF * S), c = document.createElement("canvas"); c.width = c.height = N;
  const g = c.getContext("2d");
  g.fillStyle = "#fff"; g.fillRect(0, 0, N, N);
  for (const f of foot) {
    const steps = 12;
    g.fillStyle = `rgba(0,0,0,${f.s / steps})`;
    for (let k = steps; k >= 1; k--) {
      const e = f.r * k / steps;
      g.fillRect((f.x0 - e + HALF) * S, (f.z0 - e + HALF) * S, (f.x1 - f.x0 + 2 * e) * S, (f.z1 - f.z0 + 2 * e) * S);
    }
  }
  const data = g.getImageData(0, 0, N, N).data;
  return (x, z) => {
    const i = Math.min(N - 1, Math.max(0, Math.round((x + HALF) * S))), j = Math.min(N - 1, Math.max(0, Math.round((z + HALF) * S)));
    return data[(j * N + i) * 4] / 255;
  };
}
function groundPlane(w, d, cx, sx, sz, tile, y, aoAt, tint) {
  const g = new THREE.PlaneGeometry(w, d, sx, sz);
  g.rotateX(-Math.PI / 2); g.translate(cx, y, 0);
  const P = g.attributes.position, U = g.attributes.uv, cols = [], base = lin(tint);
  for (let i = 0; i < P.count; i++) {
    const x = P.getX(i), z = P.getZ(i);
    U.setXY(i, x / tile, -z / tile);
    const k = aoAt(x, z) * (0.9 + 0.1 * hash3(Math.floor(x / 3), 0, Math.floor(z / 3), 3));
    cols.push(base.r * k, base.g * k, base.b * k);
  }
  g.setAttribute("color", new THREE.Float32BufferAttribute(cols, 3));
  return g;
}

// ---------- the town ----------
let worldGroup = null, mapCanvas = null, HALF = 30;
function buildWorld() {
  views();
  HALF = X.sim_half();
  RND = rng32(7);
  BK = {}; for (const k of Object.keys(MAT)) BK[k] = new Batch();
  const n = X.sim_box_count(), p = X.sim_boxes() >> 2, boxes = [];
  for (let i = 0; i < n; i++) {
    const o = p + i * 7, b = { x0: F[o], y0: F[o + 1], z0: F[o + 2], x1: F[o + 3], h: F[o + 4], z1: F[o + 5], kind: F[o + 6] | 0 };
    b.cx = (b.x0 + b.x1) / 2; b.cz = (b.z0 + b.z1) / 2; b.w = b.x1 - b.x0; b.d = b.z1 - b.z0;
    boxes.push(b);
  }
  const houses = boxes.filter((b) => b.kind === 2);

  // row houses along the edge stand in for the perimeter wall
  const PSEG = [];
  for (const side of ["W", "E", "S", "N"]) {
    let s = -HALF - 9;
    while (s < HALF + 9) {
      const w = 4.5 + RND() * 4.5, h = 6.4 + RND() * 3.4;
      let b;
      if (side === "W") b = { x0: -HALF - 8, x1: -HALF, z0: s, z1: s + w, h };
      if (side === "E") b = { x0: HALF, x1: HALF + 8, z0: s, z1: s + w, h };
      if (side === "S") b = { x0: s, x1: s + w, z0: -HALF - 8, z1: -HALF, h };
      if (side === "N") b = { x0: s, x1: s + w, z0: HALF, z1: HALF + 8, h };
      PSEG.push({ b, side }); s += w;
    }
  }
  SOLIDS = houses.concat(PSEG.map((q) => q.b));

  for (const b of houses) {
    const S = makeStyle();
    if (b.h > 9) { S.tower = true; S.roof = "pyramid"; S.wall = "#e2cfa8"; S.band = "#efe3c8"; S.shutters = false; }
    house(b, S);
  }
  for (const q of PSEG) {
    const S = makeStyle();
    house(q.b, S, { W: "+x", E: "-x", S: "+z", N: "-z" }[q.side], q.side === "S" || q.side === "N");
  }

  for (const b of boxes) {
    if (b.kind === 1) {
      const c = pick(["#d7b98d", "#c6a273", "#b8966a"]);
      box("crate", b.w, b.h - b.y0, b.d, b.cx, (b.y0 + b.h) / 2, b.cz, c, { stretch: true, ry: 0 });
    } else if (b.kind === 3) {
      box("stone", b.w, b.h - 0.1, b.d, b.cx, (b.h - 0.1) / 2, b.cz, "#cfc4ae", { tu: 1.6, ao: true });
      box("stone", b.w + 0.1, 0.1, b.d + 0.1, b.cx, b.h - 0.05, b.cz, "#e6ddcb", { tu: 1.6 });
    } else if (b.kind === 4) {
      box("stone", 0.52, 0.3, 0.52, b.cx, 0.15, b.cz, "#dcd2bf", { ao: true });
      put("stone", new THREE.CylinderGeometry(0.19, 0.22, 2.6, 14), b.cx, 1.6, b.cz, "#e3d9c6");
      box("stone", 0.54, 0.3, 0.54, b.cx, 3.05, b.cz, "#dcd2bf");
    } else if (b.kind === 5) {
      box("stone", b.w, b.h - b.y0, b.d, b.cx, (b.y0 + b.h) / 2, b.cz, "#e3d9c6", { tu: 1.6 });
      box("roof", b.w + 0.35, 0.08, b.d + 0.3, b.cx + (b.cx < 0 ? 0.12 : -0.12), b.h + 0.2, b.cz, "#ffffff", { tu: 2, rz: b.cx < 0 ? -0.24 : 0.24 });
    } else if (b.kind === 6) stall(b);
    else if (b.kind === 7) fountain();
    else if (b.kind === 8) cart(b);
    else if (b.kind === 9) barrel(b);
    else if (b.kind === 10) planter(b);
  }

  // life strung between the buildings
  const V = (x, y, z) => new THREE.Vector3(x, y, z);
  const mirrorPairs = (a, b, fn) => { fn(a, b); fn(V(-a.x, a.y, -a.z), V(-b.x, b.y, -b.z)); };
  mirrorPairs(V(-18, 4.4, 11), V(-13, 4.4, 11.6), laundry);
  mirrorPairs(V(-17, 4.8, -11.5), V(-13, 4.8, -12), laundry);
  mirrorPairs(V(-11.5, 4.6, 16), V(-11, 4.6, 22), laundry);
  mirrorPairs(V(-20, 4.2, 16), V(-20.5, 4.2, 20), laundry);
  mirrorPairs(V(-9, 4.5, -15), V(-8.5, 4.5, -25), laundry);
  mirrorPairs(V(-7, 5.0, 12.5), V(6, 5.0, 12.5), bunting);
  mirrorPairs(V(-6, 5.4, 23), V(-2, 6.4, 21), bunting);
  mirrorPairs(V(-6, 4.2, -3.2), V(6, 4.6, 3.2), bunting);

  // town beyond the walls, hills and cypresses for depth
  for (let k = 0; k < 110; k++) {
    const a = RND() * Math.PI * 2, r = 44 + RND() * 50, cx = Math.cos(a) * r, cz = Math.sin(a) * r;
    if (Math.abs(cx) < 40 && Math.abs(cz) < 40) continue;
    const w = 5 + RND() * 7, d = 5 + RND() * 7, h = 5 + RND() * 8 + (r - 44) * 0.08, S = makeStyle();
    box("plaster", w, h, d, cx, h / 2, cz, S.wall, { tu: 3 });
    const fa = facesOf({ x0: cx - w / 2, x1: cx + w / 2, z0: cz - d / 2, z1: cz + d / 2 }).find((f) => f.nx * -cx + f.nz * -cz > 0.3 * r);
    if (fa) for (let fl = 0; fl < Math.floor(h / 3.1); fl++) for (let u = -fa.W / 2 + 1.2; u < fa.W / 2 - 0.8; u += 2.2) fbox("plain", fa, u, fl * 3.1 + 1.6, 0.02, 0.8, 1.3, 0.03, RND() < 0.5 ? "#3b3f40" : S.shutter);
    if (RND() < 0.65) gableRoof(cx - w / 2, cx + w / 2, cz - d / 2, cz + d / 2, h, RND() < 0.5, Math.min(w, d) * 0.27, 0.35, S.wall);
    else box("stone", w + 0.3, 0.25, d + 0.3, cx, h, cz, S.cornice, { tu: 2 });
  }
  { // a domed church on the skyline
    const cx = -62, cz = 44;
    box("plaster", 14, 12, 14, cx, 6, cz, "#efe3c8", { tu: 3 });
    put("plaster", new THREE.CylinderGeometry(5, 5, 4, 24), cx, 14, cz, "#efe3c8");
    put("roof", new THREE.SphereGeometry(5.2, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), cx, 16, cz, "#9fb0a8");
    put("plaster", new THREE.CylinderGeometry(0.9, 0.9, 2.2, 12), cx, 22.2, cz, "#efe3c8");
  }
  for (let k = 0; k < 46; k++) { const a = RND() * Math.PI * 2, r = 46 + RND() * 60, x = Math.cos(a) * r, z = Math.sin(a) * r; if (Math.abs(x) > 40 || Math.abs(z) > 40) cypress(x, z, 0.9 + RND() * 0.7); }
  for (let k = 0; k < 18; k++) {
    const a = (k / 18) * Math.PI * 2 + RND() * 0.2, r = 170 + RND() * 70, H = 22 + RND() * 30;
    const g = new THREE.ConeGeometry(60 + RND() * 50, H, 9, 2), P = g.attributes.position;
    for (let i = 0; i < P.count; i++) if (P.getY(i) > -H / 2 + 0.1) P.setXYZ(i, P.getX(i) * (0.8 + 0.4 * hash3(P.getX(i), P.getY(i), P.getZ(i), k)), P.getY(i), P.getZ(i));
    g.computeVertexNormals();
    put("plain", g, Math.cos(a) * r, H / 2 - 1, Math.sin(a) * r, pick(["#97936b", "#8a8862", "#a39b74"]));
  }

  if (worldGroup) scene.remove(worldGroup);
  worldGroup = new THREE.Group();
  for (const k of Object.keys(BK)) {
    const m = BK[k].mesh(MAT[k], k !== "lamp" && k !== "water" && k !== "glass");
    if (m) worldGroup.add(m);
  }
  BK = {};

  // streets: cobbles everywhere, flagstones on the long central square
  const foot = [];
  for (const b of houses) foot.push({ x0: b.x0, x1: b.x1, z0: b.z0, z1: b.z1, s: 0.62, r: 1.5 });
  for (const q of PSEG) foot.push({ x0: q.b.x0, x1: q.b.x1, z0: q.b.z0, z1: q.b.z1, s: 0.62, r: 1.5 });
  for (const b of boxes) if (b.kind !== 2 && b.kind !== 0 && b.kind !== 5 && b.y0 < 0.3) foot.push({ x0: b.x0, x1: b.x1, z0: b.z0, z1: b.z1, s: 0.45, r: 0.45 });
  const aoAt = bakeAO(foot);
  const cob = new THREE.Mesh(groundPlane(2 * HALF, 2 * HALF, 0, 120, 120, 3, 0, aoAt, "#ffffff"), std({ map: TX.cobble, roughness: 0.95 }));
  cob.receiveShadow = true; worldGroup.add(cob);
  const flagMat = std({ map: TX.flag, roughness: 0.9, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  const sq = new THREE.Mesh(groundPlane(12, 2 * HALF, 0, 24, 120, 5, 0.004, aoAt, "#ffffff"), flagMat);
  sq.receiveShadow = true; worldGroup.add(sq);
  const outer = new THREE.Mesh(new THREE.PlaneGeometry(1400, 1400), new THREE.MeshStandardMaterial({ color: lin("#a0906f"), roughness: 1 }));
  outer.rotation.x = -Math.PI / 2; outer.position.y = -0.05; worldGroup.add(outer);
  scene.add(worldGroup);

  // minimap base, 4 px per metre
  mapCanvas = document.createElement("canvas"); mapCanvas.width = mapCanvas.height = 2 * HALF * 4;
  const g = mapCanvas.getContext("2d");
  g.fillStyle = "rgba(150,138,116,0.45)"; g.fillRect(0, 0, mapCanvas.width, mapCanvas.height);
  g.fillStyle = "rgba(190,178,150,0.35)"; g.fillRect((HALF - 6) * 4, 0, 48, mapCanvas.height);
  for (const b of boxes) {
    if (b.kind === 0 || b.kind === 5) continue;
    g.fillStyle = b.kind === 2 ? "rgba(236,230,214,0.78)" : "rgba(236,230,214,0.45)";
    g.fillRect((b.x0 + HALF) * 4, (b.z0 + HALF) * 4, b.w * 4, b.d * 4);
  }
}

// ---------- sky ----------
{
  const R0 = 600, g = new THREE.SphereGeometry(R0, 48, 24), P = g.attributes.position, cols = [];
  const top = new THREE.Color("#3a6fb3"), mid = new THREE.Color("#86afd6"), hz = new THREE.Color("#d5dfe1"), glow = new THREE.Color("#fff0d4"), fog = new THREE.Color(FOG_HEX);
  const d = new THREE.Vector3();
  for (let i = 0; i < P.count; i++) {
    d.fromBufferAttribute(P, i).normalize();
    let c;
    if (d.y < 0) c = fog.clone();
    else { c = hz.clone().lerp(mid, smooth(Math.min(1, d.y * 3))).lerp(top, smooth(Math.max(0, (d.y - 0.3) / 0.7))); }
    const s = Math.pow(Math.max(0, d.dot(SUN)), 6) * 0.55;
    c.lerp(glow, s);
    c.convertSRGBToLinear();
    cols.push(c.r, c.g, c.b);
  }
  g.setAttribute("color", new THREE.Float32BufferAttribute(cols, 3));
  scene.add(new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, fog: false, depthWrite: false, toneMapped: false })));
  const glowTex = canvasTex(128, 128, (gc, w, h) => { const r = gc.createRadialGradient(64, 64, 0, 64, 64, 64); r.addColorStop(0, "rgba(255,252,240,1)"); r.addColorStop(0.12, "rgba(255,245,215,0.95)"); r.addColorStop(0.35, "rgba(255,225,170,0.25)"); r.addColorStop(1, "rgba(255,220,160,0)"); gc.fillStyle = r; gc.fillRect(0, 0, w, h); }, false);
  const sunS = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, blending: THREE.AdditiveBlending, fog: false, depthWrite: false, toneMapped: false }));
  sunS.position.copy(SUN).multiplyScalar(560); sunS.scale.setScalar(120); scene.add(sunS);
  const cloudTex = canvasTex(256, 128, (gc, w, h) => {
    for (let k = 0; k < 26; k++) { const x = rr(40, 216), y = rr(50, 90), r = rr(18, 42), gr = gc.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, "rgba(255,255,255,0.5)"); gr.addColorStop(1, "rgba(255,255,255,0)"); gc.fillStyle = gr; gc.fillRect(x - r, y - r, 2 * r, 2 * r); }
  }, false);
  for (let k = 0; k < 14; k++) {
    const a = Math.random() * Math.PI * 2, r = 380 + Math.random() * 160;
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: cloudTex, fog: false, depthWrite: false, transparent: true, opacity: 0.75 }));
    s.position.set(Math.cos(a) * r, 90 + Math.random() * 110, Math.sin(a) * r); s.scale.set(170 + Math.random() * 120, 60 + Math.random() * 30, 1);
    scene.add(s);
  }
}

