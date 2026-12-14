// node tools/test_vellara_rosette.cjs
// Verify the cooked screen, actual wall batches and shared lighting anchors.
'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const THREE=require('../src/vendor/three-r128.js');
const read=file=>fs.readFileSync(path.join(__dirname,'../src',file));
const sim=new WebAssembly.Module(read('assets/sim.wasm')),game=read('game.js').toString();
const part=(a,b)=>game.slice(game.indexOf(a),game.indexOf(b,game.indexOf(a)));
const env=n=>read('environment/'+n+'.js').toString();
const asset='assets/props/vellara/rosette.bin';
const kit=vm.runInNewContext([
  part('const COLC =','const SUN ='),part('const DUMMY =','const FLOWERS ='),
  ...['floorplan','owners','props','vellara-furnishings'].map(env),
  env('room-finish').replace('@@SALVO_ASSET:'+asset+'@@',read(asset).toString('base64')),
  `const MAPID=0,LAMPS=[],renderer={capabilities:{isWebGL2:true}};
   function build(room,lamp){
     BK={metal:new Batch(),lamp:new Batch()};
     ferroAssembly(room,()=>vellaraOpalLamp(lamp));
     return Object.values(BK).map(b=>b.mesh(new THREE.MeshBasicMaterial()));
   }
   ({build,rooms:SalvoRooms,layout:vellaraRoomLayout,lights:vellaraRoomLights,rafters:vellaraRafterPlan})`
].join('\n'),{THREE,atob});

function verify(room,s,lamp,destructible){
  const {run:{f,u},x,y,z}=lamp;
  assert.equal(s.level,0);
  assert.equal(lamp.level,s.level);
  assert.equal(s.lamps.length,2,'missing opposite lamp or duplicate at door');
  assert.equal(y,s.top-.33);
  assert.equal(x,f.cx+f.tx*u+f.nx*.051);
  assert.equal(z,f.cz+f.tz*u+f.nz*.051);
  assert(kit.lights(room).some(l=>l.x===x&&l.y===y&&l.z===z&&l.level===0),'missing light anchor');
  const {bays}=s.sides.find(side=>side.f===f),door=bays.find(d=>d.door);
  assert(door&&f.id.endsWith('z'),'wrong exit');
  if(room.id===8||room.id===9){
    assert.equal(u,door.labelU);
    assert(y-.135>door.bottom+1.61+.09,'lamp covers exit label');
  }else assert(s.runs.includes(lamp.run),'Well Street should reuse the opal lamp mount');
  const rafter=kit.rafters(room,s);
  if(rafter?.pendant)assert(Math.hypot(x-rafter.pendant.x,z-rafter.pendant.z)>.4,'pendant overlap');
  const wall=room.parts.find(p=>p.role==='wall'&&p.face===f.id&&x>p.x0&&x<p.x1&&y>p.y0&&y<p.h);
  assert(wall,'missing wall backing');
  const [metal,glass]=kit.build(room,lamp);
  let front=0;
  for(const mesh of [metal,glass]){
    const {position:p,bid}=mesh.geometry.attributes;
    if(destructible)assert(bid.array.every(id=>id===wall.i+1),'orphaned fixture');
    else assert.equal(bid,undefined);
    for(let i=0;i<p.count;i++){
      const dx=p.getX(i)-f.cx,dz=p.getZ(i)-f.cz,h=p.getY(i);
      const a=dx*f.tx+dz*f.tz,d=dx*f.nx+dz*f.nz;
      assert(d>=-.001&&d<=.06,'projection beyond wall allowance');
      front=Math.max(front,d);
      assert(Math.hypot(a-u,h-y)<.136&&Math.abs(a)<f.W/2,'unseated cover');
      assert(h<s.top-(rafter?.beamH??0)-.018,'ceiling overlap');
      for(const b of bays)assert(Math.abs(a-b.u)>b.width/2+.12,'door or glazing overlap');
    }
  }
  assert(front>.05,'flat fixture');

  // Sample alternating petals and ribs in the final geometry, from indoors.
  // All twelve openings should reveal the opal, even on the mirrored wall.
  const inward=new THREE.Vector3(-f.nx,0,-f.nz);
  for(let i=0;i<24;i++){
    const angle=i*Math.PI/12,a=.08*Math.cos(angle);
    const eye=new THREE.Vector3(x+a*f.tx,y+.08*Math.sin(angle),z+a*f.tz).addScaledVector(inward,-1);
    const hit=new THREE.Raycaster(eye,inward).intersectObjects([metal,glass])[0];
    assert(hit?.object===(i%2?metal:glass),'misaligned rosette petal or rib '+i);
  }
}

for(const fracture of [undefined,2,kit.rooms.fractureVersion(0)]){
  const X=new WebAssembly.Instance(sim).exports;
  X.sim_set_map(0);X.sim_set_mode(0);X.sim_init(1123,0,1,1,30);
  const plan=kit.rooms.install(X,{map:0,fracture,cascade:fracture&&1,floorplan:kit.rooms.revision});
  const before=X.sim_checksum(),ids=[];
  for(const room of plan.rooms.values()){
    for(const s of kit.layout(room))for(const l of s.lamps)if(l.rosette){
      verify(room,s,l,plan.destructible);
      ids.push(room.id);
    }
  }
  assert.deepEqual(ids.sort((a,b)=>a-b),[8,9,12,13]);
  assert.equal(X.sim_checksum(),before);
  console.log('Vellara',fracture??'static','rosette mounts and 12 open petals verified in',ids);
}

// Optional cross-check against the browser's exported tracer input.
if(process.argv[2]){
  const X=new WebAssembly.Instance(sim).exports;
  X.sim_set_map(0);X.sim_set_mode(0);X.sim_init(1123,0,1,1,30);
  const plan=kit.rooms.install(X,{map:0,fracture:kit.rooms.fractureVersion(0),cascade:1,floorplan:kit.rooms.revision});
  const circles=[];
  for(const room of plan.rooms.values())for(const level of kit.layout(room))
    for(const {x,y,z,run:{f},rosette} of level.lamps)if(rosette){
      const normal=new THREE.Vector3(f.nx,0,f.nz);
      circles.push({normal,center:new THREE.Vector3(x,y,z).addScaledVector(normal,.01),triangles:0,flux:0});
    }
  assert.equal(circles.length,4);
  for(const line of fs.readFileSync(process.argv[2],'utf8').split('\n')){
    if(!line.includes(' 0.68 0.64 0.58 '))continue;
    const row=line.split(' ').map(Number);
    const [a,b,c]=[0,5,10].map(i=>new THREE.Vector3().fromArray(row,i));
    const light=circles.find(l=>l.center.distanceTo(a)<.00001);
    if(!light)continue;
    const n=b.clone().sub(a).cross(c.clone().sub(a));
    assert(n.dot(light.normal)>0,'backwards emitter');
    for(const p of [b,c])assert(Math.abs(a.distanceTo(p)-.108)<1e-5);
    light.triangles++;light.flux+=n.length()*.5*row[18];
  }
  for(const l of circles){
    assert.equal(l.triangles,12,'missing emitter sector');
    assert(Math.abs(l.flux-.152*.324*10)<.0001,'unequal lamp flux');
  }
  console.log('Four baked opal discs match the mounted lamps and face the room.');
}
