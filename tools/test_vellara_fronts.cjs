// node tools/test_vellara_fronts.cjs — Classic WASM, real wall breaks and batched geometry
'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const {createHash}=require('node:crypto');
const THREE=require('./three-classic.cjs');
const read=file=>fs.readFileSync(path.join(__dirname,'../src',file));
const game=read('game.js').toString();
const section=(a,b)=>game.slice(game.indexOf(a),game.indexOf(b,game.indexOf(a)));
const atmosphere=read('environment/atmosphere.js').toString();
const sim=new WebAssembly.Module(read('assets/sim.wasm'));
const build=vm.runInNewContext([
  read('environment/room-finish.js'),read('environment/stores.js').toString().split('function freightSurfaces')[0],
  read('environment/floorplan.js'),read('environment/owners.js'),read('environment/facades.js'),
  read('environment/vellara-receivers.js'),
  read('environment/desert.js').toString().split('function oasisSurfaces')[0],
  read('environment/surfaces.js').toString().split('const surfaceTextures')[0],
  read('environment/vellara-keepsakes.js'),read('environment/vellara-graffiti.js'),
  read('environment/vellara-furnishings.js').toString().split('function vellaraFornoMaterial')[0],
  read('environment/vellara-limewash.js'),section('const WET =','const MAT ='),
  atmosphere.slice(atmosphere.indexOf('function atmosphereSurface(')),
  section('const COLC =','const SUN ='),section('const DUMMY =','const FLOWERS ='),
  `const MAPID=0,LAMPS=[];
  let WEATHER=0;
  const SalvoShelter={uniforms:{}},indirectField={uniforms:{}},GI_GLSL='',SUN={},hemi={},
    atmosphereTile=new THREE.Texture();
  let HALF,attachments,splits,active;
  const split=vellaraFinishWall;
  vellaraFinishWall=function(g,r,face,x,y,z,col){
    // Batch the original box before the indoor UV and lighting views mutate it.
    const reference=new Batch();
    submit.call(reference,g,new THREE.Matrix4().makeTranslation(x,y,z),col);
    active={reference,r,face,id:CUR_BID-1,panels:[]};
    splits.push(active);
    try{split(g,r,face,x,y,z,col);}
    finally{active=null;}
  };
  const submit=Batch.prototype.add;
  Batch.prototype.add=function(g,m,c,ao){
    if(active){
      active.panels.push({batch:this,base:this.count,start:this.used,n:g.attributes.position.count,
        size:g.index.count});
    }else if(this!==BK.valeLime&&this!==BK.valeStone||!g.userData.roomRadiance){
      const box=new THREE.Box3().setFromBufferAttribute(g.attributes.position).applyMatrix4(m);
      attachments.push({id:CUR_BID-1,box});
    }
    submit.call(this,g,m,c,ao);
  };
  function assemble(X){
    HALF=X.sim_half();
    const layout=SalvoRooms.install(X,{map:0,fracture:SalvoRooms.fractureVersion(0),floorplan:SalvoRooms.revision});
    const rooms=[...layout.rooms.values()];
    SOLIDS=rooms.map(r=>r.box);
    attachments=[];splits=[];
    BK={};delete MAT.vellaraWashCoat;
    for(const k of ['metal','plain','lamp','valeBloom','valeLime','valeStone'])BK[k]=new Batch();
    RND=rng32(42);
    for(const room of rooms){
      const b=room.box;
      ferroAssembly(room,()=>rivieraShell(b,{tower:b.h>9,wall:'#eacfab',trim:'#d5bd8b',
        plinth:'#bca588',shutter:'#585051',door:'#484342',stone:'#d8c5aa'},b.w,b.h,b.d,b.cx,b.cz,room));
    }
    const wash=BK.vellaraWashCoat.mesh(makeCollapsible(MAT.vellaraWashCoat));
    const outside=BK.valeLime.mesh(makeCollapsible(MAT.valeLime));
    const stone=BK.valeStone.mesh(makeCollapsible(MAT.valeStone));
    const group={children:[outside,stone,wash]};
    const finish=()=>vellaraLimewash.finish(group,layout.rooms);
    finish();
    function compile(rain,mesh=wash){
      WEATHER=rain;
      const sh={...THREE.ShaderLib.standard,uniforms:{}};
      mesh.material.onBeforeCompile(sh);
      return sh;
    }
    const graffiti=active=>vellaraGraffiti.finish(group,active?layout.rooms:null);
    const sites=vellaraGraffiti.locations(layout.rooms);
    return {BK,rooms,attachments,splits,next:RND(),expected:rng32(42)(),finish,wash,outside,stone,compile,
      graffiti,sites,shared:SHARED_TEX};
  }
  assemble`
].join('\n'),{THREE,Uint8Array,MAT:{valeBloom:true},
  SHARED_MATS:new Set(),SHARED_TEX:new Set(),window:{},reliefFor:()=>0,
  canvasTex:(width,height)=>new THREE.Texture({width,height}),
  loadSurfaceTexture:(token,normal)=>{
    const file=token.match(/^@@SALVO_ASSET:(assets\/environment\/(?:riviera|oasis)\/\w+\.webp)@@$/)[1];
    assert.equal(file.endsWith('_nor_gl.webp'),!!normal);
    assert(read(file).length>0);
    return new THREE.Texture();
  }});

