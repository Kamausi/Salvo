// Offline import in a dedicated worker. Callers verify the bundled Wasm's
// SHA-256 before use. The recording supplies data only, never code or assets.
globalThis.SalvoV52 = (() => {
  'use strict';
  const build = '8w37p2';
  const sha256 = 'fe9d500181489bcb7d227675742fd16a93270f0d94000f9a72a73978ae6cccc9';
  const MAX_DATA = 48*1024*1024, MAX_TICKS = 432000, MAX_FRAMES = 72002;
  const STRIDE = 6, EVENT_BYTES = 8*4, MAX_EVENTS = 512;
  const OP = 28, INPUT = 14;
  const CLASS = ['primary','secondary','att0','att1','perks','lethal','stims','lethalType','tactType','fu'];
  const DEFAULT = [0,4,0,0,0,1,0,0,0,-1];

  function check(test,reason='Invalid or unsupported v52 recording') {
    if(!test) throw new Error(reason);
  }
  const int = (v,lo,hi) => Number.isInteger(v) && v>=lo && v<=hi;
  const word = v => int(v,0,0xffffffff);
  function keys(o,allowed) {
    check(o && typeof o==='object' && !Array.isArray(o));
    for(const k in o) check(Object.hasOwn(o,k) && allowed.includes(k));
  }
  function checkClass(c) {
    check(int(c[0],0,10) && int(c[1],0,10) && int(c[2],0,127) && int(c[3],0,127)
      && int(c[4],0,24575) && int(c[5],0,3) && int(c[6],0,2)
      && int(c[7],0,4) && int(c[8],0,4) && int(c[9],-1,3),'Invalid v52 class');
    return c;
  }
  function readHeader(record,server) {
    const h=record.hdr;
    check(h && h.v===1);
    check((h.script===undefined || (!server && h.script==='')) && h.params===undefined
      && h.saves===undefined && (!server || record.saveLog===undefined ||
      (Array.isArray(record.saveLog) && !record.saveLog.length)), 'Scripted v52 matches cannot be imported');
    const fields=['v','seed','team','diff','lim','map','mode','wpn','spect','time','rules','at'];
    keys(h,server?fields:fields.concat(['build','name','weather','cls','script']));
    check(word(h.seed) && int(h.team,1,16) && int(h.diff,0,2) && int(h.lim,1,1000)
      && int(h.map,0,6) && int(h.mode,0,15) && int(h.time,0,7200) && int(h.rules,0,7)
      && h.spect===0 && int(h.wpn,0,server?0:10)
      && (h.at===undefined || int(h.at,0,Number.MAX_SAFE_INTEGER)));
    check((h.mode!==10 && h.mode!==11 || h.map>=4) && (h.mode!==13 || h.map<4));
    if(!server) {
      check(h.build===build,'Expected a v52 local recording');
      check((h.weather===undefined || int(h.weather,0,1)) &&
        (h.name===undefined || typeof h.name==='string' && h.name.length<=64));
      keys(h.cls,CLASS);
    }
    const {seed,team,diff,lim,map,mode,time,rules}=h;
    return {v:1,seed,team,diff,lim,map,mode,time,rules,weather:h.weather||0};
  }

  // Bounded presentation metadata is discarded, including every player name.
  function validateMetadata(record,server,ne) {
    const n=record.n;
    if(server) {
      check(record.v===1 && record.opSize===OP && int(record.match,1,0x7fffffff)
        && (record.view===undefined || int(record.view,0,ne-1)));
      if(record.names!==undefined) {
        keys(record.names,Array.from({length:ne},(_,i)=>String(i)));
        for(const s of Object.values(record.names)) check(typeof s==='string' && s.length<=64);
      }
      if(record.nameLog!==undefined) {
        check(Array.isArray(record.nameLog) && record.nameLog.length<=4096);
        for(const row of record.nameLog) check(Array.isArray(row) && row.length===3
          && int(row[0],0,n) && int(row[1],0,ne-1) && typeof row[2]==='string' && row[2].length<=64);
      }
    } else if(record.marks!==undefined) {
      check(Array.isArray(record.marks) && record.marks.length<=400);
      for(const row of record.marks) check(Array.isArray(row) && row.length===2
        && int(row[0],0,n) && int(row[1],1,2));
    }
  }

  function encode(bytes) {
    let s='';
    for(let i=0;i<bytes.length;i+=8192) s+=String.fromCharCode(...bytes.subarray(i,i+8192));
    return btoa(s);
  }
  function decode(s,max) {
    check(typeof s==='string' && s.length<=Math.ceil(max/3)*4 && s.length%4===0
      && !/[^A-Za-z0-9+/=]/.test(s),'Invalid v52 input encoding');
    let bin;
    try {bin=atob(s)} catch {throw new Error('Invalid v52 input encoding')}
    check(bin.length<=max,'Oversized v52 input log');
    // atob accepts nonzero unused bits in the last quartet.
    if(s.endsWith('=')) {
      const tailLength=s.endsWith('==')?1:2;
      check(btoa(bin.slice(-tailLength))===s.slice(-4),'Invalid v52 input padding');
    }
    const b=new Uint8Array(bin.length);
    for(let i=0;i<b.length;i++) b[i]=bin.charCodeAt(i);
    return new DataView(b.buffer);
  }

  function simulation(wasm) {
    check(wasm instanceof Uint8Array && wasm.byteLength===265355,'Missing v52 simulation');
    // Match the original browser's BUILD_ID in addition to the caller's pin.
    const s=encode(wasm);
    let id=2166136261;
    for(let i=0;i<s.length;i+=7) id=Math.imul(id^s.charCodeAt(i),16777619);
    check((id>>>0).toString(36)===build,'Wrong v52 simulation');
    const module=new WebAssembly.Module(wasm);
    check(WebAssembly.Module.imports(module).length===0);
    return new WebAssembly.Instance(module).exports;
  }

  function start(X,h,wpn,c,server,view) {
    X.sim_set_loadout(wpn);
    X.sim_set_class(...c.slice(0,7));
    X.sim_set_gear(...c.slice(7));
    X.sim_set_map(h.map);
    X.sim_set_mode(h.mode);
    X.sim_spectate(0);
    X.sim_set_rules(h.rules);
    X.sim_init(h.seed,h.team-1,h.team,h.diff,h.lim);
    X.sim_spectate(0);
    X.sim_set_time_limit(h.time);
    if(server) {
      X.sim_set_human(0,0,...DEFAULT);
      X.sim_set_view(view);
    }
  }

  function applyInput(X,slot,t) {
    // v52 quantizes the five vector components into [-32767,32767].
    for(let k=0;k<5;k++) check(t[k]!==-32768,'Invalid v52 input vector');
    const bits=t[5], request=t[6], kind=request&7, arg=(request>>3)-1;
    check(int(bits,0,1023) && (!request || kind>0 && int(arg,-1,kind>=6?3968:2)),
      'Invalid v52 input command');
    X.sim_input2_e(slot,(bits>>5)&1,(bits>>6)&1,(bits>>7)&1,(bits>>8)&1,(bits>>9)&1);
    X.sim_input_e(slot,t[0]/32767,t[1]/32767,bits&1,(bits>>1)&1,(bits>>2)&1,
      (bits>>3)&1,(bits>>4)&1,t[2]/32767,t[3]/32767,t[4]/32767);
    if(request) X.sim_request_e(slot,kind,arg);
  }

  // Operations in the v52 C++ log are little-endian, zero-initialized records
  // with ten int16 fields at offset six and two bytes of trailing ABI padding.
  function inputStream(X,r,server,ne) {
    const raw=decode(server?r.ops:r.d,server?MAX_DATA:r.n*INPUT);
    check(server ? raw.byteLength%OP===0 : raw.byteLength===r.n*INPUT,'Truncated v52 recording');
    const t=new Int16Array(10);
    const read=(offset,count)=>{
      for(let k=0;k<count;k++) t[k]=raw.getInt16(offset+k*2,true);
    };
    if(!server) return tick=>{read(tick*INPUT,7);applyInput(X,0,t)};
    let pos=0,occupied=0;
    return tick=>{
      let applied=0;
      while(pos<raw.byteLength) {
        const when=raw.getUint32(pos,true);
        check(when>=tick && when<r.n,'Invalid v52 operation order');
        if(when>tick) break;
        const kind=raw.getUint8(pos+4),slot=raw.getUint8(pos+5);
        check(slot<ne && kind>=1 && kind<=4,'Invalid v52 operation');
        const mask=1<<slot;
        read(pos+6,10);
        pos+=OP;
        const used=kind===1?7:kind===2?10:kind===3?0:1;
        for(let k=used;k<10;k++) check(t[k]===0);
        if(kind===2) {
          check(!(occupied&mask));
          X.sim_set_human(slot,1,...checkClass(t));
          occupied|=mask;
          continue;
        }
        check(occupied&mask,'Unoccupied v52 slot');
        if(kind===1) {
          check(!(applied&mask),'Duplicate v52 input');
          applyInput(X,slot,t);
          applied|=mask;
        } else if(kind===3) {
          X.sim_set_human(slot,0,...DEFAULT);
          occupied&=~mask;
        } else {
          check(int(t[0],0,24));
          X.sim_set_rewind(slot,t[0]);
        }
      }
      check(applied===occupied,'Incomplete v52 input tick');
    };
  }

  // Layout from versions/salvo-v52/sim.cpp. Copy visible flags only. A
  // three-flag map leaves eight zeroes before the fixed 32-float mode block.
  function captureWriter(X,ne,nv,n,view) {
    check(X.sim_ent_stride()===24 && X.sim_tag_max()===32 &&
      X.sim_nade_max()===24 && X.sim_zone_max()===12,'Unexpected v52 layout');
    const blocks=[
      [X.sim_state(),40],[X.sim_ks(),24],[X.sim_flags(),20],[X.sim_mode(),32],
      [X.sim_tags(),32*4],[X.sim_nades(),24*6],[X.sim_zones(),12*6],
      [X.sim_ents(),ne*24],[X.sim_vehicles(),nv*8]
    ];
    const width=blocks.reduce((size,[,count])=>size+count*4,0);
    const frameCount=1+Math.ceil(n/STRIDE);
    let remaining=MAX_DATA-width*frameCount;
    check(frameCount<=MAX_FRAMES && remaining>=0,'Recording exceeds v52 capture budget');
    const data=new Uint8Array(width), events=new Uint8Array(STRIDE*MAX_EVENTS*EVENT_BYTES);
    const frames=[];
    let offset=0;
    function bytes(ptr,len) {
      const buffer=X.memory.buffer;
      check(int(ptr,4,buffer.byteLength-len) && ptr%4===0,'Invalid v52 buffer');
      const values=new DataView(buffer,ptr,len);
      for(let j=0;j<len;j+=4) check(Number.isFinite(values.getFloat32(j,true)),'Invalid v52 output');
      return new Uint8Array(buffer,ptr,len);
    }
    function frame(t) {
      const flags=X.sim_flag_count();
      check(int(flags,0,5) && X.sim_ent_count()===ne && X.sim_vehicle_count()===nv);
      let start=0;
      for(let i=0;i<blocks.length;i++) {
        const [ptr,count]=blocks[i];
        const copied=i===2?flags*4:count;
        if(copied) data.set(bytes(ptr,copied*4),start);
        if(copied<count) data.fill(0,start+copied*4,start+count*4);
        start+=count*4;
      }
      frames.push({t,d:encode(data),e:encode(events.subarray(0,offset))});
      offset=0;
    }
    frame(0);
    return {
      frames,
      append(t) {
        const count=X.sim_event_count();
        const len=count*EVENT_BYTES;
        check(int(count,0,MAX_EVENTS) && offset+len<=events.length && len<=remaining,
          'Recording exceeds v52 event budget');
        if(count) {
          if(view) check(X.sim_view_events(view)===count);
          const packet=bytes(view?X.sim_events_view():X.sim_events(),len);
          const dv=new DataView(packet.buffer,packet.byteOffset,len);
          for(let k=0;k<len;k+=EVENT_BYTES) check(int(dv.getFloat32(k,true),1,26));
          events.set(packet,offset);
          offset+=len;
          remaining-=len;
        }
        if(t%STRIDE===0 || t===n) frame(t);
        X.sim_clear_events();
      }
    };
  }

  function convert(record,wasmUint8Array) {
    const server=record?.kind==='server';
    keys(record,server ?
      ['v','kind','match','n','end','opSize','sumEvery','sums','names','nameLog','saveLog','hdr','ops','view'] :
      ['hdr','n','sums','end','marks','d']);
    const hdr=readHeader(record,server);
    const {n,end,sums}=record;
    const interval=server?record.sumEvery:600;
    check(int(n,1,MAX_TICKS) && int(interval,1,0x7fffffff) && word(end) &&
      Array.isArray(sums) && sums.length===Math.floor(n/interval),'Invalid v52 checksum table');
    for(const sum of sums) check(word(sum),'Invalid v52 checksum');
    const ne=hdr.mode===13?4:hdr.mode===15?Math.min(4,hdr.team)+16:hdr.team*2;
    validateMetadata(record,server,ne);
    const cls=server?DEFAULT:checkClass(CLASS.map(k=>record.hdr.cls[k]));
    const view=server?(record.view??0):0;
    const X=simulation(wasmUint8Array);
    start(X,hdr,record.hdr.wpn,cls,server,view);
    const nv=X.sim_vehicle_count();
    check(X.sim_ent_count()===ne && int(nv,0,8) && X.sim_mode_id()===hdr.mode);
    const writer=captureWriter(X,ne,nv,n,view);
    const input=inputStream(X,record,server,ne);
    for(let i=0;i<n;i++) {
      input(i);
      X.sim_tick();
      const t=i+1;
      check(X.sim_tick_count()===t);
      if(t%interval===0) check((X.sim_checksum()>>>0)===sums[t/interval-1],
        'v52 checksum mismatch at tick '+t);
      writer.append(t);
    }
    check((X.sim_checksum()>>>0)===end,'v52 final checksum mismatch');
    return {v:1,kind:'server',hdr,n,ops:'',opSize:OP,
      capture:{v:1,ne,nv,end:n,truncated:false,frames:writer.frames,messages:[]}};
  }
  return Object.freeze({build,sha256,convert});
})();
