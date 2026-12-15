// node tools/test_vellara_gates.cjs [--views]
// Stand at each citrus pot, then look back down the street at the entire facade.
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const THREE=require('./three-classic.cjs');
const read=file=>fs.readFileSync(path.join(__dirname,'../src',file));
const rooms=vm.runInNewContext(read('environment/floorplan.js')+'\nSalvoRooms');
const sim=new WebAssembly.Instance(new WebAssembly.Module(read('assets/sim.wasm'))).exports;
sim.sim_set_map(0);sim.sim_set_mode(0);sim.sim_set_rules(0);sim.sim_spectate(0);
sim.sim_init(1123,0,1,1,10000);sim.sim_set_time_limit(0);
const plan=rooms.install(sim,{map:0,floorplan:rooms.revision,fracture:3,cascade:2,bedrooms:1});

// Use the actual anchor table and facade basis. test_verge.cjs checks that
// the geometry, including wind, stays inside these conservative bounds.
const game=read('game.js').toString(),verge=read('environment/verge.js').toString();
const {facesOf,fpoint,gates}=vm.runInNewContext([
  game.slice(game.indexOf('function face(id,'),game.indexOf('const FLOWERS =')),
  verge.slice(verge.indexOf('const gates='),verge.indexOf('function joint(')),
  '({facesOf,fpoint,gates})'
].join('\n'));
const pots=Object.entries(gates).flatMap(([id,rows])=>rows.map(([face,u,height])=>{
  const f=facesOf(plan.rooms.get(+id).box).find(f=>f.id===face);
  const point=(du,y,depth)=>{
    const [x,z]=fpoint(f,u+du,depth);
    return new THREE.Vector3(x,y,z);
  };
  return new THREE.Box3().setFromPoints([point(-.28,0,.01),point(.28,height<.8?.78:1.12,.26)]);
}));
assert.equal(pots.length,8);

const close=[
  [-25.18,8.63,-24.17,.40,9.25],[-25.18,14.07,-24.17,.40,14.62],
  [25.18,-14.28,24.17,.40,-14.80],[18.14,-17.17,18.87,.53,-16.17],
  [-25.33,-12.78,-24.17,.53,-13.44],[-19.38,-17.20,-20.17,.53,-16.17],
  [25.33,12.78,24.17,.53,13.44],[20.03,17.21,20.89,.53,16.17]
];
// Each row starts at Vellara view 17, 18, 19 or 20. The final approach
// passes behind the crates, avoiding the narrow gap at the east drain.
const east=[28.72,-22.41],west=[-27.57421,23.54055],westWell=[-28.66,-17.93],eastWell=[28.29,17.75];
const routes=[
  [west,     [1,0],[-26,6.71,-24.9,1.15,14]],
  [east,     [2],  [26,-7.65,24.9,1.40,-14]],
  [westWell, [4],  [-26.3,-10.61,-24.16,1.4,-17.51]],
  [eastWell, [6],  [26.3,10.61,24.16,1.4,17.51]],
  [westWell, [5],  [-17.34,-17.51,-23.77,1.2,-16.72]],
  [eastWell, [7],  [17.34,17.51,23.77,1.2,16.72]],
  [east,     [3],  [16.38,-17.53,20.79,1.04,-16.81], [25.12,-19.56],[18.14,-19.45]]
];
const views=close.concat(routes.map(r=>r[2]));
const memory=new Float32Array(sim.memory.buffer);
const boxes=Array.from({length:sim.sim_box_count()},(_,i)=>{
  const o=sim.sim_boxes()/4+i*7;
  return new THREE.Box3(new THREE.Vector3().fromArray(memory,o),new THREE.Vector3().fromArray(memory,o+3));
});
function checkView([x,z,tx,ty,tz],index){
  const camera=new THREE.PerspectiveCamera(65,16/9,.01,500);
  camera.position.set(x,1.62,z);camera.lookAt(tx,ty,tz);camera.updateMatrixWorld(true);
  const hit=new THREE.Vector3(),eye=camera.position,size=pots[index].getSize(new THREE.Vector3());
  for(const a of [0,.5,1])for(const b of [0,.5,1])for(const c of [0,.5,1]){
    const point=new THREE.Vector3(a,b,c).multiply(size).add(pots[index].min);
    assert(point.clone().project(camera).toArray().every(n=>Math.abs(n)<1),'Cropped pot '+index);
    const ray=new THREE.Ray(eye,point.clone().sub(eye).normalize());
    assert(!boxes.some(box=>ray.intersectBox(box,hit)&&eye.distanceTo(hit)<eye.distanceTo(point)-.001),
      'Native obstruction at pot '+index);
  }
}
for(let i=0;i<sim.sim_ent_count();i++){
  const o=sim.sim_ents()/4+i*sim.sim_ent_stride();
  sim.sim_set_human(i,1,memory[o+16],memory[o+18],0,0,0,0,0,0,0,-1);
}
sim.sim_get_move(0);
const m=new Float32Array(sim.memory.buffer,sim.sim_move_buf(),33),idle=m.slice();
const pack=v=>Math.round(v*32767)/32767;
let nearest=Infinity;
function travel(route,sprint){
  m.set(idle);sim.sim_set_move(0);sim.sim_dbg_place(0,...route[0],0);sim.sim_get_move(0);
  let peak=0;
  const feet=new THREE.Vector3();
  for(const [x,z] of [...route,...route.slice(0,-1).reverse()]){
    for(let tick=0;;tick++){
      const dx=x-m[0],dz=z-m[2],d=Math.hypot(dx,dz);
      assert(m[26]&&!m[7]&&m[8]>1.79&&!m[13]&&!m[21]&&!m[28]&&Math.abs(m[1])<.02,'Lost standing posture');
      feet.set(m[0],0,m[2]);
      for(const pot of pots)nearest=Math.min(nearest,pot.distanceToPoint(feet));
      assert(nearest>.26,'Route entered a citrus crown near '+[x,z]);
      if(m[6]&&d<.024)break;
      assert(tick<360,'Gate route blocked near '+[x,z]);
      const speed=1/Math.max(.24,d);
      sim.sim_clear_events();
      sim.sim_input_e(0,pack(dx*speed),pack(dz*speed),0,sprint,0,0,0,pack(dx/(d||1)),0,pack(dz/(d||1)));
      sim.sim_tick();sim.sim_get_move(0);
      peak=Math.max(peak,Math.hypot(m[3],m[5]));
    }
  }
  assert(peak>(sprint?5.1:2),'Never reached full speed');
}

assert.deepEqual(routes.flatMap(r=>r[1]).sort(),close.map((_,i)=>i));
close.forEach(checkView);
for(const [,indices,back] of routes)for(const i of indices)checkView(back,i);
for(const sprint of [0,1])for(const [start,indices,back,...via] of routes){
  travel([start,...via,...indices.map(i=>close[i]),back],sprint);
}
if(process.argv.includes('--views'))console.log(views.map(v=>'--view '+v.join(' ')).join(' '));
else console.log(views.length+' gate views, '+2*routes.length+' standing round trips, '+nearest.toFixed(3)+' m minimum centre clearance');
