// Offline regression for Vellara's four fountain trees. Run with node tools/test_vellara_trees.cjs.
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const THREE = require('./three-classic.cjs');
const read = (name, enc) => fs.readFileSync(path.join(__dirname, '../src', name), enc);

// Use native planter coordinates (including float precision) and both square-facing dials.
const sim = new WebAssembly.Instance(new WebAssembly.Module(read('assets/sim.wasm'))).exports;
sim.sim_set_map(0);
sim.sim_set_mode(0);
sim.sim_init(17075, 0, 1, 1, 0);
const boxes = new Float32Array(sim.memory.buffer, sim.sim_boxes(), sim.sim_box_count() * 7);
const trees = [], clocks = [], beds=[];
for (let i = 0; i < boxes.length; i += 7) {
  const [x0, , z0, x1, h, z1, kind] = boxes.subarray(i, i + 7);
  if (kind === 10) {
    const cx=(x0+x1)/2, cz=(z0+z1)/2;
    trees.push([cx,h,cz]);
    beds.push({x0,x1,z0,z1,cx,cz,h,w:x1-x0,d:z1-z0,i:i/7});
  }
  if (kind !== 2 || h <= 9) continue;
  const sign = Math.sign(z0), z = (sign > 0 ? z0 : z1) - sign * .133;
  clocks.push({
    eye: new THREE.Vector3(-1.25 * sign, 1.62, -7.51 * sign),
    dial: new THREE.Vector3((x0 + x1) / 2, h - 1.92, z), radius: .307 * (x1 - x0)
  });
}
assert.equal(trees.length, 4);
assert.equal(clocks.length, 2);

// Check the packed cutout itself. A large original in art/ cannot hide a
// reduced client texture or a missing alpha channel.
const cutout = read('assets/foliage/plane.webp');
assert.equal(cutout.toString('ascii',12,16),'VP8X');
assert(cutout[20]&16,'missing plane leaf alpha');
const plane = new THREE.Texture({
  width:1+cutout.readUIntLE(24,3),height:1+cutout.readUIntLE(27,3)
});

// Exercise the game generator and transforms. Only material painting needs a DOM.
const game = read('game.js', 'utf8'), lines = game.split('\n');
const BK = {};
const context = { THREE, MAPID: 0, BK, _v: new THREE.Vector3(), DUMMY: new THREE.Object3D() };
// Exercise the actual stone cuts and the material batch transforms. Keep
// masonry inside the previous footprint, with no rays through open joints.
const buildBed=vm.runInNewContext([
  lines.find(l=>l.startsWith('function rng32(')),
  game.slice(game.indexOf('function box(mat,'),game.indexOf('function seg(mat,')),
  game.slice(game.indexOf('function face(id,'),game.indexOf('const FLOWERS =')),
  read('environment/piazza.js','utf8'),'vellaraTreeBed'
].join('\n'), context);
const material=new THREE.MeshBasicMaterial();
// Clean regions of the 512 px monastery slab scan, measured from the upper
// left. Test the entire block, including all the returns, against one stone.
// The diagonal mortar at (360, 355) used to join two separate courses.
const slabs=[[102,16,199,68],[227,20,311,66],[201,180,290,223],
             [273,280,364,328],[267,320,351,360],[158,345,244,388]];
for(const b of beds){
  const blocks=[],drains=[],bounds=new THREE.Box3();
  const add=items=>({add(g,m){
    const block=new THREE.Mesh(g,material);
    block.applyMatrix4(m);
    block.updateMatrixWorld();
    bounds.expandByObject(block,true);
    items.push(block);
  }});
  BK.vellaraStone=add(blocks);
  BK.vellaraBrass=add(drains);
  buildBed(b);
  const close=(a,b)=>assert(Math.abs(a-b)<1e-5,'Changed planter footprint or height');
  close(bounds.min.x,b.x0-.05);close(bounds.max.x,b.x1+.05);
  close(bounds.min.z,b.z0-.05);close(bounds.max.z,b.z1+.05);
  close(bounds.min.y,0);close(bounds.max.y,b.h+.033-.0015); // half of the 3 mm mortar gap
  assert.equal(drains.length,4,'two recessed drains with cast rims');
  const cuts=blocks.filter(m=>m.geometry.parameters.widthSegments===3);
  assert.equal(cuts.length,48,'missing course or coping return');
  const ray=new THREE.Raycaster();
  // Probe each actual seam at the inner bevel. Recessed mortar should be
  // behind the face even where the vertical and horizontal joints meet.
  for(const block of cuts){
    const {position:p,normal:n,uv}=block.geometry.attributes;
    assert(uv.array.every(Number.isFinite));
    const area=new THREE.Box2();
    for(let i=0;i<uv.count;i++)
      area.expandByPoint(new THREE.Vector2(512*uv.getX(i),512*(1-uv.getY(i))));
    assert(slabs.some(([x0,y0,x1,y1])=>area.min.x>=x0&&area.max.x<=x1&&
      area.min.y>=y0&&area.max.y<=y1),'Tree bed block crosses a mortar joint in the scan');
    const r=new THREE.Box3().setFromBufferAttribute(p);
    const dir=new THREE.Vector3(0,0,-1).applyQuaternion(block.quaternion);
    for(let i=0;i<n.count;i++)close(new THREE.Vector3().fromBufferAttribute(n,i).length(),1);
    for(const x of [r.min.x,r.max.x])for(const y of [r.min.y,0,r.max.y]){
      const eye=block.localToWorld(new THREE.Vector3(x,y,r.max.z+.05));
      // Exclude the outside corners and top roundover exposed to the sky.
      const onFace=Math.abs(dir.x)>.5?Math.abs(eye.z-b.cz)<b.d/2-.05:Math.abs(eye.x-b.cx)<b.w/2-.05;
      if(!onFace||eye.y>b.h)continue;
      ray.set(eye,dir);ray.far=.12;
      assert(ray.intersectObjects(blocks,false).length,'Light leak at a bed joint');
    }
  }
}
material.dispose();
const tree = vm.runInNewContext([
  ...['function rng32(', 'const hash3 =', 'const smooth ='].map(prefix => lines.find(l => l.startsWith(prefix))),
  game.slice(game.indexOf('function put(mat,'), game.indexOf('function seg(mat,')),
  read('environment/riviera.js', 'utf8'),
  'groveSurfaces = piazzaTreeSurfaces = () => {};',
  // Seed 7 reaches the first planter after 2,545 draws in Old Town.
  'const rand = rng32(7); for (let i=0; i<2545; ++i) rand();',
  'let draws=0; function RND(){ draws++; return rand(); }',
  '(coordinates) => { draws=0; tree(...coordinates, 1); return draws; }'
].join('\n'), context);

