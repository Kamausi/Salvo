// node tools/test_windows.cjs [report.json] — native sight, impact and health checks.
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const read = name => fs.readFileSync(path.join(__dirname, '../src', name));
const x = new WebAssembly.Instance(new WebAssembly.Module(read('assets/sim.wasm'))).exports;
const plans = vm.runInNewContext(read('environment/floorplan.js') + '\nSalvoRooms');
const pack = v => Math.round(v * 32767) / 32767;
const round = v => +v.toFixed(3);

function reset(map) {
  x.sim_set_map(map); x.sim_set_mode(0); x.sim_spectate(0); x.sim_set_rules(0);
  x.sim_init(1123, 0, 1, 1, 30);
  return plans.install(x, {map, fracture:plans.fractureVersion(map), floorplan:plans.revision});
}

// Project the native boxes into facade coordinates. d points out of the room,
// u runs along its face. The middle of the wall is d=0.
function project(room, face) {
  const {box:b, thickness:t} = room;
  const nx = ({'+x':1,'-x':-1})[face] || 0, nz = ({'+z':1,'-z':-1})[face] || 0;
  const cx = b.cx + nx*(b.w-t)/2, cz = b.cz + nz*(b.d-t)/2;
  const point = (u,d) => [cx+nx*d+nz*u, cz+nz*d-nx*u];
  const depth = (px,pz) => nx*(px-cx)+nz*(pz-cz);
  const tangent = (px,pz) => nz*(px-cx)-nx*(pz-cz);
  const solids = [], parts = new Map(room.parts.map(p => [p.i,p]));
  const table = new Float32Array(x.memory.buffer,x.sim_boxes(),x.sim_box_count()*7);
  for(let i=0; i<table.length; i+=7) {
    const [x0,lo,z0,x1,hi,z1] = table.subarray(i,i+6);
    const d0=depth(x0,z0), d1=depth(x1,z1);
    const u0=tangent(x0,z0), u1=tangent(x1,z1);
    const d=Math.min(d0,d1), end=Math.max(d0,d1);
    if (end < -4 || d > 4) continue;
    solids.push({d,end,lo,hi,l:Math.min(u0,u1),r:Math.max(u0,u1),part:parts.get(i/7)});
  }
  return {solids,point,depth,tangent,radius:(nx?b.d:b.w)/2-t,inside:(nx?b.w:b.d)-1.5*t};
}

// Choose a reproducible test line by geometry alone, before checking the
// native results. Keep both standing bodies out of neighbouring solids.
// The two points may straddle a floor high above the outdoor pavement.
function fixture(frame, hole, y, wall) {
  const {solids,point} = frame;
  const middle = hole.u, half = hole.width/2;
  const offsets = [0];
  if (wall) for (let x=.25; x<=1.5; x+=.25) offsets.push(x,-x);
  const intervals = wall ? solids.filter(p => p.part?.role==='wall' && p.part.face===hole.face &&
    p.lo<y+1.32 && p.hi>y+1.67) : [{l:middle-half,r:middle+half}];
  const samples = [];
  for (const {l,r} of intervals) {
    const inset = Math.min(.14,(r-l)*.45);
    const nearest = Math.max(l+inset,Math.min(r-inset,middle));
    samples.push(nearest);
    for(let s=l+inset;s<r-inset;s+=.09) samples.push(s);
  }
  samples.sort((a,b)=>Math.abs(a-middle)-Math.abs(b-middle));
  if(y+1.68 > (hole.top ?? y+hole.height)) return;
  const active = solids.filter(p=>p.hi>y+.01 && p.lo<y+1.79);
  const clear = (u,d) => active.every(p =>
    Math.hypot(Math.max(0,p.l-u,u-p.r),Math.max(0,p.d-d,d-p.end))>.345);
  for(const u of samples) for(const distance of [.64,.96,1.36,1.72,2.05,2.46,2.94]){
    // Narrow piers by a perpendicular corner need an oblique control.
    for(const offset of offsets) {
      if(distance>frame.inside-.345 || Math.abs(u+offset)>frame.radius-.345) continue;
      if(!clear(u+offset,-distance) || !clear(u-offset,distance)) continue;
      if (active.some(p=>{
        if(p.d>distance || p.end<-distance || p.lo>y+1.68 || p.hi<y+1.29) return false;
        // Adjoining houses share a double skin at the wine annexes.
        if(wall && Math.abs(p.d)<.28 && Math.abs(p.end)<.28) return false;
        const a=u-offset*Math.max(-1,p.d/distance), b=u-offset*Math.min(1,p.end/distance);
        return p.l<Math.max(a,b)+.04 && p.r>Math.min(a,b)-.04;
      })) continue;
      return {u,y,inside:point(u+offset,-distance),outside:point(u-offset,distance)};
    }
  }
}

