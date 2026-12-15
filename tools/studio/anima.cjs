#!/usr/bin/env node
// Extract one original Pieris rapae from the MIT-licensed animaJS pack.
// --check uses the shipped geometry reader and no external dependencies.
// --bake INSECTS_BUTTERFLIES_GLB THREE_EXAMPLES_LIBS [OUTPUT] accepts
// three@0.187.0/examples/jsm/libs from the same offline tools as Kogus.
'use strict';
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url');
const {createHash}=require('node:crypto');
const root=path.resolve(__dirname,'../..');
const out=path.join(root,'src/assets/props/vellara/anima');
const sha=data=>createHash('sha256').update(data).digest('hex');
const revision='374d16304317e495581cc9404f295bf056ac543b';
const provenance={
  species:'Pieris rapae',key:'small-white',
  repository:'https://github.com/maxliebscher/animaJS',revision,
  url:'https://raw.githubusercontent.com/maxliebscher/animaJS/'+revision+'/assets/insects-butterflies.glb',
  sha256:'0799202438337fbd190bb7f36392d498d0664ee614c666ebbd522f8979b1e550',
  license:'MIT',notice:'licenses/AnimaJS.txt',
  noticeSHA256:'1f9f5b286bacdc6659b609b4af4983afcff98b513f3ec628e03a54fda3daec19',
  tool:'three@0.187.0/examples/jsm/libs/meshopt_simplifier.module.js',
  toolSHA256:'614402ffac05c8a40711f0d9a5d9a904dadc3ee2e7ed56d4568751dbd7fc8c35',
  cook:'node tools/studio/anima.cjs --bake insects-butterflies.glb THREE_EXAMPLES_LIBS'
};
const order=['body','foreR','foreL','hindR','hindL'];
const format={
  file:'white.bin',units:'metres',forward:'X',up:'Y',right:'Z',
  layout:'Five readPropGeometry records, each followed by linear RGB8 per vertex.',
  uv:'Normalized local X and absolute span from the hinge. No texture required.',
  hinge:'Positions are local to each pivot. A positive lift rotates by -side * angle about local X.',
  rest:'All five local quaternions at identity. Pivots and anchors in body coordinates.'
};

function select(file){
  const bytes=fs.readFileSync(file);
  assert.equal(sha(bytes),provenance.sha256,'Expected the pinned near butterfly pack');
  const end=20+bytes.readUInt32LE(12);
  const gltf=JSON.parse(bytes.toString('utf8',20,end)),bin=bytes.subarray(end+8);
  const {source,license}=gltf.asset.extras;
  assert.equal(source,'animaJS original procedural geometry');
  assert.equal(sha(license),provenance.noticeSHA256);
  const scene=gltf.scenes.find(s=>s.extras.key===provenance.key);
  function data(i,T){
    const a=gltf.accessors[i],v=gltf.bufferViews[a.bufferView];
    return new T(bin.buffer,bin.byteOffset+v.byteOffset,v.byteLength/T.BYTES_PER_ELEMENT);
  }
  const parts=scene.nodes.map(i=>{
    const node=gltf.nodes[i],{part,role='body',side=0}=node.extras;
    const [m]=gltf.meshes[node.mesh].primitives;
    const {POSITION,NORMAL,COLOR_0}=m.attributes;
    const {min,max,count}=gltf.accessors[POSITION];
    const {doubleSided=false,pbrMetallicRoughness}=gltf.materials[m.material];
    const pivot=node.matrix?node.matrix.slice(12,15):[0,0,0];
    if(node.matrix)assert.deepEqual(node.matrix,[1,0,0,0,0,1,0,0,0,0,1,0,...pivot,1]);
    assert.equal(node.name,provenance.key+'-'+part);
    assert.deepEqual(pbrMetallicRoughness,{metallicFactor:0,roughnessFactor:.71});
    const p=data(POSITION,Float32Array),n=data(NORMAL,Float32Array);
    const rgb=data(COLOR_0,Uint16Array),ix=data(m.indices,Uint16Array);
    // The GLB's normalized RGB16 triples occupy four words per vertex.
    assert(gltf.accessors[COLOR_0].normalized&&rgb.length===4*count&&n.length===p.length);
    return {meta:{part,side,role,pivot,doubleSided},p,n,rgb,ix,min,max,count};
  });
  assert.deepEqual(parts.map(a=>a.meta.part),order);
  return {license,parts,extras:scene.extras};
}

