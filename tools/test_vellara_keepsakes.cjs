// Old Town keepsakes. Exercise production wall allocation and the actual vertex batches in WASM layouts.
'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const THREE=require('./three-classic.cjs');
const read=file=>fs.readFileSync(path.join(__dirname,'../src',file));
const game=read('game.js').toString(),sim=new WebAssembly.Module(read('assets/sim.wasm'));
const part=(a,b)=>game.slice(game.indexOf(a),game.indexOf(b,game.indexOf(a)));
const env=n=>read('environment/'+n+'.js').toString();
const loaded=[];
function texture(key){
  const file=key.slice('@@SALVO_ASSET:'.length,-2);
  assert(['album','loans'].some(id=>file==='assets/props/vellara/'+id+'.webp'));
  const b=read(file);
  assert.equal(b.toString('ascii',8,16),'WEBPVP8 ');
  const size=[b.readUInt16LE(26)&16383,b.readUInt16LE(28)&16383];
  assert.deepEqual(size,file.endsWith('album.webp')?[1536,1024]:[2112,1400]);
  loaded.push(file);
  return {file};
}

const kit=vm.runInNewContext([
  part('const COLC =','const SUN ='),part('const DUMMY =','const FLOWERS ='),
  game.split('\n').find(line=>line.startsWith('function rng32(')),
  ...['floorplan','owners','props','room-finish','vellara-gallery','vellara-keepsakes','vellara-household','vellara-damage',
      'vellara-overcoat','vellara-limewash','vellara-notices','vellara-baggage','vellara-wallpaper','vellara-landing'].map(env),
  env('vellara-keys').replace('@@SALVO_ASSET:assets/props/vellara/escutcheon.bin@@',
    read('assets/props/vellara/escutcheon.bin').toString('base64')),
  // Run the shelf allocator but omit unrelated shelf contents, rafters and work lights.
  env('vellara-furnishings').replace('return function vellaraFurnishings(',
    'fittings=()=>({shelves(){},counter(){},clock(){}});rafters=stairReturn=()=>{};return function vellaraFurnishings('),
  `const MAPID=0,LAMPS=[],MAT={},SHARED_MATS=new Set();
   const std=m=>m,loadSurfaceTexture=texture;
   function oasisWaterSkin(){} function mixHex(){} function freightMaterial(){}
   vellaraTowerWash=()=>{};function vellaraBellBoard(){} function vellaraTides(){} function vellaraCoil(){}
   function vellaraWallWear(){} function vellaraWainscot(){} function vellaraRoomDoor(){}
   function vellaraRoomWindow(){} function vellaraRoomStairs(){} function vellaraRosette(){}
   function vellaraPatterns(){} function vellaraPatternWall(){} function vellaraDresser(){}
   const marks=[],mark=vellaraLimewash.pictureMark;
   vellaraLimewash.pictureMark=(room,s,covered,used)=>{
     const ghost=mark(room,s,covered,used);
     const b=BK.vellaraWallPaperStock;
     if(ghost)marks.push({room,s,covered,used,ghost,paper:b.data.position.slice(0,b.count*3)});
     BK.vellaraWallPaperStock=new Batch();
     return ghost;
   };
   const vellaraBookseller={display(){}},vellaraBench={underShelf(){}},vellaraCellar={casework(){},dress(){}};
   let rows,active,railContext;
   const assembly=ferroAssembly,site=vellaraRailSite;
   ferroAssembly=(room,draw)=>{active=room;return assembly(room,draw);};
   vellaraRailSite=(room,s,bays,shelves,items)=>{
     railContext={s,shelves,items};
     return site(room,s,bays,shelves,items);
   };
   const album=vellaraAlbum,rail=vellaraCoatRail,submit=fput;
   function capture(kind,draw,meta){
     const start=Object.fromEntries(Object.entries(BK).map(([k,b])=>[k,b.count]));
     const result=draw();
     const ranges=Object.entries(BK).filter(([k,b])=>b.count>(start[k]||0))
       .map(([k,b])=>({key:k,b,first:start[k]||0,end:b.count}));
     if(result!==false)rows.push({kind,ranges,room:active,...meta});
     else if(ranges.length)throw Error('Incomplete fallback frame');
     return result;
   }
   vellaraAlbum=(room,s,run,y,h)=>capture('album',()=>album(room,s,run,y,h),{s,f:run.f,u:run.u,y});
   vellaraCoatRail=(f,u,floor,seed)=>capture('rail',()=>rail(f,u,floor,seed),{f,u,floor,...railContext});
   const mounts=[];
   fput=(key,g,f,u,y,d,c,o)=>{
     if(g===propSources.get('vellaraEscutcheon'))mounts.push({f,u,y,d,o});
     const draw=()=>submit(key,g,f,u,y,d,c,o);
     if(key==='vellaraLoan')capture('loan',draw,{f,u,y});
     else draw();
   };
   const art=vellaraLandingArt;
   vellaraLandingArt=(room,s,covered,used,ghost)=>{
     const meta={s,covered,used,ghost};
     return capture('landing',()=>{
       const placed=art(room,s,covered,used,ghost);
       if(!placed)return false;
       Object.assign(meta,placed);
       return placed;
     },meta);
   };
   function build(plan){
     rows=[];LAMPS.length=0;mounts.length=0;
     BK=Object.fromEntries(['valeTimber','wood','metal','plain','lamp','vellaraKeyTags','vellaraRoomPrint','vellaraDuck','vellaraWallPaperStock'].map(k=>[k,new Batch()]));
     for(const room of plan.rooms.values()){
       const {tables,items}=vellaraHousehold(room);
       ferroAssembly(room,()=>vellaraFurnishings(room,{},vellaraRoomFinish(room,{}),tables,items));
     }
     vellaraLoanBills(plan.rooms);
     return rows;
   }
   function hardware(){
     return ['valeTimber','metal','plain'].map(k=>BK[k].mesh(new THREE.MeshBasicMaterial()));
   }
   ({build,marks,mounts,hardware,rooms:SalvoRooms,MAT,wear:vellaraWearSites})`
].join('\n'),{THREE,texture,atob});

