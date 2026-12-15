// Offline. Exercise the production hillside meshes, including the low cliffs
// under each corner of every house. A sampled height alone can miss a gully.
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const THREE = require('./three-classic.cjs');
const read = name => fs.readFileSync(path.join(__dirname, '../src', name), 'utf8');
const game = read('game.js'), oldTown = read('environment/old-town.js');
const lines = game.split('\n');
const roof = game.indexOf('function gableRoof(');
const scene = vm.compileFunction([
  ...['const _v =', 'const DUMMY =', 'const COLC =', 'function lin(', 'const hash3 =',
    'function rng32(', 'function mixHex(', 'const smooth =', 'const AOF =', 'let CUR_BID =']
    .map(prefix => lines.find(line => line.startsWith(prefix))),
  read('environment/owners.js'),
  game.slice(game.indexOf('class Batch {'), game.indexOf('// deterministic randomness')),
  game.slice(game.indexOf('function face(id,'), game.indexOf('const FLOWERS =')),
  game.slice(roof, game.indexOf('\n}', roof) + 2),
  oldTown.slice(oldTown.indexOf('function vellaraHeight(')),
  read('environment/landmarks.js'),
  read('environment/surfaces.js'),
  read('environment/riviera.js'),
  `
  const SHARED_MATS=new Set();
  const std=o=>new THREE.MeshStandardMaterial({...o,vertexColors:true});
  const group = new THREE.Group();
  for (const key of ['stone', 'plaster', 'plain', 'roof', 'groveLeaf']) BK[key] = new Batch();
  rivieraHills(group);
  vellaraHillFarms();
  function skyline(distance){
    const draw=vellaraSkylineJoinery();
    BK={valeTimber:new Batch(),stone:new Batch(),plain:new Batch()};
    const wall=face("skyline",0,-distance,0,1,6);
    draw(wall,0,4.7,"#3b3f40",{stone:"#ddcfaa",shutter:"#677454",cornice:"#ede4d4"});
    return BK;
  }
  return {group, BK, skyline, lots:vellaraFarmLots(), height:rivieraHeight, original:vellaraHeight};
  `
].join('\n'), ['THREE', 'MAT', 'HALF', 'MAPID', 'qLevel', 'RND']);
// Only painting of the DOM-based textures is skipped.
const piazzaCrown=new THREE.MeshBasicMaterial();
const {group, BK, skyline, lots, height, original} = scene(THREE, {
  piazzaCrown,
  groveLeaf: new THREE.MeshBasicMaterial(), rivieraMeadow: new THREE.MeshBasicMaterial()
}, 30, 0, 3, () => assert.fail('Horizon shifted the shared scenery seed'));

const ground = group.getObjectByName('Riviera watershed');
assert(ground.geometry.index.array instanceof Uint16Array);
assert(ground.geometry.attributes.color.array.every(Number.isFinite));
assert(lots.length > 45 && lots.length <= 120);
assert.equal(new Set(lots.map(l => l.ridge)).size, 2);
assert.equal(new Set(lots.map(l => l.floors)).size, 3);
const orchard=group.getObjectByName('Hillside groves');
assert.equal(orchard.material,piazzaCrown,'distant foliage uses glossy cards');
const {position:groves,uv:leafUv}=orchard.geometry.attributes;
let leaders=0;
for (let i=0; i<groves.count; i+=4) {
  if(leafUv.getY(i)<.5&&leafUv.getY(i+2)>.48){
    assert(leafUv.getY(i)>.3);
    const p=k=>new THREE.Vector3().fromBufferAttribute(groves,i+k);
    assert(p(2).distanceTo(p(3))<.1*p(0).distanceTo(p(1)),'flat cypress top');
    for(let j=0;j<2;j++)assert(p(j).equals(p(j-2)),'split cypress crown');
    leaders++;
  }
  const x = (groves.getX(i) + groves.getX(i+1)) / 2;
  const z = (groves.getZ(i) + groves.getZ(i+1)) / 2;
  assert(!lots.some(b => Math.abs(b.x-x)<b.w/2+1 && Math.abs(b.z-z)<b.d/2+1),
    'Orchard growing into masonry at ' + [x,z]);
}
assert(leaders>300,'tall orchard rows missing');
const ray = new THREE.Raycaster(new THREE.Vector3(), new THREE.Vector3(0, -1, 0));
for (const [i, lot] of lots.entries()) {
  const {x, z, w, d, top, bottom} = lot;
  for (const b of lots.slice(0, i))
    assert(Math.abs(x-b.x) >= (w+b.w)/2+.76 || Math.abs(z-b.z) >= (d+b.d)/2+.76,
      'Overlapping eaves at lot ' + i);
  for (const u of [-.5, .5]) for (const v of [-.5, .5]) {
    ray.ray.origin.set(x+u*w, 150, z+v*d);
    const [hit] = ray.intersectObject(ground);
    assert(hit && hit.point.y > bottom && hit.point.y < top, 'Ungrounded house ' + i);
  }
}
for (const [name, batch] of Object.entries(BK)) {
  assert(batch.count > 0 && !batch.hasBid, 'Invalid horizon batch ' + name);
  const points = batch.data.position.subarray(0, batch.count * 3);
  for (let i=0; i<points.length; i+=3)
    assert(Number.isFinite(points[i+1]) && Math.hypot(points[i], points[i+2]) > 105,
      'Geometry on the foreground shelf in ' + name);
}
// Keep the original basilica skyline and its near shelf. Both gate passes
// should acquire a middle ridge, outside the foreground house placements.
for (let r=0; r<400; r+=5) {
  const x=-62*r/76, z=44*r/76;
  assert.equal(height(x,z), original(x,z));
}
for (const sign of [-1, 1]) {
  assert.equal(height(0,170*sign), original(0,170*sign));
  assert(height(0,227*sign) > original(0,227*sign)+5);
}
// The clock gallery looks directly at both profiles. Neither may shift
// the town seed, reach the street, or introduce a new static bake face.
for(const [distance,budget] of [[36,160],[68,55]]){
  const {valeTimber:wood,stone,plain}=skyline(distance);
  assert.equal(plain.used,36,'missing recessed shutter backing');
  assert(wood.used&&stone.used&&wood.used+stone.used<=budget*3,'skyline detail budget');
  const box=new THREE.Box3(),tri=new THREE.Triangle();
  for(const batch of [wood,stone]){
    assert(!batch.hasBid);
    for(let i=0;i<batch.used;i+=3){
      for(const [j,v] of [tri.a,tri.b,tri.c].entries()){
        v.fromArray(batch.data.position,3*batch.indices[i+j]);
        box.expandByPoint(v);
      }
      const area=(2*tri.getArea())**2;
      assert(area>0&&(box.max.z<-40||area<.007),'unexpected baked face');
    }
  }
  assert(box.min.x>-.49&&box.max.x<.49&&box.min.y>=3.97&&box.max.y<=5.36);
  assert(box.min.z>=-distance&&box.max.z<=.15-distance&&box.max.z>.14-distance);
  const relief=new THREE.Box3().setFromArray(wood.data.position.subarray(0,wood.count*3));
  assert(relief.max.z-relief.min.z>.035,'missing shutter relief');
}
console.log('Vellara horizon:', lots.length, 'grounded hillside houses, clear basilica skyline');
