// ---------- sky reflections for metal, glass and water ----------
const ENV = (() => {
  const s = new THREE.Scene(), g = new THREE.SphereGeometry(10, 32, 16), P = g.attributes.position, cols = [], d = new THREE.Vector3();
  for (let i = 0; i < P.count; i++) {
    d.fromBufferAttribute(P, i).normalize();
    const c = d.y > 0 ? new THREE.Color("#d9e3e6").lerp(new THREE.Color("#5d8fc6"), Math.pow(d.y, 0.6)) : new THREE.Color("#8a7a62").lerp(new THREE.Color("#5a4e40"), -d.y);
    c.lerp(new THREE.Color("#fff3da"), Math.pow(Math.max(0, d.dot(SUN)), 24));
    c.convertSRGBToLinear(); cols.push(c.r, c.g, c.b);
  }
  g.setAttribute("color", new THREE.Float32BufferAttribute(cols, 3));
  s.add(new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide })));
  const pm = new THREE.PMREMGenerator(renderer);
  const t = pm.fromScene(s, 0.02).texture; pm.dispose();
  return t;
})();
MAT.glass.envMap = ENV; MAT.glass.envMapIntensity = 1.1;
MAT.metal.envMap = ENV; MAT.metal.envMapIntensity = 0.6;
MAT.water.envMap = ENV; MAT.water.envMapIntensity = 1.2;

