// ---------- soldiers: one skinned mesh per soldier, rigidly bound to a 17-bone skeleton ----------
function camoPaint(g, x0, y0, S, base, cols, seed) {
  const R = rng32(seed);
  g.fillStyle = base; g.fillRect(x0, y0, S, S);
  g.save(); g.beginPath(); g.rect(x0, y0, S, S); g.clip();
  for (let k = 0; k < S * 0.6; k++) {
    g.fillStyle = cols[k % cols.length]; g.beginPath();
    const x = x0 + R() * S, y = y0 + R() * S, sc = S / 256;
    for (let t = 0; t < 6.3; t += 0.6) { const r = (6 + R() * 16) * sc; g.lineTo(x + Math.cos(t) * r * 1.7, y + Math.sin(t) * r); }
    g.fill();
  }
  g.restore();
}
const CAMO_A = ["#57634d", ["#3a4334", "#77795a", "#2b3027"]];   // team 0: woodland
const CAMO_B = ["#ae9772", ["#88704f", "#cbb791", "#6a573e"]];   // team 1: arid
const SOLDIER_TEX = canvasTex(512, 512, (g, w, h) => {
  camoPaint(g, 0, 0, 256, CAMO_A[0], CAMO_A[1], 11);
  camoPaint(g, 0, 256, 256, CAMO_B[0], CAMO_B[1], 12);
  g.fillStyle = "#f0f0f0"; g.fillRect(256, 0, 256, 512);
  grain(g, w, h, 14);
});
SOLDIER_TEX.wrapS = SOLDIER_TEX.wrapT = THREE.ClampToEdgeWrapping;
const SOLDIER_MAT = new THREE.MeshStandardMaterial({ map: SOLDIER_TEX, vertexColors: true, skinning: true, roughness: 0.9 });

const BONES = ["hips", "spine", "chest", "head", "uArmR", "fArmR", "handR", "uArmL", "fArmL", "handL", "thighR", "shinR", "footR", "thighL", "shinL", "footL", "gun"];
const BI = Object.fromEntries(BONES.map((n, i) => [n, i]));
// Character faces +z; its right side is -x. Arms and legs hang straight down in the bind pose.
const REST = {
  hips: [null, [0, 0.95, 0]], spine: ["hips", [0, 0.12, 0]], chest: ["spine", [0, 0.25, 0]], head: ["chest", [0, 0.24, 0]],
  uArmR: ["chest", [-0.21, 0.15, 0.03]], fArmR: ["uArmR", [0, -0.3, 0]], handR: ["fArmR", [0, -0.27, 0]],
  uArmL: ["chest", [0.21, 0.15, 0.03]], fArmL: ["uArmL", [0, -0.3, 0]], handL: ["fArmL", [0, -0.27, 0]],
  thighR: ["hips", [-0.1, -0.05, 0]], shinR: ["thighR", [0, -0.43, 0]], footR: ["shinR", [0, -0.42, 0]],
  thighL: ["hips", [0.1, -0.05, 0]], shinL: ["thighL", [0, -0.43, 0]], footL: ["shinL", [0, -0.42, 0]],
  gun: ["chest", [-0.08, -0.02, 0.3]],
};
const RW = {};
for (const n of BONES) { const [p, l] = REST[n]; RW[n] = p ? RW[p].map((v, k) => v + l[k]) : l.slice(); }

