#!/usr/bin/env node
// Bake the two cutting boards independently of room light and direct sun.
// node tools/studio/workroom.cjs --bake /path/to/nearfield output-folder
// node tools/studio/workroom.cjs --check
'use strict';
const fs=require('node:fs'),path=require('node:path'),os=require('node:os'),vm=require('node:vm');
const {execFileSync}=require('node:child_process');
const {createHash}=require('node:crypto');
const assert=require('node:assert/strict');
const THREE=require('../three-classic.cjs');
const root=path.join(__dirname,'../..'),assets=path.join(root,'src/assets/props/vellara');
const read=p=>fs.readFileSync(path.join(root,p),'utf8');
const digest=d=>createHash('sha256').update(d).digest('hex');
const game=read('src/game.js'),station=read('src/environment/vellara-tailor.js');
const {rng32,vellaraBenchParts}=vm.runInNewContext(
  game.match(/^function rng32\(.+$/m)[0]+'\n'+station+'\n({rng32,vellaraBenchParts})',{THREE});
const samples=768,bounces=5;
// Approximate the diffuse return of printed stock with a dye average.
// Metallic parts scatter little diffuse colour. Specular is left to PMREM.
function reflectance(key,g,tint){
  if(key==='vellaraEnamel')return [.028,.03,.034];
  const fabric=key==='vellaraTailorPrint';
  const color=new THREE.Color(tint).convertSRGBToLinear();
  if(fabric){
    const uv=g.attributes.uv;
    const tile=Math.floor(uv.getX(0)*4)+4*Math.floor((1-uv.getY(0))*2);
    const paints=['#53716a','#924a37','#d5cbb3','#54586b','#ab7145','#c7d2bf','#ddd9d0','#d6a660'];
    color.multiply(new THREE.Color(paints[tile]).convertSRGBToLinear());
  }
  const weight=key==='metal'||key==='vellaraPolish'||key==='ewerBrass'?.13:key==='wood'?.49:.82;
  return color.toArray().map(c=>Math.max(.023,c*weight));
}
const point=v=>v.toArray().map(q=>Math.round(1e6*q)*1e-6).join(' ');
function exportBench(room){
  const vertices=[],triangles=[],board=[];
  vellaraBenchParts(rng32(8507*room),'vellaraEnamel','vellaraPolish',(key,g,x,y,z,tint,o={})=>{
    const matrix=new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(o.rx||0,o.ry||0,o.rz||0,'YXZ'));
    matrix.scale(new THREE.Vector3(o.sx||1,o.sy||1,o.sz||1)).setPosition(x,y,z);
    const normal=new THREE.Matrix3().getNormalMatrix(matrix);
    const {position:P,normal:N}=g.attributes;
    const coords=[],v=new THREE.Vector3(),n=v.clone();
    for(let i=0;i<P.count;i++){
      const p=point(v.fromBufferAttribute(P,i).applyMatrix4(matrix));
      if(key==='wood'&&g.type==='PlaneGeometry')board.push([vertices.length,v.x,v.z]);
      coords.push(p);
      vertices.push(p+' '+point(n.fromBufferAttribute(N,i).applyNormalMatrix(normal)));
    }
    const colour=reflectance(key,g,tint).map(x=>x.toFixed(4)).join(' ');
    const at=i=>coords[g.index?g.index.getX(i):i];
    for(let i=0;i<(g.index?.count??P.count);i+=3)
      triangles.push([at(i),at(i+1),at(i+2),colour].join(' '));
  });
  const encode=a=>a.length+'\n'+a.join('\n')+'\n';
  const points=encode(vertices),faces=encode(triangles);
  return {points,faces,board,layout:{room,vertices:vertices.length,triangles:triangles.length,
    pointsSHA256:digest(points),facesSHA256:digest(faces)}};
}

function checkBoard(board,bytes){
  // Separate the unused right corner from two persistently shaded
  // footprints. Measure raw transfer, before blending in the renderer.
  function sample(cx,cz){
    const indices=board.filter(([,x,z])=>Math.abs(x-cx)<.026&&Math.abs(z-cz)<.026);
    assert(indices.length>=16,'missing cutting board receiver');
    return indices.reduce((sum,[i])=>sum+bytes[3*i]+bytes[3*i+1]+bytes[3*i+2],0)/(765*indices.length);
  }
  assert(sample(.826,.288)>.97,'blocked outer corner');
  for(const average of [sample(0,.213),sample(.581,.307)])
    assert(average>.05&&average<.4,'missing contact or crushed black under the machine or cushion');
}

function run(){
  const [action,tracer,out]=process.argv.slice(2);
  const check=action==='--check';
  if(!check&&!(action==='--bake'&&tracer&&out))throw Error('Use --check or --bake TRACER OUT_DIR');
  const target=check?assets:path.resolve(out);
  const data=path.join(target,'workroom.rgb'),manifest=path.join(target,'workroom.json');
  const layout=[],parts=[],boards=[];
  const scratch=check?null:fs.mkdtempSync(path.join(os.tmpdir(),'salvo-workroom-'));
  try{
    for(const room of [22,23]){
      const scene=exportBench(room);
      layout.push(scene.layout);
      boards.push(scene.board);
      if(check)continue;
      const inputs=['points','faces','rgb'].map(s=>path.join(scratch,s));
      fs.writeFileSync(inputs[0],scene.points);
      fs.writeFileSync(inputs[1],scene.faces);
      const result=JSON.parse(execFileSync(path.resolve(tracer),[...inputs,String(samples),'1'],{encoding:'utf8'}));
      assert(result.points===scene.layout.vertices&&result.samples===samples&&
        result.bounces===bounces&&result.radius===.1,'incorrect tracer settings');
      console.log('Room',room,result);
      const bytes=fs.readFileSync(inputs[2]);
      assert.equal(bytes.length,scene.layout.vertices*3);
      parts.push(bytes);
    }
  }finally{
    if(scratch)fs.rmSync(scratch,{recursive:true,force:true});
  }
  const bytes=check?fs.readFileSync(data):Buffer.concat(parts);
  assert.equal(layout[0].vertices,layout[1].vertices);
  assert.equal(bytes.length,6*layout[0].vertices);
  assert(!bytes.subarray(0,bytes.length/2).equals(bytes.subarray(bytes.length/2)),'identical layouts');
  boards.forEach((board,i)=>checkBoard(board,bytes.subarray(i*bytes.length/2)));
  const meta={format:'linear RGB8 diffuse transfer, west then east',samples,bounces,radiusMetres:.1,
    layout,sha256:digest(bytes)};
  if(check)assert.deepEqual(JSON.parse(fs.readFileSync(manifest,'utf8')),meta,'stale workroom transfer');
  else{
    fs.mkdirSync(target,{recursive:true});
    fs.writeFileSync(data,bytes);
    fs.writeFileSync(manifest,JSON.stringify(meta,null,2)+'\n');
  }
  console.log('Tanners’ Lane',layout[0].vertices,'vertices and',layout[0].triangles,'input triangles per shop,',digest(bytes));
}
run();
