// node tools/test_vellara_spall.cjs
// Compare the broken edge to the real Classic pier and stone band underneath.
'use strict';
const assert=require('node:assert/strict');
const {createHash}=require('node:crypto');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const THREE=require('./three-classic.cjs');
const read=name=>fs.readFileSync(path.join(__dirname,'../src',name));
const env=name=>read('environment/'+name+'.js').toString();
const game=read('game.js').toString();
function section(code,start,end){
  const a=code.indexOf(start),b=code.indexOf(end,a+1);
  assert(a>=0&&b>a,'Missing '+start);
  return code.slice(a,b);
}
const build=vm.runInNewContext([
  section(game,'const COLC =','const SUN ='),section(game,'const DUMMY =','const FLOWERS ='),
  ...['floorplan','owners','room-finish','facades','vellara-receivers'].map(env),
  // Keep both structural bands. Skip unrelated aperture hardware and plants.
  section(env('stairs'),'function roomFront(','  for(const d of openings){')+'}',
  `const MAPID=0,LAMPS=[],MAT={valeStone:{}},townVerge={joint(){}};
   function stockSurface(){}
   vellaraIronwork=()=>null;
   let HALF,floorplan;
   function build(X,check){
     HALF=X.sim_half();
     floorplan=SalvoRooms.install(X,{map:0,fracture:SalvoRooms.fractureVersion(0),floorplan:SalvoRooms.revision});
     const rooms=[...floorplan.rooms.values()];
     SOLIDS=rooms.map(r=>r.box);
     RND=()=>{throw Error('Used the shared town layout seed')};
     for(const room of rooms){
       const b=room.box;
       if(b.h>9)continue;
       const style={wall:'#efcba6',shutter:'#677673',door:'#556354',plinth:'#bca588',stone:'#d8c5aa',trim:'#c9ad8f'};
       ferroAssembly(room,()=>{
         BK={valeLime:new Batch(),vellaraWashCoat:new Batch()};
         rivieraShell(b,style,b.w,b.h,b.d,b.cx,b.cz,room);
         const wall=BK.valeLime;
         for(const f of facesOf(b)){
           f.openings=room.doors.concat(room.windows).filter(d=>d.face===f.id);
           BK={valeStone:new Batch()};
           roomFront(f,room,style);
           const band=BK.valeStone;
           BK={valeStone:new Batch(),valeLime:new Batch()};
           vellaraPlinth(f,b,style);
           check(room,f,wall,band,BK.valeStone,BK.valeLime);
         }
       });
     }
   }
   build`
].join('\n'),{THREE});

const sim=new WebAssembly.Module(read('assets/sim.wasm'));
function review(mode){
  const X=new WebAssembly.Instance(sim).exports;
  X.sim_set_map(0);X.sim_set_mode(mode);X.sim_init(1123,0,1,1,30);
  const digest=createHash('sha256'),focus=new Set();
  let count=0,triangles=0;
  build(X,(room,f,wall,band,stone,lime)=>{
    function samples(batch){
      const {position:p,normal:n,uv,bid}=batch.data,byId=new Map();
      for(let i=0;i<batch.count;i++){
        const j=3*i;
        if(p[j+1]<.5&&batch===lime)continue; // separate bevelled toe
        const dx=p[j]-f.cx,dz=p[j+2]-f.cz;
        if(!byId.has(bid[i]))byId.set(bid[i],[]);
        byId.get(bid[i]).push({u:dx*f.tx+dz*f.tz,y:p[j+1],out:dx*f.nx+dz*f.nz,
          up:n[j+1],front:n[j]*f.nx+n[j+2]*f.nz,s:uv[2*i],t:uv[2*i+1]});
      }
      return byId;
    }
    const rims=samples(lime),cores=samples(stone);
    assert.deepEqual([...rims.keys()],[...cores.keys()],'unpaired broken surface');
    if(!rims.size)return;
    for(const batch of [lime,stone]){
      const {position,normal,bid,uv}=batch.data;
      const a=new THREE.Vector3(),b=a.clone(),c=a.clone(),n=a.clone();
      for(let j=0;j<batch.used;j+=3){
        const i=batch.indices[j],l=batch.indices[j+1],r=batch.indices[j+2];
        a.fromArray(position,3*i);
        if(a.y<.5)continue;
        triangles++;
        b.fromArray(position,3*l).sub(a);c.fromArray(position,3*r).sub(a);
        b.cross(c).normalize();
        for(const q of [i,l,r]){
          assert.equal(bid[i],bid[q],'triangle spans multiple breakable panels');
          assert(b.dot(n.fromArray(normal,3*q))>0,'folded face or inverted edge normal');
        }
        const du=q=>uv[2*q]-uv[2*i],dv=q=>uv[2*q+1]-uv[2*i+1];
        assert(Math.abs(du(l)*dv(r)-du(r)*dv(l))>1e-10,'collapsed UV triangle');
      }
    }
    const shell=samples(wall),base=samples(band);
    function checkUV(points,reference){
      // Recover the texture phase from the underlying geometry, independent
      // of the shader, face orientation, strip splitting and room seed.
      const a=reference[0],b=reference.find(p=>Math.abs(p.u-a.u)>.01);
      const scale=(b.s-a.s)/(b.u-a.u);
      for(const p of points){
        assert(Math.abs(p.s-a.s-(p.u-a.u)*scale)<.00002,'horizontal texture slip');
        assert(Math.abs(p.t-a.t-(p.y-a.y)*scale)<.00002,'vertical texture slip');
      }
    }
    for(const [id,rim] of rims){
      const panel=room.parts.find(p=>p.i+1===id),core=cores.get(id);
      assert(panel?.role==='wall'&&panel.face===f.id,'lost destruction owner');
      checkUV(rim,shell.get(id).filter(p=>p.front>.999&&Math.abs(p.out)<.00001));
      checkUV(core,base.get(id).filter(p=>p.front>.999&&p.y<.61));
      assert(rim.some(p=>p.up<-.6)&&rim.some(p=>p.up>.45),'missing undercut or shoulder');
      assert(rim.some(p=>p.out>.012),'paper-thin edge');
      const crests=[];
      for(let i=0;i<rim.length;i+=6){
        const join=core[i/2+2],lip=rim[i],top=rim[i+5];
        assert(lip.u===join.u&&lip.y===join.y&&lip.out===join.out,'open masonry seam');
        assert(top.out<0&&top.y<.9451&&top.y<panel.h,'detached edge or blocked opening');
        for(const d of f.openings)if(top.y>(d.bottom??0))
          assert(Math.abs(top.u-d.u)>d.width/2,'edge enters an opening');
        crests.push(lip.y);
      }
      assert(rim[5].y<.601&&rim.at(-1).y<.601,'end protrudes through the band');
      assert(new Set(crests).size>=crests.length-1,'flattened crest');
      if(room.id===15&&rim[0].u>0)focus.add(f.id);
      digest.update(JSON.stringify([core,rim]));
      count++;
    }
  });
  assert(focus.has('+z')&&focus.has('-x'),'missing shop or loan bill close-up');
  assert(count>40&&triangles<54000,'district coverage or geometry budget');
  return {count,triangles,hash:digest.digest('hex')};
}
const report=review(0);
assert.deepEqual(review(15),report,'playlist changed the finish');
console.log('Old Town:',report.count,'broken edges,',report.triangles,'triangles, joins, UVs and wall ownership passed');
