#!/usr/bin/env node
// Old Town crockery. --check needs only Node and the checked-in files.
// --bake GLB_DIRECTORY THREE_EXAMPLES_LIBS [OUTPUT] additionally uses ImageMagick
// and three@0.187.0/examples/jsm/libs/{meshopt_decoder,meshopt_simplifier}.module.js.
// Save the two public URLs below under their original filenames, without ?v=…
'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const {createHash}=require('node:crypto');
const {execFileSync}=require('node:child_process');
const {pathToFileURL}=require('node:url');
const root=path.resolve(__dirname,'../..');
const output=path.join(root,'src/assets/props/vellara/kogus');
const site='https://crockery.kogus.dev/';
const sha=bytes=>createHash('sha256').update(bytes).digest('hex');
const source={
  collection:site+'collection.json',page:site,
  license:'CC0-1.0',licenseUrl:'https://creativecommons.org/publicdomain/zero/1.0/',
  scope:'Vessel geometry and textures, as stated in the viewer guide and GLB asset.extras.',
};
const vessels=[
  {id:'jug',file:'ceramic-26-terracotta-jug-cc0.glb',faces:15000,normalWeight:.055,
    sha256:'5c0057111bfd345737dae5f25d4615d028715fa252720e2247eda5dfcc0197e8'},
  {id:'bowl',file:'ceramic-18-ochre-bowl-cc0.glb',faces:11000,normalWeight:.03,
    sha256:'76c6696ebaf04783e52ec2a7d527512132f686a54f3dafa25fbc6ede366eea25'}
];
const meshopt={
  decoder:'d428e73a000057c6c94bfcedc3412d0c2dc14ca8800e88553aab05113ad2bf19',
  simplifier:'614402ffac05c8a40711f0d9a5d9a904dadc3ee2e7ed56d4568751dbd7fc8c35',
};
const maps=[
  {name:'color',suffix:'diff',size:1024,colorSpace:'sRGB',channels:'RGB base colour',filter:'original'},
  {name:'normal',suffix:'nor_gl',size:512,colorSpace:'data',channels:'XYZ tangent normal',filter:'unit vector mean'},
  {name:'orm',suffix:'arm',size:512,colorSpace:'data',channels:'R occlusion, G roughness, B metallic',filter:'linear mean'}
];
const material={
  baseColorFactor:[1,1,1,1],roughnessFactor:1,metallicFactor:1,occlusionStrength:1,normalScale:1,
  doubleSided:false,uv:'TEXCOORD_0',flipY:false,wrapS:'Repeat',wrapT:'ClampToEdge',
  // The Classic batch drops the glTF tangent. Mirror GLTFLoader's derivative path.
  derivativeNormalScale:[1,-1],
};
const recipe={
  source,units:'metres',up:'+Y',ground:0,
  cooker:'node tools/studio/kogus.cjs --bake GLB_DIRECTORY THREE_EXAMPLES_LIBS [OUTPUT]',
  meshopt:{package:'three@0.187.0/examples/jsm/libs',sha256:meshopt},
  material,
};

async function modules(folder){
  async function load(name){
    const f=path.resolve(folder,'meshopt_'+name+'.module.js');
    assert.equal(sha(fs.readFileSync(f)),meshopt[name],'Expected three@0.187.0 '+name);
    return import(pathToFileURL(f).href);
  }
  const {MeshoptDecoder:decoder}=await load('decoder');
  const {MeshoptSimplifier:simplifier}=await load('simplifier');
  await Promise.all([decoder.ready,simplifier.ready]);
  return {decoder,simplifier};
}

