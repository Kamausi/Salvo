// ---------- Ferro Yard: industrial kit ----------
const CONTAINER_COLS = ["#b83a2b", "#2d5f8a", "#d18a2c", "#3f7a4f", "#7a7f84", "#8f2f3f", "#c9a83a", "#30646a", "#d7d3c8"];
const SHED_WALLS = ["#8b3a2e", "#5f7a7d", "#c2ad86", "#76845f", "#949ca0", "#b0743a", "#4d5d6e"];
function indStyle() {
  const wall = pick(SHED_WALLS);
  return { wall, trim: mixHex(wall, "#202020", 0.45), door: pick(["#8d9396", "#c9a32e", "#6d7a84", "#a54a36"]), roof: "#6f7375", sign: pick(["#1f3b5a", "#7a2a22", "#2a4a30", "#d8d2c2"]) };
}
function yardLamp(fa, u, y) {
  fbox("metal", fa, u, y + 0.1, 0.22, 0.06, 0.06, 0.44, "#2d2f30");
  fbox("metal", fa, u, y, 0.45, 0.42, 0.1, 0.26, "#3a3c3d");
  fbox("lamp", fa, u, y - 0.06, 0.45, 0.36, 0.02, 0.2, "#ffd9a0");
  const [x, z] = fpoint(fa, u, 0.45); LAMPS.push([x, y - 0.2, z, 2.2]);
}
function rollerDoor(fa, u, S) {
  fbox("roller", fa, u, 1.95, 0.03, 3.6, 3.9, 0.06, S.door, { stretch: true });
  fbox("metal", fa, u, 4.12, 0.2, 3.95, 0.44, 0.4, "#565a5c");
  for (const s of [-1, 1]) fbox("metal", fa, u + s * 1.88, 2.0, 0.06, 0.12, 4.0, 0.12, "#3e4244");
  for (const s of [-1, 1]) fbox("hazard", fa, u + s * 2.25, 0.6, 0.18, 0.18, 1.2, 0.18, "#ffffff", { stretch: true });
  yardLamp(fa, u, 4.7);
}
function shed(b, S, onlyFace) {
  const w = b.x1 - b.x0, d = b.z1 - b.z0, cx = (b.x0 + b.x1) / 2, cz = (b.z0 + b.z1) / 2, h = b.h;
  box("corr", w, h, d, cx, h / 2, cz, S.wall, { tu: 1.2, tv: 3, ao: true, segH: Math.max(2, Math.ceil(h / 0.6)) });
  box("conc", w + 0.08, 0.9, d + 0.08, cx, 0.45, cz, "#a8a59e", { tu: 3, ao: true, segH: 2 });
  box("plain", w + 0.14, 0.42, d + 0.14, cx, h - 0.21, cz, S.trim);
  const ridgeX = w >= d;
  gableRoof(b.x0, b.x1, b.z0, b.z1, h, ridgeX, Math.min(w, d) * 0.1, 0.35, S.wall, "corr", S.roof, "corr");
  for (const fa of facesOf(b)) {
    if (onlyFace && fa.id !== onlyFace) continue;
    if (fa.W < 3) continue;
    const [px, pz] = fpoint(fa, 0, 0.7), mid = exposed(px, pz);
    if (mid && fa.W >= 8) rollerDoor(fa, 0, S);
    const nb = Math.max(1, Math.floor(fa.W / 3.2)), sp = fa.W / nb;
    for (let i = 0; i < nb; i++) {
      const u = -fa.W / 2 + sp * (i + 0.5);
      const [qx, qz] = fpoint(fa, u, 0.7);
      if (!exposed(qx, qz)) continue;
      if (h > 5.5) { // clerestory windows high on the wall
        fbox("glass", fa, u, h - 1.7, 0.02, sp - 0.9, 0.85, 0.03, "#ffffff", { stretch: true });
        fbox("metal", fa, u, h - 1.24, 0.05, sp - 0.8, 0.07, 0.08, "#3e4244");
        fbox("metal", fa, u, h - 2.16, 0.07, sp - 0.8, 0.07, 0.14, "#3e4244");
      }
      if (Math.abs(u) > 2.6 && RND() < 0.3) { // personnel door with a little canopy
        fbox("door", fa, u, 1.1, 0.02, 1.0, 2.2, 0.06, "#7d8488", { stretch: true });
        fbox("metal", fa, u, 2.45, 0.4, 1.4, 0.06, 0.8, "#4a4e50");
        yardLamp(fa, u, 2.8);
      }
    }
    if (mid && fa.W >= 8 && RND() < 0.6) { // company sign high on the wall
      const sw = Math.min(fa.W - 2, 6);
      fbox("plain", fa, 0, h - 0.95, 0.06, sw, 0.6, 0.05, S.sign);
      const n = 5 + Math.floor(RND() * 4), lw = (sw - 0.6) / n, ink = S.sign === "#d8d2c2" ? "#2a2826" : "#efe9dc";
      for (let k = 0; k < n; k++) fbox("plain", fa, -(sw - 0.6) / 2 + lw * (k + 0.5), h - 0.95, 0.09, lw * 0.72, 0.3, 0.01, ink);
    }
    if (RND() < 0.5) { const ue = (RND() < 0.5 ? -1 : 1) * (fa.W / 2 - 0.2), [ex, ez] = fpoint(fa, ue, 0.7); if (exposed(ex, ez)) fput("metal", new THREE.CylinderGeometry(0.07, 0.07, h, 6), fa, ue, h / 2, 0.1, "#55595b"); }
  }
  for (let k = 0; k < Math.floor(Math.max(w, d) / 5); k++) { // roof vents
    const vx = ridgeX ? b.x0 + 2 + k * 5 : cx, vz = ridgeX ? cz : b.z0 + 2 + k * 5;
    put("metal", new THREE.CylinderGeometry(0.28, 0.28, 0.7, 10), vx, h + Math.min(w, d) * 0.1 + 0.3, vz, "#8a8e90");
    put("metal", new THREE.ConeGeometry(0.42, 0.25, 10), vx, h + Math.min(w, d) * 0.1 + 0.75, vz, "#7a7e80");
  }
}
function office(b) {
  const w = b.x1 - b.x0, d = b.z1 - b.z0, cx = (b.x0 + b.x1) / 2, cz = (b.z0 + b.z1) / 2, h = b.h;
  box("conc", w, h, d, cx, h / 2, cz, "#c7c3ba", { tu: 3, ao: true, segH: Math.ceil(h / 0.6) });
  const floors = Math.floor(h / 3);
  for (const fa of facesOf(b)) {
    const [px, pz] = fpoint(fa, 0, 0.7);
    if (!exposed(px, pz)) continue;
    for (let f = 0; f < floors; f++) {
      const y = f * 3 + 1.7;
      if (f === 0 && fa.nx * -fa.cx + fa.nz * -fa.cz > 0) { // entrance facing the yard
        fbox("glass", fa, 0, 1.25, 0.02, 2.2, 2.4, 0.03, "#ffffff", { stretch: true });
        fbox("metal", fa, 0, 2.75, 0.8, 3.4, 0.12, 1.6, "#3e4244");
        fbox("plain", fa, 0, 3.35, 0.06, 3.0, 0.5, 0.06, "#1f3b5a");
        for (let k = 0; k < 6; k++) fbox("plain", fa, -1.1 + k * 0.44, 3.35, 0.095, 0.3, 0.24, 0.01, "#efe9dc");
        yardLamp(fa, 1.9, 2.9); yardLamp(fa, -1.9, 2.9);
        continue;
      }
      fbox("glass", fa, 0, y, 0.02, fa.W - 0.8, 1.3, 0.03, "#ffffff", { stretch: true });
      for (let u = -fa.W / 2 + 0.4; u <= fa.W / 2 - 0.39; u += 1.5) fbox("metal", fa, u, y, 0.05, 0.06, 1.34, 0.06, "#55595b");
      fbox("conc", fa, 0, y - 0.75, 0.08, fa.W + 0.1, 0.16, 0.16, "#d6d2c9", { tu: 3 });
    }
  }
  box("conc", w + 0.2, 0.5, d + 0.2, cx, h + 0.25, cz, "#b8b4ab", { tu: 3 });
  for (let k = 0; k < 3; k++) box("metal", 1.2, 0.8, 0.9, b.x0 + 1.2 + k * 1.8, h + 0.4, cz - 1.5, "#c9cbc8");
  put("metal", new THREE.CylinderGeometry(0.04, 0.04, 4, 5), cx + 1.5, h + 2, cz + 1.5, "#4a4a46");
  LAMPS.push([cx + 1.5, h + 4.05, cz + 1.5, 0.8]);
  box("lamp", 0.12, 0.12, 0.12, cx + 1.5, h + 4.05, cz + 1.5, "#ff5040");
}
function container(b) {
  const alongX = b.w >= b.d, col = pick(CONTAINER_COLS), h = b.h - b.y0, y0 = b.y0, L = alongX ? b.w : b.d, Wd = alongX ? b.d : b.w;
  box("corr", b.w - 0.04, h - 0.06, b.d - 0.04, b.cx, y0 + h / 2, b.cz, col, { tu: 0.35, tv: 2.6 });
  const dark = mixHex(col, "#1a1a1a", 0.45);
  for (const yy of [y0 + 0.06, y0 + h - 0.06]) for (const s of [-1, 1]) {
    if (alongX) box("plain", b.w, 0.12, 0.12, b.cx, yy, b.cz + s * (Wd / 2 - 0.05), dark);
    else box("plain", 0.12, 0.12, b.d, b.cx + s * (Wd / 2 - 0.05), yy, b.cz, dark);
  }
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) for (const yy of [y0 + 0.09, y0 + h - 0.09]) box("metal", 0.18, 0.18, 0.18, b.cx + sx * (b.w / 2 - 0.09), yy, b.cz + sz * (b.d / 2 - 0.09), "#2a2b2c");
  // doors at one end: locking bars and a centre seam
  const end = RND() < 0.5 ? -1 : 1, ex = alongX ? b.cx + end * (b.w / 2 + 0.005) : b.cx, ez = alongX ? b.cz : b.cz + end * (b.d / 2 + 0.005);
  for (let k = 0; k < 4; k++) {
    const off = -Wd / 2 + Wd * (0.14 + k * 0.24);
    if (alongX) box("metal", 0.05, h - 0.3, 0.04, ex + end * 0.03, y0 + h / 2, b.cz + off, "#3a3b3c");
    else box("metal", 0.04, h - 0.3, 0.05, b.cx + off, y0 + h / 2, ez + end * 0.03, "#3a3b3c");
  }
  // a stencilled logo band on one long side
  const side = RND() < 0.5 ? -1 : 1;
  for (let k = 0; k < 5; k++) {
    const t = -L * 0.3 + k * L * 0.12;
    if (alongX) box("plain", L * 0.09, 0.32, 0.01, b.cx + t, y0 + h * 0.62, b.cz + side * (Wd / 2 + 0.01), "#efece4");
    else box("plain", 0.01, 0.32, L * 0.09, b.cx + side * (Wd / 2 + 0.01), y0 + h * 0.62, b.cz + t, "#efece4");
  }
}
function boxcar(b) {
  const L = b.w, Wd = b.d, h = b.h, col = pick(["#6e3b2a", "#4a5a6a", "#7a4a2a", "#5a5d44"]);
  box("corr", L - 0.1, h - 1.05, Wd - 0.1, b.cx, 1.05 + (h - 1.05) / 2, b.cz, col, { tu: 0.45, tv: 2.8 });
  box("plain", L, 0.12, Wd, b.cx, h - 0.04, b.cz, mixHex(col, "#222", 0.4));
  box("metal", L - 0.4, 0.3, Wd - 0.5, b.cx, 0.9, b.cz, "#2a2b2b");
  for (const s of [-1, 1]) {
    const bx = b.cx + s * (L / 2 - 1.5);
    box("metal", 2.3, 0.35, Wd - 0.55, bx, 0.6, b.cz, "#2f3030");
    for (const wx of [-0.75, 0.75]) for (const wz of [-0.72, 0.72]) put("metal", new THREE.CylinderGeometry(0.42, 0.42, 0.12, 14), bx + wx, 0.42, b.cz + wz, "#3b3c3c", { rx: Math.PI / 2 });
    box("metal", 0.35, 0.25, 0.3, b.cx + s * (L / 2 + 0.1), 0.95, b.cz, "#2a2b2b");
    for (let k = 0; k < 6; k++) box("metal", 0.03, 0.03, 0.45, b.cx + s * (L / 2 + 0.03), 1.3 + k * 0.38, b.cz - Wd / 2 + 0.3, "#d8d0b8");
  }
  for (const s of [-1, 1]) { // sliding doors and their rails
    box("corr", 2.6, h - 1.4, 0.06, b.cx, 1.05 + (h - 1.4) / 2 + 0.15, b.cz + s * (Wd / 2), mixHex(col, "#111", 0.25), { tu: 0.45, tv: 2.6 });
    box("metal", L - 0.4, 0.08, 0.08, b.cx, h - 0.25, b.cz + s * (Wd / 2 + 0.03), "#2a2b2b");
    for (let k = 0; k < 3; k++) box("plain", 0.4, 0.22, 0.01, b.cx - L * 0.32 + k * 0.5, 2.4, b.cz + s * (Wd / 2 + 0.005), "#e9e4d8");
  }
}
function fuelTank(b) {
  const r = b.w / 2 * 0.96, h = b.h;
  put("conc", new THREE.CylinderGeometry(r + 0.2, r + 0.25, 0.3, 24), b.cx, 0.15, b.cz, "#9e9b94");
  put("metal", new THREE.CylinderGeometry(r, r, h - 0.9, 28), b.cx, 0.3 + (h - 0.9) / 2, b.cz, "#d9dbd6");
  put("metal", new THREE.SphereGeometry(r, 28, 8, 0, Math.PI * 2, 0, Math.PI / 2), b.cx, h - 0.6, b.cz, "#d0d2cd", { sy: 0.33 });
  for (const y of [1.4, 2.8, 4.2]) if (y < h - 0.8) put("metal", new THREE.CylinderGeometry(r + 0.03, r + 0.03, 0.08, 28), b.cx, y, b.cz, "#a9aca8");
  const a = Math.atan2(-b.cz, -b.cx), lx = b.cx + Math.cos(a) * (r + 0.12), lz = b.cz + Math.sin(a) * (r + 0.12), tx = -Math.sin(a) * 0.2, tz = Math.cos(a) * 0.2;
  for (const s of [-1, 1]) put("metal", new THREE.BoxGeometry(0.05, h - 0.4, 0.05), lx + tx * s, (h - 0.4) / 2 + 0.3, lz + tz * s, "#4a4c4d");
  for (let y = 0.6; y < h - 0.5; y += 0.32) seg("metal", new THREE.Vector3(lx - tx, y, lz - tz), new THREE.Vector3(lx + tx, y, lz + tz), 0.035, "#4a4c4d");
  put("plain", new THREE.BoxGeometry(0.55, 0.55, 0.02), b.cx + Math.cos(a) * (r + 0.02), 2.2, b.cz + Math.sin(a) * (r + 0.02), "#c8302a", { ry: Math.PI / 2 - a, rz: Math.PI / 4 });
}
function craneLeg(b) {
  const h = b.h;
  box("plain", 0.6, h, 0.6, b.cx, h / 2, b.cz, "#dcaa2a", { ao: true });
  box("hazard", 0.62, 1.4, 0.62, b.cx, 0.7, b.cz, "#ffffff", { tu: 0.6 });
  box("metal", 1.1, 0.5, 1.6, b.cx, 0.25, b.cz, "#2f3132");
  for (const s of [-1, 1]) put("metal", new THREE.CylinderGeometry(0.22, 0.22, 0.14, 12), b.cx + s * 0.45, 0.22, b.cz, "#3b3c3c", { rz: Math.PI / 2 });
}
function craneBeam(b) {
  box("plain", b.w, b.h - b.y0, b.d, b.cx, (b.y0 + b.h) / 2, b.cz, "#dcaa2a");
  box("metal", b.w + 0.02, 0.06, b.d + 0.02, b.cx, b.h + 0.03, b.cz, "#5a5c5d");
}
function jersey(b) {
  const lng = b.w >= b.d;
  box("conc", b.w, b.h * 0.42, lng ? b.d + 0.16 : b.d, b.cx, b.h * 0.21, b.cz, "#b9b6ae", { tu: 2, ao: true });
  box("conc", lng ? b.w : b.w * 0.55, b.h * 0.6, lng ? b.d * 0.55 : b.d, b.cx, b.h * 0.42 + b.h * 0.29, b.cz, "#c4c1b9", { tu: 2 });
  box("hazard", lng ? b.w * 0.25 : b.w * 0.57, 0.16, lng ? b.d * 0.57 : b.d * 0.25, b.cx, b.h * 0.72, b.cz, "#ffffff", { tu: 0.6 });
}
function drum(b) {
  const col = pick(["#2f5d8a", "#b8392e", "#d8b23a", "#3f6e4a", "#6a6e72"]);
  put("metal", new THREE.CylinderGeometry(0.29, 0.29, 0.95, 16), b.cx, 0.475, b.cz, col);
  for (const y of [0.32, 0.64]) put("metal", new THREE.CylinderGeometry(0.3, 0.3, 0.03, 16), b.cx, y, b.cz, mixHex(col, "#111", 0.35));
  put("metal", new THREE.CylinderGeometry(0.285, 0.285, 0.02, 16), b.cx, 0.955, b.cz, mixHex(col, "#fff", 0.15));
}
function portCrane(cx, cz, col) {
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) box("plain", 1.2, 34, 1.2, cx + sx * 7, 17, cz + sz * 9, col);
  for (const sz of [-1, 1]) box("plain", 16, 1.6, 1.4, cx, 34, cz + sz * 9, col);
  for (const sx of [-1, 1]) box("plain", 1.4, 1.6, 19, cx + sx * 7, 34, cz, col);
  box("plain", 64, 2.2, 3, cx + 18, 40, cz, col);
  box("plain", 6, 5, 5, cx - 4, 43, cz, "#e8e6e0");
  for (const s of [-1, 1]) seg("metal", new THREE.Vector3(cx - 6, 52, cz + s * 1.2), new THREE.Vector3(cx + 46, 41, cz + s * 1.2), 0.25, "#4a4c4d");
  box("plain", 2, 10, 1.2, cx - 6, 47, cz, col);
  LAMPS.push([cx + 50, 40, cz, 6]);
}

