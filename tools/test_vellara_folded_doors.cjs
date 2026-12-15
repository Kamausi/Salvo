// node tools/test_vellara_folded_doors.cjs
// Check the assembled geometry on the live Old Town collision plans.
'use strict';
const assert=require('node:assert/strict'), crypto=require('node:crypto');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const THREE=require('./three-classic.cjs');
const read=file=>fs.readFileSync(path.join(__dirname,'../src',file));
const env=name=>read('environment/'+name+'.js').toString();
const sim=new WebAssembly.Module(read('assets/sim.wasm'));
const game=read('game.js').toString();
function part(from,to){
  const i=game.indexOf(from),j=game.indexOf(to,i);
  assert(i>=0&&j>i,'Missing game section '+from);
  return game.slice(i,j);
}

const api=vm.runInNewContext([
  part('const COLC =','const SUN ='),part('const DUMMY =','const FLOWERS ='),
  ...['floorplan','owners','stairs','vellara-alloy','vellara-shutters','facades'].map(env),
  `const MAPID=0,LAMPS=[],MAT={metal:{}},SHARED_MATS=new Set(),SHARED_TEX=new Set();
   const std=options=>new THREE.MeshStandardMaterial(options);
   function loadSurfaceTexture(name,linear=false){
     const t=new THREE.Texture();
     t.name=name;
     if(!linear)t.colorSpace=THREE.SRGBColorSpace;
     return t;
   }
   vellaraAlloySurface.tile={map:new THREE.Texture(),normalMap:new THREE.Texture()};
   let HALF;
   class Probe extends Batch {
     parts=[];
     add(g,...args){
       const first=this.count;
       super.add(g,...args);
       this.parts.push({type:g.type,name:g.name,first,last:this.count});
     }
   }
   const batches=()=>new Proxy({},{get:(o,k)=>o[k]??=new Probe()});
   // Retain the actual vine anchors. Skip non-door atlas rendering.
   valeBlossom=rivieraNumber=()=>{};
   RND=()=>{throw Error('entry consumed town RNG')};
   const fold=vellaraFoldedDoor;
   let capture;
   vellaraFoldedDoor=function(...args){
     // Collect each leaf, including hardware, through the game's real Batch.add.
     const prev=BK;
     BK=batches();
     try{fold(...args);capture(CUR_BID,BK,...args);}
     finally{BK=prev;}
   };
   function run(plan,half,see){
     HALF=half;
     SOLIDS=[...plan.rooms.values()].map(r=>r.box);
     // The four strips of perimeter scenery are continuous beyond HALF.
     for(const f of facesOf({x0:-half,x1:half,z0:-half,z1:half})){
       const x=f.nx*(half+4),z=f.nz*(half+4),w=f.nx?4:half+8,d=f.nz?4:half+8;
       SOLIDS.push({x0:x-w,x1:x+w,z0:z-d,z1:z+d});
     }
     BK=batches();
     for(const room of plan.rooms.values()){
       if(room.box.h>9)continue;
       capture=(...args)=>see(room,...args);
       ferroAssembly(room,()=>{
         for(const f of facesOf(room.box)){
           if(f.W<1.6)continue;
           f.openings=room.doors.concat(room.windows).filter(d=>d.face===f.id);
           if(exposed(...fpoint(f,0,.24))){
             Batch.omit=true;
             try{valeGarden(f,room.box);}finally{Batch.omit=false;}
           }
           vellaraEntries(f,room.box,{door:'#614e39'});
         }
       });
     }
   }
   ({SalvoRooms,run,facesOf,fpoint,MAT,vellaraShutters})`
].join('\n'),{THREE});

// All native faces are axis-aligned. Extend each aperture through its whole
// wall and into the street, including its full untrimmed width and height.
function opening(room,d){
  const f=api.facesOf(room.box).find(f=>f.id===d.face);
  const bounds=new THREE.Box3();
  for(const end of [-1,1])for(const out of [-room.thickness-.12,.46]){
    const [x,z]=api.fpoint(f,d.u+end*d.width/2,out);
    bounds.expandByPoint(new THREE.Vector3(x,end<0?d.bottom??0:d.top??d.height,z));
  }
  return {name:room.id+d.face,bounds};
}

