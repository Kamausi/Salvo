// Offline cook. Only the separate source acquisition commands need a network.
//   git clone https://github.com/maxliebscher/WeedsJS /tmp/WeedsJS
//   git -C /tmp/WeedsJS checkout 5c34b7bf8db015abe195578842bc20dd0d61504c
//   npm install --prefix /tmp/weeds-build --ignore-scripts --no-audit --no-fund --save-exact three@0.187.0
//   node tools/studio/weeds.mjs --cook /tmp/WeedsJS /tmp/weeds-build/node_modules/three
//   node tools/studio/weeds.mjs --verify /tmp/WeedsJS /tmp/weeds-build/node_modules/three
//   node tools/studio/weeds.mjs --check
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {dirname, join} from 'node:path';
import {fileURLToPath, pathToFileURL} from 'node:url';

const root=fileURLToPath(new URL('../../',import.meta.url));
const dest=join(root,'src/assets/props/vellara');
const license=join(root,'licenses/WeedsJS.txt');
const source={
  repository:'https://github.com/maxliebscher/WeedsJS',
  commit:'5c34b7bf8db015abe195578842bc20dd0d61504c',
  version:'0.15.0',
  entry:'src/geometry.js#getPlantData',
  license:'MIT',
  notice:'licenses/WeedsJS.txt',
  licenseSha256:'1f9f5b286bacdc6659b609b4af4983afcff98b513f3ec628e03a54fda3daec19',
  treeSha256:'60b3468e6ce8fe3afc95665a758e4b3b75c2b30cde78e5032d826450621773bc',
  three:{
    version:'0.187.0',
    url:'https://registry.npmjs.org/three/-/three-0.187.0.tgz',
    integrity:'sha512-Qiu7R+Cmh8CstZsY1uJOSWnVlfo7ZtNLV7mF8Jltk3LB3AtDu9cRZlcnRKkAk8Y4z6KKw35z7Y7Urd7jWY8etA==',
    treeSha256:'ffda6abf3a7a665aa4638cff01da13278edbed56f9c09a132c3c5d128f5be0e4'
  }
};
const names=['daisy','ivy','plantain','sage','stonecrop','wallFern','whiteClover'];
const wall=new Set(['ivy','stonecrop','wallFern']);
const options=name=>({seed:1123,variant:0,lod:name==='sage'?'near':'mid'});
// Counts are source components, not vertices. A new species or tier needs an
// explicit review if its colour or UV range exceeds the packed representation.
const saturation={daisy:{rgb:171},ivy:{uv:214},sage:{uv:270},stonecrop:{rgb:62}};
const sha=bytes=>createHash('sha256').update(bytes).digest('hex');

// Stage only the verified bytes. This keeps Node module resolution isolated
// from the app, unrelated installed packages and the upstream development tree.
function stage(from,to,files,expected){
  const tree=createHash('sha256');
  for(const name of files.sort()){
    const bytes=readFileSync(join(from,name));
    tree.update(name).update('\0').update(sha(bytes)).update('\n');
    mkdirSync(dirname(join(to,name)),{recursive:true});
    writeFileSync(join(to,name),bytes);
  }
  assert.equal(tree.digest('hex'),expected,'Unexpected source files in '+from);
}

async function bake(checkout,three=join(checkout,'node_modules/three')){
  const work=mkdtempSync(join(tmpdir(),'salvo-weeds-'));
  try{
    stage(checkout,work,['LICENSE','package.json','package-lock.json',
      ...readdirSync(join(checkout,'src')).map(name=>'src/'+name)],source.treeSha256);
    stage(three,join(work,'node_modules/three'),['package.json','build/three.core.js',
      'build/three.module.js'],source.three.treeSha256);
    const {getPlantData}=await import(pathToFileURL(join(work,'src/geometry.js')));
    const parts=names.map(name=>pack(getPlantData(name,options(name))));
    return {binary:Buffer.concat(parts),notice:readFileSync(join(work,'LICENSE'))};
  }finally{
    rmSync(work,{recursive:true,force:true});
  }
}

// UV addresses on ivy and sage can overshoot the leaf edges. Some petal
// tints exceed white. Saturate those channels at the edge of the UNORM range.
function unorm(value,max){
  assert(Number.isFinite(value));
  return Math.round(max*Math.min(1,Math.max(0,value)));
}

function pack({species,attributes:a,bounds:{min,max},material,index}){
  const n=a.position.length/3;
  assert(material.colorSpace==='linear-srgb'&&material.doubleSided);
  assert(n>0&&n<=65536&&index.length%3===0);
  assert(a.normal.length===3*n&&a.uv.length===2*n&&a.color.length===3*n&&a.transmission.length===n);
  for(const [key,values] of [['rgb',a.color],['uv',a.uv],['transmission',a.transmission]]){
    const outside=values.reduce((count,v)=>count+Number(v<0||v>1),0);
    assert.equal(outside,saturation[species]?.[key]??0,species+' unexpected saturation in '+key);
  }
  const record=Buffer.alloc(32+20*n+2*index.length);
  let p=record.writeUInt32LE(n);
  p=record.writeUInt32LE(index.length,p);
  for(const v of [...min,...max])p=record.writeFloatLE(v,p);
  for(let i=0;i<3*n;i++){
    const k=i%3,t=(a.position[i]-min[k])/(max[k]-min[k]);
    assert(t>=0&&t<=1);
    p=record.writeUInt16LE(unorm(t,65535),p);
  }
  for(const v of a.normal){
    assert(Math.abs(v)<=1);
    p=record.writeInt16LE(Math.round(v*32767),p);
  }
  for(const v of a.uv)p=record.writeUInt16LE(unorm(v,65535),p);
  for(const v of index)p=record.writeUInt16LE(v,p);
  for(let i=0;i<n;i++){
    for(let k=0;k<3;k++)record[p++]=unorm(a.color[3*i+k],255);
    record[p++]=unorm(a.transmission[i],255);
  }
  assert.equal(p,record.length);
  return record;
}

