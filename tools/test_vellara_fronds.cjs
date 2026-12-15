// Exercise the exact Classic decoder, wind weights, materials and batch path.
'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const THREE=require('./three-classic.cjs');
const read=file=>fs.readFileSync(path.join(__dirname,'../src',file),'utf8');
const env=name=>read('environment/'+name+'.js');
const game=read('game.js');
function section(begin,end){
  const i=game.indexOf(begin),j=game.indexOf(end,i+1);
  assert(i>=0&&j>i);
  return game.slice(i,j);
}
const folder='assets/props/vellara/rootcause/';
const binary=fs.readFileSync(path.join(__dirname,'../src',folder,'fronds.bin'));
const {models}=JSON.parse(read(folder+'fronds.json'));
const context={THREE,MAT:{},SHARED_MATS:new Set(),GRASS_T:{value:0},window:{},MAPID:0,WEATHER:0};
let loads=0;
context.atob=token=>{
  assert.equal(token,'@@SALVO_ASSET:'+folder+'fronds.bin@@');
  loads++;
  return binary.toString('latin1');
};
const api=vm.runInNewContext([
  env('owners'),env('shelter'),env('props'),env('verge'),env('vellara-fronds'),
  section('const COLC =','const SUN ='),section('const WET =','const MAT ='),
  section('const DUMMY =','const FLOWERS ='),section('function assetBytes(','\n}')+'\n}',
  '({grow:vellaraFronds,sources:propSources,reset(){BK={};},batch(){return BK.townHerb;},depth(){return townVerge.depth;}})'
].join('\n'),context);
const origin=[2.064,.017,-8.151];
context.MAPID=1;
api.grow('fern',...origin);
assert.equal(api.batch(),undefined);
assert.equal(loads,0);
context.MAPID=0;
assert.throws(()=>api.grow('tree',...origin),/Invalid/);
assert.throws(()=>api.grow('fern',...origin,0,0),/Invalid/);

function inspect(g,model,fern){
  const {position:p,normal:n,uv,color}=g.attributes;
  assert.equal(p.count,model.vertices);
  assert.equal(g.index.count,model.triangles*3);
  let roots=0,maxRadius=0,maxHeight=0;
  for(let i=0;i<p.count;i++){
    const x=p.getX(i)-origin[0],y=p.getY(i)-origin[1],z=p.getZ(i)-origin[2];
    const u=uv.getX(i),v=uv.getY(i);
    assert(u>0&&u<=1&&v>=0&&v<=.013001);
    const gust=1.34*v;
    maxRadius=Math.max(maxRadius,Math.hypot(x,z)+gust*Math.hypot(.83,.57));
    maxHeight=Math.max(maxHeight,y+.23*gust);
    assert(y-.23*gust>=-1e-7,'tips below the ground');
    if(y<.000001){
      roots++;
      assert.equal(v,0,'root swimming in wind');
      assert(Math.hypot(x,z)<(fern?.007:.056));
    }
    assert(Math.abs(Math.hypot(n.getX(i),n.getY(i),n.getZ(i))-1)<.0001);
    for(let j=i*3;j<i*3+3;j++)assert(color.array[j]>=0&&color.array[j]<=1,'invalid blade colour');
  }
  assert.equal(roots,fern?14*3:105*3);
  assert(maxRadius<=(fern?.35:.31)&&maxHeight<=(fern?.173:.205));
  const a=new THREE.Vector3(),b=a.clone(),c=a.clone(),sum=a.clone(),v=a.clone();
  for(let i=0;i<g.index.count;i+=3){
    const read=(attr,k,out)=>out.fromBufferAttribute(attr,g.index.getX(i+k));
    const face=read(p,1,b).sub(read(p,0,a)).cross(read(p,2,c).sub(a));
    assert(face.length()>1e-8,'degenerate triangle');
    read(n,0,sum).add(read(n,1,v)).add(read(n,2,v));
    assert(face.dot(sum)>0,'inverted winding');
  }
}

for(const [i,model] of models.entries()){
  const fern=i<3,kind=fern?'fern':'tussock';
  api.reset();
  api.grow(kind,...origin,i+.2,1,i%3);
  const g=api.batch().mesh(context.MAT.townHerb).geometry;
  inspect(g,model,fern);
  // Make sure a second placement at another size does not overwrite prior UVs
  // and that a later map or replay starts from the original wind weights.
  api.grow(kind,...origin,i+.2,.5,i+3);
  const {uv}=api.batch().mesh(context.MAT.townHerb).geometry.attributes;
  const first=g.attributes.uv;
  for(let j=0;j<model.vertices;j++){
    assert.equal(uv.getY(j),first.getY(j));
    assert.equal(uv.getY(j+model.vertices),.5*first.getY(j));
  }
  api.reset();
  api.grow(kind,...origin,i+.2,1,i);
  const repeat=api.batch().mesh(context.MAT.townHerb).geometry;
  assert.deepEqual(repeat.attributes.uv.array,first.array);
  assert.deepEqual(repeat.attributes.position.array,g.attributes.position.array);
}
assert.equal(loads,1);
assert.equal(api.sources.size,6);
assert.equal(context.SHARED_MATS.size,2);
assert.deepEqual(Object.keys(context.MAT),['townHerb']);
for(const wet of [0,1]){
  context.WEATHER=wet;
  for(const material of [context.MAT.townHerb,api.depth()]){
    const {vertexShader,fragmentShader}=THREE.ShaderLib[material.isMeshDepthMaterial?'depth':'standard'];
    const sh={vertexShader,fragmentShader,uniforms:{}};
    material.onBeforeCompile(sh);
    assert.equal(sh.uniforms.leafClock,context.GRASS_T);
    assert(sh.vertexShader.includes('uv.y*twitch'));
    if(!material.isMeshDepthMaterial){
      assert(sh.fragmentShader.includes('vergeDirect'));
      assert.equal(sh.fragmentShader.includes('uniform float uWet;'),!!wet);
    }
  }
}
console.log('Rootcause understory passed for six Old Town templates, anchored gusts, depth and rain.');