// The left and right geometry is mirrored exactly. Use the same vertex
// selection across each pair to retain the matching scales and spots.
function reduce(mesh,tool){
  const {p,n,rgb,ix,min,max,count,meta}=mesh;
  const attributes=new Float32Array(6*count),lock=new Uint8Array(count);
  for(let i=0;i<count;i++)for(let k=0;k<3;k++){
    const j=3*i+k;
    attributes[6*i+k]=n[j];
    attributes[6*i+3+k]=rgb[4*i+k]/65535;
    if(p[j]===min[k]||p[j]===max[k])lock[i]=1;
  }
  const target=meta.side?1800:1500;
  const [index,error]=tool.simplifyWithAttributes(ix,p,3,attributes,6,
    [.025,.025,.025,.11,.11,.11],lock,3*target,.006,['RegularizeLight']);
  assert(error<.005&&index.length>=3*(target-24));
  const [remap,vertices]=tool.compactMesh(index);
  return {remap,index,vertices,error};
}

function pack(mesh,reduction){
  const {p,n,rgb,min,max,meta}=mesh;
  const {remap,index,vertices:v}=reduction;
  const rgbStart=32+16*v+2*index.length;
  const bytes=Buffer.alloc(rgbStart+3*v);
  bytes.writeUInt32LE(v);bytes.writeUInt32LE(index.length,4);
  [...min,...max].forEach((x,j)=>bytes.writeFloatLE(x,8+4*j));
  const unit=x=>Math.round(x*65535);
  for(const [i,j] of remap.entries()){
    if(j>=v)continue;
    for(let k=0;k<3;k++){
      const a=(p[3*i+k]-min[k])/(max[k]-min[k]);
      bytes.writeUInt16LE(unit(a),32+6*j+2*k);
      bytes.writeInt16LE(Math.round(n[3*i+k]*32767),32+6*v+6*j+2*k);
      bytes[rgbStart+3*j+k]=Math.round(rgb[4*i+k]/257);
    }
    bytes.writeUInt16LE(unit((p[3*i]-min[0])/(max[0]-min[0])),32+12*v+4*j);
    bytes.writeUInt16LE(unit(Math.abs(p[3*i+2])/Math.max(-min[2],max[2])),34+12*v+4*j);
  }
  for(let i=0;i<index.length;i++){
    const j=meta.side<0&&i%3?i+(i%3===1?1:-1):i;
    bytes.writeUInt16LE(index[j],32+16*v+2*i);
  }
  return bytes;
}

async function bake(input,folder,output){
  assert.equal(require('node:os').endianness(),'LE');
  const lib=path.resolve(folder,'meshopt_simplifier.module.js');
  assert.equal(sha(fs.readFileSync(lib)),provenance.toolSHA256,'Expected '+provenance.tool);
  const {MeshoptSimplifier:tool}=await import(pathToFileURL(lib).href);
  await tool.ready;
  const {license,parts,extras}=select(input),chunks=[],records=[];
  let offset=0,reduction;
  for(const [i,part] of parts.entries()){
    if(part.meta.side<0){
      const other=parts[i-1];
      assert(part.rgb.every((x,k)=>x===other.rgb[k]));
      for(const key of ['p','n'])assert(part[key].every((x,k)=>x===other[key][k]*(k%3===2?-1:1)));
      assert(part.ix.every((x,k)=>x===other.ix[k%3?k+(k%3===1?1:-1):k]));
    }else reduction=reduce(part,tool);
    const bytes=pack(part,reduction);
    records.push({...part.meta,offset,bytes:bytes.length,vertices:reduction.vertices,
      triangles:reduction.index.length/3,sourceTriangles:part.ix.length/3,error:reduction.error});
    chunks.push(bytes);offset+=bytes.length;
  }
  const data=Buffer.concat(chunks),{span,foot,anchors}=extras;
  const meta={provenance,format,span,foot,anchors,metalness:0,roughness:.71,parts:records,sha256:sha(data)};
  assert(data.length<155000);
  fs.mkdirSync(output,{recursive:true});
  fs.writeFileSync(path.join(output,'white.bin'),data);
  fs.writeFileSync(path.join(output,'white.json'),JSON.stringify(meta,null,2)+'\n');
  if(output===out)fs.writeFileSync(path.join(root,provenance.notice),license);
}


