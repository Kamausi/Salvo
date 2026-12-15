// Seeded Old Town understory. See docs/rootcause.md for upstream and replay.
'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const {createHash}=require('node:crypto');
const THREE=require('../three-classic.cjs');
const V=THREE.Vector3;
const root=path.join(__dirname,'../..');
const dir=path.join(root,'src/assets/props/vellara/rootcause');
const output=path.join(dir,'fronds.bin'),manifest=path.join(dir,'fronds.json');
const source={
  repository:'https://github.com/wrong-nebula/rootcause',
  commit:'3c993c50bb1ac86576d937660b1fc7a65131b9a1',
  version:'0.1.0',license:'MIT',notice:'licenses/Rootcause.txt',
  hashes:{
    'LICENSE':'d00215658cde5d6c81af811453424f93cf04c60c7233cb82440c522cf1f04337',
    'pkg/rootcause.mjs':'c0c61d15e34dba4d691767b4d2e5dda43207c18878f6753b8004d6ee0de42465',
    'pkg/rootcause_wasm.wasm':'950d462633d94ab20f87ba3c9536c6b20a0cebec3601320586e768587b4923cd'
  }
};
const sha=data=>createHash('sha256').update(data).digest('hex');
const recipes=[
  ['fern',8731,.237],['fern',21953,.248],['fern',7327,.213],
  ['tussock_grass',461,.231],['tussock_grass',1579,.237],['tussock_grass',4271,.198]
];
const recipe=([species,seed,height])=>'units("m"); target("threejs");\nplant = understory(species="'+species+
  '", age=0.81, height='+height+', season="summer", seed='+seed+')';

async function engine(checkout){
  function read(name){
    const bytes=fs.readFileSync(path.join(checkout,name));
    assert.equal(sha(bytes),source.hashes[name],'Unexpected Rootcause '+name);
    return bytes;
  }
  const license=read('LICENSE'),wasm=read('pkg/rootcause_wasm.wasm');
  assert.deepEqual(WebAssembly.Module.imports(new WebAssembly.Module(wasm)),[]);
  // Load exactly the checked wrapper bytes. No dependency resolution, file
  // access, fetches or changes to the installed version of Three.js.
  const code=read('pkg/rootcause.mjs').toString('base64');
  const {RootcauseWasm}=await import('data:text/javascript;base64,'+code);
  return {rc:await RootcauseWasm.init(wasm),license};
}

// Read only the tightly packed float leaf attributes in this pinned exporter.
// The local tree transform is identity and the Three.js target is already Y-up.
function leaves(glb,name){
  assert.equal(glb.toString('ascii',0,4),'glTF');
  assert.equal(glb.readUInt32LE(4),2);
  assert.equal(glb.readUInt32LE(8),glb.length);
  const end=20+glb.readUInt32LE(12);
  const doc=JSON.parse(glb.toString('utf8',20,end));
  assert.equal(glb.toString('ascii',end+4,end+7),'BIN');
  assert.equal(end+8+glb.readUInt32LE(end),glb.length);
  const mesh=doc.meshes[0],batch=mesh.primitives.find(p=>doc.materials[p.material].name===name);
  assert(batch&&batch.mode===4,name);
  const read=(input,type,stride)=>{
    const a=doc.accessors[batch.attributes[input]],v=doc.bufferViews[a.bufferView];
    assert.equal(a.type,type);
    assert.equal(a.componentType,5126);
    assert.equal(v.buffer,0);
    assert(!a.sparse&&!a.byteOffset&&!v.byteStride&&v.byteLength===a.count*stride*4);
    const start=end+8+v.byteOffset;
    assert(start>=end+8&&start+v.byteLength<=glb.length);
    return Array.from({length:a.count},(_,i)=>{
      const pos=start+i*stride*4;
      return new V(glb.readFloatLE(pos),glb.readFloatLE(pos+4),glb.readFloatLE(pos+8));
    });
  };
  const pos=read('POSITION','VEC3',3),rgb=read('COLOR_0','VEC4',4);
  assert.equal(pos.length,rgb.length);
  return {pos,rgb};
}

function model(){
  const p=[],colour=[],uv=[],index=[];
  function vertex(point,c,shade,transmission,flex){
    p.push(point.x,point.y,point.z);
    colour.push(c.x*shade,c.y*shade,c.z*shade);
    uv.push(transmission,flex);
    return p.length/3-1;
  }
  return {p,colour,uv,index,vertex};
}

