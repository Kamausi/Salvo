// No browser, Rust or downloaded dependencies needed. Test the shipped
// WASM against intersections computed in centimetres using JS doubles.
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const read = name => fs.readFileSync(path.join(__dirname, '../src/environment/daylight', name));
const mod = new WebAssembly.Module(read('reach.wasm'));
assert.deepEqual(WebAssembly.Module.imports(mod), []);
const {memory, points, rects, output, run} = new WebAssembly.Instance(mod).exports;
const P = new Uint32Array(memory.buffer, points(), 22000 * 8);
const R = new Uint32Array(memory.buffer, rects(), 1024 * 8);
const O = new Uint32Array(memory.buffer, output(), 22000);
for (const [a,b] of [[P,R], [P,O], [O,R]]) {
  assert(a.byteOffset + a.byteLength <= b.byteOffset || b.byteOffset + b.byteLength <= a.byteOffset);
}

const rays = Array.from({length:32}, (_, i) => {
  const angle = i * Math.PI * (3 - Math.sqrt(5));
  const theta = Math.asin(Math.sqrt((i + .5) / 32));
  return [Math.cos(angle), Math.sin(angle)].map(v => Math.round(v * Math.tan(theta) * 256));
});
for (const file of ['reach.rs', 'reach.wgsl']) {
  const table = read(file).toString().split('// BEGIN SLOPES')[1].split('// END SLOPES')[0];
  const slopes = [...table.matchAll(/\((-?\d+), (-?\d+)\)/g)].map(m => [+m[1], +m[2]]);
  assert.deepEqual(slopes, rays, file + ' directions');
}

function reference([x,y,z,first,count], plates) {
  const cluster = plates.slice(first, first + count);
  return rays.filter(([dx,dz]) => {
    const hits = cluster.filter(([x0,z0,x1,z1,h]) => {
      const px = x + dx * (h - y) / 256, pz = z + dz * (h - y) / 256;
      return h > y && x0 <= px && px <= x1 && z0 <= pz && pz <= z1;
    });
    return hits.some(plate => !plate[6]) && hits.every(plate => plate[5] === 1);
  }).length;
}

const origin = [0,0,0];
function score(plates, point = origin) {
  // Dirty padding and output make missing writes and stride errors visible.
  P.fill(0xfeedc0de, 0, 8);
  R.fill(0xfeedc0de, 0, 8 * plates.length);
  P.set([...point, 0, plates.length]);
  plates.forEach((b,i) => {
    R[i*8+6] = 0;
    R.set(b, i*8);
  });
  O[0] = O[1] = 123;
  assert.equal(run(1, plates.length), 1);
  assert.equal(O[1], 123);
  return O[0];
}

const open = [-2500,-2500,2500,2500,256,1];
const intact = [-2500,-2500,2500,2500,256,0];
const small = [-60,-40,60,40,256,1];
assert.equal(score([]), 0);
assert.equal(score([intact]), 0);
assert.equal(score([open]), 32);
assert.equal(score([open, open]), 32);
assert.equal(score([small]), 2);
const landing = [-2400,-2400,2400,2400,120,1,1];
const floor = [-2400,-2400,2400,2400,120,0,1];
assert.equal(score([landing]), 0);
assert.equal(score([open, floor]), 0);
assert.equal(score([open, floor], [0,120,0]), 32);
assert.equal(score([landing, open]), 32);
assert.equal(score([landing, small]), 2); // 30 rays leave the building before roof level
assert.equal(score([small, landing]), 2);
assert.equal(score([landing, intact]), 0);
assert.equal(score([landing, [-60,-40,60,40,256,0,0]]), 0);
assert.equal(score([small], [0,256,0]), 0);
assert.equal(score([open], [0,257,0]), 0);
for (const height of [113, 256, 300]) {
  const blocker = [...intact.slice(0,4), height, 0];
  assert.equal(score([open, blocker]), 0);
  assert.equal(score([blocker, open]), 0);
}

// Pick off each individual ray, including touches on the combined floor
// boundary. The intact neighbour must close a seam even at an exact corner.
for (const [x,z] of rays) {
  const corner = [x,z,x+1,z+1,256,1];
  const next = [x-1,z-1,x,z,256,0];
  assert.equal(score([corner]), 1);
  assert.equal(score([next, corner]), 0);
  assert.equal(score([open, next]), 31);
}
// At 255 cm the first ray is at x=31.875. Integer division, truncation
// or rounding before the edge test would change one of these results.
assert.equal(score([[31,-1,32,1,255,1]]), 1);
assert.equal(score([[30,-1,31,1,255,1]]), 0);
assert.equal(score([[32,-1,33,1,255,1]]), 0);
assert.equal(score([[-32,-1,-31,1,255,1]], [-63,0,0]), 1);

// Malformed totals must leave the buffers alone. A bad record can only
// suppress that receiver's light, including a potential u32 index wrap.
O.fill(99);
assert.equal(run(0,0), 1);
for (const [n,m] of [[22001,0], [1,1025], [-1,1], [1,-1]]) assert.equal(run(n,m), 0);
assert(O.every(v => v === 99));
R.set([...open,0]);
const invalid = [[0,0,0,-1,2], [0,0,0,0,-1], [0,0,0,1,1], [0,-2147483648,0,0,1],
                 [0,0,500001,0,1], [0,0,0,1,0], [0,0,0,0,1]];
invalid.forEach((p,i) => P.set(p,i*8));
assert.equal(run(invalid.length,1), 1);
assert.deepEqual([...O.slice(0,invalid.length)], [0,0,0,0,0,0,32]);
for (const bad of [[0,0,0,2,128,0], [0,3,2,1,128,0], [0,0,2,3,2147483647,1],
                   [0,0,2,3,128,2], [0,0,2,3,128,1,2], [-500001,0,2,3,128,0]]) {
  assert.equal(score([open, bad]), 0);
}

// Fill every slot. Exercise both coordinate extremes, mixed-height floors,
// isolated buildings sharing a buffer, and repeated changes without reset.
let seed = 783217;
const random = limit => (seed = (Math.imul(1664525,seed) + 1013904223) >>> 0) % limit;
const plates = Array.from({length:1024}, (_,i) => {
  const x = random(600)-400, z = random(600)-400;
  return [x,z,x+20+random(480),z+20+random(480),-90+random(620),random(7)<4?1:0,random(3)===0?1:0];
});
plates[0] = [-500000,-500000,500000,500000,500000,1,0];
plates[1023] = [...open,0];
plates.forEach((b,i) => R.set(b,i*8));
const probes = Array.from({length:22000}, () =>
  [random(500)-250, random(410)-200, random(500)-250, random(127)*8+1, random(9)]);
probes[0] = [500000,-500000,-500000,0,1];
probes[1] = [-500000,-500000,500000,0,1];
probes[21999] = [0,0,0,1023,1];
probes.forEach((p,i) => P.set(p,i*8));
O.fill(99);
assert.equal(run(probes.length, plates.length), 1);
probes.forEach((p,i) => assert.equal(O[i], reference(p,plates), 'receiver ' + i));
for (let i=0; i<plates.length; i++) R[i*8+5] = 0;
assert.equal(run(probes.length, plates.length), 1);
assert(O.every(n => n === 0));
assert.equal(memory.buffer, P.buffer);
console.log('Old Town sky reach: 32 directions, closed edges, stacked plates, 22000 receivers, 1024 plates, reset OK');
