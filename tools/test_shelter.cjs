// node tools/test_shelter.cjs — real Classic layouts and Three r187, no GL.
'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const THREE=require('./three-classic.cjs');
const read=file=>fs.readFileSync(path.join(__dirname,'../src',file));
const load=(file,name)=>vm.runInNewContext(read(file)+'\n'+name,{THREE},{filename:file});
const rooms=load('environment/floorplan.js','SalvoRooms');
const shelter=load('environment/shelter.js','SalvoShelter');
const sim=new WebAssembly.Module(read('assets/sim.wasm'));
const {uShelter,uShelterScale}=shelter.uniforms;
const texture=uShelter.value,{data,width,height}=texture.image;
assert.ok(texture.isDataTexture&&!texture.flipY&&!texture.generateMipmaps);
assert.equal(width,height);
assert.equal(data.length,width*height);
assert.equal(texture.type,THREE.UnsignedByteType);
assert.equal(texture.magFilter,THREE.NearestFilter);
assert.equal(texture.minFilter,THREE.NearestFilter);
assert.equal(texture.wrapS,THREE.ClampToEdgeWrapping);
assert.equal(texture.wrapT,THREE.ClampToEdgeWrapping);

function start(map,legacy=false){
  const x=new WebAssembly.Instance(sim).exports;
  x.sim_set_map(map);x.sim_set_mode(0);x.sim_set_rules(0);x.sim_spectate(0);
  x.sim_init(1123,0,1,1,10000);
  const plan=rooms.install(x,{map,floorplan:rooms.supports(map)?rooms.revision:undefined,
    fracture:legacy?undefined:rooms.fractureVersion(map)});
  return {plan,radius:x.sim_half(),x};
}

const encoded=h=>Math.min(255,Math.round(h*16));
function sample(x,z,h){
  const scale=uShelterScale.value;
  const index=v=>Math.min(width-1,Math.max(0,Math.floor((v*scale+.5)*width)));
  const byte=data[index(z)*width+index(x)];
  assert.equal(byte,encoded(h),'Material film at '+[x,z]);
  assert.equal(shelter.at(x,z),byte/16,'Rain streaks at '+[x,z]);
}

// Independent point-in-box reference at texel centres. Check the whole
// footprint including shared edges, open stairs, streets and the dry border.
function raster(plan,radius,removed){
  const slabs=[...plan.rooms.values()].flatMap(r=>[...(r.roofs||[r.box]),
    ...r.parts.filter(p=>p.role==='floor'||p.role==='landing')]).filter(p=>!removed.has(p.i));
  const world=k=>((k+.5)/width*2-1)*(radius+1);
  for(let j=0;j<height;j++){
    const z=world(j),row=slabs.filter(p=>z>=p.z0&&z<p.z1);
    for(let i=0;i<width;i++){
      const x=world(i);
      let top=0;
      for(const p of row)if(x>=p.x0&&x<p.x1)top=Math.max(top,p.h);
      if(data[j*width+i]!==encoded(top)||shelter.at(x,z)!==encoded(top)/16)
        assert.fail('Incorrect shelter at '+[x,z]+' for height '+top);
    }
  }
}

function check(map){
  const {plan,radius}=start(map);
  assert.equal(plan.rooms.size,map===0?22:8);
  const original=JSON.stringify([...plan.rooms.values()]);
  const gone=new Set();
  shelter.reset(plan,radius,true);
  assert.equal(uShelterScale.value,1/(2*(radius+1)));
  const intact=data.slice();
  raster(plan,radius,gone);
  for(const r of plan.rooms.values())sample(r.box.cx,r.box.cz,r.box.h);
  // Both west buildings end exactly at the north map boundary.
  const house=plan.rooms.get(4),x=house.box.cx;
  sample(x,radius-.15,house.box.h);
  for(const z of [radius+.15,radius+1,radius+10,-radius-1])sample(x,z,0);
  sample(-radius-1,0,0);sample(radius+1,0,0);
  const version=texture.version;
  gone.add(house.parts.find(p=>p.role==='wall').i);
  shelter.changed(gone);
  assert.equal(texture.version,version,'Wall-only damage reuploaded the weather texture');
  gone.add(house.roofs[0].i);
  shelter.changed(gone);
  assert.ok(texture.version>version);
  raster(plan,radius,gone);
  if(map===1){
    sample(-22,21,4.2); // exposed warehouse deck
    sample(-17,21,8.5); // adjacent roof tile remains intact
  }else{
    sample(-21,25,3.1); // exposed Wine Street deck
    sample(-22,29,0);   // stairwell
  }
  // West Bell Tower and West Office Block both have stacked floors and
  // half landings. Peel away one layer at a time from the top down.
  const tower=plan.rooms.get(map===0?24:8);
  const landing=map===0?[.7,21.3]:[-10.6,29.3];
  const deck=map===0?[-1.2,21.3]:[-7.9,28.8];
  const rise=map===0?3.2:3;
  for(const roof of tower.roofs)gone.add(roof.i);
  for(let level=2;level>=0;level--){
    shelter.changed(gone);
    sample(...landing,level?(level-.5)*rise:0);
    sample(...deck,level*rise);
    if(level)for(const p of tower.parts)
      if((p.role==='floor'||p.role==='landing')&&p.h>(level-1)*rise)gone.add(p.i);
  }
  raster(plan,radius,gone);
  for(const r of plan.rooms.values())for(const p of [...r.parts,...r.roofs])gone.add(p.i);
  shelter.changed(gone);
  assert.ok(!data.some(Boolean));
  assert.equal(JSON.stringify([...plan.rooms.values()]),original,'Weather mutated the layout');

  // A replay can seek to another collapse with the same number of missing
  // pieces. Reset must invalidate the previous removal count and heights.
  for(const r of [house,tower]){
    shelter.reset(plan,radius,true);
    assert.deepEqual(data,intact);
    const missing=new Set([r.roofs[0].i]);
    shelter.changed(missing);
    raster(plan,radius,missing);
  }
  const old=start(map,true);
  shelter.reset(old.plan,old.radius,true);
  assert.deepEqual(data,intact,'Legacy permanent roofs no longer shelter the same footprint');
  shelter.reset(plan,radius,false);
  assert.equal(uShelterScale.value,0);
  assert.ok(!data.some(Boolean));
  sample(x,25,0);
}