function checkLimewash({finish,wash,outside,compile,BK},hash){
  const {position,bid,color,limeWear:mask}=wash.geometry.attributes;
  assert(!outside.geometry.attributes.limeWear,'Indoor wear leaked onto the street');
  assert(mask.itemSize===4&&mask.normalized&&mask.array instanceof Uint8Array);
  assert.equal(mask.count,position.count);
  assert.deepEqual(bid.array,BK.vellaraWashCoat.data.bid.slice(0,bid.count));
  assert.deepEqual(color.array,BK.vellaraWashCoat.data.color.slice(0,color.count*3));
  const key=wash.material.customProgramCacheKey();
  const dry=compile(0),wet=compile(1);
  assert.notEqual(key,wash.material.customProgramCacheKey());
  assert(wet.fragmentShader.includes('uShelter')&&!dry.fragmentShader.includes('uShelter'));
  for(const sh of [dry,wet]){
    assert(sh.vertexShader.includes('vLimeWear=limeWear')&&sh.vertexShader.includes('uBoxState'));
    assert(sh.fragmentShader.includes('texture2D(uLimeGrain')&&sh.fragmentShader.includes('vDmg'));
    assert(sh.uniforms.uLimeBase.value===outside.material.map);
    assert(sh.uniforms.uLimeGrain.value===outside.material.normalMap);
    for(const [field,binding] of [['map',sh.uniforms.uLimeBase],['normalMap',sh.uniforms.uLimeGrain]]){
      const original=outside.material[field];
      outside.material[field]=new THREE.Texture();
      assert.equal(binding.value,outside.material[field],'wrong map after a return to Old Town');
      outside.material[field]=original;
      assert.equal(binding.value,original);
    }
    assert(sh.uniforms.uSkyField.value.isTexture);
  }
  finish();
  assert.equal(wash.geometry.attributes.limeWear,mask);
  assert.equal(compile(0).fragmentShader,dry.fragmentShader);
  assert.equal(wash.material.customProgramCacheKey(),key);
  hash.update(mask.array);
  return mask;
}

