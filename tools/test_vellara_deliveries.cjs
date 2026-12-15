#!/usr/bin/env node
// Exercise geometry, contact ranges and colour transfer as used by Classic.
// The room selection and collision survey live in test_vellara_plots.cjs.
'use strict';
const {loadKit}=require('./studio/deliveries.cjs');
const THREE=require('./three-classic.cjs');
const assert=require('node:assert/strict'),path=require('node:path'),fs=require('node:fs');
const raw=fs.readFileSync(path.join(__dirname,'../src/assets/props/vellara/deliveries.rgb'));
const limits={bench:[1.22,.30,1.20],empties:[1.284,.32,.65],fruit:[1.15,.31,.65],
  trough:[1.22,.305,.65],well:[1.25,.32,.65],rush:[.98,.32,.65]};
const materials=new Set(['vellaraOak','vellaraDuck','vellaraCrust','vellaraGazette','metal','plain',
  'vellaraEtichette','counterSkin','counterLeaf','vellaraFlaskWest','vellaraFlaskEast',
  'vellaraFlaskFruitEast','vellaraFlaskFruitWest','vellaraFlaskWellEast','vellaraFlaskWellWest']);
const BK={},MAT={},captures=[],SHARED_MATS=new Set();
const init=key=>{MAT[key]??={};BK[key]??={};};
init('metal');init('plain');
let plot,inside=false,seams=0,loads=0;
let apply;
const api=loadKit({
  MAT,BK,SHARED_MATS,
  assetBytes(token){assert(token.endsWith('/deliveries.rgb@@'));loads++;return raw;},
  std:o=>({...o,customProgramCacheKey:()=>"stock",onBeforeCompile(){}}),Batch:class{},
  shopFinish:(m,k,room)=>{m.site=room;captures.push(room);},
  freightMaterial:init,vellaraGazette(){},vellaraDuck(){},
  loadSurfaceTexture(){return {repeat:new THREE.Vector2()};},
  vellaraCrust(){init('vellaraCrust');},MarketProduce:{tray(){init('counterSkin');init('counterLeaf');}},
  vellaraDeliveryPlots(){return [plot];},
  FerroOwners:{grounded(fn){assert(!inside);inside=true;fn();inside=false;}},
  fpoint:(f,x,z)=>[f.cx+f.tx*x+f.nx*z,f.cz+f.tz*x+f.nz*z],
  fput(key,g,f,x,y,z,col,o){
    assert(inside&&f===plot.f);
    assert(BK[key]&&MAT[key]&&materials.has(key),key+' used before initialisation');
    apply(key,g,x,y-plot.base,z,col,o);
  }
});
assert.deepEqual([...api.vellaraDeliveryKinds],Object.keys(limits));
let order=0,total=0;
for(const kind of api.vellaraDeliveryKinds)for(const east of [false,true]){
  const [w,d,h]=limits[kind],label=kind+(east?' east':' west');
  const nx=east?-1:1;
  const f={cx:-22,cz:26,tx:0,tz:-nx,nx,nz:0};
  const feet=[{i:777}];
  plot={kind,east,f,base:.017,riser:{i:777}};
  BK.entryTiles={vellaraRanges:[{feet:[]},{feet}]};
  const floor=[],contains=new Set();
  let vertices=0,at=raw.readUInt32LE(4*order),colour=0;
  const point=new THREE.Vector3();
  const exact=[],prints=new Set();
  let glass;
  const supports=api.vellaraParcel((k,g)=>exact.push(g.userData),kind,east);
  apply=(key,g,x,y,z,col,o={})=>{
    const original=exact.shift(),data=g.userData.roomRadiance;
    const {position:p,uv,normal:n}=g.attributes;
    assert(data?.length===p.count*3);
    assert(uv.count===p.count&&n.count===p.count);
    if(key.startsWith('vellaraFlask'))glass={p,x,z};
    if(key==='vellaraEtichette'){
      // The artwork must read from outside, remain in one plate and
      // follow every facet of this particular bottle, including the seam.
      assert.equal(x,glass.x);
      assert.equal(z,glass.z);
      const top=uv.getY(0)>.5;
      prints.add(top);
      for(let i=0;i<p.count;i++){
        assert.equal(uv.getY(i)>.5,top);
        const a=p.getX(i),b=p.getZ(i),r=Math.hypot(a,b);
        const col=(24+Math.round(Math.atan2(a,b)*24/(2*Math.PI)))%24;
        const lo=col*20+4,src=glass.p,t=(p.getY(i)-src.getY(lo))/(src.getY(lo+1)-src.getY(lo));
        const radius=j=>Math.hypot(src.getX(j),src.getZ(j));
        const gap=r-((1-t)*radius(lo)+t*radius(lo+1));
        assert(t>0&&t<1&&gap>.0001&&gap<.0021,label+' paper detached or embedded');
        assert(a*n.getX(i)+b*n.getZ(i)>r*.90);
        if(i%17)assert(uv.getX(i)>uv.getX(i-1));
        if(i>=17)assert(uv.getY(i)<uv.getY(i-17));
      }
    }
    if(kind==='bench'&&key==='vellaraGazette'){
      // The right and left cuttings must contain the complete photo and
      // caption without crossing a column rule or mirroring the print.
      const origin=east?517:41;
      for(let i=0;i<p.count;i++){
        const x=uv.getX(i)*1024,y=(1-uv.getY(i))*1024;
        assert(x>=origin&&x<=origin+460&&y>=207&&y<=597);
        if(i%19)assert(x>uv.getX(i-1)*1024);
        if(i>=19)assert(y>(1-uv.getY(i-19))*1024);
      }
    }
    contains.add(key);
    const m=new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(o.rx||0,o.ry||0,o.rz||0,'YXZ'))
      .scale(new THREE.Vector3(o.sx||1,o.sy||1,o.sz||1)).setPosition(x,y,z);
    for(let i=0;i<p.count;i++){
      point.fromBufferAttribute(p,i).applyMatrix4(m);
      assert(Math.abs(point.x)<=w/2&&Math.abs(point.z)<=d/2&&
        point.y>=-.0005&&point.y<=h,label+' outside reservation '+point.toArray());
      if(point.y<.0001)floor.push(point.clone());
      const len=Math.hypot(n.getX(i),n.getY(i),n.getZ(i));
      assert(Math.abs(len-1)<.0001&&Number.isFinite(uv.getX(i)+uv.getY(i)),label+' invalid local frame');
      for(let c=0;c<3;c++){
        const src=original.roomRadiance?.[3*i+c]??original.hearthLight?.[i]??1;
        const expected=src*(.28+.72*raw[at++]/255);
        assert(Math.abs(expected-data[3*i+c])<1e-6,label+' wrong channel or offset');
      }
      colour+=data[3*i];
    }
    vertices+=p.count;
  };
  const id=({bench:4,empties:4,fruit:8,trough:10,well:12,rush:16})[kind]+Number(east);
  const box={x0:east?13:-27,x1:east?27:-13,z0:-29,z1:29,y0:1.5};
  const room={id,box,thickness:.25},layout=[{floor:1.5,top:4.7}];
  const shop=api.vellaraMerchant(room,layout);
  if(kind==='rush'||kind==='trough')assert.equal(shop,null);
  else assert(MAT[shop.glass].site.endsWith(east?'-east':'-west'));
  api.vellaraDeliveries(room,layout,[]);
  assert.equal(exact.length,0);
  assert.equal(at,raw.readUInt32LE(4*(++order)));
  assert(vertices>14000&&vertices<52000&&colour/vertices>.16&&colour/vertices<1.35,label);
  assert.equal(feet.length,supports.length+1);
  if(kind==='bench')assert.equal(prints.size,2);
  for(const {x0,x1,z0,z1,i} of feet.slice(1)){
    assert(i===-1&&x1>x0&&z1>z0);
    assert(floor.some(v=>{
      const x=f.cx+nx*v.z,z=f.cz-nx*v.x;
      return x>=x0-.002&&x<=x1+.002&&z>=z0-.002&&z<=z1+.002;
    }),label+' floor contact lacks a foot');
    seams++;
  }
  if(kind==='bench')assert(contains.has('vellaraGazette')&&contains.has('vellaraDuck')&&
    contains.has(east?'vellaraFlaskEast':'vellaraFlaskWest'));
  if(kind==='fruit'||kind==='rush')assert(contains.has('vellaraGazette')&&contains.has('counterSkin'));
  if(kind==='trough')assert(contains.has('vellaraCrust'));
  total+=vertices;
}
assert.equal(loads,1);
assert.deepEqual(captures,[...Array(3).fill('wine-west'),...Array(3).fill('wine-east'),
  'fruit-west','fruit-east','well-west','well-east']);