// The photo and the torn paper each use one scan. Check every vertex against
// its own tile, including the gutter, and reject mirrored or upside-down ink.
function printTile({b,first,end},f,loan){
  const {uv,normal}=b.data;
  const tile=Number(uv[first*2]>.5)+(loan?0:Number(uv[first*2+1]<.5)*2);
  const [x,y,w,h]=loan?(tile?[1099,10,970,1380]:[8,19,1040,1362]):
    [(tile%2)*768,tile<2?512:0,768,512];
  const margin=loan?2.99:7;
  const cols=loan?13:9;
  assert.equal(end-first,cols*(loan?17:7));
  for(let i=first;i<end;i++){
    const a=uv[2*i]*(loan?2112:1536)-x,v=uv[2*i+1]*(loan?1400:1024)-y;
    assert(a>=margin&&a<=w-margin&&v>=margin&&v<=h-margin,'UV spills into adjacent print');
    if((i-first)%cols)assert(uv[2*i]>uv[2*i-2]);
    if(i-first>=cols)assert(uv[2*i+1]<uv[2*(i-cols)+1]);
    assert(normal[i*3]*f.nx+normal[i*3+2]*f.nz>.95,'print faces into wall');
  }
  return tile;
}

function check(row,destructible,tiles,loans){
  const {room,f,u,kind,ranges,s}=row;
  const extents=new THREE.Box3(),point=new THREE.Vector3(),owners=new Set();
  let near=Infinity,far=-Infinity;
  for(const {b,first,end} of ranges){
    const {position:p,bid}=b.data;
    for(let i=first;i<end;i++){
      point.fromArray(p,i*3);
      extents.expandByPoint(point);
      owners.add(bid[i]);
      const depth=(point.x-f.cx)*f.nx+(point.z-f.cz)*f.nz;
      near=Math.min(near,depth);far=Math.max(far,depth);
    }
  }
  const {min,max}=extents;
  const supports=room.parts.filter(p=>p.role==='wall'&&p.face===f.id&&
    min.y>=p.y0&&max.y<=p.h&&
    (f.nx?min.z>=p.z0&&max.z<=p.z1:min.x>=p.x0&&max.x<=p.x1));
  assert.equal(supports.length,1,'spans a panel seam or opening in '+room.name);
  const [wall]=supports;
  const plane=f.nx?(f.nx>0?wall.x1:wall.x0):(f.nz>0?wall.z1:wall.z0);
  assert(Math.abs(plane-(f.nx?f.cx:f.cz))<1e-5,'wrong side of backing wall');
  assert.deepEqual([...owners],[destructible?wall.i+1:0],kind+' backing ID in '+room.name);
  assert(near>0&&near<.007,'floating or embedded '+kind);
  const batch=k=>ranges.find(r=>r.key===k);
  if(kind==='loan'){
    assert(near>=.00095&&near<.0012&&far>.002&&far<.0037);
    loans.push(printTile(batch('vellaraLoan'),f,true));
  }else if(kind==='landing'){
    const {panel,y,w,h,keys,covered,used,ghost}=row;
    assert(panel===wall&&f.id!==covered);
    const off=f.nx?f.cz:f.cx,axis=f.nx?'z':'x',t=f.nx?f.tz:f.tx;
    for(const point of [min,max]){
      assert(Math.abs((point[axis]-off)*t-u)<=w/2&&Math.abs(point.y-y)<=h/2,'landing envelope');
    }
    assert([...used,...s.dressing,ghost].every(p=>!p||p.f!==f||Math.abs(p.u-u)>(p.w+w)/2+.1));
    assert(s.lamps.every(l=>l.run.f!==f||Math.abs(l.run.u-u)>w/2+.2));
    if(keys){
      const tags=batch('vellaraKeyTags');
      assert(far<.154&&tags.end-tags.first===36,'missing or protruding key tags');
    }else{
      const photos=batch('vellaraAlbum');
      assert(far<.04&&photos.end-photos.first===12,'incomplete stair prints');
    }
  }else if(kind==='album'){
    assert(s.level===1&&batch('valeTimber')&&batch('metal')&&batch('plain')&&batch('wood'));
    assert(far>.043&&far<.045);
    const tile=printTile(batch('vellaraAlbum'),f,false);
    assert(s.dressing.some(d=>d.f===f&&d.u===u&&d.album===tile));
    tiles.add(tile);
  }else{
    assert(s.level===1&&batch('vellaraDuck')&&batch('metal')&&batch('wood'));
    assert(far>.18&&far<.235&&min.y>=s.floor+.46&&max.y<=s.floor+2.03);
    const free=(a,pad)=>a.f!==f||Math.abs(a.u-u)>a.w/2+.54+pad;
    assert(s.dressing.every(a=>free(a,.09))&&row.shelves.every(a=>free(a,.07)),'blocked print or shelf');
    const side=s.sides.find(side=>side.f===f);
    assert(kit.wear(room,side,s).every(a=>free(a,.05)),'buried damage');
    assert(s.lamps.every(l=>l.run.f!==f||Math.abs(l.run.u-u)>.70),'light clearance');
    const landing=room.routes[0].at(-1);
    point.set(landing.x,min.y,landing.z);
    assert(extents.distanceToPoint(point)>.89,'stair clearance');
    const clear=p=>p.x1<min.x-.07||p.x0>max.x+.07||p.z1<min.z-.07||p.z0>max.z+.07;
    assert(room.parts.every(p=>p.role==='wall'||p.y0>max.y||p.h<min.y||clear(p)),'furniture collision');
    assert(row.items.every(p=>p.level!==s.level||p.type==='rug'||p.top+.07<min.y||clear(p)),'floor clutter collision');
  }
}

