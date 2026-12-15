// node --experimental-wasm-type-reflection tools/review_v52.mjs
// Compare the preserved baseline and the active game, without profiles or networking.
// make check-source passes the compiled source reader as an additional input.
import { execFileSync } from 'node:child_process';
const sourceReader = process.argv[2];
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

const read = name => readFileSync(new URL('../' + name, import.meta.url));
const legacy = name => read('versions/salvo-v52/' + name);
const page = read('index.html').toString();
const rooms = runInNewContext(read('src/environment/floorplan.js') + '\nSalvoRooms');

function release(bytes) {
  const code = new WebAssembly.Module(bytes);
  const fields = WebAssembly.Module.exports(code);
  assert(fields.every(e => e.type), 'Pass --experimental-wasm-type-reflection to Node');
  const functions = new Map(fields.filter(e => e.kind === 'function').map(e => [e.name, e.type]));
  const base64 = bytes.toString('base64');
  let hash = 2166136261;
  for (let i = 0; i < base64.length; i += 7) hash = Math.imul(hash ^ base64.charCodeAt(i), 16777619);
  const info = {
    build: (hash >>> 0).toString(36),
    sha256: createHash('sha256').update(bytes).digest('hex'),
    functions: functions.size,
    pages: fields.find(e => e.name === 'memory').type.minimum
  };
  return { info, functions, start: () => new WebAssembly.Instance(code).exports };
}

