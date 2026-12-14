// Run both builders in the same Classic batches, independently of room placement.
'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const THREE=require('./three-classic.cjs');
const read=file=>fs.readFileSync(path.join(__dirname,'../src',file),'utf8');
const game=read('game.js');
const section=(a,b)=>game.slice(game.indexOf(a),game.indexOf(b,game.indexOf(a)));
const {build,rooms,paint}=vm.runInNewContext([
  // Cache Math in the test realm. Looking it up on the VM proxy for each
  // random sample would distort the cost of the full 2048² paint pass.
  'const Math=globalThis.Math;',
  section('const COLC =','const SUN ='),section('const DUMMY =','const FLOWERS ='),
  read('environment/vellara-bedstead.js'),read('environment/vellara-linen.js'),
  read('environment/vellara-bedroom.js'),read('environment/floorplan.js'),
  `({rooms:SalvoRooms,paint:vellaraBedspread,build(width,length,seed,side,owner){
    BK={};
    for(const k of ['metal','wood','plain','valeTimber','vellaraDuck','vellaraBedspread'])BK[k]=new Batch();
    const f=facesOf({x0:-12,x1:-7,z0:21,z1:27})[side];
    RND=rng32(97);
    CUR_BID=owner;
    vellaraBedstead(f,1,3.2,width,length,seed);
    const frame=Object.fromEntries(Object.entries(BK).map(([k,b])=>[k,b.count]));
    const panels=[];
    const spread=BK.vellaraBedspread,append=spread.add;
    spread.add=function(g,...rest){panels.push(g);append.call(this,g,...rest);};
    vellaraBedLinen(f,1,3.2,width,length,seed);
    return {f,BK,frame,panels,untouched:CUR_BID===owner&&RND()===rng32(97)()};
  }})`
].join('\n'),{THREE});

function review(width,length,seed,side,fabrics=new Set()){
  const owner=101+side,eps=1e-5,half=width/2;
  const {f,BK,frame,panels,untouched}=build(width,length,seed,side,owner);
  assert(untouched,'Bed changed the room owner or dressing stream');
  // Trim, foot roll and underside must meet at every point on each edge.
  assert(panels.length>1);
  for(let j=1;j<panels.length;j++){
    const cols=panels[j].parameters.widthSegments+1;
    for(const name of ['position','uv']){
      const a=panels[j-1].attributes[name],b=panels[j].attributes[name];
      const n=cols*a.itemSize;
      assert.deepEqual(a.array.slice(-n),b.array.slice(0,n),'Open seam in '+name);
    }
  }
  const {uv,color}=BK.vellaraBedspread.data;
  // All vertices of a coverlet must sample the same cut of cloth, with
  // at least 16 texels of guard space even on a wide double.
  const panel=t=>Math.floor(t*2);
  for(let i=0;i<BK.vellaraBedspread.count*2;i++){
    const q=uv[i],tile=panel(q);
    assert(tile===panel(uv[i%2])&&tile>=0&&tile<2&&Math.abs(2*q-tile-.5)<.484375,'Loom seam bleed');
  }
  assert(color.subarray(0,BK.vellaraBedspread.count*3).every(x=>x>=0&&Number.isFinite(x)));
  fabrics.add([panel(uv[0]),panel(uv[1]),Math.round(color[0]/color[1]*10)].join('/'));
  const feet=new Set(),drops=new Set(),pillows=new Set();
  let deck=0,underside=Infinity,top=1,crown;
  for(const [key,b] of Object.entries(BK)){
    if(!b.count)continue;
    const g=b.mesh(new THREE.MeshStandardMaterial()).geometry;
    const {position:p,normal:n,uv,bid}=g.attributes;
    for(const a of Object.values(g.attributes))assert(a.array.every(Number.isFinite),key);
    assert(g.index.array.every(j=>j<p.count),key+' invalid index');
    for(let i=0;i<p.count;i++){
      assert.equal(bid.getX(i),owner,key+' left its native part');
      assert(Math.abs(Math.hypot(n.getX(i),n.getY(i),n.getZ(i))-1)<eps,key+' bad normal');
      const dx=p.getX(i)-f.cx,dz=p.getZ(i)-f.cz;
      const x=dx*f.tx+dz*f.tz-1,y=p.getY(i)-3.2,z=dx*f.nx+dz*f.nz;
      assert(Math.abs(x)<half+.07+eps&&z>=-.08-eps&&z<=length+.06+eps&&y>=-eps&&y<=1.13,key+' out of bounds');
      if(i<frame[key]){
        if(y<eps)feet.add((x<0?'L':'R')+(z<length/2?'H':'F'));
        if(z>eps)deck=Math.max(deck,y);
        if(y>top){top=y;crown=key;}
      }else{
        assert(z>=-eps&&y>.08&&y<.8,key+' intersects the headboard or floor');
        if(Math.abs(x)<half-.04)underside=Math.min(underside,y);
        if(key==='vellaraDuck'){
          assert(uv.getX(i)>0&&uv.getX(i)<1&&uv.getY(i)>.225&&uv.getY(i)<1,'Luggage print on sheets');
          if(z<.48&&y>.64)pillows.add(Math.sign(x));
        }
        if(key==='vellaraBedspread'&&Math.abs(x)>half&&y<.34)drops.add(Math.sign(x));
      }
    }
  }
  assert.equal(feet.size,4);
  assert.equal(crown,seed&1?'metal':'valeTimber');
  assert(Math.abs(deck-.335)<eps&&Math.abs(underside-deck)<eps,'Mattress detached from slats');
  assert.equal(drops.size,2,'Missing side drape');
  assert(pillows.has(-1)&&pillows.has(1),'Missing pillow volume');
  return BK.vellaraDuck.count;
}
for(let side=0;side<4;side++){
  const single=review(.92,1.95,side,side);
  const double=review(1.44,2.04,side+1,side);
  assert(double>single,'Double bed lacks the second pillow');
}
// Review the actual native room spans and their matching bed seeds.
const sim=new WebAssembly.Instance(new WebAssembly.Module(fs.readFileSync(
  path.join(__dirname,'../src/assets/sim.wasm')))).exports;
