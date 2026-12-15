// Animate the cooked mesh on real, wind-displaced sage tips at simulation scale.
'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const THREE=require('./three-classic.cjs');
const file=name=>fs.readFileSync(path.join(__dirname,'../src',name));
const meta=JSON.parse(file('assets/props/vellara/anima/white.json'));
const game=file('game.js').toString();
const V=THREE.Vector3,draws=[];
const env={THREE,assetBytes:require('./asset-bytes.cjs'),std:()=>new THREE.MeshStandardMaterial(),
  MAPID:0,MAT:{},BK:{},DUMMY:new THREE.Object3D(),SHARED_MATS:new Set(),GRASS_T:{value:0},
  Batch:class{add(g,m){draws.push({g,m:m.clone()});}}};
const {townVerge:plants,vellaraWhite:animal,propSources}=vm.runInNewContext([
  game.match(/^function rng32\(.+$/m)[0],
  game.slice(game.indexOf('function put(mat,'),game.indexOf('function seg(mat,')),
  ...['props','vellara-herbarium','verge','vellara-fronds','vellara-white'].map(name=>file('environment/'+name+'.js')),
  '({townVerge,vellaraWhite,propSources})'
].join('\n'),env);
const X=new WebAssembly.Instance(new WebAssembly.Module(file('assets/sim.wasm'))).exports;
X.sim_set_map(0);X.sim_set_mode(0);X.sim_init(1123,0,1,1,30);
const checksum=X.sim_checksum();
const boxes=new Float32Array(X.memory.buffer,X.sim_boxes(),7*X.sim_box_count());
for(let i=0;i<boxes.length;i+=7){
  const [x0,,z0,x1,h,z1,kind]=boxes.subarray(i,i+7);
  if(kind===10)plants.bed({i:i/7,cx:(x0+x1)/2,cz:(z0+z1)/2,h});
}
assert.equal(plants.blooms.size,4);
const sage=propSources.get('verge_sage'),spikes=draws.filter(d=>d.g===sage);
assert.equal(spikes.length,12);
// Keep the independently evaluated wind in sync with the live shader.
const shader={vertexShader:'#include <begin_vertex>',fragmentShader:'',uniforms:{}};
env.MAT.townHerb.onBeforeCompile(shader);
assert.equal(shader.uniforms.leafClock,env.GRASS_T);
for(const term of ['dot(position.xz,vec2(1.35,-.48))-leafClock*2.7',
    'sin(wave)+.34*sin(2.4*wave+position.y*13.)','uv.y*twitch*vec3(.83,-.23,.57)'])
  assert(shader.vertexShader.replace(/\s/g,'').includes(term),'update petal wind sampling');
const wind=new V(.83,-.23,.57);
function blow(out,p,weight,t){
  const phase=p.x*1.35-.48*p.z-2.7*t;
  return out.copy(p).addScaledVector(wind,
    weight*(Math.sin(phase)+.34*Math.sin(2.4*phase+p.y*13)));
}
// A virtual midpoint can track the highest vertex while all six legs
// float clear of the bloom. Test the actual deformed triangles underfoot.
function flower({pos}){
  const {position:p,uv}=sage.attributes;
  let apex=0;
  for(let i=1;i<p.count;i++)if(p.getY(i)>p.getY(apex))apex=i;
  const tip=new V().fromBufferAttribute(p,apex);
  const spike=spikes.find(({m})=>tip.clone().applyMatrix4(m).distanceTo(pos)<1e-6);
  assert(spike,'no submitted sage beneath the landing');
  const verts=new Map(),faces=[];
  for(let i=0;i<p.count;i++){
    const v=new V().fromBufferAttribute(p,i).applyMatrix4(spike.m);
    v.set(Math.fround(v.x),Math.fround(v.y),Math.fround(v.z));
    if(v.distanceTo(pos)<.025)verts.set(i,{p:v,weight:uv.getY(i),now:new V()});
  }
  const index=sage.index.array;
  for(let i=0;i<index.length;i+=3){
    const a=verts.get(index[i]),b=verts.get(index[i+1]),c=verts.get(index[i+2]);
    if(a&&b&&c)faces.push([a.now,b.now,c.now]);
  }
  const ray=new THREE.Ray(new V(),new V(0,-1,0)),hit=new V();
  return (feet,body,t)=>{
    for(const v of verts.values())blow(v.now,v.p,v.weight,t);
    body.updateWorldMatrix(true,false);
    let worst=0;
    for(const [j,leg] of feet.entries()){
      ray.origin.copy(leg).applyMatrix4(body.matrixWorld);
      const y=ray.origin.y;
      ray.origin.y+=.003;
      let top=-Infinity;
      for(const [a,b,c] of faces)if(ray.intersectTriangle(a,b,c,false,hit))top=Math.max(top,hit.y);
      assert(Number.isFinite(top),'no petal under foot '+j+' at '+t+'s');
      const gap=Math.abs(y-top);
      assert(gap<.0002,'foot '+j+' at '+t+'s misses its petal by '+(1000*gap).toFixed(3)+' mm');
      worst=Math.max(worst,gap);
    }
    return worst;
  };
}
function footPoints(body){
  const {position:p}=body.geometry.attributes;
  const vertices=Array.from({length:p.count},(_,i)=>new V().fromBufferAttribute(p,i));
  return Array.from({length:6},(_,i)=>{
    const point=new V(...meta.anchors['foot'+i]);
    const foot=vertices.find(v=>v.distanceTo(point)<1e-6);
    assert(foot,'missing leg on cooked butterfly');
    return foot;
  });
}
const group=new THREE.Group(),damage=new Uint8Array(4096);
animal.install(group,plants.blooms);
assert.equal(group.children.length,2);
let landings=0,maxGap=0;
for(const root of group.children){
  assert.equal(root.userData.partId,undefined);
  assert.equal(root.userData.partIds,undefined);
  const {box,tips}=plants.blooms.get(root.userData.planter);
  const body=root.children[0],feet=footPoints(body),contacts=tips.map(flower);
  const eye=new THREE.Vector3(box.cx,1.62,box.cz+1);
  assert.equal(root.children.length,5);
  for(const [i,m] of root.children.entries()){
    const part=meta.parts[i];
    assert.equal(m.geometry.attributes.position.count,part.vertices);
    assert.equal(m.geometry.index.count,3*part.triangles);
    assert(m.position.distanceTo(new THREE.Vector3(...part.pivot))<1e-9);
    assert.equal(m.geometry.attributes.color.count,part.vertices);
    assert.equal(m.material.side,part.doubleSided?THREE.DoubleSide:THREE.FrontSide);
  }
  let last=null,moves=0;
  const visited=new Set();
  for(let i=0;i<1200;i++){
    const t=i/60;
    animal.update(t,eye,false,false,damage);
    assert(root.visible);
    assert(group.children.filter(m=>m.visible).length===1);
    const here=root.position,dx=here.x-box.cx,dz=here.z-box.cz;
    assert(Math.hypot(dx,dz)>.196&&Math.hypot(dx,dz)<.69,'flight outside the planter or inside trunk');
    if(last){
      const step=here.distanceTo(last);
      assert(step<.041,'snapped position at takeoff or landing');
      moves+=step;
    }
    last=here.clone();
    const foot=root.localToWorld(new THREE.Vector3(...meta.anchors.landing));
    for(const [j,{pos:p,weight}] of tips.entries()){
      const expected=blow(new V(),p,weight,t);
      if(foot.distanceTo(expected)<1e-6){
        maxGap=Math.max(maxGap,contacts[j](feet,body,t));
        visited.add(j);landings++;
      }
    }
    if(process.argv.includes('--marks')&&i===0)console.log(box.i,box.cx,box.cz,foot.toArray(),tips.map(k=>k.pos.toArray()));
  }
  assert.equal(visited.size,3);
  assert(moves>2);
  // A resting butterfly still needs to follow its swaying flower.
  let still;
  for(const t of [3,5]){
    animal.update(t,eye,false,true,damage);
    const wing=root.children[1].quaternion;
    if(still)assert(still.equals(wing),'reduced motion should hold wing pose');
    still=wing.clone();
    const centre=root.localToWorld(new V(...meta.anchors.landing));
    const j=tips.findIndex(({pos,weight})=>blow(new V(),pos,weight,t).distanceTo(centre)<1e-6);
    assert(j>=0,'reduced motion left the butterfly in midair');
    maxGap=Math.max(maxGap,contacts[j](feet,body,t));
  }
  animal.update(3,eye,true,false,damage);assert(!root.visible);
  damage[4*(box.i+1)]=255;
  animal.update(3,eye,false,false,damage);assert(!root.visible);
  damage.fill(0);
  animal.update(3,new V(box.cx+8,1.62,box.cz),false,false,damage);assert(!root.visible);
  animal.update(3,eye,false,false,damage);assert(root.visible);
}
animal.install(new THREE.Group(),new Map());
assert.equal(checksum,X.sim_checksum());
assert(landings>1200&&landings<1700);
console.log('AnimaJS small whites on 6 live flower tips,',landings,'frames of contact,',
  (1000*maxGap).toFixed(3),'mm maximum foot gap.');
