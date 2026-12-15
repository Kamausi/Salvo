// Check the batched washstand, the actual Blender wheel and the two pinned
// tea towel hems against the same simulation wall that holds the window.
'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const THREE=require('./three-classic.cjs');
const asset=f=>fs.readFileSync(path.join(__dirname,'../src',f));
const script=f=>asset(f+'.js').toString().replace(/@@SALVO_ASSET:([^@]+)@@/g,
  (_,filename)=>filename.includes("ewer.")?asset(filename).toString('base64'):'');
const game=asset('game.js').toString();
const section=(a,b)=>game.slice(game.indexOf(a),game.indexOf(b,game.indexOf(a)));
const {rooms,layout,show}=vm.runInNewContext([
  section('const COLC =','const SUN ='),section('const DUMMY =','const FLOWERS ='),
  ...['floorplan','owners','room-finish','props','vellara-washstand'].map(s=>script('environment/'+s)),
  `const LAMPS=[],MAT={},SHARED_MATS=new Set(),SHARED_TEX=new Set(),sheets=[];
  const SalvoCloth={pattern(g,s){sheets.push({g,s})}};
  const std=o=>new THREE.MeshStandardMaterial(o);
  const canvasTex=()=>new THREE.Texture(),loadSurfaceTexture=canvasTex;
  function reliefMaps(){return {n:canvasTex(),r:canvasTex()};}
  function shopFinish(){} function vellaraDuck(){} function freightMaterial(){}
  function vellaraCounterMaterials(){}
  class Fixture extends Batch{
    calls=[];
    add(g,...args){
      const start=this.count;
      super.add(g,...args);
      this.calls.push({start,end:this.count,g});
    }
  }
  function show(room,level){
    BK=Object.fromEntries(["valeTimber","wood","ewerBrass","vellaraDrinkingCup","vellaraEwer","vellaraFonte"]
      .map(k=>[k,new Fixture()]));
    RND=()=>{throw Error("Used street seed");};
    sheets.length=0;
    ferroAssembly(room,()=>vellaraWashstand(room,level));
    return {b:BK,cloth:sheets.slice(),mat:MAT};
  }
  ({rooms:SalvoRooms,layout:vellaraRoomLayout,show})`
].join('\n'),{THREE,atob,Math});
const wasm=new WebAssembly.Module(asset('assets/sim.wasm'));
for(const fracture of [undefined,2,3]){
  const X=new WebAssembly.Instance(wasm).exports;
  X.sim_set_map(0);X.sim_set_mode(0);X.sim_init(1123,0,1,1,30);
  const plan=rooms.install(X,{map:0,floorplan:rooms.revision,fracture});
  const entries=[];
  for(const room of plan.rooms.values())for(const storey of layout(room)){
    const {b,cloth,mat}=show(room,storey);
    if(!b.valeTimber.count)continue;
    entries.push([room.id,storey.level]);
    const side=storey.sides.find(s=>s.bays.some(d=>!d.door));
    const {f,bays}=side,d=bays.find(d=>!d.door);
    const sill=room.parts.find(p=>p.role==='wall'&&p.face===f.id&&p.h===d.bottom);
    const point=(x,y,z)=>new THREE.Vector3(
      (x-f.cx)*f.tx+(z-f.cz)*f.tz-d.u,y-storey.floor,(x-f.cx)*f.nx+(z-f.cz)*f.nz);
    function bounds(batch,{start=0,end=batch.count}={}){
      const {position:p,bid,normal:n}=batch.data;
      const box=new THREE.Box3();
      for(let i=start;i<end;i++){
        const j=3*i,{x,y,z}=point(p[j],p[j+1],p[j+2]);
        assert.equal(bid[i],sill.i+1,'reassigned to an adjacent panel');
        assert(Math.abs(x)<d.width/2-.05,'curtain intersection');
        assert(z>.003&&z<.23,'outside the window recess, depth '+z);
        assert(y>.143&&y<d.bottom-.074,'sill or skirting intersection');
        assert(z>.035||Math.abs(y-storey.rail)>.033,'chair rail intersection');
        assert(Math.abs(Math.hypot(n[j],n[j+1],n[j+2])-1)<.0001,'invalid normal');
        box.expandByPoint(new THREE.Vector3(x,y,z));
      }
      return box;
    }
    for(const batch of Object.values(b))bounds(batch);
    const deck=bounds(b.valeTimber,b.valeTimber.calls[0]);
    assert.equal(b.vellaraFonte.calls.length,2);
    assert.equal(b.vellaraEwer.calls.length,1);
    assert.equal(mat.vellaraFonte.aoMap,mat.vellaraEwer.aoMap);
    assert.equal(mat.vellaraFonte.aoMap.channel,2);
    assert.equal(mat.vellaraFonte.map,mat.vellaraDrinkingCup.map);
    const pages=new Set(),pots=[];
    for(const k of ['vellaraEwer','vellaraFonte']){
      const batch=b[k];
      for(const call of batch.calls){
        const box=bounds(batch,call);
        assert(Math.abs(box.min.y-deck.max.y)<1e-5,'floating pitcher');
        assert(box.min.x>deck.min.x&&box.max.x<deck.max.x);
        assert(box.min.z>deck.min.z&&box.max.z<deck.max.z,'overhanging deck');
        assert(Math.min(...pots.map(p=>Math.max(box.min.x-p.max.x,p.min.x-box.max.x)))>.11,'handles touching');
        pots.push(box);
        const {uv,uv2}=batch.data;
        const {attributes:source}=call.g;
        // A single triangle spanning the painted body and liner would
        // stretch the handle colour into a streak inside the vessel.
        let lining=0;
        const idx=call.g.index.array;
        for(let i=0;i<idx.length;i+=3){
          const inside=j=>source.uv.getX(idx[i+j])>.89;
          assert.equal(inside(0),inside(1),'liner crosses shoulder paint');
          assert.equal(inside(0),inside(2),'liner crosses shoulder paint');
          if(inside(0))lining++;
        }
        assert(lining>500&&lining<idx.length/6,'lost hollow bowl');
        const page=Math.floor(uv[call.start*2+1]*2);
        for(let i=call.start;i<call.end;i++){
          for(let axis=0;axis<2;axis++)
            assert.equal(uv2[2*i+axis],source.uv2.array[2*(i-call.start)+axis],'moved AO');
          if(k==='vellaraFonte'){
            pages.add(page);
            const row=(uv[2*i+1]-page*.5)*1024;
            assert(row>=8&&row<=504,'paint atlas bleed');
          }
        }
      }
    }
    assert.equal(pages.size,2,'same paint on both companions');
    const cups=bounds(b.vellaraDrinkingCup);
    assert(cups.max.y<deck.min.y-.01);
    assert.equal(b.vellaraDrinkingCup.calls.filter(c=>c.g.type==='LatheGeometry').length,room.id===12?3:4);
    assert.equal(cloth.length,2);
    for(const {s,g} of cloth){
      assert.equal(s.partIds.length,1);
      assert.equal(s.partIds[0],sill.i);
      const {position:p}=g.attributes;
      for(let i=0;i<p.count;i++){
        const {x,y,z}=point(p.getX(i),p.getY(i),p.getZ(i));
        assert(Math.abs(x)<.105&&z>.09&&z<.18&&y>.18&&y<deck.min.y);
        if(i<=g.parameters.widthSegments)assert(Math.abs(y-.554)<.0001,'free peg row');
      }
    }
    assert.equal(show({...room,parts:room.parts.filter(p=>p!==sill)},storey).b.valeTimber.count,0);
    const blocked={...side,stairEdge:{u:d.u,depth:.17,half:.6}};
    assert.equal(show(room,{...storey,sides:[blocked]}).b.valeTimber.count,0);
  }
  // No ground-floor window was present in the retained static or v2 layout.
  assert.deepEqual(entries,fracture===3?[[12,0],[13,0]]:[]);
}
console.log('La Fonte shelves, six shelf pitchers, hanging cups, striped linen, masonry and old layouts passed');