// Check the actual cut wall, independently of the paint placement helper.
// The entire rotated rectangle must fit on a single native pier.
// The collider index can vary by playlist.
function checkWriting({graffiti,sites,wash,outside,stone,compile,shared},walls,X,hash){
  const panels=[outside,stone],tiles=new Set();
  const boxes=new Float32Array(X.memory.buffer,X.sim_boxes(),X.sim_box_count()*7);
  const eps=1e-5;
  sites.forEach(({tile,f,u,y,w,h,c,s},owner)=>{
    assert(walls.has(owner-1),'Writing lacks a native wall '+tile);
    const {p}=walls.get(owner-1);
    assert.equal(f.id,p.face);
    const axis=p.face[1],positive=p.face[0]==='+';
    assert.equal(f['n'+axis],positive?1:-1);
    assert(Math.abs(f['c'+axis]-p[axis+(positive?'1':'0')])<eps,'Wrong side of wall '+tile);
    const bounds=['x0','y0','z0','x1','h','z1'];
    bounds.forEach((k,j)=>assert(Math.abs(p[k]-boxes[(owner-1)*7+j])<eps,'Wrong native panel '+tile));
    for(const x of [-w/2,w/2])for(const v of [-h/2,h/2]){
      const at=u+x*c-v*s,height=y+x*s+v*c;
      const px=f.cx+at*f.tx,pz=f.cz+at*f.tz;
      assert(px>=p.x0-eps&&px<=p.x1+eps&&pz>=p.z0-eps&&pz<=p.z1+eps&&
        height>=p.y0&&height<=p.h,'Writing crosses an opening or corner '+tile);
    }
  });
  graffiti(true);
  assert(!wash.geometry.attributes.graffito&&!wash.material.defines.VELLARA_INK);
  const triangle=new THREE.Triangle(),center=new THREE.Vector3();
  for(const mesh of panels){
    const {attributes,index}=mesh.geometry;
    const {graffito:mark,position:p,normal:n,bid}=attributes;
    assert(mark&&mark.itemSize===3&&mark.count===p.count&&mark.array.every(Number.isFinite));
    hash.update(mark.array);
    for(let i=0;i<p.count;i++){
      const site=sites[bid.getX(i)],tile=mark.getZ(i);
      if(!site){assert.equal(tile,0);continue;}
      const {f,u,y,w,h,c,s}=site;
      const dx=p.getX(i)-f.cx,dz=p.getZ(i)-f.cz;
      const outer=n.getX(i)===f.nx&&n.getZ(i)===f.nz&&Math.abs(dx*f.nx+dz*f.nz)<eps;
      assert.equal(tile,outer?site.tile:0,'Writing on a reveal or inner wall');
      if(!tile)continue;
      const du=dx*f.tx+dz*f.tz-u,dv=p.getY(i)-y;
      assert(Math.abs(mark.getX(i)*w-du*c-dv*s)<eps&&Math.abs(mark.getY(i)*h-dv*c+du*s)<eps,
        'Writing shifted or mirrored on panel '+tile);
    }
    for(let j=0;j<index.count;j+=3){
      const a=index.getX(j),b=index.getX(j+1),c=index.getX(j+2),tile=mark.getZ(a);
      assert(tile===mark.getZ(b)&&tile===mark.getZ(c),'Tile interpolated across a seam');
      if(tile&&triangle.setFromAttributeAndIndices(mark,a,b,c).containsPoint(center.set(0,0,tile)))tiles.add(tile);
    }
  }
  assert.deepEqual(tiles,new Set([1,2,3,4,5,6,7,8,9]),'Missing painted wall triangles');

  // Both shared exterior materials must shed the attribute and sampler
  // requirements on other maps, then reuse their single atlas on return.
  let atlas;
  const versions=panels.map(m=>m.material.version);
  for(const [step,active] of [true,false,true].entries()){
    graffiti(active);
    for(const [i,mesh] of panels.entries()){
      const material=mesh.material;
      assert.equal(!!material.defines.VELLARA_INK,active);
      assert.equal(material.version,versions[i]+step,'Missed or redundant shader invalidation');
      for(const weather of [0,1]){
        const sh=compile(weather,mesh),frag=sh.fragmentShader;
        assert.equal(sh.vertexShader.includes('attribute vec3 graffito'),active);
        assert.equal(frag.includes('textureGrad(uWriting'),active);
        assert.equal(frag.includes('uniform sampler2D uWriting'),active);
        if(atlas)assert.equal(sh.uniforms.uWriting.value,atlas);
        assert(sh.uniforms.uSkyField.value.isTexture&&frag.includes('uniform sampler2D uSkyField'));
        assert(sh.vertexShader.includes('uBoxState')&&frag.includes('vDmg'));
        assert.equal(frag.includes('uShelter'),!!weather);
        assert.equal(frag.includes('float valeCover='),mesh===outside);
        if(active){
          atlas??=sh.uniforms.uWriting.value;
          assert(shared.has(atlas)&&atlas===sh.uniforms.uWriting.value);
          assert.deepEqual([atlas.image.width,atlas.image.height],[2560,2560]);
          assert(frag.includes('density*=mix(.37,.83,valeCover)'));
          assert.equal(frag.match(/uniform sampler2D uWriting/g).length,1);
        }
      }
    }
  }
  compile(0);
  return tiles.size;
}

