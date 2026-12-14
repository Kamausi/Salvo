// Check native wall ownership and clearance in the real Classic batches.
'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const THREE=require('./three-classic.cjs');
const read=file=>fs.readFileSync(path.join(__dirname,'../src',file));
const game=read('game.js').toString(),sim=new WebAssembly.Module(read('assets/sim.wasm'));
const part=(a,b)=>game.slice(game.indexOf(a),game.indexOf(b,game.indexOf(a)));
const env=n=>read('environment/'+n+'.js').toString();
const kit=vm.runInNewContext([
  part('const COLC =','const SUN ='),part('const DUMMY =','const FLOWERS ='),
  ...['floorplan','owners','vellara-keepsakes','room-finish','vellara-damage'].map(env),
  env('vellara-furnishings').split('  return function vellaraFurnishings(')[0]+'return {wallSpace};})();',
  `const MAPID=0,LAMPS=[],MAT={},SHARED_MATS=new Set();
   const std=m=>m,loadSurfaceTexture=()=>({});
   function oasisWaterSkin(){} function mixHex(){}
   function vellaraWallWear(){} function vellaraWainscot(){} function vellaraRoomDoor(){}
   function vellaraRoomWindow(){} function vellaraRoomStairs(){} function vellaraRosette(){}
   const lampMeshes=new WeakMap(),fittings=new WeakMap();
   const opal=vellaraOpalLamp,control=vellaraSwitch;
   vellaraOpalLamp=lamp=>{
     const saved=BK;
     BK={metal:new Batch(),lamp:new Batch()};
     opal(lamp);
     lampMeshes.set(lamp,BK);
     BK=saved;
   };
   vellaraSwitch=(room,s,lamp)=>{
     const saved=BK;
     BK={metal:new Batch(),plain:new Batch()};
     const wall=control(room,s,lamp);
     if(wall){
       if(fittings.has(s))throw Error('Duplicate control on same floor');
       fittings.set(s,{lamp,wall,batches:BK,light:lampMeshes.get(lamp),slots:vellaraFurnishings.wallSpace(s)});
     }else if(BK.metal.count||BK.plain.count)throw Error('Partial fixture');
     BK=saved;
     return wall;
   };
   function build(room){
     BK={valeTimber:new Batch(),wood:new Batch(),metal:new Batch(),plain:new Batch(),vellaraRoomPrint:new Batch()};
     let layout;
     ferroAssembly(room,()=>{layout=vellaraRoomFinish(room,{});});
     return layout;
   }
   ({build,rooms:SalvoRooms,lights:vellaraRoomLights,fittings,wear:vellaraWearSites})`
].join('\n'),{THREE});

const current=kit.rooms.fractureVersion(0);
for(const [fracture,cascade] of [[],[2,1],[current,1],[current,2]]){
  const X=new WebAssembly.Instance(sim).exports;
  X.sim_set_map(0);X.sim_set_mode(0);X.sim_init(1123,0,1,1,30);
  const plan=kit.rooms.install(X,{map:0,fracture,cascade,floorplan:kit.rooms.revision});
  const before=X.sim_checksum(),ids=[];
  for(const room of plan.rooms.values()){
    const anchors=kit.lights(room);
    for(const s of kit.build(room)){
      const result=kit.fittings.get(s);
      if(!result)continue;
      const {lamp,wall,batches,light,slots}=result;
      const {run:{f,u},y}=lamp;
      assert(!lamp.rosette&&room.edge&&room.levels.length===2);
      assert.equal(wall.face,f.id);
      assert.equal(wall.role,'wall');
      assert(s.dressing.every(p=>p.f!==f||Math.abs(p.u-u)>p.w/2+.09));
      assert(slots.every(p=>p.f!==f||Math.abs(p.u-u)>p.w/2+.15));
      const side=s.sides.find(p=>p.f===f);
      assert(side.bays.every(d=>Math.abs(u-d.u)>d.width/2+.3));
      assert(side.bays.every(d=>d.labelU===undefined||Math.abs(u-d.labelU)>.48));
      if(side.stairEdge&&side.stairEdge.depth<.45)
        assert(Math.abs(u-side.stairEdge.u)>side.stairEdge.half+.15);
      assert(!kit.wear(room,side,s).some(p=>Math.abs(p.u-u)<p.w/2+.052),'damaged wall '+room.id);
      const owner=plan.destructible?wall.i+1:0;
      for(const b of [light.lamp,light.metal])for(let i=0;i<b.count;i++)assert.equal(b.data.bid[i],owner);
      let low=Infinity,high=-Infinity,front=0;
      for(const b of [batches.metal,batches.plain]){
        assert(b.count>0);
        for(let i=0;i<b.count;i++){
          const j=i*3,p=b.data.position,dx=p[j]-f.cx,dz=p[j+2]-f.cz,h=p[j+1];
          const a=dx*f.tx+dz*f.tz,d=dx*f.nx+dz*f.nz;
          assert.equal(b.data.bid[i],owner,'detached wall fitting');
          assert(Math.abs(a-u)<.053&&d>=-.00001&&d<.06);
          assert(h>s.floor+s.rail+.12&&h>wall.y0&&h<wall.h);
          low=Math.min(low,h);high=Math.max(high,h);front=Math.max(front,d);
        }
      }
      assert(low-s.floor>1.23&&low-s.floor<1.26&&front>.055);
      assert(high>y-.172&&high<y-.16,'pipe must reach inside the bottom cap');
      ids.push([room.id,s.level,f.id]);
    }
    assert.deepEqual(kit.lights(room),anchors);
  }
  assert.equal(X.sim_checksum(),before);
  assert.equal(ids.length,18);
  assert.equal(ids.filter(([,level])=>level===0).length,6);
  console.log('Old Town',fracture??'static','cascade',cascade??'off',ids.length,'switches on supported lamp panels, with open passages');
}
