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
  ...['floorplan','owners','vellara-keepsakes','room-finish','vellara-gallery','vellara-damage'].map(env),
  env('vellara-furnishings').split('  return function vellaraFurnishings(')[0]+'return {wallSpace};})();',
  `const MAPID=0,LAMPS=[],MAT={},SHARED_MATS=new Set();
   const std=m=>m,loadSurfaceTexture=()=>({});
   function oasisWaterSkin(){} function mixHex(){}
   vellaraTowerWash=()=>{};function vellaraBellBoard(){} function vellaraTides(){} function vellaraCoil(){}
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
   ({build,rooms:SalvoRooms,lights:vellaraRoomLights,lampMeshes,fittings,wear:vellaraWearSites})`
].join('\n'),{THREE});

function checkSconce(X,rows,room,lamp,panels){
  const {run:{f,u},y,glass}=lamp,{metal,lamp:shade}=kit.lampMeshes.get(lamp);
  assert(metal.count&&shade.count);
  const id=metal.data.bid[0],k=(id-1)*7,eps=1e-5;
  assert(room.parts.some(p=>p.i+1===id&&p.role==='wall'&&p.face===f.id)&&X.sim_box_hp(id-1)>0,
    'Sconce must belong to a live wall on the same face');
  panels.add(id);
  let bottom=0,middle=0,top=0;
  for(const b of [metal,shade]){
    let near=Infinity,far=-Infinity;
    for(let i=0;i<b.count;i++){
      const j=3*i,p=b.data.position,dx=p[j]-f.cx,dz=p[j+2]-f.cz,h=p[j+1];
      const width=Math.abs(dx*f.tx+dz*f.tz-u),d=dx*f.nx+dz*f.nz;
      assert.equal(b.data.bid[i],id,'Sconce crosses panel owners');
      assert(d>=-eps&&d<.06&&width<.073&&Math.abs(h-y)<.173,'Sconce beyond landing allowance');
      near=Math.min(near,d);far=Math.max(far,d);
      // Project the whole fitting onto its native panel, including the unwired opposite wall.
      const x=p[j]-d*f.nx,z=p[j+2]-d*f.nz;
      assert(x>=rows[k]-eps&&x<=rows[k+3]+eps&&z>=rows[k+2]-eps&&z<=rows[k+5]+eps&&
        h>=rows[k+1]-eps&&h<=rows[k+4]+eps,'Sconce over an opening');
      if(b===shade){
        if(h-y<-.07)bottom=Math.max(bottom,width);
        else if(h-y>.07)top=Math.max(top,width);
        else middle=Math.max(middle,width);
      }
    }
    if(b===metal)assert(near<eps,'Floating wall plate');
    else assert(near>.01&&far>.051,'Glass must enclose the light centre');
  }
  // Measure the silhouettes, so a flag alone cannot pass both variants.
  assert(top>.04&&bottom>.04);
  if(glass===1)assert(top>bottom+.008,'Fluted glass must widen at the rim');
  else assert(Math.abs(top-bottom)<eps&&middle>top+.006,'Oval must bulge symmetrically');
}

function checkFeed(pipe,plate,high){
  // Trace back down the actual conduit axis to the underside of the fitting.
  const end=new THREE.Box3(),v=new THREE.Vector3();
  for(let i=0;i<pipe.count;i++){
    v.fromArray(pipe.data.position,3*i);
    if(Math.abs(v.y-high)<1e-5)end.expandByPoint(v);
  }
  assert(!end.isEmpty());
  const ray=new THREE.Ray(end.getCenter(new THREE.Vector3()),new THREE.Vector3(0,-1,0));
  const tri=new THREE.Triangle(),p=new THREE.BufferAttribute(plate.data.position,3),idx=plate.indices;
  for(let i=0;i<plate.used;i+=3){
    tri.setFromAttributeAndIndices(p,idx[i],idx[i+1],idx[i+2]);
    if(ray.intersectTriangle(tri.a,tri.b,tri.c,false,v)&&high-v.y>.002&&high-v.y<.012)return;
  }
  assert.fail('Conduit misses the bottom of the light fitting');
}

const current=kit.rooms.fractureVersion(0);
for(const [fracture,cascade,bedrooms] of [[],[2,1],[current,1],[current,2],[current,2,1]]){
  const X=new WebAssembly.Instance(sim).exports;
  X.sim_set_map(0);X.sim_set_mode(0);X.sim_init(1123,0,1,1,30);
  const plan=kit.rooms.install(X,{map:0,fracture,cascade,bedrooms,floorplan:kit.rooms.revision});
  const rows=new Float32Array(X.memory.buffer,X.sim_boxes(),7*X.sim_box_count());
  const before=X.sim_checksum(),ids=[],panels=new Set(),styles=[0,0];
  let wired=0;
  for(const room of plan.rooms.values()){
    const anchors=kit.lights(room);
    for(const s of kit.build(room)){
      const bedroom=s.level===1&&room.parts.some(p=>p.role==='bed');
      for(const lamp of s.lamps){
        assert.equal(lamp.glass,bedroom?1+room.id%2:undefined);
        if(!bedroom)continue;
        checkSconce(X,rows,room,lamp,panels);
        styles[lamp.glass-1]++;
      }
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
      checkFeed(batches.metal,light.metal,high);
      if(lamp.glass)wired++;
      ids.push([room.id,s.level,f.id]);
    }
    assert.deepEqual(kit.lights(room),anchors);
  }
  assert.equal(X.sim_checksum(),before);
  assert.deepEqual(styles,bedrooms?[17,17]:[0,0]);
  assert.equal(panels.size,bedrooms?34:0);
  assert.equal(wired,bedrooms?14:0);
  assert.equal(ids.length,bedrooms?20:18);
  assert.equal(ids.filter(([,level])=>level===0).length,6);
  console.log('Old Town',fracture??'static','cascade',cascade??'off',ids.length,'switches on supported lamp panels, with open passages,',panels.size,'bedroom sconces');
}
