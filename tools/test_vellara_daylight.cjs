// Exercise the real Classic map, Wasm movement layout, light atlas and Rust kernel.
'use strict';
const fs=require('node:fs'), path=require('node:path'), vm=require('node:vm');
const assert=require('node:assert/strict');
const THREE=require('./three-classic.cjs');
const read=file=>fs.readFileSync(path.join(__dirname,'../src',file));
const source=file=>read(file).toString()
  .replace(/@@SALVO_INCLUDE:([^@]+)@@/g,(_,name)=>source(name))
  .replace(/@@SALVO_ASSET:([^@]+)@@/g,(_,name)=>read(name).toString('base64'));
const sim=new WebAssembly.Module(read('assets/sim.wasm'));
const rooms=vm.runInNewContext(source('environment/floorplan.js')+'\nSalvoRooms');
const original=Buffer.concat(['vellara.rgba','vellara-towers.rgba'].map(n=>read('assets/environment/lighting/'+n)));
const alt=n=>read('assets/environment/lighting/daylight/'+n+'.rgba');
const roof=alt('roof'),open=alt('open');

function load(mode,weather,adapter){
  const x=new WebAssembly.Instance(sim).exports;
  x.sim_set_map(0);x.sim_set_mode(mode);x.sim_set_rules(0);x.sim_spectate(0);
  x.sim_init(1123,0,1,1,10000);x.sim_set_time_limit(0);x.sim_set_view(0);
  const plan=rooms.install(x,{map:0,fracture:rooms.fractureVersion(0),floorplan:rooms.revision});
  const code=source('environment/indirect.js')+'\n'+source('environment/daylight/sky.js');
  const {field,sky}=vm.runInNewContext(code+'\n({field:indirectField,sky:vellaraDaylight})',
    {THREE,SHARED_TEX:new Set(),atob,Uint8Array,Uint32Array,console,WebAssembly});
  field.load(0,x.sim_half(),weather);
  const texture=field.uniforms.uIndirectLight.value,pixels=Buffer.from(texture.image.data.buffer);
  assert.deepEqual(pixels,original);
  const session=sky.attach(plan,x.sim_half(),field,adapter);
  return {plan,session,pixels,field,texture};
}

// Invert the real packing rather than consulting the solver's receiver list.
function where(i){
  if(i<16384)return [(i%128+.5)*60/128-30,0,((i>>7)+.5)*60/128-30];
  if(i<24576)return [(i%32+.5)*60/32-30,.5+((i>>5)%4)*1.7,(((i>>7)%32)+.5)*60/32-30];
  return [-1.575+(i%8)*.45,6.62+((i>>3)%8)*.35,((i>>6)%2?-21.575:18.425)+((i>>7)%8)*.45];
}

function checkLot(bytes,room,endpoint){
  let changed=0,gallery=0;
  const {box:b,ceiling,thickness:t}=room;
  for(let i=0;i<bytes.length;i+=4){
    const [x,y,z]=where(i/4);
    const inside=x>=b.x0+t&&x<b.x1-t&&z>=b.z0+t&&z<b.z1-t&&y<ceiling&&y>=b.y0;
    assert.equal(bytes[i+3],original[i+3],'probe validity must never change');
    const main=i-(i>=128*200*4?4096:i>=128*192*4?0:i>=128*160*4?16384:0);
    const target=inside&&original[main+3]&&endpoint[main+3]?endpoint:original;
    if(bytes.readUInt32LE(i)!==original.readUInt32LE(i)){
      assert(inside,'light leaked through a shared wall');
      if(i>=128*192*4)gallery++;
      changed++;
    }
    for(let k=0;k<3;k++)assert.equal(bytes[i+k],target[i+k],room.name+' at '+[x,y,z]);
  }
  assert(changed>0,room.name);
  if(room.id>=24)assert(gallery>0,'gallery did not change');
  return changed;
}

