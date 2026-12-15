// node tools/test_vellara_patterns.cjs — inspect the actual shop batches.
'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const THREE=require('./three-classic.cjs');
const read=name=>fs.readFileSync(path.join(__dirname,'../src',name));
const game=read('game.js').toString(),wasm=new WebAssembly.Module(read('assets/sim.wasm'));
const section=(a,b)=>game.slice(game.indexOf(a),game.indexOf(b,game.indexOf(a)));
let sample;
function atlas(key,w,h,paint,relief,metal,rough){
  assert.equal(key,'vellaraDamask');
  assert(w===1024&&h===1024&&relief>0&&metal===0&&rough>.8);
  paint({createImageData:()=>({data:new Uint8ClampedArray(w*h*4)}),putImageData({data}){
    if(sample)assert.deepEqual(data,sample,'atlas seed changed between visits');
    sample=data;
    const shades=[new Set(),new Set(),new Set(),new Set()];
    for(let y=0,i=0;y<h;y++)for(let x=0;x<w;x++,i+=4){
      assert.equal(data[i+3],255);
      shades[(x>>9)+2*(y>>9)].add(data[i]-data[i+2]);
    }
    assert(shades.every(s=>s.size>=3),'missing woven colours');
    // The last parcel has two fine red stripes on each selvage. Thread
    // brightness varies, but the dye's red minus blue stays constant.
    let threadChanges=0;
    for(const x of [38,39,44,45])for(const s of [512+x,w-1-x]){
      const i=4*(768*w+s);
      assert.equal(data[i]-data[i+2],122,'missing red selvage');
      if(data[i]!==data[i+w*4])threadChanges++;
    }
    assert(threadChanges>=6,'doubled thread row');
  }},w,h);
}
const api=vm.runInNewContext([
  section('const COLC =','const SUN ='),section('const DUMMY =','const FLOWERS ='),
  ...['floorplan','owners','room-finish','vellara-patterns'].map(n=>read('environment/'+n+'.js')),
  `const LAMPS=[];
  class Fixture extends Batch{
    slices=[];
    add(...args){const start=this.count;super.add(...args);this.slices.push([start,this.count]);}
  }
  function freightMaterial(k,...args){atlas(k,...args);BK[k]=new Fixture();}
  function draw(room,storey){
    BK={valeTimber:new Fixture(),wood:new Fixture(),metal:new Fixture()};
    ferroAssembly(room,()=>vellaraPatterns(room,storey));
    return BK;
  }
  ({draw,vellaraRoomLayout,SalvoRooms})`
].join('\n'),{THREE,atlas,Math});

for(const fracture of [2,3]){
  const sim=new WebAssembly.Instance(wasm).exports;
  sim.sim_set_map(0);sim.sim_set_mode(0);sim.sim_init(1123,0,1,1,10000);
  const plan=api.SalvoRooms.install(sim,{map:0,floorplan:api.SalvoRooms.revision,fracture});
  const seen=[];
  for(const room of plan.rooms.values())for(const storey of api.vellaraRoomLayout(room)){
    const bk=api.draw(room,storey),cloth=bk.vellaraDamask;
    if(!cloth)continue;
    seen.push([room.id,storey.level]);
    const side=storey.sides.find(s=>s.bays.length),{f,bays:[bay]}=side;
    const sill=room.parts.find(p=>p.role==='wall'&&p.face===f.id&&p.h===bay.bottom);
    const {floor,rail}=storey;
    function bounds(batch,[first,last]){
      const {position:p,normal:n,bid}=batch.data;
      const box=new THREE.Box3();
      for(let i=first;i<last;i++){
        const x=p[3*i]-f.cx,y=p[3*i+1]-floor,z=p[3*i+2]-f.cz;
        const across=f.tx*x+f.tz*z,depth=f.nx*x+f.nz*z;
        assert.equal(bid[i],sill.i+1,'prop would survive loss of its sill');
        assert(Math.abs(across-bay.u)<bay.width/2,'curtain intersection');
        assert(depth>.003&&depth<.23&&depth<side.stairEdge.depth,'wall or path intersection');
        assert(y>.143&&floor+y<bay.bottom-.074,'skirting or sill intersection');
        assert(depth>.024||Math.abs(y-rail)>.033,'chair rail intersection');
        assert(Math.abs(Math.hypot(n[3*i],n[3*i+1],n[3*i+2])-1)<.0001);
        box.expandByPoint(new THREE.Vector3(across,y,depth));
      }
      return box;
    }
    for(const batch of Object.values(bk))bounds(batch,[0,batch.count]);
    const shelf=bounds(bk.valeTimber,bk.valeTimber.slices[0]);
    assert.equal(cloth.slices.length,6);
    const styles=new Set();
    const parcels=cloth.slices.map(slice=>{
      const [a,b]=slice,{uv,normal}=cloth.data;
      const style=Math.floor(uv[a*2]*2)+2*Math.floor(uv[a*2+1]*2);
      styles.add(style);
      let front=0;
      for(let i=a;i<b;i++){
        assert.equal(Math.floor(uv[i*2]*2)+2*Math.floor(uv[i*2+1]*2),style,'bleeding UV');
        const x=cloth.data.position[3*i]-f.cx,z=cloth.data.position[3*i+2]-f.cz;
        if(x*f.nx+z*f.nz>.17&&normal[i*3]*f.nx+normal[i*3+2]*f.nz>.8)front++;
      }
      assert(front>50,'missing front folds');
      return bounds(cloth,slice);
    });
    assert.equal(styles.size,4);
    for(let i=0;i<parcels.length;i++){
      const contact=i%3?parcels[i-1]:shelf;
      assert(Math.abs(parcels[i].min.y-contact.max.y)<.00001,'raised bundle');
      if(i<3)for(const other of parcels.slice(3))assert(parcels[i].max.x<other.min.x);
    }
    const unsupported={...room,parts:room.parts.filter(p=>p!==sill)};
    assert(!api.draw(unsupported,storey).vellaraDamask);
    const blocked={...storey,sides:[{...side,stairEdge:{u:bay.u,depth:.1,half:.6}}]};
    assert(!api.draw(room,blocked).vellaraDamask);
  }
  assert.deepEqual(seen,[[16,1],[17,1]]);
}
console.log('Vellara Market Street patterns: both upper workrooms, two layouts, sill ownership, clearances, folds and seeded atlas passed');