function yardContent(boxes) {
  const houses = boxes.filter((b) => b.kind === 2);
  // perimeter: warehouses and stretches of concrete wall topped with fencing
  const PSEG = [];
  for (const side of ["W", "E", "S", "N"]) {
    let s = -HALF - 10;
    while (s < HALF + 10) {
      const w = 7 + RND() * 7, wall = RND() < 0.35, h = wall ? 3.4 : 7 + RND() * 4;
      let b;
      if (side === "W") b = { x0: -HALF - 12, x1: -HALF, z0: s, z1: s + w, h };
      if (side === "E") b = { x0: HALF, x1: HALF + 12, z0: s, z1: s + w, h };
      if (side === "S") b = { x0: s, x1: s + w, z0: -HALF - 12, z1: -HALF, h };
      if (side === "N") b = { x0: s, x1: s + w, z0: HALF, z1: HALF + 12, h };
      PSEG.push({ b, side, wall }); s += w;
    }
  }
  SOLIDS = houses.concat(PSEG.map((q) => q.b));
  for (const b of houses) { if (b.h >= 9) office(b); else shed(b, indStyle()); }
  for (const q of PSEG) {
    const face = { W: "+x", E: "-x", S: "+z", N: "-z" }[q.side];
    if (!q.wall) { shed(q.b, indStyle(), face); continue; }
    // concrete wall with chain-link fence above
    const b = q.b, inner = { W: [-HALF - 0.2, null], E: [HALF + 0.2, null], S: [null, -HALF - 0.2], N: [null, HALF + 0.2] }[q.side];
    const alongX = q.side === "S" || q.side === "N", L = alongX ? b.x1 - b.x0 : b.z1 - b.z0, c = alongX ? (b.x0 + b.x1) / 2 : (b.z0 + b.z1) / 2;
    if (alongX) box("conc", L, 3.2, 0.4, c, 1.6, inner[1], "#aeaaa2", { tu: 3, ao: true });
    else box("conc", 0.4, 3.2, L, inner[0], 1.6, c, "#aeaaa2", { tu: 3, ao: true });
    for (let t = -L / 2; t <= L / 2; t += 2.5) {
      const px = alongX ? c + t : inner[0], pz = alongX ? inner[1] : c + t;
      put("metal", new THREE.CylinderGeometry(0.04, 0.04, 3.2, 6), px, 4.8, pz, "#4a4c4d");
    }
    for (const y of [3.4, 4.8, 6.3]) {
      if (alongX) box("metal", L, 0.03, 0.03, c, y, inner[1], "#4a4c4d"); else box("metal", 0.03, 0.03, L, inner[0], y, c, "#4a4c4d");
    }
    if (alongX) box("fence", L, 3.0, 0.01, c, 4.85, inner[1], "#ffffff", { tu: 0.6, tv: 0.6 });
    else box("fence", 0.01, 3.0, L, inner[0], 4.85, c, "#ffffff", { tu: 0.6, tv: 0.6 });
  }
  for (const b of boxes) {
    if (b.kind === 1) box("crate", b.w, b.h - b.y0, b.d, b.cx, (b.y0 + b.h) / 2, b.cz, pick(["#c8ab80", "#b8966a"]), { stretch: true });
    else if (b.kind === 3) jersey(b);
    else if (b.kind === 4) craneLeg(b);
    else if (b.kind === 5) craneBeam(b);
    else if (b.kind === 9) drum(b);
    else if (b.kind === 12) container(b);
    else if (b.kind === 13) fuelTank(b);
    else if (b.kind === 14) boxcar(b);
  }
  // crane trolley, hoist and spreader hanging over the line (scenery only)
  box("plain", 9.2, 0.6, 1.4, 0, 10.0, 1.5, "#dcaa2a");
  box("metal", 2.2, 1.1, 1.8, 0, 9.3, 1.5, "#3e4244");
  for (const s of [-0.6, 0.6]) seg("metal", new THREE.Vector3(s, 8.8, 1.5), new THREE.Vector3(s, 6.9, 1.5), 0.04, "#2a2b2c");
  box("plain", 5.8, 0.3, 2.2, 0, 6.75, 1.5, "#c9962a");
  box("hazard", 5.9, 0.12, 2.25, 0, 6.6, 1.5, "#ffffff", { tu: 0.6 });
  // the rail line: ballast, sleepers, rails; crane rails beneath the gantry
  box("plain", 2 * HALF + 30, 0.08, 3.2, 0, 0.04, 0, "#5a554d");
  for (let x = -HALF - 15; x <= HALF + 15; x += 0.62) box("wood", 0.22, 0.1, 2.5, x, 0.1, 0, "#4a3a2e", { tu: 1 });
  for (const s of [-0.72, 0.72]) box("metal", 2 * HALF + 30, 0.12, 0.08, 0, 0.2, s, "#7d7a74");
  for (const s of [-4, 4]) box("metal", 0.14, 0.06, 2 * HALF, s, 0.03, 0, "#6d6a66");
  // painted lane lines either side of the line, broken at the crossing
  for (const s of [-1, 1]) for (let x = -HALF; x < HALF; x += 3) if (Math.abs(x + 0.75) > 3) box("plain", 1.6, 0.012, 0.14, x + 0.75, 0.006, s * 3.4, "#d8b23a");
  for (let k = 0; k < 6; k++) box("plain", 0.5, 0.012, 5.6, -1.6 + k * 0.64, 0.006, 0, "#e8e4da");
  // floodlight masts at the corners, just outside the walls
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const x = sx * (HALF + 3), z = sz * (HALF + 3);
    put("metal", new THREE.CylinderGeometry(0.18, 0.28, 22, 8), x, 11, z, "#5d6062");
    box("metal", 3, 0.2, 0.4, x, 22, z, "#3e4244");
    for (let k = -1; k <= 1; k++) { box("lamp", 0.7, 0.4, 0.2, x + k * 1.0, 21.6, z - sz * 0.3, "#fff1cf"); LAMPS.push([x + k * 1.0, 21.6, z - sz * 0.5, 4.5]); }
  }
  // beyond the walls: container stacks, port cranes, a lit city skyline, hills
  for (let k = 0; k < 90; k++) {
    const x = (RND() < 0.5 ? -1 : 1) * (46 + RND() * 40), z = (RND() - 0.5) * 140, tier = Math.floor(RND() * 3);
    const alongX = RND() < 0.5;
    for (let t = 0; t <= tier; t++) box("corr", alongX ? 6.1 : 2.44, 2.6, alongX ? 2.44 : 6.1, x, 1.3 + t * 2.6, z, pick(CONTAINER_COLS), { tu: 0.35, tv: 2.6 });
  }
  portCrane(70, -30, "#c23a2e"); portCrane(70, 8, "#e6e2da"); portCrane(70, 46, "#c23a2e");
  for (let k = 0; k < 26; k++) {
    const x = -140 + k * 11 + RND() * 6, z = 150 + RND() * 60, w = 10 + RND() * 12, h = 25 + RND() * 70;
    box("towers", w, h, w * (0.7 + RND() * 0.5), x, h / 2, z, "#ffffff", { tu: 24, tv: 48 });
  }
  for (let k = 0; k < 14; k++) {
    const a = Math.PI * (1.1 + k / 13 * 0.8), r = 200 + RND() * 60, H = 30 + RND() * 40;
    put("plain", new THREE.ConeGeometry(70 + RND() * 50, H, 8, 1), Math.cos(a) * r, H / 2 - 1, Math.sin(a) * r, pick(["#5d5468", "#6a5f72", "#54506a"]));
  }
  const foot = [];
  for (const b of houses) foot.push({ x0: b.x0, x1: b.x1, z0: b.z0, z1: b.z1, s: 0.6, r: 1.6 });
  for (const q of PSEG) foot.push({ x0: q.b.x0, x1: q.b.x1, z0: q.b.z0, z1: q.b.z1, s: 0.55, r: 1.2 });
  for (const b of boxes) if (b.kind !== 2 && b.kind !== 0 && b.kind !== 5 && b.y0 < 0.3) foot.push({ x0: b.x0, x1: b.x1, z0: b.z0, z1: b.z1, s: 0.5, r: 0.7 });
  return {
    foot,
    ground(gr, aoAt) {
      const asphalt = new THREE.Mesh(groundPlane(2 * HALF, 2 * HALF, 0, 120, 120, 6, 0, aoAt, "#ffffff"), std({ map: TX.asphalt, roughness: 0.92 }));
      asphalt.receiveShadow = true; gr.add(asphalt);
      const outer = new THREE.Mesh(new THREE.PlaneGeometry(1400, 1400), new THREE.MeshStandardMaterial({ color: lin("#5a5650"), roughness: 1 }));
      outer.rotation.x = -Math.PI / 2; outer.position.y = -0.05; gr.add(outer);
    },
  };
}

