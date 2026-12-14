// ---------- weapon camos: eight military camos by kills, three special camos by challenge, then mastery ----------
PROG.wst = PROG.wst || [0, 1, 2, 3, 4].map(() => ({ heads: 0, doubles: 0, low: 0, best: 0 }));
const MIL = [0, 10, 25, 45, 70, 100, 140, 190];
const FINISHES = [
  { name: "Factory", kind: "base", sw: "linear-gradient(135deg,#55524a,#44494c)" },
  { name: "Woodland", kind: "camo", base: "#57634d", cols: ["#3a4334", "#77795a", "#2b3027"], sw: "linear-gradient(135deg,#57634d 0 40%,#3a4334 40% 60%,#77795a 60%)" },
  { name: "Desert", kind: "camo", base: "#b59c74", cols: ["#8d7350", "#d2bf98", "#6f5a3e"], sw: "linear-gradient(135deg,#b59c74 0 40%,#8d7350 40% 62%,#d2bf98 62%)" },
  { name: "Arctic", kind: "camo", base: "#d9dde0", cols: ["#a9b0b6", "#eef1f3", "#7d868d"], sw: "linear-gradient(135deg,#d9dde0 0 40%,#a9b0b6 40% 62%,#eef1f3 62%)" },
  { name: "Urban", kind: "camo", base: "#6e7275", cols: ["#4b4f52", "#9a9ea0", "#2f3234"], sw: "linear-gradient(135deg,#6e7275 0 40%,#4b4f52 40% 62%,#9a9ea0 62%)" },
  { name: "Tiger", kind: "tiger", base: "#9c7a3c", cols: ["#2a2418", "#5a4a26"], sw: "repeating-linear-gradient(115deg,#9c7a3c 0 6px,#2a2418 6px 9px)" },
  { name: "Digital", kind: "digital", base: "#5d6a5a", cols: ["#3d4a3c", "#7f8c74", "#2c342b"], sw: "conic-gradient(#5d6a5a 25%,#3d4a3c 0 50%,#7f8c74 0 75%,#2c342b 0) 0 0/8px 8px" },
  { name: "Nightfall", kind: "camo", base: "#22262e", cols: ["#141820", "#38404c", "#0c0e12"], sw: "linear-gradient(135deg,#22262e 0 40%,#38404c 40% 62%,#141820 62%)" },
  { name: "Ember", kind: "glow", base: "#2a1410", glow: "#ff5a1e", cols: ["#5a1e10", "#8a2c12"], sw: "radial-gradient(circle at 30% 30%,#ff7a2e,#5a1e10 70%)", need: "20 headshots", stat: "heads", n: 20 },
  { name: "Glacier", kind: "camo", base: "#a8d4e6", cols: ["#e8f6fb", "#6fa8c4", "#cfeaf4"], metal: 0.35, sw: "linear-gradient(135deg,#e8f6fb,#6fa8c4)", need: "8 double kills", stat: "doubles", n: 8 },
  { name: "Viper", kind: "scales", base: "#2f5a30", cols: ["#1c3a1d", "#5a8a3a"], sw: "radial-gradient(circle at 50% 50%,#5a8a3a 30%,#1c3a1d 32%) 0 0/9px 9px", need: "25 kills crouched, prone or sliding", stat: "low", n: 25 },
  { name: "Gold", kind: "gold", sw: "linear-gradient(135deg,#f3d27a,#a87a28 60%,#e8c160)", need: "All above, then 10 kills in one match", stat: "best", n: 10 },
  { name: "Prism", kind: "prism", sw: "linear-gradient(135deg,#ff7a7a,#ffd36b,#7af0a8,#7ab8ff,#c58aff)", need: "Gold on every weapon" },
  { name: "Eclipse", kind: "eclipse", sw: "radial-gradient(circle at 50% 50%,#0a0a0e 45%,#e3a857 50%,#6a3aa8 62%,#0a0a0e 70%)", need: "Prism, then 50 headshots with every weapon" },
];
const goldOn = (w) => unlocked(w, 11);
function unlocked(wid, f) {
  if (f <= 7) return PROG.wk[wid] >= MIL[f];
  const S = PROG.wst[wid], milDone = PROG.wk[wid] >= MIL[7];
  if (f <= 10) return milDone && S[FINISHES[f].stat] >= FINISHES[f].n;
  if (f === 11) return milDone && [8, 9, 10].every((k) => unlocked(wid, k)) && S.best >= 10;
  if (f === 12) return [0, 1, 2, 3, 4].every(goldOn);
  if (f === 13) return unlocked(wid, 12) && PROG.wst.every((x) => x.heads >= 50);
  return false;
}
function camoProgress(wid, f) {
  if (f <= 7) return `${Math.min(PROG.wk[wid], MIL[f])}/${MIL[f]} kills`;
  if (f <= 11) { const F2 = FINISHES[f]; return PROG.wk[wid] < MIL[7] ? "Finish the military camos" : `${Math.min(PROG.wst[wid][F2.stat], F2.n)}/${F2.n}`; }
  return FINISHES[f].need;
}
let FIN_TX = {}, FIN_ORIG = null, CAMO_ANIM = null;
function camoTex(f) {
  if (FIN_TX[f]) return FIN_TX[f];
  const C = FINISHES[f];
  return (FIN_TX[f] = canvasTex(256, 256, (g) => {
    if (C.kind === "camo") camoPaint(g, 0, 0, 256, C.base, C.cols, 20 + f);
    else if (C.kind === "tiger") { g.fillStyle = C.base; g.fillRect(0, 0, 256, 256); const R = rng32(7); for (let k = 0; k < 26; k++) { g.fillStyle = C.cols[k % 2]; g.beginPath(); const y = R() * 256, w = 6 + R() * 10; g.moveTo(-10, y); for (let x = 0; x <= 270; x += 18) g.lineTo(x, y + Math.sin(x * 0.05 + k) * 10 + (R() - 0.5) * 6); for (let x = 270; x >= -10; x -= 18) g.lineTo(x, y + w + Math.sin(x * 0.05 + k) * 10); g.fill(); } }
    else if (C.kind === "digital") { g.fillStyle = C.base; g.fillRect(0, 0, 256, 256); const R = rng32(9); for (let k = 0; k < 900; k++) { g.fillStyle = C.cols[k % 3]; const s = 8; g.fillRect(Math.floor(R() * 32) * s, Math.floor(R() * 32) * s, s * (1 + Math.floor(R() * 2)), s); } }
    else if (C.kind === "scales") { g.fillStyle = C.cols[0]; g.fillRect(0, 0, 256, 256); for (let y = 0; y < 270; y += 14) for (let x = (y / 14) % 2 ? 7 : 0; x < 270; x += 14) { g.fillStyle = C.base; g.beginPath(); g.arc(x, y, 7.5, 0, Math.PI); g.fill(); g.fillStyle = C.cols[1]; g.beginPath(); g.arc(x, y + 1.5, 4, 0, Math.PI); g.fill(); } }
    else if (C.kind === "glow") { g.fillStyle = C.base; g.fillRect(0, 0, 256, 256); const R = rng32(5); g.strokeStyle = C.glow; g.lineWidth = 2; for (let k = 0; k < 40; k++) { g.beginPath(); let x = R() * 256, y = R() * 256; g.moveTo(x, y); for (let s = 0; s < 6; s++) { x += (R() - 0.5) * 40; y += (R() - 0.5) * 40; g.lineTo(x, y); } g.stroke(); } }
    else if (C.kind === "prism" || C.kind === "eclipse") { const gr = g.createLinearGradient(0, 0, 256, 256); if (C.kind === "prism") ["#ff7a7a", "#ffd36b", "#7af0a8", "#7ab8ff", "#c58aff", "#ff7a7a"].forEach((c, i) => gr.addColorStop(i / 5, c)); else { gr.addColorStop(0, "#08080c"); gr.addColorStop(1, "#141018"); } g.fillStyle = gr; g.fillRect(0, 0, 256, 256); }
  }));
}
function applyFinish(wid) {
  if (typeof vmM === "undefined") return;
  if (!FIN_ORIG) FIN_ORIG = ["poly", "tan", "metal", "dark"].map((k) => ({ k, map: vmM[k].map, col: vmM[k].color.clone(), r: vmM[k].roughness, m: vmM[k].metalness, e: vmM[k].emissive.clone() }));
  for (const o of FIN_ORIG) { const m = vmM[o.k]; m.map = o.map; m.color.copy(o.col); m.roughness = o.r; m.metalness = o.m; m.emissive.copy(o.e); m.needsUpdate = true; }
  CAMO_ANIM = null;
  let f = PROG.fin[wid] || 0; if (!unlocked(wid, f)) f = 0;
  const C = FINISHES[f];
  if (C.kind === "base") return;
  if (C.kind === "gold") { vmM.metal.color.copy(lin("#e6bf5c")); vmM.metal.metalness = 0.95; vmM.metal.roughness = 0.22; for (const k of ["poly", "tan"]) { vmM[k].color.copy(lin("#d9b04e")); vmM[k].metalness = 0.9; vmM[k].roughness = 0.25; } return; }
  const t = camoTex(f);
  for (const k of ["poly", "tan"]) { vmM[k].map = t; vmM[k].color.setRGB(1, 1, 1); vmM[k].needsUpdate = true; if (C.metal) vmM[k].metalness = C.metal; }
  if (C.kind === "prism") { for (const k of ["poly", "tan", "metal"]) { vmM[k].metalness = 0.7; vmM[k].roughness = 0.2; } vmM.metal.map = t; vmM.metal.color.setRGB(1, 1, 1); CAMO_ANIM = "prism"; }
  if (C.kind === "eclipse") { CAMO_ANIM = "eclipse"; vmM.metal.color.copy(lin("#141018")); }
  if (C.kind === "glow") CAMO_ANIM = "ember";
}
// animated camos breathe in the frame loop
function tickCamo(t) {
  if (!CAMO_ANIM) return;
  if (CAMO_ANIM === "prism") { const c = new THREE.Color().setHSL((t * 0.08) % 1, 0.7, 0.18); for (const k of ["poly", "tan", "metal"]) vmM[k].emissive.copy(c); }
  if (CAMO_ANIM === "eclipse") { const k2 = 0.5 + 0.5 * Math.sin(t * 2.2); const c = lin("#6a3aa8").clone().lerp(lin("#e3a857"), k2).multiplyScalar(0.35 + 0.25 * k2); for (const k of ["poly", "tan"]) vmM[k].emissive.copy(c); }
  if (CAMO_ANIM === "ember") { const c = lin("#ff5a1e").clone().multiplyScalar(0.25 + 0.15 * Math.sin(t * 3)); for (const k of ["poly", "tan"]) vmM[k].emissive.copy(c); }
}
