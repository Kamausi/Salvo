// Offline shader and cloud-field regression for Classic. No renderer or DOM.
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const THREE = require('../src/vendor/three-r128.js');
const read = name => fs.readFileSync(path.join(__dirname, '../src', name), 'utf8');
const game = read('game.js'), lines = game.split('\n');
const start = game.indexOf('const THEMES =');
const SUN = new THREE.Vector3(), SHARED_TEX = new Set();
const api = vm.runInNewContext([
  ...['function rng32(', 'const smooth =', 'const COLC =', 'function lin('].map(
    prefix => lines.find(line => line.startsWith(prefix))),
  game.slice(start, game.indexOf('];', start)+2),
  game.slice(game.indexOf('function rainTheme('), game.indexOf('let WEATHER =')),
  read('environment/atmosphere.js'),
  '({THEMES,rainTheme,atmosphereDome,atmosphereSurface,atmosphereField,atmosphereTile,atmosphereCoverage})'
].join('\n'), {THREE, SHARED_TEX, SUN, GI_GLSL:'', indirectField:{uniforms:{}}, hemi:{groundColor:new THREE.Color()}});
const {THEMES, atmosphereTile, atmosphereCoverage} = api;
assert.equal(SHARED_TEX.size,1);
assert.deepEqual(atmosphereTile.image.data, api.atmosphereField().image.data);
const surface = {fragmentShader:THREE.ShaderLib.standard.fragmentShader,uniforms:{}};
api.atmosphereSurface(surface);
assert.equal(surface.uniforms.uSkyAmount,atmosphereCoverage);
assert.equal(surface.uniforms.uSkyField.value,atmosphereTile);
assert.equal(surface.fragmentShader.match(/#include <fog_fragment>/g).length,1);
assert.match(surface.fragmentShader,/uVellaraAir>.5 && length\(sitePoint.xz\)>110\./);
assert.match(surface.fragmentShader,/smoothstep\(164\.,209\.,belt\)/);
assert.match(surface.fragmentShader,/exp\(-h\*h\)/);

// Retain the same compiled material across all dry and rainy map changes.
function select(t) {
  const dryTown = t === THEMES[0];
  SUN.fromArray(t.sun).normalize();
  atmosphereCoverage.value = THEMES.includes(t) ? t.cloudOp : 0;
  const dome = api.atmosphereDome(t);
  const {defines,uniforms} = dome.material;
  assert.equal(!!defines.VELLARA_SKY,dryTown);
  assert.equal(surface.uniforms.uVellaraAir.value,Number(dryTown));
  assert.equal(uniforms.field.value,atmosphereTile);
  assert.equal(surface.uniforms.uSkyAmount.value,THEMES.includes(t) ? t.cloudOp : 0);
  assert.equal(dome.material.depthWrite,false);
  if (!dryTown) assert.equal(uniforms.cloudCover.value,t.cloudOp);
  return dome.material;
}
for (const theme of THEMES) {
  select(theme);
  select(api.rainTheme(theme));
}
const sky = select(THEMES[0]);
assert.equal(atmosphereCoverage.value,.22);
assert.equal(SHARED_TEX.size,1);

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