assert.equal(SHARED_MATS.size,12);
assert.equal(MAT.vellaraEtichette.map.wrapS,THREE.ClampToEdgeWrapping);
for(const m of SHARED_MATS)if(m.site&&m.roughness===.106){
  const sh={...THREE.ShaderLib.standard,uniforms:{}};
  m.onBeforeCompile(sh);
  const u=sh.uniforms,eye=u.bottleEye.value;
  const bounds=new THREE.Box3(u.bottleMin.value,u.bottleMax.value);
  assert(bounds.containsPoint(eye));
  assert.equal(bounds.min.x,eye.x>0?13.25:-26.75);
  assert.equal(bounds.max.x,eye.x>0?26.75:-13.25);
  assert.equal(bounds.min.z,-28.75);
  assert.equal(bounds.max.z,28.75);
  assert.equal(bounds.min.y,1.5);
  assert.equal(bounds.max.y,4.7);
  assert(eye.y>1.90&&eye.y<2.47);
  assert.equal(eye.x>0,m.site.endsWith('-east'));
  assert(sh.fragmentShader.includes('bottleRoomRay(reflectVec,roughness)'));
  assert(sh.fragmentShader.includes('bottleRoomRay(worldExit,blur)'));
  assert(sh.fragmentShader.includes('envMapRotation * worldNormal'));
}
for(const slot of ['map','normalMap','roughnessMap'])
  assert.deepEqual(MAT.vellaraOak[slot].repeat.toArray(),[2,2]);

