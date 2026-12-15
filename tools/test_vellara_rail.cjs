// Check the upper clock and linen shelf before and after Classic batching.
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
    'vellara-baggage','vellara-washshelf','vellara-regulator'].map(n=>String(read('environment/'+n+'.js'))),
  `const MAPID=0,LAMPS=[];
  function freightMaterial(){} function vellaraBottleMaterial(){}
  function batches(room){
    const {items}=vellaraHousehold(room),s=vellaraRoomLayout(room)[1];
    BK=Object.fromEntries(['metal','wood','plain','vellaraDuck','vellaraBottle','valeTimber','vellaraBoards']
      .map(m=>[m,new Batch()]));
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
  assert.deepEqual(seen,bedrooms?[4,13]:[]);
  assert.equal(X.sim_checksum(),before);
}
console.log('Old Town stair clock and linen shelf,',...counts.values(),'vertices, backed by two native wall panels.');
