// node tools/test_vellara_bays.cjs
// Exercise the real Old Town bay selection and glazing without a browser.
'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const THREE=require('./three-classic.cjs');
const read=file=>fs.readFileSync(path.join(__dirname,'../src',file));
const env=name=>read('environment/'+name+'.js').toString();
const game=read('game.js').toString();
function part(from,to){
  const i=game.indexOf(from),j=game.indexOf(to,i);
  assert(i>=0&&j>i,'Missing game section '+from);
  return game.slice(i,j);
}
const sim=new WebAssembly.Module(read('assets/sim.wasm'));
const noop=()=>{};
class Batch {static omit=false;}
const MAT={metal:{}},bands=[[0,40],[448,832],[960,1024]]; // Numbers, six signs, valances
const onEnamel=(top,bottom)=>bands.some(([a,b])=>top>=a&&bottom<=b);

// Observe atlas paint before any sampling. Record the full-height backgrounds
// for both legacy display cases and curtains. No font rasterizer is needed.
function canvasTex(width,height,paint){
  const map={image:{width,height},painted:new Set()};
  if((width===512||width===1152)&&height===1024){
    // Compare the position and radius of the painted mineral rings in UV space.
    let sx=1;
    const stack=[];
    map.rings=[];
    paint({
      save(){stack.push(sx);},restore(){sx=stack.pop();},scale(x){sx*=x;},
      createLinearGradient:()=>({addColorStop:noop}),fillRect:noop,beginPath:noop,stroke:noop,
      ellipse(x,y,a,b){map.rings.push([x*sx/width,y/height,a*sx/width,b/height]);}
    },width,height);
    assert.equal(stack.length,0);
    return map;
  }
  if(width!==1024||height!==1024)return map;
  const stack=[];
  let left=0,offset=0;
  map.signs=new Map();
  const gradient=()=>({addColorStop:noop});
  paint({
    save(){stack.push([left,offset]);},restore(){[left,offset]=stack.pop();},translate(x,y){left+=x;offset+=y;},
    fillRect(x,y,w,h){
      if(h<4)return; // Distress flecks may overhang a sign by one texel.
      y+=offset;
      if(y<448&&y+h>40)map.painted.add('stock');
      // The two new enamel plates share only the upper half of the old
      // curtain strip. Any other fill here is scenery.
      const extraPlate=y===704&&w===512&&h===128&&(x+left===0||x+left===512);
      if(y<960&&y+h>704&&!extraPlate)map.painted.add('curtains');
    },
    createLinearGradient:gradient,createRadialGradient:gradient,getImageData:()=>({data:[]}),
    scale:noop,beginPath:noop,clip:noop,rect:noop,ellipse:noop,fill:noop,strokeRect:noop,
    fillText(text,x,y){
      if(x===256&&y===74)map.signs.set(left+','+offset,text);
    },
    lineTo:noop,moveTo:noop,quadraticCurveTo:noop,putImageData:noop
  },width,height);
  return map;
}

