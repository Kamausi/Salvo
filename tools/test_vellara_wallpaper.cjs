// Check the real wallpaper batches against the native piers, not a duplicate
// wall layout. Both plate and lintel ownership must survive mode changes.
'use strict';
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const assert=require('node:assert/strict');
const {createHash}=require('node:crypto');
const THREE=require('./three-classic.cjs');
const read=name=>fs.readFileSync(path.join(__dirname,'../src',name));
const game=read('game.js').toString(),sim=new WebAssembly.Module(read('assets/sim.wasm'));
const env=name=>read('environment/'+name+'.js').toString();
const section=(a,b)=>game.slice(game.indexOf(a),game.indexOf(b,game.indexOf(a)));
const source=[
  section('const COLC =','const SUN ='),section('const DUMMY =','const FLOWERS ='),
  env('freight').split('const GANTRY_PAINT')[0],
  ...['floorplan','owners','room-finish','vellara-keepsakes','vellara-patterns','vellara-wallpaper'].map(env),
  `const MAT={},SHARED_MATS=new Set(),SHARED_TEX=new Set(),RELIEF_OF=new Map(),LAMPS=[];
   function build(X,bedrooms){
     const {rooms}=SalvoRooms.install(X,{map:0,fracture:3,cascade:2,floorplan:SalvoRooms.revision,bedrooms});
     const sites=new Map();
     BK={};RND=rng32(921);
     for(const key of ['metal','plain','wood','valeTimber','vellaraRoomPrint'])BK[key]=new Batch();
     for(const room of rooms.values())ferroAssembly(room,()=>{
       const bed=room.parts.find(p=>p.role==='bed');
       for(const s of vellaraRoomLayout(room)){
         if(bed&&s.level===1)vellaraRoomGallery(s,0,room);
         vellaraPatterns(room,s);
         const id=vellaraWallpaper(room,s);
         if(!bed||s.level!==1){assert.equal(id,undefined);continue;}
         assert.equal(id,bed.face);
         const {f,bays}=s.sides.find(side=>side.f.id===id);
         sites.set(room.id,{room,f,bays,lo:s.floor+s.rail+.023,hi:s.top-.114,area:0,backs:0,peak:0});
       }
     });
     assert.equal(RND(),rng32(921)());
     assert.equal(CUR_BID,0);
     const fabric=MAT.vellaraDamask,paper=MAT.vellaraWallPaperStock;
     assert(fabric&&BK.vellaraDamask?.count>0,'Missing shop textiles');
     assert.equal(fabric.map.name,'weave');
     if(bedrooms){
       assert(paper&&BK.vellaraWallPaperStock?.count>0,'Missing separate wallpaper batch');
       assert.notEqual(fabric,paper);
       assert.notEqual(fabric.map,paper.map);
       assert.equal(paper.map.name,'vellaraWallPaperStock');
     }
     return {sites,g:BK.vellaraWallPaperStock?.mesh(paper).geometry};
   }
   build`
].join('\n');

