// ---------- Domination: capture points in the world, on the HUD and on the minimap ----------
let SIM_MODE = 0;
const FCOL = { a: "#69b8c8", e: "#e0715b", n: "#e8e4da" };
const flagCol = (owner) => (owner === 0 ? FCOL.a : owner === 1 ? FCOL.e : FCOL.n);
function letterTex(ch) {
  return canvasTex(128, 128, (g, w, h) => {
    g.clearRect(0, 0, w, h);
    g.fillStyle = "rgba(20,22,24,0.72)"; g.beginPath(); g.arc(64, 64, 50, 0, 7); g.fill();
    g.lineWidth = 7; g.strokeStyle = "#ffffff"; g.beginPath(); g.arc(64, 64, 50, 0, 7); g.stroke();
    g.fillStyle = "#ffffff"; g.font = "800 64px Archivo, system-ui, sans-serif"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(ch, 64, 68);
  }, false);
}
const FLAGS3 = ["A", "B", "C"].map((ch) => {
  const g = new THREE.Group();
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.06, 4.2, 8), new THREE.MeshStandardMaterial({ color: lin("#d8d8d4"), roughness: 0.4, metalness: 0.6 }));
  pole.position.y = 2.1; pole.castShadow = true; g.add(pole);
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.45, 0.25, 12), new THREE.MeshStandardMaterial({ color: lin("#55585a"), roughness: 0.7 }));
  base.position.y = 0.12; g.add(base);
  const clothGeo = new THREE.PlaneGeometry(1.5, 0.95, 10, 4); clothGeo.translate(0.75, 0, 0);
  const clothMat = new THREE.MeshStandardMaterial({ color: lin(FCOL.n), roughness: 0.9, side: THREE.DoubleSide });
  const cloth = new THREE.Mesh(clothGeo, clothMat); cloth.position.set(0.05, 3.6, 0); cloth.castShadow = true; g.add(cloth);
  const ringMat = new THREE.MeshBasicMaterial({ color: lin(FCOL.n), transparent: true, opacity: 0.75, depthWrite: false, side: THREE.DoubleSide });
  const ring = new THREE.Mesh(new THREE.RingGeometry(3.45, 3.6, 64), ringMat); ring.rotation.x = -Math.PI / 2; ring.position.y = 0.03; g.add(ring);
  const fillMat = new THREE.MeshBasicMaterial({ color: lin(FCOL.n), transparent: true, opacity: 0.1, depthWrite: false });
  const fill = new THREE.Mesh(new THREE.CircleGeometry(3.45, 48), fillMat); fill.rotation.x = -Math.PI / 2; fill.position.y = 0.025; g.add(fill);
  const tagMat = new THREE.SpriteMaterial({ map: letterTex(ch), depthTest: false, depthWrite: false, transparent: true, sizeAttenuation: false });
  const tag = new THREE.Sprite(tagMat); tag.scale.setScalar(0.055); tag.position.y = 5.2; tag.renderOrder = 10; g.add(tag);
  g.visible = false; scene.add(g);
  const P0 = clothGeo.attributes.position.array.slice();
  return { g, cloth, clothGeo, P0, clothMat, ringMat, fillMat, tagMat, owner: -2 };
});
let flagWaveT = 0;
function flagData(k) { const o = (X.sim_flags() >> 2) + k * 4; return { x: F[o], z: F[o + 1], prog: F[o + 2], owner: F[o + 3] | 0 }; }
function update3DFlags(dt) {
  const on = SIM_MODE === 1;
  flagWaveT += dt;
  for (let k = 0; k < 3; k++) {
    const f = FLAGS3[k]; f.g.visible = on; if (!on) continue;
    const d = flagData(k);
    f.g.position.set(d.x, surfaceY(d.x, d.z), d.z);
    if (d.owner !== f.owner) { f.owner = d.owner; const c = lin(flagCol(d.owner)); f.clothMat.color.copy(c); f.ringMat.color.copy(c); f.fillMat.color.copy(c); f.tagMat.color.set(flagCol(d.owner)); }
    // the cloth ripples in the wind
    const P = f.clothGeo.attributes.position;
    for (let i = 0; i < P.count; i++) { const x = f.P0[i * 3]; P.setZ(i, Math.sin(x * 3.2 - flagWaveT * 5 + k) * 0.12 * x); }
    P.needsUpdate = true; f.clothGeo.computeVertexNormals();
    // contested or changing hands: the ring pulses
    f.fillMat.opacity = 0.08 + (Math.abs(d.prog) < 0.999 ? 0.08 + 0.06 * Math.sin(flagWaveT * 8) : 0);
  }
}
function surfaceY(x, z) { return 0; }
function updateFlagHud() {
  const on = SIM_MODE === 1;
  $("flagRow").hidden = !on; if (!on) { $("capBar").hidden = true; return; }
  const p = X.sim_ents() >> 2, px = F[p], pz = F[p + 2], alive = F[p + 7] > 0;
  let inside = -1;
  for (let k = 0; k < 3; k++) {
    const d = flagData(k), el = $("fl" + k);
    el.className = "fl " + (d.owner === 0 ? "a" : d.owner === 1 ? "e" : "n") + (Math.abs(d.prog) < 0.999 && Math.abs(d.prog) > 0.001 ? " moving" : "");
    el.querySelector("i").style.width = (Math.abs(d.prog) * 100).toFixed(0) + "%";
    el.querySelector("i").style.background = d.prog < 0 ? FCOL.a : FCOL.e;
    if (alive && Math.hypot(px - d.x, pz - d.z) < 3.6) inside = k;
  }
  const bar = $("capBar");
  if (inside < 0) { bar.hidden = true; return; }
  const d = flagData(inside), mine = d.owner === 0 && d.prog <= -0.999;
  bar.hidden = false;
  bar.querySelector("span").textContent = mine ? `Holding ${"ABC"[inside]}` : `Capturing ${"ABC"[inside]}`;
  const b = bar.querySelector("i"); b.style.width = (Math.abs(d.prog) * 100).toFixed(0) + "%"; b.style.background = d.prog <= 0 ? FCOL.a : FCOL.e;
}
function drawFlagsOnMap(g, S, p) {
  if (SIM_MODE !== 1) return;
  for (let k = 0; k < 3; k++) {
    const d = flagData(k), x = (d.x - F[p]) * S, z = (d.z - F[p + 2]) * S;
    g.save(); g.translate(x, z); g.rotate(-inp.yaw);
    g.fillStyle = "rgba(20,22,24,0.75)"; g.beginPath(); g.arc(0, 0, 13, 0, 7); g.fill();
    g.strokeStyle = flagCol(d.owner); g.lineWidth = 3; g.beginPath(); g.arc(0, 0, 13, 0, 7); g.stroke();
    g.fillStyle = flagCol(d.owner); g.font = "800 15px Archivo, system-ui, sans-serif"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText("ABC"[k], 0, 1);
    g.restore();
  }
}