const cases=new Set(),sheets=new Set(),visited=new Set();
const wineInteriors=new Map(),wineSigns=[];
const address=new WeakMap(),signs=[],goods=[];
// Independently classify the stock placed by vellaraFurnishings on the
// ground floor. Inspect the UVs and the actual paint at each draw.
const trades=[
  ['Wine','ENOTECA',1],['Bakers','PANIFICIO',0],['Market','ALIMENTARI',2],
  ['Well','LA FONTE',4],['Little','LIBRERIA',3],['Arcade','ALIMENTARI',2],
  ['Tanners','SARTORIA',5]
];
let decals=0,legacy=0;
const layer=f=>f.openings?'house':'perimeter';
function submit(material,f,x,y,out,box,options={},geometry){
  if(Batch.omit)return;
  if(ctx.MAPID!==0){
    if(material==='rivieraGlass')legacy++;
    return;
  }
  assert(!['glass','towers','rivieraGlass','vellaraGlass'].includes(material),
    `Scenery sheet ${material} at ${f.id} ${x},${y}`);
  if(material==='vellaraEnamel'){
    // Require each sampled rectangle to fit a single permitted atlas band.
    const uv=geometry.attributes.uv;
    let top=1024,bottom=0;
    for(let i=0;i<uv.count;i++){
      const row=1024*(1-uv.getY(i));
      top=Math.min(top,row);bottom=Math.max(bottom,row);
    }
    assert(onEnamel(top,bottom),'Scenery UVs on the enamel batch');
    if(top>=448&&bottom<=832&&address.has(f)){
      const room=address.get(f),[district,trade]=trades.find(([key])=>room.name.includes(key));
      const key=Math.round(1024*uv.getX(0)-2)+','+Math.round(top-2);
      assert.equal(MAT.vellaraEnamel.map.signs.get(key),trade,room.name+' '+f.id+' at '+x);
      signs.push([room.id,f.id,district]);
    }
    decals++;
  }
  if(!f.openings?.length&&material!=='ferroCasement')return;
  const {rx=0,ry=0,rz=0,sx=1,sy=1,sz=1}=options;
  const m=new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx,ry,rz,'YXZ'));
  box.applyMatrix4(m.scale(new THREE.Vector3(sx,sy,sz)).setPosition(x,y,out));
  const {min,max}=box;
  // A Wine Street sign can clear the ground-floor doorway yet pierce
  // the adjoining bedroom. Check the paint, backing and rails in world space.
  if(max.z>0&&['vellaraEnamel','wood','metal'].includes(material)){
    const world=box.clone().applyMatrix4(new THREE.Matrix4().makeRotationY(f.yaw).setPosition(f.cx,0,f.cz));
    for(const [name,inside] of wineInteriors)
      assert(!inside.intersectsBox(world),`Exterior ${material} on ${f.id} projects into ${name}`);
  }
  const openings=f.openings||[];
  if(material==='ferroCasement'){
    const d=openings.find(d=>d.i+1===ctx.ownerId());
    assert(d?.role==='glass'&&!sheets.has(d.i),'Pane missing, duplicated or incorrectly owned');
    assert(Math.abs(x-d.u)<.001&&Math.abs(y-(d.bottom+d.top)/2)<.001);
    assert(Math.abs(max.x-min.x-d.width)<.01&&Math.abs(max.y-min.y-d.top+d.bottom)<.01);
    assert(Math.abs(out+.09)<.001,'Pane not in the wall reveal');
    const {width,height}=MAT.ferroCasement.map.image;
    const uv=geometry.attributes.uv;
    const du=Math.abs(uv.getX(1)-uv.getX(0)),dv=Math.abs(uv.getY(2)-uv.getY(0));
    assert(du*width/(max.x-min.x)>=512&&dv*height/(max.y-min.y)>=512,
      'Insufficient glass density at '+d.i);
    sheets.add(d.i);
    return;
  }
  // Same inner clearance as check_portals.js, measured along the wall.
  if(min.z>.46||max.z<-.30)return;
  for(const d of openings){
    if(max.x<=d.u-d.width/2+.15||min.x>=d.u+d.width/2-.15)continue;
    const lo=d.bottom??0,hi=d.top??d.height;
    if(max.y<=lo+.08||min.y>=hi-.095)continue;
    // Plinths and irregular weathering can straddle the bounding box.
    const aperture=new THREE.Box3(new THREE.Vector3(d.u-d.width/2+.15,lo+.08,-.3),
      new THREE.Vector3(d.u+d.width/2-.15,hi-.095,.46));
    const tri=new THREE.Triangle(),g=geometry||new THREE.BoxGeometry(1,1,1);
    const p=g.attributes.position,idx=g.index;
    const point=(v,i)=>v.fromBufferAttribute(p,idx?idx.getX(i):i).applyMatrix4(m);
    for(let i=0;i<(idx?.count??p.count);i+=3){
      point(tri.a,i);point(tri.b,i+1);point(tri.c,i+2);
      assert(!aperture.intersectsTriangle(tri),
        `${material} obstructs ${f.id} opening at ${f.cx},${f.cz} u=${d.u} y=${lo}`);
    }
  }
}
function fput(mat,g,f,x,y,z,color,o){
  if(!g.boundingBox)g.computeBoundingBox();
  submit(mat,f,x,y,z,g.boundingBox.clone(),o,g);
}
const cube=new THREE.Box3(new THREE.Vector3(-.5,-.5,-.5),new THREE.Vector3(.5,.5,.5));
function fbox(mat,f,x,y,z,w,h,d,color,o){
  submit(mat,f,x,y,z,cube.clone(),{...o,sx:w,sy:h,sz:d});
}
const ctx=vm.createContext({
  THREE,MAPID:0,MAT,BK:{},Batch,LAMPS:[],SHARED_MATS:new Set(),SHARED_TEX:new Set(),
  loadSurfaceTexture:()=>new THREE.Texture(),canvasTex,std:o=>new THREE.MeshStandardMaterial(o),fbox,fput,put:noop,box:noop,
  townVerge:{joint:noop,tower:noop},oasisWaterSkin:noop,rivieraSurfaces:noop,vellaraStreet:noop,
  vellaraStreetPlate:noop,vellaraDrain:noop,vellaraEaves:noop,gableRoof:noop,
  vellaraShopShelves(f,u,w,id){
    if(Batch.omit)return;
    if(address.has(f)){
      const room=address.get(f);
      assert.equal(id,trades.find(([key])=>room.name.includes(key))[2],'wrong display at '+room.name);
      goods.push(room.id);
    }
    cases.add(layer(f)+'.shop');
    fbox('shelf footprint',f,u,1.212,.115,w,2.42,.23);
  }
});
vm.runInContext([
  part('const rgba =','function canvasTex('),
  part('function rng32(','function fbox('),
  part('const fpoint =','@@SALVO_INCLUDE:environment/floorplan.js'),
  ...['floorplan','owners','room-finish','stairs','landmarks','terminal','vellara-alloy','vellara-shutters','facades','vellara-roofs'].map(env),
  part('function roofFor(','@@SALVO_INCLUDE:environment/landmarks'),
  part('function house(b,','// ---------- props built'),
  part('function townContent(boxes)','for (const b of boxes) {')+'}',
  `vellaraAlloySurface.tile={map:new THREE.Texture(),normalMap:new THREE.Texture()};
   let CUR_BID=0;
   function ownerId(){return CUR_BID;}
   function rivieraAdvance(n){while(n--)RND();}
   function build(boxes){RND=rng32(7);townContent(boxes);}
   this.rooms=SalvoRooms;`
].join('\n'),ctx);
// Do not build the rest of the world. Keep roomFront, dressBay and the
// decorative bay code intact, including RNG draws for omitted decorations.
for(const name of ['vellaraRoof','buildRoom','rivieraShell','rivieraSteeple','valeGarden','valeGeraniums','valeBlossom'])
  ctx[name]=noop;