const TEAMKIT = [
  { vest: "#46503d", vest2: "#3b4433", helmet: "#4a5442", band: "#3fa3b5", furn: "#2b2e2f" },
  { vest: "#8a7454", vest2: "#76613f", helmet: "#988361", band: "#c8402e", furn: "#7b684b" },
];
function soldierGeometry(team) {
  const P = [], N = [], U = [], C = [], SI = [], SW = [], K = TEAMKIT[team], R = rng32(31 + team);
  const add = (bone, geo, x, y, z, col, o = {}) => {
    DUMMY.position.set(x, y, z); DUMMY.rotation.set(o.rx || 0, o.ry || 0, o.rz || 0, "YXZ"); DUMMY.scale.set(o.sx || 1, o.sy || 1, o.sz || 1); DUMMY.updateMatrix();
    _nm.getNormalMatrix(DUMMY.matrix);
    const g = geo.index ? geo.toNonIndexed() : geo, A = g.attributes.position, NN = g.attributes.normal, UV = g.attributes.uv;
    const camo = col === "camo", c = lin(camo ? "#ffffff" : col), off = R() * 0.2, v0 = team === 0 ? 0.5 : 0;
    for (let i = 0; i < A.count; i++) {
      _v.fromBufferAttribute(A, i).applyMatrix4(DUMMY.matrix); P.push(_v.x, _v.y, _v.z);
      _n.fromBufferAttribute(NN, i).applyMatrix3(_nm).normalize(); N.push(_n.x, _n.y, _n.z);
      if (camo) U.push(0.02 + off + UV.getX(i) * 0.26, v0 + 0.02 + off + UV.getY(i) * 0.26); else U.push(0.75, 0.5);
      C.push(c.r, c.g, c.b); SI.push(BI[bone], 0, 0, 0); SW.push(1, 0, 0, 0);
    }
  };
  const Bx = (w, h, d) => new THREE.BoxGeometry(w, h, d);
  const Cy = (a, b, h, s = 10) => new THREE.CylinderGeometry(a, b, h, s);
  const Sp = (r, a = 12, b = 9) => new THREE.SphereGeometry(r, a, b);
  const SKIN = "#b98d6d", GLOVE = "#2b2a26", BOOT = "#3b3127", DARK = "#26282a", STRAP = "#2f2d28";

  // pelvis and belt
  add("hips", Bx(0.34, 0.22, 0.22), 0, 0.94, 0, "camo");
  add("hips", Bx(0.37, 0.06, 0.25), 0, 1.03, 0, STRAP);
  for (const s of [-1, 1]) add("hips", Bx(0.08, 0.1, 0.06), s * 0.12, 1.0, 0.14, K.vest);
  add("hips", Bx(0.1, 0.09, 0.06), 0.15, 0.99, -0.12, K.vest2);
  // torso and plate carrier
  add("spine", Bx(0.32, 0.2, 0.2), 0, 1.15, 0, "camo");
  add("chest", Bx(0.4, 0.3, 0.23), 0, 1.38, 0, "camo");
  add("chest", Bx(0.43, 0.33, 0.29), 0, 1.37, 0.005, K.vest);
  for (const x of [-0.13, 0, 0.13]) { add("chest", Bx(0.1, 0.12, 0.05), x, 1.29, 0.17, K.vest2); add("chest", Bx(0.1, 0.03, 0.055), x, 1.355, 0.172, K.vest); }
  add("chest", Bx(0.17, 0.08, 0.04), 0, 1.45, 0.165, K.vest2);
  for (const s of [-1, 1]) add("chest", Bx(0.07, 0.04, 0.31), s * 0.14, 1.535, 0, K.vest);
  add("chest", Bx(0.3, 0.3, 0.07), 0, 1.36, -0.18, K.vest);
  add("chest", Bx(0.26, 0.27, 0.06), 0, 1.34, -0.24, K.vest2);
  add("chest", Bx(0.07, 0.14, 0.05), 0.12, 1.37, -0.29, DARK);
  add("chest", Cy(0.005, 0.005, 0.42, 4), 0.14, 1.62, -0.29, DARK, { rz: 0.12 });
  add("chest", Cy(0.085, 0.095, 0.07), 0, 1.53, 0, "camo");
  for (const s of [-1, 1]) add("chest", Sp(0.078), s * 0.21, 1.47, 0.02, "camo");
  // head: helmet, goggles, headset, face
  add("head", Cy(0.055, 0.06, 0.09), 0, 1.585, 0, SKIN);
  add("head", Sp(0.104, 14, 10), 0, 1.68, 0.005, SKIN, { sy: 1.12 });
  add("head", Cy(0.1, 0.098, 0.1, 12), 0, 1.625, 0.004, "camo");
  add("head", Bx(0.14, 0.022, 0.012), 0, 1.7, 0.104, "#1b1a18");
  add("head", new THREE.SphereGeometry(0.142, 16, 9, 0, Math.PI * 2, 0, Math.PI / 2), 0, 1.705, -0.006, K.helmet, { sy: 0.92 });
  add("head", Cy(0.144, 0.148, 0.03, 16), 0, 1.705, -0.006, K.helmet);
  add("head", Cy(0.145, 0.145, 0.024, 16), 0, 1.74, -0.006, K.band);
  add("head", Bx(0.17, 0.045, 0.035), 0, 1.77, 0.12, DARK, { rx: -0.45 });
  add("head", Bx(0.11, 0.03, 0.01), 0, 1.772, 0.139, "#4a6a78", { rx: -0.45 });
  add("head", Bx(0.045, 0.04, 0.035), 0, 1.81, 0.115, DARK);
  for (const s of [-1, 1]) add("head", Cy(0.042, 0.042, 0.05, 10), s * 0.12, 1.68, 0, DARK, { rz: Math.PI / 2 });
  // arms
  for (const [s, side] of [[-1, "R"], [1, "L"]]) {
    const sx = s * 0.21, sz = 0.03, sy = RW["uArmR"][1];
    add("uArm" + side, Cy(0.062, 0.055, 0.3, 9), sx, sy - 0.15, sz, "camo");
    add("uArm" + side, Cy(0.0645, 0.0645, 0.045, 9), sx, sy - 0.08, sz, K.band);
    add("fArm" + side, Sp(0.058, 9, 7), sx, sy - 0.3, sz, "camo");
    add("fArm" + side, Cy(0.053, 0.046, 0.27, 9), sx, sy - 0.3 - 0.135, sz, "camo");
    add("hand" + side, Bx(0.075, 0.11, 0.055), sx, sy - 0.57 - 0.05, sz, GLOVE);
  }
  // legs and boots
  for (const [s, side] of [[-1, "R"], [1, "L"]]) {
    const lx = s * 0.1;
    add("thigh" + side, Cy(0.09, 0.072, 0.43, 10), lx, 0.9 - 0.215, 0, "camo");
    add("thigh" + side, Bx(0.05, 0.13, 0.13), lx + s * 0.08, 0.66, 0.005, "camo");
    add("shin" + side, Sp(0.07, 9, 7), lx, 0.47, 0, "camo");
    add("shin" + side, Bx(0.115, 0.12, 0.05), lx, 0.47, 0.065, DARK);
    add("shin" + side, Cy(0.068, 0.058, 0.32, 10), lx, 0.47 - 0.16, 0, "camo");
    add("shin" + side, Cy(0.066, 0.072, 0.15, 10), lx, 0.12, 0, BOOT);
    add("foot" + side, Bx(0.11, 0.09, 0.26), lx, 0.05, 0.045, BOOT);
    add("foot" + side, Bx(0.118, 0.03, 0.272), lx, 0.015, 0.045, "#1d1915");
  }
  add("thighR", Bx(0.07, 0.17, 0.11), -0.2, 0.79, 0, STRAP); // leg holster
  // rifle, in the gun bone's space (origin at the pistol grip, muzzle toward +z)
  const [gx, gy, gz] = RW.gun, G = (geo, x, y, z, col, o) => add("gun", geo, gx + x, gy + y, gz + z, col, o);
  G(Bx(0.055, 0.085, 0.32), 0, 0.05, 0.05, DARK);
  G(Bx(0.062, 0.066, 0.26), 0, 0.05, 0.33, K.furn);
  G(Cy(0.012, 0.012, 0.2, 8), 0, 0.05, 0.55, DARK, { rx: Math.PI / 2 });
  G(Cy(0.019, 0.019, 0.06, 8), 0, 0.05, 0.66, DARK, { rx: Math.PI / 2 });
  G(Bx(0.04, 0.16, 0.07), 0, -0.06, 0.12, DARK, { rx: 0.25 });
  G(Bx(0.04, 0.1, 0.05), 0, -0.03, -0.02, K.furn, { rx: -0.35 });
  G(Bx(0.045, 0.085, 0.15), 0, 0.03, -0.14, K.furn);
  G(Bx(0.04, 0.05, 0.09), 0, 0.12, 0.06, DARK);
  G(Bx(0.035, 0.07, 0.05), 0, -0.02, 0.36, K.furn, { rx: 0.45 });
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(P, 3));
  geo.setAttribute("normal", new THREE.Float32BufferAttribute(N, 3));
  geo.setAttribute("uv", new THREE.Float32BufferAttribute(U, 2));
  geo.setAttribute("color", new THREE.Float32BufferAttribute(C, 3));
  geo.setAttribute("skinIndex", new THREE.Uint16BufferAttribute(SI, 4));
  geo.setAttribute("skinWeight", new THREE.Float32BufferAttribute(SW, 4));
  geo.computeBoundingSphere();
  return geo;
}
const SOLDIER_GEO = [soldierGeometry(0), soldierGeometry(1)];

