// Exercise the production street capture with real Three cameras, layers and
// render targets. Stub GPU submission only. Check the rendered pixels in
// tools/test_environments.py at the Old Town fountain and on wet cobbles.
'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const THREE=require('./three-classic.cjs');
const read=name=>fs.readFileSync(path.join(__dirname,'../src/environment',name+'.js'),'utf8');
const river=read('river'),street=read('pavement');
const source=river.slice(river.indexOf('let activeMapReflection='),river.indexOf('function varnRiver('))+
  street.slice(0,street.indexOf('function markPaving('))+
  '\n({pavement,captureSurface,pavingUniforms,current:()=>activeMapReflection})';

function audit(map,weather,supported,type){
  const camera=new THREE.PerspectiveCamera(67,16/9,.05,350);
  camera.position.set(0,1.62,3);
  camera.lookAt(0,0,0);
  const scene=new THREE.Scene(),worldGroup=new THREE.Group(),skyGroup=new THREE.Group();
  scene.fog=new THREE.Fog(0x97b4d6,43,400);
  scene.add(worldGroup,skyGroup);
  const original=new THREE.WebGLRenderTarget(1,1);
  let target=original,draws=0,released=0;
  const renderer={
    extensions:{has(key){assert.equal(key,'EXT_color_buffer_float');return supported;}},
    shadowMap:{autoUpdate:true,needsUpdate:true},
    toneMapping:THREE.ACESFilmicToneMapping,
    getDrawingBufferSize:v=>v.set(1920,1080),
    getRenderTarget:()=>target,setRenderTarget:t=>{target=t;},
    getClearAlpha:()=>1,getClearColor:c=>c.set(0),setClearColor(){},clear(){},
    render(s,mirror){
      assert.equal(s,scene);
      assert.notEqual(mirror,camera);
      assert.equal(this.toneMapping,THREE.NoToneMapping);
      assert.equal(this.shadowMap.needsUpdate,false);
      assert(target.isWebGLRenderTarget&&target!==original);
      assert.equal(target.texture.type,type);
      target.addEventListener('dispose',()=>released++);
      draws++;
    }
  };
  const context={THREE,scene,worldGroup,skyGroup,camera,renderer,MAPID:map,HALF:30,qLevel:3,
    sun:new THREE.DirectionalLight(),hemi:new THREE.HemisphereLight(),bounce:new THREE.DirectionalLight()};
  const {pavement,captureSurface,pavingUniforms,current}=vm.runInNewContext(source,context);
  pavement(map,weather);
  const mirror=current();
  function verify(width,height){
    const t=mirror.texture.value;
    assert.equal(mirror.ready.value,1);
    assert.equal(pavingUniforms.uPavingReflection.value,t);
    assert.equal(t.type,type);
    assert.equal(mirror.colorType,type);
    assert.equal(t.format,THREE.RGBAFormat);
    assert.equal(t.colorSpace,THREE.NoColorSpace);
    assert.equal(t.image.width,width);
    assert.equal(t.image.height,height);
    assert.equal(t.minFilter,THREE.LinearFilter);
    assert.equal(t.generateMipmaps,false);
    assert.equal(target,original);
    assert.equal(renderer.toneMapping,THREE.ACESFilmicToneMapping);
    assert.deepEqual(renderer.shadowMap,{autoUpdate:true,needsUpdate:true});
  }
  captureSurface(1000);verify(512,288);
  captureSurface(1010);verify(512,288);
  assert.equal(draws,1,'stationary capture should be cached');
  context.qLevel=2;
  captureSurface(1020);verify(320,180);
  assert.equal(released,1);
  context.qLevel=1;
  captureSurface(1030);
  assert.equal(mirror.ready.value,0);
  assert.equal(pavingUniforms.uPavingReflection.value,null);
  assert.equal(draws,2);assert.equal(released,2);
  context.qLevel=3;
  captureSurface(1040);verify(512,288);
  mirror.dispose();
  assert.equal(current(),null);
  assert.equal(mirror.texture.value,null);
  assert.equal(released,3);
  original.dispose();
}
for(const rain of [0,1]){
  audit(0,rain,true,THREE.HalfFloatType);
  audit(0,rain,false,THREE.UnsignedByteType);
}
audit(1,0,true,THREE.UnsignedByteType);
audit(4,1,true,THREE.UnsignedByteType);
console.log('Planar targets passed Old Town HDR, fallback, weather, cache and tier transitions.');