// A second settlement may have populated the shared material cache first.
const probe={cx:1,cz:1};
for(const map of [4,6]){
  ctx.MAPID=map;
  ctx.rivieraFacadeAtlas();
  ctx.rivieraPane(probe,0,1,{},false);
  ctx.rivieraStock(probe,0,1.6,0);
}
assert.equal(legacy,4);
assert.deepEqual(MAT.rivieraGlass.map.painted,new Set(['stock','curtains']));
assert.equal(MAT.rivieraGlass.map.signs.size,4);
ctx.MAPID=1;
ctx.terminalCasementMaterials();
const yardGlass=MAT.ferroCasement.map;
assert.deepEqual(yardGlass.image,{width:512,height:1024});
ctx.MAPID=0;
const pane=ctx.rivieraPane,front=ctx.roomFront;
const sash=ctx.vellaraSash;
let frames=0;
ctx.vellaraSash=(f,room,d,wood)=>{
  const mounts=new Set(),post=ctx.fbox;
  ctx.fbox=(...args)=>{
    const owner=ctx.ownerId();
    assert(room.parts.some(p=>p.i+1===owner&&p.role==='wall'),
      'Sash is floating or attached to glass '+room.id+' '+d.face+' '+owner);
    mounts.add(owner);
    return post(...args);
  };
  try { sash(f,room,d,wood); } finally { ctx.fbox=post; }
  assert.equal(mounts.size,4,'Expected four separate masonry supports '+room.id+' '+d.face);
  frames++;
};
ctx.roomFront=function(f,room,style){
  address.set(f,room);
  for(const d of f.openings)visited.add(d);
  const start=decals;
  front(f,room,style);
  if(wineInteriors.has(room.name)&&decals>start)wineSigns.push(room.id+f.id);
};
ctx.rivieraPane=function(f,u,yb,style,tall,h){
  const type=h!==undefined?'loft':tall?'balcony':yb===1?'ground':'upper';
  if(!Batch.omit)cases.add(layer(f)+'.'+type);
  return pane(f,u,yb,style,tall,h);
};
// Replays retain the older window layout. Repeat the same street walk on
// the current layout with a fresh native world but the same material cache.
for(const fracture of new Set([2,ctx.rooms.fractureVersion(0)])){
  const X=new WebAssembly.Instance(sim).exports;
  X.sim_set_map(0);X.sim_set_mode(0);X.sim_init(1123,0,1,1,30);
  ctx.HALF=X.sim_half();
  ctx.floorplan=ctx.rooms.install(X,{map:0,fracture,floorplan:ctx.rooms.revision});
  const rooms=[...ctx.floorplan.rooms.values()].sort((a,b)=>a.id-b.id);
  const windows=rooms.flatMap(r=>r.windows),doors=rooms.flatMap(r=>r.doors);
  assert.equal(windows.filter(w=>w.bottom>3).length,22);
  const shops=rooms.filter(r=>r.windows.some(w=>w.bottom<3)).map(r=>r.id);
  assert.deepEqual(shops,fracture===3?[10,11,12,13,16,17]:[],'Street-level shop glazing changed');
  assert.equal(doors.length,42);
  frames=0;decals=0;cases.clear();sheets.clear();visited.clear();
  wineInteriors.clear();wineSigns.length=0;
  signs.length=goods.length=0;
  for(const {name,box:b,thickness:t,ceiling} of rooms)if(name.includes('Wine Street')){
    wineInteriors.set(name,new THREE.Box3(new THREE.Vector3(b.x0+t,b.y0,b.z0+t),
      new THREE.Vector3(b.x1-t,ceiling,b.z1-t)));
  }
  const before=X.sim_checksum();
  ctx.build(rooms.map(r=>r.box));
  assert.equal(vm.runInContext('RND()',ctx),.9761141026392579,'Town dressing stream shifted');
  assert.equal(signs.length,fracture===3?36:39);
  assert.equal(goods.length,fracture===3?16:19);
  assert.equal(signs.filter(([id])=>id===15).length,4);
  assert(signs.some(([id,face])=>id===15&&face==='+z'),'Little Square south entrance lost');
  assert.equal(MAT.vellaraEnamel.map.signs.size,6);
  assert.deepEqual(wineSigns.sort(),['4-x','4-z','5+x','5+z','6+x','7-x'],'Keep the six street-facing signs');
  assert.equal(X.sim_checksum(),before);
  assert.equal(frames,windows.length);
  assert.equal(Batch.omit,false);
  assert(decals>0&&MAT.vellaraEnamel!==MAT.rivieraGlass,'Missing separate Old Town enamel');
  assert.equal(MAT.vellaraEnamel.map.painted.size,0,'Scenery painted into the Old Town atlas');
  assert.deepEqual(visited,new Set([...windows,...doors]));
  assert.deepEqual(sheets,new Set(windows.map(w=>w.i)));
  for(const site of ['house','perimeter'])for(const type of ['shop','ground','upper','loft','balcony'])
    assert(cases.has(site+'.'+type),'Unexercised bay '+site+'.'+type);
  console.log(`Vellara v${fracture}: ${cases.size} bay paths, ${decals} enamel pieces, ${signs.length} shop signs, ${goods.length} displays, ${sheets.size} panes, ${doors.length} clear doorways`);
}
const glass=MAT.ferroCasement;
assert(glass.transparent&&glass.opacity>0&&glass.opacity<=.32&&!glass.depthWrite&&glass.side===THREE.DoubleSide);
const townGlass=glass.map;
assert.deepEqual(townGlass.image,{width:1152,height:1024});
assert.equal(townGlass.rings.length,1700);
assert.equal(yardGlass.rings.length,townGlass.rings.length);
for(const [i,ring] of townGlass.rings.entries())
  assert(ring.every((v,j)=>Math.abs(v-yardGlass.rings[i][j])<1e-10),'Glaze art moved');

// The same glass material can be reused on other maps before another visit.
const sh={...THREE.ShaderLib.standard,uniforms:{}};
glass.onBeforeCompile(sh);
ctx.fput=(key,g)=>{
  assert.equal(key,'ferroCasement');
  assert.equal(g.attributes.uv.getX(0),2/512);
  assert.equal(g.attributes.uv.getX(1),1-2/512);
};
for(const map of [0,1,4,6,0]){
  ctx.MAPID=map;
  ctx.BK={ferroCasement:new Batch(),ferroMullion:new Batch()};
  ctx.ferroCasement(probe,0,1,2.2,1.41);
  assert.equal(glass,MAT.ferroCasement);
  assert.equal(glass.map,map===0?townGlass:yardGlass);
  assert.equal(glass.map,glass.emissiveMap);
  assert(ctx.SHARED_TEX.has(glass.map));
  assert.equal(sh.uniforms.townGlass.value,map===0?1:0);
}
assert(sh.fragmentShader.includes('float film=')&&sh.fragmentShader.includes('if(townGlass>'));
