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
  read('vellara-coachwork')+
  '\n({pavement,captureSurface,pavingUniforms,vellaraCoachwork,vellaraPavingContacts,townContactUniforms,current:()=>activeMapReflection})';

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
  const {pavement,captureSurface,pavingUniforms,current,vellaraCoachwork,vellaraPavingContacts,
         townContactUniforms}=vm.runInNewContext(source,context);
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
  // A lost context invalidates this frame without unregistering its casters.
  const prior=mirror.texture.value;
  mirror.release();
  assert.equal(current(),mirror);
  assert.equal(mirror.ready.value,0);
  assert.equal(mirror.texture.value,null);
  captureSurface(1040);verify(512,288);
  assert.notEqual(mirror.texture.value,prior);
  assert.equal(draws,4);

  // Reuse this target for the shell only. An object attached after import
  // and another object sharing the material must never enter the mirror.
  const root=new THREE.Group(),panel=new THREE.Mesh(new THREE.BoxGeometry(),
    new THREE.MeshStandardMaterial({map:new THREE.Texture()}));
  root.add(panel);
  const townFinish=vellaraCoachwork(root);
  townFinish.setTown(map===0);
  const attached=panel.clone(),outsider=panel.clone();
  scene.add(root,outsider);
  root.add(attached);
  panel.layers.enable(11);
  const originalLayers=panel.layers.mask;
  const poses=townContactUniforms.uTownContactPoses;
  let frames=0,fail=false;
  renderer.render=(s,cam)=>{
    frames++;
    assert.equal(target.texture,shared);
    assert.equal(cam.layers.test(panel.layers),map===0&&root.visible&&panel.visible&&panel.material.visible);
    assert.ok(!cam.layers.test(attached.layers)&&!cam.layers.test(outsider.layers));
    if(fail)throw Error('simulated capture error');
  };
  const shared=mirror.texture.value;
  function capture(time){
    vellaraPavingContacts([{root,townFinish}]);
    captureSurface(time);
    assert.equal(panel.layers.mask,originalLayers);
  }
  capture(1200);
  capture(1240);
  assert.equal(frames,1);
  root.position.set(1,0,3);
  capture(1242);
  assert.equal(frames,map===0?2:1);
  if(map===0){
    for(const o of [root,panel,panel.material]){
      const before=frames;
      o.visible=false;capture(1250);
      assert.equal(frames,before+1,'clear hidden panel immediately');
      assert.equal(townContactUniforms.uTownContactCount.value,0);
      o.visible=true;capture(1251);
      assert.equal(frames,before+2,'restore visible panel');
    }
    fail=true;
    assert.throws(()=>capture(1510),/simulated capture error/);
    assert.equal(panel.layers.mask,originalLayers);
    assert.equal(target,original);
    assert.ok(poses.value.some(v=>v!==0));
  }
  mirror.dispose();
  assert.equal(mirror.moving,null);
  assert.ok(poses.value.every(v=>v===0));
  assert.equal(current(),null);
  assert.equal(mirror.texture.value,null);
  assert.equal(released,4);
  original.dispose();
}
for(const rain of [0,1]){
  audit(0,rain,true,THREE.HalfFloatType);
  audit(0,rain,false,THREE.UnsignedByteType);
}
audit(1,0,true,THREE.UnsignedByteType);
audit(4,1,true,THREE.UnsignedByteType);
console.log('Planar targets passed Old Town HDR, fallback, weather, cache and tier transitions.');

