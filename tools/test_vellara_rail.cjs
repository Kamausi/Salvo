// Check the upper clock, shelf and Bakers’ Row fixtures before and after Classic batching.
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {createHash}=require('node:crypto');
const THREE=require('./three-classic.cjs');
const read=file=>fs.readFileSync(path.join(__dirname,'../src',file));
const game=String(read('game.js'));
const part=(a,b)=>game.slice(game.indexOf(a),game.indexOf(b,game.indexOf(a)));
const sim=new WebAssembly.Module(read('assets/sim.wasm'));
const kit=new Function('THREE',[
  part('const COLC =','const SUN ='),part('const DUMMY =','const FLOWERS ='),
  ...['floorplan','owners','room-finish','vellara-keepsakes','vellara-household','vellara-damage',
    'vellara-baggage','vellara-patterns','vellara-washshelf','vellara-regulator','vellara-bakers-rooms'].map(n=>String(read('environment/'+n+'.js'))),
  `const MAPID=0,LAMPS=[];
  function freightMaterial(){} function vellaraBottleMaterial(){}
  function vellaraCounterMaterials(){} function vellaraWashMaterial(){return "vellaraMajolica"}
  function vellaraTidePrint(){}
  function batches(room){
    const {items}=vellaraHousehold(room),s=vellaraRoomLayout(room)[1];
    const names=['metal','wood','plain','vellaraDuck','vellaraBottle','valeTimber','vellaraBoards',
      'vellaraMajolica','vellaraTidePaper','vellaraDamask'];
    BK=Object.fromEntries(names.map(name=>[name,Object.assign(new Batch(),{name})]));
    ferroAssembly(room,()=>vellaraLandingFixtures(room,s,items));
    return Object.values(BK).filter(b=>b.count);
  }
  return {batches,rooms:SalvoRooms,clock:vellaraRegulator,shelf:vellaraLinenShelf}`
].join('\n'))(THREE);

function measure(make){
  const bounds=new THREE.Box3(),hash=createHash('sha256'),cloth=[];
  let count=0;
  make((material,g,x,y,z,tint)=>{
    const {position:p,normal:n,uv}=g.attributes;
    count+=p.count;
    hash.update(JSON.stringify([material,x,y,z,tint]));
    for(const a of [p,n,uv,g.index].filter(Boolean)){
      hash.update(a.array);
      assert(a.array.every(Number.isFinite),material+' invalid attribute');
    }
    for(const a of [g.userData.roomRadiance,g.userData.hearthLight].filter(Boolean)){
      hash.update(new Float32Array(a));assert(a.every(x=>x>0&&Number.isFinite(x)),'invalid tint');
    }
    const point=new THREE.Vector3();
    for(let i=0;i<p.count;i++){
      bounds.expandByPoint(point.set(x+p.getX(i),y+p.getY(i),z+p.getZ(i)));
      assert(Math.abs(point.fromBufferAttribute(n,i).length()-1)<1e-5,material+' invalid normal');
    }
    if(material==='vellaraDuck'&&g.userData.roomRadiance)cloth.push(g);
  });
  if(make===kit.shelf){
    assert.equal(cloth.length,2);
    for(const g of cloth){
      const {position:p,uv}=g.attributes;
      let closest=Infinity;
      for(let i=0;i<p.count;i++){
        closest=Math.min(closest,Math.hypot(p.getY(i)+.143,p.getZ(i)-.127));
        assert(uv.getY(i)>.23&&uv.getY(i)<1,'printed label in hand towel');
      }
      assert(closest>.011&&closest<.014,'towel detached or through rail');
    }
    assert(bounds.min.y>-.71&&bounds.max.y<.22&&bounds.max.z<.21);
  }else{
    assert(bounds.min.y>-.54&&bounds.max.y<.54&&bounds.max.z<.14);
  }
  assert(Math.abs(bounds.min.z)<1e-6,'object has no contact with wall');
  assert(count>4000&&count<23500,'unexpected vertex count '+count);
  return {count,hash:hash.digest('hex')};
}

const counts=new Map();
for(const [room,make] of [[4,kit.clock],[13,kit.shelf]]){
  const first=measure(make);assert.deepEqual(measure(make),first);
  counts.set(room,first.count);
}