// Decode just the pinned release pair. Each has one untransformed mesh and
// a single material with all artwork embedded in the GLB binary chunk.
function readVessel(folder,spec,decoder){
  const bytes=fs.readFileSync(path.join(folder,spec.file));
  assert.equal(sha(bytes),spec.sha256,'Mismatched source '+spec.file);
  assert.equal(bytes.toString('ascii',0,4),'glTF');
  assert.equal(bytes.readUInt32LE(4),2);
  assert.equal(bytes.length,bytes.readUInt32LE(8));
  const end=20+bytes.readUInt32LE(12);
  const doc=JSON.parse(bytes.toString('utf8',20,end)),bin=bytes.subarray(end+8);
  assert.equal(doc.asset.extras.license,source.license);
  assert.equal(doc.asset.extras.licenseUrl,source.licenseUrl);
  assert.deepEqual(doc.nodes,[{mesh:0,name:'Vessel'}]);
  const primitive=doc.meshes[0].primitives[0],m=doc.materials[primitive.material];
  const pbr=m.pbrMetallicRoughness;
  assert.deepEqual(pbr.baseColorFactor,material.baseColorFactor);
  assert.equal(pbr.roughnessFactor,material.roughnessFactor);
  assert.equal(pbr.metallicFactor,material.metallicFactor);
  assert.equal(m.normalTexture.scale,material.normalScale);
  assert.equal(m.occlusionTexture.strength,material.occlusionStrength);
  assert.equal(m.doubleSided,material.doubleSided);
  assert.equal(m.occlusionTexture.index,pbr.metallicRoughnessTexture.index);
  const slice=v=>bin.subarray(v.byteOffset,v.byteOffset+v.byteLength);
  const images=[pbr.baseColorTexture,m.normalTexture,m.occlusionTexture].map(({index},i)=>{
    const t=doc.textures[index],s=doc.samplers[t.sampler],im=doc.images[t.extensions.EXT_texture_webp.source];
    assert(s.wrapS===10497&&s.wrapT===33071);
    assert.equal(im.name,maps[i].name);
    assert.equal(im.mimeType,'image/webp');
    return slice(doc.bufferViews[im.bufferView]);
  });
  function attribute(key,Type,stride){
    const a=doc.accessors[key==='indices'?primitive.indices:primitive.attributes[key]];
    const ext=doc.bufferViews[a.bufferView].extensions.EXT_meshopt_compression;
    assert.equal(ext.count,a.count);
    assert.equal(ext.byteStride,stride);
    const data=new Uint8Array(a.count*stride);
    decoder.decodeGltfBuffer(data,a.count,stride,slice(ext),ext.mode,ext.filter);
    return new Type(data.buffer);
  }
  return {images,positions:attribute('POSITION',Float32Array,12),
    normals:attribute('NORMAL',Int16Array,8),uv:attribute('TEXCOORD_0',Uint16Array,4),
    indices:attribute('indices',Uint16Array,2),bounds:doc.accessors[primitive.attributes.POSITION]};
}

function pack(spec,{positions,normals,uv,indices,bounds},simplifier){
  const {min,max,count}=bounds,attrs=new Float32Array(5*count),lock=new Uint8Array(count);
  // Keep the authored silhouette extrema, including the handle and pouring lip.
  for(let i=0;i<count;i++){
    const y=positions[3*i+1];
    if(spec.id==='jug'?y>=max[1]-.003:y===0)lock[i]=1;
    for(let c=0;c<3;c++){
      const p=positions[i*3+c];
      if((p===min[c]&&c!==1)||p===max[c])lock[i]=1;
      attrs[i*5+c]=normals[i*4+c]/32767;
    }
    for(let c=0;c<2;c++)attrs[i*5+3+c]=uv[i*2+c]/65535;
  }
  const w=spec.normalWeight;
  const [index,error]=simplifier.simplifyWithAttributes(indices,positions,3,attrs,5,
    [w,w,w,.12,.12],lock,spec.faces*3,.002,['RegularizeLight']);
  assert(index.length===spec.faces*3&&error<.002,'Excessive simplification error');
  // Remap exactly the selected vertices. Copy signed normals and UV16
  // verbatim, skipping the glTF padding word after each XYZ normal.
  const [remap,n]=simplifier.compactMesh(index);
  const bytes=Buffer.alloc(32+16*n+2*index.length);
  bytes.writeUInt32LE(n);bytes.writeUInt32LE(index.length,4);
  [...min,...max].forEach((v,i)=>bytes.writeFloatLE(v,8+i*4));
  for(const [i,j] of remap.entries()){
    if(j>=n)continue;
    for(let c=0;c<3;c++){
      const r=(positions[i*3+c]-min[c])/(max[c]-min[c]);
      bytes.writeUInt16LE(Math.round(r*65535),32+6*j+2*c);
      bytes.writeInt16LE(normals[i*4+c],32+6*n+6*j+2*c);
    }
    for(let c=0;c<2;c++)bytes.writeUInt16LE(uv[i*2+c],32+12*n+4*j+2*c);
  }
  index.forEach((v,i)=>bytes.writeUInt16LE(v,32+16*n+2*i));
  return {bytes,error};
}


