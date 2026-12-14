// node tools/test_vellara_books.cjs
// Exercise both wall and counter runs through the actual fixture builders.
'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const THREE=require('../src/vendor/three-r128.js');
const read=name=>fs.readFileSync(path.join(__dirname,'../src',name),'utf8');
const src=read('environment/vellara-furnishings.js').split('  return function vellaraFurnishings(')[0];
const rng=read('game.js').split('\n').find(s=>s.startsWith('function rng32('));
let atlas,parts;
function freightMaterial(key,w,h,draw,relief,metal,rough){
  assert.equal(key,'vellaraBindings');
  if(atlas)return;
  assert(w===512&&h===512&&relief>0&&metal<.1&&rough>.65);
  const labels=[];
  draw({fillRect(){},strokeRect(){},fillText(s){labels.push(s);},
    getImageData:()=>({data:new Uint8ClampedArray(w*h*4).fill(128)}),
    putImageData:img=>{atlas=img.data;}},w,h);
  assert.equal(new Set(labels.filter(s=>s.length>=5)).size,6,'missing title stamps');
  assert(atlas.some(v=>v>190)&&atlas.some(v=>v<100),'missing wear or stipple');
}
function fput(mat,g,f,x,y,z,c,o){
  if(mat!=='vellaraBindings')return;
  const m=new THREE.Matrix4().makeRotationZ(o.rz||0)
    .scale(new THREE.Vector3(o.sx,o.sy,o.sz)).setPosition(x,y,z);
  const {position,normal,uv}=g.attributes,v=new THREE.Vector3(),box=new THREE.Box3();
  assert(uv.array.every(t=>t>0&&t<1),'UV outside atlas');
  for(let i=0;i<position.count;i++){
    box.expandByPoint(v.fromBufferAttribute(position,i).applyMatrix4(m));
    assert(Math.abs(v.fromBufferAttribute(normal,i).length()-1)<.0001);
  }
  parts.push({g,box});
}
const fittings=vm.runInNewContext(rng+'\n'+src+'stock=kit();return fittings;})();\nvellaraFurnishings',
  {THREE,fput,fbox(){},freightMaterial});
const templates=new Set();
for(const counter of [false,true])for(const size of [0,.999999]){
  parts=[];
  let calls=0;
  const fit=fittings({},0,0,()=>++calls%3?size:(Math.floor(calls/3)-.5)/6);
  if(counter)fit.counter('books');
  else fit.shelves(.56,'books',1);
  assert.equal(calls,counter?26:18,'layout RNG changed');
  assert.equal(parts.length,36);
  let end=counter?-.81:-.234;
  for(let i=0;i<parts.length;i+=6){
    const bounds=new THREE.Box3();
    for(const {box,g} of parts.slice(i,i+6)){bounds.union(box);templates.add(g);}
    const {min,max}=bounds;
    assert(min.x>end&&max.x<(counter?-.390:.234),'books overlap each other, lamp or shelf ends');
    assert(min.z>.0425&&max.z<(counter?.255:.15),'binding exceeds its board');
    assert(Math.abs(min.y-(counter?0:.041))<1e-6&&max.y<.302,'floating or overheight book');
    assert(parts[i+2].box.max.z<parts[i+3].box.max.z,'page block obscures the spine');
    end=max.x;
  }
}
assert.equal(templates.size,14,'expected six shared spines with caps, boards and leaves');
console.log('Vellara bindings: 6 designs, shelf and desk clearances, UVs, normals, seeds and reuse passed');
