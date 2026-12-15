// Exercise the tower mechanism through the room dressing entry point.
// node tools/test_vellara_clock.cjs
'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const THREE=require('./three-classic.cjs');
const read=name=>fs.readFileSync(path.join(__dirname,'../src',name),'utf8');
const source=read('environment/vellara-patterns.js')+'\n'+read('environment/vellara-furnishings.js');
const game=read('game.js');
const jsLine=s=>game.split('\n').find(line=>line.startsWith(s));
const MAT={metal:{}};
function freightMaterial(key,w,h,draw,relief,metalness,roughness){
  if(key==='vellaraBellPaper'||key==='vellaraTidePaper')return; // Atlas checks live in test_vellara_galleries.
  if(MAT[key])return;
  assert(relief>0&&metalness>.4&&roughness<.5);
  const canvas={createImageData:()=>({data:new Uint8ClampedArray(w*h*4)}),
    putImageData:({data})=>{MAT[key]=data;},fillRect(){}};
  draw(canvas,w,h);
  let lo=255,hi=0;
  for(let i=0;i<MAT[key].length;i+=4){lo=Math.min(lo,MAT[key][i]);hi=Math.max(hi,MAT[key][i]);}
  assert(hi-lo>75,'missing metal patina');
}
const face={W:3.64},room={name:'Tower',id:24,parts:[]};
const floor=3,base=floor+1.01;
let owner=0,bounds,gears;
function placement(x,y,z,o={}){
  const {rx=0,ry=0,rz=0,sx=1,sy=1,sz=1}=o;
  const m=new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx,ry,rz,'YXZ'));
  return m.scale(new THREE.Vector3(sx,sy,sz)).setPosition(x,y,z);
}
function mesh(mat,g,f,x,y,z,c,o){
  assert.equal(owner,24,'attachment lost its supporting wall');
  assert.equal(f,face);
  const m=placement(x,y-base,z,o);
  const {position,normal}=g.attributes,v=new THREE.Vector3();
  assert(g.attributes.uv.array.every(Number.isFinite),'invalid material projection');
  for(let i=0;i<position.count;i++)bounds.expandByPoint(v.fromBufferAttribute(position,i).applyMatrix4(m));
  const light=g.userData.roomRadiance;
  if(!light)return;
  assert.equal(light.length,position.count*3);
  assert(light.every(v=>Number.isFinite(v)&&v>0));
  for(let i=0;i<normal.count;i++)
    assert(Math.abs(v.fromBufferAttribute(normal,i).length()-1)<.0001,'invalid rim normal');
  // The first chamfer joins the back face to the outer tooth profile.
  const points=[];
  for(let i=1;i<position.count/7;i+=2)
    points.push(new THREE.Vector3().fromBufferAttribute(position,i).applyMatrix4(m));
  gears.push(points);
}
const dress=vm.runInNewContext(jsLine('function rng32(')+'\n'+source+'\n;vellaraFurnishings',{
  THREE,MAPID:0,VELLARA_PRINTS:Array(7).fill(['Shop']).concat([['Tower']]),
  freightMaterial,MAT,mixHex:a=>a,fpoint:(f,u,z)=>[u,z],
  FerroOwners:{
    at:(x,y,z)=>x===0&&y===floor+1.61&&z<0?24:0,
    withId:(id,fn)=>{owner=id;try{fn();}finally{owner=0;}}
  },
  fput:mesh,
  fbox:(m,f,x,y,z,w,h,d,c,o)=>mesh(m,new THREE.BoxGeometry(w,h,d),f,x,y,z,c,o)
});
const turn=(a,b,c)=>Math.sign((b.x-a.x)*(c.y-a.y)-(b.y-a.y)*(c.x-a.x));
// Both towers share the same clear widths. Include the upper clamp too.
for(const [level,w] of [[0,1.252],[1,1.237],[2,1.463],[2,1.74]]){
  bounds=new THREE.Box3();gears=[];
  dress(room,{door:'#876543'},[{
    level,floor,top:floor+2.4,runs:[{f:face,a:-w/2,z:w/2}],lamps:[],dressing:[]
  }]);
  const {min,max}=bounds;
  assert(Math.abs(min.y+1.01-(level?0:.017))<.0001,'trestle does not sit on finished floor');
  assert(min.x>=-w/2&&max.x<=w/2&&max.y<=2.4-1.01-.19,'clock extends beyond the bay');
  assert(min.z>=0&&max.z<=.18,'clock extends into the stair lane');
  assert.equal(gears.length,2);
  const [left,right]=gears;
  assert(Math.max(...left.map(p=>p.x))>Math.min(...right.map(p=>p.x)),'gear teeth no longer mesh');
  for(let i=0;i<left.length;i++){
    const a=left[i],b=left[(i+1)%left.length];
    for(let j=0;j<right.length;j++){
      const c=right[j],d=right[(j+1)%right.length];
      assert(!(turn(a,b,c)*turn(a,b,d)<0&&turn(c,d,a)*turn(c,d,b)<0),'gear teeth intersect');
    }
  }
}

