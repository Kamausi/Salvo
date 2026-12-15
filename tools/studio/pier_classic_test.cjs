// Offline adapter parity and resource lifetime. Real geometry and materials,
// with a render recorder instead of a WebGL context.
'use strict';
const assert=require('node:assert/strict');
const {createHash}=require('node:crypto');
const {readFileSync}=require('node:fs');
const {execFileSync}=require('node:child_process');
const {join}=require('node:path');
const T=require('../../src/vendor/three-r187.js');
const pier=join(__dirname,'../../modes/pier-07');
const meta=require('../../modes/pier-07/assets/scene.json');

function manifest(root){
  const hash=createHash('sha256');
  root.traverse(o=>{
    if(!o.geometry?.attributes.bakedUV)return;
    hash.update(o.name);
    for(const a of Object.values(o.geometry.attributes))hash.update(a.array);
  });
  return hash.digest('hex');
}

async function reference(){
  const {world}=await import('../../modes/pier-07/src/world.mjs');
  const {scatter}=await import('../../modes/pier-07/src/scatter.mjs');
  const {batchScene}=await import('../../modes/pier-07/src/batches.mjs');
  const {radiance}=await import('../../modes/pier-07/src/surfaces.mjs');
  const root=new T.Group(),data=world();
  assert.equal(data.tris.length,meta.triangles);
  data.tris.push(...await scatter(data.colliders));
  batchScene(root,data.tris,new T.MeshBasicMaterial());
  const file=name=>Uint8Array.from(readFileSync(join(pier,'assets',name+'.bin'))).buffer;
  return {hash:manifest(root),tris:data.tris.length,colliders:data.colliders,
    ...radiance(file('lightmap'),file('probes'))};
}

async function test(){
  const referenceScene=await reference();
  const body=execFileSync('python3',['-B','-c','import pier_classic as p; print(p.build())'],
    {cwd:__dirname,encoding:'utf8',maxBuffer:5<<20});
  assert.doesNotMatch(body,/\bfetch\(|\bimport\(|new (?:Image|Worker)\(/);
  const source=readFileSync(join(__dirname,'../../src/environment/quay/classic.js'),'utf8')
    .replace('/*@@SALVO_PIER_MODULES@@*/',()=>body);
  const ctx={fillRect(){},strokeRect(){},fillText(){},beginPath(){},arc(){},fill(){},
    createLinearGradient:()=>({addColorStop(){}})};
  const document={createElement:()=>({getContext:()=>ctx})};
  T.ColorManagement.enabled=false;
  const api=new Function('THREE','document',source+'\nreturn SalvoPier;')(T,document);
  const scene=new T.Scene(),group=new T.Group(),camera=new T.PerspectiveCamera(70,1,.05,900);
  scene.add(group);
  camera.position.set(0,1.62,9);
  const draws=[],output=new T.WebGLRenderTarget(2,2);
  let target=output,width=1024;
  const renderer={
    extensions:{has:()=>true},shadowMap:{enabled:true},autoClear:false,toneMapping:T.ACESFilmicToneMapping,
    toneMappingExposure:1,getDrawingBufferSize:v=>v.set(width,600),
    getRenderTarget:()=>target,setRenderTarget:v=>{target=v;},
    render(o,c){
      assert.equal(this.shadowMap.enabled,false);
      assert.equal(this.autoClear,true);
      assert.equal(this.toneMapping,T.NoToneMapping);
      draws.push([o,c.layers.mask,target]);
    }
  };
  const layers={pictures:{value:new T.Texture()},profiles:{value:new T.Texture()}};
  const rows=api.colliders();
  assert.deepEqual(rows,referenceScene.colliders);
  rows[0].min[0]=Infinity;
  assert.deepEqual(api.colliders(),referenceScene.colliders);
  const view=api.mount({THREE:T,scene,renderer,group,camera,layers:Promise.resolve(layers)});
  assert.equal(T.ColorManagement.enabled,false);
  assert.equal(view.ready(),false);
  await Promise.resolve();
  assert.ok(view.ready());
  const root=group.children[0];
  assert.equal(view.stats.triangles,referenceScene.tris);
  assert.deepEqual(view.colliders,referenceScene.colliders);
  assert.equal(manifest(root),referenceScene.hash);
  const u=root.children[0].material.uniforms;
  for(const field of ['baked','grid'])assert.deepEqual(u[field].value.image,referenceScene[field].value.image);
  for(const field of ['pictures','profiles'])assert.equal(u[field].value,layers[field].value);
  const state=()=>{
    assert.equal(target,output);
    assert.equal(scene.overrideMaterial,null);
    assert.equal(renderer.shadowMap.enabled,true);
    assert.equal(renderer.autoClear,false);
    assert.equal(renderer.toneMapping,T.ACESFilmicToneMapping);
  };
  view.render(.1);
  state();
  assert.deepEqual(draws.filter(([o])=>o===scene).map(([,mask])=>mask),[4,1,8,1]);
  assert.equal(draws.at(-1)[2],output);
  assert.equal(u.clockTime.value,.1);
  view.reset();assert.equal(u.clockTime.value,0);
  width=1440;draws.length=0;
  view.render(.05);
  assert.equal(draws[3][2].width,width);
  renderer.render=()=>{throw Error('simulated context loss');};
  assert.throws(()=>view.render(.1),/simulated context loss/);
  state();
  const released=[];
  for(const field of ['pictures','profiles','baked','grid','weather','sunDepth']){
    u[field].value.addEventListener('dispose',()=>released.push(field));
  }
  view.dispose();view.dispose();
  assert.deepEqual(released.sort(),['baked','grid','weather']);
  assert.equal(group.children.length,0);
  assert.deepEqual(api.colliders(),referenceScene.colliders);
  assert.equal(view.ready(),false);
  console.log('Pier 07 Classic matches waterfront batches and lighting',view.stats);
}
test().catch(e=>{console.error(e);process.exitCode=1;});
