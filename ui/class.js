// ---------- create-a-class (Pick 10), credits, prestige and weapon levels ----------
const ATT = [
  { n: "Reflex sight", d: "Tighter spread when aiming down sights", lv: 2 },
  { n: "Extended mag", d: "Half again as many rounds per magazine", lv: 5 },
  { n: "Suppressor", d: "Off enemy minimaps when firing · 15% less range", lv: 7 },
  { n: "Foregrip", d: "35% less recoil", lv: 4 },
  { n: "Laser", d: "35% less hip-fire spread", lv: 6 },
  { n: "Fast mag", d: "35% faster reloads", lv: 3 },
  { n: "Long barrel", d: "30% more damage range", lv: 8 },
];
const PERKS = [
  { b: 0, t: 0, n: "Lightweight", d: "Move 8% faster" }, { b: 1, t: 0, n: "Flak Jacket", d: "Half damage from explosives" }, { b: 2, t: 0, n: "Ghost", d: "Enemy UAVs can't see you" },
  { b: 3, t: 1, n: "Fast Hands", d: "Reload 30% faster, swap weapons 40% faster" }, { b: 4, t: 1, n: "Hardline", d: "Scorestreaks cost 20% less" }, { b: 5, t: 1, n: "Steady Aim", d: "35% less hip-fire spread" },
  { b: 6, t: 2, n: "Scavenger", d: "Kills refill your frags" }, { b: 7, t: 2, n: "Quick Fix", d: "Health comes back sooner and faster" }, { b: 8, t: 2, n: "Cold-Blooded", d: "Bots react slower to you; gunships ignore you" },
];
const WILD = [
  { id: "overkill", n: "Overkill", d: "Carry a second primary in place of the pistol" },
  { id: "greed1", n: "Perk 1 Greed", d: "Take a second tier 1 perk" }, { id: "greed2", n: "Perk 2 Greed", d: "Take a second tier 2 perk" }, { id: "greed3", n: "Perk 3 Greed", d: "Take a second tier 3 perk" },
  { id: "gunfighter", n: "Gunfighter", d: "A third primary attachment" }, { id: "danger", n: "Danger Close", d: "One more frag; frags hit 30% harder" },
];
const PRICE = { w: [0, 1500, 2000, 2500, 0], p: [0, 1000, 1200, 0, 1200, 1000, 0, 1000, 1200], wc: 1500 };
const WLV = [0, 5, 12, 20, 30, 45, 65, 90, 120, 160];
const weaponLevel = (w) => WLV.filter((k) => PROG.wk[w] >= k).length;
const DEFAULT_CLASSES = [
  { name: "Rifleman", primary: 0, pAtt: [0, 5], secondary: 4, sAtt: [], frags: 2, stim: 1, perks: [0, 3, 6], wild: [] },
  { name: "Close quarters", primary: 1, pAtt: [], secondary: 4, sAtt: [], frags: 1, stim: 1, perks: [0, 3, 6], wild: [] },
  { name: "Long range", primary: 3, pAtt: [], secondary: 4, sAtt: [], frags: 1, stim: 0, perks: [0, 3, 6], wild: [] },
];
PROG.cr = PROG.cr ?? 3000; PROG.prestige = PROG.prestige || 0; PROG.tokens = PROG.tokens || 0;
PROG.own = Object.assign({ w: [1, 0, 0, 0, 1], p: [1, 0, 0, 1, 0, 0, 1, 0, 0], wc: [0, 0, 0, 0, 0, 0] }, PROG.own || {});
PROG.classes = PROG.classes || JSON.parse(JSON.stringify(DEFAULT_CLASSES));
PROG.cls = PROG.cls || 0;
const curClass = () => PROG.classes[PROG.cls] || PROG.classes[0];
const hasWild = (c, id) => c.wild.includes(id);
function classCost(c) { return 1 + c.pAtt.length + 1 + c.sAtt.length + c.frags + c.stim + c.perks.length + c.wild.length; }
const owned = (kind, i) => !!PROG.own[kind][i];
// sanitize a class against ownership, levels and rule limits
function fixClass(c) {
  if (!owned("w", c.primary)) c.primary = 0;
  c.pAtt = c.pAtt.filter((a) => ATT[a].lv <= weaponLevel(c.primary)).slice(0, hasWild(c, "gunfighter") ? 3 : 2);
  if (c.secondary !== 4 && (!hasWild(c, "overkill") || !owned("w", c.secondary) || c.secondary === c.primary)) { c.secondary = 4; c.sAtt = []; }
  c.sAtt = c.sAtt.filter((a) => ATT[a].lv <= weaponLevel(c.secondary)).slice(0, 1);
  for (let t = 0; t < 3; t++) { const tp = c.perks.filter((b) => PERKS[b].t === t), cap = hasWild(c, "greed" + (t + 1)) ? 2 : 1; if (tp.length > cap) c.perks = c.perks.filter((b) => !tp.slice(cap).includes(b)); }
  c.perks = c.perks.filter((b) => owned("p", b)); c.wild = c.wild.filter((id) => owned("wc", WILD.findIndex((w) => w.id === id)));
  while (classCost(c) > 10 && c.wild.length) c.wild.pop();
  while (classCost(c) > 10 && c.pAtt.length) c.pAtt.pop();
  return c;
}
PROG.classes.forEach(fixClass);
CFG.wpn = curClass().primary;
function simClass() {
  const c = fixClass(curClass());
  const mask = (l) => l.reduce((m, a) => m | (1 << a), 0);
  return { primary: c.primary, secondary: c.secondary, att0: mask(c.pAtt), att1: mask(c.sAtt), perks: c.perks.reduce((m, b) => m | (1 << b), 0) | (hasWild(c, "danger") ? 1 << 12 : 0), lethal: c.frags, stims: c.stim };
}
