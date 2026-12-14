// ---------- front end: tabs, daily challenges, notes, loadout stats, career, and the operator / weapon stage ----------
const unb64 = (b) => { const s = atob(b), u = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i); return u.buffer; };
// white side-on silhouettes of the real gun meshes (muzzle to the right), drawn once and reused by the HUD and the menu
const SIL = [];
function silhouette(wid) {
  if (SIL[wid]) return SIL[wid];
  const W = 600, H = 184, c = document.createElement("canvas"); c.width = W; c.height = H;
  const g = c.getContext("2d"), tris = [];
  let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
  for (const cls of Object.values(GUNS[wid])) for (const v of Object.values(cls)) {
    const P = new Int16Array(unb64(v.p)), q = new Float32Array((P.length / 3) * 2);
    for (let i = 0, j = 0; i < P.length; i += 3, j += 2) { const x = -P[i + 2], y = -P[i + 1]; q[j] = x; q[j + 1] = y; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    tris.push(q);
  }
  const k = Math.min((W - 8) / (x1 - x0), (H - 8) / (y1 - y0)), ox = (W - (x1 - x0) * k) / 2 - x0 * k, oy = (H - (y1 - y0) * k) / 2 - y0 * k;
  g.beginPath();
  for (const q of tris) for (let j = 0; j < q.length; j += 6) {
    const ax = q[j] * k + ox, ay = q[j + 1] * k + oy, bx = q[j + 2] * k + ox, by = q[j + 3] * k + oy, cx = q[j + 4] * k + ox, cy = q[j + 5] * k + oy;
    const area = (bx - ax) * (cy - ay) - (cx - ax) * (by - ay);
    if (Math.abs(area) < 0.01) continue;
    g.moveTo(ax, ay); if (area > 0) { g.lineTo(bx, by); g.lineTo(cx, cy); } else { g.lineTo(cx, cy); g.lineTo(bx, by); } g.closePath(); // one winding, so the union fills solid
  }
  g.fillStyle = "#fff"; g.fill(); g.lineWidth = 0.8; g.strokeStyle = "#fff"; g.stroke();
  return (SIL[wid] = { c, url: c.toDataURL() });
}
function drawSil(canvas, wid) {
  const S = silhouette(wid).c, g = canvas.getContext("2d"), k = Math.min(canvas.width / S.width, canvas.height / S.height);
  g.clearRect(0, 0, canvas.width, canvas.height);
  g.drawImage(S, canvas.width - S.width * k, (canvas.height - S.height * k) / 2, S.width * k, S.height * k);
}
document.querySelectorAll("img[data-sil]").forEach((im) => (im.src = silhouette(+im.dataset.sil).url));

// the ammo strip: one arc segment per round on a wide curve over the count
function buildPips(n) {
  const C = [150, 440], R = 420, a0 = -108, a1 = -72, per = (a1 - a0) / n, gap = Math.min(per * 0.32, 0.7);
  const pt = (a) => { const r = (a * Math.PI) / 180; return `${(C[0] + R * Math.cos(r)).toFixed(2)} ${(C[1] + R * Math.sin(r)).toFixed(2)}`; };
  let h = "";
  for (let i = 0; i < n; i++) h += `<path d="M${pt(a0 + i * per + gap / 2)} A${R} ${R} 0 0 1 ${pt(a0 + (i + 1) * per - gap / 2)}" style="stroke-width:${n <= 6 ? 11 : n <= 12 ? 9 : 7}px"/>`;
  $("pips").innerHTML = h;
}

const WINFO = [
  { cls: "Assault rifle", role: "Rifleman", s: [62, 64, 70, 60, 68] },
  { cls: "Submachine gun", role: "Assaulter", s: [46, 88, 36, 86, 72] },
  { cls: "Shotgun", role: "Breacher", s: [96, 22, 16, 66, 42] },
  { cls: "Sniper rifle", role: "Marksman", s: [100, 10, 100, 34, 30] },
  { cls: "Pistol", role: "", s: [40, 52, 30, 95, 80] },
];
const STAT_N = ["Damage", "Fire rate", "Range", "Mobility", "Control"];
const MODES = ["Team deathmatch", "Domination"], MAPS = ["Vellara", "Ferro Yard", "Kessa Ridge"], DIFFS = ["Recruit", "Regular", "Veteran"];

// daily challenges: three a day from a pool, seeded by the date, progress saved with the rest of the career
const CH_POOL = [
  { id: "kills", n: 15, xp: 1500, t: "Get 15 kills" },
  { id: "heads", n: 5, xp: 1500, t: "Land 5 headshot kills" },
  { id: "wins", n: 2, xp: 2000, t: "Win 2 matches" },
  { id: "caps", n: 4, xp: 1500, t: "Capture 4 flags in Domination" },
  { id: "frags", n: 3, xp: 1500, t: "Get 3 kills with frag grenades" },
  { id: "streaks", n: 3, xp: 1500, t: "Call in 3 killstreaks" },
  { id: "matches", n: 3, xp: 1000, t: "Finish 3 matches" },
  { id: "w0", n: 10, xp: 1500, t: "Get 10 kills with the K-7" },
  { id: "w1", n: 10, xp: 1500, t: "Get 10 kills with the V-9" },
  { id: "w2", n: 8, xp: 1500, t: "Get 8 kills with the B-12" },
  { id: "w3", n: 6, xp: 1500, t: "Get 6 kills with the L-40" },
  { id: "w4", n: 5, xp: 1500, t: "Get 5 kills with the P-2 pistol" },
];
const dayKey = () => { const d = new Date(); return d.getFullYear() * 10000 + (d.getMonth() + 1) * 100 + d.getDate(); };
function dailies() {
  const day = dayKey();
  if (!PROG.daily || PROG.daily.day !== day) {
    let seed = day % 2147483647 || 1; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const ids = [], pool = CH_POOL.map((c) => c.id);
    while (ids.length < 3) { const id = pool[Math.floor(rnd() * pool.length)]; if (!ids.includes(id) && !(id[0] === "w" && ids.some((x) => x[0] === "w"))) ids.push(id); }
    PROG.daily = { day, c: ids.map((id) => ({ id, p: 0 })) }; saveProg();
  }
  return PROG.daily;
}
function chalCredit(S, result) {
  const gain = { kills: S.kills, heads: S.heads, wins: result === "win" ? 1 : 0, caps: S.caps, frags: S.frags, streaks: S.streaks, matches: result === "quit" ? 0 : 1 };
  S.wk.forEach((n, i) => (gain["w" + i] = n));
  S.chal = [];
  for (const c of dailies().c) {
    const def = CH_POOL.find((d) => d.id === c.id); if (!def || c.p >= def.n) continue;
    c.p = Math.min(def.n, c.p + (gain[c.id] || 0));
    if (c.p >= def.n) { S.chal.push(def); S.xp += def.xp; }
  }
}
function renderChallenges() {
  const d = dailies();
  $("chList").innerHTML = d.c.map((c) => {
    const def = CH_POOL.find((x) => x.id === c.id), done = c.p >= def.n;
    return `<div class="ch${done ? " done" : ""}"><span class="t">${def.t}</span><span class="x">${def.xp.toLocaleString()} XP</span><span class="bar"><i><b style="width:${(100 * c.p / def.n).toFixed(0)}%"></b></i><em>${c.p}/${def.n}</em></span></div>`;
  }).join("");
  const now = new Date(), mid = new Date(now); mid.setHours(24, 0, 0, 0);
  const m = Math.max(1, Math.round((mid - now) / 60000));
  $("chReset").textContent = `Resets in ${Math.floor(m / 60)}h ${m % 60}m`;
}

const NOTES = [
  { tag: "Map", h: "Kessa Ridge", p: "Snow, a radio mast and long sight lines across the pass. In Domination, B sits at the foot of the mast.",
    art: '<svg viewBox="0 0 120 60" fill="none" stroke="#e8e4da" stroke-width="1.5"><path d="M0 58 L30 26 L44 38 L66 12 L92 40 L104 30 L120 44"/><path d="M66 12v-11M62 5h8M63 9h6" stroke="#e3a857"/></svg>' },
  { tag: "Loadout", h: "Earn your finishes", p: "Every primary unlocks Woodland, Arctic and Gilded finishes as its kill count climbs. Pick one in Loadout before you deploy.", sil: 0 },
  { tag: "Tip", h: "Streaks pay off", p: TOUCH ? "Three kills without dying earns a UAV, five an airstrike, seven a gunship. Tap the dial when it reads Ready." : "Three kills without dying earns a UAV, five an airstrike, seven a gunship. Press 4, 5 or 6 when a dial reads Ready.",
    art: '<svg viewBox="0 0 120 60" fill="none" stroke-width="3"><circle cx="20" cy="30" r="16" stroke="#e3a857"/><circle cx="60" cy="30" r="16" stroke="rgba(232,228,218,.25)"/><path d="M60 14a16 16 0 0 1 15 11" stroke="#e8e4da"/><circle cx="100" cy="30" r="16" stroke="rgba(232,228,218,.25)"/></svg>' },
];
let noteI = 0, noteT = 0;
function renderNote() {
  const n = NOTES[noteI];
  $("motd").innerHTML = `<div class="art">${n.art || `<img alt="" src="${silhouette(n.sil).url}" style="position:absolute;right:12px;bottom:12px;width:150px;opacity:.9">`}</div><div class="bd"><span class="tag">${n.tag}</span><h3>${n.h}</h3><p>${n.p}</p><div class="dots">${NOTES.map((_, i) => `<i data-i="${i}" class="${i === noteI ? "on" : ""}"></i>`).join("")}</div></div>`;
  $("motd").querySelectorAll(".dots i").forEach((d) => (d.onclick = () => { noteI = +d.dataset.i; noteT = 0; renderNote(); }));
}

function renderWeaponInfo() {
  const w = CFG.wpn, W = WEAPONS[w], I = WINFO[w];
  $("wClass").textContent = I.cls; $("wTitle").textContent = W.name; $("wpName").textContent = W.name;
  $("wdesc").textContent = W.desc + " P-2 pistol as sidearm.";
  $("wStats").innerHTML = STAT_N.map((n, k) => `<div class="st"><span>${n}</span><i><b style="width:${I.s[k]}%"></b></i><em>${I.s[k]}</em></div>`).join("");
  $("wSpec").innerHTML = `<span>Mag <b>${W.mag}</b></span><span>Reload <b>${W.reload}s</b></span><span>Kills <b>${PROG.wk[w]}</b></span>`;
}
function renderSummary() {
  const s = `${MODES[CFG.mode]} · ${MAPS[CFG.map]} · ${CFG.team}v${CFG.team} · ${DIFFS[CFG.diff]} bots`;
  $("dsum").textContent = s; $("footL").textContent = s;
  const l = levelOf(PROG.xp);
  $("opName").textContent = `Warden ${WINFO[CFG.wpn].role}`; $("opSub").textContent = `${WEAPONS[CFG.wpn].name} · Level ${l.L} ${l.rank}`;
}
const badgeHtml = (l) => `<div class="badge"><svg viewBox="0 0 46 46"><circle class="bg" cx="23" cy="23" r="20"/><circle class="fg" cx="23" cy="23" r="20" pathLength="100" stroke-dasharray="${(l.need ? (100 * l.into) / l.need : 100).toFixed(1)} 100"/></svg><b>${l.L}</b></div>`;
function renderCareer() {
  const l = levelOf(PROG.xp), rate = PROG.matches ? Math.round((100 * PROG.wins) / PROG.matches) : 0;
  $("career").innerHTML = `<div class="mh"><span class="tag">Service record</span><h2>Career</h2></div>
    <div class="card bigrank">${badgeHtml(l)}<div style="display:grid;gap:6px"><span class="lbl">Level ${l.L} of ${MAX_LV}</span><h3>${l.rank}</h3><div class="xpbar"><i style="width:${l.need ? ((100 * l.into) / l.need).toFixed(1) : 100}%"></i></div><span class="rkxp">${l.need ? `${l.into.toLocaleString()} / ${l.need.toLocaleString()} XP to level ${l.L + 1}` : "Max level"}</span></div></div>
    <div class="kv"><div class="card"><b>${PROG.matches}</b><span>Matches</span></div><div class="card"><b>${PROG.wins}</b><span>Wins</span></div><div class="card"><b>${rate}%</b><span>Win rate</span></div><div class="card"><b>${PROG.wk.reduce((a, b) => a + b, 0)}</b><span>Kills</span></div></div>`;
  $("careerR").innerHTML = `<div class="card wk"><span class="lbl">Weapon mastery</span>${WEAPONS.map((W, i) => {
    const next = FINISHES.find((f) => f.need > PROG.wk[i]), prev = [...FINISHES].reverse().find((f) => f.need <= PROG.wk[i]);
    const pct = next ? (100 * (PROG.wk[i] - prev.need)) / (next.need - prev.need) : 100;
    return `<div class="wkr"><b>${W.short}</b><i><u style="width:${pct.toFixed(0)}%"></u></i><em>${next ? `${PROG.wk[i]}/${next.need} · ${next.name}` : `${PROG.wk[i]} · all finishes`}</em></div>`;
  }).join("")}</div>`;
}

let TAB = "play";
const TABS = ["play", "loadout", "career", "settings"];
function setTab(t) {
  TAB = t;
  document.querySelectorAll("#mtabs button").forEach((b) => b.setAttribute("aria-selected", String(b.dataset.tab === t)));
  TABS.forEach((n) => ($("pane-" + n).hidden = n !== t));
  if (t === "career") renderCareer();
  if (t === "loadout") { renderWeaponInfo(); applyFinish(CFG.wpn); }
}
document.querySelectorAll("#mtabs button").forEach((b) => (b.onclick = () => setTab(b.dataset.tab)));
addEventListener("keydown", (e) => {
  if (STATE !== "menu" || $("menu").hidden || e.target.tagName === "INPUT") return;
  const i = TABS.indexOf(TAB);
  if (e.code === "KeyQ") setTab(TABS[(i + TABS.length - 1) % TABS.length]);
  else if (e.code === "KeyE") setTab(TABS[(i + 1) % TABS.length]);
  else if (e.code === "Enter" && !$("deploy").disabled && document.activeElement?.tagName !== "BUTTON") deploy();
});
// any option change refreshes whatever shows it
function onCfg(key) {
  renderSummary();
  if (key === "wpn" || key === "fin") { renderWeaponInfo(); renderFinishes(); applyFinish(CFG.wpn); }
}

// ---------- the stage: the player's operator (Play, Career) or their primary weapon (Loadout), lit like a studio ----------
const STAGE = { cam: new THREE.PerspectiveCamera(26, 1, 0.1, 60), op: null, opW: -1, yaw: 0.45, gyaw: 0, guns: [], buf: new Float32Array(32), drag: null };
{
  menuScene.add(new THREE.HemisphereLight(lin("#c6d3df"), lin("#3a3128"), 0.75));
  const key = new THREE.DirectionalLight(lin("#ffe2bf"), 2.6); key.position.set(-2.2, 3.2, 3.4); menuScene.add(key);
  const rim = new THREE.DirectionalLight(lin("#9fc4dc"), 2.2); rim.position.set(2.6, 2.4, -3.2); menuScene.add(rim);
  const rim2 = new THREE.DirectionalLight(lin("#e3a857"), 0.9); rim2.position.set(-3, 1.2, -2.5); menuScene.add(rim2);
  const sh = canvasTex(128, 128, (g) => { const r = g.createRadialGradient(64, 64, 4, 64, 64, 62); r.addColorStop(0, "rgba(0,0,0,0.75)"); r.addColorStop(0.55, "rgba(0,0,0,0.35)"); r.addColorStop(1, "rgba(0,0,0,0)"); g.fillStyle = r; g.fillRect(0, 0, 128, 128); });
  const blob = new THREE.Mesh(new THREE.CircleGeometry(0.85, 40), new THREE.MeshBasicMaterial({ map: sh, transparent: true, depthWrite: false, toneMapped: false }));
  blob.rotation.x = -Math.PI / 2; blob.position.y = 0.004; menuScene.add(blob);
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.98, 1.0, 96), new THREE.MeshBasicMaterial({ color: lin("#e3a857"), transparent: true, opacity: 0.55, depthWrite: false, toneMapped: false }));
  ring.rotation.x = -Math.PI / 2; ring.position.y = 0.006; menuScene.add(ring);
  STAGE.floor = [blob, ring];
  // the arena behind is pushed back: darker at the panels and the foot of the screen, clearer behind the stage
  STAGE.dimCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); STAGE.dimScene = new THREE.Scene();
  STAGE.dimU = { cx: { value: 0.5 } };
  STAGE.dimScene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
    uniforms: STAGE.dimU, transparent: true, depthTest: false, depthWrite: false, toneMapped: false,
    vertexShader: "varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }",
    fragmentShader: "uniform float cx; varying vec2 vUv; void main(){ float d = abs(vUv.x - cx) * 2.0; float a = 0.42 + 0.42 * smoothstep(0.25, 0.95, d) + 0.25 * smoothstep(0.45, 0.0, vUv.y) + 0.2 * smoothstep(0.8, 1.0, vUv.y); gl_FragColor = vec4(0.055, 0.07, 0.078, clamp(a, 0.0, 0.92)); }",
  })));
}
function stageOperator() {
  const wid = CFG.wpn;
  if (STAGE.op && STAGE.opW === wid) return STAGE.op;
  if (STAGE.op) menuScene.remove(STAGE.op.mesh);
  const r = Math.random; let seed = 90217; Math.random = () => (seed = (seed * 16807) % 2147483647) / 2147483647; // the same face every time
  try { STAGE.op = makeSoldier(0, wid); } finally { Math.random = r; }
  scene.remove(STAGE.op.mesh); menuScene.add(STAGE.op.mesh);
  if (STAGE.op.marker) STAGE.op.marker.visible = false;
  STAGE.op.mesh.castShadow = false;
  STAGE.opW = wid; return STAGE.op;
}
function stageGun(wid) {
  if (STAGE.guns[wid]) return STAGE.guns[wid];
  const pw = { g: new THREE.Group(), mag: new THREE.Group(), act: new THREE.Group(), stock: [], magwell: WV[wid].magwell.clone() };
  pw.g.add(pw.mag); pw.g.add(pw.act); importGun(pw, GUNS[wid]);
  const box = new THREE.Box3().setFromObject(pw.g), c = box.getCenter(new THREE.Vector3()), sz = box.getSize(new THREE.Vector3());
  const k = 1 / Math.max(sz.z, 0.3); pw.g.position.copy(c).multiplyScalar(-k); pw.g.scale.setScalar(k);
  const holder = new THREE.Group(); holder.add(pw.g); holder.visible = false; menuScene.add(holder);
  holder.userData.h = sz.y * k;
  return (STAGE.guns[wid] = holder);
}
// drag on the stage turns the operator or the weapon
document.querySelectorAll(".mstage").forEach((el) => {
  el.addEventListener("pointerdown", (e) => { STAGE.drag = { x: e.clientX, id: e.pointerId }; try { el.setPointerCapture(e.pointerId); } catch (_) {} });
  el.addEventListener("pointermove", (e) => { if (!STAGE.drag || STAGE.drag.id !== e.pointerId) return; const dx = e.clientX - STAGE.drag.x; STAGE.drag.x = e.clientX; if (TAB === "loadout") STAGE.gyaw += dx * 0.012; else STAGE.yaw += dx * 0.012; });
  const end = () => (STAGE.drag = null); el.addEventListener("pointerup", end); el.addEventListener("pointercancel", end);
});
function renderStage(dt) {
  const el = $("pane-" + TAB) && $("pane-" + TAB).querySelector(".mstage");
  const W = innerWidth, H = innerHeight;
  const r = el ? el.getBoundingClientRect() : null;
  const show = r && r.width > 60 && r.height > 60 && (TAB === "play" || TAB === "loadout" || TAB === "career");
  STAGE.dimU.cx.value = r ? (r.left + r.width / 2) / W : 0.5;
  renderer.render(STAGE.dimScene, STAGE.dimCam);
  if (!show) return;
  const gunMode = TAB === "loadout", cam = STAGE.cam;
  const op = stageOperator(); op.mesh.visible = !gunMode; STAGE.floor.forEach((m) => (m.visible = !gunMode));
  STAGE.guns.forEach((g) => g && (g.visible = false));
  const t = performance.now() / 1000;
  cam.aspect = W / H; cam.fov = 26;
  const vh = 2 * Math.tan((cam.fov * Math.PI) / 360); // visible height per metre of distance
  let target, d;
  if (!gunMode) {
    if (!STAGE.drag) STAGE.yaw += (0.45 - STAGE.yaw) * Math.min(1, dt * 0.25) * 0; // stays where it was turned
    const B = STAGE.buf, P = -0.42;
    B[3] = Math.sin(STAGE.yaw) * Math.cos(P); B[4] = Math.sin(P); B[5] = Math.cos(STAGE.yaw) * Math.cos(P); B[16] = CFG.wpn;
    poseSoldier(op, dt, 0, B); op.mesh.geometry = op.hi;
    const frac = (r.height * 0.9) / H; d = 1.95 / frac / vh;
    target = new THREE.Vector3(0, 0.93, 0);
  } else {
    const g = stageGun(CFG.wpn); g.visible = true;
    if (!STAGE.drag) STAGE.gyaw *= Math.pow(0.2, dt);
    g.rotation.set(0.04 * Math.sin(t * 0.7), -Math.PI / 2 + 0.38 * Math.sin(t * 0.35) + STAGE.gyaw, 0.03 * Math.sin(t * 0.5));
    g.position.set(0, 1.0 + 0.012 * Math.sin(t * 1.1), 0);
    const dw = 1.12 / ((r.width * 0.86) / W) / (vh * cam.aspect), dh = (g.userData.h * 2.4) / ((r.height * 0.7) / H) / vh;
    d = Math.max(dw, dh); target = new THREE.Vector3(0, 1.0, 0);
  }
  cam.position.set(target.x, target.y + d * 0.06, target.z + d);
  cam.lookAt(target);
  const cx = r.left + r.width / 2, cy = r.top + r.height / 2 - (gunMode ? 0 : r.height * 0.02);
  cam.setViewOffset(W, H, W / 2 - cx, H / 2 - cy, W, H);
  renderer.clearDepth();
  renderer.render(menuScene, cam);
}
let menuTick = 0;
function menuFrame(dt) {
  menuTick += dt; noteT += dt;
  if (noteT > 8) { noteT = 0; noteI = (noteI + 1) % NOTES.length; renderNote(); }
  if (menuTick > 20) { menuTick = 0; renderChallenges(); }
}
