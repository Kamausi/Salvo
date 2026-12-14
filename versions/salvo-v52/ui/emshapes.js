// ---------- emblem shape library: original vector shapes in a 100 x 100 box, grouped like a designer's toolkit ----------
// Many are generated (polygons, stars, rings, gears, segments) so they stay crisp and consistent.
const EMC = ["Tools", "Arcs", "Points", "Texture", "Icons", "Animals", "Nature", "Military", "Badges", "Frames", "Letters"];
const f1 = (v) => +v.toFixed(1);
const P = (pts) => "M" + pts.map((p) => f1(p[0]) + " " + f1(p[1])).join("L") + "z";
const polyPts = (n, r, rot = -90, cx = 50, cy = 50, sy = 1) => Array.from({ length: n }, (_, i) => { const a = ((rot + (360 * i) / n) * Math.PI) / 180; return [cx + Math.cos(a) * r, cy + Math.sin(a) * r * sy]; });
const poly = (n, r, rot, sy) => `<path d="${P(polyPts(n, r, rot, 50, 50, sy))}"/>`;
const starPts = (n, R, r, rot = -90) => Array.from({ length: n * 2 }, (_, i) => { const a = ((rot + (180 * i) / n) * Math.PI) / 180, q = i % 2 ? r : R; return [50 + Math.cos(a) * q, 50 + Math.sin(a) * q]; });
const star = (n, R, r, rot) => `<path d="${P(starPts(n, R, r, rot))}"/>`;
const circ = (r, cx = 50, cy = 50) => `M${f1(cx - r)} ${cy}a${r} ${r} 0 1 0 ${f1(2 * r)} 0a${r} ${r} 0 1 0 ${f1(-2 * r)} 0z`;
const ring = (R, r) => `<path fill-rule="evenodd" d="${circ(R)}${circ(r)}"/>`;
// annular sector from a0 to a1 degrees (0 = right, clockwise)
function sector(R, r, a0, a1) {
  const pt = (rad, a) => { const t = (a * Math.PI) / 180; return f1(50 + Math.cos(t) * rad) + " " + f1(50 + Math.sin(t) * rad); }, big = a1 - a0 > 180 ? 1 : 0;
  return `<path d="M${pt(R, a0)}A${R} ${R} 0 ${big} 1 ${pt(R, a1)}L${pt(r, a1)}A${r} ${r} 0 ${big} 0 ${pt(r, a0)}z"/>`;
}
function gear(teeth, R, r, hole) {
  const pts = []; for (let i = 0; i < teeth * 4; i++) { const a = (i / (teeth * 4)) * Math.PI * 2 - Math.PI / 2, q = i % 4 < 2 ? R : r; pts.push([50 + Math.cos(a) * q, 50 + Math.sin(a) * q]); }
  return `<path fill-rule="evenodd" d="${P(pts)}${hole ? circ(hole) : ""}"/>`;
}
const rep = (n, f) => Array.from({ length: n }, (_, i) => f(i)).join("");
const lcg = (s) => () => ((s = (s * 1103515245 + 12345) >>> 0) / 4294967296);
// seven-segment digits
const SEG = { a: "M30 12h40l-6 6H36z", b: "M72 14v34l-6-4V20z", c: "M72 52v34l-6-6V56z", d: "M30 88h40l-6-6H36z", e: "M28 52v34l6-6V56z", f: "M28 14v34l6-4V20z", g: "M31 50l5-4h28l5 4-5 4H36z" };
const DIG = ["abcdef", "bc", "abged", "abgcd", "fgbc", "afgcd", "afgedc", "abc", "abcdefg", "abcdfg"];
const seven = (d) => `<path d="${[...DIG[d]].map((k) => SEG[k]).join("")}"/>`;
const glyph = (ch, font, w = 900, size = 86) => `<text x="50" y="52" text-anchor="middle" dominant-baseline="central" font-family="${font}" font-weight="${w}" font-size="${size}">${ch}</text>`;
const BLOCK = "'Big Shoulders Display','Arial Black',Impact,sans-serif", STENCIL = "'Stardos Stencil','Black Ops One','Arial Black',Impact,sans-serif";
const NEW_SHAPES = [
  // tools: polygons
  ["Rectangle", '<rect x="6" y="30" width="88" height="40"/>', 0], ["Thin bar", '<rect x="4" y="44" width="92" height="12"/>', 0], ["Oval", '<ellipse cx="50" cy="50" rx="44" ry="28"/>', 0],
  ["Pentagon", poly(5, 44), 0], ["Inverted pentagon", poly(5, 44, 90), 0], ["Octagon", poly(8, 44, 22.5), 0], ["Heptagon", poly(7, 44), 0],
  ["Trapezoid", '<path d="M26 22h48l20 56H6z"/>', 0], ["Parallelogram", '<path d="M28 24h66L72 76H6z"/>', 0], ["Right triangle", '<path d="M8 92V8l84 84z"/>', 0],
  ["Rounded square", '<rect x="10" y="10" width="80" height="80" rx="18"/>', 0], ["Pill", '<rect x="6" y="32" width="88" height="36" rx="18"/>', 0], ["Square frame", '<path fill-rule="evenodd" d="M8 8h84v84H8zM20 20v60h60V20z"/>', 0],
  ["Hexagon frame", `<path fill-rule="evenodd" d="${P(polyPts(6, 46, -90))}${P(polyPts(6, 34, -90))}"/>`, 0], ["Triangle frame", `<path fill-rule="evenodd" d="${P(polyPts(3, 48, -90, 50, 56))}${P(polyPts(3, 30, -90, 50, 56))}"/>`, 0],
  // arcs and rings
  ["Thick ring", ring(46, 26), 1], ["Thin ring", ring(46, 41), 1], ["Half ring", sector(46, 32, 180, 360), 1], ["Quarter ring", sector(46, 30, 270, 360), 1], ["Third ring", sector(46, 34, 210, 330), 1],
  ["Semicircle", '<path d="M4 60a46 46 0 0 1 92 0z"/>', 1], ["Half moon", '<path d="M50 4a46 46 0 0 0 0 92z"/>', 1], ["Thin crescent", '<path d="M60 6A44 44 0 1 0 60 94A38 38 0 0 1 60 6z"/>', 1],
  ["Arch", '<path fill-rule="evenodd" d="M8 92V50a42 42 0 0 1 84 0v42H74V50a24 24 0 0 0-48 0v42z"/>', 1], ["Bracket", '<path d="M70 6H40c-8 0-12 4-12 12v20c0 6-4 10-12 12 8 2 12 6 12 12v20c0 8 4 12 12 12h30v-12H44c-3 0-4-1-4-4V60c0-5-3-9-8-10 5-1 8-5 8-10V22c0-3 1-4 4-4h26z"/>', 1],
  ["Curve", '<path d="M6 80C20 30 80 30 94 80l-10 4C72 46 28 46 16 84z"/>', 1], ["S curve", '<path d="M10 20c40-8 60 8 40 30S50 86 90 80l2 10c-46 8-72-14-46-38S52 22 12 30z"/>', 1], ["Swoosh", '<path d="M4 70C30 74 66 60 96 22 80 64 44 88 4 80z"/>', 1],
  ["Petals 4", rep(4, (i) => `<ellipse cx="50" cy="26" rx="12" ry="22" transform="rotate(${i * 90} 50 50)"/>`), 1], ["Petals 5", rep(5, (i) => `<ellipse cx="50" cy="26" rx="11" ry="22" transform="rotate(${i * 72} 50 50)"/>`), 1], ["Petals 6", rep(6, (i) => `<ellipse cx="50" cy="27" rx="9" ry="21" transform="rotate(${i * 60} 50 50)"/>`), 1],
  ["Twin arcs", sector(46, 38, 200, 340) + sector(46, 38, 20, 160), 1], ["Spiral", '<path d="M50 50m0-4a4 4 0 1 1-4 4h-6a10 10 0 1 0 10-10 16 16 0 1 0 16 16h6a22 22 0 1 1-22-22 28 28 0 1 1-28 28h-6a34 34 0 1 0 34-34z"/>', 1],
  // points and wedges
  ["Wedge", '<path d="M50 4 64 96H36z"/>', 2], ["Fat wedge", '<path d="M50 4 80 96H20z"/>', 2], ["Arrowhead", '<path d="M50 6 90 90 50 70 10 90z"/>', 2], ["Double chevron", '<path d="M8 18 50 44 92 18v18L50 62 8 36zm0 30 42 26 42-26v18L50 92 8 66z"/>', 2],
  ["Teardrop", '<path d="M50 4C66 30 80 46 80 64a30 30 0 0 1-60 0c0-18 14-34 30-60z"/>', 2], ["Spike", '<path d="M50 2 58 98H42z"/>', 2], ["Cone", '<path d="M50 6 84 86a34 10 0 0 1-68 0z"/>', 2], ["Pyramid", '<path d="M50 8 94 84 50 94zM50 8 6 84l44 10z" fill-opacity="1"/><path d="M50 8 50 94 94 84z" opacity=".55"/>', 2],
  ["Crown points", '<path d="M6 84V26l22 26L50 14l22 38 22-26v58z"/>', 2], ["Star 4", star(4, 46, 14), 2], ["Star 6", star(6, 46, 24), 2], ["Star 8", star(8, 46, 22, -90), 2], ["Burst 12", star(12, 47, 34), 2], ["Burst 24", star(24, 48, 38), 2],
  ["Sawtooth", '<path d="M4 70 16 30l12 40 12-40 12 40 12-40 12 40 12-40 8 40v14H4z"/>', 2], ["Claw marks", '<path d="M20 8c8 30 6 60-6 84 18-24 22-54 12-84zm28 0c8 30 6 60-6 84 18-24 22-54 12-84zm28 0c8 30 6 60-6 84 18-24 22-54 12-84z"/>', 2],
  // texture
  ["Scribble", (() => { const r = lcg(7); let d = "M10 50"; for (let i = 0; i < 26; i++) d += `L${f1(10 + i * 3.1 + r() * 6)} ${f1(20 + r() * 60)}`; return `<path d="${d}" fill="none" stroke="currentColor" stroke-width="5" stroke-linejoin="round"/>`; })(), 3],
  ["Splat", (() => { const r = lcg(3), pts = []; for (let i = 0; i < 28; i++) { const a = (i / 28) * Math.PI * 2, q = i % 2 ? 22 + r() * 8 : 32 + r() * 16; pts.push([50 + Math.cos(a) * q, 50 + Math.sin(a) * q]); } return `<path d="${P(pts)}"/>` + rep(6, (i) => { const a = r() * 6.28, q = 40 + r() * 8; return `<circle cx="${f1(50 + Math.cos(a) * q)}" cy="${f1(50 + Math.sin(a) * q)}" r="${f1(2 + r() * 3)}"/>`; }); })(), 3],
  ["Paint drip", '<path d="M4 4h92v22c0 6-4 8-6 8s-6-2-6-8v40c0 6-4 8-6 8s-6-2-6-8V40c0 4-3 6-5 6s-5-2-5-6v50c0 6-4 8-6 8s-6-2-6-8V30c0 6-3 8-5 8s-6-2-6-8v24c0 6-4 8-6 8s-6-2-6-8V22c0 6-4 8-6 8s-6-2-6-8z"/>', 3],
  ["Ink blot", (() => { const r = lcg(11), pts = []; for (let i = 0; i < 40; i++) { const a = (i / 40) * Math.PI * 2, q = 30 + Math.sin(i * 1.7) * 6 + r() * 8; pts.push([50 + Math.cos(a) * q, 50 + Math.sin(a) * q * 0.85]); } return `<path d="${P(pts)}"/>`; })(), 3],
  ["Brush stroke", '<path d="M4 46c10-6 30-8 50-6s32 0 42-6c-2 8-6 12-14 14 6 2 10 4 12 8-14-2-30 2-48 2S14 58 4 54c4-2 6-4 6-6z"/>', 3],
  ["Halftone", rep(8, (y) => rep(8, (x) => `<circle cx="${8 + x * 12}" cy="${8 + y * 12}" r="${f1(1 + ((x + y) / 14) * 4.5)}"/>`)), 3], ["Scanlines", rep(12, (i) => `<rect x="2" y="${4 + i * 8}" width="96" height="3"/>`), 3],
  ["Hex grid", rep(5, (y) => rep(5, (x) => `<path fill="none" stroke="currentColor" stroke-width="2" d="${P(polyPts(6, 10, 0, 10 + x * 18 + (y % 2) * 9, 10 + y * 16))}"/>`)), 3],
  ["Checker", rep(8, (y) => rep(8, (x) => ((x + y) % 2 ? `<rect x="${2 + x * 12}" y="${2 + y * 12}" width="12" height="12"/>` : ""))), 3], ["Chevron stripes", rep(5, (i) => `<path d="M2 ${10 + i * 18} 50 ${24 + i * 18} 98 ${10 + i * 18}v8L50 ${32 + i * 18} 2 ${18 + i * 18}z"/>`), 3],
  ["Diagonal stripes", `<clipPath id="ds"><rect x="2" y="2" width="96" height="96"/></clipPath><g clip-path="url(#ds)">${rep(9, (i) => `<path d="M${-40 + i * 18} 100 ${i * 18 + 20} 0h8L${-32 + i * 18} 100z"/>`)}</g>`, 3],
  ["Linear fade", '<rect x="4" y="4" width="92" height="92" data-grad="lin"/>', 3], ["Radial glow", '<circle cx="50" cy="50" r="46" data-grad="rad"/>', 3], ["Split tone", '<path d="M4 4h92L4 96z"/>', 3],
  ["Carbon weave", rep(10, (y) => rep(10, (x) => `<rect x="${x * 10}" y="${y * 10}" width="10" height="5" transform="rotate(${(x + y) % 2 ? 0 : 90} ${x * 10 + 5} ${y * 10 + 5})" opacity="${(x + y) % 2 ? 1 : 0.6}"/>`)), 3],
  ["Digital camo", (() => { const r = lcg(21); return rep(70, () => `<rect x="${Math.floor(r() * 12) * 8}" y="${Math.floor(r() * 12) * 8}" width="${8 + Math.floor(r() * 3) * 8}" height="8"/>`); })(), 3],
  ["Plate rivets", '<path fill-rule="evenodd" d="M4 4h92v92H4z' + [[12, 12], [88, 12], [12, 88], [88, 88]].map(([x, y]) => circ(4, x, y)).join("") + '"/>', 3],
  ["Grunge", (() => { const r = lcg(5); return rep(90, () => `<circle cx="${f1(r() * 100)}" cy="${f1(r() * 100)}" r="${f1(0.6 + r() * r() * 5)}"/>`); })(), 3],
  // icons
  ["Hazard trefoil", `<path fill-rule="evenodd" d="${circ(7)}"/>` + rep(3, (i) => sector(44, 12, -120 + i * 120 - 30, -120 + i * 120 + 30).replace("<path", `<path`)), 4],
  ["Bio hazard", ring(16, 10) + rep(3, (i) => `<path fill-rule="evenodd" transform="rotate(${i * 120} 50 50)" d="${circ(22, 50, 30)}${circ(15, 50, 24)}"/>`) + `<circle cx="50" cy="50" r="5"/>`, 4],
  ["Atom", rep(3, (i) => `<ellipse cx="50" cy="50" rx="44" ry="15" fill="none" stroke="currentColor" stroke-width="5" transform="rotate(${i * 60} 50 50)"/>`) + '<circle cx="50" cy="50" r="8"/>', 4],
  ["Skull front", '<path fill-rule="evenodd" d="M50 6C26 6 12 22 12 44c0 13 6 22 14 27v13c0 5 4 8 8 8h32c4 0 8-3 8-8V71c8-5 14-14 14-27C88 22 74 6 50 6zM34 36c7 0 11 5 11 11s-5 10-11 10-11-4-11-10 4-11 11-11zm32 0c7 0 11 5 11 11s-4 10-11 10-11-4-11-10 4-11 11-11zM50 58l6 12H44zM38 80h4v8h-4zm10 0h4v8h-4zm10 0h4v8h-4z"/>', 4],
  ["Skull jawless", '<path fill-rule="evenodd" d="M50 10C27 10 14 26 14 46c0 12 6 20 13 24v6h46v-6c7-4 13-12 13-24 0-20-13-36-36-36zM35 40c7 0 10 5 10 10s-4 9-10 9-10-3-10-9 3-10 10-10zm30 0c7 0 10 5 10 10s-4 9-10 9-10-3-10-9 3-10 10-10zM50 60l5 10H45z"/>', 4],
  ["Skull profile", '<path fill-rule="evenodd" d="M58 8C32 8 16 24 16 46c0 10 4 18 10 24l-2 10 10 2 2 8h22v-8l8-2c8-2 12-8 12-14v-6l8-4-6-10c4-28-6-38-22-38zm4 32c6 0 10 4 10 9s-4 9-10 9-10-4-10-9 4-9 10-9z"/>', 4],
  ["Eye", '<path fill-rule="evenodd" d="M4 50C18 26 34 18 50 18s32 8 46 32C82 74 66 82 50 82S18 74 4 50zm46-20a20 20 0 1 0 .01 0zm0 10a10 10 0 1 1-.01 0z"/>', 4],
  ["Watching eye", '<path d="M50 6 94 84H6z" fill-opacity="0"/><path fill-rule="evenodd" d="M50 6 94 84H6zM50 20 18 76h64z"/><path d="M26 56c8-10 16-14 24-14s16 4 24 14c-8 10-16 14-24 14s-16-4-24-14z"/><circle cx="50" cy="56" r="6" fill="#0e1214"/>', 4],
  ["Yin yang", '<path fill-rule="evenodd" d="' + circ(46) + 'M50 8a21 21 0 0 1 0 42 21 21 0 0 0 0 42 42 42 0 0 1 0-84z' + circ(6, 50, 29) + '"/><circle cx="50" cy="71" r="6"/>', 4],
  ["Anarchy", ring(46, 39) + '<path d="M50 10 84 90H74L50 32 26 90H16zM14 58h72v8H14z"/>', 4], ["Maltese cross", '<path d="M50 50 34 8l16 8 16-8zM50 50l42-16-8 16 8 16zM50 50l16 42-16-8-16 8zM50 50 8 66l8-16-8-16z"/>', 4],
  ["Crown", '<path d="M10 76 4 26l24 20 22-34 22 34 24-20-6 50zM10 82h80v10H10z"/>', 4], ["Fleur", '<path d="M50 4c10 12 12 26 6 40h-12c-6-14-4-28 6-40zM44 48c-6-20-30-24-36-6 10-6 20 0 22 10 2 8-2 14-8 16 14 2 24-6 22-20zM56 48c6-20 30-24 36-6-10-6-20 0-22 10-2 8 2 14 8 16-14 2-24-6-22-20zM30 54h40v8H30zM44 62h12l4 30H40z"/>', 4],
  ["Anchor", '<path fill-rule="evenodd" d="M50 4a9 9 0 0 1 4 17v9h14v8H54v44c12-2 22-10 26-22l-8 2 14-16 6 20-6-4c-6 18-22 30-40 30S16 80 10 62l-6 4 6-20 14 16-8-2c4 12 14 20 26 22V38H32v-8h14v-9a9 9 0 0 1 4-17zm0 6a3 3 0 1 0 .01 0z"/>', 4],
  ["Heart", '<path d="M50 90C20 70 6 54 6 34 6 20 16 10 29 10c9 0 16 5 21 12 5-7 12-12 21-12 13 0 23 10 23 24 0 20-14 36-44 56z"/>', 4],
  ["Spade", '<path d="M50 6c20 22 42 34 42 54 0 12-9 20-20 20-8 0-14-4-18-10 2 10 6 18 14 24H32c8-6 12-14 14-24-4 6-10 10-18 10-11 0-20-8-20-20C8 40 30 28 50 6z"/>', 4],
  ["Club", '<circle cx="50" cy="28" r="20"/><circle cx="28" cy="58" r="20"/><circle cx="72" cy="58" r="20"/><path d="M46 50h8l6 44H40z"/>', 4], ["Card diamond", '<path d="M50 4 82 50 50 96 18 50z"/>', 4],
  ["Compass rose", star(4, 48, 9) + star(4, 30, 8, -45) + '<circle cx="50" cy="50" r="5" fill="#0e1214"/>', 4], ["Keyhole", '<path d="M50 10a18 18 0 0 1 9 33.6L66 90H34l7-46.4A18 18 0 0 1 50 10z"/>', 4],
  ["Padlock", '<path fill-rule="evenodd" d="M30 44V32a20 20 0 0 1 40 0v12h8v48H22V44zm10 0h20V32a10 10 0 0 0-20 0zm10 14a7 7 0 0 0-3 13v9h6v-9a7 7 0 0 0-3-13z"/>', 4],
  ["Cassette", '<path fill-rule="evenodd" d="M6 20h88v60H6zM16 30v26h68V30zM30 43a6 6 0 1 0 .01 0zm40 0a6 6 0 1 0 .01 0zM26 80l6-12h36l6 12z"/>', 4], ["Video tape", '<path fill-rule="evenodd" d="M4 26h92v48H4zM14 36v18h72V36zM30 45a7 7 0 1 0 .01 0z"/>', 4],
  ["Joystick", '<circle cx="50" cy="22" r="14"/><path d="M46 34h8v30h-8zM14 64h72l6 24H8z"/>', 4], ["Gamepad", '<path fill-rule="evenodd" d="M28 28h44c14 0 22 10 24 26l2 16c1 10-10 14-16 8l-12-12H30L18 78c-6 6-17 2-16-8l2-16c2-16 10-26 24-26zm-6 14v6h-6v6h6v6h6v-6h6v-6h-6v-6zm46 2a4 4 0 1 0 .01 0zm8 8a4 4 0 1 0 .01 0z"/>', 4],
  ["Television", '<path fill-rule="evenodd" d="M30 6l20 16L70 6l3 3-17 13h36v62H8V22h36L27 9zM18 32v42h52V32zm62 6a4 4 0 1 0 .01 0zm0 14a4 4 0 1 0 .01 0z"/>', 4],
  ["Film reel", `<path fill-rule="evenodd" d="${circ(44)}${circ(6)}${rep(6, (i) => { const a = (i / 6) * Math.PI * 2; return circ(10, 50 + Math.cos(a) * 26, 50 + Math.sin(a) * 26); })}"/>`, 4],
  ["Megaphone", '<path d="M8 40h14l46-24v68L22 60H8zM24 62h12l6 26H30zM76 38c8 2 12 8 12 12s-4 10-12 12z"/>', 4],
  ["Speech bubble", '<path d="M10 12h80c4 0 6 2 6 6v46c0 4-2 6-6 6H40L18 90l4-20H10c-4 0-6-2-6-6V18c0-4 2-6 6-6z"/>', 4], ["Thought bubble", '<path d="M30 18c6-12 26-14 34-2 14-4 28 6 26 20 10 8 6 26-8 26-4 10-22 14-30 4-10 8-28 4-30-8-12-2-16-18-6-26-2-10 6-16 14-14z"/><circle cx="20" cy="80" r="7"/><circle cx="9" cy="93" r="4"/>', 4],
  ["Open hand", '<path d="M30 92c-10-8-16-20-18-34l-6-16c-2-6 6-10 10-4l8 14V16c0-6 8-6 8 0v26h2V8c0-6 8-6 8 0v34h2V12c0-6 8-6 8 0v32h2V22c0-6 8-6 8 0v40c0 14-6 24-14 30z"/>', 4],
  ["Fist", '<path d="M22 40c0-6 8-8 12-4 0-8 10-10 14-4 2-6 12-6 14 0 4-4 14-2 14 6v26c0 14-6 22-14 26v10H32V88c-6-4-10-12-10-22z"/>', 4], ["Pointing hand", '<path d="M4 44h50c6 0 6 8 0 8H44v4h10c6 0 6 8 0 8H44v2c6 0 6 8 0 8H44c6 0 6 8 0 8H26c-12 0-20-8-20-20V60c0-8 6-12 12-12h-2c-6 0-6-4-6-4z"/>', 4],
  ["Alien head", '<path fill-rule="evenodd" d="M50 4C26 4 12 22 12 42c0 26 22 50 38 54 16-4 38-28 38-54C88 22 74 4 50 4zM22 44c10-2 20 4 22 14-10 2-20-4-22-14zm56 0c-2 10-12 16-22 14 2-10 12-16 22-14z"/>', 4],
  ["Venus sign", '<path fill-rule="evenodd" d="M50 6a26 26 0 0 1 5 51.5V70h14v9H55v15h-10V79H31v-9h14V57.5A26 26 0 0 1 50 6zm0 10a16 16 0 1 0 .01 0z"/>', 4], ["Mars sign", '<path fill-rule="evenodd" d="M62 6h32v32h-9V21L66 40a28 28 0 1 1-7-7l19-18H62zM40 40a18 18 0 1 0 .01 0z"/>', 4],
  ["Rifle silhouette", '<path d="M2 44h40l4-6h24l2 4h20v6H72l-2 6H58l-6 14H40l2-10H30l-4 18H14l4-18H2z"/>', 4],
  // animals
  ["Eagle", '<path d="M50 34c4-8 12-10 18-6l-6 4c10 0 18 4 24-6 2 12-6 22-18 24 8 4 16 2 22-2-4 10-14 16-26 14 6 4 10 10 10 18-8-6-14-8-22-8h-4c-8 0-14 2-22 8 0-8 4-14 10-18-12 2-22-4-26-14 6 4 14 6 22 2C18 48 10 38 12 26c6 10 14 6 24 6z"/>', 5],
  ["Wolf head", '<path fill-rule="evenodd" d="M14 6l16 22h40L86 6l4 40-10 14-6 22-24 14-24-14-6-22-10-14zm20 40 10 6-12 2zm32 0-10 6 12 2zM44 74h12l-6 8z"/>', 5],
  ["Bear head", '<path fill-rule="evenodd" d="M22 10a12 12 0 0 1 12 8c10-4 22-4 32 0a12 12 0 1 1 14 16c6 8 8 18 6 28-4 20-20 30-36 30S18 82 14 62c-2-10 0-20 6-28a12 12 0 0 1 2-24zm14 34a5 5 0 1 0 .01 0zm28 0a5 5 0 1 0 .01 0zM42 62c4-4 12-4 16 0l-8 8z"/>', 5],
  ["Cobra", '<path d="M50 8c16 0 26 12 24 28-2 12-10 18-16 22 2 6 10 8 16 12 8 6 8 18-2 22-14 6-38 2-46-6 14 4 32 6 38 0 4-4 0-8-8-12-6-4-12-8-12-16-8-4-16-10-18-22C24 20 34 8 50 8z"/>', 5],
  ["Scorpion", '<path d="M50 34c8 0 12 6 12 14s-4 18-12 22c-8-4-12-14-12-22s4-14 12-14zM50 70c2 8 10 12 18 8 8-4 10-16 4-22l-6 6 6-14-14 4 6 2c4 4 4 10-2 14-4 2-8 0-10-4zM38 40 20 30 10 40l8-2 8 6zM62 40l18-10 10 10-8-2-8 6zM38 50l-24 4M62 50l24 4M38 58l-22 10M62 58l22 10" stroke="currentColor" stroke-width="4"/>', 5],
  ["Shark", '<path d="M2 58c20-10 36-14 52-14l10-26 6 26c10 2 20 6 28 12l-10 2 10 8c-10 6-22 10-36 10l-6 10-6-10C32 74 16 68 2 58z"/>', 5],
  ["Spider", '<ellipse cx="50" cy="56" rx="12" ry="16"/><circle cx="50" cy="34" r="8"/><path d="M40 48 14 26 4 40M40 54 8 52 2 66M40 62 12 74 8 92M60 48 86 26 96 40M60 54 92 52 98 66M60 62 88 74 92 92" fill="none" stroke="currentColor" stroke-width="4"/>', 5],
  ["Spider web", rep(8, (i) => `<path d="M50 50 ${f1(50 + Math.cos((i * Math.PI) / 4) * 48)} ${f1(50 + Math.sin((i * Math.PI) / 4) * 48)}" stroke="currentColor" stroke-width="2.5"/>`) + rep(4, (k) => `<path fill="none" stroke="currentColor" stroke-width="2.5" d="${P(polyPts(8, 12 + k * 11, 0))}"/>`), 5],
  ["Paw print", '<ellipse cx="50" cy="66" rx="20" ry="17"/><ellipse cx="24" cy="42" rx="8" ry="11"/><ellipse cx="40" cy="26" rx="8" ry="11"/><ellipse cx="60" cy="26" rx="8" ry="11"/><ellipse cx="76" cy="42" rx="8" ry="11"/>', 5],
  ["Bat", '<path d="M50 32l4-8 2 10c10-8 26-10 42-4-6 4-8 10-6 16-6-4-12-2-14 4-4-6-10-6-14 0-4 4-8 10-14 16-6-6-10-12-14-16-4-6-10-6-14 0-2-6-8-8-14-4 2-6 0-12-6-16 16-6 32-4 42 4l2-10z"/>', 5],
  ["Rabbit", '<path d="M40 4c6 0 8 12 8 30h4c0-18 2-30 8-30s6 18 2 34c10 6 16 16 16 28 0 18-14 28-28 28S22 84 22 66c0-12 6-22 16-28-4-16-4-34 2-34z"/>', 5],
  ["Antlers", '<path d="M44 92V62c-10-2-18-10-20-22l-8-6 6-2-6-14 8 6 2-14 4 16c2 8 8 14 14 16V50l-8-10 6-4 2 8V20h6v72zm12 0V62c10-2 18-10 20-22l8-6-6-2 6-14-8 6-2-14-4 16c-2 8-8 14-14 16V50l8-10-6-4-2 8V20h-6v72z"/>', 5],
  ["Dragon head", '<path fill-rule="evenodd" d="M8 46 30 30l-6-20 18 14 14-6 6-14 4 16 22 12-8 6 12 12-16 2 4 14-16-6-14 16-2-14-16 4 4-12-16-6zm44-4a5 5 0 1 0 .01 0z"/>', 5],
  ["Phoenix", '<path d="M50 20c6 0 10 6 8 12 12-14 30-18 40-14-12 4-18 12-20 22 8-4 16-4 20 0-10 2-18 8-22 16 4 2 6 8 4 14-6-6-12-8-18-6l-2 26-10-10-10 10-2-26c-6-2-12 0-18 6-2-6 0-12 4-14-4-8-12-14-22-16 4-4 12-4 20 0-2-10-8-18-20-22 10-4 28 0 40 14-2-6 2-12 8-12z"/>', 5],
  ["Winged horse", '<path d="M30 92l4-24c-10-4-16-14-14-26l-14 4 14-14c4-8 12-12 20-12l8-14 6 14c10 2 16 10 16 20l14-30c6 12 6 26-2 38l10-2-8 12 12 2-14 8c-4 12-14 18-26 18l-4 20h-8l2-20h-8l-4 20z"/>', 5],
  // nature
  ["Flame row", rep(4, (i) => `<path transform="translate(${-36 + i * 24} 0) scale(1)" d="M50 30c4 12 18 18 18 34a18 18 0 0 1-36 0c0-8 4-12 8-18 2 6 4 8 8 8-4-8 0-16 2-24z"/>`), 6],
  ["Cloud", '<path d="M26 76C12 76 4 68 4 56c0-10 8-18 18-18 2-14 14-24 28-24 12 0 22 8 26 20 12 0 20 10 20 22s-10 20-22 20z"/>', 6], ["Rain cloud", '<path d="M26 56C14 56 6 50 6 40c0-8 6-14 14-14 2-12 12-20 24-20 10 0 18 6 22 16 10 0 18 8 18 18s-8 16-18 16z"/><path d="M28 64l-6 14M48 64l-6 14M68 64l-6 14M38 80l-6 14M58 80l-6 14" stroke="currentColor" stroke-width="5"/>', 6],
  ["Snowflake", rep(6, (i) => `<g transform="rotate(${i * 60} 50 50)"><rect x="47" y="4" width="6" height="46"/><path d="M50 18 38 8l4-4 8 8 8-8 4 4zM50 32 40 24l4-4 6 6 6-6 4 4z"/></g>`), 6],
  ["Leaf", '<path d="M88 8C46 8 14 30 14 64c0 8 2 16 6 22L10 96l4 2 10-10c6 4 14 6 22 6 34 0 46-34 42-86zM24 84 70 30l2 2-46 54z"/>', 6],
  ["Maple leaf", '<path d="M50 4l8 16 10-4-2 18 14-10 4 10 12-2-6 18 6 6-24 12 4 10-22-4v24h-8V74l-22 4 4-10L4 56l6-6-6-18 12 2 4-10 14 10-2-18 10 4z"/>', 6],
  ["Rose", '<path d="M50 10c14 0 26 8 26 22 0 16-12 28-26 28S24 48 24 32c0-14 12-22 26-22z"/><path d="M48 60h4v34h-4zM50 74c10-10 22-10 30-4-10 8-20 8-30 4zM50 80c-10-10-22-10-30-4 10 8 20 8 30 4z"/><path d="M50 22c6 0 10 4 10 10s-6 10-10 6c4-2 4-8 0-8s-8 6-4 10" fill="none" stroke="#0e1214" stroke-width="2.5" opacity=".6"/>', 6],
  ["Globe", ring(46, 41) + '<ellipse cx="50" cy="50" rx="18" ry="44" fill="none" stroke="currentColor" stroke-width="4"/><path d="M6 50h88M14 28h72M14 72h72" stroke="currentColor" stroke-width="4"/>', 6],
  ["Moon and star", '<path d="M56 8A42 42 0 1 0 92 66 34 34 0 0 1 56 8z"/>' + `<g transform="translate(16 -20) scale(.6)">${star(5, 30, 12)}</g>`, 6], ["Sun", '<circle cx="50" cy="50" r="22"/>' + rep(12, (i) => `<path transform="rotate(${i * 30} 50 50)" d="M50 2 55 22H45z"/>`), 6],
  ["Mountain", '<path d="M2 90 36 30l12 18 14-26 36 68z"/><path d="M36 30 44 44 40 46 36 40 32 46 28 44zM62 22 70 36 66 38 62 32 58 38 54 36z" fill="#e8e4da"/>', 6], ["Wave", '<path d="M2 60c14-12 28-12 42 0s28 12 42 0c4-4 8-6 12-6v42H2zM2 40c14-12 28-12 42 0s28 12 42 0c4-4 8-6 12-6v10c-4 0-8 2-12 6-14 12-28 12-42 0S16 38 2 50z"/>', 6],
  ["Tree", '<path d="M50 4 80 46H64l22 30H56v18H44V76H14l22-30H20z"/>', 6], ["Lightning fork", '<path d="M52 2 30 46h14L28 98 76 38H58L76 2z"/>', 6],
  // military gear and weapons (generic)
  ["Combat knife", '<path d="M14 86 60 40l4 4-46 46zM60 40l8-8c10-10 22-14 30-14-2 10-6 20-14 28l-10 10zM12 88l-6 6 4 4 6-6z"/><path d="M56 36l8 8-6 6-8-8z"/>', 7],
  ["Crossed knives", '<g transform="rotate(0)"><path d="M14 86 60 40l4 4-46 46zM60 40l8-8c10-10 22-14 30-14-2 10-6 20-14 28l-10 10z"/></g><g transform="translate(100 0) scale(-1 1)"><path d="M14 86 60 40l4 4-46 46zM60 40l8-8c10-10 22-14 30-14-2 10-6 20-14 28l-10 10z"/></g>', 7],
  ["Crossed swords", '<path d="M12 6l60 60-6 6L6 12zM28 82l-8 8-6-6 8-8zM20 68l12 12M88 6 28 66l6 6 60-60zM72 82l8 8 6-6-8-8z"/><path d="M18 70l12 12-4 4-12-12zM82 70 70 82l4 4 12-12z"/>', 7],
  ["Crossed axes", '<path d="M18 92 62 24l6 4-44 68z"/><path d="M58 8c14 0 24 10 24 24-8-6-18-6-26 0-4-8-2-18 2-24z"/><path d="M82 92 38 24l-6 4 44 68z"/><path d="M42 8C28 8 18 18 18 32c8-6 18-6 26 0 4-8 2-18-2-24z"/>', 7],
  ["Frag grenade", '<path fill-rule="evenodd" d="M50 30c18 0 30 14 30 32S68 94 50 94 20 80 20 62s12-32 30-32zM28 52h44v4H28zm0 14h44v4H28zM48 34h4v56h-4z"/><path d="M40 16h20v14H40zM60 18l14-8 4 6-14 8z"/>', 7],
  ["Stun grenade", '<path d="M34 24h32v66H34z"/><path d="M38 12h24v12H38zM62 14l12-6 2 6-12 6z"/><path d="M34 40h32v4H34zm0 30h32v4H34z" fill="#0e1214"/>', 7],
  ["Bullet", '<path d="M38 94V44c0-20 6-34 12-40 6 6 12 20 12 40v50z"/><path d="M36 74h28v6H36z" fill="#0e1214" opacity=".5"/>', 7], ["Bullet row", rep(5, (i) => `<path transform="translate(${-40 + i * 20} 0)" d="M44 94V48c0-16 3-26 6-32 3 6 6 16 6 32v46z"/>`), 7],
  ["Rocket", '<path d="M50 2c10 10 14 24 14 40v34l12 10v8l-14-6H38l-14 6v-8l12-10V42c0-16 4-30 14-40zm0 30a6 6 0 1 0 .01 0z"/>', 7], ["Sentry", '<path d="M30 30h40v20H30zM70 36h26v8H70zM46 50h8v14h-8zM20 92l26-28h8l26 28h-10L50 72 30 92z"/>', 7],
  ["Fighter jet", '<path d="M50 2c4 6 6 14 6 24v12l36 22v8l-36-10v18l12 10v6l-18-6-18 6v-6l12-10V58L8 68v-8l36-22V26c0-10 2-18 6-24z"/>', 7], ["Helicopter", '<path d="M4 18h92v4H4zM48 22h4v10h-4z"/><path d="M22 32h40c14 0 24 10 24 24v6H40c-10 0-18-8-18-18zM40 62h46v6H40zM6 46h20v6H6zM4 36h6v24H4zM44 68h4v12h-4zm28 0h4v12h-4zM34 80h52v4H34z"/>', 7],
  ["Parachute", '<path d="M6 46C6 22 26 6 50 6s44 16 44 40c-6-6-12-6-18 0-6-6-14-6-20 0-4-4-8-4-12 0-6-6-14-6-20 0-6-6-12-6-18 0z"/><path d="M8 46 46 82M30 46l18 36M70 46 52 82M92 46 54 82" stroke="currentColor" stroke-width="2.5" fill="none"/><rect x="42" y="80" width="16" height="16" rx="4"/>', 7],
  ["Gas mask", '<path fill-rule="evenodd" d="M50 8c22 0 36 16 36 36 0 12-6 22-14 28l-6 16H34l-6-16c-8-6-14-16-14-28C14 24 28 8 50 8zM34 34a10 10 0 1 0 .01 0zm32 0a10 10 0 1 0 .01 0z"/><circle cx="50" cy="74" r="10" fill="#0e1214" opacity=".5"/><path d="M42 70h16v4H42zm0 6h16v4H42z"/>', 7],
  ["Night vision", '<path d="M14 40h72v24H14z"/><path d="M18 64h18v24H18zm46 0h18v24H64zM30 26h40v14H30z"/><circle cx="27" cy="88" r="9"/><circle cx="73" cy="88" r="9"/>', 7],
  ["Target", ring(46, 38) + ring(30, 22) + '<circle cx="50" cy="50" r="12"/>', 7], ["Scope reticle", ring(46, 42) + '<path d="M48 4h4v36h-4zm0 56h4v36h-4zM4 48h36v4H4zm56 0h36v4H60z"/><circle cx="50" cy="50" r="3"/>', 7],
  ["Dog tags", '<path fill-rule="evenodd" d="M20 30c0-6 4-10 10-10h20c6 0 10 4 10 10v40c0 6-4 10-10 10H30c-6 0-10-4-10-10zm20-4a3 3 0 1 0 .01 0z"/><path fill-rule="evenodd" d="M44 38c0-6 4-10 10-10h20c6 0 10 4 10 10v40c0 6-4 10-10 10H54c-6 0-10-4-10-10zm20-4a3 3 0 1 0 .01 0z" opacity=".75"/>', 7],
  // badges and shields
  ["Sergeant chevrons", rep(3, (i) => `<path d="M8 ${20 + i * 22} 50 ${44 + i * 22} 92 ${20 + i * 22}v12L50 ${56 + i * 22} 8 ${32 + i * 22}z"/>`), 8], ["Officer bars", '<rect x="14" y="20" width="72" height="22" rx="3"/><rect x="14" y="58" width="72" height="22" rx="3"/>', 8],
  ["Star badge", ring(46, 40) + star(5, 34, 14), 8], ["Sheriff star", star(6, 46, 24) + rep(6, (i) => { const a = ((-90 + i * 60) * Math.PI) / 180; return `<circle cx="${f1(50 + Math.cos(a) * 46)}" cy="${f1(50 + Math.sin(a) * 46)}" r="5"/>`; }), 8],
  ["Ribbon", '<rect x="6" y="30" width="88" height="40"/><path d="M6 30h20v40H6zM74 30h20v40H74z" opacity=".55"/><path d="M42 30h16v40H42z" opacity=".75"/>', 8], ["Medal", '<path d="M30 4h16l10 34H40zM70 4H54L44 38h16z"/>' + `<g transform="translate(0 16)">${ring(30, 0.01)}${star(5, 22, 9).replace("<path", '<path fill="#0e1214" opacity=".35"')}</g>`, 8],
  ["Winged crest", '<path d="M50 30 40 40v24l10 10 10-10V40zM38 42C26 30 12 30 2 34c10 2 14 6 18 10-8 0-14 2-18 6 10 0 18 2 24 6-6 2-10 6-12 10 10-2 18-4 24-8zM62 42c12-12 26-12 36-8-10 2-14 6-18 10 8 0 14 2 18 6-10 0-18 2-24 6 6 2 10 6 12 10-10-2-18-4-24-8z"/>', 8],
  ["Heater shield", '<path d="M10 8h80v34c0 28-18 44-40 52C28 86 10 70 10 42z"/>', 8], ["Kite shield", '<path d="M50 4c22 4 36 14 36 30 0 26-16 48-36 62C30 82 14 60 14 34 14 18 28 8 50 4z"/>', 8],
  ["Riot shield", '<path fill-rule="evenodd" d="M18 4h64c4 0 6 2 6 6v80c0 4-2 6-6 6H18c-4 0-6-2-6-6V10c0-4 2-6 6-6zm6 10v12h52V14z"/>', 8], ["Winged shield", '<path d="M50 20 70 28v20c0 16-10 26-20 32-10-6-20-16-20-32V28zM30 30C20 22 8 22 2 26c8 2 12 6 14 10-6 0-10 2-14 6 8 0 14 2 18 6l10 2zM70 30c10-8 22-8 28-4-8 2-12 6-14 10 6 0 10 2 14 6-8 0-14 2-18 6l-10 2z"/>', 8],
  ["Shield burst", star(16, 48, 36) + '<path d="M50 22 70 30v18c0 14-8 22-20 28-12-6-20-14-20-28V30z" fill="#0e1214" opacity=".45"/>', 8],
  // frames and banners
  ["Concentric rings", ring(47, 43) + ring(37, 33) + ring(27, 23), 9], ["Gear frame", gear(16, 48, 41, 32), 9], ["Gear", gear(10, 46, 36, 14), 9],
  ["Chain ring", rep(14, (i) => { const a = (i / 14) * 360; return `<ellipse cx="50" cy="8" rx="${i % 2 ? 3 : 7}" ry="${i % 2 ? 7 : 4}" fill="none" stroke="currentColor" stroke-width="3.5" transform="rotate(${a} 50 50)"/>`; }), 9],
  ["Barbed ring", ring(42, 38) + rep(16, (i) => `<path transform="rotate(${i * 22.5} 50 50)" d="M50 2l3 8h-6zM46 12h8" stroke="currentColor" stroke-width="2"/>`), 9],
  ["Flowing banner", '<path d="M2 40c16-6 32-6 48 0s32 6 48 0v26c-16 6-32 6-48 0s-32-6-48 0zM2 66l10 10H2zM98 66 88 76h10z"/>', 9], ["Scroll", '<path d="M14 30h72v40H14z"/><path d="M14 30c-6 0-10 4-10 10s4 10 10 10V30zm72 0c6 0 10 4 10 10s-4 10-10 10V30zM14 70c-6 0-10-4-10-10l10 0zm72 0c6 0 10-4 10-10H86z" opacity=".7"/>', 9],
  ["Ribbon banner", '<path d="M18 34h64v30H18z"/><path d="M4 42h18v30H4l8-15zM96 42H78v30h18l-8-15z" opacity=".7"/>', 9], ["Text plate", '<path d="M14 32h72l10 18-10 18H14L4 50z"/>', 9], ["Corner frame", '<path d="M4 4h30v8H12v22H4zm92 0v30h-8V12H66V4zM4 96V66h8v22h22v8zm92 0H66v-8h22V66h8z"/>', 9],
  ["Vignette", '<rect x="0" y="0" width="100" height="100" data-grad="vig"/>', 9], ["Wreath", '<path d="M50 94C22 86 6 62 8 30l6 4c0 24 12 42 30 52zM50 94c28-8 44-32 42-64l-6 4c0 24-12 42-30 52z"/>' + rep(7, (i) => `<ellipse cx="${f1(14 + i * 3.8)}" cy="${f1(36 + i * 8)}" rx="4" ry="8" transform="rotate(${-30 + i * 10} ${f1(14 + i * 3.8)} ${f1(36 + i * 8)})"/><ellipse cx="${f1(86 - i * 3.8)}" cy="${f1(36 + i * 8)}" rx="4" ry="8" transform="rotate(${30 - i * 10} ${f1(86 - i * 3.8)} ${f1(36 + i * 8)})"/>`), 9],
  // letters and numbers
  ...[..."ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789"].map((ch) => [`Block ${ch}`, glyph(ch, BLOCK), 10]),
  ...[..."ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789"].map((ch) => [`Stencil ${ch}`, glyph(ch, STENCIL, 700), 10]),
  ...Array.from({ length: 10 }, (_, d) => [`Digital ${d}`, seven(d), 10]),
  ...[1, 2, 3, 4, 5].map((n) => [`Tally ${n}`, rep(Math.min(n, 4), (i) => `<rect x="${22 + i * 16}" y="14" width="7" height="72" rx="2"/>`) + (n === 5 ? '<path d="M10 76 90 22l4 6-80 54z"/>' : ""), 10]),
  ...["I", "V", "X", "L", "C", "D", "M"].map((ch) => [`Roman ${ch}`, glyph(ch, "Georgia,'Times New Roman',serif", 700, 90), 10]),
];
