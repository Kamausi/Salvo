// Check the angular aperture integral and native shop layouts.
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const root=path.join(__dirname,'..');
const source=p=>fs.readFileSync(path.join(root,'src',p));
const local=source('environment/vellara-openings.js').toString();
const {build,sample,tiles,returnLight}=new Function(local+';return vellaraOpenings')();
const near=(x,y,tol=1e-9)=>assert(Math.abs(x-y)<tol,x+' vs '+y);
const face={id:'-z',cx:0,cz:0,tx:1,tz:0,nx:0,nz:1,W:8};
const door={u:0,width:2,bottom:0,top:2,door:true};
function scene({bays=[door],parts=[],items=[],removed=null,t=.18,f=face}={}){
  return build({thickness:t,parts},[{floor:0,top:3,sides:[{f,bays}]}],items,removed);
}
const read=(field,x=0,y=1,z=1,nx=0,ny=0,nz=-1)=>sample(field,x,y,z,nx,ny,nz,[]);
const dark=[0,0,0],plain=scene(),lit=read(plain);
assert(lit.every(n=>n>0&&n<1));
assert.deepEqual(read(plain,0,1,1,0,0,1),dark);
assert.deepEqual(read(plain),lit);
assert.deepEqual(read(plain,0,4),dark);
assert.deepEqual(read(plain,0,1,-1),dark);
assert.deepEqual(read(plain,2,1,.02),dark); // both edges stop the grazed ray
assert(read(scene({t:0}),2,1,.02,-1,0,0)[0]>0);
const turn=scene({f:{...face,cx:5,cz:4,nx:1,nz:0,tx:0,tz:-1}});
near(read(turn,6,1,4.35,-1,0,0)[1],read(plain,-.35)[1]);
const warm=read(plain,0,1,1,0,-1,0),cool=read(plain,0,1,1,0,1,0);
assert(warm[0]>warm[2]&&cool[2]>cool[0]);
for(const d of [.02,.82,2,8]){
  // For this centred square half of the geometric view is paving. Cancel
  // the sky spectrum and compare to the exact Lambertian rectangle integral.
  const [r,,b]=read(plain,0,1,d);
  const estimate=2*(r-.80*b)/(.27-.80*.155);
  const k=1/Math.sqrt(1+(d+.18)**2);
  const exact=4/Math.PI*k*Math.atan(k);
  near(estimate/exact,1,d<.5?.04:.005);
}
const pane={...door,door:false,i:701};
near(read(scene({bays:[pane]}))[0],lit[0]*.76);
assert.deepEqual(read(scene({bays:[pane],removed:new Set([701])})),lit);
const wall={role:'wall',face:'-z',x0:-1,x1:1,z0:-.18,z1:0,y0:0,h:2,i:12};
const step={...wall,role:'step',z0:.2,z1:.5,i:22};
const base={parts:[wall,step],bays:[]};
for(const [mask,expected] of [[[12],dark],[[22],dark],[[12,22],lit],[[],dark]])
  assert.deepEqual(read(scene({...base,removed:new Set(mask)})),expected);
const low={...step,h:1};
const blocked=scene({parts:[low]});
assert.deepEqual(read(blocked,0,1,1,0,1,0),cool);
assert.deepEqual(read(blocked,0,1,1,0,-1,0),dark);
assert.deepEqual(read(scene({items:[{...low,type:'box',base:0}]})),read(blocked));
assert.deepEqual(read(scene({parts:[{...step,z0:1.1,z1:2}]})),lit);