// One native tick per direction at the same elevation, before gravity or
// locomotion can move either player. Never remove furniture or modify walls.
function probe(room, frame, hole, line, reverse, blocked) {
  reset(room.map);
  const pos = [line.inside,line.outside];
  if(reverse) pos.reverse();
  const move = new Float32Array(x.memory.buffer,x.sim_move_buf(),33);
  const stride = x.sim_ent_stride();
  const ents = new Float32Array(x.memory.buffer,x.sim_ents(),stride*2);
  for(let i=0;i<2;i++) {
    x.sim_set_human(i,1,0,4,0,0,0,0,0,0,0,-1);
    x.sim_dbg_place(i,...pos[i],0);
    x.sim_get_move(i);
    move[1]=line.y;
    x.sim_set_move(i);
  }
  const before=ents[stride+6], seen=[x.sim_dbg_cansee(0,1),x.sim_dbg_cansee(1,0)];
  const dx=pos[1][0]-pos[0][0], dz=pos[1][1]-pos[0][1], dy=-.25;
  const len=Math.hypot(dx,dy,dz);
  x.sim_input_e(0,0,0,0,0,1,0,1,pack(dx/len),pack(dy/len),pack(dz/len));
  x.sim_input_e(1,0,0,0,0,0,0,0,-dx/len,-dy/len,-dz/len);
  x.sim_clear_events(); x.sim_tick();
  let from, impact, damage=0;
  const events=new Float32Array(x.memory.buffer,x.sim_events(),x.sim_event_count()*8);
  for(let i=0;i<events.length;i+=8) {
    if(events[i]===1 && ((events[i+7]>>3)&31)===0) {
      from=events.slice(i+1,i+4);
      impact=events.slice(i+4,i+7);
    }
    if(events[i]===2 && events[i+1]===1 && events[i+2]===0) damage+=events[i+5];
  }
  const loss=before-ents[stride+6];
  const diag='sight '+seen.join('/')+', damage '+damage+', loss '+loss+', impact '+(impact?[...impact].map(round):'none');
  for(let i=0;i<2;i++) {
    const change=Math.hypot(ents[i*stride]-pos[i][0],ents[i*stride+2]-pos[i][1]);
    assert(change<.02,'Fixture shifted '+round(change)+' m');
  }
  assert(seen.every(v=>v===Number(!blocked)) && impact && Math.abs(loss-damage)<.001,diag);
  const [a,h,b]=impact;
  const end=frame.depth(a,b);
  if(blocked) {
    assert(Math.abs(end)<=room.thickness*1.5+.001,diag);
    assert(loss===0 && blocked.some(p=>a>=p.x0-.001 && a<=p.x1+.001 &&
      b>=p.z0-.001 && b<=p.z1+.001 && h>=p.y0-.001 && h<=p.h+.001),diag);
  } else {
    // Confirm that the native trace actually crossed the requested bay.
    const start=frame.depth(from[0],from[2]), t=start/(start-end);
    const u=frame.tangent(from[0]+(a-from[0])*t,from[2]+(b-from[2])*t);
    const y=from[1]+(h-from[1])*t;
    assert(loss>0 && t>0 && t<1 && Math.abs(u-hole.u)<hole.width/2 &&
      y>(hole.bottom??room.box.y0) && y<(hole.top??room.box.y0+hole.height),diag);
  }
}

function checkMap(map, doors, windows) {
  const {rooms}=reset(map);
  for(const room of rooms.values())for(const part of room.parts){
    if(part.role!=="cabinet")continue;
    for(const w of room.windows){
      if(part.face!==w.face || part.h<=w.bottom || part.y0>=w.top)continue;
      const along=part.face.endsWith("x")?"z":"x";
      assert(part[along+"0"]>=w[along+"1"]||part[along+"1"]<=w[along+"0"],
        room.name+" cabinet obstructs a window");
    }
  }
  const walls=[...rooms.values()].flatMap(r=>r.parts.filter(p=>p.role==='wall'));
  const result={map,doors:0,windows:0,trials:0,fixtures:[]};
  for(const room of rooms.values()) for(const group of ['doors','windows']) {
    for(const hole of room[group]) {
      const floor=group==='doors'?room.box.y0:room.levels.filter(y=>y<hole.bottom).at(-1);
      const label=`Map ${map}, ${room.name} ${hole.face}, u=${round(hole.u)}, floor=${floor}`;
      const frame=project(room,hole.face);
      const open=fixture(frame,hole,floor,false);
      const control=fixture(frame,hole,floor,true);
      assert(open,label+' has no clear test line through opening');
      assert(control,label+' has no clear test line to masonry');
      for(const [line,blocked] of [[open,null],[control,walls]]) {
        for(const reverse of [false,true]) {
          try {
            probe(room,frame,hole,line,reverse,blocked);
            result.trials++;
          } catch(e) {
            const side=reverse?'inward':'outward', test=blocked?'wall':'opening';
            throw Error(`${label}, ${test} ${side} at u=${round(line.u)}: ${e.message}`);
          }
        }
      }
      result[group]++;
      result.fixtures.push({room:room.id,group,face:hole.face,u:hole.u,floor,open,control,
        width:hole.width,bottom:hole.bottom,top:hole.top});
    }
  }
  assert.equal(result.doors,doors,'Door count changed on map '+map);
  assert.equal(result.windows,windows,'Window count changed on map '+map);
  console.log(`Map ${map}: ${windows} windows, ${doors} doors, ${result.trials} native trials passed.`);
  return result;
}

try {
  const maps=[checkMap(0,42,28),checkMap(1,16,60)];
  if(process.argv[2]) fs.writeFileSync(process.argv[2],JSON.stringify({revision:plans.revision,maps},null,2)+'\n');
} catch(e) {
  console.error(e.message);
  process.exitCode=1;
}
