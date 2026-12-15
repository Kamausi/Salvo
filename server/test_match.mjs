// Real loopback clients, a built server, then Classic's browser decoder and
// Theater against a fresh instance of the exact module used by the page.
// Node 22+, after building with sh server/build.sh. SALVO_ALL_MODES=1
// samples all modes. SALVO_FULL_MATCH=1 also waits for a playlist rotation.
import assert from 'node:assert/strict';
import {spawn,spawnSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {once} from 'node:events';
import {readFileSync,readdirSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {setTimeout as delay} from 'node:timers/promises';
import {runInNewContext} from 'node:vm';

const path = name => fileURLToPath(new URL(name,import.meta.url));
const fullMatch = process.env.SALVO_FULL_MATCH==='1';
const exe = process.argv[2] || path('build/match_server');
const game = readFileSync(path('../src/game.js'),'utf8');
const wasm = readFileSync(path('../src/assets/sim.wasm'));
const simSha256 = createHash('sha256').update(wasm).digest('hex');
const moduleWasm = new WebAssembly.Module(wasm);
function section(from,to){
  const i=game.indexOf(from),j=game.indexOf(to,i);
  assert(i>=0&&j>i,'Client section missing: '+from);
  return game.slice(i,j);
}
const codec=runInNewContext(section('const SalvoNetCodec =','if(typeof module')+'\nSalvoNetCodec',{ArrayBuffer});

function verify(raw,slot,holdout,reseated=false){
  const X=new WebAssembly.Instance(moduleWasm).exports;
  const TH={i:0,op:0,paused:true,bad:false};
  const client=runInNewContext([
    section('const SalvoAppearance =','if(typeof module'),
    section('const SERVER_CLS =','function packReplay('),
    section('function applyTick(','// killcam'),
    section('function theaterTick()','function theaterSeek('),
    '({parseServerReplay,theaterTick})'
  ].join('\n'),{TH,X,atob,SIM_SHA256:simSha256,BUILD_ID:'checked',Q16:32767,REPLAY_V:1,
    simTick(){X.sim_tick();X.sim_clear_events();},toast(){}});
  const r=TH.r=client.parseServerReplay(raw,slot);
  const h=r.hdr;
  assert.equal(h.simSha256,simSha256);
  assert.equal(h.floorplan,undefined);
  assert.equal(r.sums.length,Math.floor(r.n/r.sumEvery));
  assert(r.sums.length>=2);
  assert(r.ops.some(o=>o.kind===2&&o.slot===slot&&o.v[6]===1),'Class missing');
  if(!reseated)assert(r.ops.some(o=>o.kind===1&&o.slot===slot&&o.v[0]!==0));
  if(holdout&&!reseated)assert(r.ops.some(o=>o.kind===1&&o.v[6]===43),'Support request missing');
  X.sim_set_loadout(h.wpn);
  X.sim_set_class(0,4,0,0,0,1,0);
  X.sim_set_gear(0,0,-1);
  X.sim_set_map(h.map);
  X.sim_set_mode(h.mode);
  X.sim_spectate(0);
  X.sim_set_rules(h.rules);
  X.sim_init(h.seed,h.team-1,h.team,h.diff,h.lim);
  X.sim_spectate(0);
  X.sim_set_time_limit(h.time);
  X.sim_set_human(0,0,0,4,0,0,0,1,0,0,0,-1);
  X.sim_set_view(slot);
  while(client.theaterTick())assert(!TH.bad,'Diverged at tick '+TH.i);
  assert.equal(X.sim_checksum()>>>0,r.end);
  console.log('map',h.map,'mode',h.mode,'ticks',TH.i,'checkpoints',r.sums.length,'end',r.end);
}

async function serve(args,run){
  const child=spawn(exe,['--port','0','--sum-every','30',...args],{stdio:['ignore','ignore','pipe']});
  const exit=once(child,'close');
  let log='',failure;
  const clients=[];
  child.stderr.on('data',b=>{log+=b});
  async function waitFor(ready,timeout=10000){
    for(let i=0;i<timeout;i+=20){
      if(failure)throw failure;
      assert.equal(child.exitCode,null,'Server stopped');
      if(ready())return;
      await delay(20);
    }
    throw Error('Timed out waiting for '+ready);
  }
  try{
    await waitFor(()=>log.includes('match 1:'));
    const port=log.match(/on port (\d+)/)[1];
    const get=p=>fetch('http://127.0.0.1:'+port+p,{signal:AbortSignal.timeout(3000)});
    const status=await (await get('/status')).json();
    assert.equal(status.simSha256,simSha256);
    assert.equal(status.players,0);
    async function join(hello={}){
      const ws=new WebSocket('ws://127.0.0.1:'+port);
      clients.push(ws);
      const c={ws,snaps:[]};
      ws.binaryType='arraybuffer';
      ws.onopen=()=>ws.send(JSON.stringify({t:'hello',proto:2,simSha256,name:'Test '+clients.length,
        fortificationStateVersion:1,holdRoleStateVersion:1,...hello}));
      ws.onerror=()=>{failure=Error('WebSocket error')};
      ws.onmessage=({data})=>{
        try{
          if(typeof data==='string'){
            const msg=JSON.parse(data);
            if(msg.t==='welcome'||msg.t==='kick'||msg.t==='end')c[msg.t]=msg;
          }else{
            const w=c.welcome;
            c.snaps.push(codec.decode(data,w.ne,24,33,undefined,0,0,0,
              w.fortificationStateVersion,w.holdRoleStateVersion));
          }
        }catch(e){failure=e}
      };
      await waitFor(()=>c.welcome||c.kick);
      return c;
    }
    await run({join,get,status,waitFor});
    if(failure)throw failure;
  }catch(e){
    console.error(log);
    throw e;
  }finally{
    for(const ws of clients)ws.close();
    child.kill();
    await exit;
  }
}

async function match(mode,map){
  const holdout=mode===15;
  const playersMax=holdout?2:mode===13?4:12;
  const playlist=fullMatch&&mode===0;
  const args=['--mode',String(mode),'--map',String(map),'--team',holdout?'2':'6'];
  if(playlist)args.push('--time','1','--lim','1000','--playlist','0,15');
  await serve(args,async({join,get,status,waitFor})=>{
    assert.equal(status.mode,mode);
    assert.equal(status.max,playersMax);
    assert.equal(status.map,map);
    assert((await join({simSha256:'0'.repeat(64)})).kick);
    if(holdout)assert((await join({holdRoleStateVersion:0})).kick);
    const players=[await join(),await join({cls:{stims:1}})];
    for(const {welcome:w,ws} of players){
      assert.equal(w.hdr.simSha256,simSha256);
      assert.equal(w.ne,holdout?18:playersMax);
      assert.equal(w.ranked,false);
      assert.equal(w.holdRoleStateVersion,holdout?1:undefined);
      assert.equal(w.fortificationStateVersion,holdout?1:undefined);
      assert(w.slot>=0&&w.slot<playersMax);
      ws.send(JSON.stringify({t:'ping',c:1,rtt:60}));
    }
    assert.notEqual(players[0].welcome.slot,players[1].welcome.slot);
    // Skip one sequence to verify actual acknowledgements after a gap.
    for(let seq=1;seq<=37;seq++){
      if(seq===11)continue;
      for(const {ws} of players){
        const p=Buffer.alloc(19);
        p.writeUInt8(1);p.writeUInt32LE(seq,1);
        p.writeInt16LE(9000,5);p.writeInt16LE(-32767,13);
        if(holdout&&seq===2)p.writeInt16LE(43,17);
        ws.send(p);
      }
      await delay(17);
    }
    await waitFor(()=>players.every(c=>c.snaps.some(s=>s.tick>=90&&s.ack===37)));
    for(const player of players){
      const s=player.snaps.at(-1);
      if(holdout){
        assert.equal(s.forts.length,48);
        assert.equal(s.roles.length,16);
        assert.equal(s.roles[4*player.welcome.slot],0);
        assert.equal(s.roles[4*player.welcome.slot+1],3);
      }
      assert.equal(player.snaps[0].blocks.length,7);
    }
    const raw=await (await get('/replay/current')).text();
    verify(raw,players[1].welcome.slot,holdout);
    if(playlist){
      // Optional wall-clock test of the frozen replay, vote window and reseating.
      const heartbeat=setInterval(()=>{
        for(const {ws} of players)if(ws.readyState===WebSocket.OPEN)
          ws.send(JSON.stringify({t:'ping',c:1,rtt:60}));
      },1600);
      try{
        await waitFor(()=>players.every(c=>c.end),90000);
        const replay=await (await get('/replay/1')).text();
        verify(replay,players[1].welcome.slot,false);
        assert(JSON.parse(replay).n>=3599);
        assert(await (await get('/replay/current')).text()===replay,'The finished replay must stay frozen');
        await waitFor(()=>players.every(c=>c.welcome.match===2),20000);
        for(const c of players){
          assert.equal(c.welcome.hdr.mode,15);
          assert(c.welcome.slot>=0&&c.welcome.slot<4);
          c.snaps.length=0;
        }
        await waitFor(()=>players.every(c=>c.snaps.some(s=>s.tick>=60&&s.ack===0&&s.roles.length===16)));
        assert.equal((await (await get('/status')).json()).max,4);
        verify(await (await get('/replay/current')).text(),players[1].welcome.slot,true,true);
      }finally{ clearInterval(heartbeat); }
    }
  });
}

const scripts=path('../versions/salvo-v52/server/scripts/');
for(const file of readdirSync(scripts).filter(name=>name.endsWith('.svs'))){
  const check=spawnSync(exe,['--check-script',scripts+file],{timeout:3000});
  assert.equal(check.status,0,'QuickJS could not check '+file);
}
for(const flags of [['--ranked'],['--require-auth'],['--rules','16'],['--map','7']]){
  const check=spawnSync(exe,['--port','0',...flags],{timeout:3000});
  assert.equal(check.status,2,'Unsupported flags should fail before listening: '+flags.join(' '));
}
await match(0,0);
await match(15,0);
if(process.env.SALVO_ALL_MODES==='1'){
  for(let mode=1;mode<15;mode++){
    // A spread of arena and large layouts, respecting mode restrictions.
    const map=mode===10?4:mode===11?5:mode===13?1:mode%7;
    await match(mode,map);
  }
}
await serve(['--code','LOCAL','--max','1'],async({join,get,status,waitFor})=>{
  assert.equal(status.private,true);
  assert((await join()).kick);
  const code='LOCAL';
  const first=await join({code});
  await waitFor(()=>first.snaps.length>0);
  const {slot,resume}=first.welcome;
  assert.match(resume,/^[0-9a-f]{32}$/);
  assert((await join({code})).kick);
  first.ws.close();
  await once(first.ws,'close');
  const second=await join({code,resume});
  assert.equal(second.welcome.slot,slot);
  assert.equal(second.welcome.resume,resume);
  assert.equal((await get('/replay/current')).status,403);
});
await serve(['--script',scripts+'bounty.svs'],async({join,get,waitFor})=>{
  const c=await join();
  assert.equal(c.welcome.hdr.scripted,true);
  assert.equal(c.welcome.hdr.script,undefined);
  await waitFor(()=>c.snaps.length>=3);
  assert.equal((await get('/replay/current')).status,403);
});
console.log('Classic loopback, Holdout, Theater, private resume and server-only script passed');