// Inspect the finished draw buffers. Express positions and normals in the
// face's orthonormal basis so the same checks apply on all four streets.
function inspect(b,f,material,key){
  const pos=[],norm=[],{position,normal,uv}=b.data;
  const project=(x,y,z)=>new THREE.Vector3(f.tx*x+f.tz*z,y,f.nx*x+f.nz*z);
  for(let i=0;i<b.count;i++){
    const j=3*i;
    pos.push(project(position[j]-f.cx,position[j+1],position[j+2]-f.cz));
    const n=project(normal[j],normal[j+1],normal[j+2]);
    assert(Math.abs(n.lengthSq()-1)<1e-5,'bad normal '+key);
    norm.push(n);
  }
  const ab=new THREE.Vector3(),ac=ab.clone(),cross=ab.clone();
  let rails=0,boards=0;
  assert(b.used>0&&b.used%3===0,'missing faces '+key);
  for(let i=0;i<b.used;i+=3){
    const a=b.indices[i],l=b.indices[i+1],r=b.indices[i+2];
    assert(pos[a]&&pos[l]&&pos[r],'invalid corner '+key);
    ab.subVectors(pos[l],pos[a]);ac.subVectors(pos[r],pos[a]);
    cross.crossVectors(ab,ac);
    const area2=cross.length();
    assert(area2>1e-9,'degenerate triangle '+key);
    cross.normalize();
    for(const j of [a,l,r])assert(cross.dot(norm[j])>.5,'reversed winding '+key);
    const u=uv[2*a],v=uv[2*a+1];
    const det=(uv[2*l]-u)*(uv[2*r+1]-v)-(uv[2*r]-u)*(uv[2*l+1]-v);
    assert(Math.abs(det)>1e-11,'zero-area UV '+key);
    if(material!=='vellaraShutter'||area2<=.02||Math.abs(cross.z)<.9999)continue;

    // Broad planed fronts exclude the narrow mouldings. The 1024 px tile
    // spans 850 mm along both axes. Its V grain follows the longer edge.
    assert(cross.z>0,'inward board '+key);
    const width=Math.max(pos[a].x,pos[l].x,pos[r].x)-Math.min(pos[a].x,pos[l].x,pos[r].x);
    const height=Math.max(pos[a].y,pos[l].y,pos[r].y)-Math.min(pos[a].y,pos[l].y,pos[r].y);
    const rail=width>height;
    if(rail)rails++;else boards++;
    for(const [j,edge] of [[l,ab],[r,ac]]){
      const du=(uv[2*j]-u)*.85,dv=(uv[2*j+1]-v)*.85;
      assert(Math.abs(du-(rail?-edge.y:edge.x))<1e-5&&Math.abs(dv-(rail?edge.x:edge.y))<1e-5,
        'grain direction or texel density '+key);
    }
  }
  if(material==='vellaraShutter')assert(rails>=6&&boards>=12,'missing rails or boards '+key);
  return {pos,parts:b.parts.map(({first,last,type,name})=>({
    first,last,type,name,box:new THREE.Box3().setFromPoints(pos.slice(first,last))
  }))};
}

