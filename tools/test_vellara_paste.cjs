// Run with node tools/test_vellara_paste.cjs. Project the paper onto the
// rendered outer wall triangles, independently of the shell's UV function.
'use strict';
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const assert=require('node:assert/strict');
const THREE=require('./three-classic.cjs');
const read=file=>fs.readFileSync(path.join(__dirname,'../src',file));
const env=name=>read('environment/'+name+'.js').toString();
const sim=new WebAssembly.Module(read('assets/sim.wasm'));
const game=read('game.js').toString();
const section=(a,b)=>game.slice(game.indexOf(a),game.indexOf(b,game.indexOf(a)));
const atmosphere=env('atmosphere');
const build=vm.runInNewContext([
  section('const COLC =','const SUN ='),section('const DUMMY =','const FLOWERS ='),
  section('const WET =','const MAT ='),atmosphere.slice(atmosphere.indexOf('function atmosphereSurface(')),
  env('stores').split('function freightSurfaces')[0],env('desert').split('function oasisSurfaces')[0],
  env('surfaces').split('const surfaceTextures')[0],
  env('vellara-furnishings').split('function vellaraFornoMaterial')[0],
  ...['floorplan','owners','room-finish','facades','vellara-receivers','vellara-notices','vellara-keepsakes','vellara-paste'].map(env),
  `const MAPID=0,LAMPS=[],MAT={valeBloom:true},SHARED_MATS=new Set(),SHARED_TEX=new Set();
   const SalvoShelter={uniforms:{}},indirectField={uniforms:{}},GI_GLSL='',SUN={},hemi={},
     atmosphereTile=new THREE.Texture();
   let WEATHER=0,HALF;
   function run(X){
     HALF=X.sim_half();
     const {rooms}=SalvoRooms.install(X,{map:0,fracture:SalvoRooms.fractureVersion(0),floorplan:SalvoRooms.revision});
     SOLIDS=Array.from(rooms.values(),r=>r.box);
     BK={};
     for(const k of [...Object.keys(MAT),'metal','plain','lamp'])BK[k]=new Batch();
     RND=rng32(42);
     for(const room of rooms.values()){
       const b=room.box;
       const palette={tower:b.h>9,wall:'#eacfab',trim:'#d5bd8b',plinth:'#bca588',
         shutter:'#585051',door:'#484342',stone:'#d8c5aa'};
       ferroAssembly(room,()=>rivieraShell(b,palette,b.w,b.h,b.d,b.cx,b.cz,room));
     }
     vellaraNotices(rooms);
     vellaraLoanBills(rooms);
     const group=new THREE.Group(),meshes={};
     for(const key of ['valeLime','valeStone','vellaraPrint','vellaraLoan','vellaraLeaflet']){
       const m=MAT[key];
       meshes[key]=BK[key].mesh(BK[key].hasBid?makeCollapsible(m):m);
       group.add(meshes[key]);
     }
     function compile(m,weather){
       WEATHER=weather;
       const sh={...THREE.ShaderLib.standard,uniforms:{}};
       m.onBeforeCompile(sh);
       return sh;
     }
     return {meshes,rooms,compile,finish:(target=group)=>vellaraPaste.finish(target,rooms)};
   }
   run`
].join('\n'),{THREE,window:{},reliefFor:()=>0,canvasTex:()=>new THREE.Texture(),
  loadSurfaceTexture:token=>Object.assign(new THREE.Texture(),{name:token})});

function wallTriangles(rooms,{valeLime,valeStone},owners){
  const walls=new Map();
  for(const room of rooms.values())for(const p of room.parts){
    if(p.role!=='wall'||!owners.has(p.i+1))continue;
    const axis=p.face[1],sign=p.face[0]==='+'?1:-1;
    walls.set(p.i+1,{axis,sign,plane:p[axis+(sign>0?1:0)],faces:[]});
  }
  for(const [stone,{geometry:g}] of [valeLime,valeStone].entries()){
    const {position,normal,bid,uv}=g.attributes;
    for(let j=0;j<g.index.count;j+=3){
      const a=g.index.getX(j),wall=walls.get(bid.getX(a));
      if(!wall)continue;
      const n=wall.axis==='x'?normal.getX(a):normal.getZ(a);
      if(n!==wall.sign)continue;
      const b=g.index.getX(j+1),c=g.index.getX(j+2);
      const tri=new THREE.Triangle().setFromAttributeAndIndices(position,a,b,c);
      if(Math.abs(tri.a[wall.axis]-wall.plane)>1e-5)continue;
      const coords=[a,b,c].map(i=>new THREE.Vector2().fromBufferAttribute(uv,i));
      wall.faces.push({tri,coords,stone});
    }
  }
  return walls;
}

const sheet=13*17;
function alignment(mesh,count,walls){
  const {position,bid,paste}=mesh.geometry.attributes;
  assert.equal(position.count,count*sheet);
  assert(paste&&paste.itemSize===4&&paste.count===position.count);
  const p=new THREE.Vector3(),uv=new THREE.Vector2();
  for(let base=0;base<position.count;base+=sheet){
    const id=bid.getX(base),wall=walls.get(id);
    assert(wall,'Paper has no wall owner '+id);
    let high=-Infinity,low=Infinity,lifted,adhered;
    for(let i=base;i<base+sheet;i++){
      assert.equal(bid.getX(i),id);
      p.fromBufferAttribute(position,i);
      const gap=(p[wall.axis]-wall.plane)*wall.sign,k=paste.getW(i);
      assert(gap>0&&gap<.007&&k>=0&&k<=1,'Invalid paper contact at '+id);
      if(gap>high){high=gap;lifted=k;}
      if(gap<low){low=gap;adhered=k;}
      p[wall.axis]=wall.plane;
      const face=wall.faces.find(({tri})=>tri.containsPoint(p));
      assert(face,'Paper over a void on wall '+id);
      face.tri.getInterpolation(p,...face.coords,uv);
      assert.equal(paste.getZ(i),face.stone);
      assert(Math.hypot(paste.getX(i)-uv.x,paste.getY(i)-uv.y)<3e-6,
        'Paper relief out of phase with wall '+id+' at vertex '+i);
    }
    assert(lifted<.5&&adhered>.8,'Paper relief does not follow lift on wall '+id);
  }
  return paste.array;
}