// ---------- first-person carbine (original design) ----------
const vm = new THREE.Group(); vmScene.add(vm);
const gun = new THREE.Group(); vm.add(gun);
const vmMag = new THREE.Group(); gun.add(vmMag);
const vmArmL = new THREE.Group(); gun.add(vmArmL);
const VM_MAGWELL = new THREE.Vector3(0, -0.07, -0.075);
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
  acc: new THREE.MeshStandardMaterial({ color: lin("#e3a857"), roughness: 0.5 }),
  glove: new THREE.MeshStandardMaterial({ color: lin("#2e2d29"), roughness: 0.92 }),
  sleeve: new THREE.MeshStandardMaterial({ map: sleeveTex, roughness: 0.95 }),
  brass: new THREE.MeshStandardMaterial({ color: lin("#d2a64c"), roughness: 0.3, metalness: 0.85, envMap: ENV }),
  lens: new THREE.MeshBasicMaterial({ color: 0x9fd4e0, transparent: true, opacity: 0.16 }),
  dot: new THREE.MeshBasicMaterial({ color: 0xff3b24 }),
};
function vpart(parent, w, h, d, mat, x, y, z, rx = 0, ry = 0, rz = 0) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(x, y, z); m.rotation.set(rx, ry, rz); parent.add(m); return m;
}
function vcyl(parent, r1, r2, len, mat, x, y, z, seg = 12) { // along z
  const m = new THREE.Mesh(new THREE.CylinderGeometry(r1, r2, len, seg), mat); m.rotation.x = Math.PI / 2; m.position.set(x, y, z); parent.add(m); return m;
}
function vlimb(parent, a, b, r1, r2, mat) { // tapered cylinder from point a to point b
  const A = new THREE.Vector3(...a), Bv = new THREE.Vector3(...b), d = Bv.clone().sub(A);
  const m = new THREE.Mesh(new THREE.CylinderGeometry(r2, r1, d.length(), 12), mat);
  m.position.copy(A).add(Bv).multiplyScalar(0.5); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
  parent.add(m); return m;
}
{
  const M = vmM;
  vpart(gun, 0.056, 0.05, 0.3, M.metal, 0, 0.022, -0.03);           // upper receiver
  vpart(gun, 0.05, 0.05, 0.2, M.metal, 0, -0.026, 0.0);             // lower receiver
  vpart(gun, 0.054, 0.06, 0.085, M.metal, 0, -0.06, -0.075);        // magwell
  vpart(vmMag, 0.04, 0.07, 0.07, M.dark, 0, -0.03, 0, 0.05);       // curved magazine, in three steps
  vpart(vmMag, 0.04, 0.07, 0.07, M.dark, 0, -0.095, 0.007, 0.15);
  vpart(vmMag, 0.04, 0.07, 0.07, M.dark, 0, -0.158, 0.02, 0.26);
  vpart(vmMag, 0.046, 0.016, 0.08, M.dark, 0, -0.196, 0.032, 0.26);
  vmMag.position.copy(VM_MAGWELL);
  vpart(gun, 0.038, 0.11, 0.052, M.poly, 0, -0.085, 0.085, -0.3);   // pistol grip
  vpart(gun, 0.006, 0.006, 0.075, M.metal, 0, -0.068, 0.02);        // trigger guard
  vpart(gun, 0.006, 0.03, 0.01, M.metal, 0, -0.055, 0.012, 0.2);    // trigger
  vcyl(gun, 0.019, 0.019, 0.13, M.metal, 0, 0.012, 0.2);            // buffer tube
  vpart(gun, 0.046, 0.08, 0.17, M.poly, 0, -0.004, 0.3);            // stock
  vpart(gun, 0.04, 0.025, 0.12, M.poly, 0, 0.045, 0.29);            // cheek rest
  vpart(gun, 0.05, 0.09, 0.02, M.dark, 0, -0.004, 0.39);            // butt pad
  vpart(gun, 0.064, 0.064, 0.32, M.poly, 0, 0.02, -0.34);           // handguard
  for (let i = 0; i < 6; i++) for (const s of [-1, 1]) vpart(gun, 0.004, 0.018, 0.03, M.dark, s * 0.0325, 0.02, -0.235 - i * 0.045);
  vpart(gun, 0.042, 0.006, 0.6, M.metal, 0, 0.044, -0.19);          // rail base
  for (let z = -0.48; z <= 0.1; z += 0.022) vpart(gun, 0.05, 0.008, 0.012, M.dark, 0, 0.0485, z); // rail teeth
  vcyl(gun, 0.011, 0.011, 0.13, M.metal, 0, 0.02, -0.56, 10);       // barrel
  vpart(gun, 0.026, 0.05, 0.025, M.metal, 0, 0.06, -0.47);          // front sight block
  vpart(gun, 0.006, 0.02, 0.006, M.metal, 0, 0.093, -0.47);         // sight post
  vcyl(gun, 0.018, 0.018, 0.06, M.dark, 0, 0.02, -0.65, 10);        // muzzle brake
  for (const s of [-1, 1]) vpart(gun, 0.002, 0.008, 0.035, M.metal, s * 0.0185, 0.02, -0.65);
  vpart(gun, 0.032, 0.012, 0.03, M.metal, 0, 0.05, 0.115);          // charging handle
  vpart(gun, 0.002, 0.022, 0.065, M.dark, 0.029, 0.025, -0.03);     // ejection port
  vpart(gun, 0.016, 0.016, 0.022, M.metal, 0.03, 0.03, 0.04);       // forward assist
  vpart(gun, 0.036, 0.085, 0.055, M.poly, 0, -0.045, -0.33, 0.45);  // angled foregrip
  vpart(gun, 0.006, 0.012, 0.06, M.acc, 0.033, 0.0, -0.3);          // signal-amber stripe
  // red-dot sight: a hollow housing on a short mount, so aiming looks through it
  const SY = 0.085;
  for (const z of [-0.025, -0.09]) {
    vpart(gun, 0.044, 0.005, 0.008, M.dark, 0, SY + 0.0195, z); vpart(gun, 0.044, 0.005, 0.008, M.dark, 0, SY - 0.0195, z);
    vpart(gun, 0.005, 0.044, 0.008, M.dark, -0.0195, SY, z); vpart(gun, 0.005, 0.044, 0.008, M.dark, 0.0195, SY, z);
  }
  vpart(gun, 0.044, 0.004, 0.07, M.dark, 0, SY + 0.0195, -0.0575);
  vpart(gun, 0.03, 0.018, 0.05, M.dark, 0, 0.058, -0.055);
  vpart(gun, 0.012, 0.012, 0.016, M.dark, 0.026, SY + 0.004, -0.06);  // brightness knob
  const lens = new THREE.Mesh(new THREE.PlaneGeometry(0.034, 0.034), M.lens); lens.position.set(0, SY, -0.088); gun.add(lens);
  const dot = new THREE.Mesh(new THREE.CircleGeometry(0.0013, 12), M.dot); dot.position.set(0, SY, -0.087); gun.add(dot);
  // right hand on the grip
  vpart(gun, 0.06, 0.085, 0.072, M.glove, 0.006, -0.082, 0.088, -0.3);
  for (let k = 0; k < 4; k++) vpart(gun, 0.052, 0.021, 0.026, M.glove, -0.002, -0.052 - k * 0.022, 0.052 + k * 0.006, -0.3);
  vpart(gun, 0.02, 0.02, 0.07, M.glove, -0.03, -0.035, 0.06);
  vpart(gun, 0.014, 0.014, 0.05, M.glove, -0.004, -0.045, 0.025, 0.4); // trigger finger
  vlimb(gun, [0.004, -0.115, 0.125], [0.014, -0.15, 0.17], 0.031, 0.034, M.glove);
  vlimb(gun, [0.01, -0.14, 0.15], [0.17, -0.44, 0.66], 0.036, 0.048, M.sleeve);
  // left hand on the foregrip, with a watch
  vpart(vmArmL, 0.05, 0.065, 0.07, M.glove, 0.02, -0.05, -0.335, 0.45);
  vpart(vmArmL, 0.022, 0.05, 0.065, M.glove, -0.03, -0.05, -0.335, 0.45);
  vpart(vmArmL, 0.018, 0.018, 0.085, M.glove, 0.036, 0.042, -0.34);
  vlimb(vmArmL, [0.03, -0.085, -0.305], [0.06, -0.12, -0.255], 0.032, 0.035, M.glove);
  vlimb(vmArmL, [0.062, -0.115, -0.262], [0.075, -0.13, -0.24], 0.038, 0.038, M.dark);
  vpart(vmArmL, 0.03, 0.006, 0.03, M.acc, 0.09, -0.11, -0.25, 0, 0, -0.6);
  vlimb(vmArmL, [0.06, -0.11, -0.27], [0.34, -0.4, 0.28], 0.037, 0.05, M.sleeve);
}
gun.scale.setScalar(0.62);
const vmFlash = new THREE.Sprite(new THREE.SpriteMaterial({ map: flashTex, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }));
vmFlash.position.set(0, 0.02, -0.72); vmFlash.scale.setScalar(0.16); vmFlash.visible = false; gun.add(vmFlash);
const HIP = new THREE.Vector3(0.12, -0.13, -0.27), ADS = new THREE.Vector3(0, -0.085 * 0.62, -0.2);

