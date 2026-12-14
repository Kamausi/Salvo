// Check exactly the Three.js contracts used by the two Classic documents.
// Pass a local three.module.js to dry-run a candidate without rebundling.
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import classic from '../src/vendor/three-r128.js';
import sublevel from '../src/modes/sublevel-five/vendor/three.min.js';

const source=readFileSync(new URL('../src/modes/sublevel-five/environment.js',import.meta.url),'utf8');
const revision=source.match(/THREE\.REVISION==='(\d+)'/)?.[1];
const point=source.match(/const pointCall='([^']+)'/)?.[1];
if(!point||!revision)throw Error('Check Sublevel room lighting before changing its shader contract');

function verify(title,T,classicMode){
  const issues=[];
  const expect=(ok,use)=>{if(!ok)issues.push(use)};
  const chunks=T.ShaderChunk, fragment=T.ShaderLib.standard.fragmentShader;
  // Neither project can apply its existing explicit linear conversion twice.
  expect(Math.abs(new T.Color(0x808080).r-128/255)<1e-5,'hex to linear color conversion');
  if(classicMode){
    for(const api of ['sRGBEncoding','RGBEEncoding','LinearEncoding','CubeUVReflectionMapping',
        'WebGLMultisampleRenderTarget','LuminanceFormat'])expect(api in T,api);
    expect(new T.BufferAttribute(new Float32Array(1),1).updateRange?.count===-1,'debris updateRange');
    expect(chunks.encodings_fragment,'dust and atmosphere encodings_fragment');
    expect(chunks.normal_fragment_maps.includes('mapN.xy *= normalScale;'),'plaster normal strength');
    expect(chunks.map_fragment.includes('mapTexelToLinear')&&chunks.map_fragment.includes('vUv'),
      'market and plaster albedo sampling');
    expect(/RE_Direct_Physical\([^)]*GeometricContext/.test(chunks.lights_physical_pars_fragment),
      'plant translucency lighting signature');
    expect(chunks.shadowmap_pars_fragment.includes('uniform sampler2D directionalShadowMap')&&
      !chunks.shadowmap_pars_fragment.includes('sampler2DShadow directionalShadowMap'),
      'airlight PCF depth sampler');
    for(const hook of ['normal_fragment_maps','fog_fragment','aomap_fragment','lights_fragment_end','lights_physical_pars_fragment'])
      expect(fragment.includes('#include <'+hook+'>'),hook);
  }else{
    expect(T.REVISION===revision,'Sublevel floor reflection revision guard');
    expect(chunks.lights_fragment_begin.includes(point),'direct light room mask');
    for(const hook of ['lights_fragment_begin','lights_fragment_end'])
      expect(fragment.includes('#include <'+hook+'>'),hook);
  }
  console.log(title+' r'+T.REVISION+(issues.length?' requires migration: '+issues.join(', '):' shader contracts matched'));
  if(issues.length)process.exitCode=1;
}
const candidate=process.argv[2]?await import(pathToFileURL(resolve(process.argv[2]))):null;
verify('Classic',candidate??classic,true);
verify('Sublevel Five',candidate??sublevel,false);
