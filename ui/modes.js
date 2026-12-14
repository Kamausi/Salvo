// ---------- game modes: names, objective markers in the world and on the minimap, the score strip, mode events ----------
const MODE_INFO = [
  { n: "Team deathmatch", s: "TDM", d: "First team to the kill limit wins", cat: "Core" },
  { n: "Domination", s: "DOM", d: "Hold flags A, B and C to score", cat: "Objective" },
  { n: "Free-for-all", s: "FFA", d: "Every soldier for themselves", cat: "Core" },
  { n: "Kill Confirmed", s: "KC", d: "Collect enemy tags to score, deny your own", cat: "Core" },
  { n: "Hardpoint", s: "HP", d: "Hold the zone; it moves every minute", cat: "Objective" },
  { n: "Search & Destroy", s: "S&D", d: "Rounds, one life. Plant or defuse the bomb", cat: "Objective" },
  { n: "Capture the Flag", s: "CTF", d: "Bring the enemy flag back to your base", cat: "Objective" },
  { n: "Gun Game", s: "GUN", d: "Every three kills moves you up the weapon ladder", cat: "Party" },
  { n: "One in the Chamber", s: "OITC", d: "One bullet, three lives, kills refill it", cat: "Party" },
  { n: "Sharpshooter", s: "SHARP", d: "Everyone gets the same gun; it changes every 45 s", cat: "Party" },
];
const FFA_MODES = [2, 7, 8, 9];
const isFFA = () => FFA_MODES.includes(SIM_MODE);
const SR_LABEL = { 1: "Kill", 2: "Assist", 3: "Kill confirmed", 4: "Kill denied", 5: "", 6: "Bomb planted", 7: "Bomb defused", 8: "Flag captured", 9: "Flag returned", 10: "Captured", 12: "Headshot" };
const SR_ROW = { 1: "Kills", 2: "Assists", 3: "Tags confirmed", 4: "Tags denied", 5: "Hardpoint time", 6: "Plants", 7: "Defuses", 8: "Flag captures", 9: "Flag returns", 10: "Captures", 12: "Headshots", 13: "Neutralised" };
const mOut = () => { const m = X.sim_mode() >> 2; return (k) => F[m + k]; };

