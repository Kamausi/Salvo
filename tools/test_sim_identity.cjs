// Test the actual welcome / input replay guards, including older protocol-2 hosts.
'use strict';
const {readFileSync:read}=require('node:fs');
const assert=require('node:assert/strict');
const {createHash}=require('node:crypto');
const {runInNewContext:run}=require('node:vm');
const code=read('src/game.js','utf8');
const sha=file=>createHash('sha256').update(read(file)).digest('hex');
const SIM_SHA256=sha('src/assets/sim.wasm');
const old=sha('versions/salvo-v52/sim.wasm');
assert.notEqual(old,SIM_SHA256);
assert(read('index.html','utf8').includes('const SIM_SHA256 = "'+SIM_SHA256+'"'));
const scope={SIM_SHA256,REPLAY_V:1,BUILD_ID:'current',SERVER_CLS:{},
  atob,SalvoAppearance:{recording:()=>null},SalvoCapture:{MAX_FILE:1024},
  VOTE:{},NET_PROTO:2,$:()=>null,MAPS:Array(8),MODE_INFO:Array(27)};
const extract=(start,end)=>{
  const first=code.indexOf(start), last=code.indexOf(end,first);
  assert(first>=0 && last>first,start);
  return code.slice(first,last);
};
const {parseServerReplay,netWelcome}=run(
  extract('const replayRunsLocally','function packReplay')+
  extract('function netWelcome(j)','  const resumed =')+'return true;}\n({parseServerReplay,netWelcome})',scope);
const hdr={map:0,mode:0,seed:100,team:4,diff:1,lim:60,time:300};
function welcome(changes,fields={},accept=false){
  const calls=[];
  scope.NET={want:true,ws:{close:code=>calls.push(code)}};
  scope.netStatus=(message,bad)=>calls.push([message,bad]);
  const success=netWelcome({proto:2,hdr:{...hdr,...changes},ne:8,slot:0,...fields});
  if(accept){
    assert.equal(success,true);
    assert.equal(scope.NET.want,true);
    assert.deepEqual(calls,[]);
  }else{
    assert(!success);
    assert.equal(scope.NET.want,false);
    assert(scope.NET.kicked);
    assert.deepEqual(calls,[[scope.NET.kicked,true],4002]);
  }
}
welcome({}, {}, true);
welcome({simSha256:SIM_SHA256},{},true);
welcome({mode:15},{fortificationStateVersion:1,holdRoleStateVersion:1},true);
welcome({rules:48},{coverStateVersion:1,weaponStateVersion:1,combatStateVersion:1},true);
for(const changes of [{team:0},{map:7},{mode:15},{rules:16},{rules:32},{rules:64},{time:'5'},
  {script:'legacy'},{script:1},{simSha256:old},{pier:1},{floorplan:3}])welcome(changes);
for(const fields of [{ne:33},{slot:8},{proto:1},{appearanceVersion:2}])welcome({},fields);
welcome({mode:15},{fortificationStateVersion:1});
const replay=(changes,fields={})=>parseServerReplay({
  kind:'server',v:1,hdr:{...hdr,...changes},ops:'',opSize:26,n:3,...fields},0);
assert.equal(replay({simSha256:SIM_SHA256}).hdr.build,'current');
assert.equal(replay({}).hdr.build,null);
assert.throws(()=>replay({simSha256:old}),/simulation/);
assert.throws(()=>replay({build:'8w37p2'}),/simulation/);
assert.throws(()=>replay({map:7}),/local layout/);
assert.throws(()=>replay({map:-1}),/Unknown server map/);
assert.throws(()=>replay({scripted:true}),/backend/);
assert.throws(()=>replay({},{ops:'AA=='}),/Incomplete/);
console.log('Simulation identity, replay provenance, rejected joins and optional host capabilities passed.');