// Arm poses come from a two-bone IK solve in the chest's frame, done once for "aiming" and once for "reloading".
const V3 = THREE.Vector3;
function solveArm(side, target, pole) {
  const S = new V3(...REST["uArm" + side][1]), L1 = 0.3, L2 = 0.27;
  const D = target.clone().sub(S); const d = Math.min(D.length(), L1 + L2 - 0.004); D.normalize();
  const a = (L1 * L1 - L2 * L2 + d * d) / (2 * d), h = Math.sqrt(Math.max(0, L1 * L1 - a * a));
  const q = pole.clone().sub(D.clone().multiplyScalar(pole.dot(D))).normalize();
  const E = S.clone().add(D.clone().multiplyScalar(a)).add(q.multiplyScalar(h)), T = S.clone().add(D.clone().multiplyScalar(d));
  const qU = new THREE.Quaternion().setFromUnitVectors(new V3(0, -1, 0), E.clone().sub(S).normalize());
  const fDir = T.clone().sub(E).normalize().applyQuaternion(qU.clone().invert());
  return [qU, new THREE.Quaternion().setFromUnitVectors(new V3(0, -1, 0), fDir)];
}
const GUNP = new V3(...REST.gun[1]);
function armPose(gunEuler, leftLocal) {
  const q = new THREE.Quaternion().setFromEuler(gunEuler);
  const at = (x, y, z) => new V3(x, y, z).applyQuaternion(q).add(GUNP);
  return { gunQ: q, R: solveArm("R", at(0, 0.03, -0.05), new V3(-0.6, -1, -0.2)), L: solveArm("L", at(...leftLocal), new V3(0.8, -1, 0)) };
}
const POSE_AIM = armPose(new THREE.Euler(0, 0, 0), [0.035, -0.01, 0.2]);
const POSE_RELOAD = armPose(new THREE.Euler(0.45, 0, -0.35), [0.02, -0.16, 0.13]);
const _qa = new THREE.Quaternion(), QI = new THREE.Quaternion();

