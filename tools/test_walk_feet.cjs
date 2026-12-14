// Offline camera geometry checks. Run node tools/test_walk_feet.cjs [repository root].
'use strict';
const assert=require('node:assert/strict'),path=require('node:path');
const fs=require('node:fs'),vm=require('node:vm');
const root=path.resolve(process.argv[2]||path.join(__dirname,'..'));
const read=file=>fs.readFileSync(path.join(root,file),'utf8');
const THREE=require(path.join(root,'tools/three-classic.cjs'));
const game=read('src/game.js');
const part=(a,b)=>game.slice(game.indexOf(a),game.indexOf(b,game.indexOf(a)));
const sim=new WebAssembly.Instance(new WebAssembly.Module(fs.readFileSync(path.join(root,'src/assets/sim.wasm')))).exports;

// Use the game's batcher and actual last, seams, eyelets and laces.
// Stand in only for browser image loading and the GPU material patches.
const api=vm.runInNewContext([
  part('const COLC =','const SUN ='),part('const DUMMY =','const FLOWERS ='),
  ...['floorplan','owners','vellara-boots'].map(name=>read('src/environment/'+name+'.js')),
  `const original=BK, MAT={};
   for (const key of ['plain','metal','vellaraTravel','vellaraDuck']) {
     MAT[key]=new THREE.MeshStandardMaterial({vertexColors:true});
     MAT[key].userData.collapse=true;
   }
   function vellaraTravelMaterial(){return 'vellaraTravel'}`,
  read('tools/old-town-walk.js').split('// Browser entry')[0],read('tools/walk-feet.js'),
  '({makeWalkFeet,oldTownWalker,rooms:SalvoRooms,restored:()=>BK===original})'
].join('\n'),{THREE});
sim.sim_set_map(0);
sim.sim_set_mode(0);
sim.sim_spectate(0);
sim.sim_set_rules(0);
sim.sim_init(17075,0,1,1,30);
sim.sim_set_time_limit(0);
const plan=api.rooms.install(sim,{map:0,fracture:3,cascade:2,bedrooms:1,floorplan:api.rooms.revision});
sim.sim_net_set_count(1);
const buffer=new Float32Array(sim.memory.buffer,sim.sim_boxes(),sim.sim_box_count()*7),boxes=[];
for(let i=0;i<buffer.length;i+=7) {
  const [x0,y0,z0,x1,h,z1,kind]=buffer.subarray(i,i+7);
  boxes.push({x0,y0,z0,x1,h,z1,kind});
}
const scene=new THREE.Scene(),camera=new THREE.PerspectiveCamera(74,16/9,.05,900);
const player=api.oldTownWalker(sim,plan),m=player.feet;
const feet=api.makeWalkFeet(scene,boxes),body=scene.children[0];
assert.ok(api.restored(),'world batches must survive boot construction');
assert.equal(body.visible,false);
const shoes=body.children.filter(o=>o.isGroup);
assert.equal(shoes.length,2);
let disposed=0,meshes=0;
body.traverse(o=>{
  if (!o.isMesh) return;
  meshes++;
  assert.ok(o.castShadow && o.receiveShadow);
  assert.ok(o.geometry.attributes.bid.array.every(id=>id===0),'no inherited structural damage');
  o.geometry.addEventListener('dispose',()=>disposed++);
  o.material.addEventListener('dispose',()=>assert.fail('shared scenery material disposed'));
});

// A planted sole must overlap a native support within its actual footprint.
// The simulation is briefly airborne as it clears some risers.
function supported(shoe) {
  const sole=new THREE.Box3().setFromObject(shoe,true);
  return Math.abs(sole.min.y)<.012 || boxes.some(b=>b.kind && Math.abs(sole.min.y-b.h)<.012 &&
    sole.max.x>=b.x0 && sole.min.x<=b.x1 && sole.max.z>=b.z0 && sole.min.z<=b.z1);
}
function renderPose(steady=false) {
  const p=player.pose(steady);
  feet.update(1/60,p,m,steady);
  scene.updateMatrixWorld(true);
  camera.position.set(p.x,p.y,p.z);
  camera.rotation.set(p.pitch,p.yaw,p.roll,'YXZ');
  camera.updateMatrixWorld(true);
  if (!body.visible) return;
  for (const leg of body.children.filter(o=>o.isMesh))
    for (const name of ['position','normal']) assert.ok(leg.geometry.attributes[name].array.every(Number.isFinite));
  if (m[6]) assert.ok(shoes.some(supported),'at least one planted sole while grounded');
}

const places=read('tools/old-town-walk.html').match(/<nav id="walkPlaces"[^>]*>([\s\S]*?)<\/nav>/)[1];
const stations=places.match(/<button\b/g).length;
assert.ok(stations>=6);
for(let i=0;i<stations;i++) {
  player.visit(i);
  feet.reset();
  player.turn(0,3);
  for (const steady of [true,false]) {
    renderPose(steady);
    assert.ok(body.visible);
    for (const shoe of shoes) {
      assert.ok(supported(shoe),'both boots planted at station '+(i+1));
      // Cast through the projected toe and lower instep. This catches
      // camera-space clipping and knees hiding the laced part of the shoe.
      for (const z of [.11,.03]) {
        const screen=shoe.localToWorld(new THREE.Vector3(0,.065,z)).project(camera);
        assert.ok(Math.max(Math.abs(screen.x),Math.abs(screen.y),Math.abs(screen.z))<1);
        const ray=new THREE.Raycaster();
        ray.setFromCamera(screen,camera);
        assert.ok(ray.intersectObject(body)[0]?.object.parent===shoe,'boot hidden from walk camera');
      }
    }
  }
  player.turn(0,player.pose(true).pitch);
  renderPose();
  assert.equal(body.visible,false,'no body intrusion at level pitch');
}

// One ordinary climb up both halves of the West Tower staircase.
player.visit(0);
feet.reset();
player.turn(0,3);
renderPose();
let alternations=0,raised=0;
function walk(n,right,forward) {
  for(let i=0;i<n;i++) {
    player.tick(right,forward,false);
    renderPose();
    const gap=shoes[0].position.y-shoes[1].position.y;
    if(Math.abs(gap)>.035 && Math.sign(gap)!==raised) {
      raised=Math.sign(gap);
      alternations++;
    }
  }
}
walk(84,0,1);
walk(35,1,0);
player.turn(Math.PI,0);
walk(84,0,1);
assert.ok(alternations>=4,'weight shifts on the climb');
assert.ok(Math.abs(m[1]-plan.rooms.get(24).levels[1])<.01);
assert.equal(sim.sim_tick_count(),0);
feet.dispose();
assert.equal(scene.children.length,0);
assert.equal(disposed,meshes);
console.log('Walk feet passed '+stations+' stops, toe and instep visibility, stair contacts, weight shifts and disposal.');
