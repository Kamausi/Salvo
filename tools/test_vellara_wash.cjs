// node tools/test_vellara_wash.cjs
// Verify the blind wall, both handrail ends, the landing approach and the
// room below the first deck in the static and both destructible layouts.
'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const THREE=require('./three-classic.cjs');
const read=file=>fs.readFileSync(path.join(__dirname,'../src',file));
const sim=new WebAssembly.Module(read('assets/sim.wasm')),game=read('game.js').toString();
const part=(a,b)=>game.slice(game.indexOf(a),game.indexOf(b,game.indexOf(a)));
const env=n=>read('environment/'+n+'.js').toString();
const wash=['vellaraMajolica','ewerMarble','ewerBrass'];
const keys=wash.concat(['vellaraStone','wood','valeTimber','valeStone','metal','plaster']);
const MAT=Object.fromEntries(keys.map(k=>[k,new THREE.MeshStandardMaterial({vertexColors:true})]));
MAT.ewerBrass.envMap={shop:true};
const SHARED_MATS=new Set();
function loadSurfaceTexture(token){
  const file='assets/props/vellara/distemper.webp';
  assert.equal(token,'@@SALVO_ASSET:'+file+'@@');
  assert.equal(read(file).toString('ascii',8,12),'WEBP');
  return new THREE.Texture();
}
let paints=0;
function freightMaterial(k,w,h,paint,relief,metal,rough){
  assert.equal(k,wash[0]);
  assert(w===768&&w===h&&metal===0&&relief>0&&rough<.46);
  if(paints)return;
  const colors=new Set();
  let depth=0,sheet;
  paint({
    save(){depth++;}, restore(){assert(depth>0);depth--;}, translate(){},rotate(){},
    scale(x,y){if(depth===1)sheet=[x,y];},
    beginPath(){},arc(){},moveTo(){},quadraticCurveTo(){},fillRect(){},stroke(){},
    fill(){colors.add(this.fillStyle);},
    getImageData:()=>({data:new Uint8ClampedArray(w*h*4).fill(128)}),
    putImageData({data}){
      assert(data.some(v=>v<100)&&data.some(v=>v>132),'firing variation');
    }
  },w,h);
  assert.deepEqual(sheet,[w/512,h/512],'the glaze must line up with the spout');
  assert.equal(depth,0);assert(colors.size>=4,'missing glaze colors');
  paints++;
}
const kit=vm.runInNewContext([
  part('const COLC =','const SUN ='),part('const DUMMY =','const FLOWERS ='),
  ...['floorplan','owners','vellara-wash','room-finish'].map(env),
  `const MAPID=0,LAMPS=[],renderer={capabilities:{isWebGL2:true}};
   function build(room){
     BK=Object.fromEntries(keys.map(k=>[k,new Batch()]));
     const storey=vellaraRoomLayout(room)[0];
     ferroAssembly(room,()=>vellaraRoomStairs(room,storey,'#315261'));
     return {storey,get:k=>BK[k].mesh(MAT[k])?.geometry};
   }
   ({build,rooms:SalvoRooms})`
].join('\n'),{THREE,MAT,keys,freightMaterial,vellaraCounterMaterials(){},
  SHARED_MATS,loadSurfaceTexture,std:options=>new THREE.MeshStandardMaterial(options)});
const v=new THREE.Vector3();
for(const fracture of [undefined,2,kit.rooms.fractureVersion(0)]){
  const X=new WebAssembly.Instance(sim).exports;
  X.sim_set_map(0);X.sim_set_mode(0);X.sim_init(1123,0,1,1,30);
  const plan=kit.rooms.install(X,{map:0,fracture,cascade:fracture&&1,floorplan:kit.rooms.revision});
  const before=X.sim_checksum();
  for(const id of [12,13]){
    const room=plan.rooms.get(id),{storey,get}=kit.build(room);
    assert(get('vellaraDistemper')?.index.count,'stair return missing its distemper');
    const {f,bays}=storey.sides.find(s=>s.f.id===room.edge);
    const wall=room.parts.find(p=>p.role==='wall'&&p.face===f.id);
    assert.equal(bays.length,0,'wash wall contains an opening');
    const start=room.routes[0][0],box=new THREE.Box3(),light=MAT.ewerBrass.envMap;
    assert(light&&light===MAT.vellaraMajolica.envMap,'missing shop reflection');
    for(const key of wash){
      const geo=get(key);
      assert(geo?.index.count,'missing '+key);
      const {position:p,normal:n,bid,uv,color}=geo.attributes;
      if(plan.destructible)assert(bid.array.every(v=>v===wall.i+1),'fixture does not break with its wall');
      else assert.equal(bid,undefined,'static replay should not have removable fixtures');
      assert(uv.array.every(Number.isFinite)&&color.array.every(Number.isFinite));
      for(let i=0;i<p.count;i++){
        const s=v.fromBufferAttribute(n,i).length();
        assert(Math.abs(s-1)<.0001,'missing '+key+' normal');
        const x=p.getX(i),y=p.getY(i),z=p.getZ(i);
        const u=(x-f.cx)*f.tx+(z-f.cz)*f.tz,depth=(x-f.cx)*f.nx+(z-f.cz)*f.nz;
        if(key===wash[0]){
          assert(n.getX(i)*f.nx+n.getZ(i)*f.nz>.65,'inverted ceramic tile');
          assert(uv.getX(i)>0&&uv.getX(i)<1&&uv.getY(i)>0&&uv.getY(i)<1,'wrap across grout');
        }
        box.expandByPoint(v.set(u,y,depth));
        assert(Math.hypot(x-start.x,z-start.z)>.375,'stair route obstructed');
      }
    }
    assert(box.min.z>-.00001&&box.max.z>.21&&box.max.z<=.22);
    assert(box.max.y<storey.top-.21&&box.min.y>.94);
    assert(Math.max(Math.abs(box.max.x),Math.abs(box.min.x))<f.W/2-.3);
    const sign=Math.sign(box.min.x);
    const step=room.parts.find(p=>p.role==='step');
    const foot=Math.max(...[step.x0,step.x1].flatMap(x=>[step.z0,step.z1].map(z=>
      sign*((x-f.cx)*f.tx+(z-f.cz)*f.tz))));
    assert(Math.min(sign*box.min.x,sign*box.max.x)>foot+.25,'basin at the first riser');
    // The horizontal grip is retained directly below the basin. Check its
    // nearest point in the actual assembled stair batch, including collars.
    let high=0;
    for(const key of ['wood','metal']){
      const {position:p,bid}=get(key).attributes;
      for(let i=0;i<p.count;i++)if(!bid||bid.getX(i)===wall.i+1){
        const u=(p.getX(i)-f.cx)*f.tx+(p.getZ(i)-f.cz)*f.tz;
        if(u>=box.min.x-.1&&u<=box.max.x+.1)high=Math.max(high,p.getY(i));
      }
    }
    assert(high>.91&&high<box.min.y-.03,'handrail missing or intersecting bowl');
    console.log('Well Street',id,'revision',fracture??'static','wall',wall.i,'rail gap',
      Math.round(1000*(box.min.y-high)),'mm, projection',Math.round(1000*box.max.z),'mm');
  }
  assert.equal(X.sim_checksum(),before);
}
assert.equal(paints,1);
assert(SHARED_MATS.has(MAT.vellaraDistemper));
assert.equal(SHARED_MATS.size,1,'reloaded the stair finish between rooms');