function fittings(leaf,batch,f,key){
  const wood=leaf.vellaraShutter,brass=leaf.vellaraDoorBrass;
  assert(wood&&brass&&leaf.valeTimber,'incomplete door '+key);
  const ring=brass.parts.find(p=>p.type==='TorusGeometry');
  assert(ring,'missing pull '+key);
  const center=ring.box.getCenter(new THREE.Vector3());
  const screws=brass.parts.filter(p=>p.name==='slotted brass fixing');
  assert.equal(screws.length,4,'four slotted screws per keeper '+key);
  for(const p of screws){
    const span=p.box.max.z-p.box.min.z;
    assert(span>.0031&&span<.0033,'flattened head '+key);
    assert(p.box.min.z<.1884&&p.box.max.z>.189,'screw outside plate '+key);
  }
  const uv2=batch.data.uv2;
  const geometry=batch.mesh(api.MAT.vellaraShutter).geometry;
  api.vellaraShutters.bind(batch,geometry);
  const frame=geometry.getAttribute('pullPlane');
  assert.equal(frame.count,wood.pos.length);
  assert.equal(frame.array.byteLength,3*wood.pos.length,'pull data exceeds three bytes per vertex');
  for(const [i,v] of wood.pos.entries()){
    assert.equal(frame.getX(i),f.nx);
    assert.equal(frame.getY(i),f.nz);
    assert(Math.abs(frame.getZ(i)*.0005-(v.z-.2075))<.000251,
      'incorrect ring depth on a bevel or panel '+key);
    assert(Math.abs(uv2[i*2]-(v.x-center.x))<1e-5&&Math.abs(uv2[i*2+1]-v.y)<1e-5,
      'wear mask slipped relative to pull '+key);
  }

  // Conservative component bounds catch even submillimetre air gaps.
  // Start from the backing, then walk the joinery and metal contact chain.
  // The loose ring cannot support the strike beneath it.
  const attached=leaf.valeTimber.parts.slice(),loose=wood.parts.concat(brass.parts.filter(p=>p!==ring));
  for(const a of attached)for(let i=loose.length-1;i>=0;i--){
    if(a.box.intersectsBox(loose[i].box))attached.push(loose.splice(i,1)[0]);
  }
  assert.equal(loose.length,0,'floating part '+key);
  const loop=brass.pos.slice(ring.first,ring.last);
  for(const s of [-1,1]){
    assert(loop.some(v=>(v.y-center.y)*s>.03&&brass.parts.some(p=>p!==ring&&p.box.containsPoint(v))),
      'ring misses '+(s<0?'strike ':'keeper ')+key);
  }
  const front=Math.max(...wood.parts.map(p=>p.box.max.z));
  assert(loop.every(v=>v.z>front),'ring through timber '+key);
}

function test(fracture){
  const X=new WebAssembly.Instance(sim).exports;
  X.sim_set_map(0);X.sim_set_mode(0);X.sim_init(1123,0,1,1,30);
  const plan=api.SalvoRooms.install(X,{map:0,fracture,floorplan:api.SalvoRooms.revision});
  const rooms=[...plan.rooms.values()];
  const before=X.sim_checksum();
  const doors=rooms.flatMap(r=>Array.from(r.doors,d=>opening(r,d)));
  const windows=rooms.flatMap(r=>Array.from(r.windows,d=>opening(r,d)));
  assert.equal(doors.length,42);
  assert.equal(windows.length,fracture===3?28:22);
  const openings=doors.concat(windows),leaves=new Map(),sides=new Map();
  const digest=crypto.createHash('sha256');
  api.run(plan,X.sim_half(),(room,id,BK,f,side,jamb,w,h)=>{
    const name=room.id+f.id,key=name+'/'+side;
    assert(!leaves.has(key)&&Math.abs(side)===1,'invalid or duplicate leaf '+key);
    const door=room.doors.find(d=>d.face===f.id&&Math.abs(d.u+side*d.width/2-jamb)<1e-6);
    assert(door&&h===door.height,'jamb and height must match a native door '+key);
    // Identify the supporting part independently at a point inside the jamb.
    if(fracture){
      const [x,z]=api.fpoint(f,jamb+side*.07,-room.thickness/2);
      const wall=room.parts.find(p=>p.role==='wall'&&p.face===f.id&&
        p.x0<=x&&x<=p.x1&&p.z0<=z&&z<=p.z1&&p.y0<=h/2&&h/2<=p.h);
      assert(wall,'no hinge support '+key);
      assert.equal(id,wall.i+1,'wrong hinge owner '+key);
    }else assert.equal(id,0,'static door linked to a structural part');

    const bounds=new THREE.Box3(),v=new THREE.Vector3(),leaf={};
    let first=Infinity,last=-Infinity;
    for(const [mat,b] of Object.entries(BK)){
      if(!b.count)continue;
      digest.update(key+':'+mat);
      for(const [attr,data] of Object.entries(b.data)){
        const used=data.subarray(0,b.count*({uv:2,uv2:2,bid:1}[attr]??3));
        assert(used.every(Number.isFinite),'invalid '+attr+' in '+key);
        digest.update(used);
      }
      digest.update(b.indices.subarray(0,b.used));
      leaf[mat]=inspect(b,f,mat,key);
      for(let i=0;i<b.count;i++){
        assert.equal(b.data.bid[i],id,'detached hardware '+key);
        v.fromArray(b.data.position,3*i);
        bounds.expandByPoint(v);
        const out=(v.x-f.cx)*f.nx+(v.z-f.cz)*f.nz;
        const u=(v.x-f.cx)*f.tx+(v.z-f.cz)*f.tz;
        assert(out>0&&out<=.25001&&Math.abs(u)<f.W/2,'outside facade envelope '+key);
        first=Math.min(first,side*(u-jamb));
        last=Math.max(last,side*(u-jamb));
      }
    }
    fittings(leaf,BK.vellaraShutter,f,key);
    assert(first>=.02&&first<=.03&&Math.abs(last-first-w)<.01,'width or jamb clearance '+key);
    assert(bounds.min.y>=0&&bounds.max.y<=h&&bounds.max.y-bounds.min.y>=h-.1,'leaf height '+key);
    for(const o of openings)assert(!bounds.intersectsBox(o.bounds),key+' blocks '+o.name);
    for(const [other,b] of leaves)assert(!bounds.intersectsBox(b),key+' intersects '+other);
    leaves.set(key,bounds);
    sides.set(name,(sides.get(name)??0)+1);
  });
  assert.equal(X.sim_checksum(),before,'facade changed simulation state');
  // Wine Street internal connections, narrow Well Street service entries and
  // the two separate tower facades intentionally have no folded shop leaf.
  assert.deepEqual(doors.map(d=>d.name).filter(n=>!sides.has(n)),
    ['4+x','5-x','6-x','7+x','12-x','13+x','24-z','25+z']);
  assert.equal(sides.size,34);
  assert.equal(leaves.size,60);
  return {keys:[...leaves.keys()],hash:digest.digest('hex')};
}