// Match the batched positions, normals, indices and owner attributes against
// an unsplit copy. Only the single face pointing into the room may change.
function checkCoat(BK,walls,splits){
  const phases=new Map(),seen=new Set(),market=new Set();
  let finished=0,joins=0;
  for(const {reference:ref,r,face,id,panels} of splits){
    const {p,r:room}=walls.get(id),label=r.id+face+' / '+id;
    assert(room===r&&p.face===face&&r.id<24&&!seen.has(id),label+' wrong or duplicate wall');
    seen.add(id);
    if(r.id===16||r.id===17)market.add(r.id);
    // Outer normal names the wall. Measure U along the inside tangent,
    // independently of the BoxGeometry group order and native subdivisions.
    const xWall=face.endsWith('x'),sign=face[0]==='+'?-1:1;
    const nx=xWall?sign:0,nz=xWall?0:sign,key=r.id+face;
    const plane=p[face[1]+(sign<0?'0':'1')],axis=xWall?'z':'x';
    if(phases.has(key))joins++;
    const source=ref.data;
    let vertex=0,index=0,indoor=0;
    assert(panels.length===2||panels.length===3,label+' split ranges');
    for(const {batch,base,start,n,size} of panels){
      const d=batch.data,wash=batch===BK.vellaraWashCoat;
      assert(n>0&&size>0&&size%3===0,label+' empty or incomplete range');
      if(wash){indoor++;finished+=n;}
      else assert.equal(batch,BK.valeLime,label+' exterior material');
      for(let i=0;i<size;i++){
        const local=batch.indices[start+i]-base;
        assert(local>=0&&local<n&&local+vertex===ref.indices[index++],label+' triangle changed');
      }
      for(let i=0;i<n;i++,vertex++){
        const j=base+i,k=vertex;
        assert.equal(d.bid[j],id+1,label+' owner');
        for(let c=0;c<3;c++){
          assert.equal(d.position[3*j+c],source.position[3*k+c],label+' position');
          assert.equal(d.normal[3*j+c],source.normal[3*k+c],label+' normal');
          if(!wash)assert.equal(d.color[3*j+c],source.color[3*k+c],label+' exterior light');
        }
        const inside=d.normal[3*j]===nx&&d.normal[3*j+2]===nz;
        assert.equal(wash,inside,label+' wrong side');
        const u=d.uv[2*j],v=d.uv[2*j+1];
        if(!wash){
          assert(u===source.uv[2*k]&&v===source.uv[2*k+1],label+' exterior UV');
          continue;
        }
        const x=d.position[3*j],y=d.position[3*j+1],z=d.position[3*j+2];
        const along=xWall?z:x;
        assert(Math.abs((xWall?x:z)-plane)<.00001&&y>=p.y0-.00001&&y<=p.h+.00001&&
          along>=p[axis+'0']-.00001&&along<=p[axis+'1']+.00001,label+' off wall');
        const du=u-(nz*x-nx*z)/4,dv=v-y/4;
        if(!phases.has(key))phases.set(key,[du,dv]);
        const [u0,v0]=phases.get(key);
        assert(Math.abs(du-u0)<.000002&&Math.abs(dv-v0)<.000002,label+' discontinuous four-metre UV');
      }
    }
    assert(indoor===1&&vertex===ref.count&&index===ref.used,label+' dropped or repeated group');
  }
  assert.deepEqual(seen,new Set([...walls].filter(([,w])=>w.r.id<24).map(([id])=>id)));
  assert.deepEqual(market,new Set([16,17]));
  assert.equal(finished,BK.vellaraWashCoat.count,'unexpected wash on a tower or detail');
  assert(joins>0&&phases.size===80,'all four directions in all twenty houses');
  return {sections:seen.size,joins,finished};
}