const flashTex = (() => {
  const c = document.createElement("canvas"); c.width = c.height = 64; const g = c.getContext("2d");
  const r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  r.addColorStop(0, "rgba(255,246,220,1)"); r.addColorStop(0.25, "rgba(255,190,90,0.9)"); r.addColorStop(1, "rgba(255,140,40,0)");
  g.fillStyle = r; g.fillRect(0, 0, 64, 64);
  for (let k = 0; k < 6; k++) { g.save(); g.translate(32, 32); g.rotate(k * Math.PI / 3); g.fillStyle = "rgba(255,220,150,0.7)"; g.fillRect(-2, 0, 4, 30); g.restore(); }
  return new THREE.CanvasTexture(c);
})();
const puffTex = (() => {
  const c = document.createElement("canvas"); c.width = c.height = 64; const g = c.getContext("2d");
  const r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  r.addColorStop(0, "rgba(255,255,255,0.9)"); r.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = r; g.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
})();
const markerTex = (() => {
  const c = document.createElement("canvas"); c.width = c.height = 64; const g = c.getContext("2d");
  g.fillStyle = "#69b8c8"; g.beginPath(); g.moveTo(32, 54); g.lineTo(12, 18); g.lineTo(52, 18); g.closePath(); g.fill();
  return new THREE.CanvasTexture(c);
})();

