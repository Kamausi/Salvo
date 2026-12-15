// node tools/test_vellara_tailor.cjs — offline Three.js asset checks.
'use strict';
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const assert=require('node:assert/strict');
const THREE=require('./three-classic.cjs');
const src=fs.readFileSync(path.join(__dirname,'../src/environment/vellara-tailor.js'),'utf8');
const household=fs.readFileSync(path.join(__dirname,'../src/environment/vellara-household.js'),'utf8');
const transfer=fs.readFileSync(path.join(__dirname,'../src/assets/props/vellara/workroom.rgb'));
const f={};
let bounds,station,contact,printed;
const arm=vm.runInNewContext(src+';vellaraIronArm()',{THREE});
function checkArm(g){
  const {heightSegments:rows,widthSegments:cols}=g.parameters;
  const {position,normal,uv}=g.attributes;
  const p=i=>new THREE.Vector3().fromBufferAttribute(position,i);
  const n=i=>new THREE.Vector3().fromBufferAttribute(normal,i);
  const pixel=i=>new THREE.Vector2().fromBufferAttribute(uv,i).multiplyScalar(2048);
  // Only the unseen rear meridian carries the UV join.
  for(let y=0;y<=rows;y++){
    const a=y*(cols+1),b=a+cols;
    assert(p(a).distanceTo(p(b))<1e-6&&n(a).dot(n(b))>.99999,'lacquer seam');
    const center=p(a+cols/4).add(p(b-cols/4)).multiplyScalar(.5);
    for(let i=a;i<=b;i++){
      assert(p(i).sub(center).normalize().dot(n(i))>.7,'inside-out iron');
      const q=pixel(i);
      assert(q.x>1660&&q.x<2040&&q.y>12&&q.y<1010,'print bleed');
      for(const j of [i<b?i+1:null,y<rows?i+cols+1:null]){
        if(j!==null)assert(q.distanceTo(pixel(j))>=512*p(i).distanceTo(p(j)),'undersampled transfer');
      }
    }
  }
  for(let k=0;k<g.index.count;k+=3){
    const [a,b,c]=[k,k+1,k+2].map(i=>g.index.getX(i));
    const face=p(b).sub(p(a)).cross(p(c).sub(p(a))).normalize();
    for(const i of [a,b,c])assert(face.dot(n(i))>.9,'fold in casting');
  }
}
checkArm(arm);
// Check the actual shelf templates without building the rest of the room.
const fittings=fs.readFileSync(path.join(__dirname,'../src/environment/vellara-furnishings.js'),'utf8');
const hanging=[];
const rack=vm.runInNewContext(fittings.split('  return function vellaraFurnishings(')[0]+
  'stock=kit();return fittings;})();vellaraFurnishings',{
    THREE,fbox(){},vellaraSwatches(){},vellaraBobbin(){},
    fput(m,g,f,x,y,z,c,o){
      if(m!=='metal'||y>=0)return;
      const mesh=new THREE.Mesh(g,new THREE.MeshBasicMaterial({side:THREE.DoubleSide}));
      mesh.position.set(x,y,z);mesh.rotation.x=o.rx||0;
      mesh.scale.set(o.sx,o.sy,o.sz);mesh.updateMatrixWorld();
      hanging.push(mesh);
    }
  });
