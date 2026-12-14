// Exercise actual wall lookup and batch transforms in both room revisions.
'use strict';
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const assert=require('node:assert/strict');
const {createHash}=require('node:crypto');
const THREE=require('../src/vendor/three-r128.js');
const read=name=>fs.readFileSync(path.join(__dirname,'../src',name));
const game=read('game.js').toString();
const section=(a,b)=>game.slice(game.indexOf(a),game.indexOf(b,game.indexOf(a)));
const sim=new WebAssembly.Module(read('assets/sim.wasm'));
const materials=new Set();
const assemble=vm.runInNewContext([
  section('const COLC =','const SUN ='),section('const DUMMY =','const FLOWERS ='),
  read('environment/floorplan.js'),read('environment/owners.js'),read('environment/vellara-notices.js'),
  `const LAMPS=[];
   function run(X,fracture) {
     const layout=SalvoRooms.install(X,{map:0,fracture,floorplan:SalvoRooms.revision});
     BK={};for(const k in MAT)BK[k]=new Batch();
     RND=rng32(315);
     vellaraNotices(layout.rooms);
     return {rooms:[...layout.rooms.values()],batches:[BK.vellaraPrint,BK.vellaraLeaflet],
             randomOK:RND()===rng32(315)(),owner:CUR_BID};
   }
   run`
].join('\n'),{THREE,MAT:{},SHARED_MATS:materials,std:opts=>new THREE.MeshStandardMaterial(opts),
  loadSurfaceTexture(token){
    assert.equal(token,'@@SALVO_ASSET:assets/props/vellara/prints.webp@@');
    assert.equal(read('assets/props/vellara/prints.webp').toString('ascii',8,12),'WEBP');
    return new THREE.Texture();
  }});

function review(mode,fracture){
  const X=new WebAssembly.Instance(sim).exports;
  X.sim_set_map(0);X.sim_set_mode(mode);X.sim_set_rules(0);X.sim_spectate(0);
  X.sim_init(1123,0,1,1,10000);
  const {rooms,batches,randomOK,owner}=assemble(X,fracture);
  assert(randomOK);assert.equal(owner,0);
  const walls=new Map();
  for(const r of rooms)for(const p of r.parts)if(p.role==='wall')walls.set(p.i+1,[r.id,p]);
  const surfaces=new Map(),tiles=new Set(),paper=13*17;
  const hash=createHash('sha256');
  for(const [loose,batch] of batches.entries()){
    const {position,normal,bid,uv}=batch.data;
    assert.equal(batch.count,(loose?16:8)*paper);
    for(let base=0;base<batch.count;base+=paper){
      const id=bid[base];
      assert.equal(id===0,!!loose);
      const tile=Math.floor(uv[base*2]*2)+Math.floor(uv[base*2+1]*2)*2;
      tiles.add(tile);
      const [room,p]=walls.get(id)||[0,null];
      surfaces.set(room,(surfaces.get(room)||0)+1);
      let min=Infinity,max=-Infinity;
      for(let i=base;i<base+paper;i++){
        assert.equal(bid[i],id);
        assert.equal(Math.floor(uv[i*2]*2)+Math.floor(uv[i*2+1]*2)*2,tile,'atlas bleed');
        const x=position[i*3],y=position[i*3+1],z=position[i*3+2];
        if(id){
          // The Mercato ivy reaches about 1.6 m. Keep the hours above its tips.
          if(room===16&&tile===2)assert.ok(y>1.63,'curfew hidden by ivy');
          const a=p.face[1],s=p.face[0]==='+'?1:-1,t=a==='x'?'z':'x';
          const u=t==='x'?x:z;
          assert(u>=p[t+'0']&&u<=p[t+'1']&&y>p.y0&&y<p.h,'paper crosses a native cut');
          const d=s*((a==='x'?x:z)-p[a+(s>0?'1':'0')]);
          assert(d>.002&&d<.022,'poster behind plaster or unglued');
          assert(s*normal[i*3+(a==='x'?0:2)]>.9,'inverted poster');
        }else{
          const pavement=Math.abs(x)>6?0:Math.abs(x)>5.21?.009:.004;
          const d=y-pavement;
          min=Math.min(min,d);max=Math.max(max,d);
          assert(d>.0001&&d<.042,'sunken or hovering sheet');
          assert(normal[i*3+1]>0,'inverted loose bill');
        }
      }
      if(!id)assert(min<.003&&max>.02,'unrooted or flat paper');
    }
    hash.update(position).update(normal).update(uv);
  }
  assert.deepEqual(tiles,new Set([0,1,2,3]));
  assert.deepEqual(surfaces,new Map([[0,16],[14,1],[16,2],[22,1],[23,1],[24,2],[25,1]]));
  return hash.digest('hex');
}
const baseline=review(0,3);
for(const mode of [0,15])for(const rev of [2,3])assert.equal(review(mode,rev),baseline);
assert.equal(materials.size,2);
const [poster,leaflet]=materials;
assert.equal(poster.map,leaflet.map);
assert(!poster.polygonOffset&&leaflet.polygonOffset&&leaflet.polygonOffsetFactor < -3);
console.log('Vellara paper passed · 8 bills on 6 walls · 16 loose sheets · 1 atlas · 2 modes × 2 revisions');
