// ---------- killstreaks: gunships, jets, UAV drones ----------
const KS_NAMES = ["UAV", "AIRSTRIKE", "GUNSHIP"], KS_COST_JS = [3, 5, 7];
function makeHeli(team) {
  const g = new THREE.Group();
  const body = new THREE.MeshStandardMaterial({ color: lin(team ? "#3c3f42" : "#4b5340"), roughness: 0.55, metalness: 0.3, envMap: ENV, envMapIntensity: 0.5 });
  const dark = new THREE.MeshStandardMaterial({ color: lin("#222426"), roughness: 0.5, metalness: 0.4 });
  const stripe = new THREE.MeshStandardMaterial({ color: lin(team ? "#c8402e" : "#3fa3b5"), roughness: 0.6 });
  const glassM = new THREE.MeshStandardMaterial({ color: lin("#1b2a33"), roughness: 0.05, metalness: 0.4, envMap: ENV, envMapIntensity: 1.3 });
  const add = (geo, mat, x, y, z, o = {}) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); if (o.rx) m.rotation.x = o.rx; if (o.rz) m.rotation.z = o.rz; if (o.s) m.scale.set(...o.s); m.castShadow = true; g.add(m); return m; };
  add(new THREE.SphereGeometry(1, 18, 12), body, 0, 0, 0.3, { s: [0.85, 0.78, 2.0] });
  add(new THREE.SphereGeometry(1, 16, 10), glassM, 0, 0.18, 1.55, { s: [0.68, 0.52, 0.9] });
  add(new THREE.CylinderGeometry(0.17, 0.33, 4, 10), body, 0, 0.25, -2.6, { rx: Math.PI / 2 });
  add(new THREE.CylinderGeometry(0.31, 0.31, 0.45, 10), stripe, 0, 0.25, -1.3, { rx: Math.PI / 2 });
  add(new THREE.BoxGeometry(0.08, 1.05, 0.75), body, 0, 0.75, -4.45);
  add(new THREE.BoxGeometry(1.5, 0.06, 0.42), body, 0, 0.3, -4.2);
  add(new THREE.BoxGeometry(2.5, 0.08, 0.55), body, 0, -0.2, 0.25);
  for (const s of [-1, 1]) {
    add(new THREE.CylinderGeometry(0.13, 0.13, 0.85, 10), dark, s * 1.15, -0.38, 0.25, { rx: Math.PI / 2 });
    add(new THREE.BoxGeometry(0.06, 0.06, 2.7), dark, s * 0.68, -0.98, 0.2);
    for (const z of [-0.5, 0.9]) add(new THREE.BoxGeometry(0.05, 0.42, 0.05), dark, s * 0.6, -0.75, z);
    add(new THREE.BoxGeometry(0.3, 0.28, 0.9), dark, s * 0.45, 0.62, -0.4);
  }
  add(new THREE.SphereGeometry(0.19, 10, 8), dark, 0, -0.68, 1.15);
  add(new THREE.CylinderGeometry(0.05, 0.05, 0.75, 8), dark, 0, -0.72, 1.55, { rx: Math.PI / 2 });
  add(new THREE.CylinderGeometry(0.07, 0.07, 0.5, 8), dark, 0, 0.85, 0.2);
  const rotor = new THREE.Group(); rotor.position.set(0, 1.1, 0.2); g.add(rotor);
  for (const a of [0, Math.PI / 2]) { const b = new THREE.Mesh(new THREE.BoxGeometry(6.4, 0.03, 0.22), dark); b.rotation.y = a; b.castShadow = true; rotor.add(b); }
  const disc = new THREE.Mesh(new THREE.CircleGeometry(3.2, 32), new THREE.MeshBasicMaterial({ color: 0x111111, transparent: true, opacity: 0.12, depthWrite: false, side: THREE.DoubleSide }));
  disc.rotation.x = -Math.PI / 2; rotor.add(disc);
  const tail = new THREE.Group(); tail.position.set(0.12, 0.78, -4.5); g.add(tail);
  for (const a of [0, Math.PI / 2]) { const b = new THREE.Mesh(new THREE.BoxGeometry(0.03, 1.0, 0.09), dark); b.rotation.x = a; tail.add(b); }
  const fire = new THREE.Sprite(new THREE.SpriteMaterial({ map: fireTex, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }));
  fire.position.set(0, 0.6, -0.6); fire.scale.setScalar(2.2); fire.visible = false; g.add(fire);
  g.rotation.order = "YXZ"; g.visible = false; scene.add(g);
  return { g, rotor, tail, fire, team, px: 0, pz: 0, smokeT: 0, snd: null, wasOn: false };
}
const HELIS = [makeHeli(0), makeHeli(1)].map((h, k) => h); // slot meshes get recoloured per team on spawn
const HELI_BY_TEAM = [makeHeli(0), makeHeli(1), makeHeli(0), makeHeli(1)];
HELIS.forEach((h) => scene.remove(h.g));
function heliSound(h, on, dist, pan) {
  if (!AC) return;
  if (on && !h.snd) {
    const src = AC.createBufferSource(); src.buffer = noiseBuf; src.loop = true;
    const f = AC.createBiquadFilter(); f.type = "lowpass"; f.frequency.value = 320;
    const amp = AC.createGain(); amp.gain.value = 0.5;
    const lfo = AC.createOscillator(); lfo.frequency.value = 13; const lg = AC.createGain(); lg.gain.value = 0.45; lfo.connect(lg); lg.connect(amp.gain);
    const out = AC.createGain(); out.gain.value = 0;
    const pn = AC.createStereoPanner ? AC.createStereoPanner() : null;
    src.connect(f); f.connect(amp); amp.connect(out); if (pn) { out.connect(pn); pn.connect(master); } else out.connect(master);
    src.start(); lfo.start();
    h.snd = { src, lfo, out, pn };
  }
  if (!on && h.snd) { try { h.snd.src.stop(); h.snd.lfo.stop(); } catch (e) {} h.snd = null; return; }
  if (h.snd) { h.snd.out.gain.setTargetAtTime(Math.min(0.6, 14 / (1 + dist)), AC.currentTime, 0.1); if (h.snd.pn) h.snd.pn.pan.setTargetAtTime(pan, AC.currentTime, 0.1); }
}
function updateHelis3D(dt) {
  const k = X.sim_ks() >> 2, right = new THREE.Vector3(1, 0, 0).applyQuaternion(camera.quaternion);
  for (let s = 0; s < 2; s++) {
    const o = k + 8 + s * 8, state = F[o + 5] | 0, team = F[o + 4] | 0, h = HELI_BY_TEAM[s * 2 + team], other = HELI_BY_TEAM[s * 2 + 1 - team];
    other.g.visible = false; if (other.snd) heliSound(other, false);
    if (!state) { h.g.visible = false; heliSound(h, false); h.wasOn = false; continue; }
    const x = F[o], y = F[o + 1], z = F[o + 2];
    if (!h.wasOn) { h.px = x; h.pz = z; h.wasOn = true; }
    const vx = (x - h.px) / Math.max(dt, 1e-3), vz = (z - h.pz) / Math.max(dt, 1e-3); h.px = x; h.pz = z;
    const yaw = F[o + 3], fwd = vx * Math.sin(yaw) + vz * Math.cos(yaw), side = vx * Math.cos(yaw) - vz * Math.sin(yaw);
    h.g.visible = true; h.g.position.set(x, y, z);
    h.g.rotation.set(Math.max(-0.3, Math.min(0.3, fwd * 0.025)), yaw, Math.max(-0.3, Math.min(0.3, side * 0.02)));
    h.rotor.rotation.y += dt * (state === 2 ? 25 : 42); h.tail.rotation.x += dt * 60;
    h.fire.visible = state === 2;
    if (state === 2) { h.fire.material.rotation = Math.random() * 6; h.smokeT -= dt; if (h.smokeT <= 0) { h.smokeT = 0.05; addPuff(new THREE.Vector3(x, y + 0.5, z), 0x2e2b28, 1.4, 2.2, 0.6); } }
    const d = camera.position.distanceTo(tmpA.set(x, y, z)), dir = tmpA.sub(camera.position).normalize();
    heliSound(h, true, d, Math.max(-1, Math.min(1, dir.dot(right))));
  }
}
// jets for the bomb run
function makeJet() {
  const g = new THREE.Group(), m = new THREE.MeshStandardMaterial({ color: lin("#6b7177"), roughness: 0.45, metalness: 0.5, envMap: ENV });
  const add = (geo, x, y, z, rx = 0) => { const k = new THREE.Mesh(geo, m); k.position.set(x, y, z); k.rotation.x = rx; g.add(k); return k; };
  add(new THREE.CylinderGeometry(0.45, 0.35, 7, 10), 0, 0, 0, Math.PI / 2);
  add(new THREE.ConeGeometry(0.45, 2, 10), 0, 0, 4.5, Math.PI / 2);
  const wing = new THREE.BufferGeometry();
  wing.setAttribute("position", new THREE.Float32BufferAttribute([0, 0, 1.6, -4.2, 0, -1.8, 4.2, 0, -1.8, 0, 0, 1.6, 4.2, 0, -1.8, -4.2, 0, -1.8], 3)); wing.computeVertexNormals();
  const w = new THREE.Mesh(wing, new THREE.MeshStandardMaterial({ color: lin("#5e646a"), roughness: 0.5, metalness: 0.5, side: THREE.DoubleSide })); g.add(w);
  add(new THREE.BoxGeometry(0.08, 1.6, 1.4), 0, 0.9, -2.8);
  for (const s of [-1, 1]) { const t = add(new THREE.BoxGeometry(2.4, 0.06, 1.0), s * 1.2, 0, -3.1); }
  const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: fireTex, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }));
  glow.position.set(0, 0, -3.8); glow.scale.setScalar(1.6); g.add(glow);
  g.visible = false; scene.add(g);
  return { g, plan: null };
}
const JETS = [makeJet(), makeJet(), makeJet(), makeJet()];
const strikeMarks = []; // { x, z, t, team }
function startBombRun(x, z, dx, dz, team) {
  strikeMarks.push({ x, z, t: 3.2, team, smoke: 0 });
  const free = JETS.filter((j) => !j.plan).slice(0, 2);
  free.forEach((j, n) => { j.plan = { x: x + -dz * (n ? 7 : -7), z: z + dx * (n ? 7 : -7), dx, dz, t: -3.0 - n * 0.25 + 0.35, roared: false }; });
}
function jetRoar(dist, pan) {
  if (!AC) return;
  const t = AC.currentTime, n = AC.createBufferSource(); n.buffer = noiseBuf; n.loop = true;
  const f = AC.createBiquadFilter(); f.type = "lowpass"; f.frequency.setValueAtTime(300, t); f.frequency.linearRampToValueAtTime(2600, t + 1.4); f.frequency.linearRampToValueAtTime(400, t + 3.5);
  const g = AC.createGain(); const peak = Math.min(1.1, 40 / (10 + dist));
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + 1.4); g.gain.exponentialRampToValueAtTime(0.0001, t + 3.8);
  const out = panned(1, pan); n.connect(f); f.connect(g); g.connect(out); n.start(t); n.stop(t + 4);
}
function updateJets(dt) {
  for (const j of JETS) {
    if (!j.plan) continue;
    const P = j.plan; P.t += dt;
    if (P.t > 3.5) { j.plan = null; j.g.visible = false; continue; }
    const v = 75, y = 24 + Math.abs(P.t) * 6;
    j.g.position.set(P.x + P.dx * v * P.t, y, P.z + P.dz * v * P.t);
    j.g.rotation.set(-Math.sign(P.t) * 0.12, Math.atan2(P.dx, P.dz), 0);
    j.g.visible = true;
    if (!P.roared && P.t > -1.5) { P.roared = true; const d = camera.position.distanceTo(tmpA.set(P.x, 24, P.z)); jetRoar(d, 0); }
  }
  for (let k = strikeMarks.length - 1; k >= 0; k--) { // red marker smoke on the target until the bombs land
    const m = strikeMarks[k]; m.t -= dt; m.smoke -= dt;
    if (m.smoke <= 0 && m.t > 0.6) { m.smoke = 0.12; addPuff(new THREE.Vector3(m.x + rr(-0.3, 0.3), 0.3, m.z + rr(-0.3, 0.3)), 0xc8302a, 0.9, 2.2, 1.4); }
    if (m.t <= 0) strikeMarks.splice(k, 1);
  }
}
// UAV drones circling high overhead while active
const DRONES = [0, 1].map((t) => {
  const g = new THREE.Group(), m = new THREE.MeshStandardMaterial({ color: lin(t ? "#4a4d50" : "#6a7062"), roughness: 0.6 });
  const a = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.15, 3, 8), m); a.rotation.x = Math.PI / 2; g.add(a);
  const w = new THREE.Mesh(new THREE.BoxGeometry(7, 0.06, 0.5), m); g.add(w);
  const tl = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.05, 0.35), m); tl.position.z = -1.4; g.add(tl);
  g.visible = false; scene.add(g); return { g, a: t * 3 };
});
function updateDrones(dt) {
  const k = X.sim_ks() >> 2;
  DRONES.forEach((d, t) => {
    const on = F[k + t] > 0; d.g.visible = on;
    if (!on) return;
    d.a += dt * 0.12; d.g.position.set(Math.cos(d.a) * 38, 70, Math.sin(d.a) * 38); d.g.rotation.set(0, -d.a, -0.25);
  });
}
// announcements and the streak bar
let annT = 0;
function announce(text, tone) {
  const el = $("announce"); el.textContent = text; el.className = "announce " + (tone || ""); annT = 2.6;
  blip(tone === "bad" ? 330 : 660, 0.12, 0.12, "triangle"); setTimeout(() => blip(tone === "bad" ? 247 : 880, 0.16, 0.1, "triangle"), 110);
}
function updateKsHud(dt) {
  annT = Math.max(0, annT - dt); $("announce").style.opacity = Math.min(1, annT * 2);
  const k = X.sim_ks() >> 2;
  for (let i = 0; i < 3; i++) {
    const el = $("ks" + i), have = F[k + 2 + i] > 0;
    el.classList.toggle("ready", have);
    el.querySelector("i").style.width = (have ? 100 : Math.min(100, (100 * killStreak) / KS_COST_JS[i])) + "%";
  }
  $("uavTag").hidden = !(F[k] > 0); $("euavTag").hidden = !(F[k + 1] > 0);
}