rack(f,0,0,()=>.5).shelves(1.52,'thread',2);
const peg=hanging.find(m=>m.position.x===0&&m.geometry.type==='CylinderGeometry');
const eye=hanging.find(m=>m.geometry.type==='TorusGeometry'&&Math.abs(m.position.x)<.001);
assert(eye&&peg,'missing centre peg or hanging eye');
const pegBounds=new THREE.Box3().setFromObject(peg);
assert(pegBounds.min.z<.001&&pegBounds.max.z>eye.position.z,'peg must reach from plaster through handle');
const ray=new THREE.Raycaster(eye.position,new THREE.Vector3(0,1,0));
const underside=ray.intersectObject(eye,false)[0].point.y;
assert(Math.abs(underside-pegBounds.max.y)<.0006,'handle must bear on the peg');
// The small fittings must meet their supports in the actual generated
// shapes. These probes run in cutting-board coordinates, before batching.
const parts=[];
vm.runInNewContext(src+';vellaraBenchParts', {THREE})(()=>.4,'body','trim',(key,g,x,y,z,tint,o={})=>{
  const mesh=new THREE.Mesh(g,new THREE.MeshBasicMaterial({side:THREE.DoubleSide}));
  mesh.position.set(x,y,z);
  mesh.rotation.set(o.rx||0,o.ry||0,o.rz||0,'YXZ');
  mesh.scale.set(o.sx||1,o.sy||1,o.sz||1);
  mesh.updateMatrixWorld(true);
  parts.push({key,g,mesh});
});
const down=new THREE.Vector3(0,-1,0);
function surface(mesh,x,z){
  return new THREE.Raycaster(new THREE.Vector3(x,1,z),down).intersectObject(mesh,false)[0].point.y;
}
const cloth=parts.find(p=>p.key==='vellaraTailorPrint'&&p.g.type==='PlaneGeometry').mesh;
// A triangle can cut into the lip even when each of its vertices is
// either above the board or beyond its edge. Clip every edge against
// the actual worktop and test the lowest point over the board.
const boardPart=parts.find(p=>p.key==='wood'&&p.g.type==='PlaneGeometry');
const boardBounds=new THREE.Box3().setFromObject(boardPart.mesh);
const fabrics=parts.filter(p=>p.key==='vellaraTailorPrint'&&p.g.type==='PlaneGeometry');
assert.equal(fabrics.length,2,'cloth and measuring tape');
for(const {mesh,g} of fabrics){
  const bounds=new THREE.Box3().setFromObject(mesh);
  assert(bounds.min.x>boardBounds.min.x&&bounds.max.x<boardBounds.max.x);
  assert(bounds.min.z>boardBounds.min.z&&bounds.max.z>boardBounds.max.z);
  const vertex=i=>new THREE.Vector3().fromBufferAttribute(g.attributes.position,g.index.getX(i))
    .applyMatrix4(mesh.matrixWorld);
  let clearance=Infinity;
  for(let k=0;k<g.index.count;k+=3)for(let t=0;t<3;t++){
    const a=vertex(k+t),b=vertex(k+(t+1)%3),lip=boardBounds.max.z;
    if(a.z<=lip)clearance=Math.min(clearance,a.y-boardBounds.max.y);
    if((a.z<=lip)!==(b.z<=lip)){
      const y=a.y+(b.y-a.y)*(lip-a.z)/(b.z-a.z);
      clearance=Math.min(clearance,y-boardBounds.max.y);
    }
  }
  assert(clearance>.0005&&clearance<.0025,'fabric clips or floats above the cutting board');
}
const feet=parts.filter(p=>p.key==='metal'&&p.g.parameters?.depth===.044);
assert.equal(feet.length,2);
for(const {mesh} of feet){
  const box=new THREE.Box3().setFromObject(mesh);
  for(const z of [box.min.z,mesh.position.z,box.max.z]){
    assert(Math.abs(box.min.y-surface(cloth,mesh.position.x,z))<.0007,'unseated foot');
  }
}
const guide=parts.find(p=>p.g.type==='TorusGeometry'&&p.g.parameters.radius===.006).mesh;
const stem=parts.find(p=>p.g.type==='CylinderGeometry'&&p.g.parameters.radiusTop===.0018).mesh;
const support=new THREE.Box3().setFromObject(stem);
assert(support.min.y<surface(parts.find(p=>p.key==='body').mesh,stem.position.x,stem.position.z));
assert(support.intersectsBox(new THREE.Box3().setFromObject(guide)),'unsupported thread guide');
const wire=parts.find(p=>p.g.type==='TubeGeometry'&&p.g.parameters.radius===.00056);
const {radialSegments:sides,tubularSegments:segments,radius:thread}=wire.g.parameters;
const center=i=>{
  const v=new THREE.Vector3();
  for(let k=0;k<sides;k++)v.add(new THREE.Vector3().fromBufferAttribute(wire.g.attributes.position,i*(sides+1)+k));
  return guide.worldToLocal(v.multiplyScalar(1/sides));
};
let through=false;
for(let i=1;i<=segments;i++){
  const a=center(i-1),b=center(i);
  for(let j=0;j<=32;j++){
    const {x,y,z}=a.clone().lerp(b,j/32),distance=Math.hypot(x,y);
    const {radius,tube}=guide.geometry.parameters;
    if(Math.abs(z)<thread&&distance<radius-tube-thread)through=true;
    assert(Math.hypot(distance-radius,z)>tube+thread,'thread intersects guide');
  }
}
assert(through,'thread misses guide');
const cushion=[];
function checkCushion(){
  const {points:foot}=cushion.find(q=>q.m==='ewerBrass');
  const {points:pad}=cushion.find(q=>q.m==='vellaraTailorPrint');
  const base=new THREE.Box3().setFromPoints(foot),body=new THREE.Box3().setFromPoints(pad);
  assert(Math.abs(base.min.y-.922)<1e-6&&Math.abs(base.max.y-body.min.y)<1e-6,'cushion seating');
  // The deepest reel axis is at 185 mm with a 47 mm flange.
  assert(cushion.every(q=>q.points.every(v=>v.z>.232&&v.z<.398)),'spool or cabinet edge');
  const pins=cushion.filter(q=>q.m==='metal'),beads=cushion.filter(q=>q.m==='plain');
  assert.equal(pins.length,7);assert.equal(beads.length,7);
  for(const {g,center,points} of pins){
    // Recover the shaft end from its actual open ring, omitting the UV duplicate.
    const n=g.parameters.radialSegments;
    const end=points.slice(0,n).reduce((v,p)=>v.add(p),new THREE.Vector3()).divideScalar(n);
    assert(beads.some(q=>q.g.parameters.radius<.0021&&q.center.distanceTo(end)<1e-6),'floating bead');
    const entry=center.clone().multiplyScalar(2).sub(end);
    entry.addScaledVector(end.sub(center).normalize(),.003);
    assert(pad.some(v=>v.distanceTo(entry)<1e-6),'pin misses the cloth');
  }
  cushion.length=0;
}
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
  }
  const rgb=g.userData.roomRadiance;
  if(station){
    assert(rgb&&rgb.length===3*position.count&&rgb.every(v=>v>0&&v<2),'invalid workroom transfer');
    if(m==='wood'&&g.parameters.width===1.79&&g.type==='PlaneGeometry')
      contact=Math.min(...rgb)<.4&&Math.max(...rgb)>.9;
  }else assert(!rgb,'worktop light leaked onto shelf stock');
  const v=new THREE.Vector3();
  const sample=station&&(cushion.length>0||m==='ewerBrass'&&x===.581&&z===.307);
  const points=[];
  if(sample)cushion.push({m,g,center:new THREE.Vector3(x,y,z),points});
  for(let i=0;i<position.count;i++){
    assert(v.fromBufferAttribute(normal,i).length()>.99,'collapsed fold');
    v.fromBufferAttribute(position,i).applyMatrix4(mat);
    if(station&&m!=='vellaraTailorPrint')assert(v.z<.4,'hard fitting extends past cabinet');
    if(sample)points.push(v.clone());
    bounds.expandByPoint(v);
  }
}
for(const sample of [0,.999]){
  // Exercise both first-use orders with empty caches. Substitute a
  // texture for image decoding, but load the real worktop transfer.
  const BK={},MAT={},rug=new THREE.Texture(),sites=[];
  const {vellaraTailor,vellaraSwatches,vellaraBobbin,vellaraRunner}=vm.runInNewContext(
    src+'\n'+household+'\n({vellaraTailor,vellaraSwatches,vellaraBobbin,vellaraRunner})',{
    THREE,BK,MAT,fput:mesh,vellaraCounterMaterials(){},SHARED_MATS:new Set(),
    assetBytes(token){assert.equal(token,'@@SALVO_ASSET:assets/props/vellara/workroom.rgb@@');return transfer;},
    shopFinish(m,brightness,site){sites.push(site);m.envMap={site};assert(brightness>0);},
    Batch:class {},rng32:()=>()=>sample,vellaraRoomLayout:()=>[{sides:[]}],
    loadSurfaceTexture:()=>rug,std:o=>new THREE.MeshStandardMaterial(o),put(){},vellaraLitRunner(){},
    freightMaterial(k,w,h,paint){
      assert.equal(k,'vellaraTailorPrint');
      assert.deepEqual([w,h,typeof paint],[2048,2048,'function']);
      assert(!BK[k]);BK[k]={};MAT[k]=new THREE.MeshStandardMaterial({map:new THREE.Texture()});
    },
    fbox:(m,f,x,y,z,w,h,d,c,o)=>mesh(m,new THREE.BoxGeometry(w,h,d),f,x,y,z,c,o)
  });
  const placeRug=()=>vellaraRunner({routes:[]},{w:1,l:2,x:0,z:0,level:0,base:0,seed:4,tile:0},[]);
  if(!sample)placeRug();
  let n=0;
  printed=0;contact=false;station=true;bounds=new THREE.Box3();
  const enamel=sample?'vellaraEnamelEast':'vellaraEnamelWest',room=sample?23:22;
  vellaraTailor(f,0,.91,()=>{n++;return sample;},room);
  checkCushion();
  assert(BK[enamel]&&MAT[enamel]);
  assert.equal(MAT[enamel].map,MAT.vellaraTailorPrint.map);
  assert(MAT[enamel].roughness<.35);
  const saved=MAT[enamel];
  delete BK[enamel];
  vellaraTailor(f,0,.91,()=>sample,room);
  checkCushion();
  assert(BK[enamel]&&MAT[enamel]===saved,'failed to rebatch lacquer after a return');
  const polish=MAT[sample?'vellaraPolishEast':'vellaraPolishWest'];
  assert.equal(polish.envMap.site,saved.envMap.site);
  assert(!polish.map);
  assert.deepEqual(sites,Array(2).fill(sample?'tanners-east':'tanners-west'));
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
  vellaraTailor(f,0,.91,()=>sample);
  assert(BK.vellaraEnamelDomestic&&!MAT.vellaraEnamelDomestic.envMap);
  assert.equal(sites.length,2,'upstairs cabinet reused a shop reflection');
  printed=0;bounds.makeEmpty();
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
