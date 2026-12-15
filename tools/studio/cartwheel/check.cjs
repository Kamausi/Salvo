#!/usr/bin/env node
// Regenerate the 4, 12 and 16-spoke assets from the same recipe and read
// them back through the loader actually shipped with Classic.
'use strict';
const assert = require('node:assert/strict');
const {execFileSync} = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const T = require('../../three-classic.cjs');
const native = JSON.parse(execFileSync(process.execPath,[path.join(__dirname,'measure.cjs'),'--points']));

function inspect(model,count){
  const points = new Map(), spokes = [];
  const a = new T.Vector3(), b = new T.Vector3(), c = new T.Vector3(), n = new T.Vector3();
  let triangles = 0;
  assert.equal(model.children.length,count+5);
  for(const child of model.children){
    assert(child.isMesh && child.geometry.index);
    const g = child.geometry, {position,normal,uv} = g.attributes;
    assert.equal(position.count,normal.count);
    assert.equal(position.count,uv.count);
    assert.equal(g.index.count%3,0);
    if(child.name.startsWith('spoke')){
      g.computeBoundingBox();
      const p = g.boundingBox.getCenter(a);
      assert(Math.abs(Math.hypot(p.x,p.y)-(native.spoke.inner+native.spoke.outer)/2)<1e-6);
      spokes.push(Math.atan2(p.y,p.x));
    }
    for(let i=0;i<position.count;i++){
      a.fromBufferAttribute(position,i);
      assert(Math.abs(a.z)<.079 && Math.hypot(a.x,a.y)<.400001);
      assert(Number.isFinite(uv.getX(i)+uv.getY(i)));
      assert(Math.abs(n.fromBufferAttribute(normal,i).length()-1)<1e-6);
      points.set(a.toArray().map(x=>Math.round(x*1e6)).join(','),a.toArray());
    }
    for(let i=0;i<g.index.count;i+=3){
      const v = g.index.getX(i);
      a.fromBufferAttribute(position,v);
      b.fromBufferAttribute(position,g.index.getX(i+1)).sub(a);
      c.fromBufferAttribute(position,g.index.getX(i+2)).sub(a);
      // A cap with six sides has a 30° normal change from vertex to face.
      const alignment = b.cross(c).normalize().dot(n.fromBufferAttribute(normal,v));
      assert(alignment >= Math.cos(Math.PI/6)-1e-5,'Degenerate or reversed face on '+child.name);
      triangles++;
    }
  }
  assert.equal(spokes.length,count);
  assert.equal(triangles,native.triangles+(count-native.spokes)*12);
  spokes.sort((u,v)=>u-v);
  for(let i=1;i<count;i++){
    assert(Math.abs(spokes[i]-spokes[i-1]-2*Math.PI/count)<1e-6);
  }
  if(count!==native.spokes)return;
  // Each vertex of the orthogonal model must have one and only one
  // counterpart on the in-game wheel. Vertical Three.js lookAt segments
  // use a small perturbation to break the parallel-up degeneracy.
  assert.equal(points.size,native.points.length);
  let error=0;
  for(const [x,y,z] of native.points){
    const candidates = [];
    for(const [key,[u,v,w]] of points){
      const dist = Math.hypot(x-u,y-v,z-w);
      if(dist<.00002)candidates.push([key,dist]);
    }
    assert.equal(candidates.length,1,'No unique point match on stock wheel');
    points.delete(candidates[0][0]);
    error = Math.max(error,candidates[0][1]);
  }
  assert.equal(points.size,0);
  console.log(native.points.length+' unique positions · '+triangles+' triangles · '+(error*1e6).toFixed(2)+' µm maximum deviation');
}

async function run(){
  const temp = fs.mkdtempSync(path.join(os.tmpdir(),'salvo-wheel-'));
  try{
    for(const count of [4,12,16]){
      const dest = path.join(temp,count+'.glb');
      const args = [path.join(__dirname,'build.py'),dest];
      if(count!==12)args.push('--spokes',String(count));
      execFileSync('python3',args);
      const bytes = fs.readFileSync(dest);
      execFileSync('python3',args);
      assert(bytes.equals(fs.readFileSync(dest)),'Geometry export drifted');
      const loaded = await new T.GLTFLoader().parseAsync(Uint8Array.from(bytes).buffer,'');
      inspect(loaded.scene,count);
    }
  }finally{
    fs.rmSync(temp,{recursive:true,force:true});
  }
}
run().catch(e=>{console.error(e);process.exitCode=1;});
