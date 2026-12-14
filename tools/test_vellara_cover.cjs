// node tools/test_vellara_cover.cjs — native Old Town cover and Three batches.
// Only image decoding, the canvas and the GPU context are absent.
'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const {createHash}=require('node:crypto');
const THREE=require('./three-classic.cjs');
const read=f=>fs.readFileSync(path.join(__dirname,'../src',f));
const game=read('game.js').toString();
const env=name=>read('environment/'+name+'.js').toString();
function part(a,b){
  const i=game.indexOf(a),j=game.indexOf(b,i+1);
  assert(i>=0&&j>i,'Missing Classic '+a);
  return game.slice(i,j);
}

const MAT={metal:new THREE.MeshStandardMaterial()},stencils=[];
const context={THREE,MAT,SHARED_MATS:new Set(),SHARED_TEX:new Set(),MAPID:0,
  renderer:{capabilities:{isWebGL2:true}},
  std:o=>new THREE.MeshStandardMaterial({vertexColors:true,...o}),
  loadSurfaceTexture(asset,normal=false){
    const file=asset.match(/^@@SALVO_ASSET:(.*)@@$/)[1];
    assert.equal(file.endsWith('_nor_gl.webp'),normal);
    assert.equal(read(file).subarray(8,12).toString(),'WEBP');
    return new THREE.Texture();
  },
  canvasTex(w,h,draw){
    draw({scale:(x,y)=>assert.deepEqual([w,h,x,y],[1024,512,2,2]),fillText:s=>stencils.push(s),fillRect(){},clearRect(){},
      beginPath(){},moveTo(){},lineTo(){},fill(){}},w,h);
    return new THREE.Texture();
  }};
const api=vm.runInNewContext([
  env('owners'),env('floorplan'),env('desert').split('function oasisSurfaces')[0],
  part('const COLC =','const SUN ='),part('const DUMMY =','const FLOWERS ='),
  env('stores'),env('vellara-cover'),
  `({
    init(map,owner){
      MAPID=map;CUR_BID=owner;RND=rng32(7);
      BK=Object.fromEntries(Object.keys(MAT).map(k=>[k,new Batch()]));
    },
    build:vellaraCover,install:SalvoRooms.install,revision:SalvoRooms.revision,
    fracture:SalvoRooms.fractureVersion(0),rng32,next:()=>RND(),
    get batches(){return BK;}
  })`
].join('\n'),context);

const x=new WebAssembly.Instance(new WebAssembly.Module(read('assets/sim.wasm'))).exports;
x.sim_set_map(0);x.sim_set_mode(0);x.sim_set_rules(0);x.sim_init(1123,0,1,1,10000);
const plan=api.install(x,{map:0,floorplan:api.revision,fracture:api.fracture,cascade:1});
const raw=()=>new Float32Array(x.memory.buffer,x.sim_boxes(),x.sim_box_count()*7);
const before=raw().slice(),checksum=x.sim_checksum();
const boxes=[];
for(let i=0;i<x.sim_box_count();i++){
  if(plan.shellIds.has(i))continue;
  const [x0,y0,z0,x1,h,z1,kind]=before.subarray(i*7,i*7+7);
  boxes.push(Object.freeze({i,kind,x0,y0,z0,x1,h,z1,cx:(x0+x1)/2,cz:(z0+z1)/2,w:x1-x0,d:z1-z0}));
}
const cover=boxes.filter(b=>[1,3,9].includes(b.kind));
for(let map=1;map<=6;map++){
  api.init(map,0);
  for(const b of cover)assert.equal(api.build(b),false,'Other map claimed '+b.i);
  assert.equal(api.next(),api.rng32(7)(),'Other map consumed scenery seed');
}
assert.deepEqual(Object.keys(MAT),['metal']);

