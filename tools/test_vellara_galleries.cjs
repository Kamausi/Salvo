// Exercise the gallery allocator in real Classic layouts. Inspect the final
// indexed geometry so mismatched faces, clearances or owner IDs can't hide.
'use strict';
const assert=require('node:assert/strict'),{createHash}=require('node:crypto');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const THREE=require('./three-classic.cjs');
const file=p=>fs.readFileSync(path.join(__dirname,'../src',p));
const game=file('game.js').toString(),env=p=>file('environment/'+p+'.js').toString();
const between=(a,b)=>game.slice(game.indexOf(a),game.indexOf(b,game.indexOf(a)));
const prints=new Map();
function atlas(key,w,h,paint){
  if(prints.has(key))return;
  const titles=[];
  const skip=()=>{};
  const ctx={save:skip,restore:skip,translate:skip,transform:skip,rotate:skip,rect:skip,
    stroke:skip,strokeRect:skip,arc:skip,fill:skip,clip:skip,moveTo:skip,lineTo:skip,
    closePath:skip,beginPath:skip,fillRect:skip,createRadialGradient:()=>({addColorStop:skip}),
    fillText(title,...coords){
      assert(coords.every(Number.isFinite));
      titles.push(String(title));
    }};
  paint(ctx,w,h);
  prints.set(key,{w,h,text:titles.join(' ')});
}
const kit=vm.runInNewContext([
  between('const COLC =','const SUN ='),between('const DUMMY =','const FLOWERS ='),
  between('function rng32(','let RND ='),
  ...['floorplan','owners','room-finish','vellara-gallery','vellara-keepsakes','vellara-tides','vellara-bellboard','vellara-coil'].map(env),
  `const MAPID=0,LAMPS=[];
   function vellaraAlloy(){return 'metal';} // Tested by the clock check.
   function freightMaterial(key,w,h,paint){atlas(key,w,h,paint);BK[key]??=new Batch();}
   function inspect(room,level){
     const s=vellaraRoomLayout(room)[level];
     BK=Object.fromEntries(['metal','plain','wood','valeTimber','vellaraRoomPrint','valeLime'].map(k=>[k,new Batch()]));
     let station,spare;
     const capture=paint=>(f,u,y,east)=>{
       const save=BK;
       BK=Object.fromEntries(Object.keys(save).map(k=>[k,new Batch()]));
       paint(f,u,y,east);
       if(paint===coil)spare={u,batches:BK};
       else station={f,u,y,east,batches:BK};
       BK=save;
     };
     const lower=vellaraBellBoard,upper=vellaraTides,coil=vellaraCoil;
     vellaraBellBoard=capture(lower);vellaraTides=capture(upper);vellaraCoil=capture(coil);
     try{ferroAssembly(room,()=>vellaraRoomGallery(s,7,room));}
     finally{vellaraBellBoard=lower;vellaraTides=upper;vellaraCoil=coil;}
     if(station){station.s=s;station.coat=BK.valeLime;station.spare=spare;}
     return station;
   }
   ({rooms:SalvoRooms,inspect})`
].join('\n'),{THREE,atlas});
const sim=new WebAssembly.Module(file('assets/sim.wasm'));
const X=new WebAssembly.Instance(sim).exports;
function audit(mode){
  X.sim_set_map(0);X.sim_set_mode(mode);X.sim_init(1123,0,1,1,30);
  const plan=kit.rooms.install(X,{map:0,fracture:kit.rooms.fractureVersion(0),cascade:2,bedrooms:1,floorplan:kit.rooms.revision});
  const before=X.sim_checksum(),sums=[];
  for(const id of [24,25]){
    const room=plan.rooms.get(id);
    assert.equal(kit.inspect(room,0),undefined);
    for(const level of [1,2]){
      const {s,f,u,y,east,batches,coat,spare}=kit.inspect(room,level);
      const backing=room.parts.find(p=>p.role==='wall'&&p.face===f.id&&p.y0<=y&&p.h>=y+2.74);
      assert(backing&&f.id===(id===24?'+z':'-z')&&east===(id===25));
      assert.equal(s.floor,y);
      const paper=level===1?'vellaraBellPaper':'vellaraTidePaper';
      assert(batches[paper].used>0&&batches.metal.used>0&&batches.valeTimber.used>0);
      assert.equal(batches.vellaraRoomPrint.used,0,'trade print left behind');
      const hash=createHash('sha256');
      const n=new THREE.Vector3();
      // The old stone shows through the lost areas of the wash. It
      // must sit between the actual stonework and the back of the rack.
      assert(coat.count>0&&coat.used>0&&coat.used<(coat.count-1)*6);
      const P=coat.data.position;
      hash.update(coat.indices.subarray(0,coat.used));
      const light=coat.data.color.subarray(0,coat.count*3);
      assert(light.every(v=>Number.isFinite(v)&&v>0));
      for(let i=0;i<coat.count;i++){
        const dx=P[3*i]-f.cx,dz=P[3*i+2]-f.cz;
        const out=dx*f.nx+dz*f.nz;
        assert(out>0&&out<.004&&Math.abs(dx*f.tx+dz*f.tz)<f.W/2);
        assert(P[3*i+1]>y+s.rail&&P[3*i+1]<s.top);
        assert.equal(coat.data.bid[i],backing.i+1);
      }
      const point=new THREE.Vector3(),edge=new THREE.Vector3(),cross=new THREE.Vector3();
      for(let i=0;i<coat.used;i+=3){
        point.fromArray(P,3*coat.indices[i]);
        edge.fromArray(P,3*coat.indices[i+1]).sub(point);
        cross.fromArray(P,3*coat.indices[i+2]).sub(point);
        edge.cross(cross);
        assert(edge.x*f.nx+edge.z*f.nz>0,'inverted or degenerate plaster triangle');
      }
      let far=0;
      for(const [key,b] of Object.entries(batches)){
        if(!b.count)continue;
        const {position,normal,uv,bid}=b.data;
        hash.update(position.subarray(0,b.count*3));
        for(let i=0;i<b.count;i++){
          const dx=position[3*i]-f.cx,dz=position[3*i+2]-f.cz;
          const across=dx*f.tx+dz*f.tz-u,out=dx*f.nx+dz*f.nz,h=position[3*i+1]-y;
          assert(Math.abs(across)<.52&&out>.001&&out<.18,'station overhang');
          assert(h>.89&&h<2.74&&h+y<s.top-.2,'trim intersection');
          assert.equal(bid[i],backing.i+1,'wrong support');
          assert(Math.abs(n.fromArray(normal,i*3).length()-1)<.0001,'non-unit normal');
          if(key===paper)for(const v of [uv[2*i],uv[2*i+1]])assert(v>=0&&v<=1,'paper outside atlas');
          far=Math.max(far,out);
        }
      }
      assert(far>.15);
      assert.equal(Boolean(spare),level===2);
      if(spare){
        let triangles=0;
        for(const b of Object.values(spare.batches)){
          if(!b.count)continue;
          const {position,normal,bid}=b.data;
          triangles+=b.used/3;
          hash.update(position.subarray(0,b.count*3));
          for(let i=0;i<b.count;i++){
            const dx=position[3*i]-f.cx,dz=position[3*i+2]-f.cz;
            const tangent=dx*f.tx+dz*f.tz,out=dx*f.nx+dz*f.nz,h=position[3*i+1]-y;
            assert(Math.abs(tangent-spare.u)<.23&&Math.abs(tangent)<f.W/2);
            assert(tangent<u-.52&&out>.004&&out<.14,'spare overlaps rack or passage');
            assert(h>1&&h<2.3);
            assert.equal(bid[i],backing.i+1);
            assert(Math.abs(n.fromArray(normal,i*3).length()-1)<.0001,'spare line normal');
          }
        }
        assert(triangles>11000&&triangles<13000,'incomplete or oversampled line');
      }
      sums.push(hash.digest('hex'));
    }
  }
  assert.equal(X.sim_checksum(),before);
  return sums;
}
assert.deepEqual(audit(0),audit(15));
assert.equal(prints.size,2);
for(const [name,width,headings] of [
  ['vellaraBellPaper',1024,['ORARIO DELLE CAMPANE','Ponente','Levante']],
  ['vellaraTidePaper',2048,['BAROMETRO','DELLE MAREE','MAGGIO 1917']]
]){
  const {w,h,text}=prints.get(name);
  assert.equal(w,width);assert.equal(h,1024);
  for(const heading of headings)assert(text.includes(heading),heading);
}
console.log('Both bell towers passed print, support, clearance and geometry checks in two modes');