sim.sim_set_map(0);sim.sim_set_mode(0);sim.sim_init(1123,0,1,1,30);
const plan=rooms.install(sim,{map:0,fracture:3,cascade:2,floorplan:rooms.revision,bedrooms:1});
const fabrics=new Set(),before=sim.sim_checksum();
let checked=0;
for(const room of plan.rooms.values()){
  const bed=room.parts.find(p=>p.role==='bed');
  if(!bed)continue;
  const seed=room.id*1609+(room.id>>1)*313;
  const side=['-x','+x','-z','+z'].indexOf(bed.face);
  review(bed.width,bed.length,seed,side,fabrics);
  checked++;
}
assert.equal(checked,18);
assert.equal(fabrics.size,6,'Lost a dyed or patterned coverlet');
assert.equal(sim.sim_checksum(),before);

// Exercise the full-size procedural painter offline, including the vertical
// canvas flip. Warp bands, checks and two-colour diamonds must stay distinct.
function atlas(){
  const ctx={
    createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4)}),
    putImageData:im=>{ctx.data=im.data;}
  };
  paint(ctx,2048,2048);
  return ctx.data;
}
const woven=atlas();
assert(Buffer.from(woven.buffer).equals(Buffer.from(atlas().buffer)),'Inconsistent cloth atlas');
const samples=[];
for(let y=0;y<2048;y+=1024)for(let x=0;x<2048;x+=1024){
  const chroma=new Set();
  for(let v=24;v<1000;v+=7)for(let u=24;u<1000;u+=7){
    const i=((y+v)*2048+x+u)*4;
    assert.equal(woven[i+3],255);
    chroma.add(Math.round((woven[i]-woven[i+2])*.2));
  }
  samples.push([...chroma].sort().join('/'));
}
assert.equal(new Set(samples).size,4,'Duplicated weave');
console.log('Vellara linen passed all 18 rooms, six finishes, both frames, four wall orientations and repeat atlas bake.');