function fern({pos,rgb}){
  const data=model(),{vertex,index}=data;
  assert.equal(pos.length,14*11*3);
  // The GLB carries a cupped strip per frond, with serration in its mask.
  // Convert that shape to individual folded pinnae for silhouette shadows
  // and grazing views. Every station follows the source midrib exactly.
  for(let k=0;k<14;k++){
    const first=k*33;
    const sample=(values,t,side=0)=>{
      const row=Math.min(9,Math.floor(10*t)),i=first+row*3+side+1;
      return values[i].clone().lerp(values[i+3],10*t-row);
    };
    const root=sample(pos,0),tip=sample(pos,1);
    const side=sample(pos,.5,1).sub(sample(pos,.5,-1)).normalize();
    const length=root.distanceTo(tip);
    const plane=t=>sample(pos,Math.min(t+.035,1)).sub(sample(pos,Math.max(0,t-.035))).normalize();
    const plantTone=.68+.18*Math.sin(k*8.31+length*27);
    const shade=t=>plantTone*(.52+.48*Math.sqrt(t));
    let prev;
    for(let j=-1;j<=28;j++){
      const t=Math.max(j/28,0),mid=sample(pos,t),along=plane(t);
      // Open the crown just enough to avoid fourteen coincident stems.
      if(j<=0){
        const radial=tip.clone().setY(0).normalize();
        mid.addScaledVector(radial,j===0?.006:.004);
        along.set(0,1,0);
        if(j===-1)mid.y=0;
      }
      const normal=along.clone().cross(side).normalize();
      const radius=.00050+.0021*(1-t)**2;
      const start=data.p.length/3;
      for(let s=0;s<3;s++){
        const theta=s*Math.PI*2/3;
        const v=mid.clone().addScaledVector(side,radius*Math.cos(theta))
          .addScaledVector(normal,radius*Math.sin(theta));
        if(j===-1)v.y=0;
        vertex(v,sample(rgb,t),shade(t)*.84,.65,t*t);
        if(j>=0){
          const l=(s+1)%3;
          index.push(prev+s,prev+l,start+s,prev+l,start+l,start+s);
        }
      }
      prev=start;
      if(j<2||j>27||j%2)continue;
      const size=.029*length*(1-.27*t);
      for(const sign of [-1,1]){
        const across=sample(pos,t,sign).sub(mid);
        const color=sample(rgb,t,sign);
        const free=t*t;
        const base=vertex(mid,color,shade(t)*.8,.71,free);
        // Narrow scalloped edges, central rib and light grazing the tips.
        // The shorter, staggered pinnae on opposite sides avoid a fan shape.
        const point=(u,v)=>{
          const q=mid.clone().addScaledVector(across,u);
          q.addScaledVector(along,u*length*(.049+.012*sign)+v*size);
          q.addScaledVector(normal,size*(.37*Math.sin(Math.PI*u)-.22*Math.abs(v)-.40*u*u));
          return vertex(q,color,shade(t)*(.81+.25*u+.086*v),.71+.23*u,free+.14*u);
        };
        for(const [u,w] of [[.14,.51],[.39,.86],[.61,.69],[.79,.68]]){
          const a=point(u,-w*sign),b=point(u,0),c=point(u,w*sign);
          if(u===.14)index.push(base,b,a,base,c,b);
          else index.push(a-3,b-3,a,a,b-3,b,b-3,c-3,b,b,c-3,c);
        }
        const end=point(.98,0);
        index.push(end-3,end-2,end,end-2,end-1,end);
      }
    }
  }
  return data;
}

function grass({pos,rgb}){
  const data=model(),{vertex,index}=data;
  assert.equal(pos.length,105*10);
  // Preserve each exported blade's wind lean, arch, straw mix and taper.
  // Narrow the seven prairie clumps to a single clump beside the paving.
  for(let i=0;i<pos.length;i+=10){
    const foot=pos[i].clone().lerp(pos[i+1],.5);
    const shift=new V(-.89*foot.x,-foot.y,-.89*foot.z);
    for(let j=0;j<5;j++){
      const u=j/4;
      const a=i+j*2,b=a+1;
      const mid=pos[a].clone().lerp(pos[b],.5).add(shift);
      const edge=pos[b].clone().sub(pos[a]).multiplyScalar(.26);
      const tint=rgb[a].clone().multiply(new V(.81,.77,.62));
      const shade=(.37+.52*Math.sqrt(u))*(.90+.10*Math.sin(i*8.2));
      const p=vertex(mid.clone().sub(edge),tint,shade,.82,u*u);
      const crease=mid.clone();
      crease.y+=.27*edge.length()*Math.sin(Math.PI*u);
      vertex(crease,tint,shade*1.08,.82,u*u);
      vertex(mid.add(edge),tint,shade*.81,.82,u*u);
      if(j>0)for(const s of [p,p+1])index.push(s-3,s,s-2,s-2,s,s+1);
    }
  }
  return data;
}

