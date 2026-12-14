// ---------- the Pick 10 editor ----------
let SLOT = "primary";
const SLOTS = [
  ["primary", "Primary"], ["patt", "Attach."], ["secondary", "Secondary"], ["satt", "Attach."], ["lethal", "Lethal"], ["tactical", "Tactical"],
  ["perk1", "Perk 1"], ["perk2", "Perk 2"], ["perk3", "Perk 3"], ["wild", "Wildcards"],
];
let toastT = null;
function toast(msg) {
  let el = document.querySelector(".toast"); if (!el) { el = document.createElement("div"); el.className = "toast"; document.body.appendChild(el); }
  el.textContent = msg; el.classList.add("on"); clearTimeout(toastT); toastT = setTimeout(() => el.classList.remove("on"), 1800);
}
function saveClass() { fixClass(curClass()); CFG.wpn = curClass().primary; saveProg(); renderLoadout(); renderSummary(); applyFinish(CFG.wpn); renderRank(); }
// try a change; refuse it if it breaks Pick 10
function tryEdit(fn) {
  const c = curClass(), before = JSON.stringify(c);
  fn(c);
  if (classCost(c) > 10) { Object.assign(c, JSON.parse(before)); toast("Pick 10 is full · drop something first"); return; }
  saveClass();
}
function buy(kind, i, price, token) {
  if (token) { if (PROG.tokens < 1) return; PROG.tokens--; }
  else { if (PROG.cr < price) { toast("Not enough credits"); return; } PROG.cr -= price; }
  PROG.own[kind][i] = 1; blip(880, 0.08, 0.15, "triangle"); saveProg(); renderLoadout(); renderRank();
}
const pips = (n) => `<span class="c">${"<i></i>".repeat(n)}</span>`;
const buyBtn = (kind, i, price) => `<button class="buy" data-buy="${kind}:${i}:${price}" ${PROG.cr < price ? "disabled" : ""}>${price.toLocaleString()} CR</button>${PROG.tokens > 0 ? `<button class="buy tk" data-tok="${kind}:${i}">Token</button>` : ""}`;
function renderLoadout() {
  const c = curClass();
  $("ctabs").innerHTML = PROG.classes.map((k, i) => `<button data-c="${i}" aria-pressed="${i === PROG.cls}">${k.name}</button>`).join("");
  $("ctabs").querySelectorAll("button").forEach((b) => (b.onclick = () => { PROG.cls = +b.dataset.c; saveClass(); }));
  const cost = classCost(c);
  $("pts").innerHTML = `<div class="pp">${Array.from({ length: 10 }, (_, k) => `<i class="${k < cost ? "on" : ""}"></i>`).join("")}</div><b>${cost}/10</b><span>points</span>`;
  const chips = (l) => l.length ? l.map((a) => `<em>${ATT[a].n}</em>`).join("") : `<span class="none">None</span>`;
  const perkChips = (t) => { const l = c.perks.filter((b) => PERKS[b].t === t); return l.length ? l.map((b) => `<em>${PERKS[b].n}</em>`).join("") : `<span class="none">Empty</span>`; };
  const val = {
    primary: [`<b>${WEAPONS[c.primary].short}</b><img alt="" src="${silhouette(c.primary).url}">`, 1],
    patt: [chips(c.pAtt), c.pAtt.length], secondary: [`<b>${WEAPONS[c.secondary].short}</b><img alt="" src="${silhouette(c.secondary).url}">`, 1], satt: [chips(c.sAtt), c.sAtt.length],
    lethal: [c.frags ? `<em>Frag ×${c.frags}</em>` : `<span class="none">None</span>`, c.frags], tactical: [c.stim ? "<em>Stim</em>" : `<span class="none">None</span>`, c.stim],
    perk1: [perkChips(0), c.perks.filter((b) => PERKS[b].t === 0).length], perk2: [perkChips(1), c.perks.filter((b) => PERKS[b].t === 1).length], perk3: [perkChips(2), c.perks.filter((b) => PERKS[b].t === 2).length],
    wild: [c.wild.length ? c.wild.map((id) => `<em>${WILD.find((w) => w.id === id).n}</em>`).join("") : `<span class="none">None</span>`, c.wild.length],
  };
  $("slots10").innerHTML = SLOTS.map(([k, label]) => `<button class="sl" data-s="${k}" aria-pressed="${k === SLOT}"><span class="k">${label}</span><span class="v">${val[k][0]}</span>${pips(val[k][1])}</button>`).join("");
  $("slots10").querySelectorAll(".sl").forEach((b) => (b.onclick = () => { SLOT = b.dataset.s; renderLoadout(); }));
  renderPicker(c);
  const showW = SLOT === "secondary" || SLOT === "satt" ? c.secondary : c.primary;
  $("statCard").hidden = !(SLOT === "primary" || SLOT === "patt" || SLOT === "secondary" || SLOT === "satt");
  renderWeaponInfo(showW);
}
function renderPicker(c) {
  const el = $("picker"); let h = "", hint = "";
  const opt = (on, title, desc, state, attrs, lock) => `<button class="opt10${on ? " on" : ""}${lock ? " lock" : ""}" ${attrs}><b>${title}</b><span>${desc}</span>${state}</button>`;
  if (SLOT === "primary" || SLOT === "secondary") {
    const list = SLOT === "primary" ? [0, 1, 2, 3] : hasWild(c, "overkill") ? [4, 0, 1, 2, 3].filter((w) => w !== c.primary) : [4];
    hint = SLOT === "secondary" && !hasWild(c, "overkill") ? "Take the Overkill wildcard to carry a second primary here." : "Weapons level up with kills and unlock attachments.";
    h = list.map((w) => {
      const own = owned("w", w), on = (SLOT === "primary" ? c.primary : c.secondary) === w;
      const st = own ? `<span class="st">${on ? "Equipped" : "LV " + weaponLevel(w)}</span>` : `<span class="st" style="display:flex;gap:4px">${buyBtn("w", w, PRICE.w[w])}</span>`;
      return opt(on, `<img alt="" src="${silhouette(w).url}">${WEAPONS[w].name}`, `${WINFO[w].cls} · ${PROG.wk[w]} kills`, st, `data-w="${w}"`, !own);
    }).join("");
  } else if (SLOT === "patt" || SLOT === "satt") {
    const w = SLOT === "patt" ? c.primary : c.secondary, lv = weaponLevel(w), l = SLOT === "patt" ? c.pAtt : c.sAtt;
    const cap = SLOT === "patt" ? (hasWild(c, "gunfighter") ? 3 : 2) : 1;
    hint = `${WEAPONS[w].name} · level ${lv} of 10. Up to ${cap} attachment${cap > 1 ? "s" : ""}${SLOT === "patt" && cap === 2 ? " (Gunfighter allows 3)" : ""}.`;
    h = ATT.map((a, k) => { const ok = a.lv <= lv, on = l.includes(k); return opt(on, a.n, a.d, `<span class="st">${on ? "On" : ok ? "1 pt" : "LV " + a.lv}</span>`, `data-a="${k}" ${ok ? "" : "disabled"}`, !ok); }).join("");
  } else if (SLOT === "lethal") {
    hint = "Each frag costs a point." + (hasWild(c, "danger") ? " Danger Close adds one more for free." : "");
    h = [0, 1, 2].map((n) => opt(c.frags === n, n ? `Frag ×${n}` : "None", n ? "Cooks for 2.4 s, bounces off walls" : "Spend the points elsewhere", `<span class="st">${n} pt</span>`, `data-f="${n}"`)).join("");
  } else if (SLOT === "tactical") {
    hint = `Use it with ${TOUCH ? "the + button" : "T"}: full health on the spot, once per life.`;
    h = opt(c.stim === 1, "Stim", "Instant heal, once per life", `<span class="st">1 pt</span>`, `data-st="1"`) + opt(c.stim === 0, "None", "Spend the point elsewhere", `<span class="st">0 pt</span>`, `data-st="0"`);
  } else if (SLOT.startsWith("perk")) {
    const t = +SLOT[4] - 1, cap = hasWild(c, "greed" + (t + 1)) ? 2 : 1;
    hint = `Tier ${t + 1}. ${cap === 2 ? "Greed lets you take two." : "One per tier, or two with Perk " + (t + 1) + " Greed."}`;
    h = PERKS.filter((p) => p.t === t).map((p) => {
      const own = owned("p", p.b), on = c.perks.includes(p.b);
      const st = own ? `<span class="st">${on ? "On" : "1 pt"}</span>` : `<span class="st" style="display:flex;gap:4px">${buyBtn("p", p.b, PRICE.p[p.b])}</span>`;
      return opt(on, p.n, p.d, st, `data-p="${p.b}"`, !own);
    }).join("");
  } else if (SLOT === "wild") {
    hint = "Wildcards bend the rules. Each one costs a point.";
    h = WILD.map((wc, k) => {
      const own = owned("wc", k), on = hasWild(c, wc.id);
      const st = own ? `<span class="st">${on ? "On" : "1 pt"}</span>` : `<span class="st" style="display:flex;gap:4px">${buyBtn("wc", k, PRICE.wc)}</span>`;
      return opt(on, wc.n, wc.d, st, `data-wc="${wc.id}"`, !own);
    }).join("");
  }
  el.innerHTML = `<div style="display:flex;justify-content:space-between;align-items:baseline"><h3>${SLOTS.find((s) => s[0] === SLOT)[1] === "Attach." ? "Attachments" : SLOTS.find((s) => s[0] === SLOT)[1]}</h3><span class="cr">${PROG.cr.toLocaleString()} CR${PROG.tokens ? ` · ${PROG.tokens} token${PROG.tokens > 1 ? "s" : ""}` : ""}</span></div><div class="hint">${hint}</div><div style="display:grid;gap:5px">${h}</div>`;
  el.querySelectorAll("[data-buy]").forEach((b) => (b.onclick = (e) => { e.stopPropagation(); const [k, i, p] = b.dataset.buy.split(":"); buy(k, +i, +p, false); }));
  el.querySelectorAll("[data-tok]").forEach((b) => (b.onclick = (e) => { e.stopPropagation(); const [k, i] = b.dataset.tok.split(":"); buy(k, +i, 0, true); }));
  el.querySelectorAll(".opt10").forEach((b) => (b.onclick = () => {
    const d = b.dataset;
    if (d.w !== undefined) { const w = +d.w; if (!owned("w", w)) return toast("Buy it first"); tryEdit((c) => { if (SLOT === "primary") { c.primary = w; c.pAtt = []; if (c.secondary === w) c.secondary = 4; } else { c.secondary = w; c.sAtt = []; } }); }
    else if (d.a !== undefined) { const a = +d.a; tryEdit((c) => { const l = SLOT === "patt" ? c.pAtt : c.sAtt, cap = SLOT === "patt" ? (hasWild(c, "gunfighter") ? 3 : 2) : 1; const i = l.indexOf(a); if (i >= 0) l.splice(i, 1); else { if (l.length >= cap) l.shift(); l.push(a); } }); }
    else if (d.f !== undefined) tryEdit((c) => (c.frags = +d.f));
    else if (d.st !== undefined) tryEdit((c) => (c.stim = +d.st));
    else if (d.p !== undefined) { const pb = +d.p; if (!owned("p", pb)) return toast("Buy it first"); tryEdit((c) => { const t = PERKS[pb].t, cap = hasWild(c, "greed" + (t + 1)) ? 2 : 1, i = c.perks.indexOf(pb); if (i >= 0) c.perks.splice(i, 1); else { const same = c.perks.filter((b) => PERKS[b].t === t); if (same.length >= cap) c.perks.splice(c.perks.indexOf(same[0]), 1); c.perks.push(pb); } }); }
    else if (d.wc !== undefined) { const k = WILD.findIndex((w) => w.id === d.wc); if (!owned("wc", k)) return toast("Buy it first"); tryEdit((c) => { const i = c.wild.indexOf(d.wc); if (i >= 0) c.wild.splice(i, 1); else c.wild.push(d.wc); }); }
  }));
}