function checkGeometry(record,n,length,name){
  const coord=(i,k)=>record.readUInt16LE(32+6*i+2*k);
  const normal=(i,k)=>record.readInt16LE(32+6*n+6*i+2*k);
  const lo=[65535,65535,65535],hi=[0,0,0];
  for(let i=0;i<n;i++){
    assert(Math.abs(Math.hypot(normal(i,0),normal(i,1),normal(i,2))-32767)<1,name+' normal');
    for(let k=0;k<3;k++){
      lo[k]=Math.min(lo[k],coord(i,k));
      hi[k]=Math.max(hi[k],coord(i,k));
    }
  }
  assert(lo.every(x=>x===0)&&hi.every(x=>x===65535),name+' loose bounds');
  const index=i=>record.readUInt16LE(32+16*n+2*i);
  for(let i=0;i<length;i+=3){
    const a=index(i),b=index(i+1),c=index(i+2);
    assert(Math.max(a,b,c)<n,name+' index');
    // A tiny vein can collapse onto its neighbour during quantization.
    const edge=(v,k)=>coord(v,k)-coord(a,k);
    assert([0,1,2].some(k=>{
      const j=(k+1)%3;
      return edge(b,k)*edge(c,j)!==edge(b,j)*edge(c,k);
    }),name+' collapsed triangle '+i/3);
  }
}

function manifest(binary,notice){
  assert.equal(sha(notice),source.licenseSha256,'WeedsJS license mismatch');
  let offset=0;
  const models=names.map(name=>{
    const vertices=binary.readUInt32LE(offset),indices=binary.readUInt32LE(offset+4);
    const bounds=Array.from({length:6},(_,i)=>binary.readFloatLE(offset+8+4*i));
    assert(vertices>0&&vertices<=65536&&indices>0&&indices%3===0,name+' counts');
    assert(bounds.every(Number.isFinite)&&bounds.slice(0,3).every((v,i)=>v<bounds[i+3]),name+' bounds');
    const bytes=32+20*vertices+2*indices,record=binary.subarray(offset,offset+bytes);
    assert.equal(record.length,bytes,name+' truncated');
    checkGeometry(record,vertices,indices,name);
    const model={name,placement:wall.has(name)?'wall':'ground',options:options(name),
      saturatedComponents:saturation[name]??{},offset,
      vertices,indices,bounds,bytes,sha256:sha(record)};
    offset+=bytes;
    return model;
  });
  assert.equal(offset,binary.length,'Trailing bytes');
  return JSON.stringify({
    format:'SALVO plants 1',
    layout:'LE u32 vertices, u32 indices, f32 minXYZ maxXYZ, u16 XYZ[], i16 normals[], u16 UV[], u16 indices[], u8 RGB transmission[]. No padding.',
    units:'metres',axes:'Root at origin, +Y up, +Z out of wall',doubleSided:true,
    colorSpace:'linear-srgb',quantization:'XYZ relative to bounds, normals SNORM16, UV UNORM16, RGB and transmission UNORM8 with saturation',
    source,recipeSha256:sha(readFileSync(new URL(import.meta.url))),
    bytes:binary.length,sha256:sha(binary),models
  },null,2)+'\n';
}

const [mode='--check',checkout,three]=process.argv.slice(2);
if(!((mode==='--check'&&!checkout)||(['--verify','--cook'].includes(mode)&&checkout&&process.argv.length<=5))){
  throw Error('Usage: node tools/studio/weeds.mjs --check | (--cook | --verify) CHECKOUT [THREE_DIR]');
}
const bin=join(dest,'plants.bin'),json=join(dest,'plants.json');
const {binary,notice}=mode==='--check'?
  {binary:readFileSync(bin),notice:readFileSync(license)}:await bake(checkout,three);
const metadata=manifest(binary,notice);
if(mode==='--cook'){
  mkdirSync(dest,{recursive:true});
  writeFileSync(bin,binary);
  writeFileSync(json,metadata);
  writeFileSync(license,notice);
}else{
  assert.equal(metadata,readFileSync(json,'utf8'),'Plant manifest or recipe differs');
  if(mode==='--verify'){
    assert(binary.equals(readFileSync(bin)),'Plant library differs');
    assert(notice.equals(readFileSync(license)),'License differs');
  }
}
console.log('Vellara plants',mode,names.length,'species',binary.length,'bytes',sha(binary));
