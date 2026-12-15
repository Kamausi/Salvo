// Offline shader and cloud-field regression for Classic. No renderer or DOM.
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const THREE = require('./three-classic.cjs');
const read = name => fs.readFileSync(path.join(__dirname, '../src', name), 'utf8');
const game = read('game.js'), lines = game.split('\n');
const start = game.indexOf('const THEMES =');
const SUN = new THREE.Vector3(), SHARED_TEX = new Set();
const context={THREE, SHARED_TEX, SUN, GI_GLSL:'', indirectField:{uniforms:{}}, hemi:{groundColor:new THREE.Color()},
  window:{}, WEATHER:0, SalvoShelter:{uniforms:{}}, reliefFor:()=>0};
const api = vm.runInNewContext([
  ...['function rng32(', 'const smooth =', 'const COLC =', 'function lin('].map(
    prefix => lines.find(line => line.startsWith(prefix))),
  game.slice(start, game.indexOf('];', start)+2),
  game.slice(game.indexOf('function rainTheme('), game.indexOf('let WEATHER =')),
  game.slice(game.indexOf('const WET ='), game.indexOf('const MAT =')),
  read('environment/atmosphere.js'),
  '({THEMES,rainTheme,atmosphereDome,std,atmosphereField,atmosphereTile,atmosphereCoverage})'
].join('\n'),context);
const {THEMES, atmosphereTile, atmosphereCoverage} = api;
assert.equal(SHARED_TEX.size,1);
assert.deepEqual(atmosphereTile.image.data, api.atmosphereField().image.data);
// Run Classic's actual material dispatch. Hill foliage and farm shutters
// must share the daylight air of the slope even though they skip its GI.
function compile(options, hillDetail=false) {
  const shader={fragmentShader:THREE.ShaderLib.standard.fragmentShader,uniforms:{}};
  api.std(options,{hillDetail}).onBeforeCompile(shader);
  return shader;
}
const surface=compile({map:new THREE.Texture(),roughness:1});
const leaves={map:new THREE.Texture(),alphaTest:.4,side:THREE.DoubleSide};
const cutout=compile(leaves,true);
const shutter=compile({},true);
assert.doesNotMatch(compile({}).fragmentShader,/uVellaraAir/);
assert.match(surface.fragmentShader,/classicIndirect/);
assert.equal(surface.uniforms.uSkyAmount,atmosphereCoverage);
const weatherBlock=shader=>shader.fragmentShader.slice(shader.fragmentShader.indexOf('if(uVellaraAir>'),
  shader.fragmentShader.indexOf('#include <fog_fragment>'));