// ----- world markers -----
const MK = { g: new THREE.Group() };
scene.add(MK.g);
function ringMat(col, op) { return new THREE.MeshBasicMaterial({ color: lin(col), transparent: true, opacity: op, depthWrite: false, side: THREE.DoubleSide }); }
function wallMat(col) {
  return new THREE.ShaderMaterial({ uniforms: { c: { value: lin(col).clone() }, t: { value: 0 } }, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
    vertexShader: "varying float vy; void main(){ vy = uv.y; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: "uniform vec3 c; uniform float t; varying float vy; void main(){ float a = (1.0 - vy) * 0.35 * (0.8 + 0.2 * sin(t * 3.0 + vy * 12.0)); gl_FragColor = vec4(c * a, a); }" });
}
// hardpoint zone
MK.hp = new THREE.Group(); MK.g.add(MK.hp);
MK.hpRing = new THREE.Mesh(new THREE.RingGeometry(3.85, 4.0, 72), ringMat("#e8e4da", 0.8)); MK.hpRing.rotation.x = -Math.PI / 2; MK.hpRing.position.y = 0.04; MK.hp.add(MK.hpRing);
MK.hpFill = new THREE.Mesh(new THREE.CircleGeometry(3.85, 60), ringMat("#e8e4da", 0.08)); MK.hpFill.rotation.x = -Math.PI / 2; MK.hpFill.position.y = 0.03; MK.hp.add(MK.hpFill);
MK.hpWall = new THREE.Mesh(new THREE.CylinderGeometry(4, 4, 3, 64, 1, true), wallMat("#e8e4da")); MK.hpWall.position.y = 1.5; MK.hp.add(MK.hpWall);
MK.hpTag = new THREE.Sprite(new THREE.SpriteMaterial({ map: letterTex("H"), depthTest: false, depthWrite: false, transparent: true, sizeAttenuation: false }));
MK.hpTag.scale.setScalar(0.05); MK.hpTag.position.y = 4.2; MK.hpTag.renderOrder = 10; MK.hp.add(MK.hpTag);
// search & destroy sites and the bomb
MK.sites = ["A", "B"].map((ch) => {
  const g = new THREE.Group();
  const sq = new THREE.Mesh(new THREE.RingGeometry(2.25, 2.4, 4, 1), ringMat("#e3a857", 0.75)); sq.rotation.x = -Math.PI / 2; sq.rotation.z = Math.PI / 4; sq.position.y = 0.04; g.add(sq);
  const tag = new THREE.Sprite(new THREE.SpriteMaterial({ map: letterTex(ch), depthTest: false, depthWrite: false, transparent: true, sizeAttenuation: false }));
  tag.scale.setScalar(0.05); tag.position.y = 3.6; tag.renderOrder = 10; g.add(tag);
  const crate = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.8, 0.8), new THREE.MeshStandardMaterial({ color: lin("#5b6052"), roughness: 0.8, metalness: 0.2 }));
  crate.position.y = 0.4; crate.castShadow = true; g.add(crate);
  MK.g.add(g); return { g, tag };
});
MK.bomb = new THREE.Group(); MK.g.add(MK.bomb);
{ const body = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.16, 0.28), new THREE.MeshStandardMaterial({ color: lin("#2d2f2c"), roughness: 0.6, metalness: 0.4 })); body.position.y = 0.08; body.castShadow = true; MK.bomb.add(body);
  MK.bombLed = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.03, 0.05), new THREE.MeshBasicMaterial({ color: 0xff5a2a })); MK.bombLed.position.set(0.1, 0.17, 0); MK.bomb.add(MK.bombLed);
  MK.bombLight = new THREE.PointLight(0xff6a30, 0, 4, 2); MK.bombLight.position.y = 0.4; MK.bomb.add(MK.bombLight); }