// Probe the actual door batches from the front of each hanging cabinet.
// Heights are local millimetres from the flat face of the walnut stile.
function checkMount({f,u,y,d,o},meshes){
  const pose=new THREE.Euler(0,f.yaw+o.ry,o.rz,'YXZ');
  const origin=new THREE.Vector3(f.cx+f.tx*u+f.nx*d,y,f.cz+f.tz*u+f.nz*d);
  const ray=new THREE.Vector3(0,0,-1).applyEuler(pose);
  function probe(x,h,id,z){
    const eye=new THREE.Vector3(x*.001,h*.001,.04).applyEuler(pose).add(origin);
    const hit=new THREE.Raycaster(eye,ray,0,.05).intersectObjects(meshes)[0];
    assert(hit?.object===meshes[id]&&Math.abs(41.6-hit.distance*1000-z)<.02,
      'key plate or stile clearance at '+[x,h]);
  }
  probe(-16,0,0,0);     // bare stile
  probe(10,0,1,3.2);    // raised edge
  probe(5,4,1,2.65);    // recess
  probe(0,4,2,.12);     // upper opening
  probe(0,-8,2,.12);    // tapered lower opening
  for(const h of [-22,22])probe(0,h,2,3.24);
}

const current=kit.rooms.fractureVersion(0);
for(const [fracture,cascade,bedrooms] of [[],[2,1],[current,1],[current,2],[current,2,1]]){
  const X=new WebAssembly.Instance(sim).exports;
  X.sim_set_map(0);X.sim_set_mode(0);X.sim_init(1123,0,1,1,30);
  const plan=kit.rooms.install(X,{map:0,fracture,cascade,bedrooms,floorplan:kit.rooms.revision});
  const before=X.sim_checksum(),rows=kit.build(plan),tiles=new Set(),loans=[];
  for(const row of rows)check(row,plan.destructible,tiles,loans);
  const ids=kind=>Array.from(rows.filter(r=>r.kind===kind),r=>r.room.id);
  const cupboards=Array.from(rows.filter(r=>r.kind==='landing'&&r.keys),r=>r.room.id);
  if(bedrooms){
    const apartments=[4,5,...Array.from({length:16},(_,i)=>8+i)];
    assert.deepEqual(ids('album'),apartments);
    assert.deepEqual(ids('landing'),apartments);
    assert.deepEqual(cupboards,[4,9,12,17]);
    assert.equal(kit.mounts.length,4);
    const hardware=kit.hardware();
    for(const mount of kit.mounts)checkMount(mount,hardware);
    assert.deepEqual(ids('rail'),[4,5,8,10,12,14,15,18,19,21]);
    assert.deepEqual(Array.from(kit.marks,p=>p.room.id),apartments);
    for(const {room,s,covered,used,ghost,paper} of kit.marks){
      const {wall,u,y,w,h,f}=ghost;
      assert(wall.role==='wall'&&wall.face===f.id&&f.id!==covered);
      assert(y-h*.5>s.floor+s.rail&&y+h*.5<s.top);
      assert(wall.y0<=y-h*.5&&wall.h>=y+h*.5);
      for(const o of used.concat(s.dressing))if(o.f===f)
        assert(Math.abs(o.u-u)>(o.w+w)*.5,'buried old print');
      const x=f.cx+u*f.tx,z=f.cz+u*f.tz;
      const edge=f.nx?z:x,k=f.nx?'z':'x';
      assert(wall[k+'0']<edge-w/2&&wall[k+'1']>edge+w/2,room.name+' wear crosses a seam');
      // Test actual lifted vertices against shelf and coat rail projections,
      // including the unprinted backs, with all the fittings allocated.
      const face=s.sides.find(side=>side.f.id===covered).f;
      const fittings=used.concat(s.dressing).filter(o=>o.f===face);
      let lift=0;
      for(let i=0;i<paper.length;i+=3){
        const dx=paper[i]-face.cx,dz=paper[i+2]-face.cz;
        const depth=dx*face.nx+dz*face.nz;
        if(depth<.007)continue;
        lift=Math.max(lift,depth);
        const along=dx*face.tx+dz*face.tz;
        for(const o of fittings)
          assert(Math.abs(o.u-along)>o.w*.5,room.name+' wallpaper intersects a wall fitting');
      }
      assert(lift>.025,room.name+' lost the peeled edge');
    }
  }else{
    assert.equal(kit.mounts.length,0);
    assert.equal(kit.marks.length,0);
    assert.deepEqual(ids('landing'),[]);
    assert.deepEqual(ids('album'),[8,9,10,11,12,13,14,15]);
    assert.deepEqual(ids('rail'),[4,5,8,10,12,14,15,19,21]);
  }
  assert.equal(tiles.size,4);
  assert.deepEqual(loans.sort(),[0,1]);
  assert.equal(X.sim_checksum(),before);
  const {vellaraAlbum:photo,vellaraLoan:loan}=kit.MAT;
  assert(photo.roughness<.5&&loan.roughness>.75,'glass and paper finish');
  assert(photo.map.file.endsWith('/album.webp')&&loan.map.file.endsWith('/loans.webp'));
  assert.equal(loaded.length,2,'duplicate atlas during map rebuild');
  console.log('Old Town',fracture??'static','cascade',cascade??'off',
    ids('album').length,'bedside prints,',ids('landing').length-cupboards.length,'galleries,',
    cupboards.length,'key cupboards,',ids('rail').length,'coat rails and',loans.length,
    'loan posters passed native ownership, clearance and atlas checks');
}