function check(output){
  const THREE=require('../three-classic.cjs');
  const read=vm.runInNewContext(fs.readFileSync(path.join(root,'src/environment/props.js'),'utf8')+
    '\nreadPropGeometry',{THREE});
  const meta=JSON.parse(fs.readFileSync(path.join(output,'white.json'),'utf8'));
  assert.deepEqual(meta.provenance,provenance);assert.deepEqual(meta.format,format);
  assert.equal(sha(fs.readFileSync(path.join(root,provenance.notice))),provenance.noticeSHA256);
  assert.deepEqual(meta.parts.map(m=>m.part),order);
  const data=fs.readFileSync(path.join(output,format.file));
  assert(data.length<155000);assert.equal(sha(data),meta.sha256);
  let offset=0,triangles=0,span=0,other;
  for(const spec of meta.parts){
    assert.equal(offset,spec.offset);
    const end=offset+spec.bytes-3*spec.vertices;
    const g=read(data.subarray(offset,end)),{position:p,normal:n}=g.attributes;
    assert.equal(p.count,spec.vertices);
    assert.equal(g.index.count,spec.triangles*3);
    assert(g.index.array.every(i=>i<p.count));
    const colors=data.subarray(end,end+3*p.count);
    assert(Math.min(...colors)<50&&Math.max(...colors)>(spec.side?180:24));
    assert(spec.error<.005);
    const point=new THREE.Vector3(),pivot=new THREE.Vector3(...spec.pivot);
    const feet=Array.from({length:6},(_,i)=>new THREE.Vector3(...meta.anchors['foot'+i]));
    const contact=feet.map(()=>Infinity);
    const raised=new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1,0,0),-spec.side*.86);
    let yMax=-Infinity,foot=Infinity,tip=0;
    for(let j=0;j<p.count;j++){
      assert(Math.abs(point.fromBufferAttribute(n,j).length()-1)<.0001);
      point.fromBufferAttribute(p,j);
      if(spec.side){
        assert(spec.side*point.z>=-1e-9);
        tip=Math.max(tip,Math.abs(point.z+pivot.z));
        yMax=Math.max(yMax,point.applyQuaternion(raised).add(pivot).y);
      }else{
        foot=Math.min(foot,point.y);
        for(let k=0;k<feet.length;k++)contact[k]=Math.min(contact[k],point.distanceTo(feet[k]));
      }
    }
    if(!spec.side){
      assert(spec.doubleSided&&Math.abs(foot-meta.anchors.landing[1])<1e-7);
      assert(contact.every(distance=>distance<1e-7),'Foot displaced from landing plane');
    }else{
      assert(!spec.doubleSided&&yMax>.012,'Wing does not lift away from body');
      if(spec.role==='fore')span+=tip;
      if(spec.side<0){
        assert(Math.abs(other.tip-tip)<1e-8&&Math.abs(other.yMax-yMax)<1e-8);
        assert.equal(pivot.z,-other.pivot.z);
        assert.equal(pivot.x,other.pivot.x);
        assert.equal(pivot.y,other.pivot.y);
        assert(colors.equals(other.colors));
      }else other={tip,yMax,colors,pivot};
    }
    triangles+=spec.triangles;offset+=spec.bytes;
  }
  assert.equal(offset,data.length);
  assert(Math.abs(span-meta.span)<1e-7&&Math.abs(span-.046)<.0001);
  console.log(provenance.species,triangles,'triangles,',data.length,'bytes,',span*1000,'mm span');
}

async function main(){
  const [mode,a,b,c,...rest]=process.argv.slice(2);
  if(mode==='--check'&&!b)return check(a||out);
  if(mode!=='--bake'||!a||!b||rest.length)
    throw Error('Usage: node anima.cjs --check [OUTPUT] or --bake INSECTS_BUTTERFLIES_GLB THREE_EXAMPLES_LIBS [OUTPUT]');
  await bake(a,b,c||out);check(c||out);
}
main().catch(e=>{console.error(e);process.exitCode=1;});