function review(mode){
  const X=new WebAssembly.Instance(sim).exports;
  X.sim_set_map(0);X.sim_set_mode(mode);X.sim_set_rules(0);X.sim_spectate(0);
  X.sim_init(1123,0,1,1,10000);
  const result=build(X);
  const {BK,rooms,attachments,splits,next,expected}=result;
  assert.equal(next,expected,'changed the dressing stream');
  const walls=new Map(),groups=new Map();
  for(const r of rooms)for(const p of r.parts)if(p.role==='wall')walls.set(p.i,{p,r});
  for(const {id,box} of attachments){
    assert(walls.has(id),'detail without explicit wall owner '+id);
    const {r,p}=walls.get(id),across=p.face.endsWith('x')?'z':'x',along=across==='z'?'x':'z';
    const front=p.face[0]==='+',label=r.id+p.face+' / '+p.i;
    // Full projection lies over one physical wall. That also rules out
    // spans across any door, glazed aperture, lintel or break line.
    assert(box.min[across]>=p[across+'0']-.001&&box.max[across]<=p[across+'1']+.001,label+' off pier');
    assert(box.min.y>=p.y0&&box.max.y<=p.h,label+' off wall');
    const depth=front?box.max[along]-p[along+'1']:p[along+'0']-box.min[along];
    assert(depth<=(box.min.y<2.1?.22:.8),label+' exceeds standing clearance');
    if(!groups.has(id))groups.set(id,[]);
    groups.get(id).push(box);
  }
  for(const [id,pieces] of groups){
    const {p,r}=walls.get(id);
    const connected=[new THREE.Box3(new THREE.Vector3(p.x0,p.y0,p.z0),new THREE.Vector3(p.x1,p.h,p.z1))];
    const pending=new Set(pieces.map(b=>b.clone().expandByScalar(.002)));
    for(const box of connected)for(const piece of pending)if(piece.intersectsBox(box)){
      pending.delete(piece);connected.push(piece);
    }
    assert.equal(pending.size,0,'unattached detail at '+r.id+p.face+' '+JSON.stringify([...pending][0]));
  }
  const market=rooms.find(r=>r.id===16),piers=market.parts.filter(p=>p.face==='+x'&&p.role==='wall'&&!p.y0);
  assert.equal(piers.length,2);
  for(const p of piers)assert(groups.has(p.i),'missing Market Street details');
  const has=(p,k)=>BK[k].data.bid.subarray(0,BK[k].count).includes(p.i+1);
  // Look up walls by native room and their position, since panel IDs
  // move when the mode preallocates more colliders.
  for(const [id,face,axis,at,material] of [
    [11,'-z','x',22.68,'plain'],[23,'-x','z',29.05,'valeBloom'],[24,'+z','x',1.21,'metal']
  ]){
    const room=rooms.find(r=>r.id===id);
    const wall=room.parts.find(p=>p.role==='wall'&&p.face===face&&!p.y0&&
      p[axis+'0']<at&&p[axis+'1']>at);
    assert(wall&&groups.has(wall.i)&&has(wall,material)&&has(wall,'metal'),
      'lost courtyard fixture or wall ownership at '+id+face);
  }
  assert(piers.some(p=>has(p,'lamp')&&!has(p,'valeBloom'))&&piers.some(p=>has(p,'valeBloom')&&!has(p,'lamp')),
    'lamp and planter should break off independently');
  const hash=createHash('sha256');
  const mask=checkLimewash(result,hash);
  const writing=checkWriting(result,walls,X,hash);
  const {position}=result.wash.geometry.attributes;
  let rails=0,clear=0,streaks=0,bleaching=0,beams=0;
  for(let j=0;j<mask.count;j++){
    const y=position.getY(j);
    if(y>.78&&y<.93&&mask.getX(j)>.87)rails++;
    if(y>1.7&&y<2&&mask.getX(j)<.2&&mask.getY(j)<.01&&mask.getZ(j)<.01)clear++;
    if(y>3.4&&mask.getZ(j)>.43)streaks++;
    if(y>3.4&&mask.getY(j)>.92)bleaching++;
    if(y>4.5&&mask.getW(j)>.75)beams++;
  }
  assert(rails&&clear&&streaks&&bleaching&&beams,'Missing localized interior finish');
  for(const batch of Object.values(BK)){
    if(!batch.count)continue; // The material kit reserves timber for shutters.
    for(const attr of ['position','normal','color']){
      const values=batch.data[attr].subarray(0,batch.count*3);
      assert(values.every(Number.isFinite),'invalid '+attr);
      hash.update(values);
    }
  }
  return {...checkCoat(BK,walls,splits),writing,walls:groups.size,parts:attachments.length,hash:hash.digest('hex')};
}
const a=review(0);
assert(a.walls>8,'insufficient frontage coverage');
assert.deepEqual(review(15),a,'mode-specific colliders moved the frontage');
console.log('Old Town frontage contact, owner, clearance and seed checks passed',a);