// Classic's readPropGeometry layout followed by linear RGB8 per vertex.
// UV carries transmission and normalised wind weight for townHerb.
function pack({p,colour,uv,index}){
  const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));
  g.setIndex(index);
  g.computeVertexNormals();
  g.computeBoundingBox();
  const min=g.boundingBox.min.toArray(),max=g.boundingBox.max.toArray();
  const count=g.attributes.position.count;
  assert(count<65536&&index.every(i=>i>=0&&i<count));
  const out=Buffer.alloc(32+19*count+index.length*2);
  let at=out.writeUInt32LE(count);
  at=out.writeUInt32LE(index.length,at);
  for(const value of [...min,...max])at=out.writeFloatLE(value,at);
  function unit(x,levels){
    assert(x>=0&&x<=1,'Invalid unit channel '+x);
    return Math.round(x*levels);
  }
  for(const [i,x] of g.attributes.position.array.entries()){
    const k=i%3;
    at=out.writeUInt16LE(unit((x-min[k])/(max[k]-min[k]),65535),at);
  }
  for(const v of g.attributes.normal.array)at=out.writeInt16LE(Math.round(v*32767),at);
  for(const v of uv)at=out.writeUInt16LE(unit(v,65535),at);
  for(const v of index)at=out.writeUInt16LE(v,at);
  for(const v of colour)out[at++]=unit(v,255);
  assert.equal(at,out.length);
  return out;
}

async function cook(checkout){
  const {rc,license}=await engine(checkout),models=[],parts=[];
  for(const params of recipes){
    const [species,seed]=params,script=recipe(params);
    rc.reset();
    const {changed:[entry]}=rc.eval(script);
    assert.equal(entry.species,species);
    assert.equal(entry.seed,seed);
    assert(!entry.lint);
    const glb=Buffer.from(rc.exportBytes('plant','glb','threejs'));
    const fernModel=species==='fern';
    const g=leaves(glb,fernModel?'fern_frond':'tussock_blades');
    const binary=pack(fernModel?fern(g):grass(g));
    models.push({script,geometryHash:entry.geometry_hash,glbSha256:sha(glb),
      vertices:binary.readUInt32LE(0),triangles:binary.readUInt32LE(4)/3,sha256:sha(binary)});
    parts.push(binary);
  }
  const binary=Buffer.concat(parts);
  return {binary,license,catalog:JSON.stringify({source,models,sha256:sha(binary)},null,2)+'\n'};
}

async function main(){
  const [action,checkout]=process.argv.slice(2);
  const notice=path.join(root,source.notice);
  if(action==='--check'){
    const data=JSON.parse(fs.readFileSync(manifest));
    const binary=fs.readFileSync(output);
    assert.deepEqual(data.source,source);
    assert.equal(data.models.length,recipes.length);
    assert.equal(data.sha256,sha(binary));
    assert.equal(sha(fs.readFileSync(notice)),source.hashes.LICENSE);
    let at=0;
    for(const [i,model] of data.models.entries()){
      assert.equal(model.script,recipe(recipes[i]));
      assert.equal(model.vertices,binary.readUInt32LE(at));
      assert.equal(3*model.triangles,binary.readUInt32LE(at+4));
      const end=at+32+19*model.vertices+6*model.triangles;
      assert.equal(sha(binary.subarray(at,end)),model.sha256);
      at=end;
    }
    assert.equal(at,binary.length);
  }else{
    assert(checkout&&['--cook','--verify'].includes(action),'Use --check or --cook / --verify CHECKOUT');
    const {binary,license,catalog}=await cook(checkout);
    if(action==='--cook'){
      fs.mkdirSync(dir,{recursive:true});
      fs.writeFileSync(output,binary);
      fs.writeFileSync(notice,license);
      fs.writeFileSync(manifest,catalog);
    }else{
      assert.equal(sha(binary),sha(fs.readFileSync(output)));
      assert.equal(catalog,fs.readFileSync(manifest,'utf8'));
      assert.equal(sha(license),sha(fs.readFileSync(notice)));
    }
  }
  console.log('Rootcause',action,recipes.length,'plants',sha(fs.readFileSync(output)));
}
main().catch(err=>{console.error(err);process.exitCode=1;});
