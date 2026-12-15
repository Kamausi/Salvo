// Probe the real wall batches, above the wash set and below the wall light.
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const THREE=require('./three-classic.cjs');
const file=p=>fs.readFileSync(path.join(__dirname,'../src',p));
const env=p=>String(file('environment/'+p+'.js')),game=String(file('game.js'));
const part=(a,b)=>game.slice(game.indexOf(a),game.indexOf(b,game.indexOf(a)));
const wasm=new WebAssembly.Module(file('assets/sim.wasm'));
const api=new Function('THREE',[
  part('const COLC =','const SUN ='),part('const DUMMY =','const FLOWERS ='),
  ...['floorplan','owners','room-finish','vellara-landing','vellara-keepsakes','vellara-household',
    'vellara-limewash','vellara-damage','vellara-deliveries','vellara-dresser',
    'vellara-tides','vellara-barometer'].map(env),
  env('freight').split('// The playable gantry')[0],
  // Exercise shelf, rail, lamp and mark placement without filling the shelves.
  env('vellara-furnishings').replace('return function vellaraFurnishings(',
    'fittings=()=>({shelves(){}});rafters=stairReturn=()=>{};return function vellaraFurnishings('),
  `const MAPID=0,LAMPS=[],MAT={},SHARED_MATS=new Set(),SHARED_TEX=new Set(),RELIEF_OF=new WeakMap();
   const std=m=>m,loadSurfaceTexture=()=>new THREE.Texture(),canvasTex=(w,h,paint)=>({w,h,paint});
   function vellaraPatterns(){} function vellaraCoatRail(){} function vellaraDuck(){}
   function vellaraCounterMaterials(){} function vellaraBottleMaterial(){return 'vellaraBottle';}
   function vellaraWashMaterial(){return 'vellaraMajolica';}
   function vellaraWallpaper(room){return room.parts.find(p=>p.role==='bed').face;}
   const landing=vellaraLandingArt;
   let occupied;
   vellaraLandingArt=(room,s,covered,used,mark)=>{
     const art=landing(room,s,covered,used,mark);
     occupied=[mark,art,...used,...s.dressing];
   };
   function fixtures(room,s){
     BK=Object.fromEntries(['wood','valeTimber','plain','metal','vellaraRoomPrint','ewerBrass',
       'ewerMarble','vellaraBottle','vellaraMajolica','lamp'].map(k=>[k,new Batch()]));
     const {tables,items}=vellaraHousehold(room);
     ferroAssembly(room,()=>{
       vellaraRoomGallery(s,3,room);
       for(const lamp of s.lamps)vellaraBedroomSconce(lamp);
       for(const lamp of s.lamps)if(vellaraSwitch(room,s,lamp))break;
       vellaraFurnishings(room,{},[s],tables,items);
     });
     return {occupied,brass:BK.ewerBrass,sconce:BK.lamp};
   }
   function build(room,s){
     BK={plain:new Batch()};
     ferroAssembly(room,()=>vellaraBarometer(room,s));
     return Object.fromEntries(Object.entries(BK).filter(([k,b])=>b.count));
   }
   return {rooms:SalvoRooms,layout:vellaraRoomLayout,fixtures,build,MAT,dial:vellaraTidePrint};`
].join('\n'))(THREE);