// spent brass
const shells = [];
for (let k = 0; k < 10; k++) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(0.0045, 0.0045, 0.02, 6), vmM.brass); m.visible = false; vmScene.add(m);
  shells.push({ m, v: new THREE.Vector3(), t: 0, spin: new THREE.Vector3() });
}
let shellI = 0;
function ejectShell() {
  const s = shells[shellI++ % shells.length];
  gun.updateMatrixWorld(true);
  s.m.position.set(0.03, 0.025, -0.03).applyMatrix4(gun.matrixWorld);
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
// magazine swap driven by the simulation's reload timer
const clamp01 = (v) => Math.max(0, Math.min(1, v));
function vmReload(reloadT) {
  const T = reloadT > 0 ? 1 - reloadT / 2.1 : 0;
  const tilt = T > 0 ? smooth(clamp01(T / 0.15)) * (1 - smooth(clamp01((T - 0.85) / 0.15))) : 0;
  gun.rotation.set(tilt * 0.22, tilt * 0.3, tilt * 0.55);
  let off = 0;
  if (T > 0.18 && T < 0.38) off = -0.4 * smooth((T - 0.18) / 0.2);
  else if (T >= 0.38 && T < 0.55) off = -0.4;
  else if (T >= 0.55 && T < 0.75) off = -0.4 * (1 - smooth((T - 0.55) / 0.2));
  vmMag.position.set(VM_MAGWELL.x, VM_MAGWELL.y + off, VM_MAGWELL.z - off * 0.15);
  vmMag.visible = !(T > 0.4 && T < 0.53);
  const hk = T > 0 ? smooth(clamp01((T - 0.06) / 0.1)) * (1 - smooth(clamp01((T - 0.8) / 0.12))) : 0;
  vmArmL.position.set(0, (-0.12 + off) * hk, (0.255 - off * 0.15) * hk);
}

