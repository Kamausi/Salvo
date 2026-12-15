// Hanging silk and embroidery. Check the exposed wall interval, not just the centre pin.
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const THREE=require('./three-classic.cjs');
const file=p=>fs.readFileSync(path.join(__dirname,'../src',p));
const env=p=>String(file('environment/'+p+'.js')),game=String(file('game.js'));
const part=(a,b)=>game.slice(game.indexOf(a),game.indexOf(b,game.indexOf(a)));
const wasm=new WebAssembly.Module(file('assets/sim.wasm'));
let packed=0;
function canvasTex(w,h,paint){
  // Exercise both halves of the sheet without a browser.
  let depth=0;
  function noop(){}
  paint({fillRect:noop,strokeRect:noop,save(){depth++},restore(){depth--},arc:noop,
    scale:noop,rotate:noop,translate:noop,ellipse:noop,beginPath:noop,stroke:noop,fill:noop,
    moveTo:noop,quadraticCurveTo:noop,bezierCurveTo:noop,
    getImageData:()=>({data:new Uint8ClampedArray(w*h*4)}),putImageData:()=>packed++},w,h);
  assert.equal(depth,0);
  return {w,h};
}

const api=new Function('THREE','canvasTex',[
  part('const COLC =','const SUN ='),part('const DUMMY =','const FLOWERS ='),
  ...['floorplan','owners','room-finish','vellara-landing','vellara-keepsakes','vellara-household',
    'vellara-limewash','vellara-damage','vellara-deliveries','vellara-needlework'].map(env),
  env('freight').split('// The playable gantry')[0],
  // Keep the shelf and hanging positions, omitting unrelated shelf contents.
  env('vellara-furnishings').replace('return function vellaraFurnishings(',
    'fittings=()=>({shelves(){}});rafters=stairReturn=()=>{};return function vellaraFurnishings('),
  `const MAPID=0,LAMPS=[],MAT={},SHARED_MATS=new Set(),SHARED_TEX=new Set();
   const std=m=>m,loadSurfaceTexture=()=>new THREE.Texture();
   function vellaraPatterns(){} function vellaraCoatRail(){} function vellaraDresser(){}
   function vellaraKeyPress(){} function vellaraWallpaper(room){return room.parts.find(p=>p.role==='bed').face;}
   const landing=vellaraLandingArt;
   let obstacles;
   vellaraLandingArt=(room,s,covered,used,mark)=>{
     const art=landing(room,s,covered,used,mark);
     obstacles=[mark,art,...used,...s.dressing].filter(Boolean);
   };
   function occupied(room,s){
     BK=Object.fromEntries(['wood','valeTimber','plain','metal','vellaraRoomPrint'].map(k=>[k,new Batch()]));
     const {tables,items}=vellaraHousehold(room);
     vellaraRoomGallery(s,3,room);
     vellaraFurnishings(room,{},[s],tables,items);
     return obstacles;
   }
   function build(room,s){
     BK={metal:new Batch(),plain:new Batch(),valeTimber:new Batch()};
     ferroAssembly(room,()=>vellaraNeedlework(room,s));
     return Object.entries(BK).filter(([k,b])=>b.count);
   }
   return {rooms:SalvoRooms,layout:vellaraRoomLayout,occupied,build,MAT};`
].join('\n'))(THREE,canvasTex);

for(const mode of [0,15])for(const opts of [{},{fracture:2,cascade:1},{fracture:3,cascade:2},
    {fracture:3,cascade:2,bedrooms:1}]){
  const sim=new WebAssembly.Instance(wasm).exports;
  sim.sim_set_map(0);sim.sim_set_mode(mode);sim.sim_set_rules(0);sim.sim_init(1123,0,1,1,10000);
  const plan=api.rooms.install(sim,{map:0,floorplan:api.rooms.revision,...opts});
  const before=sim.sim_checksum();
  let total=0;
  for(const room of plan.rooms.values())for(const s of api.layout(room)){
    if(!opts.bedrooms||s.level!==1||![4,5,8,9].includes(room.id)){
      assert(!api.build(room,s).length,'unexpected hanging in '+room.name);
      continue;
    }
    const bed=room.parts.find(p=>p.role==='bed'&&p.y0===s.floor);
    const {f}=s.sides.find(side=>side.f.id===bed.face),east=room.id%2,fan=room.id>=8;
    const occupied=api.occupied(room,s);
    const batches=api.build(room,s);
    assert(batches.some(([k])=>k==='vellaraRicamo'));
    const walls=new Set();
    let near=1,far=0,triangles=0;
    for(const [key,b] of batches){
      const {position:p,uv,normal,bid}=b.data;
      triangles+=b.used/3;
      for(let i=0;i<b.count;i++){
        const x=p[3*i],y=p[3*i+1],z=p[3*i+2];
        const a=(x-f.cx)*f.tx+(z-f.cz)*f.tz,d=(x-f.cx)*f.nx+(z-f.cz)*f.nz;
        near=Math.min(near,d);far=Math.max(far,d);
        const parent=room.parts.find(w=>w.i+1===bid[i]);
        assert(parent&&parent.role==='wall'&&parent.face===bed.face);
        const along=f.nx?z>parent.z0&&z<parent.z1:x>parent.x0&&x<parent.x1;
        assert(along&&y>parent.y0&&y<parent.h);
        walls.add(parent);
        assert(y>s.floor+1.12&&y<s.top-.26);
        for(const o of occupied)if(o.f===f)
          assert(Math.abs(a-o.u)>o.w/2+.18,'crowding a painting, fitting or shelf');
        assert(s.lamps.every(l=>l.run.f!==f||Math.hypot(l.run.u-a,l.y-y)>.22));
        assert(Number.isFinite(normal[3*i]+normal[3*i+1]+normal[3*i+2]));
        if(key==='vellaraRicamo'){
          const u=uv[i*2]-.5*east,v=uv[i*2+1];
          assert(u>.003&&u<.497&&v<.99&&v>.003,'silk atlas bleed');
          assert(fan?v>.71:v<.705);
          const dx=a-(fan?.66:east?.167:.213);
          assert(Math.sign(u-.25)===Math.sign(dx)||Math.abs(dx)<.001);
        }
      }
    }
    assert.equal(walls.size,1);
    assert(near>.005&&near<.0066&&far<.075&&triangles<7200);
    assert(!api.build({...room,map:1},s).length);
    assert(!api.build({...room,parts:room.parts.filter(p=>!walls.has(p))},s).length);
    total++;
  }
  assert.equal(total,opts.bedrooms?4:0);
  assert.equal(sim.sim_checksum(),before);
}
assert.equal(packed,1);
assert.deepEqual(api.MAT.vellaraRicamo.map,{w:1536,h:1536});
console.log('Wine Street and Market · wall ownership, lamps, headboards, orientation and replay clearance passed');