const oak='vellaraOak',brass='vellaraClockwork',plate='vellaraTidePaper';
function check(room,s){
  const east=room.id===21,{occupied,brass:lamp,sconce}=api.fixtures(room,s);
  const {wall,f}=occupied[0];
  assert.equal(f.id,east?'-x':'+x');
  const batches=api.build(room,s);
  assert.deepEqual(Object.keys(batches).sort(),['plain',brass,oak,plate]);
  const center=new THREE.Vector3().fromArray(batches[plate].data.position);
  const at=(u,h,d)=>new THREE.Vector3(center.x+f.nx*d*.001,center.y+h*.001,center.z+f.tz*u*.001);
  const bounds=b=>new THREE.Box3().setFromArray(b.data.position.subarray(0,3*b.count));
  const low=bounds(lamp).max.y,high=bounds(sconce).min.y;
  const meshes=[];
  let triangles=0;
  for(const [key,b] of Object.entries(batches)){
    const {position:p,normal:n,uv,bid}=b.data;
    triangles+=b.used/3;
    const box=bounds(b);
    assert(box.min.y>low+.12&&box.max.y<high-.18,'lamp clearance');
    assert(box.min.z>wall.z0&&box.max.z<wall.z1&&box.min.y>wall.y0&&box.max.y<wall.h);
    for(let i=0;i<b.count;i++){
      const x=p[3*i],y=p[3*i+1],z=p[3*i+2];
      const a=(z-f.cz)*f.tz,d=(x-f.cx)*f.nx;
      assert.equal(bid[i],wall.i+1,key+' detached from the wall');
      assert(d>.0009&&d<.092&&a>-.54&&a<.13,'outside the dresser bay');
      assert(Math.abs(1-Math.hypot(n[3*i],n[3*i+1],n[3*i+2]))<.001,key+' bad normal');
      if(key===brass)assert(Math.abs(uv[2*i])<=2&&Math.abs(uv[2*i+1])<=1,'unscaled tooling pass');
      for(const o of occupied)if(o.f===f)
        assert(Math.abs(a-o.u)>o.w/2+.43,'covered old picture mark or fixture');
      if(key===plate){
        // Relate the millimetres on the actual dial to the 688 px print.
        assert(n[3*i]*f.nx>.999);
        const dx=(z-center.z)*f.tz,dy=y-center.y;
        assert(Math.abs(2048*uv[2*i]-1696-dx*688/.294)<.01,'mirrored dial or wrong print');
        assert(Math.abs(1024*uv[2*i+1]-672-dy*688/.294)<.01,'rotated print');
      }
    }
    const mesh=b.mesh(new THREE.MeshBasicMaterial());
    mesh.name=key;
    meshes.push(mesh);
  }
  // Cast inward from the front. Check the raised hands, bezel, recessed
  // print and the column crossing the enamel scale on the correct side.
  function surface(u,h,key,out){
    const ray=new THREE.Raycaster(at(u,h,90),new THREE.Vector3(-f.nx,0,0),0,.16);
    const hit=ray.intersectObjects(meshes)[0];
    assert(hit&&hit.object.name===key&&Math.abs(156-1000*hit.distance-out)<.12,
      room.id+' expected '+key+' at '+[u,h,out]);
  }
  surface(0,-93,plate,66);
  surface(0,-156,brass,85);
  surface(0,-190,oak,36);
  for(const [a,m,d] of [[6*Math.PI/56,'plain',72],[east?.87:-.68,brass,78]])
    surface(82*Math.sin(a),82*Math.cos(a),m,d);
  const stem=east?-244:244;
  surface(stem-18,33,'plain',49);
  surface(stem+4,0,'plain',58.25);
  surface(stem+4,63,'plain',57.25);
  assert(triangles<5600,'geometry budget');
  assert(!api.build({...room,map:1},s)[plate]);
  assert(!api.build({...room,parts:room.parts.filter(p=>p!==wall)},s)[plate],'missing wall');
  const windows=room.windows.concat({face:f.id,u:.2,width:1,bottom:s.floor+1,top:s.top-.1});
  assert(!api.build(room,api.layout({...room,windows})[1])[plate],'blocked opening');
  return triangles;
}
for(const mode of [0,15])for(const opts of [{},{fracture:2,cascade:1},{fracture:3,cascade:1},
    {fracture:3,cascade:2},{fracture:3,cascade:2,bedrooms:1}]){
  const sim=new WebAssembly.Instance(wasm).exports;
  sim.sim_set_map(0);sim.sim_set_mode(mode);sim.sim_set_rules(0);sim.sim_init(1123,0,1,1,10000);
  const plan=api.rooms.install(sim,{map:0,floorplan:api.rooms.revision,...opts});
  const before=sim.sim_checksum(),drawn=[];
  for(const room of plan.rooms.values())for(const s of api.layout(room)){
    if(opts.bedrooms&&s.level===1&&[20,21].includes(room.id))drawn.push(check(room,s));
    else assert.deepEqual(api.build(room,s),{});
  }
  assert.equal(drawn.length,opts.bedrooms?2:0);
  if(drawn.length)console.log('Barometers ·',drawn.join(' and '),'triangles · native supports, clearances and dial details passed');
  assert.equal(sim.sim_checksum(),before);
}
assert.deepEqual(api.MAT[plate].map,{w:2048,h:1024,paint:api.dial});
