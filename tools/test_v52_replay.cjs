'use strict';
// Generate small synthetic logs with the archived simulation. Nothing here
// depends on saved user data, a server executable, a browser, or a network.
const assert = require('node:assert/strict');
const {createHash} = require('node:crypto');
const {mkdirSync,readFileSync,writeFileSync} = require('node:fs');
const {join} = require('node:path');
const {runInNewContext} = require('node:vm');
const root = join(__dirname,'..');
const read = file => readFileSync(join(root,file));
const wasm = read('versions/salvo-v52/sim.wasm');
const simulation = new WebAssembly.Module(wasm);
const cls={primary:0,secondary:4,att0:0,att1:0,perks:0,lethal:1,stims:0,lethalType:0,tactType:0,fu:-1};
const hash=bytes=>createHash('sha256').update(bytes).digest('hex');

const outputs=new WeakMap();
function sample(server,mode,n=1200) {
  const X=new WebAssembly.Instance(simulation).exports;
  const map=mode===10?4:mode===11?6:mode===13?1:mode%7;
  const time=[5,13,14,15].includes(mode)?0:600;
  const hdr={v:1,seed:0x6f0a019b,team:4,diff:1,lim:30,map,mode,wpn:0,spect:0,time,rules:0,at:1700000000000};
  const slot=server?1:0, interval=server?60:600;
  const record={hdr,n,sums:[],end:0};
  const id='Fixture only';
  if(server)Object.assign(record,{v:1,kind:'server',match:1,opSize:28,sumEvery:interval,names:{1:id},nameLog:[[0,1,id]],saveLog:[],view:slot});
  else Object.assign(hdr,{build:'8w37p2',cls:{...cls},script:'',weather:0,name:id});
  X.sim_set_loadout(0);
  X.sim_set_class(0,4,0,0,0,1,0);
  X.sim_set_gear(0,0,-1);
  X.sim_set_map(map);
  X.sim_set_mode(mode);
  X.sim_spectate(0);
  X.sim_set_rules(0);
  X.sim_init(hdr.seed,3,4,hdr.diff,hdr.lim);
  X.sim_spectate(0);
  X.sim_set_time_limit(time);
  const ops=[];
  function op(t,kind,values){
    const b=Buffer.alloc(28);
    b.writeUInt32LE(t);
    b[4]=kind;b[5]=slot;
    values.forEach((x,i)=>b.writeInt16LE(x,6+i*2));
    ops.push(b);
  }
  if(server){
    X.sim_set_human(0,0,...Object.values(cls));
    X.sim_set_human(slot,1,...Object.values(cls));
    op(0,2,Object.values(cls));
    X.sim_set_rewind(slot,6);
    op(0,4,[6]);
  }
  const data=Buffer.alloc(14*n), events=[];
  for(let i=0;i<n;i++){
    // The first hundred ticks include a held stance, followed by walking.
    const x=i<100?0:i%240<120?5000:-5000;
    const z=i<100?0:-22000;
    const crouch=i<100?1:0;
    const fields=[x,z,0,0,-32767,crouch*32,0];
    if(server)op(i,1,fields);
    else fields.forEach((v,k)=>data.writeInt16LE(v,i*14+k*2));
    X.sim_input2_e(slot,crouch,0,0,0,0);
    X.sim_input_e(slot,x/32767,z/32767,0,0,0,0,0,0,0,-1);
    X.sim_tick();
    if((i+1)%interval===0)record.sums.push(X.sim_checksum()>>>0);
    const count=server ? X.sim_view_events(slot) : X.sim_event_count();
    if(count)events.push(Buffer.from(new Uint8Array(X.memory.buffer,
      server ? X.sim_events_view() : X.sim_events(),count*32)));
    X.sim_clear_events();
  }
  record.end=X.sim_checksum()>>>0;
  if(server)record.ops=Buffer.concat(ops).toString('base64');
  else{record.d=data.toString('base64');record.marks=[]}
  // Independently assemble the expected final state in browser block order.
  X.sim_set_view(slot);
  const F=new Float32Array(X.memory.buffer);
  const floats=(pointer,n)=>F.slice(pointer/4,pointer/4+n);
  const flags=floats(X.sim_flags(),4*X.sim_flag_count());
  const final=new Float32Array([
    ...floats(X.sim_state(),40),...floats(X.sim_ks(),24),
    ...flags,...Array(20-flags.length).fill(0),...floats(X.sim_mode(),32),
    ...floats(X.sim_tags(),128),...floats(X.sim_nades(),144),...floats(X.sim_zones(),72),
    ...floats(X.sim_ents(),24*X.sim_ent_count()),...floats(X.sim_vehicles(),8*X.sim_vehicle_count())
  ]);
  outputs.set(record,{frame:hash(Buffer.from(final.buffer)),events:hash(Buffer.concat(events))});
  return record;
}

const local=sample(false,0), server=sample(true,1);
if(process.argv[2]==='--fixtures'){
  const dir=process.argv[3];
  assert(dir,'Provide an output directory for synthetic files');
  mkdirSync(dir,{recursive:true});
  for(const [key,record] of Object.entries({local,server})){
    writeFileSync(join(dir,key+'.json'),JSON.stringify(record));
  }
  console.log('Wrote synthetic v52 local.json and server.json');
  process.exit(0);
}