// Run the shipped PMREM generator, stubbing just the renderer. Track which
// decoded HDR source reaches every face and mip of each persistent cube.
function auditSceneRelease(){
  const game=read('../game');
  const start=game.indexOf('function releaseSceneBindings(');
  const end=game.indexOf('\n}',start)+2;
  const release=vm.runInNewContext('('+game.slice(start,end)+')');
  const g=new THREE.BoxGeometry(),albedo=new THREE.Texture(),wetMask=new THREE.Texture();
  const pages=new THREE.DataArrayTexture(),target=new THREE.WebGLRenderTarget(2,2);
  const src=new THREE.Texture(),props=new WeakMap();
  const m=new THREE.MeshStandardMaterial({map:albedo,normalMap:src,envMap:target.texture});
  const custom=new THREE.ShaderMaterial({uniforms:{mask:{value:wetMask}}});
  const hidden=new THREE.InstancedMesh(g,m,2),visible=new THREE.Mesh(g,[m,custom]);
  hidden.visible=false;
  for(const tex of [albedo,wetMask,pages,target.texture])props.set(tex,{});
  props.set(m,{uniforms:{atlas:{value:pages},also:{value:albedo}}});
  const counts=new Map();
  for(const obj of [hidden,g,m,custom,src,albedo,wetMask,pages,target.texture]){
    obj.addEventListener('dispose',()=>counts.set(obj,(counts.get(obj)||0)+1));
  }
  const cpu=g.attributes.position.array;
  for(let n=1;n<=2;n++){
    release([hidden,visible],props);
    for(const obj of [hidden,g,albedo,wetMask,pages])assert.equal(counts.get(obj),n);
    for(const obj of [m,custom,src,target.texture])assert(!counts.has(obj));
    assert.equal(g.attributes.position.array,cpu);
  }
}
auditSceneRelease();
function auditProbeRestore(){
  const game=read('../game');
  const code=game.slice(game.indexOf('const SKY ='),game.indexOf('MAT.glass.envMap = ENV;'));
  const sources=new WeakMap(),probes=new Map();
  let target=null,face=0,mip=0;
  const domElement=new THREE.EventDispatcher();
  const renderer={
    domElement,coordinateSystem:THREE.WebGLCoordinateSystem,xr:{enabled:false},
    getRenderTarget:()=>target,getActiveCubeFace:()=>face,getActiveMipmapLevel:()=>mip,
    setRenderTarget(t,f=0,m=0){target=t;face=f;mip=m;},
    render(mesh){
      const input=mesh.material.uniforms.envMap.value,output=target.texture;
      if(input.isDataTexture){
        assert.equal(input.type,THREE.HalfFloatType);
        if(face===0)sources.set(output,require('node:crypto').createHash('sha256')
          .update(input.image.data).digest('hex'));
        return;
      }
      const source=sources.get(input);
      assert(source&&output.isPMREMTexture&&output.isCubeTexture);
      if(!probes.has(output)){
        const record={source,draws:new Set(),released:0};
        probes.set(output,record);
        target.addEventListener('dispose',()=>record.released++);
      }
      const record=probes.get(output),cell=6*mip+face;
      assert.equal(record.source,source,'a different room was filtered into this cube');
      assert(!record.draws.has(cell),'redundant probe render');
      record.draws.add(cell);
    }
  };
  const MAT={metal:new THREE.MeshStandardMaterial()};
  const context={THREE,renderer,assetBytes:require('./asset-bytes.cjs'),MAT,vmM:{},WEATHER:0,
    SOLDIER_MAT:null,VM_SLEEVE:null,VM_GLOVE:null,scene:new THREE.Scene(),
    vmScene:new THREE.Scene(),menuScene:new THREE.Scene()};
  const {current,setSkyEnv,shopFinish,shopMaps}=vm.runInNewContext(code+
    '\n({current:()=>ENV,setSkyEnv,shopFinish,shopMaps})',context);
  function restore(){
    const count=probes.size;
    domElement.dispatchEvent({type:'webglcontextlost'});
    for(const record of probes.values()){
      assert.equal(record.released,1,'old PMREM target retained');
      record.released=0;record.draws.clear();
    }
    domElement.dispatchEvent({type:'webglcontextrestored'});
    assert.equal(probes.size,count,'replaced a cached texture or loaded an unused probe');
    for(const [texture,record] of probes){
      assert(texture.mipmaps.length>1);
      for(let i=0;i<6*texture.mipmaps.length;i++)assert(record.draws.has(i),'missing PMREM face');
    }
    assert.equal(target,null);
  }
  const sunny=MAT.metal.envMap=current();
  assert.equal(probes.size,1);
  restore(); // A context lost on the menu must not load the other maps.
  assert.equal(current(),sunny);
  const shops=new Map();
  for(const key of Object.keys(shopMaps)){
    const material=new THREE.MeshStandardMaterial();
    shopFinish(material,.77,key);
    shops.set(key,material);
  }
  assert.equal(probes.size,1+shops.size);
  setSkyEnv(1);
  const dock=current();
  context.WEATHER=1;setSkyEnv(0);
  const rain=current();
  assert.equal(probes.size,3+shops.size);
  restore();
  assert.equal(MAT.metal.envMap,rain);
  for(const [key,original] of shops){
    const cached={};
    shopFinish(cached,1.1,key);
    assert.equal(original.envMap,cached.envMap);
    assert.equal(original.envMapIntensity,.77);
    assert(probes.has(original.envMap));
  }
  context.WEATHER=0;
  setSkyEnv(1);assert.equal(MAT.metal.envMap,dock);
  setSkyEnv(0);assert.equal(MAT.metal.envMap,sunny);
  restore();
  assert.equal(probes.size,3+shops.size);
  console.log('PMREM restoration passed cold start, repeated loss, weather and',shops.size,'shop probes.');
}
auditProbeRestore();