function magick(args,input){
  return execFileSync('magick',args,{input,maxBuffer:4*1024*1024});
}

function texture(map,input){
  if(map.name==='color')return input;
  // 2x2 filter in linear data space. Never pass the normal through an
  // sRGB transform or a chroma-subsampled codec.
  const raw=magick(['webp:-','-depth','8','rgb:-'],input);
  assert.equal(raw.length,1024*1024*3);
  const rgb=Buffer.alloc(512*512*3),v=[0,0,0];
  for(let y=0;y<512;y++)for(let x=0;x<512;x++){
    for(let k=0;k<3;k++){
      const i=(2048*y+2*x)*3+k;
      v[k]=(raw[i]+raw[i+3]+raw[i+3072]+raw[i+3075])*.25;
    }
    if(map.name==='normal'){
      const r=127.5/Math.hypot(v[0]-127.5,v[1]-127.5,v[2]-127.5);
      for(let k=0;k<3;k++)v[k]=127.5+(v[k]-127.5)*r;
      assert(v[2]>127.5);
    }else assert.equal(v[2],0,'Unexpected metal in ceramic glaze');
    for(let k=0;k<3;k++)rgb[3*(512*y+x)+k]=Math.round(v[k]);
  }
  const result=magick(['-size','512x512','-depth','8','rgb:-','-strip','-define','webp:method=6',
    '-define','webp:lossless=true','-quality','100','webp:-'],rgb);
  assert(magick(['webp:-','-depth','8','rgb:-'],result).equals(rgb));
  return result;
}

const THREE=require('../three-classic.cjs');
const props=fs.readFileSync(path.join(root,'src/environment/props.js'),'utf8');
const readPropGeometry=vm.runInNewContext(props+'\nreadPropGeometry',{THREE});
function geometry(binary,spec){
  const g=readPropGeometry(binary),{position:p,normal,uv}=g.attributes;
  const ix=g.index.array;
  assert.equal(ix.length,3*spec.faces);
  assert(ix.every(i=>i<p.count)&&new Set(ix).size===p.count);
  assert(uv.array.every(v=>v>=0&&v<=1));
  g.computeBoundingBox();
  const min=g.boundingBox.min.toArray(),max=g.boundingBox.max.toArray();
  assert.equal(min[1],0,'Floating crockery');
  assert(min[0]<0&&max[0]>0&&min[2]<0&&max[2]>0);
  let foot=0,lip=0,handle=0;
  for(let i=0;i<p.count;i++){
    const len=Math.hypot(normal.getX(i),normal.getY(i),normal.getZ(i));
    assert(Math.abs(len-1)<.0001,'Damaged vertex normal');
    if(p.getY(i)<.00001)foot++;
    if(p.getY(i)>max[1]-.003)lip++;
    if(p.getX(i)>.08)handle++;
  }
  assert(foot>=60&&lip>=100&&(spec.id!=='jug'||handle>=100),'Missing foot, lip or handle');
  // Test the real runtime decoder at the shipping precision. Triangles
  // spanning a single UV latitude have no derivative tangent. Bound that
  // tiny area instead of pulling the texture off the original vertices.
  const A=new THREE.Vector3(),B=A.clone(),C=A.clone(),N=A.clone();
  let area=0,flat=0;
  for(let i=0;i<ix.length;i+=3){
    const a=ix[i],b=ix[i+1],c=ix[i+2];
    A.fromBufferAttribute(p,a);
    B.fromBufferAttribute(p,b).sub(A);
    C.fromBufferAttribute(p,c).sub(A);
    A.crossVectors(B,C);
    N.fromBufferAttribute(normal,a).add(B.fromBufferAttribute(normal,b)).add(C.fromBufferAttribute(normal,c));
    assert(A.dot(N)>0,'Collapsed or inverted face');
    const size=A.length();
    area+=size;
    const u=v=>Math.round(uv.getX(v)*65535),v=k=>Math.round(uv.getY(k)*65535);
    if((u(b)-u(a))*(v(c)-v(a))===(v(b)-v(a))*(u(c)-u(a)))flat+=size;
  }
  assert(flat/area<.0003,'Excessive collapsed UV area');
  return {vertices:p.count,triangles:ix.length/3,min,max};
}

