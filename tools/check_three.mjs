// Keep the offline IIFE, both embedded games and Pier's ES modules in sync.
// An optional upstream module runs the same API checks before re-vendoring.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import classic from '../src/vendor/three-r187.js';
import * as pier from '../modes/pier-07/vendor/three.module.min.js';

const read=name=>readFileSync(new URL('../'+name,import.meta.url),'utf8');
const revision='187';
const rooms=read('src/modes/sublevel-five/environment.js');
const pointCall=rooms.match(/const pointCall='([^']+)'/)?.[1];
assert.ok(pointCall,'Sublevel point light mask missing');
assert.equal(rooms.match(/THREE\.REVISION==='(\d+)'/)?.[1],revision);
for(const name of ['src/index.html','src/modes/sublevel-five/index.html']){
  const includes=read(name).match(/@@SALVO_INCLUDE:[^@]*vendor\/(?:three|gltf-loader)[^@]*@@/g);
  assert.deepEqual(includes,['@@SALVO_INCLUDE:vendor/three-r187.js@@'],name);
}
assert.equal(typeof classic.SkeletonUtils.clone,'function');
assert.ok(new classic.GLTFLoader() instanceof classic.Loader);
assert.match(read('src/game.js'),/THREE\.ColorManagement\.enabled\s*=\s*false/);

function verify(name,T){
  const issues=[];
  const expect=(ok,use)=>{if(!ok)issues.push(use)};
  const chunks=T.ShaderChunk, fragment=T.ShaderLib.standard.fragmentShader;
  expect(T.REVISION===revision,'expected r'+revision);
  for(const api of ['SRGBColorSpace','LinearSRGBColorSpace','NoColorSpace','HalfFloatType',
    'RedFormat','PCFShadowMap','PMREMGenerator','DataUtils'])expect(api in T,api);
  if (T.ColorManagement) {
    const {enabled}=T.ColorManagement;
    try {
      T.ColorManagement.enabled=false;
      const gray=new T.Color(0x808080);
      expect(Math.abs(gray.r-128/255)<1e-5,'raw Classic palette');
      expect(Math.abs(gray.convertSRGBToLinear().r-.21586)<1e-5,'explicit sRGB conversion');
    } finally { T.ColorManagement.enabled=enabled; }
  } else issues.push('ColorManagement');
  const attribute=new T.BufferAttribute(new Float32Array(6),3);
  attribute.addUpdateRange?.(0,3);
  expect(attribute.updateRanges?.[0]?.count===3,'partial debris uploads');
  attribute.clearUpdateRanges?.();
  expect(attribute.updateRanges?.length===0,'clear debris ranges');
  const target=new T.WebGLRenderTarget(8,8,{samples:4,stencilBuffer:true});
  expect(target.samples===4&&target.depthBuffer&&target.stencilBuffer,'MSAA scene depth');
  target.dispose();
  expect(chunks.colorspace_fragment,'atmosphere output');
  expect(chunks.normal_fragment_maps.includes('mapN.xy *= normalScale;'),'plaster normal strength');
  expect(chunks.map_fragment.includes('texture2D( map, vMapUv )'),'market and plaster albedo');
  expect(/RE_Direct_Physical\([^)]*vec3 geometryPosition, const in vec3 geometryNormal/.test(
    chunks.lights_physical_pars_fragment),'leaf lighting signature');
  expect(chunks.shadowmap_pars_fragment.includes('sampler2DShadow directionalShadowMap'),'airlight PCF comparison');
  expect(chunks.shadowmap_pars_fragment.includes('float getShadow( sampler2DShadow shadowMap, vec2 shadowMapSize, float shadowIntensity, float shadowBias, float shadowRadius, vec4 shadowCoord )'),'Old Town comparison filter signature');
  for (const field of ['specularColorBlended','diffuseContribution','multiScatteringCompensation'])
    expect(chunks.lights_physical_pars_fragment.includes(field),'Old Town BRDF '+field);
  expect(chunks.lights_fragment_begin.includes(pointCall),'Sublevel room mask');
  for(const hook of ['normal_fragment_maps','fog_fragment','aomap_fragment','lights_fragment_begin',
    'lights_fragment_end','lights_physical_pars_fragment','shadowmap_pars_fragment','colorspace_fragment'])
    expect(fragment.includes('#include <'+hook+'>'),hook);
  console.log(name+' r'+T.REVISION+(issues.length?' requires migration: '+issues.join(', '):' shader contracts matched'));
  if(issues.length)process.exitCode=1;
}
verify('Classic and Sublevel Five',classic);
verify('Pier 07',pier);
if(process.argv[2])verify('Candidate',await import(pathToFileURL(resolve(process.argv[2]))));
