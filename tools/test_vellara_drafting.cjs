// Market Street. Use the native walls and existing furnishing allocator
// to verify both pinned sheets in relation to the old picture marks.
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const THREE=require('./three-classic.cjs');
const file=p=>fs.readFileSync(path.join(__dirname,'../src',p));
const env=p=>String(file('environment/'+p+'.js')),game=String(file('game.js'));
const part=(a,b)=>game.slice(game.indexOf(a),game.indexOf(b,game.indexOf(a)));
const wasm=new WebAssembly.Module(file('assets/sim.wasm'));
const captions=[];
function canvasTex(w,h,paint){
  let depth=0;
  function noop(){}
  const pixels=()=>({data:new Uint8ClampedArray(4*w*h)});
  paint({fillText:text=>captions.push(text),fillRect:noop,save(){depth++},restore(){depth--},
    scale:noop,rotate:noop,translate:noop,ellipse:noop,beginPath:noop,stroke:noop,fill:noop,
    moveTo:noop,quadraticCurveTo:noop,bezierCurveTo:noop,lineTo:noop,closePath:noop,clip:noop,
    setLineDash:noop,strokeRect:noop,getImageData:pixels,createImageData:pixels,putImageData:noop},w,h);
  assert.equal(depth,0);
  return {w,h};
}
const api=new Function('THREE','canvasTex',[
  part('const COLC =','const SUN ='),part('const DUMMY =','const FLOWERS ='),
  ...['floorplan','owners','room-finish','vellara-landing','vellara-keepsakes','vellara-household',
    'vellara-limewash','vellara-damage','vellara-patterns','vellara-drafting','vellara-mount-light'].map(env),
  env('freight').split('// The playable gantry')[0],
  // Include the actual shelf, damask and sign, omitting loose contents.
  env('vellara-furnishings').replace('return function vellaraFurnishings(',
    'fittings=()=>({shelves(){}});rafters=stairReturn=()=>{};return function vellaraFurnishings('),
  `const MAPID=0,LAMPS=[],MAT={},SHARED_MATS=new Set(),SHARED_TEX=new Set(),RELIEF_OF=new WeakMap();
   const std=m=>m,loadSurfaceTexture=()=>new THREE.Texture();
   function vellaraCoatRail(){} function vellaraDresser(){} function vellaraKeyPress(){}
   function vellaraWallpaper(room){return room.parts.find(p=>p.role==='bed').face;}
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
     return {obstacles,bolts:BK.vellaraDamask};
   }
   function build(room,s){
     BK={metal:new Batch()};
     ferroAssembly(room,()=>vellaraDrafting(room,s));
     return Object.fromEntries(Object.entries(BK).filter(([k,b])=>b.count));
   }
   return {rooms:SalvoRooms,layout:vellaraRoomLayout,occupied,build,MAT,bake:vellaraMountLight.bake};`
].join('\n'))(THREE,canvasTex);

// Test the two layered surfaces as built, including interpolation across
// the paper triangles. A vertex of the curled slip must never go through
// a coarse paper fold, or float above the single brass tack.
function layers(sheet,sample,metal,face){
  const ray=new THREE.Raycaster(),into=new THREE.Vector3(0,0,-face.nz);
  const vertex=(g,i)=>new THREE.Vector3().fromBufferAttribute(g.attributes.position,i);
  const pins=[];
  for(let i=0;i<metal.geometry.attributes.position.count;i++){
    const v=vertex(metal.geometry,i);
    if(Math.abs(v.z-face.cz)<1e-5&&!pins.some(p=>p.distanceTo(v)<.004))pins.push(v);
  }
  assert.equal(pins.length,3,'two wall tacks and one swatch fastener');
  let least=Infinity,most=0;
  for(let i=0;i<sample.geometry.attributes.position.count;i++){
    const spot=vertex(sample.geometry,i);
    ray.set(spot.clone().addScaledVector(into,-.1),into);
    const hit=ray.intersectObject(sheet,false)[0];
    assert(hit,'swatch extends off the leaf');
    least=Math.min(least,hit.distance-.1);most=Math.max(most,hit.distance-.1);
  }
  assert(least>.0005&&most<.021,'cloth to paper clearance '+least+' to '+most);
  // A crease can clip the sample between vertices. Cast along the
  // overlapping edges of both meshes, including the pinked hems.
  for(const [a,b] of [[sample,sheet],[sheet,sample]]){
    const {geometry:g}=a,box=new THREE.Box3().setFromObject(b);
    for(let i=0;i<g.index.count;i++){
      const p=vertex(g,g.index.getX(i)),q=vertex(g,g.index.getX(i%3===2?i-2:i+1));
      if(!box.intersectsBox(new THREE.Box3().setFromPoints([p,q])))continue;
      ray.set(p,q.clone().sub(p).normalize());
      ray.far=p.distanceTo(q);
      assert.equal(ray.intersectObject(b,false).length,0,'cloth intersects a crease');
    }
  }
  ray.far=Infinity;
  let covered=0;
  for(const pin of pins){
    ray.set(pin.clone().addScaledVector(into,-.1),into);
    const paper=ray.intersectObject(sheet,false)[0],cloth=ray.intersectObject(sample,false)[0];
    assert(paper,'fastener missed paper');
    const front=ray.intersectObject(metal,false)[0];
    assert(front&&front.distance<(cloth??paper).distance,'fastener buried beneath sheet');
    if(cloth){
      assert(paper.distance-cloth.distance<.003,'sample lifts off its tack');
      covered++;
    }else assert(paper.distance>.097,'sheet lifts off its pins');
  }
  assert.equal(covered,1,'sample tack missed the cloth');
}