context.WEATHER=1;
const wetCutout=compile(leaves,true);
const wetSurface=compile({map:new THREE.Texture(),roughness:1});
context.WEATHER=0;
for(const shader of [surface,cutout,shutter,wetCutout,wetSurface]){
  if(shader!==surface && shader!==wetSurface)assert.doesNotMatch(shader.fragmentShader,/classicIndirect/);
  if(shader===wetCutout || shader===wetSurface)assert.match(shader.fragmentShader,/uWetSky.*puddle/);
  assert.equal(shader.uniforms.uVellaraAir,surface.uniforms.uVellaraAir,'different daylight controls');
  assert.equal(shader.uniforms.uVellaraRain,surface.uniforms.uVellaraRain);
  assert.equal(shader.uniforms.uSkySun.value,SUN);
  assert.equal(shader.uniforms.uSkyField.value,atmosphereTile);
  assert.equal(weatherBlock(shader),weatherBlock(surface),'hills and silhouettes need the same extinction');
  assert.match(shader.fragmentShader,/uVellaraAir>.5 && length\(sitePoint.xz\)>110\./);
  assert.match(shader.fragmentShader,/smoothstep\(164\.,209\.,belt\)/);
  assert.match(shader.fragmentShader,/exp\(-h\*h\)/);
  assert.match(shader.fragmentShader,/\bvFogDepth\b/);
  assert.doesNotMatch(shader.fragmentShader,/\bfogDepth\b/);
  assert.match(shader.fragmentShader,/uVellaraRain>.5 && length\(sitePoint.xz\)>110\./);
  assert.match(shader.fragmentShader,/vec3 hillRadiance=gl_FragColor.rgb;[\s\S]*#include <tonemapping_fragment>/);
  assert.match(shader.fragmentShader,/slopes=toneMapping\(slopes\);[\s\S]*slopes=linearToOutputTexel/);
  const uniforms=shader.fragmentShader.match(/uniform\b[^;]+;/g);
  for(const name of ['uVellaraAir','uVellaraRain','uSkySun','uSkyField'])
    assert.equal(uniforms.filter(line=>line.includes(name)).length,1,name);
  for(const once of ['#include <fog_fragment>', 'vec3 sitePoint=', 'if(uVellaraAir>', 'if(uVellaraRain>.5 &&'])
    assert.equal(shader.fragmentShader.split(once).length,2,once);
}

// Retain the same compiled material across all dry and rainy map changes.
function select(t,stormTown=false) {
  const dryTown = t === THEMES[0];
  SUN.fromArray(t.sun).normalize();
  atmosphereCoverage.value = THEMES.includes(t) ? t.cloudOp : 0;
  const dome = api.atmosphereDome(t);
  const {defines,uniforms} = dome.material;
  assert.equal(!!defines.VELLARA_SKY,dryTown);
  assert.equal(!!defines.VELLARA_RAIN,stormTown);
  assert.equal(surface.uniforms.uVellaraRain.value,Number(stormTown));
  assert.equal(surface.uniforms.uVellaraAir.value,Number(dryTown));
  assert.equal(uniforms.field.value,atmosphereTile);
  assert.equal(surface.uniforms.uSkyAmount.value,THEMES.includes(t) ? t.cloudOp : 0);
  assert.equal(dome.material.depthWrite,false);
  if (!dryTown) assert.equal(uniforms.cloudCover.value,t.cloudOp);
  return dome.material;
}
for (const theme of THEMES) {
  select(theme);
  const rain=api.rainTheme(theme);
  assert.equal(rain.rainSite,THEMES.indexOf(theme));
  assert.equal(rain.fogFar,theme.fogFar>400?300:150);
  assert.equal(rain.fogNear,theme.fogFar>400?40:18);
  select(rain,theme===THEMES[0]);
}
select(api.rainTheme(THEMES[0]),true);
const sky = select(THEMES[0]);
assert.equal(atmosphereCoverage.value,.22);
assert.equal(SHARED_TEX.size,1);

// Exercise the real rain pool across a roof, open ground, low density and
// a map switch. The mock roof covers the negative half of the X axis.
const scene=new THREE.Scene();
const env={scene,THREE,atmosphereTile,TOUCH:false,MAPID:0,WEATHER:1,AC:null,STATE:'play',
  WET:{value:0},camera:{position:new THREE.Vector3(0,1.62,0)},
  SalvoShelter:{at:x=>x<0?6:0}};
const rain=vm.runInNewContext([
  lines.find(line=>line.startsWith('function rng32(')),
  'const r=rng32(431),rr=(a,b)=>a+(b-a)*r();',
  game.slice(game.indexOf('const RAIN ='),game.indexOf('let THEMES_NOW =')),
  'RAIN'
].join('\n'),env);
const streaks=scene.children[0],plain=streaks.material;
rain.setDensity(.35);
rain.update(1/60);
const fine=streaks.material,geo=streaks.geometry,pos=geo.attributes.position;
assert.equal(geo.drawRange.count,2*rain.stats().active);
assert.equal(geo.attributes.rainEnd.count,pos.count);
assert.equal(fine.depthWrite,false);
assert.equal(fine.uniforms.rainField.value,atmosphereTile);
assert(fine.uniforms.rainDrift.value.toArray().every(k=>k>0&&k<1));
assert.notEqual(fine,plain);
let sheltered=0;
for(let i=0;i<geo.drawRange.count;i+=2){
  const y=pos.getY(i),len=pos.getY(i+1)-y;
  if(pos.getX(i)<0){assert(y>=6);sheltered++;}
  assert(len>.27 && len<.38);
  assert(Math.abs(pos.getX(i)-pos.getX(i+1)-rain.wind.value.x/62)<.000005);
  assert(Math.abs(pos.getZ(i)-pos.getZ(i+1)-rain.wind.value.y/62)<.000005);
  assert(geo.attributes.rainEnd.getX(i)>geo.attributes.rainEnd.getX(i+1));
}
assert(sheltered>0&&sheltered<rain.stats().active);
env.MAPID=1;rain.update(1/60);
assert.equal(streaks.material,plain);
assert.equal(pos.getZ(0),pos.getZ(1));
assert(Math.abs(pos.getY(1)-pos.getY(0)-.75)<1e-5);
env.MAPID=0;rain.update(1/60);
assert.equal(streaks.material,fine);
env.WEATHER=0;rain.update(1/60);
assert.equal(streaks.visible,false);
assert.equal(rain.stats().active,0);

// Sample the repeating tile with the shader's linear filtering. Estimate bank
// coverage above three player views without relying on screenshots or timers.
const {data,width:n} = atmosphereTile.image;
function field(u,v,ch) {
  const x=u*n-.5, y=v*n-.5, i=Math.floor(x), j=Math.floor(y), a=x-i, b=y-j;
  const px=(r,s)=>data[((r&(n-1))+(s&(n-1))*n)*4+ch]/255;
  return (1-b)*((1-a)*px(i,j)+a*px(i+1,j))+b*((1-a)*px(i,j+1)+a*px(i+1,j+1));
}
function cloud(d) {
  const k=.175/(d.y+.064), u=d.x*k+.23*SUN.x+.70, v=d.z*k+.23*SUN.z;
  const high=c=>field(u*.84,v*2.75,c);
  const a=u+.052*(high(1)-.5), b=v+.052*(high(2)-.5);
  const grain=field((.8*a+.6*b)*2.34+.17,(.8*b-.6*a)*2.34+.53,1);
  const density=.89*field(a,b,0)+.055+.21*(high(0)-.5)+.09*(field(a,b,2)-.5)+.24*(grain-.5);
  const threshold=.775-.34*sky.uniforms.cloudCover.value;
  return density > threshold+(.092-.045)/2;
}
for (const [name,x,z,aim] of [
  ['east gate',28.72,-22.41,[26.16,1.84,-3.6]],
  ['west gate',-27.57,23.54,[-25.9,1.84,1.65]],
  ['market',0,16.15,[-8.6,2.81,12.55]]
]) {
  const camera = new THREE.PerspectiveCamera(65,16/9,.1,500);
  camera.position.set(x,1.62,z);
  camera.lookAt(...aim);
  camera.updateMatrixWorld();
  let covered=0, count=0;
  for(let i=-10;i<25;i++) for(let j=30;j<50;j++) {
    const ray=new THREE.Vector3(i/72,j/50,.01).unproject(camera).sub(camera.position).normalize();
    covered+=Number(cloud(ray));
    count++;
  }
  const fraction=covered/count;
  assert(fraction>.15 && fraction<.78, name+' lost cloud banks or blue openings');
  console.log(name, Math.round(100*fraction)+'% of sampled directions inside banks');
}

// Intercept only the GPU prefilter. Check the real Classic decoder's
// input to PMREM, including the local shop capture and the brightest skies.
const capture=vm.runInNewContext([
  game.slice(game.indexOf('function assetBytes('),game.indexOf('const CHAR =')),
  game.slice(game.indexOf('const SKY ='),game.indexOf('function skyEnv(')),
  game.slice(game.indexOf('const shopMaps='),game.indexOf('const ENV_T =')),
  '({filterRGBE,SKY,shopMaps,shopFinish})'
].join('\n'),{
  atob,renderer:{},THREE:{...THREE,PMREMGenerator:class {
    fromEquirectangular(texture){return {texture};}
    dispose(){}
  }}
});
const {SKY,filterRGBE,shopMaps,shopFinish}=capture;
assert.throws(()=>filterRGBE('AAAA'),/RGBE dimensions/);
assert.deepEqual(Object.keys(shopMaps).sort(),[
  'bookseller','fruit-east','fruit-west','tanners-east','tanners-west',
  'well-east','well-street','well-west','wine-east','wine-west'
]);
const photos=new Set(),probes=new Set(),shopTokens=Object.values(shopMaps);
for(const [site,token] of Object.entries(shopMaps)){
  assert.equal(token,'@@SALVO_ASSET:assets/props/vellara/'+site+'.rgbe@@');
  shopMaps[site]=fs.readFileSync(path.join(__dirname,'../src/assets/props/vellara',site+'.rgbe')).toString('base64');
  const a={},b={};
  shopFinish(a,.74,site);shopFinish(b,1.1,site);
  assert.equal(a.envMap,b.envMap);
  assert.equal(a.envMapIntensity,.74);
  probes.add(a.envMap);
}
assert.equal(probes.size,shopTokens.length,'a shop used another room’s reflection');
for(const token of [...SKY.maps,...shopTokens]){
  const filename=token.match(/^@@SALVO_ASSET:(.+)@@$/)[1];
  const raw=fs.readFileSync(path.join(__dirname,'../src',filename));
  if(filename.includes('props/vellara/')){
    const hash=require('node:crypto').createHash('sha256').update(raw).digest('hex');
    assert(!photos.has(hash),'duplicate room capture '+filename);
    photos.add(hash);
  }
  const tex=filterRGBE(raw.toString('base64'));
  assert.equal(tex.mapping,THREE.EquirectangularReflectionMapping);
  assert.equal(tex.colorSpace,THREE.LinearSRGBColorSpace);
  assert.equal(tex.type,THREE.HalfFloatType);
  assert.equal(tex.flipY,false);
  const {width,height,data}=tex.image;
  assert.equal(width,SKY.w);
  assert.equal(height,SKY.h);
  assert.equal(data.length,raw.length);
  let peak=0;
  for(let i=0;i<raw.length;i+=4){
    for(let k=i;k<i+3;k++){
      const expected=raw[i+3] ? raw[k]/255*2**(raw[i+3]-128) : 0;
      const value=THREE.DataUtils.fromHalfFloat(data[k]);
      assert(Math.abs(value-expected)<=Math.max(6e-8,expected/1024),filename+' invalid radiance at '+k);
      peak=Math.max(peak,value);
    }
    assert.equal(THREE.DataUtils.fromHalfFloat(data[i+3]),1);
  }
  assert(peak>1,filename+' clipped to display range');
}
