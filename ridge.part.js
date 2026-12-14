// ---------- Kessa Ridge: snowbound outpost kit ----------
Object.assign(TX, {
  snow: canvasTex(512, 512, (g, w, h) => {
    g.fillStyle = "#eef2f6"; g.fillRect(0, 0, w, h);
    for (let k = 0; k < 40; k++) { const x = rr(0, w), y = rr(0, h), r = rr(20, 90); wrap9(w, h, (dx, dy) => { const gr = g.createRadialGradient(x + dx, y + dy, 0, x + dx, y + dy, r); gr.addColorStop(0, `rgba(${rr(150, 180)},${rr(170, 190)},${rr(200, 220)},0.13)`); gr.addColorStop(1, "rgba(160,180,210,0)"); g.fillStyle = gr; g.fillRect(x + dx - r, y + dy - r, 2 * r, 2 * r); }); }
    // wind-blown ripples
    g.strokeStyle = "rgba(150,170,200,0.12)"; g.lineWidth = 2;
    for (let k = 0; k < 30; k++) { const y = rr(0, h), x = rr(0, w); g.beginPath(); for (let t = 0; t < 90; t += 6) g.lineTo(x + t, y + Math.sin(t * 0.08) * 3); g.stroke(); }
    const im = g.getImageData(0, 0, w, h), d = im.data;
    for (let i = 0; i < d.length; i += 4) { const n = (Math.random() - 0.5) * 14 + (Math.random() < 0.01 ? 16 : 0); d[i] += n; d[i + 1] += n; d[i + 2] += n; }
    g.putImageData(im, 0, 0);
  }),
  logs: canvasTex(256, 256, (g, w, h) => {
    for (let y = 0; y < h; y += 32) {
      const v = rr(-14, 14), gr = g.createLinearGradient(0, y, 0, y + 32);
      gr.addColorStop(0, rgba(70 + v, 48 + v, 32 + v)); gr.addColorStop(0.3, rgba(150 + v, 108 + v, 72 + v)); gr.addColorStop(0.65, rgba(128 + v, 90 + v, 58 + v)); gr.addColorStop(1, rgba(54 + v, 36 + v, 24 + v));
      g.fillStyle = gr; g.fillRect(0, y, w, 32);
      g.strokeStyle = "rgba(60,40,24,0.3)"; g.lineWidth = 1;
      for (let k = 0; k < 4; k++) { const yy = y + rr(6, 26); g.beginPath(); g.moveTo(0, yy); for (let x = 0; x <= w; x += 16) g.lineTo(x, yy + Math.sin(x * 0.04 + k) * 1.5); g.stroke(); }
      g.fillStyle = "rgba(230,236,244,0.55)"; g.fillRect(0, y + 1, w, 3); // snow caught on each log
    }
    grain(g, w, h, 14);
  }),
});
Object.assign(MAT, {
  snow: std({ map: TX.snow, roughness: 0.9 }),
  logs: std({ map: TX.logs, roughness: 0.9 }),
  rock: std({ flatShading: true, roughness: 0.95 }),
});
const SNOWW = "#f2f5f9";
function rockGeo(seed) {
  const g = new THREE.IcosahedronGeometry(1, 1), P = g.attributes.position, R = rng32(seed);
  const key = (x, y, z) => `${x.toFixed(3)},${y.toFixed(3)},${z.toFixed(3)}`, off = {};
  for (let i = 0; i < P.count; i++) { const k = key(P.getX(i), P.getY(i), P.getZ(i)); if (!(k in off)) off[k] = 0.78 + R() * 0.38; const f = off[k]; P.setXYZ(i, P.getX(i) * f, P.getY(i) * f, P.getZ(i) * f); }
  g.computeVertexNormals(); return g;
}
function boulder(b) {
  const h = b.h, seed = Math.floor(b.cx * 13 + b.cz * 7) & 1023;
  put("rock", rockGeo(seed), b.cx, h * 0.42, b.cz, "#7d8086", { sx: b.w * 0.56, sy: h * 0.62, sz: b.d * 0.56, ry: seed });
  put("rock", rockGeo(seed + 1), b.cx + b.w * 0.05, h * 0.78, b.cz, SNOWW, { sx: b.w * 0.42, sy: h * 0.26, sz: b.d * 0.42, ry: seed });
  put("rock", rockGeo(seed + 2), b.cx + b.w * 0.45, 0.3, b.cz - b.d * 0.4, "#6e7177", { sx: 0.45, sy: 0.4, sz: 0.5 });
}
function pine(x, z, s, trunkOnly) {
  put("wood", new THREE.CylinderGeometry(0.12 * s, 0.24 * s, 3 * s, 7), x, 1.5 * s, z, "#4d3a2a");
  if (trunkOnly) return;
  const tiers = 4;
  for (let k = 0; k < tiers; k++) {
    const r = (2.3 - k * 0.48) * s, y = (2.2 + k * 1.55) * s, hh = 2.6 * s, ry = k * 0.7 + x;
    put("leaf", new THREE.ConeGeometry(r, hh, 9), x, y, z, pick(["#26402f", "#2b4634", "#22392b"]), { ry });
    put("leaf", new THREE.ConeGeometry(r * 0.82, hh * 0.45, 9), x, y + hh * 0.18, z, SNOWW, { ry });
  }
}
function logCabin(b, big) {
  const w = b.x1 - b.x0, d = b.z1 - b.z0, cx = (b.x0 + b.x1) / 2, cz = (b.z0 + b.z1) / 2, h = b.h;
  box("stone", w + 0.2, 0.6, d + 0.2, cx, 0.3, cz, "#9a9a9a", { tu: 2, ao: true });
  box("logs", w, h - 0.6, d, cx, 0.6 + (h - 0.6) / 2, cz, "#ffffff", { tu: 2, tv: 2, ao: true, segH: Math.ceil(h / 0.6) });
  // corner log ends
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) for (let y = 0.8; y < h - 0.1; y += 0.5) put("wood", new THREE.CylinderGeometry(0.17, 0.17, 0.5, 8), cx + sx * (w / 2 + 0.05), y, cz + sz * (d / 2 + 0.05), "#8a6444", { rx: Math.PI / 2, ry: (y * 7) % 2 < 1 ? 0 : Math.PI / 2 });
  const ridgeX = w >= d, rise = Math.min(w, d) * 0.38;
  gableRoof(b.x0, b.x1, b.z0, b.z1, h, ridgeX, rise, 0.75, "#ffffff", "snow", SNOWW, "logs");
  // dark fascia under the snow
  if (ridgeX) for (const s of [-1, 1]) box("wood", w + 1.0, 0.18, 0.2, cx, h - rise * 0.75 / (Math.min(w, d) / 2) - 0.05, cz + s * (d / 2 + 0.7), "#3c2c20");
  else for (const s of [-1, 1]) box("wood", 0.2, 0.18, d + 1.0, cx + s * (w / 2 + 0.7), h - rise * 0.75 / (Math.min(w, d) / 2) - 0.05, cz, "#3c2c20");
  // stone chimney with smoke
  const chx = ridgeX ? b.x0 + 1.4 : cx + w * 0.22, chz = ridgeX ? cz + d * 0.22 : b.z0 + 1.4;
  box("stone", 0.9, rise + 1.6, 0.9, chx, h + (rise + 1.6) / 2 - 0.2, chz, "#8a8784", { tu: 1.5 });
  box("snow", 1.0, 0.12, 1.0, chx, h + rise + 1.42, chz, SNOWW);
  CHIMNEYS.push([chx, h + rise + 1.5, chz]);
  for (const fa of facesOf(b)) {
    const n = Math.max(1, Math.floor(fa.W / 3.4)), sp = fa.W / n;
    const [px, pz] = fpoint(fa, 0, 0.7), toCentre = fa.nx * -fa.cx + fa.nz * -fa.cz > 0;
    for (let i = 0; i < n; i++) {
      const u = -fa.W / 2 + sp * (i + 0.5), [qx, qz] = fpoint(fa, u, 0.7);
      if (!exposed(qx, qz)) continue;
      if (i === Math.floor(n / 2) && toCentre && exposed(px, pz)) { // door with a porch roof and lantern
        fbox("door", fa, u, 1.15, 0.03, 1.1, 2.1, 0.08, "#5a3b28", { stretch: true });
        fbox("wood", fa, u, 2.45, 0.08, 1.5, 0.14, 0.14, "#3c2c20");
        fbox("snow", fa, u, 2.75, 0.75, 2.2, 0.16, 1.6, SNOWW, { rx: -0.25 });
        fbox("lamp", fa, u + 0.95, 2.1, 0.18, 0.16, 0.24, 0.16, "#ffcf88");
        const [lx, lz] = fpoint(fa, u + 0.95, 0.25); LAMPS.push([lx, 2.1, lz, 1.6]);
        continue;
      }
      const lit = RND() < (big ? 0.6 : 0.4);
      fbox(lit ? "lamp" : "glass", fa, u, 2.2, 0.02, 1.0, 1.0, 0.03, lit ? "#ffc77a" : "#ffffff", { stretch: true });
      fbox("wood", fa, u, 2.2, 0.06, 1.16, 0.08, 0.1, "#3c2c20"); fbox("wood", fa, u, 2.2, 0.06, 0.08, 1.12, 0.1, "#3c2c20");
      fbox("wood", fa, u, 1.64, 0.12, 1.3, 0.1, 0.2, "#3c2c20");
      fbox("snow", fa, u, 1.72, 0.14, 1.26, 0.06, 0.2, SNOWW);
      for (const s of [-1, 1]) fbox("wood", fa, u + s * 0.68, 2.2, 0.06, 0.32, 1.1, 0.05, "#7a3a2a");
    }
  }
  // drift against the walls
  for (const fa of facesOf(b)) fbox("snow", fa, 0, 0.12, 0.25, fa.W + 0.6, 0.5, 0.7, SNOWW, { rx: 0.35 });
}
function sandbags(b) {
  const lng = b.w >= b.d, L = lng ? b.w : b.d, n = Math.max(2, Math.round(L / 0.62));
  for (let row = 0; row < 3; row++) for (let k = 0; k < n - (row & 1); k++) {
    const t = -L / 2 + (L / n) * (k + 0.5 + (row & 1) * 0.5), y = 0.17 + row * 0.3;
    const x = lng ? b.cx + t : b.cx, z = lng ? b.cz : b.cz + t;
    put("fabric", new THREE.SphereGeometry(1, 8, 5), x, y, z, pick(["#a3946e", "#9a8b66", "#ab9c78"]), { sx: lng ? 0.33 : 0.28, sy: 0.17, sz: lng ? 0.28 : 0.33 });
  }
  box("snow", lng ? b.w : b.w + 0.1, 0.08, lng ? b.d + 0.1 : b.d, b.cx, b.h - 0.04, b.cz, SNOWW);
}
function logPile(b) {
  const lng = b.w >= b.d, L = lng ? b.w : b.d, Wd = lng ? b.d : b.w, rows = [3, 2, 1];
  let y = 0.2;
  for (const n of rows) {
    for (let k = 0; k < n; k++) {
      const off = (k - (n - 1) / 2) * 0.38, x = lng ? b.cx : b.cx + off, z = lng ? b.cz + off : b.cz;
      put("wood", new THREE.CylinderGeometry(0.19, 0.19, L, 9), x, y, z, pick(["#7a5638", "#6d4c31", "#856044"]), lng ? { rz: Math.PI / 2 } : { rx: Math.PI / 2 });
      for (const s of [-1, 1]) put("plain", new THREE.CircleGeometry(0.17, 9), lng ? b.cx + s * (L / 2 + 0.005) : x, y, lng ? z : b.cz + s * (L / 2 + 0.005), "#d2b48a", { ry: lng ? s * Math.PI / 2 : s > 0 ? 0 : Math.PI });
    }
    y += 0.33;
  }
  box("snow", lng ? L : 0.5, 0.1, lng ? 0.5 : L, b.cx, y - 0.12, b.cz, SNOWW);
  for (const s of [-1, 1]) box("wood", lng ? 0.1 : Wd + 0.2, 1.1, lng ? Wd + 0.2 : 0.1, lng ? b.cx + s * (L / 2 - 0.3) : b.cx, 0.55, lng ? b.cz : b.cz + s * (L / 2 - 0.3), "#4d3a2a");
}
function towerPost(b) { box("wood", b.w, b.h, b.d, b.cx, b.h / 2, b.cz, "#5e4532", { ao: true }); }
function towerDeck(b) {
  const y = b.y0, cx = b.cx, cz = b.cz, w = b.w, d = b.d;
  box("wood", w, b.h - y, d, cx, (y + b.h) / 2, cz, "#6d5038", { tu: 1 });
  box("snow", w, 0.06, d, cx, b.h + 0.03, cz, SNOWW);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) box("wood", 0.12, 3.0, 0.12, cx + sx * (w / 2 - 0.1), b.h + 1.5, cz + sz * (d / 2 - 0.1), "#5e4532");
  for (const s of [-1, 1]) { box("wood", w, 0.1, 0.08, cx, b.h + 1.0, cz + s * (d / 2 - 0.1), "#5e4532"); box("wood", 0.08, 0.1, d, cx + s * (w / 2 - 0.1), b.h + 1.0, cz, "#5e4532"); }
  for (const s of [-1, 1]) box("logs", w - 0.2, 0.9, 0.06, cx, b.h + 0.5, cz + s * (d / 2 - 0.1), "#ffffff", { tu: 2 });
  box("logs", 0.06, 0.9, d - 0.2, cx + (w / 2 - 0.1), b.h + 0.5, cz, "#ffffff", { tu: 2 });
  gableRoof(b.x0 - 0.2, b.x1 + 0.2, b.z0 - 0.2, b.z1 + 0.2, b.h + 3.0, true, 0.9, 0.3, "#ffffff", "snow", SNOWW, "logs");
  // ladder up the side facing the centre
  const lx = cx + Math.sign(-cx || 1) * (w / 2 + 0.05);
  for (const s of [-0.25, 0.25]) box("wood", 0.06, b.h, 0.06, lx, b.h / 2, cz + s, "#5e4532");
  for (let yy = 0.3; yy < b.h; yy += 0.35) box("wood", 0.05, 0.05, 0.5, lx, yy, cz, "#5e4532");
  box("metal", 0.3, 0.3, 0.4, cx, b.h + 2.6, cz, "#2f3133"); LAMPS.push([cx, b.h + 2.55, cz, 1.4]);
}
function radioMast(b) {
  box("conc", b.w, b.h, b.d, b.cx, b.h / 2, b.cz, "#b9b6ae", { tu: 2, ao: true });
  box("snow", b.w + 0.1, 0.1, b.d + 0.1, b.cx, b.h + 0.05, b.cz, SNOWW);
  const H = 20, base = b.h, r0 = 0.6, r1 = 0.18;
  const corner = (k, y) => { const t = (y - base) / H, r = r0 + (r1 - r0) * t, a = k * Math.PI / 2 + Math.PI / 4; return new THREE.Vector3(b.cx + Math.cos(a) * r, y, b.cz + Math.sin(a) * r); };
  for (let k = 0; k < 4; k++) seg("metal", corner(k, base), corner(k, base + H), 0.07, k % 2 ? "#c8302a" : "#e8e4dc");
  for (let y = base; y < base + H - 0.1; y += 1.6) for (let k = 0; k < 4; k++) seg("metal", corner(k, y), corner((k + 1) % 4, y + 1.6), 0.035, "#9a9da0");
  put("metal", new THREE.SphereGeometry(0.75, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), b.cx + 0.4, base + 12, b.cz, "#e6e6e2", { rz: -Math.PI / 2 });
  put("metal", new THREE.SphereGeometry(0.6, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), b.cx - 0.35, base + 8, b.cz + 0.2, "#e6e6e2", { rz: Math.PI / 2 });
  box("lamp", 0.22, 0.22, 0.22, b.cx, base + H + 0.15, b.cz, "#ff4a3a"); LAMPS.push([b.cx, base + H + 0.15, b.cz, 2.4]);
  for (const k of [0, 1, 2, 3]) { // guy wires to anchors in the snow
    const a = k * Math.PI / 2 + Math.PI / 4, ax = b.cx + Math.cos(a) * 7, az = b.cz + Math.sin(a) * 7;
    seg("metal", new THREE.Vector3(ax, 0.1, az), corner(k, base + H * 0.7), 0.018, "#3a3c3e");
    box("conc", 0.4, 0.2, 0.4, ax, 0.1, az, "#9a9790");
  }
}
function snowcat(b) {
  const lng = b.d >= b.w, L = lng ? b.d : b.w, Wd = lng ? b.w : b.d, cx = b.cx, cz = b.cz;
  const B = (w, h, d, ox, y, oz, col, mat = "plain") => box(mat, lng ? w : d, h, lng ? d : w, cx + (lng ? ox : oz), y, cz + (lng ? oz : ox), col);
  for (const s of [-1, 1]) { B(0.55, 0.8, L, s * (Wd / 2 - 0.27), 0.4, 0, "#262829"); for (let k = -2; k <= 2; k++) put("metal", new THREE.CylinderGeometry(0.28, 0.28, 0.58, 12), cx + (lng ? s * (Wd / 2 - 0.27) : k * L * 0.18), 0.38, cz + (lng ? k * L * 0.18 : s * (Wd / 2 - 0.27)), "#3a3c3d", { rz: lng ? Math.PI / 2 : 0, rx: lng ? 0 : Math.PI / 2 }); }
  B(Wd - 1.1, 0.6, L - 0.3, 0, 0.75, 0, "#d8642a");
  B(Wd, 0.7, L * 0.55, 0, 1.35, -L * 0.18, "#e06e2e");
  B(Wd - 0.15, 0.8, L * 0.38, 0, 1.95, L * 0.14, "#e06e2e");
  B(Wd - 0.1, 0.55, 0.04, 0, 2.0, L * 0.14 - L * 0.19 - 0.01, "#ffffff", "glass");
  for (const s of [-1, 1]) B(0.04, 0.5, L * 0.3, s * (Wd / 2 - 0.06), 2.0, L * 0.14, "#ffffff", "glass");
  B(Wd, 0.1, L * 0.4, 0, 2.4, L * 0.14, SNOWW, "snow");
  B(Wd + 0.4, 0.5, 0.2, 0, 0.6, -L / 2 - 0.25, "#9aa0a4", "metal"); // blade
  for (const s of [-1, 1]) B(0.2, 0.14, 0.06, s * (Wd / 2 - 0.3), 1.45, -L / 2 + 0.24, "#fff4d0", "lamp");
}
let CHIMNEYS = [];
function ridgeContent(boxes) {
  const houses = boxes.filter((b) => b.kind === 2);
  CHIMNEYS = [];
  SOLIDS = houses.slice();
  for (const b of houses) logCabin(b, b.w * b.d > 50);
  for (const b of boxes) {
    if (b.kind === 1) box("crate", b.w, b.h - b.y0, b.d, b.cx, (b.y0 + b.h) / 2, b.cz, pick(["#a89069", "#8f7a58"]), { stretch: true });
    if (b.kind === 1 && b.y0 < 0.1) box("snow", b.w + 0.02, 0.07, b.d + 0.02, b.cx, b.h + 0.035, b.cz, SNOWW);
    else if (b.kind === 3) sandbags(b);
    else if (b.kind === 4) towerPost(b);
    else if (b.kind === 5) towerDeck(b);
    else if (b.kind === 8) snowcat(b);
    else if (b.kind === 9) drum(b);
    else if (b.kind === 15) radioMast(b);
    else if (b.kind === 16) boulder(b);
    else if (b.kind === 17) logPile(b);
    else if (b.kind === 18) pine(b.cx, b.cz, 1.25);
  }
  // perimeter: a log palisade with snowbanks, the forest beyond
  for (const side of [0, 1, 2, 3]) {
    for (let t = -HALF; t < HALF; t += 0.42) {
      const h = 2.6 + hash3(t, side, 0, 9) * 0.9, x = side < 2 ? (side ? HALF + 0.25 : -HALF - 0.25) : t, z = side < 2 ? t : (side === 3 ? HALF + 0.25 : -HALF - 0.25);
      put("wood", new THREE.CylinderGeometry(0.2, 0.22, h, 7), x, h / 2, z, pick(["#5e4532", "#6d5038", "#56402e"]));
      put("leaf", new THREE.ConeGeometry(0.2, 0.35, 7), x, h + 0.17, z, "#4d3a2a");
    }
    const alongX = side >= 2, c = side < 2 ? (side ? HALF : -HALF) : (side === 3 ? HALF : -HALF);
    if (alongX) { box("snow", 2 * HALF + 2, 1.0, 1.6, 0, 0.2, c - Math.sign(c) * 0.6, SNOWW, { rx: Math.sign(c) * 0.5 }); box("leaf", 2 * HALF, 0.12, 0.16, 0, 1.6, c, "#4a3626"); box("leaf", 2 * HALF, 0.12, 0.16, 0, 2.4, c, "#4a3626"); }
    else { box("snow", 1.6, 1.0, 2 * HALF + 2, c - Math.sign(c) * 0.6, 0.2, 0, SNOWW, { rz: -Math.sign(c) * 0.5 }); box("leaf", 0.16, 0.12, 2 * HALF, c, 1.6, 0, "#4a3626"); box("leaf", 0.16, 0.12, 2 * HALF, c, 2.4, 0, "#4a3626"); }
  }
  // gates where the teams spawn
  for (const s of [-1, 1]) { const x = s * (HALF + 0.3); for (const z of [-3.2, 3.2]) box("wood", 0.4, 5, 0.4, x, 2.5, z, "#4d3a2a"); box("wood", 0.4, 0.5, 7, x, 4.8, 0, "#4d3a2a"); box("snow", 0.6, 0.12, 7.2, x, 5.1, 0, SNOWW); }
  // forest outside the wall, mountains on the horizon
  for (let k = 0; k < 220; k++) {
    const a = RND() * Math.PI * 2, r = HALF * 1.45 + RND() * 46, x = Math.cos(a) * r, z = Math.sin(a) * r;
    if (Math.max(Math.abs(x), Math.abs(z)) < HALF + 3) continue;
    pine(x, z, 1.2 + RND() * 1.2);
  }
  for (let k = 0; k < 18; k++) {
    const a = (k / 18) * Math.PI * 2 + RND() * 0.2, r = 230 + RND() * 90, H = 70 + RND() * 90, R0 = 70 + RND() * 60;
    put("rock", new THREE.ConeGeometry(R0, H, 7, 1), Math.cos(a) * r, H / 2 - 2, Math.sin(a) * r, pick(["#7d8794", "#6f7a88", "#8a93a0"]), { ry: RND() * 3 });
    put("rock", new THREE.ConeGeometry(R0 * 0.48, H * 0.48, 7, 1), Math.cos(a) * r, H * 0.76 - 2, Math.sin(a) * r, "#f4f7fb", { ry: RND() * 3 });
  }
  const foot = [];
  for (const b of houses) foot.push({ x0: b.x0, x1: b.x1, z0: b.z0, z1: b.z1, s: 0.45, r: 1.4 });
  for (const b of boxes) if (b.kind !== 2 && b.kind !== 0 && b.kind !== 5 && b.y0 < 0.3) foot.push({ x0: b.x0, x1: b.x1, z0: b.z0, z1: b.z1, s: 0.35, r: 0.6 });
  return {
    foot,
    ground(gr, aoAt) {
      const g = new THREE.Mesh(groundPlane(2 * HALF, 2 * HALF, 0, 120, 120, 9, 0, aoAt, "#ffffff"), std({ map: TX.snow, roughness: 0.92 }));
      g.receiveShadow = true; gr.add(g);
      // trodden paths linking the gates through the centre
      const path = new THREE.Mesh(new THREE.PlaneGeometry(2 * HALF, 3.2), new THREE.MeshStandardMaterial({ color: lin("#c9cdd2"), roughness: 1, transparent: true, opacity: 0.55, depthWrite: false }));
      path.rotation.x = -Math.PI / 2; path.position.y = 0.012; gr.add(path);
      const outer = new THREE.Mesh(new THREE.PlaneGeometry(1400, 1400), new THREE.MeshStandardMaterial({ color: lin("#e4e9ef"), roughness: 1 }));
      outer.rotation.x = -Math.PI / 2; outer.position.y = -0.05; gr.add(outer);
    },
  };
}
// falling snow: a box of flakes that follows the camera; only drawn on the ridge
const SNOW = (() => {
  const N = TOUCH ? 900 : 1800, pos = new Float32Array(N * 3), vel = new Float32Array(N);
  for (let i = 0; i < N; i++) { pos[i * 3] = rr(-25, 25); pos[i * 3 + 1] = rr(0, 22); pos[i * 3 + 2] = rr(-25, 25); vel[i] = rr(0.9, 1.8); }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  const tex = canvasTex(32, 32, (gc, w, h) => { const r = gc.createRadialGradient(16, 16, 0, 16, 16, 16); r.addColorStop(0, "rgba(255,255,255,1)"); r.addColorStop(0.5, "rgba(255,255,255,0.5)"); r.addColorStop(1, "rgba(255,255,255,0)"); gc.fillStyle = r; gc.fillRect(0, 0, w, h); }, false);
  const pts = new THREE.Points(g, new THREE.PointsMaterial({ map: tex, size: 0.09, transparent: true, depthWrite: false, opacity: 0.9, color: 0xffffff }));
  pts.frustumCulled = false; pts.visible = false; scene.add(pts);
  let t = 0;
  return {
    pts,
    update(dt) {
      pts.visible = MAPID === 2; if (!pts.visible) return;
      t += dt; const cx = camera.position.x, cy = camera.position.y, cz = camera.position.z, wx = Math.sin(t * 0.3) * 0.6 + 0.8;
      for (let i = 0; i < N; i++) {
        const o = i * 3;
        pos[o] += (wx + Math.sin(t * 1.3 + i) * 0.3) * dt; pos[o + 1] -= vel[i] * dt; pos[o + 2] += Math.cos(t * 1.1 + i * 0.7) * 0.25 * dt;
        if (pos[o + 1] < cy - 6) pos[o + 1] += 22;
        if (pos[o] - cx > 25) pos[o] -= 50; else if (pos[o] - cx < -25) pos[o] += 50;
        if (pos[o + 2] - cz > 25) pos[o + 2] -= 50; else if (pos[o + 2] - cz < -25) pos[o + 2] += 50;
        if (pos[o + 1] > cy + 16) pos[o + 1] -= 22;
      }
      g.attributes.position.needsUpdate = true;
    },
  };
})();
let chimT = 0;
function updateChimneys(dt) {
  if (MAPID !== 2) return;
  chimT -= dt; if (chimT > 0) return; chimT = 0.35;
  for (const c of CHIMNEYS) addPuff(new THREE.Vector3(c[0] + rr(-0.1, 0.1), c[1], c[2] + rr(-0.1, 0.1)), 0xcfd3d8, 0.6, 3.5, 1.0);
}