function check(room,s){
  const east=room.id===17,{obstacles,bolts}=api.occupied(room,s);
  const {f}=obstacles[0],cx=f.cx-(east?.49:1.91)*f.tx;
  const owner=room.parts.find(p=>p.role==='wall'&&p.face===f.id&&
    p.x0<cx&&p.x1>cx&&p.y0<s.floor+1&&p.h>s.floor+2);
  assert.equal(f.id,east?'-z':'+z');
  assert(bolts?.count>0&&owner.face===f.id);
  const batches=api.build(room,s);
  assert.deepEqual(Object.keys(batches).sort(),['metal','vellaraCartamodelli','vellaraDamask']);
  let triangles=0;
  const meshes={};
  for(const [key,b] of Object.entries(batches)){
    const {position:p,uv,normal,bid}=b.data;
    triangles+=b.used/3;
    meshes[key]=b.mesh(new THREE.MeshBasicMaterial({side:THREE.DoubleSide}));
    for(let i=0;i<b.count;i++){
      const x=p[3*i],y=p[3*i+1],z=p[3*i+2];
      const a=(x-f.cx)*f.tx,d=(z-f.cz)*f.nz;
      assert.equal(bid[i],owner.i+1);
      assert(x>owner.x0&&x<owner.x1&&y>owner.y0&&y<owner.h,'crosses a panel seam');
      assert(y>s.floor+s.rail+.19&&y<s.top-.21&&d>-.00001&&d<.036,'clearance');
      for(const o of obstacles)if(o.f===f)
        assert(Math.abs(a-o.u)>o.w/2+.025,'crowds a mark, fitting or shelf');
      assert(s.lamps.every(l=>l.run.f!==f||Math.abs(l.run.u-a)>.19));
      if(key==='metal')continue;
      assert(normal[3*i+2]*f.nz>.42,'inverted sheet');
      const u=uv[2*i],v=uv[2*i+1];
      if(key==='vellaraDamask'){
        assert(Math.abs(u-(east?.25:.75))<.06&&Math.abs(v-.75)<.06,'wrong bolt');
      }else{
        const t=2*u-Number(east);
        assert(t>.014&&t<.986&&v>.01&&v<.99,'print atlas bleed');
        if(Math.abs(t-.5)>.02)assert(Math.sign(t-.5)===Math.sign(a+(east?.49:1.91)));
        if(Math.abs(v-.5)>.02)assert(Math.sign(v-.5)===Math.sign(y-s.floor-(east?1.56:1.662)));
      }
    }
  }
  assert(triangles<3300);
  layers(meshes.vellaraCartamodelli,meshes.vellaraDamask,meshes.metal,f);
  const panel=new THREE.PlaneGeometry(owner.x1-owner.x0,owner.h-owner.y0)
    .rotateY(f.yaw).translate((owner.x0+owner.x1)/2,(owner.y0+owner.h)/2,f.cz);
  panel.setAttribute('bid',new THREE.Float32BufferAttribute(Array(4).fill(owner.i+1),1));
  const shadow=api.bake(panel,Object.values(meshes),512);
  assert(shadow.count===1&&shadow.data.some(x=>x>10),'missing turned edge contact');
  assert(!Object.keys(api.build({...room,map:1},s)).length);
  assert(!Object.keys(api.build({...room,parts:room.parts.filter(p=>p!==owner)},s)).length,'floating plate');
  const windows=room.windows.concat({face:f.id,u:east?.49:1.91,width:1,bottom:s.floor+1,top:s.top-.1});
  assert(!Object.keys(api.build(room,api.layout({...room,windows})[1])).length,'blocked opening');
}
for(const mode of [0,15])for(const opts of [{},{fracture:2,cascade:1},{fracture:3,cascade:2},
    {fracture:3,cascade:2,bedrooms:1}]){
  const sim=new WebAssembly.Instance(wasm).exports;
  sim.sim_set_map(0);sim.sim_set_mode(mode);sim.sim_set_rules(0);sim.sim_init(1123,0,1,1,10000);
  const plan=api.rooms.install(sim,{map:0,floorplan:api.rooms.revision,...opts});
  const before=sim.sim_checksum();
  let total=0;
  for(const room of plan.rooms.values())for(const s of api.layout(room)){
    if(opts.bedrooms&&s.level===1&&[16,17].includes(room.id)){check(room,s);total++;}
    else assert(!Object.keys(api.build(room,s)).length,'unexpected print on '+room.name);
  }
  assert.equal(total,opts.bedrooms?2:0);
  assert.equal(sim.sim_checksum(),before);
}
assert.deepEqual(api.MAT.vellaraCartamodelli.map,{w:1536,h:1536});
assert.equal(api.MAT.vellaraCartamodelli.roughness,.94);
for(const name of ['Abito da giorno','IL PANCIOTTO'])
  assert.equal(captions.filter(s=>s===name).length,1,'single shared print sheet');
console.log('Market Street patterns · wall mounts, pin and cloth contact, ink, clearances and bedless replays passed');
