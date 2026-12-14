// node tools/test_dust.cjs — inspect the actual instanced draws without a DOM.
'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const {createHash}=require('node:crypto');
const THREE=require('../src/vendor/three-r128.js');
const source=fs.readFileSync(path.join(__dirname,'../src/environment/dust.js'),'utf8');
const globals={THREE,WEATHER:0,SUN:new THREE.Vector3(.46,.71,.54).normalize()};
const dust=vm.runInNewContext(source+'\nSalvoDust',globals);
const origin={x:0,y:0,z:0};
const panel={x0:-1,x1:1,z0:-.12,z1:.12,y0:0,h:1.5};
const small={...panel,h:.07};

function play(map,kind='concrete'){
  const scene=new THREE.Scene(),fx=dust.create(scene,map);
  assert.equal(scene.children.length,2);
  const [mesh,grit]=scene.children,{instanceMatrix:buffer,material:mat}=mesh;
  const {instanceMatrix:stones,instanceColor:colors}=grit;
  const data=buffer.array,positions=stones.array;
  assert.equal(buffer.count,192);
  assert.equal(stones.count,512);
  assert.equal(colors.count,stones.count);
  assert(!mesh.visible&&mesh.isInstancedMesh&&mat.transparent&&!mat.depthWrite);
  assert(!grit.visible&&grit.isInstancedMesh&&!grit.material.transparent&&grit.material.depthWrite);
  assert.equal(mat.uniforms.sun.value,globals.SUN);
  const resources=new Set([mesh,mesh.geometry,mat,mat.uniforms.clouds.value,grit,grit.geometry,grit.material]);
  for(const obj of resources)obj.addEventListener('dispose',()=>assert(resources.delete(obj)));

  function tick(){
    fx.tick();
    assert.equal(mesh.instanceMatrix,buffer);
    assert.equal(grit.instanceMatrix,stones);
    assert.equal(grit.instanceColor,colors);
    for(const draw of [mesh,grit]){
      assert.equal(draw.visible,draw.count>0);
      assert(draw.count<=draw.instanceMatrix.count);
      const live=draw.instanceMatrix.array.subarray(0,16*draw.count);
      assert(live.every(Number.isFinite));
      for(let i=0;i<live.length;i+=16){
        if(draw===mesh){
          assert(live[i]>0&&live[i]<3.5&&live[i+5]>0);
          assert(live[i+7]>=0&&live[i+7]<=.55);
          assert(live[i+13]>=live[i+4]+.1199,'Dust below support');
        }else{
          assert(live[i+13]>=.016,'Stone below ground');
          assert.equal(live[i+15],1);
          assert(Math.hypot(live[i],live[i+1],live[i+2])<.04);
        }
      }
    }
  }
  function replay(){
    fx.reset();
    assert.equal(mesh.count+grit.count,0);
    const hash=createHash('sha256');
    fx.burst(origin,11213,true,kind,panel);
    const y=[];
    for(let t=0;t<115;t++){
      tick();
      if(t===0){
        assert(mesh.count>=6&&mesh.count<=10);
        assert(grit.count>=20&&grit.count<=30);
      }
      if(t<3)y.push(positions[13]);
      if(t===25){
        assert(data[13]<=.301&&data[29]>.46,'Expected a low skirt and rising curl');
        assert(data[5]<data[0]*.5&&data[21]>data[16]*.9);
        assert(Math.abs(data[19])>.4,'Missing loft rotation');
      }
      hash.update(data.subarray(0,16*mesh.count));
      hash.update(positions.subarray(0,16*grit.count));
      hash.update(colors.array.subarray(0,3*grit.count));
    }
    assert(Math.abs((y[2]-2*y[1]+y[0])*3600+16.5)<.001,'Unexpected acceleration');
    assert(!mesh.visible&&!grit.visible);
    return hash.digest('hex');
  }

  const digest=replay();
  fx.burst({x:0,y:2,z:0},17,false,kind,small);
  for(let j=0;j<28;j++)tick();
  assert.equal(mesh.count,2);
  assert(data[13]<2&&data[29]<2,'Joint powder should descend');
  fx.reset();
  fx.burst({x:0,y:2.82,z:0},77,false,kind,{...panel,h:5.64,role:'wall'});
  tick();
  const levels=Array.from({length:mesh.count},(_,i)=>data[16*i+13]);
  assert(Math.min(...levels)<.3&&Math.max(...levels)>1,'Wall dust should reach the foot of the panel');
  fx.reset();
  globals.WEATHER=1;
  fx.burst({x:0,y:3,z:0},5,true,kind,{...panel,y0:3,h:4.5});
  for(let j=0;j<64;j++){
    tick();
    for(let i=0;i<grit.count;i++)assert(positions[i*16+13]>3,'Grit below upper landing');
    for(let i=0;i<mesh.count;i++)assert.equal(data[i*16+4],3);
  }
  assert(mat.uniforms.daylight.value<.5);
  globals.WEATHER=0;
  fx.reset();
  fx.burst(origin,1,true,'glass');
  fx.burst({...origin,x:NaN},2,true,kind,panel);
  tick();
  assert.equal(mesh.count+grit.count,0);
  assert.equal(mat.uniforms.daylight.value,1);
  for(let i=0;i<300;i++)fx.burst(origin,i,true,kind,panel);
  tick();
  assert.equal(mesh.count,buffer.count);
  assert.equal(grit.count,stones.count);
  assert.equal(replay(),digest,'Seek/reset changed the stream');
  fx.dispose();fx.dispose();
  fx.burst(origin,31,true,kind,panel);
  tick();
  assert(!resources.size&&!scene.children.length&&!mesh.visible&&!grit.visible);
  return digest;
}

assert.equal(play(),play(1));
const lime=play(0);
assert.notEqual(lime,play(1));
assert.notEqual(lime,play(0,'wood'));
assert.notEqual(lime,play(0,'metal'));
console.log('Dust and grit passed both districts, replay, curl, gravity, landing, weather, saturation and disposal.');
