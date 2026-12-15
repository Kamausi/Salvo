#!/usr/bin/env node
// Bake the two cutting boards independently of room light and direct sun.
// node tools/studio/workroom.cjs --bake /path/to/nearfield output-folder
// node tools/studio/workroom.cjs --check
'use strict';
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const {exportParts,bakeParts}=require('./contact-bake.cjs');
const {createHash}=require('node:crypto');
const assert=require('node:assert/strict');
const THREE=require('../three-classic.cjs');
const root=path.join(__dirname,'../..'),assets=path.join(root,'src/assets/props/vellara');
const read=p=>fs.readFileSync(path.join(root,p),'utf8');
const digest=d=>createHash('sha256').update(d).digest('hex');
const game=read('src/game.js'),station=read('src/environment/vellara-tailor.js');
const {rng32,vellaraBenchParts}=vm.runInNewContext(
  game.match(/^function rng32\(.+$/m)[0]+'\n'+station+'\n({rng32,vellaraBenchParts})',{THREE});
const samples=768,bounces=5;
// Approximate the diffuse return of printed stock with a dye average.
// Metallic parts scatter little diffuse colour. Specular is left to PMREM.
function reflectance(key,g,tint){
  if(key==='vellaraEnamel')return [.028,.03,.034];
  const fabric=key==='vellaraTailorPrint';
  const color=new THREE.Color(tint).convertSRGBToLinear();
  if(fabric){
    const uv=g.attributes.uv;
    const tile=Math.floor(uv.getX(0)*4)+4*Math.floor((1-uv.getY(0))*2);
    const paints=['#53716a','#924a37','#d5cbb3','#54586b','#ab7145','#c7d2bf','#ddd9d0','#d6a660'];
    color.multiply(new THREE.Color(paints[tile]).convertSRGBToLinear());
  }
  const weight=key==='metal'||key==='vellaraPolish'||key==='ewerBrass'?.13:key==='wood'?.49:.82;
  return color.toArray().map(c=>Math.max(.023,c*weight));
}
function exportBench(room){
  const board=[];
  const build=emit=>vellaraBenchParts(rng32(8507*room),'vellaraEnamel','vellaraPolish',emit);
  const scene=exportParts(build,reflectance,(key,g,i,x,y,z)=>{
    if(key==='wood'&&g.type==='PlaneGeometry')board.push([i,x,z]);
  });
  return {...scene,board,layout:{room,...scene.layout}};
}

function checkBoard(board,bytes){
  // Separate the unused right corner from two persistently shaded
  // footprints. Measure raw transfer, before blending in the renderer.
  function sample(cx,cz){
    const indices=board.filter(([,x,z])=>Math.abs(x-cx)<.026&&Math.abs(z-cz)<.026);
    assert(indices.length>=16,'missing cutting board receiver');
    return indices.reduce((sum,[i])=>sum+bytes[3*i]+bytes[3*i+1]+bytes[3*i+2],0)/(765*indices.length);
  }
  assert(sample(.826,.288)>.97,'blocked outer corner');
  for(const average of [sample(0,.213),sample(.581,.307)])
    assert(average>.05&&average<.4,'missing contact or crushed black under the machine or cushion');
}

function run(){
  const [action,tracer,out]=process.argv.slice(2);
  const check=action==='--check';
  if(!check&&!(action==='--bake'&&tracer&&out))throw Error('Use --check or --bake TRACER OUT_DIR');
  const target=check?assets:path.resolve(out);
  const data=path.join(target,'workroom.rgb'),manifest=path.join(target,'workroom.json');
  const layout=[],parts=[],boards=[];
  for(const room of [22,23]){
    const scene=exportBench(room);
    layout.push(scene.layout);
    boards.push(scene.board);
    if(check)continue;
    parts.push(bakeParts(tracer,scene,samples,bounces));
    console.log('Room',room,scene.layout.vertices,'vertices baked');
  }
  const bytes=check?fs.readFileSync(data):Buffer.concat(parts);
  assert.equal(layout[0].vertices,layout[1].vertices);
  assert.equal(bytes.length,6*layout[0].vertices);
  assert(!bytes.subarray(0,bytes.length/2).equals(bytes.subarray(bytes.length/2)),'identical layouts');
  boards.forEach((board,i)=>checkBoard(board,bytes.subarray(i*bytes.length/2)));
  const meta={format:'linear RGB8 diffuse transfer, west then east',samples,bounces,radiusMetres:.1,
    layout,sha256:digest(bytes)};
  if(check)assert.deepEqual(JSON.parse(fs.readFileSync(manifest,'utf8')),meta,'stale workroom transfer');
  else{
    fs.mkdirSync(target,{recursive:true});
    fs.writeFileSync(data,bytes);
    fs.writeFileSync(manifest,JSON.stringify(meta,null,2)+'\n');
  }
  console.log('Tanners’ Lane',layout[0].vertices,'vertices and',layout[0].triangles,'input triangles per shop,',digest(bytes));
}
run();
