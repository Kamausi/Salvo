// Offline scene and traversal checks. Run with node tests/world.mjs.
import assert from 'node:assert/strict';
import {walkPlan} from '../tools/walk.mjs';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {mkdtempSync, readFileSync, rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {atlasSize, diffuse, materials, world} from '../src/world.mjs';
import * as core from '../vendor/three.core.min.js';
import * as three from '../vendor/three.module.min.js';

assert.equal(three.REVISION, '187', 'Pier 07 renderer revision');
assert.equal(three.Vector3, core.Vector3, 'Scene and renderer must share one Three.js core');

const vector = (p, n = 3) => Array.isArray(p) && p.length === n && p.every(Number.isFinite);
const rgb = p => vector(p) && p.every(x => x >= 0);
const delta = (a, b) => a.map((x, i) => x - b[i]);
const json = path => JSON.parse(readFileSync(path, 'utf8'));
const asset = name => json(new URL('../assets/' + name + '.json', import.meta.url));

function digest({tris, ...metadata}) {
  const hash = createHash('sha256').update(JSON.stringify(metadata));
  for (const face of tris) hash.update(JSON.stringify(face));
  return hash.digest('hex');
}

function validateScene({tris, signs, colliders, density, chartCount}) {
  assert.ok(tris.length && colliders.length && chartCount && density > 0);
  assert.equal(new Set(materials).size, materials.length);
  for (const [i, face] of tris.entries()) {
    const {pos, uv, n, color, emit, lm} = face;
    const id = 'Triangle ' + i;
    assert.ok(pos.length === 3 && pos.every(p => vector(p)), id + ' positions');
    assert.ok(Number.isInteger(face.i) && materials[face.i], id + ' material');
    assert.ok(rgb(color) && rgb(emit) && rgb(diffuse(face)), id + ' radiance');
    assert.ok(vector(n) && Math.abs(Math.hypot(...n) - 1) < 1e-6, id + ' normal');
    const [a,b,c] = delta(pos[1], pos[0]), [d,e,f] = delta(pos[2], pos[0]);
    const cross = [b*f-c*e, c*d-a*f, a*e-b*d];
    const area2 = Math.hypot(...cross);
    const alignment = cross.reduce((sum, v, j) => sum + v*n[j], 0);
    assert.ok(area2 > 0 && alignment / area2 > .999999, id + ' winding');
    // Surface UVs tile freely. Only the bake UVs have to stay inside the atlas.
    for (const coords of [uv, lm]) {
      assert.ok(coords.length === 3 && coords.every(p => vector(p, 2)), id + ' UV');
    }
  }
  assert.ok(signs.some(s => s.text === '07'), 'Missing pier identifier');
  for (const {text, center, size, yaw} of signs) {
    assert.ok(text.trim() && vector(center) && vector(size, 2) && size.every(x => x > 0));
    assert.ok(Number.isFinite(yaw));
  }
  for (const {min, max} of colliders) {
    assert.ok(vector(min) && vector(max) && min.every((x, i) => x < max[i]), 'Invalid collider');
  }
}

// Infer rectangular charts from the UVs actually passed to the GPU and baker.
// Verify both triangles cover distinct halves and share the same world edge.
function validateAtlas({tris, chartCount}) {
  const charts = new Map();
  const occupied = new Uint8Array(atlasSize ** 2);
  let texels = 0;
  function pixel(u) {
    const p = u * atlasSize;
    assert.ok(p >= 2 && p <= atlasSize - 2 && Math.abs(p - Math.round(p)) < 1e-6,
      'Lightmap corner outside padded atlas or between texels');
    return Math.round(p);
  }
  for (const {lm, pos} of tris) {
    if (lm.every(([u, v]) => u === -1 && v === -1)) continue;
    const xy = lm.map(p => p.map(pixel));
    const x = xy.map(p => p[0]), y = xy.map(p => p[1]);
    const l = Math.min(...x), r = Math.max(...x), t = Math.min(...y), b = Math.max(...y);
    const key = [l,t,r,b].join(',');
    const area = (r-l)*(b-t);
    const [ax,ay] = delta(xy[1], xy[0]), [bx,by] = delta(xy[2], xy[0]);
    assert.ok(r-l >= 3 && b-t >= 3 && ax*by-ay*bx === area, 'Invalid chart half ' + key);
    if (!charts.has(key)) {
      charts.set(key, {faces: 0, corners: new Map()});
      texels += area;
      for (let v = t-2; v < b+2; ++v) for (let u = l-2; u < r+2; ++u) {
        const k = v * atlasSize + u;
        assert.equal(occupied[k], 0, 'Overlapping chart or gutter at ' + [u,v]);
        occupied[k] = 1;
      }
    }
    const chart = charts.get(key);
    ++chart.faces;
    const shared = [];
    for (const [i, p] of xy.entries()) {
      const [u,v] = p;
      assert.ok((u === l || u === r) && (v === t || v === b), 'Invalid corner ' + key);
      const id = p.join(',');
      if (chart.corners.has(id)) {
        assert.deepEqual(pos[i], chart.corners.get(id), 'Split lightmap seam ' + key);
        shared.push(p);
      }
      chart.corners.set(id, pos[i]);
    }
    if (chart.faces === 2) {
      assert.equal(shared.length, 2);
      assert.ok(delta(...shared).every(x => x !== 0), 'Shared edge must be diagonal ' + key);
    }
  }
  assert.equal(charts.size, chartCount);
  for (const [key, c] of charts) {
    assert.equal(c.faces, 2, 'Chart triangle count ' + key);
    assert.equal(c.corners.size, 4, 'Incomplete chart ' + key);
  }
  return texels;
}

function validateNavigation({colliders}) {
  // Conservative sweep of a 0.80 m square, 1.86 m tall. The runtime capsule
  // has a 0.29 m radius and 1.78 m height. Test continuous intervals, no skips.
  const obstacles = colliders.filter(({min, max}) => min[1] < 1.86 && max[1] > .001);
  const routes = {
    lane: [[0,9],[0,-17]],
    workshop: [[0,3.7],[-7.25,3.7],[-7.25,-6],[0,-6]],
    warehouse: [[0,-.4],[7.75,-.4],[7.75,-11],[0,-11]],
    arcade: [[0,-6.65],[7.75,-6.65]]
  };
  for (const [name, line] of Object.entries(routes)) {
    for (let j = 1; j < line.length; ++j) {
      const [x,z] = line[j-1], [u,v] = line[j];
      assert.ok(x === u || z === v);
      const obstruction = obstacles.find(({min, max}) =>
        min[0] < Math.max(x,u)+.4 && max[0] > Math.min(x,u)-.4 &&
        min[2] < Math.max(z,v)+.4 && max[2] > Math.min(z,v)-.4);
      assert.equal(obstruction, undefined, name + ' blocked at segment ' + j);
    }
  }
  // Removing the walls entirely must not pass the doorway checks.
  for (const [x,z] of [[-3.75,-1],[4.66,4],[-5,-3.82],[5.5,-8.82]]) {
    assert.ok(obstacles.some(({min,max}) => min[0] < x && max[0] > x &&
      min[2] < z && max[2] > z && min[1] <= 0 && max[1] >= 1.78), 'Missing wall at ' + [x,z]);
  }
}

function validateBake(texels) {
  const folder = mkdtempSync(join(tmpdir(), 'pier07-scene-'));
  try {
    const scene = join(folder, 'scene.txt'), report = join(folder, 'report.json');
    const exporter = fileURLToPath(new URL('../tools/scene.mjs', import.meta.url));
    execFileSync(process.execPath, [exporter, scene, report]);
    const manifest = json(report);
    assert.deepEqual(manifest, asset('scene'), 'Stale bake. Run bash tools/lighting.sh');
    assert.equal(createHash('sha256').update(readFileSync(scene)).digest('hex'), manifest.sha256);
    const bake = asset('bake');
    assert.equal(bake.triangles, manifest.bakeTriangles);
    assert.equal(bake.atlas, atlasSize);
    assert.equal(bake.texels, texels);
    assert.equal(bake.paths, (texels + bake.probes) * bake.samples);
  } finally {
    rmSync(folder, {recursive:true, force:true});
  }
}

const scene = world();
validateScene(scene);
validateNavigation(scene);
assert.equal(walkPlan(scene), readFileSync(new URL('../docs/walk.js',import.meta.url),'utf8'),
  'The walking tour is stale. Run node tools/walk.mjs');
// Clutter in front of the lofting plans can spoil a view even if the
// workshop's main route remains fully open.
const crate={min:[-8,0,7.9], max:[-7,1,8.9]};
assert.throws(()=>walkPlan({colliders:[...scene.colliders,crate]}), /Blocked walk/);
const texels = validateAtlas(scene);
assert.equal(digest(scene), digest(world()), 'World construction is not repeatable');
validateBake(texels);
console.log('World OK', {triangles: scene.tris.length, charts: scene.chartCount, texels,
  colliders: scene.colliders.length, routes: 4, deterministic: true, bakeMatches: true});
