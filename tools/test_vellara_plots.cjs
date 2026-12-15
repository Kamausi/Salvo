// Inspect reservations against native room bodies, existing floor dressing
// and the assembled low fittings. No canvas drawing or GPU uploads.
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const THREE=require('./three-classic.cjs');
const file=f=>fs.readFileSync(path.join(__dirname,'../src',f)),env=name=>file('environment/'+name+'.js').toString();
const wasm=new WebAssembly.Module(file('assets/sim.wasm')),game=file('game.js').toString();
function part(a,b){
  const i=game.indexOf(a),j=game.indexOf(b,i);
  assert(i>=0&&j>i,'missing game section '+a);
  return game.slice(i,j);
}
const api=new Function('THREE',[
  part('const COLC =','const SUN ='),part('const DUMMY =','const FLOWERS ='),
  ...['floorplan','owners','room-finish','vellara-damage','vellara-household','vellara-plots',
    'vellara-cellar','vellara-wash','vellara-washstand','vellara-stock','vellara-bins','vellara-sieves',
    'vellara-furnishings'].map(env),
  `const MAPID=0,LAMPS=[],MAT=new Proxy({},{get:()=>({})});
   const SHARED_MATS=new Set(),SHARED_TEX=new Set();
   function vellaraCounterMaterials(){} function oasisWaterSkin(){} function freightMaterial(){}
   function vellaraOak(){}
   function vellaraPatterns(){} function vellaraBakeware(){} function vellaraDuck(){} function vellaraEwer(){}
   const SalvoCloth={pattern(){}},MarketProduce={tray(){}};
   const bounds=[];
   BK=new Proxy({},{get:()=>({add(g,m){
     if(!g.boundingBox)g.computeBoundingBox();
     const b=g.boundingBox.clone().applyMatrix4(m);
     if(b.min.y<1.22&&b.max.y>.017)bounds.push(b);
   }})});
   function fittings(room,s){
     bounds.length=0;
     ferroAssembly(room,()=>{
       vellaraRoomStairs(room,s,"#315261");
       vellaraRoomGallery(s,VELLARA_PRINTS.findIndex(([key])=>room.name.includes(key)),room);
       // The counters and their contents start above every low crate.
       const counters=new Set(room.parts.filter(p=>p.role==='cabinet'));
       vellaraFurnishings(room,{door:'#614e39'},[s],counters);
       if(room.id===12||room.id===13)vellaraWashstand(room,s);
     });
     return bounds;
   }
   return {plans:SalvoRooms,layout:vellaraRoomLayout,house:vellaraHousehold,sites:vellaraDeliveryPlots,fittings};`
].join('\n'))(THREE);

