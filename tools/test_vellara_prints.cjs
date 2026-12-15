// Exercise the upstairs wall allocator and native panel ownership together.
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const THREE=require('./three-classic.cjs');
const file=p=>fs.readFileSync(path.join(__dirname,'../src',p));
const env=p=>String(file('environment/'+p+'.js')),game=String(file('game.js'));
const part=(a,b)=>game.slice(game.indexOf(a),game.indexOf(b,game.indexOf(a)));
const wasm=new WebAssembly.Module(file('assets/sim.wasm'));
const captions=[];
function canvasTex(w,h,paint){
  // Exercise both halves of the sheet without a browser.
  let depth=0;
  function noop(){}
  paint({fillText:text=>captions.push(text),fillRect:noop,save(){depth++},restore(){depth--},
    scale:noop,rotate:noop,translate:noop,ellipse:noop,arc:noop,beginPath:noop,stroke:noop,fill:noop,
    moveTo:noop,quadraticCurveTo:noop,bezierCurveTo:noop,lineTo:noop,
    rect:noop,clip:noop,strokeRect:noop,createLinearGradient:()=>({addColorStop:noop})},w,h);
  assert.equal(depth,0);
  return {w,h};
}

const api=new Function('THREE','canvasTex',[
  part('const COLC =','const SUN ='),part('const DUMMY =','const FLOWERS ='),
  ...['floorplan','owners','room-finish','vellara-landing','vellara-keepsakes','vellara-household',
    'vellara-limewash','vellara-damage','vellara-deliveries','vellara-herbarium-wall','vellara-vedute'].map(env),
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
     obstacles=[mark,art,...used,...s.dressing];
   };
   function occupied(room,s){
     BK=Object.fromEntries(['wood','valeTimber','plain','metal','vellaraRoomPrint'].map(k=>[k,new Batch()]));
     const {tables,items}=vellaraHousehold(room);
     vellaraRoomGallery(s,3,room);
     vellaraFurnishings(room,{},[s],tables,items);
     return obstacles;
   }
   function build(room,s){
     BK={metal:new Batch()};
     ferroAssembly(room,()=>{
       vellaraHerbariumWall(room,s);
       vellaraVedute(room,s);
     });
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
    if(!opts.bedrooms||s.level!==1||![12,13,14,15].includes(room.id)){
      assert(!api.build(room,s).length,'unexpected print in '+room.name);
      continue;
    }
    const east=room.id%2===1,plant=room.id<=13;
    const print=plant?'vellaraErbario':'vellaraVedute';
    const side=s.sides.find(a=>a.f.id===(east?'+x':plant?'-x':'+z'));
    const center=plant?-1.6:east?-.08:-1.62;
    const height=s.floor+(plant?(east?1.58:1.53):(east?2.56:1.78));
    const {f}=side,occupied=api.occupied(room,s),mark=occupied[0];
    const cx=f.cx+f.tx*center,cz=f.cz+f.tz*center;
    const wall=room.parts.find(p=>p.role==='wall'&&p.face===f.id&&height>=p.y0&&height<=p.h&&
      (f.nx?cz>p.z0&&cz<p.z1:cx>p.x0&&cx<p.x1));
    if(plant)assert.equal(mark.f,f);
    const cabinet=room.parts.find(p=>p.role==='cabinet'&&p.y0===s.floor);
    const batches=api.build(room,s);
    assert.deepEqual(batches.map(([k])=>k).sort(),['metal',print,'vellaraOak'].sort());
    let near=1,far=0,triangles=0;
    for(const [key,b] of batches){
      const {position:p,uv,normal,bid}=b.data;
      triangles+=b.used/3;
      for(let i=0;i<b.count;i++){
        const x=p[3*i],y=p[3*i+1],z=p[3*i+2];
        const a=(x-f.cx)*f.tx+(z-f.cz)*f.tz,d=(x-f.cx)*f.nx+(z-f.cz)*f.nz;
        near=Math.min(near,d);far=Math.max(far,d);
        assert.equal(bid[i],wall.i+1);
        assert((f.nx?z>wall.z0&&z<wall.z1:x>wall.x0&&x<wall.x1)&&y>wall.y0&&y<wall.h,'crosses a panel seam');
        assert(Math.abs(a-center)<(plant?.29:.693)&&y>s.floor+s.rail+.38&&y<s.top-.41);
        if(plant)assert(z<cabinet.z0-.39||z>cabinet.z1+.39,'crowding the cupboard lamp');
        if(east&&!plant)assert(y>s.floor+2.1,'stair clearance');
        for(const o of occupied)if(o?.f===f)
          assert(Math.abs(a-o.u)>o.w/2+(o===mark?.54:.23),'crowding a mark, fitting or shelf');
        assert(s.lamps.every(l=>l.run.f!==f||Math.abs(l.run.u-a)>.24));
        if(key===print){
          const u=plant?uv[i*2]*2-Number(east):uv[i*2];
          const v=plant?uv[i*2+1]:uv[i*2+1]*2-Number(!east);
          assert(u>.006&&u<.994&&v>.006&&v<.994,'atlas bleed');
          assert(normal[3*i]*f.nx+normal[3*i+2]*f.nz>.999,'print faces into wall');
          assert(Math.sign(u-.5)===Math.sign(a-center)||Math.abs(u-.5)<.01,'mirrored ink');
          assert(Math.sign(v-.5)===Math.sign(y-height)||Math.abs(v-.5)<.01,'inverted ink');
        }
      }
    }
    assert(triangles<750&&near>0&&near<.002&&far>.028&&far<(plant?.032:.046),'frame contact or budget');
    assert(!api.build({...room,map:1},s).length);
    assert(!api.build({...room,parts:room.parts.filter(p=>p!==wall)},s).length,'detached frame');
    const windows=room.windows.concat({face:f.id,u:-center,width:1,bottom:s.floor+1,top:s.top-.1});
    assert(!api.build(room,api.layout({...room,windows})[1]).length,'blocked opening');
    total++;
  }
  assert.equal(total,opts.bedrooms?4:0);
  assert.equal(sim.sim_checksum(),before);
}
assert.deepEqual(captions,['Lavanda','Giugno 1936','Olivo','Ottobre 1938',
  'IL VIADOTTO DELLA VALLE','Raccolta di vedute della costa','P. Neri inc.','Tav. IV',
  'IL PORTO DI VELLARA','Raccolta di vedute della costa','P. Neri inc.','Tav. VII']);
assert.deepEqual(api.MAT.vellaraErbario.map,{w:1024,h:1024});
assert.deepEqual(api.MAT.vellaraVedute.map,{w:1536,h:1536});
assert(api.MAT.vellaraErbario.roughness>.9&&api.MAT.vellaraVedute.roughness>.8);
console.log('Well Street and Little Square · four mounts, wall IDs, clearances, atlas orientation and bedless replays passed');
