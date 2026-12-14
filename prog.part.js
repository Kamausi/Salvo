// ---------- progression: XP, levels, weapon finishes (saved in this browser) ----------
const PROG = Object.assign({ xp: 0, wk: [0, 0, 0, 0, 0], fin: [0, 0, 0, 0, 0], matches: 0, wins: 0 }, store.get("prog", {}));
const saveProg = () => store.set("prog", PROG);
const RANKS = ["Recruit", "Private", "Corporal", "Sergeant", "Staff Sergeant", "Warrant Officer", "Lieutenant", "Captain", "Major", "Colonel", "General"];
const MAX_LV = 55;
const needFor = (L) => 1000 + 250 * (L - 1);
function levelOf(xp) {
  let L = 1;
  while (L < MAX_LV && xp >= needFor(L)) { xp -= needFor(L); L++; }
  return { L, into: xp, need: L < MAX_LV ? needFor(L) : 0, rank: RANKS[Math.min(RANKS.length - 1, Math.floor((L - 1) / 5))] };
}
const FINISHES = [
  { name: "Factory", need: 0, sw: "linear-gradient(135deg,#55524a,#44494c)" },
  { name: "Woodland", need: 25, sw: "linear-gradient(135deg,#57634d 0 40%,#3a4334 40% 60%,#77795a 60%)" },
  { name: "Arctic", need: 75, sw: "linear-gradient(135deg,#d9dde0 0 40%,#a9b0b6 40% 62%,#eef1f3 62%)" },
  { name: "Gilded", need: 150, sw: "linear-gradient(135deg,#2a2826 0 45%,#c9a04a 45%)" },
];
const unlocked = (wid, f) => PROG.wk[wid] >= FINISHES[f].need;
let FIN_TX = null, FIN_ORIG = null;
function applyFinish(wid) {
  if (typeof vmM === "undefined") return;
  if (!FIN_TX) {
    FIN_TX = {
      wood: canvasTex(256, 256, (g) => camoPaint(g, 0, 0, 256, CAMO_A[0], CAMO_A[1], 21)),
      arctic: canvasTex(256, 256, (g) => camoPaint(g, 0, 0, 256, "#d9dde0", ["#a9b0b6", "#eef1f3", "#7d868d"], 22)),
    };
    FIN_ORIG = ["poly", "tan", "metal", "dark"].map((k) => ({ k, map: vmM[k].map, col: vmM[k].color.clone(), r: vmM[k].roughness, m: vmM[k].metalness }));
  }
  for (const o of FIN_ORIG) { const m = vmM[o.k]; m.map = o.map; m.color.copy(o.col); m.roughness = o.r; m.metalness = o.m; }
  // the pistol wears the best finish it has earned; primaries wear the one picked in the menu
  let f = wid === 4 ? [3, 2, 1, 0].find((k) => unlocked(4, k)) : PROG.fin[wid] || 0;
  if (!unlocked(wid, f)) f = 0;
  if (f === 1 || f === 2) {
    const t = f === 1 ? FIN_TX.wood : FIN_TX.arctic;
    for (const k of ["poly", "tan"]) { vmM[k].map = t; vmM[k].color.setRGB(1, 1, 1); }
  } else if (f === 3) {
    vmM.metal.color.copy(lin("#c9a04a")); vmM.metal.metalness = 0.92; vmM.metal.roughness = 0.28;
    for (const k of ["poly", "tan"]) vmM[k].color.copy(lin("#2a2826"));
  }
}
// what this match has earned so far
let SESS = null;
function newSession() { SESS = { kills: 0, heads: 0, frags: 0, skills: 0, caps: 0, neut: 0, streaks: 0, xp: 0, lv0: levelOf(PROG.xp), unlocks: [], done: false }; }
function award(xp, label) {
  if (!SESS || SESS.done || STATE !== "play") return;
  SESS.xp += xp;
  plusT = 1; $("plus").textContent = (label ? label + "  " : "") + "+" + xp;
}
function countWeaponKill(wid) {
  PROG.wk[wid]++;
  for (let f = 1; f < FINISHES.length; f++) if (PROG.wk[wid] === FINISHES[f].need) {
    SESS.unlocks.push(`${FINISHES[f].name} · ${WEAPONS[wid].short}`);
    announce(`${FINISHES[f].name} finish unlocked · ${WEAPONS[wid].short}`, "good");
  }
  saveProg();
}
function commitSession(result) { // result: "win" | "draw" | "loss" | "quit"
  if (!SESS || SESS.done) return null;
  const bonus = { win: 500, draw: 250, loss: 150, quit: 0 }[result];
  SESS.xp += bonus; SESS.bonus = bonus; SESS.done = true;
  PROG.xp += SESS.xp; if (result !== "quit") PROG.matches++; if (result === "win") PROG.wins++;
  saveProg(); renderRank();
  return SESS;
}
function xpPanelHtml(S) {
  const lv1 = levelOf(PROG.xp), up = lv1.L > S.lv0.L;
  const rows = [
    ["Kills", S.kills, S.kills * 100], ["Headshots", S.heads, S.heads * 50], ["Frag kills", S.frags, S.frags * 50], ["Killstreak kills", S.skills, S.skills * 25],
    ["Streaks called", S.streaks, S.streaks * 50], ["Captures", S.caps, S.caps * 150], ["Neutralised", S.neut, S.neut * 75], ["Match bonus", "", S.bonus],
  ].filter((r) => r[2] > 0);
  return `<div class="xprows">${rows.map((r) => `<div><span>${r[0]}${r[1] !== "" ? ` <em>×${r[1]}</em>` : ""}</span><b>+${r[2]}</b></div>`).join("")}<div class="tot"><span>Total</span><b>+${S.xp} XP</b></div></div>
    <div class="xplv"><span>${up ? `Level up · <b>${lv1.L}</b> ${lv1.rank}` : `Level ${lv1.L} · ${lv1.rank}`}</span><span>${lv1.need ? `${lv1.into.toLocaleString()} / ${lv1.need.toLocaleString()}` : "Max level"}</span></div>
    <div class="xpbar"><i id="xpFill" style="width:${up ? 0 : (100 * S.lv0.into / S.lv0.need).toFixed(1)}%"></i></div>
    ${S.unlocks.length ? `<div class="unl">Unlocked: ${S.unlocks.join(", ")}</div>` : ""}`;
}
function renderRank() {
  const el = $("rankCard"); if (!el) return;
  const l = levelOf(PROG.xp);
  el.innerHTML = `<div class="rk"><b>${l.L}</b><span>${l.rank}</span><em>${PROG.wins} wins · ${PROG.matches} matches</em></div><div class="xpbar"><i style="width:${l.need ? (100 * l.into / l.need).toFixed(1) : 100}%"></i></div><div class="rkxp">${l.need ? `${l.into.toLocaleString()} / ${l.need.toLocaleString()} XP to level ${l.L + 1}` : "Max level"}</div>`;
}
function renderFinishes() {
  const el = $("fins"); if (!el) return;
  const w = CFG.wpn;
  if (!unlocked(w, PROG.fin[w] || 0)) PROG.fin[w] = 0;
  el.innerHTML = `<span class="fk">${PROG.wk[w]} kills</span>` + FINISHES.map((f, k) => {
    const ok = unlocked(w, k), on = (PROG.fin[w] || 0) === k;
    return `<button class="fin${on ? " on" : ""}" data-f="${k}" ${ok ? "" : "disabled"} aria-pressed="${on}" title="${f.name}${ok ? "" : ` · unlocks at ${f.need} kills`}"><i style="background:${f.sw}"></i><span>${ok ? f.name : f.need + " kills"}</span></button>`;
  }).join("");
  el.querySelectorAll(".fin").forEach((b) => (b.onclick = () => { PROG.fin[w] = +b.dataset.f; saveProg(); renderFinishes(); }));
}