// capture the flag: one flag per team
MK.ctf = [0, 1].map((t) => {
  const g = new THREE.Group();
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 2.4, 8), new THREE.MeshStandardMaterial({ color: lin("#d8d8d4"), roughness: 0.4, metalness: 0.6 })); pole.position.y = 1.2; pole.castShadow = true; g.add(pole);
  const cg = new THREE.PlaneGeometry(0.9, 0.55, 8, 3); cg.translate(0.45, 0, 0);
  const cloth = new THREE.Mesh(cg, new THREE.MeshStandardMaterial({ color: lin(t === 0 ? "#69b8c8" : "#e0715b"), roughness: 0.9, side: THREE.DoubleSide })); cloth.position.set(0.04, 2.1, 0); cloth.castShadow = true; g.add(cloth);
  const base = new THREE.Mesh(new THREE.RingGeometry(1.5, 1.62, 48), ringMat(t === 0 ? "#69b8c8" : "#e0715b", 0.7)); base.rotation.x = -Math.PI / 2; base.position.y = 0.04;
  const tag = new THREE.Sprite(new THREE.SpriteMaterial({ map: letterTex("F"), depthTest: false, depthWrite: false, transparent: true, sizeAttenuation: false, color: t === 0 ? 0x69b8c8 : 0xe0715b }));
  tag.scale.setScalar(0.045); tag.position.y = 3.1; tag.renderOrder = 10; g.add(tag);
  MK.g.add(g); MK.g.add(base);
  return { g, cloth, cg, P0: cg.attributes.position.array.slice(), base };
});
// kill confirmed tags
const TAG_GEO = new THREE.BoxGeometry(0.16, 0.24, 0.025);
MK.tags = [];
for (let k = 0; k < 32; k++) {
  const m = new THREE.Mesh(TAG_GEO, new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.3, metalness: 0.8, emissive: 0x000000 }));
  m.visible = false; MK.g.add(m);
  const halo = new THREE.Mesh(new THREE.RingGeometry(0.3, 0.38, 28), ringMat("#e8e4da", 0.6)); halo.rotation.x = -Math.PI / 2; halo.visible = false; MK.g.add(halo);
  MK.tags.push({ m, halo });
}
function resetModeVisuals() {
  MK.hp.visible = false; MK.sites.forEach((s) => (s.g.visible = false)); MK.bomb.visible = false;
  MK.ctf.forEach((f) => { f.g.visible = false; f.base.visible = false; }); MK.tags.forEach((t) => { t.m.visible = false; t.halo.visible = false; });
  MODE_HUD.last = ""; $("tUse").hidden = SIM_MODE !== 5;
}
let mkT = 0;
function updateModeVisuals(dt) {
  mkT += dt; const m = mOut();
  const surf = (x, z) => 0; // objectives sit at ground level
  MK.hp.visible = SIM_MODE === 4;
  if (SIM_MODE === 4) {
    MK.hp.position.set(m(0), 0, m(1));
    const stt = m(3) | 0, col = stt === 0 ? "#69b8c8" : stt === 1 ? "#e0715b" : stt === 2 ? "#e3a857" : "#e8e4da";
    MK.hpRing.material.color.copy(lin(col)); MK.hpFill.material.color.copy(lin(col)); MK.hpWall.material.uniforms.c.value.copy(lin(col)); MK.hpWall.material.uniforms.t.value = mkT;
    MK.hpTag.material.color.set(col);
  }
  const snd = SIM_MODE === 5;
  MK.sites.forEach((s, k) => { s.g.visible = snd; if (snd) s.g.position.set(m(k * 2), 0, m(k * 2 + 1)); });
  if (snd) {
    const state = m(4) | 0, carrier = m(7) | 0;
    MK.bomb.visible = (state === 0 && carrier < 0) || state === 1;
    MK.bomb.position.set(m(5), 0, m(6));
    const blink = state === 1 ? (Math.sin(mkT * (m(8) < 10 ? 18 : 7)) > 0 ? 1 : 0) : 0.3;
    MK.bombLed.material.color.setRGB(blink, blink * 0.35, 0.1 * blink); MK.bombLight.intensity = state === 1 ? blink * 1.6 : 0;
  } else MK.bomb.visible = false;
  const ctf = SIM_MODE === 6;
  MK.ctf.forEach((f, t) => {
    f.g.visible = ctf; f.base.visible = ctf; if (!ctf) return;
    const o = t * 6, state = m(o + 2) | 0;
    f.base.position.set(m(o + 4), 0, m(o + 5));
    if (state === 1) { const c = m(o + 3) | 0, p = X.sim_ents() >> 2, eo = p + c * ES; f.g.position.set(F[eo], F[eo + 1] + 0.9, F[eo + 2]); f.g.scale.setScalar(0.55); }
    else { f.g.position.set(m(o), 0, m(o + 1)); f.g.scale.setScalar(1); }
    const P = f.cg.attributes.position;
    for (let i = 0; i < P.count; i++) { const x = f.P0[i * 3]; P.setZ(i, Math.sin(x * 4 - mkT * 6 + t) * 0.09 * x); }
    P.needsUpdate = true;
  });
  const kc = SIM_MODE === 3, tg = X.sim_tags() >> 2;
  MK.tags.forEach((t, k) => {
    const o = tg + k * 4, on = kc && F[o + 3] > 0;
    t.m.visible = on; t.halo.visible = on; if (!on) return;
    const team = (F[o + 3] | 0) - 1, col = team === 0 ? "#69b8c8" : "#e0715b";
    t.m.position.set(F[o], F[o + 1] + 0.55 + Math.sin(mkT * 3 + k) * 0.06, F[o + 2]); t.m.rotation.y = mkT * 2.5 + k;
    t.m.material.color.copy(lin(col)); t.m.material.emissive.copy(lin(col)).multiplyScalar(0.35);
    t.halo.position.set(F[o], F[o + 1] + 0.03, F[o + 2]); t.halo.material.color.copy(lin(col));
  });
}
// ----- minimap -----
function drawModeOnMap(g, S, p) {
  const m = mOut();
  const mark = (x, z, ch, col, r = 12) => {
    const px = (x - F[p]) * S, pz = (z - F[p + 2]) * S;
    g.save(); g.translate(px, pz); g.rotate(-inp.yaw);
    g.fillStyle = "rgba(20,22,24,0.78)"; g.beginPath(); g.arc(0, 0, r, 0, 7); g.fill();
    g.strokeStyle = col; g.lineWidth = 3; g.beginPath(); g.arc(0, 0, r, 0, 7); g.stroke();
    if (ch) { g.fillStyle = col; g.font = "800 15px 'Big Shoulders Display', system-ui, sans-serif"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(ch, 0, 1); }
    g.restore();
  };
  if (SIM_MODE === 4) {
    const stt = m(3) | 0, col = stt === 0 ? "#69b8c8" : stt === 1 ? "#e0715b" : stt === 2 ? "#e3a857" : "#e8e4da";
    g.strokeStyle = col; g.lineWidth = 3; g.setLineDash([8, 6]); g.beginPath(); g.arc((m(0) - F[p]) * S, (m(1) - F[p + 2]) * S, 4 * S, 0, 7); g.stroke(); g.setLineDash([]);
    mark(m(0), m(1), "H", col);
  }
  if (SIM_MODE === 5) {
    mark(m(0), m(1), "A", "#e3a857"); mark(m(2), m(3), "B", "#e3a857");
    const st = m(4) | 0, c = m(7) | 0;
    if ((st === 0 && c < 0) || st === 1 || (c >= 0 && (F[(X.sim_ents() >> 2) + c * ES + 8] | 0) === 0)) mark(m(5), m(6), "", st === 1 ? "#ff6a30" : "#e3a857", 6);
  }
  if (SIM_MODE === 6) for (let t = 0; t < 2; t++) mark(m(t * 6), m(t * 6 + 1), "F", t === 0 ? "#69b8c8" : "#e0715b", 11);
  if (SIM_MODE === 3) { const tg = X.sim_tags() >> 2; for (let k = 0; k < 32; k++) { const o = tg + k * 4; if (F[o + 3] > 0) { g.fillStyle = (F[o + 3] | 0) === 1 ? "#69b8c8" : "#e0715b"; const x = (F[o] - F[p]) * S, z = (F[o + 2] - F[p + 2]) * S; g.save(); g.translate(x, z); g.rotate(Math.PI / 4); g.fillRect(-4, -4, 8, 8); g.restore(); } } }
}
// map grid: 6 x 6 squares of 10 m, lettered west to east, numbered north to south
const gridRef = (x, z) => "ABCDEF"[Math.max(0, Math.min(5, Math.floor((x + HALF) / 10)))] + (1 + Math.max(0, Math.min(5, Math.floor((z + HALF) / 10))));
function drawGridOnMap(g, S, p) {
  g.strokeStyle = "rgba(232,228,218,0.12)"; g.lineWidth = 1;
  for (let k = 1; k < 6; k++) {
    const v = -HALF + k * 10;
    g.beginPath(); g.moveTo((v - F[p]) * S, (-HALF - F[p + 2]) * S); g.lineTo((v - F[p]) * S, (HALF - F[p + 2]) * S); g.stroke();
    g.beginPath(); g.moveTo((-HALF - F[p]) * S, (v - F[p + 2]) * S); g.lineTo((HALF - F[p]) * S, (v - F[p + 2]) * S); g.stroke();
  }
}
// ----- score strip and objective prompts -----
const MODE_HUD = { last: "" };
const fmtT = (t) => { const s = Math.max(0, Math.ceil(t)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`; };
function updateModeHud() {
  const st = X.sim_state() >> 2, p = X.sim_ents() >> 2, m = mOut(), me = p;
  const ffa = isFFA();
  let nmA = "Wardens", nmE = "Corsairs", sA = F[st + 5], sE = F[st + 6], lim = F[st + 8], line = `FIRST TO ${lim}`;
  if (ffa) {
    nmA = "You"; nmE = "Leader";
    if (SIM_MODE === 7) { sA = (F[st + 28] | 0) + 1; sE = (F[st + 27] | 0) + 1; lim = 5; line = `WEAPON ${sA} OF 5 · ${WEAPONS[F[me + 16] | 0].short}`; }
    else if (SIM_MODE === 8) { sA = F[me + 14]; sE = F[st + 27]; line = `LIVES ${"◆".repeat(Math.max(0, F[st + 28] | 0))}${"◇".repeat(Math.max(0, 3 - (F[st + 28] | 0)))} · LAST ONE STANDING`; lim = 0; }
    else { sA = F[me + 14]; sE = F[st + 27]; line = SIM_MODE === 9 ? `FIRST TO ${lim} · SWAP IN ${fmtT(F[st + 29])}` : `FIRST TO ${lim}`; }
  } else if (SIM_MODE === 4) {
    const stt = m(3) | 0; line = `ZONE ${gridRef(m(0), m(1))} · MOVES IN ${fmtT(m(2))} · ${stt === 2 ? "CONTESTED" : stt === 0 ? "YOURS" : stt === 1 ? "ENEMY HOLDS" : "EMPTY"}`;
  } else if (SIM_MODE === 5) {
    const atk = (m(9) | 0) === 0; line = `ROUND ${(m(10) | 0) + 1} · ${atk ? "ATTACKING" : "DEFENDING"} · FIRST TO ${lim}${(m(4) | 0) === 1 ? " · BOMB PLANTED" : ""}`;
  } else if (SIM_MODE === 6) {
    const fs = (t) => ["home", "taken", "dropped"][m(t * 6 + 2) | 0];
    line = `CAPTURES TO WIN ${lim} · YOUR FLAG ${fs(0).toUpperCase()} · THEIRS ${fs(1).toUpperCase()}`;
  } else if (SIM_MODE === 3) line = `CONFIRM ${lim} TAGS`;
  const key = nmA + nmE;
  if (key !== MODE_HUD.last) { MODE_HUD.last = key; $("nmA").textContent = nmA; $("nmE").textContent = nmE; }
  $("sA").textContent = sA; $("sE").textContent = sE; $("sLim").textContent = line;
  $("bA").style.width = lim ? Math.min(100, (100 * sA) / lim) + "%" : "0"; $("bE").style.width = lim ? Math.min(100, (100 * sE) / lim) + "%" : "0";
  // held actions: plant and defuse
  const useP = F[st + 24], bar = $("capBar");
  if (SIM_MODE === 5) {
    const carry = (F[st + 26] | 0) === 2, state = m(4) | 0, alive = F[me + 7] > 0;
    let prompt = "";
    if (alive && carry && state === 0) { for (let k = 0; k < 2; k++) if (Math.hypot(F[me] - m(k * 2), F[me + 2] - m(k * 2 + 1)) < 2.4) prompt = useP > 0 ? "Planting" : TOUCH ? "Hold Use to plant" : "Hold F to plant"; }
    if (alive && state === 1 && (m(9) | 0) !== 0 && Math.hypot(F[me] - m(5), F[me + 2] - m(6)) < 1.8) prompt = useP > 0 ? "Defusing" : TOUCH ? "Hold Use to defuse" : "Hold F to defuse";
    if (prompt) { bar.hidden = false; bar.querySelector("span").textContent = prompt; const b = bar.querySelector("i"); b.style.width = (useP * 100).toFixed(0) + "%"; b.style.background = "var(--amber)"; }
    else if (SIM_MODE === 5) bar.hidden = true;
    $("tUse").style.opacity = prompt ? 1 : 0.35;
  }
}
// ----- mode events -----
let hpAcc = 0;
function handleModeEvent(type, o) {
  const who = F[o + 1] | 0;
  if (type === 13) {
    if (who !== 0) return;
    const pts = F[o + 2] | 0, r = F[o + 3] | 0;
    if (r === 99) { blip(520, 0.12, 0.2, "sine"); announce("Stim used · health restored", "good"); return; }
    if (SESS && !SESS.done) { SESS.by[r] = (SESS.by[r] || 0) + pts; if (r === 3) SESS.confirms++; if (r === 6 || r === 7) SESS.plants++; if (r === 8) SESS.flagcaps++; if (r === 2) SESS.assists++; }
    if (r === 5) { hpAcc += pts; if (hpAcc >= 50) { award(hpAcc, "Hardpoint"); hpAcc = 0; } return; }
    award(pts, SR_LABEL[r] || "");
  } else if (type === 14) announce(`Weapon swap · ${WEAPONS[F[o + 1] | 0].name}`, "good");
  else if (type === 15) { if (who === 0) announce(F[o + 2] ? "Kill confirmed" : "Kill denied", "good"); }
  else if (type === 16) {
    const atk = F[o + 2] | 0, carrier = F[o + 3] | 0, winner = F[o + 4] | 0, reason = F[o + 5] | 0;
    if (winner < 0) announce(`Round ${(F[o + 1] | 0) + 1} · ${atk === 0 ? (carrier === 0 ? "You have the bomb" : "Attack") : "Defend"}`, "good");
    else announce(`${winner === 0 ? "Round won" : "Round lost"} · ${["team eliminated", "bomb detonated", "bomb defused", "time expired"][reason]}`, winner === 0 ? "good" : "bad");
  } else if (type === 17) {
    const k = F[o + 1] | 0, w = F[o + 2] | 0, site = "AB"[F[o + 3] | 0] || "", m = mOut(), ours = (m(9) | 0) === 0;
    if (k === 1) announce(`Bomb planted at ${site}`, ours ? "good" : "bad");
    if (k === 2) announce("Bomb defused", ours ? "bad" : "good");
    if (k === 3) announce(ours ? "Bomb dropped · pick it up" : "Enemy dropped the bomb", ours ? "bad" : "good");
    if (k === 4 && w === 0) announce("You have the bomb", "good");
    if (k === 5) explosionAt(F[o + 4], 0.5, F[o + 5], 3);
  } else if (type === 18) {
    const t = F[o + 1] | 0, a = F[o + 2] | 0, mine = t === 0;
    const msg = { 1: mine ? (who === -1 ? "" : "Enemy has your flag") : who === 0 ? "You have the enemy flag" : "We have their flag", 2: mine ? "Your flag returned" : "Enemy flag returned", 3: mine ? "Enemy captured your flag" : "Flag captured", 4: mine ? "Your flag is down" : "Enemy flag dropped" }[a];
    if (msg) announce(msg, (a === 3 || a === 1) === mine ? "bad" : "good");
  } else if (type === 19) announce(`Hardpoint moved to ${gridRef(F[o + 2], F[o + 3])}`, "good");
  else if (type === 20) {
    const tier = F[o + 2] | 0;
    if (who === 0) announce(tier >= 5 ? "Ladder complete" : `${WEAPONS[[1, 0, 2, 3, 4][tier]].name}`, "good");
    else if (tier === 4) announce(`${nameOf(who)} is on the last weapon`, "bad");
  } else if (type === 21) { if (who === 0) announce("Out of lives", "bad"); }
  else if (type === 22) {
    const hit = (F[o + 2] | 0) >= 0;
    if (who === 0) { vmThrowT = 0.4; blip(hit ? 180 : 420, hit ? 0.12 : 0.06, 0.25, hit ? "square" : "triangle"); }
  }
}
