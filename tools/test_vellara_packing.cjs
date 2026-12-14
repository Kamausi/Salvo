// Old Town floor garments and open valises in the live bedroom layout.
'use strict';
const assert=require('node:assert/strict'),{createHash}=require('node:crypto');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const THREE=require('./three-classic.cjs');
const read=name=>fs.readFileSync(path.join(__dirname,'../src',name));
const game=read('game.js').toString(),env=n=>read('environment/'+n+'.js').toString();
const part=(a,b)=>game.slice(game.indexOf(a),game.indexOf(b,game.indexOf(a)));
const sim=new WebAssembly.Instance(new WebAssembly.Module(read('assets/sim.wasm'))).exports;
const kit=vm.runInNewContext([
  part('const COLC =','const SUN ='),part('const DUMMY =','const FLOWERS ='),part('function rng32(','let RND ='),
  ...['floorplan','owners','room-finish','vellara-household','vellara-damage',
      'vellara-clothes','vellara-open-case'].map(env),
  `const MAPID=0,LAMPS=[];
   function vellaraDuck(){} function freightMaterial(){}
   function vellaraTravelMaterial(){return 'vellaraTravel';}
   function render(room,p){
     BK=Object.fromEntries(['plain','metal','vellaraDuck','vellaraTravel'].map(m=>[m,new Batch()]));
     ferroAssembly(room,()=>vellaraDressFloors(room,[p]));
     return Object.entries(BK).filter(([,b])=>b.count);
   }
   ({render,rooms:SalvoRooms,house:vellaraHousehold})`
].join('\n'),{THREE});
const margin=(p,a)=>Math.min(p.x0-a.x0,a.x1-p.x1,p.z0-a.z0,a.z1-p.z1);
const gap=(p,a)=>Math.max(a.x0-p.x1,p.x0-a.x1,a.z0-p.z1,p.z0-a.z1);

function build(bedrooms){
  sim.sim_set_map(0);sim.sim_set_mode(0);sim.sim_init(1123,0,1,1,30);
  const plan=kit.rooms.install(sim,{map:0,fracture:3,cascade:2,floorplan:kit.rooms.revision,bedrooms});
  const hash=createHash('sha256'),before=sim.sim_checksum(),counts={case:0,shirt:0,trousers:0,scarf:0};
  for(const room of plan.rooms.values()){
    const {items}=kit.house(room);
    for(const p of items.filter(item=>item.type==='case'||item.type==='garment')){
      const kind=p.style||p.type;
      counts[kind]++;
      const {base,deck}=p,tag=room.name+' '+kind;
      assert(p.level===1&&deck.role==='floor'&&deck.i===p.i&&deck.h===base&&margin(p,deck)>=0,tag+' slab seam');
      assert(gap(p,room.stairZone)>.013,tag+' stair flight');
      for(const turn of room.routes.flat())if(Math.abs(turn.y-base)<.025)
        assert(Math.hypot(Math.max(p.x0-turn.x,0,turn.x-p.x1),Math.max(p.z0-turn.z,0,turn.z-p.z1))>=.6,tag+' stair turn');
      for(const o of room.parts)if(o.y0<base+.5&&o.h>base+.01&&o.role!=='wall')
        assert(gap(p,o)>.013,tag+' intersects '+o.role);
      for(const o of items)if(o!==p&&o.level===p.level)assert(gap(p,o)>.013,tag+' overlaps '+o.type);

      const bounds=new THREE.Box3(),v=new THREE.Vector3(),materials=new Set();
      const halfDepth={shirt:.36,trousers:.415,scarf:.39}[kind];
      let tickets=0;
      for(const [key,b] of kit.render(room,p)){
        materials.add(key);
        const {position,normal,color,bid,uv}=b.data;
        hash.update(tag+key).update(b.indices.subarray(0,b.used));
        for(const a of [position,normal,color,uv]){
          const used=a.subarray(0,(a===uv?2:3)*b.count);
          assert(used.every(Number.isFinite),tag+' non-finite vertex');
          hash.update(used);
        }
        if(key==='vellaraDuck'&&kind!=='case'){
          // Cloth is front-sided. A reversed panel disappears from eye
          // height even if interpolated vertex normals look correct.
          const a=new THREE.Vector3(),ab=new THREE.Vector3(),ac=new THREE.Vector3();
          for(let j=0;j<b.used;j+=3){
            a.fromArray(position,3*b.indices[j]);
            ab.fromArray(position,3*b.indices[j+1]).sub(a);
            ac.fromArray(position,3*b.indices[j+2]).sub(a);
            const n=ab.cross(ac);
            assert(n.lengthSq()>1e-18&&n.y>=-1e-10,tag+' collapsed or inverted cloth');
          }
        }
        for(let i=0;i<b.count;i++){
          assert.equal(bid[i],deck.i+1,tag+' wrong owner');
          bounds.expandByPoint(v.fromArray(position,3*i));
          if(kind!=='case'){
            const f=p.f,x=v.x-f.cx,z=v.z-f.cz;
            assert(Math.abs(x*f.tx+z*f.tz)<=f.W*.5+.00001&&Math.abs(x*f.nx+z*f.nz)<=halfDepth+.00001,
              tag+' outside rotated garment reservation');
          }
          assert(Math.abs(v.fromArray(normal,3*i).length()-1)<.0001,tag+' invalid normal');
          const s=uv[2*i],t=uv[2*i+1];
          if(key==='vellaraTravel')assert(s>0&&s<1&&t>.5&&t<1,tag+' leather UV');
          if(key==='vellaraDuck'){
            if(t<.2)tickets++;
            assert(s>0&&s<1&&t<1&&(t>.22||t>.01&&t<.19),tag+' cloth atlas bleed');
          }
        }
      }
      const {min,max}=bounds,actual={x0:min.x,x1:max.x,z0:min.z,z1:max.z};
      assert(margin(actual,p)>=-.00001,tag+' outside reserved footprint');
      assert(min.y>=base-.00001&&min.y<=base+.006,tag+' floor contact');
      assert(materials.has('vellaraDuck')&&materials.has('plain'),tag+' missing cloth or trims');
      if(kind==='case'){
        assert(materials.has('vellaraTravel')&&materials.has('metal')&&tickets===8,tag+' missing luggage details');
        assert(max.y-base>.44&&max.y-base<.5,tag+' lid height');
      }else assert(!tickets&&max.y-base>.045&&max.y-base<.21,tag+' floor folds');
    }
  }
  assert.deepEqual(counts,bedrooms?{case:12,shirt:10,trousers:12,scarf:9}:{case:0,shirt:0,trousers:0,scarf:0});
  assert.equal(sim.sim_checksum(),before);
  return hash.digest('hex');
}
build();
assert.equal(build(1),build(1),'packing changed after map rebuild');
console.log('Old Town packing passed geometry, deck ownership, clearance, deterministic rebuild and legacy layouts');
