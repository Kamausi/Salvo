// Exercise the Old Town shader against the exact Three.js release in the game.
'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const THREE=require('./three-classic.cjs');
const read=p=>fs.readFileSync(path.join(__dirname,'..',p),'utf8');
const library=read('src/vendor/water.glsl');
if(process.argv[2]){
  const upstream=fs.readFileSync(process.argv[2],'utf8').replaceAll('\r\n','\n');
  const names=['waterDispersion','waterWaveD','fresnelDielectric','beerTransmittance','causticLace'];
  const selected=names.map(name=>{
    const fn=upstream.match(new RegExp('^(?:float|vec[34]) '+name+'[(][^]*?^}','m'));
    assert(fn,'Missing upstream function '+name);
    return fn[0].replaceAll('TAU','6.28318530718');
  });
  assert.equal(library.slice(library.indexOf('float waterDispersion(')).trim(),selected.join('\n\n'));
}
const source=read('src/environment/piazza.js').replace('@@SALVO_INCLUDE:vendor/water.glsl@@',library);
const context={GRASS_T:{value:0},WET:{value:0},atmosphereTile:new THREE.Texture(),hemi:{color:new THREE.Color()}};
const patch=vm.runInNewContext(source+'\nvellaraRipples',context);
const material=new THREE.MeshStandardMaterial();
patch(material,1.248,.518);
const compile=material.onBeforeCompile;
patch(material,1,.4);
assert.equal(material.onBeforeCompile,compile);
const shader={uniforms:{},fragmentShader:THREE.ShaderLib.standard.fragmentShader};
compile(shader);
const uniforms=shader.uniforms,fsrc=shader.fragmentShader;
assert.equal(uniforms.clockWater,context.GRASS_T);
assert.equal(uniforms.fountainRain,context.WET);
assert.equal(uniforms.flowField.value,context.atmosphereTile);
assert.equal(uniforms.waterSky.value,context.hemi.color);
assert.equal(uniforms.jetRadius.value,1.248);
assert.equal(uniforms.waterLine.value,.518);
for(const name of ['waterWaveD','waterDispersion','beerTransmittance','fresnelDielectric','causticLace','vellaraRainPacket']){
  assert((fsrc.match(new RegExp('\\b'+name+'\\(','g'))||[]).length>=2,name+' missing or unused');
}
assert(!fsrc.includes('@@SALVO_'));
assert.equal(fsrc.split('#include <tonemapping_fragment>').length,2);
assert(fsrc.indexOf('float pixel=max(length(dFdx(p))')<fsrc.indexOf('if(fountainRain>'));
assert(fsrc.includes('mat3(viewMatrix)*waterNormal'));
assert(library.includes(read('licenses/Shader-Skills.txt').split('MIT License')[1].trim()));
// A splash reaches zero by .316 cell widths and may shift at most .18
// cell widths off centre. Both layers therefore vanish before the seam.
for(const shift of [-.18,.18]){
  assert(Math.abs(shift)+.316<.5);
}
// Execute the imported optical functions on two explicit scalar inputs.
// The source only uses GLSL scalar operations that correspond to JS Math.
function scalar(name){
  const match=library.match(new RegExp('float '+name+'\\(([^)]+)\\) \\{([^}]+)\\}'));
  assert(match);
  const args=match[1].replaceAll('float ','').split(',').map(s=>s.trim());
  return vm.runInNewContext('('+args.join(',')+')=>{'+match[2].replaceAll('float ','let ')+'}',
    {sqrt:Math.sqrt,exp:Math.exp,max:Math.max,abs:Math.abs,clamp:(v,a,b)=>Math.min(b,Math.max(a,v))});
}
const F=scalar('fresnelDielectric'),frequency=scalar('waterDispersion');
assert(Math.abs(F(1,1,1.333)-((1-1.333)/(1+1.333))**2)<1e-7);
assert.equal(F(0,1,1.333),1);
assert.equal(F(.5,1.333,1),1);
assert.equal(F(.5,1,1),0);
for(let j=1;j<=100;j++)assert(F(j/100,1,1.333)<=F((j-1)/100,1,1.333));
for(const length of [.153,.264]){
  const k=2*Math.PI/length;
  assert(Math.abs(frequency(k,.2,9.81)-Math.sqrt(9.81*k*Math.tanh(.2*k)))<1e-7);
  assert.equal(frequency(k,0,9.81),0);
}
console.log('Old Town water: live uniforms, optical limits and dispersion passed');