// West-side survey in metres. A half-turn gives the east-side rectangles.
const survey={
  bench:  [4,-23.73,-23.43,26.93,28.15,1,0],
  empties:[4,-21.582,-20.298,28.23,28.55,0,-1],
  fruit:  [8,-19.77,-19.46,11.525,12.675,-1,0],
  trough: [10,-18.765,-18.46,-11.81,-10.59,-1,0],
  well:   [12,-16.78,-16.46,-26.365,-25.115,-1,0],
  rush:   [16,-11.54,-11.22,11.79,12.77,1,0]
};
const eps=1e-6;
const near=(x,y)=>assert(Math.abs(x-y)<eps,x+' != '+y);
function review(room,layout,items,plots,fit){
  const {box:b,thickness:t,stairZone}=room,prior=[];
  const fixtures=fit&&api.fittings(room,layout[0]);
  for(const {kind,f,base,riser,east} of plots){
    const [west,x0,x1,z0,z1,nx,nz]=survey[kind],label=room.name+' '+kind;
    assert.equal(room.id,west+Number(east));
    assert.equal(east,b.cx>0);
    near(base,room.levels[0]+.017);
    const sign=east?-1:1,w=nx?z1-z0:x1-x0,d=nx?x1-x0:z1-z0,h=kind==='bench'?1.20:.65;
    near(f.W,w);near(f.nx,sign*nx);near(f.nz,sign*nz);
    near(Math.sin(f.yaw),f.nx);near(Math.cos(f.yaw),f.nz);
    const transform=new THREE.Matrix4().makeRotationY(f.yaw).setPosition(f.cx,base,f.cz);
    const box=new THREE.Box3(new THREE.Vector3(-w/2,0,-d/2),new THREE.Vector3(w/2,h,d/2)).applyMatrix4(transform);
    const {min,max}=box;
    near(min.x,east?-x1:x0);near(max.x,east?-x0:x1);
    near(min.z,east?-z1:z0);near(max.z,east?-z0:z1);
    assert(min.x>b.x0+t&&max.x<b.x1-t&&min.z>b.z0+t&&max.z<b.z1-t,label+' outside tiles');
    assert(room.parts.includes(riser)&&riser.role==='step'&&riser.y0===room.levels[0]&&riser.i>=0,label+' tile key');
    const gap=p=>Math.hypot(Math.max(0,p.x0-max.x,min.x-p.x1),Math.max(0,p.z0-max.z,min.z-p.z1));
    if(kind!=='bench')near(gap(riser),kind==='empties'?.08:.09);
    assert(gap(stairZone)>=.08-eps,label+' flight');
    for(const p of room.parts)if(p.y0<max.y&&p.h>min.y)assert(gap(p)>0,label+' '+p.role);
    for(const p of items)if(!p.level)assert(gap(p)>0,label+' '+p.type);
    if(fit)assert(fixtures.length&&!fixtures.some(p=>box.intersectsBox(p)),label+' touches existing fittings');
    assert(!prior.some(p=>box.intersectsBox(p)),label+' overlaps another plot');
    prior.push(box);
    // Keep a player radius clear along the lines to the doors and first turn.
    const v=new THREE.Vector3();
    function approach(x,z){
      for(let i=0;i<=100;i++){
        v.set(x+(b.cx-x)*i/100,base,z+(b.cz-z)*i/100);
        assert(box.distanceToPoint(v)>.32,label+' narrows circulation');
      }
    }
    for(const p of room.routes.flat())if(p.y===room.levels[0]){
      assert(box.distanceToPoint(v.set(p.x,base,p.z))>=.6,label+' landing');
      approach(p.x,p.z);
    }
    for(const {f:g,bays} of layout[0].sides)for(const bay of bays){
      const front=(f.cx-g.cx)*g.nx+(f.cz-g.cz)*g.nz;
      const side=Math.abs((f.cx-g.cx)*g.tx+(f.cz-g.cz)*g.tz-bay.u);
      const dx=(max.x-min.x)/2,dz=(max.z-min.z)/2;
      assert(front-(g.nx?dx:dz)>=(bay.door?1.38:1.04)||side-(g.nx?dz:dx)>=bay.width/2+.29,label+' reveal');
      if(bay.door)approach(g.cx+bay.u*g.tx,g.cz+bay.u*g.tz);
    }
    // A rug brushing the very end of the footprint must veto this plot only.
    const rug={level:0,x0:max.x-.001,x1:max.x+.01,z0:min.z-.01,z1:min.z+.001};
    const free=api.sites(room,layout,items.concat(rug));
    assert(!free.some(p=>p.kind===kind)&&free.length===plots.length-1,label+' occupied seam');
    assert.equal(api.sites(room,layout,items.concat({...rug,level:1})).length,plots.length);
    const routes=[[{x:f.cx,z:f.cz,y:room.levels[0]},room.routes[0][1]]];
    assert(!api.sites({...room,routes},layout,items).some(p=>p.kind===kind),label+' turn guard');
    if(kind!=='bench'){
      // A wider flight changes the setback without changing the room centre.
      const parts=room.parts.map(p=>p.role!=='step'?p:{...p,
        x0:p.x0+Math.min(0,f.nx)*.02,x1:p.x1+Math.max(0,f.nx)*.02,
        z0:p.z0+Math.min(0,f.nz)*.02,z1:p.z1+Math.max(0,f.nz)*.02});
      const moved=api.sites({...room,parts},layout,items).find(p=>p.kind===kind);
      near(moved.f.cx,f.cx+f.nx*.02);near(moved.f.cz,f.cz+f.nz*.02);
    }
    const bay={u:0,width:100,door:true};
    const sides=layout[0].sides.map(s=>s.f.id===f.id?{...s,bays:[bay]}:s);
    assert(!api.sites(room,[{...layout[0],sides}],items).some(p=>p.kind===kind),label+' doorway guard');
  }
}

for(const opts of [{},{fracture:2,cascade:1},{fracture:3},{fracture:3,cascade:2,bedrooms:1}])
for(const mode of [0,15]){
  const sim=new WebAssembly.Instance(wasm).exports;
  sim.sim_set_map(0);sim.sim_set_mode(mode);sim.sim_set_rules(0);sim.sim_init(1123,0,1,1,10000);
  const plan=api.plans.install(sim,{map:0,floorplan:api.plans.revision,...opts});
  const boxes=()=>new Float32Array(sim.memory.buffer,sim.sim_boxes(),7*sim.sim_box_count());
  const before=boxes().slice(),sum=sim.sim_checksum();
  for(const room of plan.rooms.values()){
    const layout=api.layout(room),{items}=api.house(room);
    const plots=api.sites(room,layout,items);
    assert.deepEqual(plots.map(p=>p.kind),Object.keys(survey).filter(k=>survey[k][0]===(room.id&~1)));
    assert.deepEqual(api.sites(room,layout,items),plots);
    assert.equal(api.sites({...room,map:1},layout,items).length,0);
    assert.equal(api.sites(room,layout.slice(1),items).length,0);
    assert.equal(api.sites({...room,parts:room.parts.filter(p=>p.role!=='step')},layout,items).length,0);
    if(plots.length)review(room,layout,items,plots,mode===0);
  }
  assert.deepEqual(boxes(),before);
  assert.equal(sim.sim_checksum(),sum);
}
console.log('Old Town delivery plots passed on 10 shops, both playlists and four floor plans.');