// Exercise the same bottle with and without merchant optics to catch
// contamination between the common stock cache and wall racks.
const display=new Function('THREE','MAT','BK','oasisWaterSkin',
  fs.readFileSync(path.join(__dirname,'../src/environment/vellara-stock.js'),'utf8')+
  '\nreturn vellaraStock;')(THREE,{vellaraBottle:{}},{vellaraBottle:{}},()=>{});
function sample(trade,col,noise=.44,type='bottle'){
  const pieces=[];
  let calls=0;
  display((key,mesh,x,y,z,colour,pose)=>pieces.push({key,mesh,colour,pose}),
    .21,1.3,.11,type,col,()=>{calls++;return noise;},trade?{trade,glass:'local'}:null);
  assert.equal(calls,3);
  assert.equal(pieces.length,4);
  assert(pieces.every(p=>p.pose.sy===pieces[0].pose.sy&&p.pose.ry===pieces[0].pose.ry));
  return pieces;
}
const water=sample('well','#693224');
assert.equal(water[0].key,'local');
assert.equal(water[1].key,'vellaraPaper');
assert.equal(water[1].mesh,sample('fruit','#233731')[1].mesh);
const mineral=sample(null,'#233731');
assert.equal(mineral[0].key,'vellaraBottle');
assert.equal(mineral[1].mesh,water[1].mesh);
for(const v of [.21,.62]){
  const wine=sample('wine','#233731',v),uv=wine[1].mesh.attributes.uv;
  assert.equal(wine[0].key,'local');
  assert.equal(wine[1].key,'vellaraEtichette');
  assert.equal(uv.count,22);
  for(let j=0;j<uv.count;j++){
    assert.equal(uv.getY(j)>.5,v<.5);
    if(j>1)assert(uv.getX(j)>uv.getX(j-2));
    if(j%2)assert(uv.getY(j)>uv.getY(j-1));
  }
  assert.equal(sample(null,'#a55227',v)[1].key,'vellaraPaper');
}
assert.equal(sample('wine','#233731',.4,'jar')[0].key,'vellaraBottle');
assert.throws(()=>loadKit({assetBytes:()=>raw.subarray(0,55)})
  .vellaraDeliveryLight(()=>{},'bench',false),/Rebake/);
console.log(order,'deliveries,',seams,'floor contacts and',total,'vertices verified');