const game=source('game.js').toString();
const env=p=>source('environment/'+p+'.js').toString();
const common=game.split('\n').filter(l=>/^(const (hash3|fpoint) =|function rng32\()/.test(l));
const api=new Function([...common,game.slice(game.indexOf('function face('),game.indexOf('function fbox(')),
  ...['floorplan','room-finish','vellara-damage','vellara-household','vellara-plots'].map(env),
  'return {plan:SalvoRooms,layout:vellaraRoomLayout,house:vellaraHousehold,plots:vellaraDeliveryPlots};'
].join('\n'))();
const wasm=new WebAssembly.Module(source('assets/sim.wasm'));
const dirs=[[1,0,0],[-1,0,0],[0,1,0],[0,-1,0],[0,0,1],[0,0,-1]];
let count=0;
for(const mode of [0,15]){
  const sim=new WebAssembly.Instance(wasm).exports;
  sim.sim_set_map(0);sim.sim_set_mode(mode);sim.sim_set_rules(0);sim.sim_init(1123,0,1,1,10000);
  const plan=api.plan.install(sim,{map:0,floorplan:api.plan.revision,fracture:3,cascade:2,bedrooms:1});
  const checksum=sim.sim_checksum();
  for(const room of plan.rooms.values()){
    const layout=api.layout(room),{items}=api.house(room);
    const field=build(room,layout,items,null);
    for(const {kind,f} of api.plots(room,layout,items)){
      const probe=(nx,ny,nz)=>read(field,f.cx,.25,f.cz,nx,ny,nz);
      const inward=probe(f.nx,0,f.nz),rear=probe(-f.nx,0,-f.nz);
      if(process.env.VERBOSE&&mode===0)console.log(room.id,kind,inward[1].toFixed(4),rear[1].toFixed(4));
      assert(inward[1]>0,kind);
      const bounce=new Float32Array(18);
      returnLight(tiles(field,room,items),f.cx,.25,f.cz,bounce);
      assert(bounce.every(c=>Number.isFinite(c)&&c>=0&&c<.5));
      assert.deepEqual(Array.from(bounce.slice(6,9)),dark,'floor lights an upward-facing surface');
      assert(bounce[10]>0,kind+' has no return from the tiles');
      if(process.env.VERBOSE&&mode===0)console.log('  reflected',bounce[10].toFixed(5));
      for(const normal of dirs)assert(probe(...normal).every(c=>c>=0&&c<=1));
      count++;
    }
  }
  assert.equal(sim.sim_checksum(),checksum);
}
assert.equal(count,24);
{
  // A single patch to the right. A solid between the two points must cut
  // the return without affecting the camera or the direct aperture query.
  const light=boxes=>{
    const source={patches:[1,0,.1,.08,.06],y:0,r2:.04,boxes};
    const out=new Float32Array(18);
    returnLight(source,0,1,0,out);
    return out;
  };
  const v=light([]);
  near(v[0],.004/(2.04*2.04));
  assert.equal(v[0],v[9]);assert(v[1]<v[0]&&v[1]>v[2]);
  assert(v.slice(3,9).every(x=>x===0)&&v.slice(12).every(x=>x===0));
  assert(light([.4,.6,-.1,.1,0,.8]).every(x=>x===0));
  assert.deepEqual(light([.4,.6,-.1,.1,0,.28]),v);
  const lot={box:{x0:-2,x1:2,z0:0,z1:4}},top=scene();
  assert.equal(tiles(scene({bays:[]}),lot,[]),null);
  const clear=tiles(top,lot,[]),wool=tiles(top,lot,[{type:'rug',...lot.box}]);
  assert(wool.patches.length&&clear.patches.length===wool.patches.length);
  assert(wool.patches.every((x,i)=>i%5<2?x===clear.patches[i]:x<clear.patches[i]));
}
console.log('Daylight apertures, opaque solids, pane loss and all 24 shipment sites passed.');

// The actual room hook must survive rematches, replay seeks (including
// equal-size changes), shared materials, and index expansion.
const THREE=require('./three-classic.cjs');
const receivers=new Function('THREE','vellaraRoomLayout',local+'\n'+env('vellara-receivers')+
  '\nreturn vellaraReceivers')(THREE,r=>r.layout);
const group=new THREE.Group();
const wash=new THREE.MeshStandardMaterial({vertexColors:true});
wash.customProgramCacheKey=()=>"wash";
const prior=wash.customProgramCacheKey();
function trial(wallReceiver,expanded){
  const parts=[wall,{...wall,i:14,x0:2,x1:2.5}];
  const room={parts,thickness:.18,layout:[{floor:0,top:3,sides:[{f:face,bays:[]}]}]};
  const g=new THREE.BufferGeometry(),attr=a=>new THREE.Float32BufferAttribute(a,3);
  g.setAttribute('position',attr([0,1,1, 0,1,1, 0,1,1, 0,3.1,1, 0,1,1]));
  g.setAttribute('normal',attr([0,0,-1, 0,0,-1, 0,0,1, 0,0,-1, 0,0,-1]));
  g.setIndex([0,0,0, 1,2,3, 1,3,2, 4,4,4]);
  const mesh=new THREE.Mesh(expanded?g.toNonIndexed():g,wash);
  const batch={count:4,used:9};
  receivers.tag(batch,room,wallReceiver?undefined:[],1,3);
  receivers.bind(group,batch,mesh);
  const attribute=mesh.geometry.attributes.openingFlux;
  assert.equal(attribute.normalized,true);
  return attribute;
}
const cards=[trial(false,false),trial(true,false),trial(false,true),trial(true,true)];
// A wall in a shop without a single delivery span still needs the
// floor's furniture. Removing the same item must expose the aperture.
{
  const room={parts:[],thickness:.18,layout:[{floor:0,top:3,sides:[{f:face,bays:[door]}]}]};
  const batch={count:1,used:1},g=new THREE.BufferGeometry(),block=new THREE.Group();
  g.setAttribute('position',new THREE.Float32BufferAttribute([0,1,1],3));
  g.setAttribute('normal',new THREE.Float32BufferAttribute([0,0,-1],3));
  receivers.tag(batch,room,undefined,0,0);
  receivers.furnish(room,[{i:300,x0:-1,x1:1,z0:.2,z1:.71,y0:0,h:2}]);
  receivers.bind(block,batch,new THREE.Mesh(g,wash));
  const update=receivers.mount(block),attr=g.attributes.openingFlux;
  assert(attr.array.every(x=>x===0));
  update(new Set([300]));
  assert(attr.array.every(x=>x>0));
}
const light=receivers.mount(group);
const bytes=()=>cards.map(a=>Array.from(a.array));
const versions=()=>cards.map(a=>a.version);
const off=bytes(),initial=versions();
assert(off.every(row=>row.every(x=>x===0)));
light(new Set([112]));
assert.deepEqual(versions(),initial);
light(new Set([12]));
const open=bytes();
for(let j=0;j<open.length;j++){
  const row=open[j],indices=j<2?[1]:[3,6];
  row.forEach((v,i)=>assert(indices.includes(Math.floor(i/3))?v>0:v===0));
}
assert.deepEqual(open[0].slice(3,6),open[2].slice(9,12));
assert.deepEqual(open[1].slice(3,6),open[3].slice(9,12));
const version=versions();
light(new Set([12,111]));
assert.deepEqual(versions(),version);
light(new Set([14,111]));
const side=bytes();
assert(side[0][3]>0&&side[0][3]<open[0][3]);
light(new Set([12]));
assert.deepEqual(bytes(),open);
receivers.mount(group);
assert.deepEqual(bytes(),off);
assert.equal(wash.customProgramCacheKey(),prior+'|opening-flux');
const shader={...THREE.ShaderLib.standard};
wash.onBeforeCompile(shader);
assert.equal(shader.vertexShader.split('vOpeningFlux=openingFlux').length,2);
assert.match(shader.fragmentShader,/reflectedLight\.indirectDiffuse\*=1\.\+1\.38\*vOpeningFlux/);
assert.deepEqual(wash.defaultAttributeValues.openingFlux,[0,0,0]);
console.log('Shop surface updates passed for indexed and expanded geometry.');

// Replay an isolated crossing of a real Well Street glass sensor, followed
// by a structural change. No window owns a slot in native collision.
async function paneReplay(){
  const vm=require('node:vm');
  const context=vm.createContext({THREE,TextEncoder,TextDecoder,performance,console,
    fetch(){throw Error('Unexpected network request');}});
  const load=(file,name='void 0')=>vm.runInContext(source(file)+'\n'+name,context,{filename:file});
  const R=load('vendor/rapier.js','SALVO_RAPIER');
  await R.init();
  for(const name of ['support','crush','fragments','rubble','wreckage'])load('environment/'+name+'.js');
  const destruction=load('environment/destruction.js','SalvoDestruction');
  const sim=new WebAssembly.Instance(wasm).exports;
  sim.sim_set_map(0);sim.sim_set_mode(15);sim.sim_set_rules(0);sim.sim_init(1123,0,1,1,10000);
  const plan=api.plan.install(sim,{map:0,floorplan:api.plan.revision,fracture:3,cascade:2,bedrooms:1});
  const room=plan.rooms.get(13),block=new THREE.Group();
  room.layout=api.layout(room);
  const {f,bays}=room.layout[0].sides.find(s=>s.bays.some(p=>!p.door));
  const window=bays.find(p=>!p.door);
  assert(window.i>=700);
  const x=(window.x0+window.x1)*.5,y=(window.bottom+window.top)*.5,z=(window.z0+window.z1)*.5;
  const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute([x+f.nx,y,z+f.nz],3));
  g.setAttribute('normal',new THREE.Float32BufferAttribute([-f.nx,0,-f.nz],3));
  const batch={count:1,used:1};
  receivers.tag(batch,room,[],0,0);
  receivers.bind(block,batch,new THREE.Mesh(g,wash));
  const repaint=receivers.mount(block),attr=g.attributes.openingFlux;
  const initial=attr.array.slice(),updates=[],layouts=[];
  let events=0;
  const replay=Object.create(sim,{sim_event_count:{value:()=>events}});
  const scene=new THREE.Scene();
  const controller=destruction.create(R,replay,scene,plan,1123,{
    openings(ids){updates.push(new Set(ids));repaint(ids);},
    layout(ids){layouts.push(new Set(ids));}
  });
  function tick(rows){
    events=0;controller.beforeTick();
    new Float32Array(sim.memory.buffer,sim.sim_events(),rows.length*8).set(rows.flat());
    events=rows.length;controller.afterTick(0);
  }
  try{
    const crossing=[1,x+f.nx,y,z+f.nz,x-f.nx,y,z-f.nz,0];
    const checksum=sim.sim_checksum();
    tick([crossing,crossing]);
    assert.equal(controller.stats().panes,1);
    assert.equal(controller.stats().breaks,0);
    assert.equal(sim.sim_checksum(),checksum);
    assert.deepEqual(layouts,[]);
    assert.deepEqual(updates,[new Set([window.i])]);
    assert(attr.array.every((v,i)=>v>initial[i]),'Clear opening should admit more sky');
    const version=attr.version;
    tick([crossing]);
    assert.equal(attr.version,version);
    assert.equal(updates.length,1);
    const step=room.parts.find(p=>p.role==='step');
    sim.sim_sc_box_remove(step.i);
    tick([[23,step.i,3,step.x0,step.y0,step.z0,0,0]]);
    assert.equal(updates.length,2);
    assert(updates[1].has(step.i)&&updates[1].has(window.i));
    assert(layouts[0].has(step.i)&&!layouts[0].has(window.i));
    receivers.mount(block);
    assert.deepEqual(attr.array,initial);
  }finally{controller.dispose();}
  console.log('Pane-only daylight, structural changes and rematch reset passed.');
}
paneReplay().catch(error=>{console.error(error);process.exitCode=1;});
