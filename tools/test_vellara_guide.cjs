// Each shaded lamp has a removable support and an independent bottle crate.
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const THREE=require('./three-classic.cjs');
const src=p=>fs.readFileSync(path.join(__dirname,'../src',p));
const game=String(src('game.js')),env=p=>String(src('environment/'+p+'.js'));
const part=(a,b)=>game.slice(game.indexOf(a),game.indexOf(b,game.indexOf(a)));
const sim=new WebAssembly.Module(src('assets/sim.wasm'));
const api=new Function('THREE',[
  part('const COLC =','const SUN ='),part('const DUMMY =','const FLOWERS ='),
  ...['floorplan','owners','room-finish','vellara-damage','vellara-household','vellara-plots',
    'vellara-bench','vellara-receivers'].map(env),
  `const MAPID=0,LAMPS=[];
   function build(room,expanded){
     vellaraBench.begin();
     const group=new THREE.Group(),items=vellaraHousehold(room).items,layout=vellaraRoomLayout(room);
     const plot=vellaraDeliveryPlots(room,layout,items).find(p=>p.kind==='well');
     const floor={feet:room.parts.filter(p=>p.role==="step"),lamps:[]};
     BK={metal:new Batch(),lamp:new Batch(),entryTiles:{vellaraRanges:[floor]}};
     ferroAssembly(room,()=>vellaraBench.guide(room,layout,items));
     if(!plot||!room.parts.some(p=>p.role==='step'&&p.i>=0)||!BK.lamp.count)
       return {plot,floor,group};
     for(const k of ['lamp','metal']){
       const m=BK[k].mesh(new THREE.MeshBasicMaterial());
       m.name=k;group.add(m);
     }
     // A lamp on one tread has to reach the adjacent masonry without
     // a hard vertical edge at the change of destruction owner.
     const second=room.parts.find(p=>p.role==="step"&&p.h>plot.riser.h&&
       Math.min(Math.abs(p.z0-plot.riser.z1),Math.abs(p.z1-plot.riser.z0))<.001);
     BK.masonry=new Batch();
     for(const p of [plot.riser,second]){
       const face=facesOf(p).find(f=>f.nx===plot.f.nx&&f.nz===plot.f.nz);
       ferroAssembly(room,()=>FerroOwners.withId(p.i+1,()=>fput("masonry",new THREE.PlaneGeometry(face.W,.84,10,20),
         face,0,.49,.003,"#a39871")));
     }
     const stone=BK.masonry.mesh(new THREE.MeshStandardMaterial());
     stone.name="masonry";group.add(stone);
     // Share a geometry with a second, unrelated use of the same stock.
     const goods=BK.bottles=new Batch();
     const putBottle=()=>fput("bottles",new THREE.CylinderGeometry(.11,.12,.42,16),
       plot.f,0,plot.base+.21,0,"#8a6932");
     putBottle();
     const start=goods.count,index=goods.used;
     putBottle();
     vellaraReceivers.tag(goods,room,items,start,index);
     const crate=goods.mesh(new THREE.MeshStandardMaterial());
     if(expanded)crate.geometry=crate.geometry.toNonIndexed();
     group.add(crate);
     vellaraReceivers.bind(group,goods,crate);
     return {plot,floor,group,crate};
   }
   return {rooms:SalvoRooms,bench:vellaraBench,receivers:vellaraReceivers,build};`
].join('\n'))(THREE);
const lights=[];
for(const mode of [0,15])for(const opts of [{},{fracture:2},{fracture:3,cascade:1},
    {fracture:3,cascade:2,bedrooms:1}]){
  const X=new WebAssembly.Instance(sim).exports;
  X.sim_set_map(0);X.sim_set_mode(mode);X.sim_init(1123,0,1,1,30);
  const plan=api.rooms.install(X,{map:0,floorplan:api.rooms.revision,...opts});
  const before=X.sim_checksum();
  for(const id of [8,12,13])for(const expanded of [false,true]){
    const room=plan.rooms.get(id),{group:g,plot,floor,crate}=api.build(room,expanded);
    const color=crate?.geometry.attributes.color,off=color?.array.slice();
    const stone=g.getObjectByName('masonry')?.geometry.attributes;
    const dim=stone?.color.array.slice();
    api.bench.finish(g,api.receivers);
    const lamps=api.bench.emitters(g);
    assert.equal(lamps.length,Number(id!==8&&plan.destructible));
    if(!lamps.length)continue;
    const [l]=lamps,p=room.parts.find(q=>q.i===l.support);
    assert(p.role==='step'&&p.h>plot.riser.h);
    assert(Math.min(Math.abs(p.z0-plot.riser.z1),Math.abs(p.z1-plot.riser.z0))<.001);
    assert.equal(l.counter,p.i);
    assert.equal(l.support,p.i);
    assert.equal(floor.lamps.length,1);
    assert.equal(floor.lamps[0].owner,p.i);
    for(const m of g.children){
      if(m===crate||m.name==='masonry')continue;
      const {bid,position:v}=m.geometry.attributes;
      for(let i=0;i<v.count;i++){
        const x=v.getX(i),y=v.getY(i),z=v.getZ(i);
        const d=(x-l.f.cx)*l.f.nx+(z-l.f.cz)*l.f.nz;
        assert.equal(bid.getX(i),p.i+1);
        assert(y>plot.base+.75&&y<plot.riser.h-.17&&z>p.z0+.01&&z<p.z1-.01);
        assert(d>=-.00001&&d<=.141,'outside lamp recess');
        for(const route of room.routes)for(const q of route)
          assert(Math.hypot(x-q.x,y-q.y,z-q.z)>.56);
      }
    }
    const bright=stone.color.array.slice(),idx=[];
    for(let i=0;i<stone.bid.count;i++)if(stone.bid.getX(i)===plot.riser.i+1)
      idx.push(bright[3*i]/dim[3*i]);
    assert(Math.max(...idx)>1.32&&Math.min(...idx)<1.10,'no falloff over adjacent riser');
    const on=color.array.slice(),half=off.length/2;
    assert.deepEqual(on.slice(0,half),off.slice(0,half),'unrelated batch range changed');
    assert(on.some((n,i)=>n>off[i]*1.27),'no light below guide');
    const update=api.bench.lighting(g);
    update(new Set([p.i-1]));assert.deepEqual(color.array,on);
    update(new Set([p.i]));assert.deepEqual(color.array,off);
    assert.deepEqual(stone.color.array,dim);
    update();assert.deepEqual(color.array,on);
    assert.deepEqual(stone.color.array,bright);
    if(opts.bedrooms&&!mode&&!expanded)lights.push(l);
  }
  assert.equal(before,X.sim_checksum());
}
module.exports=lights;
console.log('Well Street · two stair lamps, floor, bottle ranges, tread loss and replay passed');