// Project each triangle onto the clock plane from the target view and its reverse.
// Treat even the masked edges of the interior cards as solid for a conservative test.
const tri = new THREE.Triangle(), origin = new THREE.Vector3(), closest = origin.clone();
for (const coords of trees) {
  const bounds = new THREE.Box3();
  const label = 'Tree at ' + coords.map(n => n.toFixed(2)).join(', ');
  let cards = 0, area = 0, gap = Infinity;
  for (const key of ['groveLeaf', 'piazzaLeaf', 'piazzaBark', 'groveBark']) {
    BK[key] = { add(g, m) {
      const p = g.attributes.position, index = g.index.array;
      const points = Array.from({ length: p.count }, (_, i) => new THREE.Vector3().fromBufferAttribute(p, i).applyMatrix4(m));
      if (key === 'groveLeaf') {
        cards++;
        points.forEach(v => bounds.expandByPoint(v));
        area += tri.setFromPointsAndIndices(points, 0, 1, 2).getArea() * 2;
      }
      for (const { eye, dial, radius } of clocks) {
        const image = points.map(v => {
          const scale = (dial.z - eye.z) / (v.z - eye.z);
          return eye.clone().lerp(v, scale).sub(dial);
        });
        for (let i = 0; i < index.length; i += 3) {
          tri.setFromPointsAndIndices(image, index[i], index[i+1], index[i+2]);
          gap = Math.min(gap, tri.closestPointToPoint(origin, closest).length() - radius);
        }
      }
    }};
  }
  assert.equal(tree(coords), 696, label + ' changed the scene RNG sequence');
  const { x, y, z } = bounds.getSize(new THREE.Vector3());
  // Original seven leaders with twelve sprays each. Check coverage as well as count.
  assert(cards >= 84 && area >= 128 && x >= 3.8 && y >= 3.2 && z >= 3.7,
    `${label} lost crown density (${cards} sprays, ${area.toFixed(2)} m², spans ${[x,y,z]})`);
  assert(gap > 0 && Number.isFinite(gap), label + ' overlaps a clock by ' + (-gap).toFixed(2) + ' m');
}

// Run the actual material setup with inert canvas allocations. Alternate
// between the shared grove and the square to check the cache in both orders.
const MAT = {}, calls = [];
const {bark,grain} = vm.runInNewContext([
  lines.find(l=>l.startsWith('function rng32(')),
  read('environment/riviera.js','utf8'),
  read('environment/freight.js','utf8'),
  'piazzaTreeSurfaces();rivieraBasilica(-62,44);',
  '({grain:vellaraBarkGrain,bark(id){MAPID=id;groveLimb(new THREE.Vector3(),new THREE.Vector3(0,2,0),.25,.15,6);return piazzaDepth;}})'
].join('\n'),{
  ...context,BK:{},MAT,SHARED_MATS:new Set(),SHARED_TEX:new Set(),
  box(){},put(){},seg(){},face(){},fbox(){},fput(){},gableRoof(){},facesOf(){return [];},
  RELIEF_OF:new WeakMap(),
  Batch:class {add(){calls.push(this);}},
  canvasTex:(width,height)=>new THREE.Texture({width,height}),
  reliefMaps:t=>({n:t.clone(),r:t.clone()}),std:o=>new THREE.MeshStandardMaterial(o),
  loadSurfaceTexture:token=>{assert.equal(token,'@@SALVO_ASSET:assets/foliage/plane.webp@@');return plane;}
});
bark(4);const depth=bark(0);bark(6);bark(0);
assert.equal(calls[0],calls[2]);assert.equal(calls[1],calls[3]);assert.notEqual(calls[0],calls[1]);
assert.equal(depth.map,MAT.piazzaLeaf.map);
assert.equal(depth.alphaTest,MAT.piazzaLeaf.alphaTest);
for (const key of ['piazzaLeaf','piazzaBark','piazzaVine','vellaraCypress','patinatedCopper']) {
  const {width,height}=MAT[key].map.image;
  assert(Math.min(width,height)>=512,key+' undersized');
}
// Pass the same midtone through the two grain fields. Repeats must agree
// exactly and each tree species needs a distinct distribution of fibres.
function grainSample(cypress){
  const data=new Uint8ClampedArray(128*256*4).fill(128);
  grain({getImageData:()=>({data}),putImageData(){}},128,256,cypress);
  assert(data.some(v=>v<115)&&data.some(v=>v>140),'missing grain detail');
  return data;
}
const planeGrain=grainSample(false);
assert.deepEqual(grainSample(false),planeGrain);
assert.notDeepEqual(grainSample(true),planeGrain);
console.log('Vellara: 4 full crowns, both clock sightlines clear, native foliage and shared depth cutout.');