// Cast down onto the actual canopy triangles. This independently checks
// orientation, eaves and folds instead of copying the footprint equation.
function checkMarket(){
  const {plan,radius,x}=start(0);
  const raw=new Float32Array(x.memory.buffer,x.sim_boxes(),x.sim_box_count()*7);
  const boxes=Array.from({length:x.sim_box_count()},(_,i)=>{
    const [x0,y0,z0,x1,h,z1,kind]=raw.subarray(i*7,i*7+7);
    return Object.freeze({i,x0,y0,z0,x1,h,z1,kind,cx:(x0+x1)/2,cz:(z0+z1)/2,w:x1-x0,d:z1-z0});
  });
  const game=read('game.js').toString();
  function part(src,start,end){
    const i=src.indexOf(start),j=src.indexOf(end,i+1);
    assert(i>=0&&j>i,'Missing '+start);
    return src.slice(i,j);
  }
  let sheet;
  const kit=vm.runInNewContext([
    part(game,'function rng32','let RND ='),
    part(read('environment/oasis.js').toString(),'function marketFrame','function soukAwning'),
    part(read('environment/piazza.js').toString(),'function vellaraMarketRoof','function stall('),
    read('environment/vellara-market-cloth.js').toString(),
    `({
      install(MAPID,WEATHER){
        ${part(game,'const awnings=MAPID','if(MAPID===0)skyReach=')}
      },
      mesh(b){
        vellaraMarketCloth(marketFrame(b),b.w>=b.d?0:-Math.PI/2,0,vellaraMarketRoof(b));
      }
    })`
  ].join('\n'),{
    THREE,X:x,SalvoShelter:shelter,WORLD_BOXES:boxes,floorplan:plan,box(){},seg(){},
    MAT:{vellaraTickingStripe:{}},BK:{vellaraTickingStripe:{}},SHARED_MATS:new Set(),SHARED_TEX:new Set(),
    put(key,geo,cx,y,cz,color,options){
      if(sheet)return;
      sheet=new THREE.Mesh(geo,new THREE.MeshBasicMaterial({side:THREE.DoubleSide}));
      sheet.position.set(cx,y,cz);
      sheet.rotation.y=options.ry;
      sheet.updateMatrixWorld();
    }
  });
  const stalls=boxes.filter(b=>b.kind===6),carts=boxes.filter(b=>b.kind===8);
  assert.equal(stalls.length,4);
  assert.equal(carts.length,4);
  assert.equal(stalls.filter(b=>b.d>b.w).length,2);
  kit.install(0,1);
  const intact=data.slice(),ray=new THREE.Raycaster();
  ray.ray.direction.set(0,-1,0);
  for(const b of stalls){
    sheet=null;kit.mesh(b);
    const limits=new THREE.Box3().setFromObject(sheet);
    const world=k=>((k+.5)/width*2-1)*(radius+1);
    const cell=v=>Math.floor((v/(radius+1)+1)*.5*width);
    const heights=new Set();
    for(let row=cell(limits.min.z)-1;row<=cell(limits.max.z)+1;row++){
      for(let col=cell(limits.min.x)-1;col<=cell(limits.max.x)+1;col++){
        const px=world(col),pz=world(row);
        ray.ray.origin.set(px,4,pz);
        const hit=ray.intersectObject(sheet,false)[0],h=shelter.at(px,pz);
        assert.equal(data[row*width+col],encoded(h));
        if(!hit)assert.equal(h,0,'Rain stopped beyond canopy '+b.i);
        else{
          // Half a height code plus 2 mm for the linear cloth triangles.
          assert(Math.abs(h-hit.point.y)<=1/32+.002,'Canvas mismatch '+[b.i,px,pz,h,hit.point.y]);
          heights.add(h);
        }
      }
    }
    assert(heights.size>=3,'Lost pitch on '+b.i);
    sheet.geometry.dispose();sheet.material.dispose();
  }
  for(const b of carts)sample(b.cx,b.cz,0);
  for(const b of stalls){
    shelter.changed(new Set([b.i]));
    sample(b.cx,b.cz,0);
    for(const other of stalls)if(other!==b)assert(shelter.at(other.cx,other.cz)>2.5);
  }
  kit.install(0,1);
  assert.deepEqual(data,intact);
  kit.install(0,0);
  assert(!data.some(Boolean));
  kit.install(0,1);
  assert.deepEqual(data,intact);
  // Even if another district had the same box IDs, only Old Town has this cover.
  kit.install(1,1);
  for(const b of stalls)sample(b.cx,b.cz,0);
}

checkMarket();
for(const map of [0,1])check(map);
const wet=start(0);
shelter.reset(wet.plan,wet.radius,true);
sample(-21,25,6.2);
for(const map of [2,3,4,5,6]){
  const {plan,radius}=start(map);
  assert.equal(plan.rooms.size,0);
  shelter.reset(plan,radius,true);
  shelter.changed(new Set([4,5]));
  assert.equal(uShelterScale.value,0);
  assert.ok(!data.some(Boolean));
  sample(-21,25,0);
}
console.log('Rain shelter passed for four pitched awnings, open carts, stacked decks, replay reset and five maps without room plans.');
