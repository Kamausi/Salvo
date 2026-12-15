// Shared adapter between a shop's local put() calls and the Pier nearfield tracer.
'use strict';
const fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const {execFileSync}=require('node:child_process');
const {createHash}=require('node:crypto');
const assert=require('node:assert/strict');
const THREE=require('../three-classic.cjs');

const digest=d=>createHash('sha256').update(d).digest('hex');
const point=v=>v.toArray().map(q=>Math.round(1e6*q)*1e-6).join(' ');
const encode=a=>a.length+'\n'+a.join('\n')+'\n';

// Preserve vertex order, including UV seams. The collector receives absolute
// indices into the resulting RGB buffer and unrounded local scene positions.
function exportParts(build,reflectance,collectVertex){
  const vertices=[],triangles=[];
  build((key,g,x,y,z,tint,o={})=>{
    const matrix=new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(o.rx||0,o.ry||0,o.rz||0,'YXZ'));
    matrix.scale(new THREE.Vector3(o.sx||1,o.sy||1,o.sz||1)).setPosition(x,y,z);
    const normal=new THREE.Matrix3().getNormalMatrix(matrix);
    const {position:P,normal:N}=g.attributes;
    const coords=[],v=new THREE.Vector3(),n=v.clone();
    for(let i=0;i<P.count;i++){
      const p=point(v.fromBufferAttribute(P,i).applyMatrix4(matrix));
      collectVertex?.(key,g,vertices.length,v.x,v.y,v.z);
      coords.push(p);
      vertices.push(p+' '+point(n.fromBufferAttribute(N,i).applyNormalMatrix(normal)));
    }
    const colour=reflectance(key,g,tint).map(x=>x.toFixed(4)).join(' ');
    const at=i=>coords[g.index?g.index.getX(i):i];
    for(let i=0;i<(g.index?.count??P.count);i+=3)
      triangles.push([at(i),at(i+1),at(i+2),colour].join(' '));
  });
  const points=encode(vertices),faces=encode(triangles);
  return {points,faces,layout:{vertices:vertices.length,triangles:triangles.length,
    pointsSHA256:digest(points),facesSHA256:digest(faces)}};
}

function bakeParts(tracer,scene,samples=768,bounces=5){
  const scratch=fs.mkdtempSync(path.join(os.tmpdir(),'salvo-contact-'));
  try{
    const inputs=['points','faces','rgb'].map(s=>path.join(scratch,s));
    fs.writeFileSync(inputs[0],scene.points);
    fs.writeFileSync(inputs[1],scene.faces);
    // The CLI takes sample count then worker count. Bounce depth and
    // transfer radius are compiled into the tracer and checked on return.
    const result=JSON.parse(execFileSync(path.resolve(tracer),[...inputs,String(samples),'1'],{encoding:'utf8'}));
    assert(result.points===scene.layout.vertices&&result.samples===samples&&
      result.bounces===bounces&&result.radius===.1,'incorrect tracer settings');
    const bytes=fs.readFileSync(inputs[2]);
    assert.equal(bytes.length,scene.layout.vertices*3);
    return bytes;
  }finally{
    fs.rmSync(scratch,{recursive:true,force:true});
  }
}

module.exports={exportParts,bakeParts};

/** Pack variable-length transfer records in the same order used by the game. */
function atlas(name,target,rows,tracer,reflectance){
  const check=!tracer;
  const data=path.join(target,name+'.rgb'),meta=path.join(target,name+'.json');
  const raw=check?fs.readFileSync(data):null;
  const samples=768,bounces=5,layout=[],chunks=[];
  const header=Buffer.alloc(4*(rows.length+1));
  let at=header.length;
  for(const {build,...info} of rows){
    header.writeUInt32LE(at,layout.length*4);
    const scene=exportParts(build,reflectance);
    const end=at+scene.layout.vertices*3;
    const bytes=check?raw.subarray(at,end):bakeParts(tracer,scene,samples,bounces);
    assert.equal(bytes.length,end-at);
    assert(bytes.some(c=>c<64)&&bytes.some(c=>c>243),'lost contact or skylight in '+JSON.stringify(info));
    layout.push({...info,...scene.layout,transferSHA256:digest(bytes)});
    if(!check)chunks.push(bytes);
    console.log(name,info,scene.layout.vertices,'vertices',digest(bytes).slice(0,12));
    at=end;
  }
  header.writeUInt32LE(at,layout.length*4);
  const bytes=check?raw:Buffer.concat([header,...chunks]);
  assert.equal(bytes.length,at);
  assert(header.equals(bytes.subarray(0,header.length)));
  const manifest={format:'uint32 LE byte offsets + linear RGB8 diffuse transfer',
    samples,bounces,radiusMetres:.1,layout,sha256:digest(bytes)};
  if(check)assert.deepEqual(JSON.parse(fs.readFileSync(meta,'utf8')),manifest,'stale '+name);
  else{
    fs.mkdirSync(target,{recursive:true});
    fs.writeFileSync(data,bytes);
    fs.writeFileSync(meta,JSON.stringify(manifest,null,2)+'\n');
  }
  console.log(name,bytes.length,'bytes',digest(bytes));
}
module.exports.atlas=atlas;
