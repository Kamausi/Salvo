// node tools/test_scatter.cjs. Real Three.js geometry, no DOM or renderer.
'use strict';
const assert=require('node:assert/strict');
const {createHash}=require('node:crypto');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const THREE=require('../src/vendor/three-r128.js');
const source=fs.readFileSync(path.join(__dirname,'../src/environment/scatter.js'),'utf8');
const lib=vm.runInNewContext(source+'\nSalvoScatter',{THREE});
const b={x0:-.8,x1:.8,y0:0,h:1.2,z0:-.15,z1:.15};
const yaw=new THREE.Matrix4(),v=new THREE.Vector3();
function play(start,end,material=null,map){
  const scene=new THREE.Scene(),fx=lib.create(scene,map),cap=fx.stats().capacity;
  assert.equal(cap,80);
  assert.equal(scene.children.length,7);
  const storage=scene.children.map(m=>[m.instanceMatrix,m.instanceColor]);
  assert(!fx.land(b,'glass',7));
  assert(!fx.land({...b,y0:.42},'wood',7));
  assert(!fx.land({...b,z0:NaN},'metal',7));
  assert(!fx.land(b,'metal',Infinity));
  assert.equal(fx.stats().active,0);
  for(let i=start;i<end;i++){
    const x=(i%11)-5,z=(i%7)-3,w=.09+((i*71)%100)*.025,d=.14+((i*37)%100)*.02;
    const kind=material||['metal','wood','concrete'][i%3];
    assert(fx.land({x0:x,x1:x+w,z0:z,z1:z+d,y0:i%2?-.002:.018,h:1.4},kind,i*2219));
    assert.equal(fx.stats().active,Math.min(cap,i-start+1));
    for(const m of scene.children){
      assert(m.count<=m.instanceMatrix.count);
      assert.equal(m.visible,m.count>0);
    }
  }
  assert.equal(fx.stats().landed,end-start);
  const hash=createHash('sha256'),resources=new Set();
  let pieces=0,marks=0,maxTriangles=0,maxPieces=0;
  for(const [i,m] of scene.children.entries()){
    assert(m.isInstancedMesh);
    assert.equal(storage[i][0],m.instanceMatrix);
    assert.equal(storage[i][1],m.instanceColor);
    resources.add(m);resources.add(m.geometry);resources.add(m.material);
    if(m.material.map)resources.add(m.material.map);
    for(const a of [m.instanceMatrix,m.instanceColor]){
      const slice=a.array.subarray(0,m.count*a.itemSize);
      assert(slice.every(Number.isFinite));
      hash.update(slice);
    }
    if(m.material.transparent){
      marks+=m.count;
      assert(!m.material.depthWrite);
      assert(m.material.map.image.data[3]===0);
    }else{
      pieces+=m.count;
      maxPieces+=m.instanceMatrix.count;
      maxTriangles+=m.instanceMatrix.count*m.geometry.attributes.position.count/3;
    }
    const {position,normal}=m.geometry.attributes;
    assert(position.array.every(Number.isFinite)&&normal.array.every(Number.isFinite));
    for(let j=0;j<m.count;j++){
      m.getMatrixAt(j,yaw);
      let min=Infinity,max=-Infinity;
      for(let t=0;t<position.count;t++){
        v.fromBufferAttribute(position,t).applyMatrix4(yaw);
        min=Math.min(min,v.y);max=Math.max(max,v.y);
      }
      assert(Math.abs(min-.02)<1e-6,'Detached from support plane');
      assert(max<=.10,'Decorative offcut has cover height');
    }
  }
  assert.equal(fx.stats().pieces,pieces);
  assert.equal(fx.stats().marks,marks);
  assert.equal(maxPieces,48*cap);
  assert(maxTriangles<=1478*cap,'District exceeds the Ferro triangle budget');
  const batch=name=>scene.getObjectByName("Ground breakup / "+name);
  assert.equal(batch("contact").count,pieces);
  assert(marks>=pieces+2*fx.stats().active && pieces>=13*fx.stats().active);
  if(map===0){
    assert(!batch("sheet")&&!batch("trim")&&!batch("plinth"));
    const tile=batch("coppo"),channel=batch("channel");
    assert.equal(tile.count,channel.count);
    assert.equal(tile.material.metalness,0);
    for(let i=0;i<tile.count;i++){
      const tint=tile.instanceColor;
      assert(tint.getX(i)>2*tint.getY(i)&&tint.getY(i)>tint.getZ(i));
    }
    assert(batch("lath").count>=fx.stats().active);
    if(material==='wood')assert.equal(batch("lath").count,4*fx.stats().active);
    if(material==='concrete'){
      assert(tile.count>=fx.stats().active);
      assert(batch("limestone").count>=fx.stats().active);
    }
  }else{
    assert(!batch("coppo"));
    if(material==='concrete')assert.equal(batch("plinth").count,2*fx.stats().active);
    if(material==='metal')assert(batch("sheet").count>=2*fx.stats().active);
  }
  for(const r of resources)r.addEventListener('dispose',()=>assert(resources.delete(r)));
  fx.dispose();fx.dispose();
  assert.equal(resources.size,0);
  assert.equal(scene.children.length,0);
  assert(!fx.land(b,'wood',7));
  assert.equal(fx.stats().active+fx.stats().pieces+fx.stats().marks,0);
  return hash.digest('hex');
}