function build(owner){
  const hash=createHash('sha256'),expected=api.rng32(7);
  api.init(0,owner);
  const totals={1:0,3:0,9:0};
  for(const b of boxes){
    const start=Object.fromEntries(Object.entries(api.batches).map(([k,v])=>[k,v.count]));
    assert.equal(api.build(b),cover.includes(b),'Unexpected Old Town selection '+b.i);
    if(!cover.includes(b))continue;
    assert.equal(x.sim_box_hp(b.i),0,'Static scenery became destructible');
    totals[b.kind]++;
    if(b.kind===1)expected();
    const bounds=new THREE.Box3(),materials=[];
    for(const [k,batch] of Object.entries(api.batches)){
      const p=batch.data.position,begin=start[k]||0;
      if(begin===batch.count)continue;
      materials.push(k);
      const v=new THREE.Vector3();
      for(let i=begin;i<batch.count;i++){
        assert.equal(batch.data.bid[i],owner,'Wrong batch owner at '+b.i);
        bounds.expandByPoint(v.fromArray(p,i*3));
      }
    }
    const measured=[...bounds.min.toArray(),...bounds.max.toArray()];
    const native=[b.x0,b.y0,b.z0,b.x1,b.h,b.z1];
    measured.forEach((v,i)=>assert(Math.abs(v-native[i])<.00001,'Box '+b.i+' bound '+i+' '+v+' vs '+native[i]));
    if(b.kind===3)assert.deepEqual(materials,['vellaraAshlar']);
    else for(const k of ['vellaraTrade','planks','ply','metal'])assert(materials.includes(k));
  }
  assert.deepEqual(totals,{1:14,3:8,9:8});
  assert.equal(api.next(),expected(),'Changed the following town scenery');
  let triangles=0,draws=0;
  const a=new THREE.Vector3(),u=new THREE.Vector3(),v=new THREE.Vector3(),n=new THREE.Vector3();
  for(const [k,b] of Object.entries(api.batches)){
    const mesh=b.mesh(MAT[k]);
    if(!mesh)continue;
    draws++;
    const g=mesh.geometry,{normal,position,color,uv,bid}=g.attributes;
    assert.equal(!!bid,owner!==0,'Ownership lost by Batch.mesh()');
    for(const attr of [normal,position,color,uv,g.index]){
      assert(attr.array.every(Number.isFinite),'Non-finite '+k);
      hash.update(attr.array);
    }
    for(let i=0;i<normal.count;i++){
      assert(Math.abs(n.fromBufferAttribute(normal,i).length()-1)<.0001,'Invalid normal '+k);
    }
    for(let i=0;i<g.index.count;i+=3){
      const [ia,ib,ic]=g.index.array.subarray(i,i+3);
      a.fromBufferAttribute(position,ia);
      u.fromBufferAttribute(position,ib).sub(a);
      v.fromBufferAttribute(position,ic).sub(a);
      const du1=uv.getX(ib)-uv.getX(ia),dv1=uv.getY(ib)-uv.getY(ia);
      const du2=uv.getX(ic)-uv.getX(ia),dv2=uv.getY(ic)-uv.getY(ia);
      assert(Math.abs(du1*dv2-du2*dv1)>1e-10,'Collapsed UVs in '+k);
      const face=u.cross(v);
      assert(face.lengthSq()>1e-19,'Degenerate triangle in '+k);
      for(const j of [ia,ib,ic])assert(face.dot(n.fromBufferAttribute(normal,j))>0,'Inverted '+k+' triangle '+i/3);
    }
    triangles+=g.index.count/3;
    g.dispose();
  }
  assert(draws<=5&&triangles<70000,'Unexpected cover batch cost');
  return {totals,triangles,draws,digest:hash.digest('hex')};
}
const result=build(0),materialCount=context.SHARED_MATS.size;
assert.deepEqual(build(91),result,'Owner or restart altered the scenery');
assert.equal(context.SHARED_MATS.size,materialCount);
assert.equal(stencils.filter(s=>s==='PIER 07').length,1);
assert(MAT.vellaraAshlar.normalMap&&MAT.vellaraTrade.alphaTest>0);
assert.deepEqual(raw(),before);
assert.equal(x.sim_checksum(),checksum);
console.log('Old Town street cover passed',result);
