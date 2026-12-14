// ---------- grenades and explosions ----------
const nadeMeshes = [];
{
  const body = new THREE.MeshStandardMaterial({ color: lin("#4c5437"), roughness: 0.7 });
  const metal = new THREE.MeshStandardMaterial({ color: lin("#8e8d86"), roughness: 0.4, metalness: 0.6, envMap: ENV });
  for (let k = 0; k < 24; k++) {
    const g = new THREE.Group();
    const parts = [
      new THREE.Mesh(new THREE.SphereGeometry(0.062, 12, 9), body),
      new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.026, 0.035, 10), metal),
      new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.085, 0.022), metal),
      new THREE.Mesh(new THREE.TorusGeometry(0.019, 0.0035, 6, 14), metal),
    ];
    parts[0].scale.y = 1.15; parts[1].position.y = 0.08; parts[2].position.set(0.042, 0.045, 0); parts[2].rotation.z = -0.3; parts[3].position.set(-0.03, 0.095, 0);
    for (const m of parts) { m.castShadow = true; g.add(m); }
    g.visible = false; scene.add(g); nadeMeshes.push(g);
  }
}
function updateNades3D(dt) {
  const p = X.sim_nades() >> 2, n = X.sim_nade_max();
  for (let k = 0; k < n; k++) {
    const g = nadeMeshes[k], o = p + k * 4;
    if (!g) continue;
    if (F[o + 3] < 0) { g.visible = false; continue; }
    const moved = g.visible ? Math.hypot(F[o] - g.position.x, F[o + 2] - g.position.z) : 0;
    g.position.set(F[o], F[o + 1] - 0.02, F[o + 2]);
    g.rotation.x += moved * 9; g.rotation.y += moved * 4;
    g.visible = true;
  }
}
const fireTex = canvasTex(128, 128, (g, w, h) => {
  const r = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  r.addColorStop(0, "rgba(255,250,225,1)"); r.addColorStop(0.25, "rgba(255,196,96,0.95)"); r.addColorStop(0.55, "rgba(230,98,30,0.6)"); r.addColorStop(1, "rgba(120,40,10,0)");
  g.fillStyle = r; g.fillRect(0, 0, w, h);
}, false);
const scorchTex = canvasTex(128, 128, (g, w, h) => {
  const r = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  r.addColorStop(0, "rgba(20,16,12,0.95)"); r.addColorStop(0.5, "rgba(30,24,18,0.6)"); r.addColorStop(1, "rgba(40,30,20,0)");
  g.fillStyle = r; g.fillRect(0, 0, w, h);
  for (let k = 0; k < 24; k++) { g.save(); g.translate(64, 64); g.rotate(Math.random() * 6.3); g.fillStyle = "rgba(20,16,12,0.35)"; g.fillRect(0, -1.5, 30 + Math.random() * 30, 3); g.restore(); }
}, false);
const boomLight = new THREE.PointLight(0xffb060, 0, 18, 2); scene.add(boomLight);
const fireballs = [], debris = [], scorches = [];
for (let k = 0; k < 12; k++) {
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: fireTex, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, fog: false }));
  s.visible = false; scene.add(s); fireballs.push({ s, t: 0, life: 0.4, size: 1, v: new THREE.Vector3() });
}
{
  const dm = new THREE.MeshStandardMaterial({ color: lin("#4a4440"), roughness: 1 });
  for (let k = 0; k < 48; k++) { const m = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.04, 0.05), dm); m.visible = false; m.castShadow = true; scene.add(m); debris.push({ m, v: new THREE.Vector3(), t: 0 }); }
  const sm = new THREE.MeshBasicMaterial({ map: scorchTex, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 });
  for (let k = 0; k < 8; k++) { const m = new THREE.Mesh(new THREE.PlaneGeometry(3, 3), sm.clone()); m.rotation.x = -Math.PI / 2; m.visible = false; scene.add(m); scorches.push({ m, t: 0 }); }
}
let fbI = 0, dbI = 0, scI = 0, boomT = 0, shake = 0;
function explosionAt(x, y, z) {
  boomLight.position.set(x, y + 0.8, z); boomLight.intensity = 9; boomT = 0.35;
  for (let k = 0; k < 4; k++) {
    const f = fireballs[fbI++ % fireballs.length];
    f.s.position.set(x + rr(-0.4, 0.4), y + 0.35 + rr(0, 0.6), z + rr(-0.4, 0.4));
    f.s.material.rotation = rr(0, 6.3); f.t = 0; f.life = rr(0.28, 0.42); f.size = rr(2.6, 3.6); f.v.set(rr(-1, 1), rr(1, 3), rr(-1, 1)); f.s.visible = true;
  }
  for (let k = 0; k < 9; k++) addPuff(new THREE.Vector3(x + rr(-0.8, 0.8), y + rr(0.2, 1.4), z + rr(-0.8, 0.8)), k < 6 ? 0x4e4a44 : 0x6a645a, rr(1.0, 1.7), rr(2.4, 3.6), rr(0.4, 0.9));
  for (let k = 0; k < 8; k++) { const a = k * 0.785; addPuff(new THREE.Vector3(x + Math.cos(a) * 1.2, 0.25, z + Math.sin(a) * 1.2), 0xbba98a, 0.9, 1.6, 0.2); }
  for (let k = 0; k < 14; k++) {
    const d = debris[dbI++ % debris.length], a = rr(0, 6.3), up = rr(3, 8), out = rr(2, 7);
    d.m.position.set(x, y + 0.2, z); d.v.set(Math.cos(a) * out, up, Math.sin(a) * out); d.t = rr(1.2, 2.0); d.m.visible = true;
  }
  if (y < 0.5) { const sc = scorches[scI++ % scorches.length]; sc.m.position.set(x, 0.015, z); sc.m.rotation.z = rr(0, 6.3); sc.m.material.opacity = 0.9; sc.t = 16; sc.m.visible = true; }
  const d = camera.position.distanceTo(tmpA.set(x, y, z));
  shake = Math.max(shake, Math.max(0, 1 - d / 22));
  const right = new THREE.Vector3(1, 0, 0).applyQuaternion(camera.quaternion), dir = tmpA.set(x, y, z).sub(camera.position).normalize();
  boomSound(d, Math.max(-1, Math.min(1, dir.dot(right))));
}
function updateBooms(dt) {
  boomT = Math.max(0, boomT - dt); boomLight.intensity = boomT > 0 ? 9 * boomT / 0.35 : 0;
  shake = Math.max(0, shake - dt * 1.7);
  for (const f of fireballs) {
    if (!f.s.visible) continue;
    f.t += dt; const k = f.t / f.life;
    if (k >= 1) { f.s.visible = false; continue; }
    f.s.position.addScaledVector(f.v, dt); f.s.scale.setScalar(f.size * (0.35 + 0.65 * Math.sqrt(k))); f.s.material.opacity = 1 - k * k;
  }
  for (const d of debris) {
    if (!d.m.visible) continue;
    d.t -= dt; d.v.y -= 12 * dt; d.m.position.addScaledVector(d.v, dt);
    d.m.rotation.x += dt * 9; d.m.rotation.z += dt * 7;
    if (d.m.position.y < 0.02) { d.m.position.y = 0.02; d.v.y = Math.abs(d.v.y) * 0.3; d.v.x *= 0.6; d.v.z *= 0.6; }
    if (d.t <= 0) d.m.visible = false;
  }
  for (const sc of scorches) {
    if (!sc.m.visible) continue;
    sc.t -= dt; sc.m.material.opacity = Math.min(0.9, sc.t / 4);
    if (sc.t <= 0) sc.m.visible = false;
  }
}