function makeSoldier(team) {
  const mesh = new THREE.SkinnedMesh(SOLDIER_GEO[team], SOLDIER_MAT);
  const bones = BONES.map(() => new THREE.Bone());
  BONES.forEach((n, i) => { const [p, l] = REST[n]; bones[i].position.set(l[0], l[1], l[2]); (p ? bones[BI[p]] : mesh).add(bones[i]); });
  mesh.updateMatrixWorld(true);
  mesh.bind(new THREE.Skeleton(bones));
  mesh.castShadow = true; mesh.receiveShadow = true; mesh.frustumCulled = false;
  const B = Object.fromEntries(BONES.map((n, i) => [n, bones[i]]));
  const flash = new THREE.Sprite(new THREE.SpriteMaterial({ map: flashTex, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }));
  flash.position.set(0, 0.05, 0.74); flash.scale.setScalar(0.45); flash.visible = false; B.gun.add(flash);
  let marker = null;
  if (team === 0) {
    marker = new THREE.Sprite(new THREE.SpriteMaterial({ map: markerTex, depthTest: false, transparent: true, opacity: 0.85, sizeAttenuation: false }));
    marker.position.y = 2.2; marker.scale.setScalar(0.022); marker.renderOrder = 5; mesh.add(marker);
  }
  scene.add(mesh);
  return { mesh, B, flash, marker, team, dead: 0, wasAlive: true, px: 0, py: 0, pz: 0, vx: 0, vy: 0, vz: 0, legYaw: 0, reloadK: 0, flinch: 0, fall: -1, fallSide: 0, kick: 0, init: false };
}
let soldiers = [];
function buildSoldiers() {
  soldiers.forEach((s) => s && scene.remove(s.mesh));
  soldiers = [];
  views();
  const ne = X.sim_ent_count(), p = X.sim_ents() >> 2;
  for (let i = 0; i < ne; i++) soldiers.push(i === 0 ? null : makeSoldier(F[p + i * 16 + 8] | 0));
}