function original(spec){
  return {url:site+spec.file+'?v='+spec.sha256.slice(0,16),sha256:spec.sha256};
}
function artifact(file,data){
  return {file,bytes:data.length,sha256:sha(data)};
}
async function bake(folder,libs,dest){
  assert.equal(require('node:os').endianness(),'LE');
  const {decoder,simplifier}=await modules(libs),models=[],files=new Map();
  for(const spec of vessels){
    const data=readVessel(folder,spec,decoder);
    const {bytes,error}=pack(spec,data,simplifier);
    const file=spec.id+'.bin';
    const mesh={...artifact(file,bytes),...geometry(bytes,spec),error,
      sourceVertices:data.bounds.count,sourceTriangles:data.indices.length/3};
    files.set(file,bytes);
    const textures=maps.map((map,k)=>{
      const name=spec.id+'_'+map.suffix+'.webp',input=data.images[k];
      const bytes=texture(map,input);
      files.set(name,bytes);
      return {...map,...artifact(name,bytes),sourceSHA256:sha(input),sourceSize:1024};
    });
    models.push({id:spec.id,original:original(spec),mesh,textures});
  }
  fs.mkdirSync(dest,{recursive:true});
  for(const [file,bytes] of files)fs.writeFileSync(path.join(dest,file),bytes);
  fs.writeFileSync(path.join(dest,'kogus.json'),JSON.stringify({...recipe,models},null,2)+'\n');
}
function check(folder){
  const {models,...meta}=JSON.parse(fs.readFileSync(path.join(folder,'kogus.json'),'utf8'));
  assert.deepEqual(meta,recipe);
  assert.equal(models.length,vessels.length);
  let total=0;
  function verify(item,file){
    const bytes=fs.readFileSync(path.join(folder,file));
    assert.equal(item.file,file);
    assert.equal(item.bytes,bytes.length);
    assert.equal(item.sha256,sha(bytes),file);
    total+=bytes.length;
    return bytes;
  }
  for(const [i,spec] of vessels.entries()){
    const {id,mesh,original:glb,textures}=models[i];
    assert.equal(id,spec.id);
    assert.deepEqual(glb,original(spec));
    const measured=geometry(verify(mesh,id+'.bin'),spec);
    for(const key of Object.keys(measured))assert.deepEqual(mesh[key],measured[key]);
    assert(mesh.error>=0&&mesh.error<.002);
    assert.equal(textures.length,maps.length);
    for(const [k,map] of maps.entries()){
      const item=textures[k];
      for(const key of Object.keys(map))assert.equal(item[key],map[key]);
      const bytes=verify(item,id+'_'+map.suffix+'.webp');
      assert.equal(bytes.readUInt32LE(4)+8,bytes.length);
      assert.equal(bytes.toString('ascii',8,12),'WEBP');
      if(map.name==='color'){
        assert.equal(item.sourceSHA256,item.sha256,'Original glaze artwork changed');
        assert.equal(bytes.toString('ascii',12,16),'VP8 ');
        assert.equal(bytes.readUInt16LE(26),map.size);
        assert.equal(bytes.readUInt16LE(28),map.size);
      }else{
        assert.equal(bytes.toString('ascii',12,16),'VP8L');
        const header=bytes.readUInt32LE(21);
        assert.equal((header&16383)+1,map.size);
        assert.equal(((header>>14)&16383)+1,map.size);
      }
    }
    console.log(id,mesh.vertices,'vertices,',mesh.triangles,'triangles,',mesh.max[1]*1e3,'mm high');
  }
  assert(total<=1480000,'Crockery exceeds the binary budget');
  console.log(total,'bytes of CC0 crockery verified');
}

async function main(){
  const [mode,a,b,c,...rest]=process.argv.slice(2);
  if(mode==='--check'&&!b)return check(a||output);
  if(mode!=='--bake'||!a||!b||rest.length)
    throw Error('Usage: node kogus.cjs --check [OUTPUT] or --bake GLB_DIRECTORY THREE_EXAMPLES_LIBS [OUTPUT]');
  await bake(a,b,c||output);
  check(c||output);
}
main().catch(e=>{console.error(e);process.exitCode=1;});
