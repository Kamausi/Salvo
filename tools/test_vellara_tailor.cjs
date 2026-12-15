// node tools/test_vellara_tailor.cjs — offline Three.js asset checks.
'use strict';
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const assert=require('node:assert/strict');
const THREE=require('./three-classic.cjs');
const src=fs.readFileSync(path.join(__dirname,'../src/environment/vellara-tailor.js'),'utf8');
const household=fs.readFileSync(path.join(__dirname,'../src/environment/vellara-household.js'),'utf8');
const f={};
let bounds,station,contact,printed;
function mesh(m,g,wall,x,y,z,c,o={}){
  assert.equal(wall,f);
  const {position,normal,uv}=g.attributes;
  const {rx=0,ry=0,rz=0,sx=1,sy=1,sz=1}=o;
  const mat=new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx,ry,rz,'YXZ'));
  mat.scale(new THREE.Vector3(sx,sy,sz)).setPosition(x,y,z);
  assert.notEqual(m,'vellaraWeave','tailor sampled the rug atlas');
  if(m==='vellaraTailorPrint'){
    printed++;
    assert(uv.array.every(v=>v>0&&v<1),'atlas overflow');
  }
  if(g.userData.hearthLight){
    const values=g.userData.hearthLight;
    assert(values.length===position.count&&values.every(v=>v>0&&Number.isFinite(v)));
    if(m==='wood')contact=Math.min(...values)<.35&&Math.max(...values)>.85;
  }
  const v=new THREE.Vector3();
  for(let i=0;i<position.count;i++){
    assert(v.fromBufferAttribute(normal,i).length()>.99,'collapsed fold');
    v.fromBufferAttribute(position,i).applyMatrix4(mat);
    if(station&&m!=='vellaraTailorPrint')assert(v.z<.4,'hard fitting extends past cabinet');
    bounds.expandByPoint(v);
  }
}
for(const sample of [0,.999]){
  // Exercise both first-use orders with empty caches. Run the real rug
  // builder but skip lighting and substitute a texture for image decoding.
  const BK={},MAT={},rug=new THREE.Texture();
  const {vellaraTailor,vellaraSwatches,vellaraBobbin,vellaraRunner}=vm.runInNewContext(
    src+'\n'+household+'\n({vellaraTailor,vellaraSwatches,vellaraBobbin,vellaraRunner})',{
    THREE,BK,MAT,fput:mesh,vellaraCounterMaterials(){},SHARED_MATS:new Set(),
    Batch:class {},rng32:()=>()=>sample,vellaraRoomLayout:()=>[{sides:[]}],
    loadSurfaceTexture:()=>rug,std:o=>new THREE.MeshStandardMaterial(o),put(){},vellaraLitRunner(){},
    freightMaterial(k,w,h,paint){
      assert.equal(k,'vellaraTailorPrint');
      assert.deepEqual([w,h,typeof paint],[1024,1024,'function']);
      assert(!BK[k]);BK[k]={};MAT[k]=new THREE.MeshStandardMaterial({map:new THREE.Texture()});
    },
    fbox:(m,f,x,y,z,w,h,d,c,o)=>mesh(m,new THREE.BoxGeometry(w,h,d),f,x,y,z,c,o)
  });
  const placeRug=()=>vellaraRunner({routes:[]},{w:1,l:2,x:0,z:0,level:0,base:0,seed:4,tile:0},[]);
  if(!sample)placeRug();
  let n=0;
  printed=0;contact=false;station=true;bounds=new THREE.Box3();
  vellaraTailor(f,0,.91,()=>{n++;return sample;});
  if(sample)placeRug();
  assert(printed>0&&BK.vellaraWeave&&BK.vellaraTailorPrint);
  assert.notEqual(BK.vellaraWeave,BK.vellaraTailorPrint);
  assert.equal(MAT.vellaraWeave.map,rug);
  assert.notEqual(MAT.vellaraTailorPrint.map,rug);
  assert.equal(MAT.vellaraTailorPrint.side,THREE.DoubleSide);
  assert.equal(MAT.vellaraWeave.side,THREE.FrontSide);
  assert.equal(n,7,'layout RNG changed');
  assert(contact,'missing machine contact shading');
  assert(bounds.min.x>-.91&&bounds.max.x<.91&&bounds.min.y>0&&bounds.max.y<1.39);
  assert(bounds.min.z>0&&bounds.max.z>.4&&bounds.max.z<.46,'cloth overhang');
  printed=0;station=false;bounds.makeEmpty();
  const width=sample?1.52:1.05;
  vellaraSwatches(f,0,1.68,width);
  assert.equal(printed,6,'swatch prints');
  assert(bounds.min.y>1.25&&bounds.max.y<1.68&&bounds.min.z>0&&bounds.max.z<.15);
  assert(bounds.max.x<width/2&&bounds.min.x>-width/2);
  bounds.makeEmpty();
  vellaraBobbin(f,0,0,.091+sample*.006,'#efd0b7');
  assert.equal(printed,7,'wound thread');
  assert(Math.abs(bounds.min.y)<1e-6&&bounds.max.y<.159,'spool shelf clearance');
  assert(bounds.min.z>.04&&bounds.max.z<.15);
}
console.log('Tailor cabinet, separate rug and print atlases in both build orders, overhang and contacts passed');