function allLots(mode,weather){
  const {plan,session,pixels,texture}=load(mode,weather);
  let deltas=0,partial=0;
  assert.equal(plan.rooms.size,22);
  for(const room of plan.rooms.values()){
    const top=room.roofs[0].i;
    const decks=room.parts.filter(p=>p.role==='floor'||p.role==='landing').map(p=>p.i);
    const before=texture.version;
    session.changed(new Set(decks));
    assert.equal(texture.version,before);
    session.changed(new Set([top]));
    deltas+=checkLot(pixels,room,roof);
    const after=texture.version;
    session.changed(new Set([top,room.parts.find(p=>p.role==='wall').i]));
    assert.equal(texture.version,after);
    const a=Buffer.from(pixels);
    if(decks.length){
      session.changed(new Set([top,...decks]));
      checkLot(pixels,room,open);
      const b=Buffer.from(pixels);
      for(const id of decks){
        session.changed(new Set([top,id]));
        // Above the main deck, the last narrow strip must only contribute
        // its share of the bounce. These probes can already see the sky.
        if(room.id===11){
          const panels=room.parts.filter(p=>decks.includes(p.i));
          const area=p=>(p.x1-p.x0)*(p.z1-p.z0);
          const weight=area(panels.find(p=>p.i===id))/panels.reduce((v,p)=>v+area(p),0);
          let checks=0;
          for(let j=16384;j<20480;j++){
            if(where(j)[1]<room.levels[1])continue;
            const i=j*4+1;
            if(a[i]===b[i])continue;
            assert.equal(pixels[i],Math.round(a[i]+weight*(b[i]-a[i])));
            checks++;
          }
          assert(checks>0);
        }
        for(let i=0;i<pixels.length;i++){
          const v=pixels[i];
          assert(v>=Math.min(a[i],b[i])&&v<=Math.max(a[i],b[i]),'interpolation overshoot');
          partial+=+(v!==a[i]&&v!==b[i]);
        }
      }
    }
    session.changed(new Set());
    assert.deepEqual(pixels,original);
  }
  assert(partial>0);
  const tops=[...plan.rooms.values()].map(r=>r.roofs[0].i);
  session.changed(new Set(tops));
  assert.equal(session.stats().rooms,22);
  session.dispose();
  assert.deepEqual(pixels,original);
  session.changed(new Set(tops));
  assert.deepEqual(pixels,original);
  console.log('Vellara mode',mode,'weather',weather,'changed texels',deltas,'intermediate channels',partial);
}

async function pendingGPU(){
  // Substitute only the transport. Defer completion across a repair, a
  // second room change, a device failure and a map switch.
  const jobs=[];
  const gpu={dispose(){},run(points){return new Promise((resolve,reject)=>{
    jobs.push({done(){resolve(new Uint32Array(points.length/8));},reject});
  });}};
  const code=source('environment/daylight/sky.js').replace('requested=vellaraLightGPU(gpu,shader)','requested=Promise.resolve(gpu)');
  const sky=vm.runInNewContext(code+'\nvellaraDaylight',{atob,Uint8Array,Uint32Array,WebAssembly});
  const {plan,field,pixels}=load(0,0);
  const session=sky.attach(plan,30,field,gpu);
  const room=plan.rooms.get(11),id=room.roofs[0].i;
  const floors=room.parts.filter(p=>p.role==='floor').map(p=>p.i);
  const missing=i=>new Set([id,floors[i]]);
  session.changed(new Set([id]));
  await session.idle();
  session.changed(missing(0));
  session.changed(new Set());
  jobs.shift().done();
  await session.idle();
  assert.deepEqual(pixels,original);
  session.changed(missing(0));
  session.changed(missing(1));
  const native=load(0,0);
  native.session.changed(missing(1));
  jobs.pop().reject(Error('device lost'));
  jobs.pop().done();
  await session.idle();
  assert.deepEqual(pixels,native.pixels);
  assert.equal(session.stats().cpuJobs,1);
  session.dispose();
  const other=sky.attach(plan,30,field,gpu);
  other.changed(new Set([id]));
  await other.idle();
  other.changed(missing(0));
  other.dispose();
  field.load(1,40,0);
  const next=Buffer.from(pixels);
  jobs.shift().done();
  await other.idle();
  assert.deepEqual(next,pixels);
  assert.equal(sky.attach(plan,30,field,gpu),null);
  console.log('Sky jobs respect repairs, moving floors, device loss and map switches');
}

allLots(0,0);
allLots(15,1);
pendingGPU().catch(e=>{console.error(e);process.exitCode=1;});
