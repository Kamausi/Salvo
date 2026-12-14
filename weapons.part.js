// ---------- first-person weapons (original designs) ----------
const vm = new THREE.Group(); vmScene.add(vm);
const gunTex = canvasTex(128, 128, (g, w, h) => {
  g.fillStyle = "#c4c4c4"; g.fillRect(0, 0, w, h); grain(g, w, h, 34);
  g.strokeStyle = "rgba(255,255,255,0.35)"; g.lineWidth = 1;
  for (let k = 0; k < 14; k++) { const x = rr(0, w), y = rr(0, h); g.beginPath(); g.moveTo(x, y); g.lineTo(x + rr(-14, 14), y + rr(-4, 4)); g.stroke(); }
});
const sleeveTex = canvasTex(256, 256, (g) => camoPaint(g, 0, 0, 256, CAMO_A[0], CAMO_A[1], 5));
const vmM = {
  metal: new THREE.MeshStandardMaterial({ map: gunTex, color: lin("#44494c"), roughness: 0.42, metalness: 0.6, envMap: ENV, envMapIntensity: 0.9 }),
  dark: new THREE.MeshStandardMaterial({ map: gunTex, color: lin("#26282a"), roughness: 0.5, metalness: 0.5, envMap: ENV, envMapIntensity: 0.7 }),
  poly: new THREE.MeshStandardMaterial({ map: gunTex, color: lin("#55524a"), roughness: 0.85, envMap: ENV, envMapIntensity: 0.3 }),
  tan: new THREE.MeshStandardMaterial({ map: gunTex, color: lin("#8b7a5c"), roughness: 0.85, envMap: ENV, envMapIntensity: 0.3 }),
  wood: new THREE.MeshStandardMaterial({ map: TX.wood, color: lin("#a7764a"), roughness: 0.6, envMap: ENV, envMapIntensity: 0.25 }),
  acc: new THREE.MeshStandardMaterial({ color: lin("#e3a857"), roughness: 0.5 }),
  glove: new THREE.MeshStandardMaterial({ color: lin("#2e2d29"), roughness: 0.92 }),
  sleeve: new THREE.MeshStandardMaterial({ map: sleeveTex, roughness: 0.95 }),
  brass: new THREE.MeshStandardMaterial({ color: lin("#d2a64c"), roughness: 0.3, metalness: 0.85, envMap: ENV }),
  hull: new THREE.MeshStandardMaterial({ color: lin("#b0302a"), roughness: 0.5 }),
  optic: new THREE.MeshStandardMaterial({ color: lin("#1b2a33"), roughness: 0.05, metalness: 0.4, envMap: ENV, envMapIntensity: 1.4 }),
  lens: new THREE.MeshBasicMaterial({ color: 0x9fd4e0, transparent: true, opacity: 0.16 }),
  dot: new THREE.MeshBasicMaterial({ color: 0xff3b24 }),
};
function vpart(parent, w, h, d, mat, x, y, z, rx = 0, ry = 0, rz = 0) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(x, y, z); m.rotation.set(rx, ry, rz); parent.add(m); return m;
}
function vcyl(parent, r1, r2, len, mat, x, y, z, seg = 12) { // along z; r1 faces the shooter (+z)
  const m = new THREE.Mesh(new THREE.CylinderGeometry(r1, r2, len, seg), mat); m.rotation.x = Math.PI / 2; m.position.set(x, y, z); parent.add(m); return m;
}
function vlimb(parent, a, b, r1, r2, mat) { // tapered cylinder from point a to point b
  const A = new THREE.Vector3(...a), Bv = new THREE.Vector3(...b), d = Bv.clone().sub(A);
  const m = new THREE.Mesh(new THREE.CylinderGeometry(r2, r1, d.length(), 12), mat);
  m.position.copy(A).add(Bv).multiplyScalar(0.5); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
  parent.add(m); return m;
}
function reflexSight(g, y, z, size) {
  const M = vmM, h = size / 2;
  vpart(g, size + 0.01, 0.005, 0.008, M.dark, 0, y + h, z); vpart(g, size + 0.01, 0.005, 0.008, M.dark, 0, y - h, z);
  vpart(g, 0.005, size + 0.01, 0.008, M.dark, -h, y, z); vpart(g, 0.005, size + 0.01, 0.008, M.dark, h, y, z);
  const lens = new THREE.Mesh(new THREE.PlaneGeometry(size, size), M.lens); lens.position.set(0, y, z - 0.001); g.add(lens);
  const dot = new THREE.Mesh(new THREE.CircleGeometry(0.0013, 12), M.dot); dot.position.set(0, y, z); g.add(dot);
}
// gloved right hand round a pistol grip centred at G, forearm leaving to the lower right
function rightHand(p, G) {
  const [gx, gy, gz] = G, M = vmM;
  vpart(p, 0.06, 0.085, 0.072, M.glove, gx + 0.006, gy + 0.003, gz + 0.003, -0.3);
  for (let k = 0; k < 4; k++) vpart(p, 0.052, 0.021, 0.026, M.glove, gx - 0.002, gy + 0.033 - k * 0.022, gz - 0.033 + k * 0.006, -0.3);
  vpart(p, 0.02, 0.02, 0.07, M.glove, gx - 0.03, gy + 0.05, gz - 0.025);
  vpart(p, 0.014, 0.014, 0.05, M.glove, gx - 0.004, gy + 0.04, gz - 0.06, 0.4);
  vlimb(p, [gx + 0.004, gy - 0.03, gz + 0.04], [gx + 0.014, gy - 0.065, gz + 0.085], 0.031, 0.034, M.glove);
  vlimb(p, [gx + 0.01, gy - 0.055, gz + 0.065], [gx + 0.26, gy - 0.415, gz + 0.375], 0.036, 0.05, M.sleeve);
}
// left hand cupping a forend or pump from below at H
function leftUnder(p, H) {
  const [hx, hy, hz] = H, M = vmM;
  vpart(p, 0.064, 0.02, 0.085, M.glove, hx - 0.004, hy - 0.04, hz);
  vpart(p, 0.016, 0.05, 0.08, M.glove, hx + 0.034, hy - 0.012, hz);
  vpart(p, 0.016, 0.045, 0.085, M.glove, hx - 0.036, hy - 0.008, hz + 0.004);
  vlimb(p, [hx - 0.02, hy - 0.05, hz + 0.04], [hx - 0.06, hy - 0.09, hz + 0.09], 0.031, 0.035, M.glove);
  vlimb(p, [hx - 0.058, hy - 0.087, hz + 0.084], [hx - 0.074, hy - 0.103, hz + 0.104], 0.038, 0.038, M.dark);
  vlimb(p, [hx - 0.055, hy - 0.085, hz + 0.085], [hx - 0.42, hy - 0.5, hz + 0.55], 0.038, 0.052, M.sleeve);
}
// left hand wrapped over the right on a pistol grip
function leftSupport(p, G) {
  const [gx, gy, gz] = G, M = vmM;
  vpart(p, 0.022, 0.08, 0.065, M.glove, gx - 0.032, gy - 0.004, gz - 0.002, -0.22);
  vpart(p, 0.05, 0.045, 0.026, M.glove, gx - 0.006, gy - 0.012, gz - 0.046, -0.22);
  vpart(p, 0.016, 0.016, 0.06, M.glove, gx - 0.026, gy + 0.045, gz - 0.06);
  vlimb(p, [gx - 0.04, gy - 0.04, gz + 0.03], [gx - 0.07, gy - 0.075, gz + 0.075], 0.031, 0.035, M.glove);
  vlimb(p, [gx - 0.065, gy - 0.07, gz + 0.07], [gx - 0.4, gy - 0.46, gz + 0.48], 0.038, 0.052, M.sleeve);
}
function makeWV(o) {
  const g = new THREE.Group(), mag = new THREE.Group(), act = new THREE.Group(), armL = new THREE.Group();
  g.visible = false; vm.add(g); g.add(mag); g.add(act); g.add(armL);
  const w = Object.assign({ g, mag, act, armL, stock: [], magwell: new THREE.Vector3(), handToMag: new THREE.Vector3(0.035, -0.11, 0.255), eject: new THREE.Vector3(0.03, 0.025, -0.03),
    sightY: 0.085, scale: 0.7, hip: new THREE.Vector3(0.125, -0.122, -0.26), adsZ: -0.215, kind: "mag", kick: 1.6, action: null, flashAt: [0, 0.02, -0.72], flashSize: 0.16 }, o);
  w.ads = new THREE.Vector3(0, -w.sightY * w.scale, w.adsZ);
  g.scale.setScalar(w.scale);
  w.flash = new THREE.Sprite(new THREE.SpriteMaterial({ map: flashTex, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }));
  w.flash.position.set(...w.flashAt); w.flash.scale.setScalar(w.flashSize); w.flash.visible = false; g.add(w.flash);
  return w;
}
const WV = [];
{ // K-7 carbine
  const w = makeWV({ magwell: new THREE.Vector3(0, -0.07, -0.075) }), g = w.g, M = vmM;
  WV.push(w);
  vpart(g, 0.056, 0.05, 0.3, M.metal, 0, 0.022, -0.03);
  vpart(g, 0.05, 0.05, 0.2, M.metal, 0, -0.026, 0.0);
  vpart(g, 0.054, 0.06, 0.085, M.metal, 0, -0.06, -0.075);
  vpart(w.mag, 0.04, 0.07, 0.07, M.dark, 0, -0.03, 0, 0.05);
  vpart(w.mag, 0.04, 0.07, 0.07, M.dark, 0, -0.095, 0.007, 0.15);
  vpart(w.mag, 0.04, 0.07, 0.07, M.dark, 0, -0.158, 0.02, 0.26);
  vpart(w.mag, 0.046, 0.016, 0.08, M.dark, 0, -0.196, 0.032, 0.26);
  w.mag.position.copy(w.magwell);
  vpart(g, 0.038, 0.11, 0.052, M.poly, 0, -0.085, 0.085, -0.3);
  vpart(g, 0.006, 0.006, 0.075, M.metal, 0, -0.068, 0.02);
  vpart(g, 0.006, 0.03, 0.01, M.metal, 0, -0.055, 0.012, 0.2);
  w.stock.push(vcyl(g, 0.019, 0.019, 0.13, M.metal, 0, 0.012, 0.2));
  w.stock.push(vpart(g, 0.046, 0.08, 0.17, M.poly, 0, -0.004, 0.3));
  w.stock.push(vpart(g, 0.04, 0.025, 0.12, M.poly, 0, 0.045, 0.29));
  w.stock.push(vpart(g, 0.05, 0.09, 0.02, M.dark, 0, -0.004, 0.39));
  vpart(g, 0.064, 0.064, 0.32, M.poly, 0, 0.02, -0.34);
  for (let i = 0; i < 6; i++) for (const s of [-1, 1]) vpart(g, 0.004, 0.018, 0.03, M.dark, s * 0.0325, 0.02, -0.235 - i * 0.045);
  vpart(g, 0.042, 0.006, 0.6, M.metal, 0, 0.044, -0.19);
  for (let z = -0.48; z <= 0.1; z += 0.022) vpart(g, 0.05, 0.008, 0.012, M.dark, 0, 0.0485, z);
  vcyl(g, 0.011, 0.011, 0.13, M.metal, 0, 0.02, -0.56, 10);
  vpart(g, 0.026, 0.05, 0.025, M.metal, 0, 0.06, -0.47);
  vpart(g, 0.006, 0.02, 0.006, M.metal, 0, 0.093, -0.47);
  vcyl(g, 0.018, 0.018, 0.06, M.dark, 0, 0.02, -0.65, 10);
  for (const s of [-1, 1]) vpart(g, 0.002, 0.008, 0.035, M.metal, s * 0.0185, 0.02, -0.65);
  vpart(g, 0.032, 0.012, 0.03, M.metal, 0, 0.05, 0.115);
  vpart(g, 0.002, 0.022, 0.065, M.dark, 0.029, 0.025, -0.03);
  vpart(g, 0.016, 0.016, 0.022, M.metal, 0.03, 0.03, 0.04);
  vpart(g, 0.036, 0.085, 0.055, M.poly, 0, -0.045, -0.33, 0.45);
  vpart(g, 0.006, 0.012, 0.06, M.acc, 0.033, 0.0, -0.3);
  const SY = 0.085;
  for (const z of [-0.025, -0.09]) {
    vpart(g, 0.044, 0.005, 0.008, M.dark, 0, SY + 0.0195, z); vpart(g, 0.044, 0.005, 0.008, M.dark, 0, SY - 0.0195, z);
    vpart(g, 0.005, 0.044, 0.008, M.dark, -0.0195, SY, z); vpart(g, 0.005, 0.044, 0.008, M.dark, 0.0195, SY, z);
  }
  vpart(g, 0.044, 0.004, 0.07, M.dark, 0, SY + 0.0195, -0.0575);
  vpart(g, 0.03, 0.018, 0.05, M.dark, 0, 0.058, -0.055);
  vpart(g, 0.012, 0.012, 0.016, M.dark, 0.026, SY + 0.004, -0.06);
  const lens = new THREE.Mesh(new THREE.PlaneGeometry(0.034, 0.034), M.lens); lens.position.set(0, SY, -0.088); g.add(lens);
  const dot = new THREE.Mesh(new THREE.CircleGeometry(0.0013, 12), M.dot); dot.position.set(0, SY, -0.087); g.add(dot);
  rightHand(g, [0, -0.085, 0.085]);
  const L = w.armL;
  vpart(L, 0.024, 0.07, 0.08, M.glove, -0.038, -0.035, -0.335, 0.45);
  vpart(L, 0.05, 0.022, 0.07, M.glove, -0.008, -0.08, -0.315, 0.45);
  vpart(L, 0.018, 0.018, 0.09, M.glove, -0.036, 0.045, -0.35);
  vpart(L, 0.032, 0.06, 0.085, M.glove, -0.048, 0.005, -0.33);
  vlimb(L, [-0.05, -0.03, -0.295], [-0.09, -0.08, -0.25], 0.033, 0.036, M.glove);
  vlimb(L, [-0.088, -0.078, -0.256], [-0.104, -0.096, -0.236], 0.039, 0.039, M.dark);
  vpart(L, 0.03, 0.006, 0.03, M.acc, -0.122, -0.08, -0.248, 0, 0, 0.7);
  vlimb(L, [-0.085, -0.075, -0.255], [-0.42, -0.5, 0.2], 0.038, 0.052, M.sleeve);
}
{ // V-9 SMG: short, light, folding wire stock
  const w = makeWV({ sightY: 0.075, hip: new THREE.Vector3(0.13, -0.12, -0.25), adsZ: -0.2, kick: 1.1, magwell: new THREE.Vector3(0, -0.045, -0.085), handToMag: new THREE.Vector3(0.03, -0.13, 0.1), flashAt: [0, 0.012, -0.4], flashSize: 0.13, eject: new THREE.Vector3(0.03, 0.015, -0.02) }), g = w.g, M = vmM;
  WV.push(w);
  vpart(g, 0.05, 0.07, 0.27, M.dark, 0, 0.005, -0.03);
  vpart(g, 0.045, 0.012, 0.2, M.metal, 0, 0.046, -0.05);
  for (let z = -0.14; z <= 0.06; z += 0.022) vpart(g, 0.048, 0.007, 0.012, M.dark, 0, 0.055, z);
  vcyl(g, 0.023, 0.023, 0.13, M.poly, 0, 0.012, -0.23);
  for (let k = 0; k < 4; k++) vpart(g, 0.048, 0.006, 0.012, M.dark, 0, 0.012, -0.19 - k * 0.025);
  vcyl(g, 0.011, 0.011, 0.07, M.metal, 0, 0.012, -0.32, 10);
  vcyl(g, 0.016, 0.016, 0.03, M.dark, 0, 0.012, -0.365, 10);
  vpart(w.mag, 0.034, 0.18, 0.048, M.dark, 0, -0.09, 0); vpart(w.mag, 0.04, 0.014, 0.055, M.dark, 0, -0.18, 0);
  w.mag.position.copy(w.magwell);
  vpart(g, 0.036, 0.1, 0.05, M.poly, 0, -0.075, 0.075, -0.28);
  vpart(g, 0.006, 0.006, 0.07, M.metal, 0, -0.04, 0.02);
  w.stock.push(vlimb(g, [0, 0.02, 0.1], [0, 0.005, 0.33], 0.007, 0.007, M.metal));
  w.stock.push(vlimb(g, [0, -0.035, 0.1], [0, -0.03, 0.33], 0.007, 0.007, M.metal));
  w.stock.push(vpart(g, 0.04, 0.08, 0.015, M.dark, 0, -0.012, 0.335));
  vpart(g, 0.03, 0.012, 0.04, M.dark, 0, 0.06, -0.035);
  reflexSight(g, 0.075, -0.03, 0.03);
  vpart(g, 0.002, 0.02, 0.05, M.metal, 0.026, 0.015, -0.02);
  vpart(g, 0.012, 0.012, 0.03, M.metal, -0.03, 0.02, -0.12);
  vpart(g, 0.006, 0.012, 0.05, M.acc, -0.026, -0.01, -0.08);
  rightHand(g, [0, -0.075, 0.075]);
  leftUnder(w.armL, [0, -0.008, -0.2]);
}
{ // B-12 pump shotgun: wood furniture, pump forend, bead sight
  const w = makeWV({ sightY: 0.06, hip: new THREE.Vector3(0.13, -0.115, -0.26), adsZ: -0.25, kick: 4.5, kind: "shells", action: "pump", magwell: new THREE.Vector3(0, -0.04, -0.04), handToMag: new THREE.Vector3(0.0, -0.035, 0.26), flashAt: [0, 0.034, -0.68], flashSize: 0.24, eject: new THREE.Vector3(0.03, 0.02, -0.02) }), g = w.g, M = vmM;
  WV.push(w);
  vpart(g, 0.055, 0.075, 0.25, M.dark, 0, 0.0, -0.02);
  vcyl(g, 0.017, 0.017, 0.5, M.metal, 0, 0.034, -0.39);
  vcyl(g, 0.015, 0.015, 0.4, M.metal, 0, -0.006, -0.34);
  vcyl(g, 0.017, 0.017, 0.02, M.dark, 0, -0.006, -0.545);
  vpart(g, 0.012, 0.006, 0.5, M.dark, 0, 0.054, -0.38);
  const bead = new THREE.Mesh(new THREE.SphereGeometry(0.005, 8, 6), M.acc); bead.position.set(0, 0.06, -0.63); g.add(bead);
  vpart(g, 0.03, 0.004, 0.08, M.metal, 0, -0.038, -0.04);
  vpart(g, 0.006, 0.006, 0.07, M.metal, 0, -0.045, 0.04);
  vpart(g, 0.042, 0.1, 0.08, M.wood, 0, -0.055, 0.09, -0.35);
  w.stock.push(vpart(g, 0.045, 0.085, 0.26, M.wood, 0, -0.045, 0.26, 0.06));
  w.stock.push(vpart(g, 0.05, 0.095, 0.02, M.dark, 0, -0.052, 0.395, 0.06));
  vpart(w.act, 0.062, 0.052, 0.17, M.wood, 0, -0.006, -0.3);
  for (let k = 0; k < 5; k++) vpart(w.act, 0.064, 0.004, 0.008, M.dark, 0, 0.012, -0.245 - k * 0.028);
  w.act.add(w.armL); // the left hand rides the pump
  rightHand(g, [0, -0.07, 0.085]);
  leftUnder(w.armL, [0, -0.006, -0.3]);
  w.shell = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.045, 8), M.hull); w.shell.rotation.x = Math.PI / 2; w.shell.position.set(-0.01, -0.04, -0.3); w.shell.visible = false; w.armL.add(w.shell);
}
{ // L-40 bolt-action sniper with a scope
  const w = makeWV({ sightY: 0.086, hip: new THREE.Vector3(0.12, -0.125, -0.27), adsZ: -0.17, kick: 5, action: "bolt", magwell: new THREE.Vector3(0, -0.035, -0.06), handToMag: new THREE.Vector3(0.03, -0.07, 0.24), flashAt: [0, 0.015, -0.94], flashSize: 0.26, eject: new THREE.Vector3(0.035, 0.02, 0.0) }), g = w.g, M = vmM;
  WV.push(w);
  vcyl(g, 0.026, 0.026, 0.27, M.metal, 0, 0.015, -0.02);
  vpart(g, 0.056, 0.06, 0.34, M.tan, 0, -0.02, -0.32);
  vcyl(g, 0.013, 0.011, 0.5, M.dark, 0, 0.015, -0.6);
  vcyl(g, 0.02, 0.02, 0.06, M.dark, 0, 0.015, -0.87);
  for (const s of [-1, 1]) vpart(g, 0.002, 0.008, 0.04, M.metal, s * 0.02, 0.015, -0.87);
  vpart(g, 0.042, 0.1, 0.055, M.tan, 0, -0.065, 0.085, -0.3);
  vpart(g, 0.05, 0.05, 0.16, M.tan, 0, -0.02, -0.06);
  w.stock.push(vpart(g, 0.05, 0.095, 0.27, M.tan, 0, -0.03, 0.27));
  w.stock.push(vpart(g, 0.04, 0.03, 0.14, M.tan, 0, 0.035, 0.24));
  w.stock.push(vpart(g, 0.054, 0.1, 0.02, M.dark, 0, -0.03, 0.41));
  vpart(w.mag, 0.04, 0.06, 0.075, M.dark, 0, -0.03, 0); w.mag.position.copy(w.magwell);
  vcyl(g, 0.019, 0.019, 0.3, M.dark, 0, 0.086, -0.04);
  vcyl(g, 0.02, 0.031, 0.07, M.dark, 0, 0.086, -0.22);
  vcyl(g, 0.027, 0.02, 0.06, M.dark, 0, 0.086, 0.12);
  const tur = new THREE.Mesh(new THREE.CylinderGeometry(0.013, 0.013, 0.026, 12), M.dark); tur.position.set(0, 0.116, -0.04); g.add(tur);
  const tur2 = tur.clone(); tur2.rotation.z = Math.PI / 2; tur2.position.set(0.03, 0.086, -0.04); g.add(tur2);
  vpart(g, 0.046, 0.04, 0.018, M.dark, 0, 0.058, -0.12); vpart(g, 0.046, 0.04, 0.018, M.dark, 0, 0.058, 0.03);
  const fl = new THREE.Mesh(new THREE.CircleGeometry(0.028, 20), M.optic); fl.position.set(0, 0.086, -0.256); fl.rotation.y = Math.PI; g.add(fl);
  const rl = new THREE.Mesh(new THREE.CircleGeometry(0.024, 20), M.optic); rl.position.set(0, 0.086, 0.151); g.add(rl);
  for (const s of [-1, 1]) vlimb(g, [s * 0.015, -0.05, -0.46], [s * 0.017, -0.055, -0.28], 0.006, 0.006, M.dark); // folded bipod
  vlimb(w.act, [0.022, 0.02, 0.06], [0.06, 0.0, 0.07], 0.006, 0.006, M.metal);
  const knob = new THREE.Mesh(new THREE.SphereGeometry(0.012, 10, 8), M.metal); knob.position.set(0.066, -0.004, 0.072); w.act.add(knob);
  w.act.position.set(0, 0, 0);
  rightHand(g, [0, -0.065, 0.085]);
  leftUnder(w.armL, [0, -0.02, -0.3]);
}
{ // P-2 pistol: two-handed, slide recoils on each shot
  const w = makeWV({ sightY: 0.054, hip: new THREE.Vector3(0.07, -0.11, -0.3), adsZ: -0.33, kick: 2.5, action: "slide", magwell: new THREE.Vector3(0, 0, 0.012), handToMag: new THREE.Vector3(0.02, -0.14, 0.03), flashAt: [0, 0.03, -0.19], flashSize: 0.12, eject: new THREE.Vector3(0.02, 0.045, -0.04) }), g = w.g, M = vmM;
  WV.push(w);
  vpart(w.act, 0.032, 0.034, 0.19, M.dark, 0, 0.032, -0.065);
  for (let k = 0; k < 6; k++) vpart(w.act, 0.034, 0.026, 0.003, M.metal, 0, 0.032, 0.002 - k * 0.008);
  vpart(w.act, 0.006, 0.012, 0.008, M.dark, 0, 0.054, -0.15);
  for (const s of [-1, 1]) vpart(w.act, 0.009, 0.012, 0.008, M.dark, s * 0.0085, 0.054, 0.02);
  vpart(w.act, 0.002, 0.012, 0.035, M.metal, 0.017, 0.035, -0.05);
  vcyl(g, 0.008, 0.008, 0.012, M.metal, 0, 0.03, -0.162, 10);
  vpart(g, 0.03, 0.022, 0.15, M.poly, 0, 0.006, -0.06);
  vpart(g, 0.006, 0.006, 0.05, M.poly, 0, -0.02, -0.03);
  vpart(g, 0.03, 0.105, 0.05, M.poly, 0, -0.05, 0.012, -0.22);
  vpart(w.mag, 0.032, 0.012, 0.054, M.dark, 0, -0.1, 0.0, -0.22);
  vpart(w.mag, 0.026, 0.09, 0.04, M.dark, 0, -0.05, 0.0, -0.22);
  rightHand(g, [0, -0.05, 0.012]);
  leftSupport(w.armL, [0, -0.05, 0.012]);
}
let CW = WV[0], curWid = -1, actT = 0, actKind = null;
function setWeaponVisual(wid) {
  curWid = wid; CW = WV[wid] || WV[0];
  WV.forEach((w, k) => (w.g.visible = k === wid));
  actT = 0; CW.act.position.set(0, 0, 0); CW.act.rotation.set(0, 0, 0);
}
setWeaponVisual(0);

