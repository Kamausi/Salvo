// node tools/test_vellara_trough.cjs
// Exercise the same unbatched surfaces used to bake the two shop interiors.
'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const THREE=require('./three-classic.cjs');
const read=f=>fs.readFileSync(path.join(__dirname,'../src',f),'utf8');
const game=read('game.js');
const make=new Function('THREE',[
  game.slice(game.indexOf('function rng32('),game.indexOf('let RND =')),
  read('environment/vellara-trough.js'),'return vellaraTrough;'
].join('\n'))(THREE);

function build(east){
  const hash=crypto.createHash('sha256'),meshes=[];
  const feet=make((key,g,x,y,z,tint,o={})=>{
    assert(['vellaraBoards','metal','vellaraDuck','vellaraCrust'].includes(key),key);
    assert.match(tint,/^#[\da-f]{6}$/i);
    const mesh=new THREE.Mesh(g,new THREE.MeshBasicMaterial());
    mesh.name=key;
    mesh.position.set(x,y,z);
    mesh.rotation.set(o.rx||0,o.ry||0,o.rz||0,'YXZ');
    mesh.scale.set(o.sx||1,o.sy||1,o.sz||1);
    mesh.updateMatrixWorld();
    hash.update(JSON.stringify([key,tint,mesh.matrixWorld.elements]));
    for(const attr of [g.index,g.attributes.position,g.attributes.normal,g.attributes.uv])hash.update(attr.array);
    for(const gain of [g.userData.roomRadiance,g.userData.hearthLight,g.attributes.uv2?.array])if(gain)hash.update(gain);
    meshes.push(mesh);
  },east);
  hash.update(JSON.stringify(feet));
  return {feet,meshes,digest:hash.digest('hex')};
}

const V=THREE.Vector3,near=(a,b,msg)=>assert(Math.abs(a-b)<1e-6,msg);
function audit({feet,meshes},east){
  const timber=[],cloth=[],bread=[],ground=[];
  const a=new V(),b=new V(),c=new V(),u=new THREE.Vector2(),v=u.clone(),w=u.clone();
  let vertices=0;
  for(const m of meshes){
    const g=m.geometry,{position:p,normal:n,uv}=g.attributes;
    const {roomRadiance:rgb,hearthLight:gain}=g.userData;
    vertices+=p.count;
    if(gain)assert.equal(gain.length,p.count);
    if(rgb)assert.equal(rgb.length,3*p.count);
    if(gain||rgb)assert((gain||rgb).every(x=>Number.isFinite(x)&&x>0));
    const footprint=new THREE.Box3();
    for(let j=0;j<p.count;j++){
      const {x,y,z}=a.fromBufferAttribute(p,j).applyMatrix4(m.matrixWorld);
      assert(Math.abs(x)<=.585&&Math.abs(z)<=.148&&y>=-1e-7&&y<=.64,'outside reserved bay');
      if(y<1e-6)footprint.expandByPoint(a);
      near(b.fromBufferAttribute(n,j).length(),1,'invalid normal');
      if(m.name==='vellaraDuck')assert(uv.getY(j)>.2&&uv.getY(j)<1,'printed label on towel');
      if(m.name==='vellaraCrust'){
        const t=(y-.372)/.155;
        assert(Math.abs(z)<.078+.037*t&&Math.abs(x)<.482+.064*t,'loaf enters stave');
      }
    }
    if(!footprint.isEmpty())ground.push(footprint);
    // Guard the tangent basis for the board relief and photographic crust.
    const id=g.index.array;
    for(let j=0;j<id.length;j+=3){
      a.fromBufferAttribute(p,id[j]);b.fromBufferAttribute(p,id[j+1]);c.fromBufferAttribute(p,id[j+2]);
      u.fromBufferAttribute(uv,id[j]);v.fromBufferAttribute(uv,id[j+1]);w.fromBufferAttribute(uv,id[j+2]);
      assert(b.sub(a).cross(c.sub(a)).length()>1e-9,'degenerate face');
      assert(Math.abs(v.sub(u).cross(w.sub(u)))>1e-9,'collapsed UV');
    }
    m.bounds=new THREE.Box3().setFromObject(m);
    if(m.name==='vellaraBoards')timber.push(m);
    if(m.name==='vellaraDuck')cloth.push(m);
    if(m.name==='vellaraCrust')bread.push(m);
  }
  assert(vertices>=10000&&vertices<=25000,'trough vertex budget');
  assert.equal(ground.length,4);
  assert.equal(feet.length,4);
  for(const box of ground){
    const {x,z}=box.getCenter(a),{x:w,z:d}=box.getSize(b);
    const foot=feet.find(f=>Math.hypot(f.x-x,f.z-z)<1e-6);
    assert(foot&&w>.04&&d>.03,'missing flat foot');
    near(w,foot.w,'contact width');
    near(d,foot.d,'contact depth');
  }
  const ray=new THREE.Raycaster();
  function hit(meshes,x,y,z,dy){
    ray.set(a.set(x,y,z),b.set(0,dy,0));
    const [result]=ray.intersectObjects(meshes,false);
    assert(result,'unseated component');
    return result.point.y;
  }
  const liner=cloth.find(m=>m.bounds.min.x<-.42&&m.bounds.max.x>.42);
  const hem=cloth.find(m=>m.bounds.max.z>.14&&m.bounds.min.y<.37);
  assert(liner&&hem&&hem.bounds.max.y>.55,'lost gathered towel');
  assert.equal(hem.bounds.getCenter(a).x>0,east);
  const folds=new THREE.Box3(),p=hem.geometry.attributes.position;
  for(let i=0;i<p.count;i++){
    a.fromBufferAttribute(p,i).applyMatrix4(hem.matrixWorld);
    if(a.z<.104)folds.expandByPoint(a); // Free corners hang in front of the box.
  }
  assert(!folds.isEmpty());
  assert.equal(bread.length,3);
  for(const m of bread){
    const {position:p,uv2:score}=m.geometry.attributes;
    assert.equal(score.count,p.count);
    assert(score.array.every(x=>x>=0&&x<=1));
    let cut=0,dust=0;
    for(let i=0;i<p.count;i++){
      if(score.getX(i)>.65)cut++;
      if(score.getX(i)<.03&&score.getY(i)>.6)dust++;
      if(p.getY(i)<.001)assert.equal(score.getX(i)+score.getY(i),0,'flour or cut on flattened base');
    }
    assert(cut>100&&dust>100,'lost crumb or flour on crown');
    assert(m.bounds.max.y>.575,'crown hidden by the lip');
    assert(m.bounds.max.z<.095&&!folds.intersectsBox(m.bounds),'towel intersects crown');
    for(const other of bread)if(m!==other)assert(!m.bounds.intersectsBox(other.bounds),'loaves overlap');
    // Probe the actual underside at the centre and near the edges of its foot.
    for(const [dx,dz] of [[0,0],[-.043,0],[.043,0],[0,-.03],[0,.03]]){
      const x=m.position.x+dx,z=m.position.z+dz;
      const low=hit([m],x,.38,z,1),top=hit([liner],x,.65,z,-1);
      near(low,top,'bread not sitting on cloth');
      const thickness=top-hit(timber,x,.5,z,-1);
      assert(thickness>0&&thickness<.002,'cloth lifted off the base');
    }
  }
  return vertices;
}

const west=build(false),east=build(true);
assert.equal(west.digest,build(false).digest,'unstable west bake');
assert.equal(east.digest,build(true).digest,'unstable east bake');
assert.notEqual(east.digest,west.digest);
console.log('Vellara bakery troughs checked, vertices per shop',audit(west,false),audit(east,true));
