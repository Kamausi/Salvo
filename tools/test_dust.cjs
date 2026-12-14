// node tools/test_dust.cjs — replay the actual instanced draw without a DOM.
'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const {createHash}=require('node:crypto');
const THREE=require('../src/vendor/three-r128.js');
const source=fs.readFileSync(path.join(__dirname,'../src/environment/dust.js'),'utf8');
const globals={THREE,WEATHER:0,SUN:new THREE.Vector3(.46,.71,.54).normalize()};
const dust=vm.runInNewContext(source+'\nSalvoDust',globals);
const origin={x:0,y:0,z:0};

function play(map,kind='concrete'){
  const scene=new THREE.Scene(),fx=dust.create(scene,map);
  assert.equal(scene.children.length,1);
  const [mesh]=scene.children,{instanceMatrix:buffer,material:mat}=mesh;
  const data=buffer.array,hash=createHash('sha256');
  assert.equal(buffer.count,64);
  assert(!mesh.visible&&mesh.isInstancedMesh&&mat.transparent&&!mat.depthWrite);
  const resources=new Set([mesh,mesh.geometry,mat,mat.uniforms.clouds.value]);
  for(const obj of resources)obj.addEventListener('dispose',()=>assert(resources.delete(obj)));
  function tick(){
    fx.tick();
    assert.equal(mesh.visible,mesh.count>0);
    assert.equal(mesh.instanceMatrix,buffer);
    assert(mesh.count<=buffer.count);
    const live=data.subarray(0,16*mesh.count);
    assert(live.every(Number.isFinite));
    for(let i=0;i<live.length;i+=16){
      assert(live[i]>0&&live[i]<3.5&&live[i+5]>0);
      assert(live[i+7]>=0&&live[i+7]<=.55);
      assert(live[i+13]>=.1199);
    }
    hash.update(live);
  }
  fx.burst(origin,11213,true,kind);
  tick();
  assert.equal(mesh.count,map===0?2:3);
  const early=data[29];
  for(let j=1;j<26;j++)tick();
  if(map===0){
    assert.equal(mat.uniforms.sun.value,globals.SUN);
    assert(data[13]<=.301&&data[29]>early+.45,'Expected a low skirt and rising curl');
    assert(data[5]<data[0]*.4&&data[21]>data[16]*.9);
    assert(Math.abs(data[19])>.4,'Missing loft rotation');
    globals.WEATHER=1;tick();
    assert(mat.uniforms.daylight.value<.5);
    globals.WEATHER=0;tick();
    assert.equal(mat.uniforms.daylight.value,1);
  }
  for(let j=0;j<88;j++)tick();
  assert(!mesh.visible);
  fx.burst({x:0,y:2,z:0},17,false,kind);
  for(let j=0;j<28;j++)tick();
  assert.equal(mesh.count,2);
  assert(data[13]<2&&data[29]<2,'Joint powder should descend');
  for(let i=0;i<300;i++)fx.burst(origin,i,true,kind);
  tick();
  assert.equal(mesh.count,64);
  for(let j=0;j<88;j++)tick();
  assert.equal(mesh.count,0);
  fx.dispose();
  assert(!resources.size&&!scene.children.length);
  return hash.digest('hex');
}

assert.equal(play(),play(1));
const lime=play(0);
assert.equal(lime,play(0));
assert.notEqual(lime,play(0,'wood'));
assert.notEqual(lime,play(0,'metal'));
console.log('Dust passed replay, contact, curl, weather, pool saturation and disposal.');