// The opposite houses have the same open stair and mirror each other.
// Measure each fitting from its own native wall and the tread beneath it.
function bakers(room,batches){
  const west=room.id===10,sign=west?1:-1;
  const faces=west?['-z','+x','+z']:['+z','-x','-z'];
  const at=room.box.cx-sign*2.409;
  const panels=faces.map((face,j)=>room.parts.find(p=>p.role==='wall'&&p.face===face&&
    (j!==2||p.x0<at&&p.x1>at&&p.h>room.levels[1]+2.1)));
  const boxes=faces.map(()=>new THREE.Box3()),point=new THREE.Vector3();
  const steps=room.parts.filter(p=>p.role==='step');
  const landing=room.routes[0].at(-1);
  const materials=new Set();
  const digest=createHash('sha256');
  let total=0;
  for(const {name,count,indices,used,data:{position:p,bid,normal,uv,color}} of batches){
    total+=count;
    materials.add(name);
    digest.update(name);
    digest.update(indices.subarray(0,used));
    for(const a of [p,bid,normal,uv,color])digest.update(a);
    // The plates lean against the wood and rest on the same ledge.
    // Find separate dishes by their gaps along the shelf.
    if(name==='vellaraMajolica'){
      const verts=Array.from({length:count},(_,i)=>new THREE.Vector3().fromArray(p,i*3));
      const dishes=[];
      for(const v of verts.sort((a,b)=>a.z-b.z)){
        if(!dishes.length||v.z-dishes.at(-1).max.z>.018)dishes.push(new THREE.Box3());
        dishes.at(-1).expandByPoint(v);
      }
      assert.equal(dishes.length,6);
      const ledge=room.levels[1]+1.947-.173;
      for(const {min,max} of dishes){
        assert(Math.abs(min.y-ledge)<.00001,'floating dish');
        assert(Math.abs(panels[1].x0-max.x-.022)<.00001,'dish off backing');
        assert(panels[1].x0-min.x<.1,'dish intersects brass rail');
      }
    }
    for(let i=0;i<count;i++){
      const edge=bid[i]===panels[1].i+1;
      const morning=bid[i]===panels[2].i+1;
      const panel=panels[morning?2:Number(edge)];
      assert.equal(bid[i],panel.i+1,'lost supporting wall');
      assert(Math.abs(point.fromArray(normal,i*3).length()-1)<1e-5,'invalid face normal');
      assert(point.fromArray(color,i*3).toArray().every(x=>Number.isFinite(x)&&x>0));
      assert(Number.isFinite(uv[i*2]+uv[i*2+1]));
      if(name==='vellaraTidePaper'){
        const u=uv[2*i]*2048,v=uv[2*i+1]*1024;
        assert(u>=5&&u<=763&&v>=5&&v<=1019,'chart samples a neighbouring sheet');
      }
      const x=p[i*3],z=p[i*3+2],y=p[i*3+1];
      const d=edge?sign*((west?panel.x0:panel.x1)-x):sign*(z-(west?panel.z1:panel.z0));
      const u=sign*(edge?z-(panel.z0+panel.z1)/2:x-(panel.x0+panel.x1)/2);
      if(morning){
        const gap=sign*((west?panel.z0:panel.z1)-z);
        const v=sign*(room.box.cx-x);
        assert(v>1.73&&v<3.10&&gap>-.00001&&gap<.17,'window, faded mark or bed');
        assert(x>panel.x0&&x<panel.x1,'fixture crosses the end of the panel');
        boxes[2].expandByPoint(point.set(v,y-room.levels[1],gap));
        if(name==='vellaraDamask'){
          const a=uv[2*i],b=uv[2*i+1];
          assert(b>.501&&b<.999&&a>.001&&a<.999&&west===(a>.5),'wrong silk swatch');
        }
      }else boxes[Number(edge)].expandByPoint(point.set(u,y-room.levels[1],d));
      assert(y>room.levels[1]+.78&&y<room.ceiling-.2);
      assert(Math.hypot(landing.x-x,landing.z-z)>.73,'crowded stair exit');
      if(edge){
        assert(z>panel.z0&&z<panel.z1);
        for(const step of steps)if(z>step.z0-.15&&z<step.z1+.15)
          assert(y-step.h>2.12,'headroom above stairs');
      }else assert(x>panel.x0&&x<panel.x1);
    }
  }
  const [lamp,stairs]=boxes;
  assert(lamp.min.x>-2.5&&lamp.max.x<-.24,'dresser or light obstructed');
  assert(stairs.min.x>-1.25&&stairs.max.x<1.6,'sign or plaster damage obscured');
  assert(materials.has('vellaraDamask'));
  assert(boxes[2].min.y>.91&&boxes[2].max.y<1.92, JSON.stringify(boxes[2]));
  for(const {min,max} of boxes){
    assert(Math.abs(min.z)<.00001&&max.z<.21,'wall fixing detached or protruding');
    assert(max.x-min.x>1.1&&max.y-min.y>(min.x>1.7?.67:.79),'missing display');
  }
  assert(materials.has(west?'vellaraMajolica':'vellaraTidePaper'));
  assert(total>20000&&total<52000);
  counts.set(room.id,total);
  return digest.digest('hex');
}

for(const bedrooms of [undefined,1]){
  const X=new WebAssembly.Instance(sim).exports;
  X.sim_set_map(0);X.sim_set_mode(0);X.sim_init(1123,0,1,1,30);
  const plan=kit.rooms.install(X,{map:0,fracture:kit.rooms.fractureVersion(0),cascade:2,bedrooms,
    floorplan:kit.rooms.revision});
  const before=X.sim_checksum(),seen=[];
  for(const room of plan.rooms.values()){
    const batches=kit.batches(room);
    if(!batches.length)continue;
    seen.push(room.id);
    if(room.id===10||room.id===11){
      assert.equal(bakers(room,batches),bakers(room,kit.batches(room)),'non-repeatable fittings');
      continue;
    }
    const panel=room.parts.find(p=>p.role==='wall'&&p.face==='+z'&&p.h>room.levels[1]);
    const landing=room.routes[0].at(-1);
    assert.equal(batches.reduce((n,b)=>n+b.count,0),counts.get(room.id));
    for(const {count,data:{position:p,bid}} of batches)for(let i=0;i<count;i++){
      const x=p[i*3],y=p[i*3+1],z=p[i*3+2];
      assert.equal(bid[i],panel.i+1,'lost breakable backing');
      assert(x>panel.x0&&x<panel.x1&&y>room.levels[1]+.75&&y<room.ceiling-.12);
      assert(z<=panel.z0+.00001&&z>panel.z0-.211);
      assert(Math.hypot(landing.x-x,landing.z-z)>.65,'crowded stair exit');
    }
  }
  assert.deepEqual(seen,bedrooms?[4,10,11,13]:[]);
  assert.equal(X.sim_checksum(),before);
}
console.log('Old Town upper returns,', ...counts.values(), 'vertices across eight native wall panels.');