// spent brass and shotgun hulls
const shells = [];
for (let k = 0; k < 10; k++) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(0.0045, 0.0045, 0.02, 6), vmM.brass); m.visible = false; vmScene.add(m);
  shells.push({ m, v: new THREE.Vector3(), t: 0, spin: new THREE.Vector3() });
}
let shellI = 0;
function ejectShell() {
  const s = shells[shellI++ % shells.length], hull = CW.kind === "shells";
  CW.g.updateMatrixWorld(true);
  s.m.position.copy(CW.eject).applyMatrix4(CW.g.matrixWorld);
  s.m.material = hull ? vmM.hull : vmM.brass; s.m.scale.set(hull ? 2 : 1, hull ? 2.2 : 1, hull ? 2 : 1);
  s.v.set(0.7 + Math.random() * 0.3, 0.7 + Math.random() * 0.4, 0.15 + Math.random() * 0.2);
  s.spin.set(Math.random() * 20, Math.random() * 20, Math.random() * 20);
  s.t = 0.7; s.m.visible = true;
}
function updateShells(dt) {
  for (const s of shells) {
    if (s.t <= 0) continue;
    s.t -= dt; s.v.y -= 3.2 * dt; s.m.position.addScaledVector(s.v, dt);
    s.m.rotation.x += s.spin.x * dt; s.m.rotation.y += s.spin.y * dt; s.m.rotation.z += s.spin.z * dt;
    if (s.t <= 0) s.m.visible = false;
  }
}
// own shot: start the weapon's action (pump, bolt or slide), or just eject brass
function vmOnShot() {
  if (CW.action === "pump") { actT = 0.7; actKind = "pump"; }
  else if (CW.action === "bolt") { actT = 0.95; actKind = "bolt"; }
  else if (CW.action === "slide") { actT = 0.09; actKind = "slide"; ejectShell(); }
  else ejectShell();
}
function updateAction(dt) {
  if (actT <= 0) return;
  const before = actT; actT = Math.max(0, actT - dt);
  if (actKind === "pump") {
    const T = 1 - actT / 0.7, k = T < 0.2 ? 0 : T < 0.5 ? smooth((T - 0.2) / 0.3) : 1 - smooth((T - 0.5) / 0.35);
    CW.act.position.z = 0.1 * clamp01(k);
    if (before / 0.7 > 0.55 && actT / 0.7 <= 0.55) ejectShell();
  } else if (actKind === "bolt") {
    const T = 1 - actT / 0.95, up = T < 0.25 ? 0 : T < 0.4 ? smooth((T - 0.25) / 0.15) : T < 0.75 ? 1 : 1 - smooth((T - 0.75) / 0.15);
    const back = T < 0.4 ? 0 : T < 0.55 ? smooth((T - 0.4) / 0.15) : T < 0.65 ? 1 : 1 - smooth((T - 0.65) / 0.12);
    CW.act.rotation.z = 0.9 * clamp01(up); CW.act.position.z = 0.07 * clamp01(back);
    if (T > 0.5 && (1 - before / 0.95) <= 0.5) ejectShell();
  } else if (actKind === "slide") {
    CW.act.position.z = 0.03 * Math.sin(Math.PI * (1 - actT / 0.09));
  }
}
// reload choreography driven by the simulation's reload timer
const clamp01 = (v) => Math.max(0, Math.min(1, v));
function vmReload(reloadT, dur) {
  const T = reloadT > 0 ? 1 - reloadT / dur : 0, w = CW;
  const tilt = T > 0 ? smooth(clamp01(T / 0.15)) * (1 - smooth(clamp01((T - 0.85) / 0.15))) : 0;
  w.g.rotation.set(tilt * 0.16, tilt * 0.2, tilt * (w.kind === "shells" ? -0.45 : 0.38));
  if (w.kind === "shells") { // feed shells into the loading port, one per cycle
    const hk = T > 0 ? smooth(clamp01((T - 0.05) / 0.1)) * (1 - smooth(clamp01((T - 0.85) / 0.1))) : 0;
    const cyc = T > 0.15 && T < 0.85 ? Math.sin(((T - 0.15) / 0.7) * 6 * Math.PI) : 0;
    w.armL.position.set(w.handToMag.x * hk, (w.handToMag.y + Math.max(0, -cyc) * -0.06) * hk, w.handToMag.z * hk);
    if (w.shell) w.shell.visible = hk > 0.5 && cyc < 0.2;
    return;
  }
  let off = 0;
  if (T > 0.18 && T < 0.38) off = -0.4 * smooth((T - 0.18) / 0.2);
  else if (T >= 0.38 && T < 0.55) off = -0.4;
  else if (T >= 0.55 && T < 0.75) off = -0.4 * (1 - smooth((T - 0.55) / 0.2));
  w.mag.position.set(w.magwell.x, w.magwell.y + off, w.magwell.z - off * 0.15);
  w.mag.visible = !(T > 0.4 && T < 0.53);
  const hk = T > 0 ? smooth(clamp01((T - 0.06) / 0.1)) * (1 - smooth(clamp01((T - 0.8) / 0.12))) : 0;
  w.armL.position.set(w.handToMag.x * hk, (w.handToMag.y + off) * hk, (w.handToMag.z - off * 0.15) * hk);
}