require('../src/replay/v52.js');
const importer=globalThis.SalvoV52;
assert.equal(hash(wasm),importer.sha256);
let id=2166136261;
const encoded=wasm.toString('base64');
for(let i=0;i<encoded.length;i+=7)id=Math.imul(id^encoded.charCodeAt(i),16777619);
assert.equal((id>>>0).toString(36),importer.build);

// Fixed v52 references catch accidental changes to either synthetic input stream.
assert.deepEqual([local.sums[0],local.end],[2087800904,2313796975]);
assert.deepEqual([server.sums[0],server.end],[257408397,4049721597]);

const game=read('src/game.js').toString();
function section(from,to){
  const i=game.indexOf(from), j=game.indexOf(to,i);
  assert(i>=0 && j>i,'Missing client section '+from);
  return game.slice(i,j);
}
const parse=runInNewContext([
  section('const SalvoAppearance =','if(typeof module'),
  section('const SERVER_CLS =','function packReplay('),
  'parseServerReplay'
].join('\n'),{atob,REPLAY_V:1,BUILD_ID:'current',SIM_SHA256:'current'});

function testRecord(source){
  const serialized=JSON.stringify(source);
  const out=importer.convert(source,wasm);
  const text=JSON.stringify(out);
  assert.equal(JSON.stringify(source),serialized,'Original data changed');
  assert(!text.includes('Fixture only'));
  assert.equal(out.ops,'');
  assert.equal(out.hdr.cls,undefined);
  assert.equal(out.hdr.at,undefined);
  const {capture}=parse(text,0);
  assert.equal(capture.end,source.n);
  assert.equal(capture.truncated,false);
  assert.equal(capture.frames[0].t,0);
  assert.equal(capture.frames.at(-1).t,source.n);
  assert.equal(capture.frames.length,Math.ceil(source.n/6)+1);
  const final=capture.frames.at(-1).data;
  assert.equal(hash(Buffer.from(final.buffer)),outputs.get(source).frame,'Incorrect final frame');
  const events=Buffer.concat(capture.frames.map(f=>Buffer.from(f.events.buffer)));
  assert.equal(hash(events),outputs.get(source).events,'Lost, duplicated or reordered events');
  return text;
}

const localText=testRecord(local);
assert.equal(testRecord(local),localText,'Import was not repeatable');
testRecord(server);
for(let mode=0;mode<16;mode++){
  for(const network of [false,true]) testRecord(sample(network,mode,613));
}

function reject(source,edit,reason=/v52/i){
  const bad=structuredClone(source);
  edit(bad);
  assert.throws(()=>importer.convert(bad,wasm),reason);
}
for(const record of [local,server]){
  reject(record,r=>{r.hdr.script='forbidden'});
  reject(record,r=>{r.hdr.params={}});
  reject(record,r=>{r.hdr.buildingLayout='unknown'});
  reject(record,r=>{r.hdr.rules=8});
  reject(record,r=>{r.hdr.mode=16});
  reject(record,r=>{r.hdr.map=7});
  reject(record,r=>{r.hdr.seed=-1});
  reject(record,r=>{r.sums.pop()});
  reject(record,r=>{r.sums[0]=(r.sums[0]+1)>>>0},/checksum mismatch at tick/);
  reject(record,r=>{delete r.end});
  reject(record,r=>{r.end=(r.end+1)>>>0},/final checksum mismatch/);
  reject(record,r=>{r.n=432001});
  reject(record,r=>{r.n=432000;r.sums=Array(r.n/(r.sumEvery||600)).fill(0)},/capture budget/);
}
reject(local,r=>{r.hdr.build='other'});
reject(local,r=>{r.d=r.d.slice(4)});
reject(local,r=>{r.d=r.d+'AAAA'});
reject(local,r=>{r.d='!'+r.d.slice(1)});
reject(local,r=>{r.hdr.cls.primary=100});
reject(server,r=>{r.opSize=26});
reject(server,r=>{r.sumEvery=0});
reject(server,r=>{r.ops=r.ops.slice(4)});
reject(server,r=>{r.view=32});
reject(server,r=>{r.saveLog=[[1,0,'private']]});
reject(server,r=>{r.hdr.simSha256='other'});
for(const mutate of [
  b=>b.writeUInt32LE(5,0),
  b=>b.writeUInt32LE(0,28*50),
  b=>b.writeUInt8(5,4),
  b=>b.writeUInt8(31,5),
  b=>b.writeInt16LE(25,28+6),
  b=>b.writeInt16LE(-32768,28*2+6),
  b=>b.writeInt16LE(-1,28*2+16)
]){
  reject(server,r=>{
    const b=Buffer.from(r.ops,'base64');
    mutate(b);
    r.ops=b.toString('base64');
  });
}
assert.throws(()=>importer.convert(local,read('src/assets/sim.wasm')),/simulation/);
console.log('v52 local and server logs passed in 16 modes, including current Theater decoding, frame and event checks, and rejection tests');
