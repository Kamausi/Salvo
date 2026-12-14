// ---------- charms, stickers, reticles, crosshair settings, calling cards and the combat record ----------
PROG.charm = PROG.charm || [-1, -1, -1, -1, -1];
PROG.stick = PROG.stick || [[-1, -1], [-1, -1], [-1, -1], [-1, -1], [-1, -1]];
PROG.ret = Object.assign({ shape: 0, col: 0 }, PROG.ret || {});
PROG.xh = Object.assign({ style: 0, col: 0, size: 1, op: 1 }, PROG.xh || {});
PROG.card = PROG.card || 0;
PROG.rec = Object.assign({ kills: 0, deaths: 0, heads: 0, shots: 0, hits: 0, wins: 0, losses: 0, time: 0, best: 0, knife: 0, plants: 0, flags: 0, modes: {} }, PROG.rec || {});
// charms hang off the receiver; each unlocks at a weapon level on that weapon
const CHARMS = [
  { n: "Emblem tag", lv: 1 }, { n: "Dice", lv: 3 }, { n: "Paracord knot", lv: 4 }, { n: "Dog tag", lv: 5 },
  { n: "Lucky coin", lv: 6 }, { n: "Star", lv: 7 }, { n: "Mini frag", lv: 8 }, { n: "Bone bead", lv: 9 },
];
function charmMesh(k) {
  const M = (c, o = {}) => new THREE.MeshStandardMaterial(Object.assign({ color: lin(c), roughness: 0.5 }, o));
  const g = new THREE.Group();
  if (k === 0) { const m = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.006, 16), [M("#2a2e30"), new THREE.MeshStandardMaterial({ map: emblemTexture(), transparent: true }), M("#2a2e30")]); m.rotation.x = Math.PI / 2; m.rotation.z = Math.PI / 2; g.add(m); }
  if (k === 1) { const tx = canvasTex(64, 64, (c) => { c.fillStyle = "#efe9dc"; c.fillRect(0, 0, 64, 64); c.fillStyle = "#c0392b"; [[20, 20], [44, 44], [32, 32]].forEach(([x, y]) => { c.beginPath(); c.arc(x, y, 5, 0, 7); c.fill(); }); }); g.add(new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.03, 0.03), new THREE.MeshStandardMaterial({ map: tx, roughness: 0.4 }))); }
  if (k === 2) g.add(new THREE.Mesh(new THREE.TorusKnotGeometry(0.014, 0.005, 40, 6), M("#d0702a", { roughness: 0.9 })));
  if (k === 3) { const m = new THREE.Mesh(new THREE.BoxGeometry(0.004, 0.05, 0.03), M("#b8bcbf", { metalness: 0.9, roughness: 0.3 })); g.add(m); }
  if (k === 4) { const m = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.004, 18), M("#d9b04e", { metalness: 0.95, roughness: 0.25 })); m.rotation.z = Math.PI / 2; g.add(m); }
  if (k === 5) { const sh = new THREE.Shape(); for (let i = 0; i < 10; i++) { const r = i % 2 ? 0.01 : 0.024, a = (i / 10) * Math.PI * 2 - Math.PI / 2; i ? sh.lineTo(Math.cos(a) * r, Math.sin(a) * r) : sh.moveTo(Math.cos(a) * r, Math.sin(a) * r); } const m = new THREE.Mesh(new THREE.ExtrudeGeometry(sh, { depth: 0.006, bevelEnabled: false }), M("#e3a857", { metalness: 0.6, roughness: 0.3 })); m.rotation.y = Math.PI / 2; g.add(m); }
  if (k === 6) { const b = new THREE.Mesh(new THREE.SphereGeometry(0.016, 10, 8), M("#4c5437")); b.scale.y = 1.2; g.add(b); const t = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.01, 8), M("#8e8d86", { metalness: 0.6 })); t.position.y = 0.02; g.add(t); }
  if (k === 7) { const b = new THREE.Mesh(new THREE.SphereGeometry(0.017, 10, 8), M("#efe9dc", { roughness: 0.6 })); g.add(b); }
  return g;
}
// one charm rig per viewmodel gun, re-dressed when the equipped charm changes
const CHARM = { rigs: [], vel: 0, ang: 0, velZ: 0, angZ: 0 };
function dressCharms() {
  WV.forEach((w, wid) => {
    let r = CHARM.rigs[wid];
    if (!r) {
      const box = new THREE.Box3(); w.g.updateMatrixWorld(true);
      // the gun's own size in its local units (ignoring the arms)
      w.g.children.forEach((c) => { if (c.isMesh) { c.geometry.computeBoundingBox(); box.union(c.geometry.boundingBox); } });
      r = { pivot: new THREE.Group(), hang: new THREE.Group(), box };
      r.pivot.position.set(box.max.x + 0.004 / w.scale, box.min.y * 0.35 + box.max.y * 0.65, box.min.z * 0.35 + box.max.z * 0.65);
      const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.0015, 0.0015, 0.05, 4), new THREE.MeshStandardMaterial({ color: 0x222222 })); cord.position.y = -0.025; r.pivot.add(cord);
      r.hang.position.y = -0.065; r.pivot.add(r.hang); r.pivot.scale.setScalar(1 / w.scale); w.g.add(r.pivot); CHARM.rigs[wid] = r;
      // sticker slots: a receiver plate and a stock plate on the right-hand side
      r.stickers = [0, 1].map((s) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(0.045 / w.scale, 0.045 / w.scale), new THREE.MeshStandardMaterial({ transparent: true, alphaTest: 0.05, roughness: 0.6, polygonOffset: true, polygonOffsetFactor: -3 })); m.rotation.y = Math.PI / 2; m.position.set(box.max.x * 0.92 + 0.0005, box.min.y * 0.3 + box.max.y * 0.7, s === 0 ? box.min.z * 0.3 + box.max.z * 0.7 : box.min.z * 0.85 + box.max.z * 0.15); m.visible = false; w.g.add(m); return m; });
    }
    while (r.hang.children.length) r.hang.remove(r.hang.children[0]);
    const c = PROG.charm[wid];
    r.pivot.visible = c >= 0;
    if (c >= 0) r.hang.add(charmMesh(c));
    r.stickers.forEach((m, s) => { const id = PROG.stick[wid][s]; m.visible = id >= 0; if (id >= 0) { m.material.map = stickerTex(id); m.material.needsUpdate = true; } });
  });
}
function updateCharms(dt) {
  // a pendulum pushed by the viewmodel's sway and recoil
  const push = vmSwayY * 18 + kickV * 0.6, pushZ = vmSwayX * 14;
  CHARM.vel += (-CHARM.ang * 60 - CHARM.vel * 3.5 - push * 6) * dt; CHARM.ang += CHARM.vel * dt;
  CHARM.velZ += (-CHARM.angZ * 60 - CHARM.velZ * 3.5 - pushZ * 6) * dt; CHARM.angZ += CHARM.velZ * dt;
  CHARM.ang = Math.max(-1, Math.min(1, CHARM.ang)); CHARM.angZ = Math.max(-1, Math.min(1, CHARM.angZ));
  const r = CHARM.rigs[curWid]; if (r) r.pivot.rotation.set(CHARM.ang, 0, CHARM.angZ);
}
// stickers: drawn from the emblem shape library, plus your own emblem
const STICKERS = [
  { n: "Your emblem", lv: 1 }, { n: "Bolt", s: 13, c: "#e3a857", lv: 3 }, { n: "Star", s: 6, c: "#e8e4da", lv: 6 }, { n: "Skull", s: 18, c: "#e8e4da", lv: 9 },
  { n: "Crosshair", s: 17, c: "#d4543f", lv: 12 }, { n: "Wing", s: 16, c: "#69b8c8", lv: 15 }, { n: "Flame", s: 15, c: "#e0715b", lv: 18 }, { n: "Laurel", s: 23, c: "#c9a04a", lv: 21 },
  { n: "Shield", s: 8, c: "#7b8a5a", lv: 24 }, { n: "Salvo mark", text: true, lv: 27 },
];
const STK_TX = {};
function stickerTex(id) {
  if (id === 0) return emblemTexture();
  if (STK_TX[id]) return STK_TX[id];
  const S = STICKERS[id], c = document.createElement("canvas"); c.width = c.height = 128;
  const t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding; STK_TX[id] = t;
  if (S.text) { const g = c.getContext("2d"); g.fillStyle = "#0e1214"; g.fillRect(4, 38, 120, 52); g.font = "800 40px 'Big Shoulders Display', sans-serif"; g.textAlign = "center"; g.fillStyle = "#e8e4da"; g.fillText("SAL", 50, 79); g.fillStyle = "#e3a857"; g.fillText("VO", 96, 79); t.needsUpdate = true; return t; }
  const img = new Image(); img.onload = () => { c.getContext("2d").drawImage(img, 0, 0, 128, 128); t.needsUpdate = true; };
  img.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(emblemSvg({ layers: [{ s: S.s, x: 50, y: 50, k: 0.9, r: 0, f: 0, c: S.c, o: 1 }] }, 128, 'xmlns="http://www.w3.org/2000/svg"'));
  return t;
}
const stickerSvg = (id, size) => id === 0 ? emblemSvg(PROG.emblem, size) : STICKERS[id].text ? `<svg viewBox="0 0 100 100" width="${size}" height="${size}"><rect x="2" y="30" width="96" height="40" fill="#0e1214"/><text x="50" y="62" text-anchor="middle" font-family="Big Shoulders Display, sans-serif" font-weight="800" font-size="30" fill="#e8e4da">SAL<tspan fill="#e3a857">VO</tspan></text></svg>` : emblemSvg({ layers: [{ s: STICKERS[id].s, x: 50, y: 50, k: 0.9, r: 0, f: 0, c: STICKERS[id].c, o: 1 }] }, size);
// reflex reticles: unlocked by kills while aiming down sights
const RETICLES = [
  { n: "Dot", need: 0, svg: '<circle cx="50" cy="50" r="5"/>' }, { n: "Circle dot", need: 10, svg: '<circle cx="50" cy="50" r="4"/><circle cx="50" cy="50" r="22" fill="none" stroke-width="3.5"/>' },
  { n: "Chevron", need: 25, svg: '<path d="M30 62 50 40 70 62" fill="none" stroke-width="5"/>' }, { n: "Cross", need: 50, svg: '<path d="M50 24v18M50 58v18M24 50h18M58 50h18" stroke-width="4"/>' },
  { n: "Tee", need: 80, svg: '<path d="M26 44h48M50 44v30" stroke-width="4.5" fill="none"/>' }, { n: "Ring", need: 120, svg: '<circle cx="50" cy="50" r="16" fill="none" stroke-width="4"/>' },
  { n: "Delta", need: 170, svg: '<path d="M50 38 64 62H36z" fill="none" stroke-width="4"/>' }, { n: "Diamond", need: 230, svg: '<path d="M50 34 66 50 50 66 34 50z" fill="none" stroke-width="4"/><circle cx="50" cy="50" r="2.5"/>' },
];
const RET_COLS = ["#ff3b30", "#3dff7a", "#43b6ff", "#ffb340", "#ffffff"];
function reticleSvg(i, col, size) { const c = RET_COLS[col]; return `<svg viewBox="0 0 100 100" width="${size}" height="${size}" fill="${c}" stroke="${c}" style="filter:drop-shadow(0 0 2px ${c})">${RETICLES[i].svg}</svg>`; }
// hip-fire crosshair
const XH_STYLES = ["Lines", "Lines + dot", "Dot", "Circle", "None"], XH_COLS = ["#e8e4da", "#3dff7a", "#43e8ff", "#ff5ad8", "#ffe14a"];
function applyCrosshair() {
  const c = $("cross"), x = PROG.xh;
  c.style.setProperty("--xc", XH_COLS[x.col]); c.dataset.style = x.style; c.style.setProperty("--xs", x.size); c.style.setProperty("--xo", x.op);
}
// calling cards: original designs, unlocked by your record
const CARDS = [
  { n: "Standard issue", bg: "linear-gradient(120deg,#1b2226,#2c363b)", ok: () => true, d: "Default" },
  { n: "Signal amber", bg: "linear-gradient(120deg,#3a2a12,#e3a857 160%)", ok: () => true, d: "Default" },
  { n: "Topographic", bg: "repeating-radial-gradient(circle at 70% 40%,#22302a 0 6px,#2d3f36 6px 7px)", ok: () => true, d: "Default" },
  { n: "First hundred", bg: "linear-gradient(135deg,#2a1414,#7a2a1f)", ok: () => PROG.rec.kills >= 100, d: "100 kills" },
  { n: "Marksman", bg: "radial-gradient(circle at 80% 50%,#d4543f 0 6%,transparent 7%),repeating-linear-gradient(90deg,#1e2326 0 18px,#262c30 18px 19px)", ok: () => PROG.rec.heads >= 100, d: "100 headshots" },
  { n: "Veteran", bg: "linear-gradient(120deg,#2b3027,#57634d)", ok: () => PROG.rec.wins >= 25, d: "25 wins" },
  { n: "Cold steel", bg: "linear-gradient(120deg,#20262c,#9aa2a3 180%)", ok: () => PROG.rec.knife >= 25, d: "25 knife kills" },
  { n: "Demolitions", bg: "radial-gradient(circle at 75% 60%,#ff8a3a,#3a1a0e 55%)", ok: () => PROG.rec.plants >= 10, d: "10 plants or defuses" },
  { n: "Standard bearer", bg: "linear-gradient(120deg,#123038,#69b8c8 170%)", ok: () => PROG.rec.flags >= 20, d: "20 flag captures" },
  { n: "Gilded", bg: "linear-gradient(120deg,#3a2a10,#f3d27a 120%,#a87a28)", ok: () => [0, 1, 2, 3, 4].some((w) => unlocked(w, 11)), d: "Gold camo on any weapon" },
  { n: "Spectrum", bg: "linear-gradient(120deg,#ff7a7a,#ffd36b,#7af0a8,#7ab8ff,#c58aff)", ok: () => [0, 1, 2, 3, 4].some((w) => unlocked(w, 12)), d: "Prism camo" },
  { n: "Prestige", bg: "radial-gradient(circle at 50% 120%,#e3a857,#2a1a3a 70%)", ok: () => (PROG.prestige || 0) >= 1, d: "Prestige once" },
];
function cardHtml(big) {
  const C = CARDS[PROG.card] && CARDS[PROG.card].ok() ? CARDS[PROG.card] : CARDS[0], l = levelOf(PROG.xp);
  return `<div class="pcard${big ? " big" : ""}" style="background:${C.bg}"><span class="pe">${emblemSvg(PROG.emblem, "100%")}</span><span class="pn"><b>You</b><em>${PROG.prestige ? "P" + PROG.prestige + " · " : ""}Level ${l.L} ${l.rank}</em></span><span class="pc">${C.n}</span></div>`;
}