// Exercise actual storey heights, signs, sconces, window surrounds and
// destructible wall IDs too. The mock entry point above stresses low ceilings.
const {rooms,inspect,lancets}=vm.runInNewContext([
  jsLine('function rng32('),jsLine('const fpoint ='),jsLine('function face(id,'),jsLine('const hash3 ='),
  game.slice(game.indexOf('function facesOf('),game.indexOf('function fbox(')),
  ...['floorplan','owners','vellara-patterns','room-finish','vellara-gallery','vellara-keepsakes','vellara-bellboard',
      'vellara-tides','vellara-coil','vellara-furnishings','landmarks'].map(n=>read('environment/'+n+'.js')),
  `let CUR_BID=0,collect=null;
   function vellaraOak(){}
   function fput(m,g,f,x,y,z,c,o){
     if(collect&&f.id!=='lintel')collect(CUR_BID,g,f,x,y,z,o);
   }
   function fbox(m,f,x,y,z,w,h,d,c,o){
     fput(m,new THREE.BoxGeometry(w,h,d),f,x,y,z,c,o);
   }
   function inspect(room,visit){
     ferroAssembly(room,()=>{
       for(const floor of vellaraRoomLayout(room)){
         vellaraRoomGallery(floor,7,room);
         collect=(...args)=>visit(floor,...args);
         vellaraFurnishings(room,{door:'#765432'},[floor]);
         collect=null;
       }
     });
   }
   function lancets(room,visit){
     MAT.rivieraDial={}; // Skip DOM painting of the clock dial.
     ferroAssembly(room,()=>{
       collect=visit;
       for(const f of facesOf(room.box)){
         f.openings=room.windows.filter(w=>w.face===f.id);
         towerFace(f,room.box,{});
       }
       collect=null;
     });
   }
   ({rooms:SalvoRooms,inspect,lancets})`
].join('\n'),{THREE,MAPID:0,MAT,LAMPS:[],freightMaterial,mixHex:a=>a});
const sim=new WebAssembly.Module(fs.readFileSync(path.join(__dirname,'../src/assets/sim.wasm')));
const X=new WebAssembly.Instance(sim).exports;
X.sim_set_map(0);X.sim_set_mode(0);X.sim_init(1123,0,1,1,30);
const plan=rooms.install(X,{map:0,fracture:rooms.fractureVersion(0),floorplan:rooms.revision});
for(const id of [24,25]){
  const tower=plan.rooms.get(id),seen=new Set(),teeth=[[],[],[]];
  inspect(tower,({level,sides,floor,top},bid,g,f,x,y,z,o)=>{
    seen.add(level);
    const piece=tower.parts.find(p=>p.i+1===bid);
    assert(piece&&piece.role==='wall'&&piece.face===f.id,'incorrect clock support after fracture');
    const m=placement(x,y,z,o),box=new THREE.Box3().setFromBufferAttribute(g.attributes.position).applyMatrix4(m);
    const {min,max}=box;
    assert(min.y>=floor-.0001&&max.y<=top-.19&&min.z>=0&&max.z<=.18,'exposed gear or pull');
    const {bays}=sides.find(side=>side.f===f);
    for(const b of bays)
      assert(min.x>=b.u+b.width/2+.1||max.x<=b.u-b.width/2-.1,'clock obstructs a door or window');
    if(g.userData.roomRadiance)teeth[level].push(g.attributes.position.count/(7*2*8));
  });
  assert.equal(seen.size,3);
  assert.deepEqual(teeth,[[42,22],[44,20],[36,28]],'landings lost their distinct gear ratios');
  const vents=new Map();
  lancets(tower,(bid,g,f,x,y,z,o)=>{
    if(!bid)return; // Other trim uses geometric ownership in Batch.add.
    const key=f.id+':'+Math.sign(x);
    const v=vents.get(key)??{bid,blades:0};
    vents.set(key,v);
    assert.equal(v.bid,bid,'lancet hardware detached from its cassette');
    const piece=tower.parts.find(p=>p.i+1===bid);
    assert(piece?.role==='wall'&&piece.face===f.id,'lancet must follow its own pier');
    const m=placement(x,y,z,o),box=new THREE.Box3().setFromBufferAttribute(g.attributes.position).applyMatrix4(m);
    const {min,max}=box;
    assert(min.y>=3.689&&max.y<4.88&&min.z>=-.003&&max.z<.14,'lancet outside arch');
    for(const b of f.openings)
      assert(min.x>=b.u+b.width/2+.1||max.x<=b.u-b.width/2-.1,'lancet obstructs a lookout');
    if(g.userData.hearthLight){
      v.blades++;
      assert(max.z-min.z>.04&&max.y-min.y>.86,'missing relief on timber vent');
    }
    // The static bake already sees the backing. Surface trim belongs to
    // the live pass, under export_lighting.js's triangle area threshold.
    const p=g.attributes.position,tri=new THREE.Triangle();
    for(let i=0;i<g.index.count;i+=3){
      [tri.a,tri.b,tri.c].forEach((a,j)=>a.fromBufferAttribute(p,g.index.getX(i+j)).applyMatrix4(m));
      assert((2*tri.getArea())**2<.007,'lancet changes baked irradiance');
    }
  });
  assert.equal(vents.size,8);
  for(const v of vents.values())assert.equal(v.blades,1);
}
console.log('Vellara both towers, all levels: wall IDs, openings, clearance, patina, normals and gear profiles passed');