// Removing an old site must retire exactly the corresponding marks too.
assert.equal(play(0,300),play(220,300));
assert.equal(play(0,56),play(0,56));
const concrete=play(0,150,'concrete'),metal=play(0,150,'metal'),wood=play(0,150,'wood');
assert.equal(new Set([concrete,metal,wood]).size,3);
assert.equal(play(0,150,'metal',1),metal);
assert.equal(play(0,300,null,0),play(220,300,null,0));
assert.notEqual(play(0,150,'concrete',0),concrete);
assert.notEqual(play(0,150,'wood',0),wood);
console.log('Ferro and Vellara scatter passed 300 impacts, 80-site replacement, replay, budgets, contact, height and cleanup.');

// Isolated damage must read as the material that broke. Pane shards settle
// outside every face, with their contact stamps on the same paving course.
for(const face of ['-x','+x','-z','+z']){
  const scene=new THREE.Scene(),fx=lib.create(scene,0);
  const batch=name=>scene.getObjectByName('Ground breakup / '+name);
  const cx=face==='-x'?6.09:face==='+x'?23.91:0;
  const hx=face.endsWith('x')?.014:.7,hz=hx===.014?.7:.014;
  const pane={x0:cx-hx,x1:cx+hx,z0:-hz,z1:hz,y0:1,h:2.2,role:'glass',face};
  assert(fx.land(pane,'glass',119));
  const chips=batch('aggregate'),contact=batch('contact'),pos=chips.geometry.attributes.position;
  assert(chips.count>=24&&chips.count<=31);
  assert.equal(chips.count,contact.count);
  for(let i=0;i<chips.count;i++){
    chips.getMatrixAt(i,yaw);
    const x=Math.abs(yaw.elements[12]),y=x>6?.001:x>5.21?.01:.005;
    assert(Math.abs(yaw.elements[13]-y)<1e-6,'Detached from street');
    for(let k=0;k<pos.count;k++){
      v.fromBufferAttribute(pos,k).applyMatrix4(yaw);
      assert(v.y>=y-1e-6&&v.y<y+.01);
      assert((face.endsWith('x')?v.x-cx:v.z)*(face[0]==='+'?1:-1)>.09,'Shard inside reveal');
    }
    contact.getMatrixAt(i,yaw);
    assert(Math.abs(yaw.elements[13]-y)<1e-6);
  }
  assert(fx.land(b,'wood',47));
  assert.equal(batch('lath').count,4);
  assert(fx.land({...b,role:'wreckage'},'concrete',52));
  assert.equal(batch('coppo').count+batch('channel').count+batch('limestone').count,0);
  assert.equal(contact.count,fx.stats().pieces);
  fx.dispose();
}

// Drive an actual staged wall failure, then clear one native pile. Verify
// that retired panes land exactly once and cleared cover stays gone.
(async()=>{
  const context=vm.createContext({THREE,TextEncoder,TextDecoder,performance,console});
  const read=file=>fs.readFileSync(path.join(__dirname,'../src',file));
  const load=(file,name)=>vm.runInContext(read(file)+'\n'+name,context,{filename:file});
  const R=load('vendor/rapier.js','SALVO_RAPIER');
  await R.init();
  for(const name of ['support','crush','fragments','rubble','wreckage'])
    load('environment/'+name+'.js','void 0');
  const rooms=load('environment/floorplan.js','SalvoRooms');
  const destruction=load('environment/destruction.js','SalvoDestruction');
  const x=new WebAssembly.Instance(new WebAssembly.Module(read('assets/sim.wasm'))).exports;
  x.sim_set_map(0);x.sim_set_mode(0);x.sim_set_rules(0);x.sim_spectate(0);
  x.sim_init(1123,0,1,1,10000);
  const plan=rooms.install(x,{map:0,fracture:3,floorplan:rooms.revision,cascade:2});
  const scene=new THREE.Scene(),scatter=lib.create(scene,0),deposits=[];
  const {land}=scatter;
  let tick=0;
  scatter.land=(bounds,kind,key)=>{
    if(bounds.role)deposits.push({tick,bounds});
    return land(bounds,kind,key);
  };
  const control=destruction.create(R,x,scene,plan,1123,{scatter});
  function step(lost=[]){
    tick++;
    x.sim_clear_events();control.beforeTick();
    for(const p of lost)x.sim_sc_box_damage(p.i,x.sim_box_hp(p.i));
    x.sim_tick();control.afterTick(0);
  }
  try{
    const room=plan.rooms.get(16);
    step(room.parts.filter(p=>p.role==='wall'&&p.y0===0));
    for(let i=0;i<150;i++)step();
    const glass=deposits.filter(o=>o.bounds.role==='glass');
    assert.equal(glass.length,room.windows.length);
    assert.equal(new Set(glass.map(o=>o.bounds.i)).size,glass.length);
    assert(glass.every(o=>o.tick>20));
    const pile=control.cover()[0];
    assert(pile);
    step([pile]);
    assert(!control.cover().some(p=>p.i===pile.i));
    assert.equal(deposits.filter(o=>o.bounds.role==='wreckage'&&o.bounds.i===pile.i).length,1);
  }finally{control.dispose();}
  assert.equal(scene.children.length,0);
  console.log('Vellara windows, timber and cleared pile deposits passed');
})().catch(e=>{console.error(e);process.exitCode=1;});