const old = release(legacy('sim.wasm'));
const classic = release(read('src/assets/sim.wasm'));
for (const [key, type] of old.functions) assert.deepEqual(classic.functions.get(key), type, key);
const newExports = [...classic.functions.keys()].filter(key => !old.functions.has(key));
const calls = new Set([...page.matchAll(/\bX\.(sim_\w+)\s*\(/g)].map(m => m[1]));
assert(page.includes(read('src/assets/sim.wasm').toString('base64')), 'Stale Classic binary');

// Check the complete records, including small buffers left inline by unbundle.py.
function record(prefix) {
  const start = page.indexOf(prefix);
  assert(start >= 0, prefix);
  const line = page.slice(start, page.indexOf('\n', start));
  return JSON.parse(line.slice(line.indexOf('=') + 1, line.lastIndexOf(';')));
}
function countStrings(obj) {
  if (obj && typeof obj === 'object') return Object.values(obj).reduce((n, v) => n + countStrings(v), 0);
  return Number(typeof obj === 'string');
}
const assets = {};
for (const [name, prefix] of Object.entries({
  char: 'const CHAR = {', sky: 'const SKY = {', guns: 'const GUNS = [', vehassets: 'const A = {"tex":'
})) {
  const original = JSON.parse(legacy(name + '.b64.json'));
  const current = record(prefix);
  for (const [k, v] of Object.entries(original)) assert.deepEqual(current[k], v, name + '.' + k);
  assets[name] = countStrings(original);
}
for (const [v52, file] of [['woodpack','wood-pack'],['tank_hull','tank-hull'],['tank_turret','tank-turret']]) {
  const model = legacy(v52 + '.glb');
  assert(model.equals(read('src/assets/models/' + file + '.glb')), file);
  assert(page.includes(model.toString('base64')), 'Missing bundled model ' + file);
}
assets.glb = 3;

function roster(js) {
  const maps = JSON.parse(js.match(/const MAPS = (\[.*?\])/)[1]);
  const entries = js.split('const MODE_INFO = [')[1].split('];')[0];
  const modes = [...entries.matchAll(/\{\s*n:\s*"([^"]+)"/g)].map(m => m[1]);
  assert(maps.length && modes.length);
  return { maps, modes };
}
const v52 = roster(legacy('game.template.html').toString());
const current = roster(page);
assert.equal(v52.maps.length, 7);
assert.equal(v52.modes.length, 16);
assert.deepEqual(v52.maps, current.maps.slice(0,v52.maps.length));
assert.deepEqual(current.maps.slice(v52.maps.length),['Pier 07']);
assert.deepEqual(v52.modes, current.modes.slice(0, v52.modes.length));

function start(release, map, mode, seed, team) {
  const x = release.start();
  x.sim_set_loadout(0);
  x.sim_set_class(0, 4, 0, 0, 0, 1, 0);
  x.sim_set_gear(0, 0, -1);
  x.sim_set_map(map);
  x.sim_set_mode(mode);
  x.sim_spectate(0);
  x.sim_set_rules(0);
  x.sim_init(seed, team - 1, team, 1, 30);
  x.sim_set_view(0);
  x.sim_set_time_limit(600);
  assert.equal(x.sim_map_id(), map);
  assert.equal(x.sim_mode_id(), mode);
  assert.equal(x.sim_ent_stride(), 24);
  return x;
}

function bytes(x, ptr, floats) {
  return Buffer.from(x.memory.buffer, ptr, floats * 4);
}
const layouts = v52.maps.map((name, map) => {
  const row = { name, tested: 0, changedBoxes: [], changedRoster: [] };
  for (let mode = 0; mode < v52.modes.length; mode++) {
    // Match the server's map eligibility before comparing native rows.
    if (map < 4 ? [10, 11].includes(mode) : mode === 13) continue;
    const args = [map, mode, 12345, mode === 13 ? 2 : mode === 15 ? 4 : 6];
    const a = start(old, ...args), b = start(classic, ...args);
    const boxes = x => bytes(x, x.sim_boxes(), x.sim_box_count() * 7);
    if (sourceReader) {
      const snapshot = execFileSync(sourceReader, [map, mode, args[3]].map(String));
      const label = name + ' mode ' + mode;
      const counts = [a.sim_ent_count(), a.sim_box_count(), a.sim_flag_count()];
      assert.deepEqual([0, 4, 8].map(i => snapshot.readInt32LE(i)), counts, label + ' native counts');
      const original = snapshot.subarray(12, 12 + boxes(a).length);
      assert(original.equals(boxes(a)), label + ' native geometry');
      assert(snapshot.subarray(12 + original.length).equals(bytes(a, a.sim_flags(), counts[2]*4)),
        label + ' native objectives');
    }
    assert.equal(b.sim_ent_count(), a.sim_ent_count(), name + ' initial roster');
    assert.equal(b.sim_box_count(), a.sim_box_count() + (mode === 15 ? 4 : 0), name + ' box count');
    assert(boxes(b).subarray(0, boxes(a).length).equals(boxes(a)), name + ' collision prefix');
    assert.equal(b.sim_flag_count(), a.sim_flag_count(), name + ' objective count');
    assert(bytes(a, a.sim_flags(), a.sim_flag_count()*4).equals(bytes(b, b.sim_flags(), b.sim_flag_count()*4)),
      name + ' objective coordinates');
    if (!boxes(a).equals(boxes(b))) {
      row.changedBoxes.push({
        mode, delta: b.sim_box_count() - a.sim_box_count(),
        originalPrefixIntact: boxes(a).equals(boxes(b).subarray(0, boxes(a).length))
      });
    }
    if (a.sim_ent_count() !== b.sim_ent_count()) row.changedRoster.push(mode);
    row.tested++;
    if (mode === (map < 4 ? 1 : 10)) {
      const flags = x => bytes(x, x.sim_flags(), x.sim_flag_count() * 4);
      assert.equal(a.sim_flag_count(), map < 4 ? 3 : 5);
      assert(flags(a).equals(flags(b)), name + ' flags');
      row.nativeBoxes = b.sim_box_count();
      if (rooms.supports(map)) {
        rooms.install(b, { map, fracture: rooms.fractureVersion(map), floorplan: rooms.revision });
        row.localBoxes = b.sim_box_count();
      }
    }
  }
  return row;
});

// Different checksums could reflect only changes to the hash. Independently
// compare actual xyz values. Use a fresh world on every pass, no room overlay.
function trace(release) {
  const x = start(release, 0, 0, 1234567, 6);
  return Array.from({length: 600}, () => {
    x.sim_clear_events();
    x.sim_tick();
    const stride = x.sim_ent_stride();
    const data = new Float32Array(x.memory.buffer, x.sim_ents(), x.sim_ent_count() * stride);
    const xyz = Array.from({length: x.sim_ent_count()}, (_, i) => data.slice(i * stride, i * stride + 3));
    return { sum: x.sim_checksum() >>> 0, xyz };
  });
}
const a = trace(old), b = trace(classic);
assert.deepEqual(a, trace(old));
assert.deepEqual(b, trace(classic));
const deltas = a.map((frame, t) => {
  assert.equal(frame.xyz.length, b[t].xyz.length);
  return frame.xyz.filter((p, i) => p.some((v, k) => v !== b[t].xyz[i][k])).length;
});
const firstTick = i => i < 0 ? null : i + 1;
const replay = {
  ticks: a.length, actors: a[0].xyz.length,
  firstChecksumDifference: firstTick(a.findIndex((r, i) => r.sum !== b[i].sum)),
  firstPositionDifference: firstTick(deltas.findIndex(n => n > 0)),
  finalPositionDifferences: deltas.at(-1), finalChecksums: [a.at(-1).sum, b.at(-1).sum]
};

console.log(JSON.stringify({
  nativeSourceLayouts: sourceReader ? layouts.reduce((sum, row) => sum + row.tested, 0) : null,
  v52: old.info, classic: classic.info, newExports,
  calledByClassic: newExports.filter(n => calls.has(n)),
  assets, modes: [v52.modes.length, current.modes.length], layouts, replay
}, null, 2));