let baseline;
for(const version of new Set([undefined,2,api.SalvoRooms.fractureVersion(0)])){
  const result=test(version);
  assert.deepEqual(test(version),result,'unstable geometry or ownership');
  baseline??=result.keys;
  assert.deepEqual(result.keys,baseline,'different folds across plans');
}
// The offline build includes both maps directly. A channel swap or
// missing grain master can leave all geometry checks green.
const recipe=JSON.parse(read('assets/props/vellara/shutter.json'));
const timber=api.MAT.vellaraShutter;
assert.equal(recipe.size,1024);
for(const [slot,file] of [['map','shutter.webp'],['normalMap','shutter-profile.webp']]){
  const path='assets/props/vellara/'+file;
  assert.equal(timber[slot].name,'@@SALVO_ASSET:'+path+'@@');
  assert.equal(timber[slot].colorSpace,slot==='map'?THREE.SRGBColorSpace:THREE.NoColorSpace);
  assert.equal(crypto.createHash('sha256').update(read(path)).digest('hex'),recipe.textures[file].sha256);
}
const shader={...THREE.ShaderLib.standard,uniforms:{}};
timber.onBeforeCompile(shader);
assert(shader.vertexShader.includes('vJoinery=uv2'));
assert(shader.fragmentShader.includes('roughnessFactor*=detail.z'));
assert(shader.fragmentShader.includes('detail.xy*255.-128.'));
assert(shader.fragmentShader.includes('vec2 loopP=vec2(x,y-1.0715)'));
assert(shader.fragmentShader.includes('length(loopP)-.036'));
assert(shader.fragmentShader.includes('diffuseColor.rgb*=1.-min(.82,occlusion)'));
assert(shader.vertexShader.includes('attribute vec3 pullPlane;'));
assert(shader.fragmentShader.includes('townPullVisibility=shutterSun('));

console.log('Vellara folded doors: 60 leaves on 34 entrances, clear openings, stable wall ownership, grain and hardware checked.');
