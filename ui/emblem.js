// ---------- emblem editor: up to 32 layers of shapes, each moved, scaled, rotated, flipped, coloured and faded ----------
// every shape is drawn in a 100 x 100 box centred on 50,50
const SHAPES = [
  ["Circle", '<circle cx="50" cy="50" r="40"/>'], ["Ring", '<path fill-rule="evenodd" d="M50 10a40 40 0 1 0 0.01 0zM50 22a28 28 0 1 1-0.01 0z"/>'],
  ["Square", '<rect x="12" y="12" width="76" height="76"/>'], ["Diamond", '<path d="M50 6 94 50 50 94 6 50z"/>'],
  ["Triangle", '<path d="M50 8 92 86H8z"/>'], ["Hexagon", '<path d="M50 6 88 28v44L50 94 12 72V28z"/>'],
  ["Star", '<path d="M50 6l12.9 28.3 30.9 3.5-23.1 20.9 6.5 30.4L50 73.6 22.8 89.1l6.5-30.4L6.2 37.8l30.9-3.5z"/>'], ["Spark", '<path d="M50 4 58 42 96 50 58 58 50 96 42 58 4 50 42 42z"/>'],
  ["Shield", '<path d="M50 6 88 18v30c0 24-16 38-38 46C28 86 12 72 12 48V18z"/>'], ["Chevron", '<path d="M8 30 50 58 92 30v22L50 80 8 52z"/>'],
  ["Arrow", '<path d="M50 6 88 48H64v46H36V48H12z"/>'], ["Cross", '<path d="M38 6h24v32h32v24H62v32H38V62H6V38h32z"/>'],
  ["X", '<path d="M22 6 50 34 78 6l16 16-28 28 28 28-16 16-28-28-28 28L6 78l28-28L6 22z"/>'], ["Bolt", '<path d="M58 4 20 56h26L38 96 80 40H54z"/>'],
  ["Crescent", '<path d="M62 8a42 42 0 1 0 0 84 34 34 0 1 1 0-84z"/>'], ["Flame", '<path d="M50 4c6 18 30 26 30 52a30 30 0 0 1-60 0c0-14 8-20 12-28 2 10 8 14 12 14-6-14 0-28 6-38z"/>'],
  ["Wing", '<path d="M6 30c30-6 60-4 88 12-14 0-24 4-34 8 12 0 22 2 30 8-12 2-22 4-32 10 8 2 14 6 18 12-20-2-40-10-56-26C14 46 8 40 6 30z"/>'], ["Crosshair", '<path fill-rule="evenodd" d="M50 14a36 36 0 1 0 .01 0zM50 22a28 28 0 1 1-.01 0zM47 0h6v34h-6zM47 66h6v34h-6zM0 47h34v6H0zM66 47h34v6H66z"/>'],
  ["Skull", '<path fill-rule="evenodd" d="M50 8C28 8 14 24 14 44c0 12 6 20 14 24v14h44V68c8-4 14-12 14-24C86 24 72 8 50 8zM34 38a9 9 0 1 1 0 18 9 9 0 0 1 0-18zm32 0a9 9 0 1 1 0 18 9 9 0 0 1 0-18zM50 58l6 10H44z"/>'], ["Wolf", '<path d="M14 10 34 32h32L86 10 82 52 66 86H34L18 52z"/>'],
  ["Stripe", '<rect x="4" y="40" width="92" height="20"/>'], ["Bars", '<path d="M8 20h84v12H8zM8 44h84v12H8zM8 68h84v12H8z"/>'],
  ["Dots", '<circle cx="25" cy="25" r="11"/><circle cx="75" cy="25" r="11"/><circle cx="25" cy="75" r="11"/><circle cx="75" cy="75" r="11"/><circle cx="50" cy="50" r="11"/>'], ["Laurel", '<path d="M50 92C24 84 10 62 12 30c6 10 12 16 20 18-8 4-12 2-16-2 2 14 8 26 18 34-6 0-10-2-14-6 8 12 18 18 30 22zm0 0c26-8 40-30 38-62-6 10-12 16-20 18 8 4 12 2 16-2-2 14-8 26-18 34 6 0 10-2 14-6-8 12-18 18-30 22z"/>'],
];
const EM_COLS = ["#e8e4da", "#9aa2a3", "#2a2e30", "#0e1214", "#e3a857", "#d4543f", "#e0715b", "#c9a04a", "#69b8c8", "#3e7f8f", "#46503d", "#7b8a5a", "#8a7454", "#5b3f8a", "#b0634a", "#f2d38a"];
const EM_DEFAULT = { layers: [
  { s: 8, x: 50, y: 52, k: 0.92, r: 0, f: 0, c: "#2a2e30", o: 1 },
  { s: 8, x: 50, y: 52, k: 0.8, r: 0, f: 0, c: "#46503d", o: 1 },
  { s: 7, x: 50, y: 46, k: 0.42, r: 0, f: 0, c: "#e3a857", o: 1 },
  { s: 20, x: 50, y: 74, k: 0.5, r: 0, f: 0, c: "#e8e4da", o: 0.85 },
] };
PROG.emblem = PROG.emblem && Array.isArray(PROG.emblem.layers) ? PROG.emblem : JSON.parse(JSON.stringify(EM_DEFAULT));
const EM_MAX = 32;
function emblemSvg(em, size, extra = "") {
  const ls = (em || PROG.emblem).layers.map((L, i) => {
    const sh = SHAPES[L.s] || SHAPES[0];
    return `<g data-l="${i}" transform="translate(${L.x} ${L.y}) rotate(${L.r}) scale(${(L.f ? -1 : 1) * L.k} ${L.k}) translate(-50 -50)" fill="${L.c}" opacity="${L.o}">${sh[1]}</g>`;
  }).join("");
  return `<svg viewBox="0 0 100 100" width="${size}" height="${size}" ${extra}>${ls}</svg>`;
}
let EM_SEL = 0;
const emSave = () => { saveProg(); emTexDirty = true; renderRank(); };
function renderEmblemEditor() {
  const em = PROG.emblem, L = em.layers[EM_SEL];
  $("emCanvas").innerHTML = emblemSvg(em, "100%", 'id="emSvg" style="touch-action:none"') + `<div class="emhint">${em.layers.length ? "Drag to move the selected layer" : "Add a layer to start"}</div>`;
  $("emLayers").innerHTML = `<div class="emtop"><span class="lbl">Layers ${em.layers.length}/${EM_MAX}</span><span><button class="ebtn" data-op="add">Add</button><button class="ebtn" data-op="dup">Copy</button><button class="ebtn" data-op="del">Delete</button></span></div>` +
    `<div class="emlist">${em.layers.map((l, i) => i).reverse().map((i) => { const l = em.layers[i]; return `<button class="eml${i === EM_SEL ? " on" : ""}" data-i="${i}"><span class="sw">${emblemSvg({ layers: [{ ...l, x: 50, y: 50, k: 0.8, r: 0, f: 0 }] }, 22)}</span><span>${i + 1} · ${SHAPES[l.s][0]}</span><span class="mv"><i data-mv="1" data-i="${i}">▲</i><i data-mv="-1" data-i="${i}">▼</i></span></button>`; }).join("")}</div>` +
    `<div class="emtop"><button class="ebtn" data-op="reset">Reset to default</button><button class="ebtn" data-op="clear">Clear all</button></div>`;
  $("emProps").innerHTML = L ? `<span class="lbl">Shape</span><div class="emshapes">${SHAPES.map((s, k) => `<button class="esh${k === L.s ? " on" : ""}" data-s="${k}" title="${s[0]}">${emblemSvg({ layers: [{ s: k, x: 50, y: 50, k: 0.8, r: 0, f: 0, c: "#e8e4da", o: 1 }] }, 26)}</button>`).join("")}</div>
    <span class="lbl">Colour</span><div class="emcols">${EM_COLS.map((c) => `<button class="ecol${c === L.c ? " on" : ""}" data-c="${c}" style="background:${c}" title="${c}"></button>`).join("")}<input type="color" id="emPick" value="${L.c}" title="Any colour"></div>
    <label class="erow"><span>Size</span><input type="range" min="0.05" max="1.6" step="0.01" value="${L.k}" data-p="k"></label>
    <label class="erow"><span>Rotate</span><input type="range" min="-180" max="180" step="1" value="${L.r}" data-p="r"></label>
    <label class="erow"><span>Opacity</span><input type="range" min="0.05" max="1" step="0.01" value="${L.o}" data-p="o"></label>
    <div class="emtop"><button class="ebtn${L.f ? " on" : ""}" data-op="flip">Flip</button><button class="ebtn" data-op="center">Centre</button></div>` : `<div class="hint">No layer selected.</div>`;
  bindEmblem();
}
function bindEmblem() {
  const em = PROG.emblem;
  $("emLayers").querySelectorAll(".eml").forEach((b) => (b.onclick = (e) => {
    const mv = e.target.dataset.mv;
    if (mv) { const i = +e.target.dataset.i, j = i + +mv; if (j >= 0 && j < em.layers.length) { [em.layers[i], em.layers[j]] = [em.layers[j], em.layers[i]]; EM_SEL = j; emSave(); } }
    else EM_SEL = +b.dataset.i;
    renderEmblemEditor();
  }));
  document.querySelectorAll("#emLayers [data-op], #emProps [data-op]").forEach((b) => (b.onclick = () => {
    const op = b.dataset.op, L = em.layers[EM_SEL];
    if (op === "add") { if (em.layers.length >= EM_MAX) return toast(`${EM_MAX} layers is the limit`); em.layers.push({ s: 0, x: 50, y: 50, k: 0.5, r: 0, f: 0, c: "#e8e4da", o: 1 }); EM_SEL = em.layers.length - 1; }
    if (op === "dup" && L) { if (em.layers.length >= EM_MAX) return toast(`${EM_MAX} layers is the limit`); em.layers.splice(EM_SEL + 1, 0, { ...L, x: L.x + 4, y: L.y + 4 }); EM_SEL++; }
    if (op === "del" && L) { em.layers.splice(EM_SEL, 1); EM_SEL = Math.max(0, EM_SEL - 1); }
    if (op === "flip" && L) L.f = L.f ? 0 : 1;
    if (op === "center" && L) { L.x = 50; L.y = 50; }
    if (op === "reset") { PROG.emblem = JSON.parse(JSON.stringify(EM_DEFAULT)); EM_SEL = 0; }
    if (op === "clear") { if (!b.dataset.ok) { b.dataset.ok = 1; b.textContent = "Sure?"; return; } em.layers = []; EM_SEL = 0; }
    emSave(); renderEmblemEditor();
  }));
  const L = em.layers[EM_SEL]; if (!L) return;
  $("emProps").querySelectorAll(".esh").forEach((b) => (b.onclick = () => { L.s = +b.dataset.s; emSave(); renderEmblemEditor(); }));
  $("emProps").querySelectorAll(".ecol").forEach((b) => (b.onclick = () => { L.c = b.dataset.c; emSave(); renderEmblemEditor(); }));
  $("emPick").oninput = (e) => { L.c = e.target.value; emSave(); $("emCanvas").querySelector(`[data-l="${EM_SEL}"]`).setAttribute("fill", L.c); };
  $("emPick").onchange = () => renderEmblemEditor();
  $("emProps").querySelectorAll("input[type=range]").forEach((r) => {
    r.oninput = () => { L[r.dataset.p] = +r.value; const g = $("emCanvas").querySelector(`[data-l="${EM_SEL}"]`); if (g) { g.setAttribute("transform", `translate(${L.x} ${L.y}) rotate(${L.r}) scale(${(L.f ? -1 : 1) * L.k} ${L.k}) translate(-50 -50)`); g.setAttribute("opacity", L.o); } };
    r.onchange = () => { emSave(); renderEmblemEditor(); };
  });
  // drag the selected layer on the canvas
  const svg = $("emSvg"); let drag = null;
  svg.onpointerdown = (e) => { const t = e.target.closest("[data-l]"); if (t) { EM_SEL = +t.dataset.l; } const r = svg.getBoundingClientRect(); drag = { r, L: em.layers[EM_SEL] }; try { svg.setPointerCapture(e.pointerId); } catch (_) {} if (t) renderEmblemEditorLite(); };
  svg.onpointermove = (e) => { if (!drag || !drag.L) return; const { r, L } = drag; L.x = Math.max(0, Math.min(100, ((e.clientX - r.left) / r.width) * 100)); L.y = Math.max(0, Math.min(100, ((e.clientY - r.top) / r.height) * 100)); const g = svg.querySelector(`[data-l="${EM_SEL}"]`); if (g) g.setAttribute("transform", `translate(${L.x} ${L.y}) rotate(${L.r}) scale(${(L.f ? -1 : 1) * L.k} ${L.k}) translate(-50 -50)`); };
  svg.onpointerup = () => { if (drag) { drag = null; emSave(); renderEmblemEditor(); } };
}
function renderEmblemEditorLite() { $("emLayers").querySelectorAll(".eml").forEach((b) => b.classList.toggle("on", +b.dataset.i === EM_SEL)); }
// a texture of the emblem for the operator's shoulder patch
let emTexDirty = true, EM_TEX = null;
function emblemTexture() {
  if (EM_TEX && !emTexDirty) return EM_TEX;
  emTexDirty = false;
  const c = document.createElement("canvas"); c.width = c.height = 128;
  if (!EM_TEX) { EM_TEX = new THREE.CanvasTexture(c); EM_TEX.encoding = THREE.sRGBEncoding; }
  const img = new Image();
  img.onload = () => { const g = EM_TEX.image.getContext("2d"); g.clearRect(0, 0, 128, 128); g.drawImage(img, 0, 0, 128, 128); EM_TEX.needsUpdate = true; };
  img.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(emblemSvg(PROG.emblem, 128, 'xmlns="http://www.w3.org/2000/svg"'));
  return EM_TEX;
}