function poseSoldier(s, dt, o) {
  const B = s.B, x = F[o], y = F[o + 1], z = F[o + 2];
  if (!s.init) { s.px = x; s.py = y; s.pz = z; s.init = true; }
  const idt = 1 / Math.max(dt, 1e-3), k = Math.min(1, dt * 10);
  s.vx += ((x - s.px) * idt - s.vx) * k; s.vy += ((y - s.py) * idt - s.vy) * k; s.vz += ((z - s.pz) * idt - s.vz) * k;
  s.px = x; s.py = y; s.pz = z;
  s.mesh.position.set(x, y, z);
  const yaw = Math.atan2(F[o + 3], F[o + 5]), pitch = Math.asin(Math.max(-1, Math.min(1, F[o + 4])));
  s.mesh.rotation.set(0, yaw, 0);
  const speed = Math.hypot(s.vx, s.vz), fwd = s.vx * Math.sin(yaw) + s.vz * Math.cos(yaw), side = -s.vx * Math.cos(yaw) + s.vz * Math.sin(yaw);
  // legs turn toward the direction of travel; the upper body keeps aiming
  let want = 0;
  if (speed > 0.6) { let a = Math.atan2(-side, fwd); if (Math.abs(a) > Math.PI / 2) a -= Math.sign(a) * Math.PI; want = Math.max(-0.9, Math.min(0.9, a)); }
  s.legYaw += (want - s.legYaw) * Math.min(1, dt * 8);
  const phase = F[o + 10] * 2.6 * (fwd < -0.3 ? -1 : 1), amp = Math.min(1, speed / 4.4) * 0.6, air = y > 0.03 && Math.abs(s.vy) > 0.6;
  B.hips.position.set(0, 0.95 - amp * 0.05 + Math.abs(Math.sin(phase)) * 0.035 * amp, 0);
  B.hips.rotation.set(0, s.legYaw, Math.sin(phase) * 0.04 * amp);
  if (air) {
    B.thighR.rotation.set(-0.7, 0, 0); B.thighL.rotation.set(-0.35, 0, 0);
    B.shinR.rotation.set(1.1, 0, 0); B.shinL.rotation.set(0.7, 0, 0);
  } else {
    B.thighR.rotation.set(-Math.sin(phase) * amp, 0, 0); B.thighL.rotation.set(Math.sin(phase) * amp, 0, 0);
    B.shinR.rotation.set(amp * 1.3 * Math.max(0, Math.cos(phase)), 0, 0); B.shinL.rotation.set(amp * 1.3 * Math.max(0, -Math.cos(phase)), 0, 0);
  }
  B.footR.rotation.set(-(B.thighR.rotation.x + B.shinR.rotation.x) * 0.6, 0, 0);
  B.footL.rotation.set(-(B.thighL.rotation.x + B.shinL.rotation.x) * 0.6, 0, 0);
  // upper body: counter the hip turn, lean into the run, pitch to the aim, flinch when hit
  s.flinch = Math.max(0, s.flinch - dt * 5);
  const breath = Math.sin(performance.now() * 0.0021 + s.px) * 0.015;
  B.spine.rotation.set(-pitch * 0.4 + amp * 0.12 - s.flinch * 0.18, -s.legYaw, s.flinch * 0.1);
  B.chest.rotation.set(-pitch * 0.6 + breath - s.flinch * 0.12, 0, 0);
  B.head.rotation.set(-pitch * 0.1, 0, 0);
  // arms and rifle: blend aim pose and reload pose
  s.reloadK += ((F[o + 13] > 0 ? 1 : 0) - s.reloadK) * Math.min(1, dt * 7);
  const r = s.reloadK;
  B.gun.quaternion.copy(POSE_AIM.gunQ).slerp(POSE_RELOAD.gunQ, r);
  s.kick = Math.max(0, s.kick - dt * 12);
  if (F[o + 9] > 0.03) s.kick = 1;
  B.gun.position.set(GUNP.x, GUNP.y, GUNP.z - s.kick * 0.035);
  B.uArmR.quaternion.copy(POSE_AIM.R[0]).slerp(POSE_RELOAD.R[0], r); B.fArmR.quaternion.copy(POSE_AIM.R[1]).slerp(POSE_RELOAD.R[1], r);
  B.uArmL.quaternion.copy(POSE_AIM.L[0]).slerp(POSE_RELOAD.L[0], r); B.fArmL.quaternion.copy(POSE_AIM.L[1]).slerp(POSE_RELOAD.L[1], r);
  B.handR.quaternion.copy(QI); B.handL.quaternion.copy(QI);
}

function poseDeath(s, dt) {
  const B = s.B;
  s.dead += dt;
  const k = Math.min(1, s.dead / 0.6), e = 1 - Math.pow(1 - k, 3), buckle = Math.sin(Math.min(1, s.dead / 0.45) * Math.PI);
  B.hips.position.set(0, 0.95 - 0.79 * e, s.fall * 0.25 * e);
  B.hips.rotation.set(s.fall * 1.5 * e, s.legYaw * (1 - e), s.fallSide * 0.25 * e);
  B.spine.rotation.set(s.fall * 0.15 * e, 0, 0); B.chest.rotation.set(0, 0, 0);
  B.head.rotation.set(s.fall * 0.3 * e, s.fallSide * 0.6 * e, 0);
  for (const sd of ["R", "L"]) {
    B["shin" + sd].rotation.set(0.9 * buckle + 0.2 * e, 0, 0);
    B["thigh" + sd].rotation.set(-0.5 * buckle, 0, (sd === "R" ? -0.12 : 0.12) * e);
    _qa.setFromEuler(new THREE.Euler(-s.fall * 0.6 * e, 0, (sd === "R" ? -1 : 1) * 1.1 * e));
    B["uArm" + sd].quaternion.slerp(_qa, Math.min(1, dt * 7));
    B["fArm" + sd].quaternion.slerp(QI, Math.min(1, dt * 7));
  }
  B.gun.rotation.set(0.4 * e, 0, 1.3 * e);
  B.gun.position.set(GUNP.x - 0.25 * e, GUNP.y - 0.1 * e, GUNP.z);
  s.mesh.position.y = s.py - Math.max(0, s.dead - 2.6) * 0.5;
  s.mesh.visible = s.dead < 3.4;
  s.flash.visible = false;
  if (s.marker) s.marker.visible = false;
}