function review(build,mode,bedrooms){
  const X=new WebAssembly.Instance(sim).exports;
  X.sim_set_map(0);X.sim_set_mode(mode);X.sim_set_rules(0);X.sim_spectate(0);
  X.sim_init(1123,0,1,1,10000);
  const {sites,g}=build(X,bedrooms);
  if(!bedrooms){assert(!g&&!sites.size);return;}
  assert.equal(sites.size,18);
  // Four papered walls have full window bays with the two gathered curtains.
  const windows=[...sites.values()].flatMap(s=>s.bays.filter(b=>!b.door&&b.top-b.bottom>=.68));
  assert.equal(windows.length,4);
  const owners=new Map();
  for(const site of sites.values())for(const p of site.room.parts){
    if(p.role==='wall'&&p.face===site.f.id)owners.set(p.i+1,site);
  }
  const rows=new Float32Array(X.memory.buffer,X.sim_boxes(),X.sim_box_count()*7);
  for(const a of Object.values(g.attributes))assert(a.array.every(Number.isFinite));
  const {position,normal,uv,bid}=g.attributes,eps=1e-5;
  const v=new THREE.Vector3();
  for(let i=0;i<position.count;i++){
    const id=bid.getX(i),site=owners.get(id),k=7*(id-1);
    assert(site&&X.sim_box_hp(id-1)>0,'Unowned paper');
    const {f,lo,hi}=site;
    v.fromBufferAttribute(position,i);
    const x=v.x-f.cx,z=v.z-f.cz,u=x*f.tx+z*f.tz,d=x*f.nx+z*f.nz;
    assert(d>.006&&d<.113&&Math.abs(u)<f.W*.5+eps&&v.y>=lo-eps&&v.y<=hi+eps,'Paper beyond trim');
    site.peak=Math.max(site.peak,d);
    // The flat stock fits behind the linen. A lifted edge must clear the
    // entire opening plus each 63 mm return, 370 mm drop and motion margin.
    if(d>.007)for(const bay of site.bays)if(!bay.door)
      assert(Math.abs(u-bay.u)>bay.width*.5+.5,'Paper touches curtains in '+site.room.name);
    v.x-=d*f.nx;v.z-=d*f.nz;
    assert(v.x>=rows[k]-eps&&v.x<=rows[k+3]+eps&&v.z>=rows[k+2]-eps&&v.z<=rows[k+5]+eps&&
      v.y>=rows[k+1]-eps&&v.y<=rows[k+4]+eps,'Paper over an opening');
    const xTexel=uv.getX(i)*2048;
    if(xTexel>1728){
      assert(xTexel<2032,'Unprinted backing outside the atlas');
      if(d>.025&&normal.getX(i)*f.nx+normal.getZ(i)*f.nz>.12)site.backs++;
    }else{
      const left=[5,9,10,16,19,20].includes(site.room.id)?880:16;
      assert(xTexel>=left&&xTexel<=left+800,'Pattern bleed in '+site.room.name);
    }
  }
  const tri=new THREE.Triangle(),cross=new THREE.Vector3();
  for(let i=0;i<g.index.count;i+=3){
    const [a,b,c]=g.index.array.subarray(i,i+3),id=bid.getX(a);
    assert(bid.getX(b)===id&&bid.getX(c)===id,'Paper spans two owners');
    if(uv.getX(a)*2048>1728)continue;
    const site=owners.get(id),{f}=site;
    tri.setFromAttributeAndIndices(position,a,b,c);
    cross.crossVectors(tri.b.sub(tri.a),tri.c.sub(tri.a));
    site.area+=.5*(cross.x*f.nx+cross.z*f.nz);
  }
  for(const {room,f,bays,lo,hi,area,backs,peak} of sites.values()){
    const wall=f.W*(hi-lo)-bays.reduce((a,b)=>a+b.width*Math.max(0,Math.min(hi,b.top)-Math.max(lo,b.bottom)),0);
    assert(peak>.08,'No full curl in '+room.name);
    assert(backs>0&&area>wall*.88&&area<wall-.015,'Missing drop, exposed plaster or curl in '+room.name);
  }
  return createHash('sha256').update(position.array).update(uv.array).update(g.attributes.color.array).digest('hex');
}
// A legacy replay loads the cloth first. A fresh bedroom layout reaches the
// wallpaper before the Market Street workrooms. Cache each atlas once either way.
function visit(legacyFirst){
  const atlases=[];
  const build=vm.runInNewContext(source,{THREE,assert,std:props=>new THREE.MeshStandardMaterial(props),
    loadSurfaceTexture:()=>new THREE.Texture(),canvasTex:(width,height,draw)=>{
      atlases.push([draw.name,width,height]);
      const map=new THREE.Texture({width,height});
      map.name=draw.name;
      return map;
    }});
  if(legacyFirst)review(build,0);
  const hash=review(build,0,1);
  if(!legacyFirst)review(build,0);
  assert.equal(review(build,15,1),hash);
  const cloth=['weave',1024,1024],paper=['vellaraWallPaperStock',2048,1024];
  assert.deepEqual(atlases,legacyFirst?[cloth,paper]:[paper,cloth]);
  return hash;
}
assert.equal(visit(true),visit(false));
console.log('Old Town wallpaper verified on 18 bedroom walls, four curtain bays, both atlas orders and two playlists.');
