// The merchant lights fit the actual bottle cases. Check both index paths
// against the standing simulation and the geometry used for the export.
'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const THREE=require('./three-classic.cjs');
const read=f=>fs.readFileSync(path.join(__dirname,'../src',f));
const env=f=>String(read('environment/'+f+'.js')),game=String(read('game.js'));
const part=(a,b)=>game.slice(game.indexOf(a),game.indexOf(b,game.indexOf(a)));
const wasm=new WebAssembly.Module(read('assets/sim.wasm'));
const api=new Function('THREE',[
  part('const COLC =','const SUN ='),part('const DUMMY =','const FLOWERS ='),
  ...['floorplan','owners','room-finish','vellara-cellar','vellara-stock','vellara-furnishings',
      'vellara-bench','vellara-receivers','vellara-bins','vellara-wash','vellara-washstand'].map(env),
  `const MAPID=0,LAMPS=[],MAT=new Proxy({},{get:()=>({})});
   function vellaraPatterns(){} function vellaraCounterMaterials(){}
   function vellaraOak(){}
   function freightMaterial(){} function oasisWaterSkin(){} function vellaraDuck(){}
   function vellaraEwer(){} function vellaraCantina(){}
   const MarketProduce={tray(){}},SalvoCloth={pattern(){}};
   function build(rooms,expanded){
     vellaraBench.begin();
     BK=new Proxy({},{get:(b,k)=>b[k]??=new Batch()});
     for(const room of rooms){
       const storey=vellaraRoomLayout(room)[0],wine=room.id<=5;
       ferroAssembly(room,()=>{
         vellaraRoomStairs(room,storey,"#315261");
         vellaraRoomGallery(storey,wine?0:3,room);
         const skip=new Set(room.parts.filter(p=>p.role==='cabinet'));
         vellaraFurnishings(room,{door:'#614e39'},[storey],skip,[],null,
           {room,trade:wine?'wine':'well',glass:'bottles',copper:'brass',glaze:'jar'});
       });
     }
     const group=new THREE.Group();
     for(const [key,b] of Object.entries(BK)){
       const m=b.mesh(new THREE.MeshBasicMaterial());
       if(!m)continue;
       m.name=key;
       if(expanded)m.geometry=m.geometry.toNonIndexed();
       group.add(m);
     }
     return group;
   }
   return {build,bench:vellaraBench,rooms:SalvoRooms};`
].join('\n'))(THREE);
function check(expanded){
  const X=new WebAssembly.Instance(wasm).exports;
  X.sim_set_map(0);X.sim_set_mode(0);X.sim_init(1123,0,1,1,30);
  const plan=api.rooms.install(X,{map:0,fracture:3,cascade:2,bedrooms:1,floorplan:api.rooms.revision});
  const rooms=[4,5,12,13].map(id=>plan.rooms.get(id));
  const before=X.sim_checksum();
  const group=api.build(rooms,expanded);
  const labels=group.getObjectByName('vellaraPaper').geometry.attributes;
  const dark=labels.color.array.slice();
  api.bench.finish(group);
  const lights=api.bench.emitters(group),update=api.bench.lighting(group);
  const bright=labels.color.array.slice();
  assert.equal(lights.length,4);
  assert.equal(new Set(lights.map(l=>l.support)).size,4);
  for(const [j,l] of lights.entries()){
    const room=rooms[j],wall=room.parts.find(p=>p.i===l.support);
    assert.equal(wall.role,'wall');
    assert.equal(wall.face,l.f.id);
    assert.equal(l.support,l.counter);
    assert(l.half>.5&&l.out<.34&&l.y-.05>2.02);
    const {position:p,bid}=group.getObjectByName('lamp').geometry.attributes;
    let extent=0,count=0;
    for(let i=0;i<bid.count;i++){
      if(bid.getX(i)!==l.support+1)continue;
      const x=p.getX(i)-l.f.cx,z=p.getZ(i)-l.f.cz;
      const depth=x*l.f.nx+z*l.f.nz;
      if(depth<.2)continue;
      assert(Math.hypot(p.getY(i)-l.y,depth-l.out)<.01701);
      extent=Math.max(extent,Math.abs(x*l.f.tx+z*l.f.tz-l.u));
      assert(p.getX(i)>=wall.x0-.35&&p.getX(i)<=wall.x1+.35);
      assert(p.getZ(i)>wall.z0&&p.getZ(i)<wall.z1);
      count++;
    }
    assert(count>16&&Math.abs(extent-l.half)<.00001);
    const affected=new Set();
    update(new Set([l.support]));
    for(let i=0;i<labels.bid.count;i++){
      const own=labels.bid.getX(i)===l.support+1;
      for(let k=i*3;k<i*3+3;k++){
        assert.equal(labels.color.array[k],own?dark[k]:bright[k]);
        assert(Number.isFinite(bright[k])&&bright[k]>=dark[k]&&bright[k]<=dark[k]*4.701+.0001);
      }
      if(own&&bright[i*3]>dark[i*3]*1.08)
        affected.add(Math.floor((labels.position.getY(i)-l.base)/l.step));
    }
    assert.equal(affected.size,j<2?3:2,'Unlit stock in '+room.name);
    update(new Set());
    assert.deepEqual(labels.color.array,bright);
  }
  assert.equal(before,X.sim_checksum());
  return lights;
}
module.exports=check(false);
check(true);
console.log('Wine and Well Street · four cornice lights, label exposure, wall release and reset passed.');