function review(mode){
  const X=new WebAssembly.Instance(sim).exports;
  X.sim_set_map(0);X.sim_set_mode(mode);X.sim_set_rules(0);X.sim_spectate(0);
  X.sim_init(1123,0,1,1,10000);
  const {rooms,meshes,finish,compile}=build(X);
  const {vellaraPrint:print,vellaraLoan:loan,vellaraLeaflet:loose,valeLime,valeStone}=meshes;
  const owners=new Set([...print.geometry.attributes.bid.array,...loan.geometry.attributes.bid.array]);
  const walls=wallTriangles(rooms,meshes,owners);
  const before=loose.geometry.clone();
  assert.equal(before.attributes.position.count,16*sheet);
  // Static geometry loses its native owner attribute. Plane lookup should
  // produce the same UVs and contact, including the overlapping notices.
  const fixed=new THREE.Group();
  for(const m of [print,loan])fixed.add(new THREE.Mesh(m.geometry.clone().deleteAttribute('bid'),m.material));
  finish();
  finish(fixed);
  for(const [i,m] of [print,loan].entries()){
    assert.deepEqual(fixed.children[i].geometry.attributes.paste.array,m.geometry.attributes.paste.array,
      'Ownerless wall lookup selected a different surface');
  }
  assert(!loose.geometry.attributes.paste&&!loose.geometry.attributes.bid);
  for(const [key,v] of Object.entries(before.attributes))assert.deepEqual(loose.geometry.attributes[key].array,v.array);
  const lime=valeLime.material,stone=valeStone.material;
  for(const weather of [0,1]){
    for(const m of [print.material,loan.material]){
      const {uniforms,vertexShader,fragmentShader}=compile(m,weather);
      assert(lime.userData.coating?.isTexture);
      assert.match(lime.userData.coatRelief.name,/worn_cracked_plaster_nor_gl/);
      assert(uniforms.uValeCoatRelief.value===lime.userData.coatRelief);
      assert(compile(lime,weather).uniforms.uValeCoatRelief.value===lime.userData.coatRelief);
      assert(fragmentShader.includes('#define VELLARA_LIME'));
      assert(fragmentShader.includes('valeRelief(coord,limeN.xy,plaster.a)'));
      const coatProgram=compile(lime,weather).fragmentShader;
      assert(fragmentShader.includes('valeMineral(uLimeGrain,coord)'));
      assert(coatProgram.includes('valeMineral(normalMap,vMapUv)'));
      for(const code of [fragmentShader,coatProgram]){
        assert(code.includes('texture2D(uValeCoatRelief,gritUv)'));
        assert(code.includes('valeMineral(mineral,coord)'));
        assert.equal(code.split('textureGrad(sheet,').length,4,'three mineral samples');
        assert(code.includes('fwidth(gritUv)*vec2(textureSize(uValeCoatRelief,0))'));
      }
      for(const [key,wall] of [['Lime',lime],['Stone',stone]]){
        assert.equal(uniforms['u'+key+'Base'].value,wall.map);
        assert.equal(uniforms['u'+key+'Grain'].value,wall.normalMap);
        assert.equal(uniforms['u'+key+'Relief'].value,wall.normalScale);
      }
      assert.equal(uniforms.uSurfacePaint.value,lime.userData.coating);
      // Simulate the cached shader on a return from another map.
      const wall=compile(lime,weather).uniforms;
      for(const [owner,field,reads] of [
        [lime.userData,'coating',[uniforms.uSurfacePaint,wall.valePaint]],
        [lime.userData,'coatRelief',[uniforms.uValeCoatRelief,wall.uValeCoatRelief]],
        [lime,'map',[uniforms.uLimeBase]],[lime,'normalMap',[uniforms.uLimeGrain]],
        [stone,'map',[uniforms.uStoneBase]],[stone,'normalMap',[uniforms.uStoneGrain]]
      ]){
        const original=owner[field];
        for(const texture of [new THREE.Texture(),original]){
          owner[field]=texture;
          for(const binding of reads)assert.equal(binding.value,texture,'stale '+field);
        }
      }
      assert.equal(uniforms.uPaperRows.value,m===loan.material?1:2);
      assert.equal(vertexShader.match(/attribute vec4 paste/g)?.length,1);
      assert(fragmentShader.includes('vPaste.w'));
      assert(vertexShader.includes('uBoxState')&&fragmentShader.includes('vDmg'));
      assert.equal(fragmentShader.includes('uShelter'),!!weather);
      if(m===loan.material)assert(fragmentShader.includes('float scuff'),'Lost historic paper wear');
    }
    assert(!compile(loose.material,weather).uniforms.uLimeGrain);
  }
  return [alignment(print,8,walls),alignment(loan,2,walls)];
}
assert.deepEqual(review(0),review(15),'Playlist changed the paper relief');
console.log('Vellara wall UVs match 8 notices and 2 loan bills. All 16 loose sheets unchanged in both modes.');
