// node tools/test_storeys.cjs [report.json] — no browser, no simulation stubs.
'use strict';
const assert = require('node:assert/strict');
const { createHash } = require('node:crypto');
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const read = name => fs.readFileSync(path.join(__dirname, '../src', name));
const hash = bytes => createHash('sha256').update(bytes).digest('hex');
const wasm = read('assets/sim.wasm');
assert.equal(hash(wasm), '193fdb3a4dd763d82c61fd1dbf98a023030dd8ed7d3e1e3358931a50d4292b43',
  'Recheck the permanent collider layout before using this simulation build');
const x = new WebAssembly.Instance(new WebAssembly.Module(wasm)).exports;
const plans = vm.runInNewContext(read('environment/floorplan.js') + '\nSalvoRooms');
const boxes = () => new Float32Array(x.memory.buffer, x.sim_boxes(), x.sim_box_count()*7);
const reset = (map, mode=0) => {
  x.sim_set_map(map);
  x.sim_set_mode(mode);
  x.sim_spectate(0);
  x.sim_set_rules(0);
  x.sim_init(1123, 0, 1, 1, 10000);
  x.sim_set_time_limit(0);
};

// A test starting inside a sealed room would also pass. First prove every
// approach and stair foot is connected to spawn at standing clearance.
function reachableFrom(spawn) {
  const half = x.sim_half(), scale = 5, size = 2*half*scale;
  const grid = new Uint8Array(size*size), queue = new Int32Array(grid.length);
  const index = p => Math.floor((p.x+half)*scale) + size*Math.floor((p.z+half)*scale);
  const edge = v => Math.max(0, Math.min(size, Math.ceil((v+half)*scale - .5)));
  const table = boxes();
  for (let i=0; i<table.length; i+=7) {
    const [x0,y0,z0,x1,y1,z1] = table.subarray(i,i+6);
    if (y0>=1.8 || y1<=.1) continue;
    const left = edge(x0-.34), right = edge(x1+.34);
    for (let z=edge(z0-.34); z<edge(z1+.34); z++) grid.fill(1,z*size+left,z*size+right);
  }
  const start = index(spawn);
  assert.equal(grid[start], 0, 'Spawn is obstructed');
  grid[start] = 2;
  queue[0] = start;
  for (let head=0, tail=1; head<tail; head++) {
    const p = queue[head], col = p%size;
    for (const n of [p-size,p+size,col?p-1:-1,col<size-1?p+1:-1]) {
      if (grid[n]===0) { grid[n]=2; queue[tail++]=n; }
    }
  }
  return p => grid[index(p)]===2;
}

const round = v => +v.toFixed(3);
const pack = v => Math.round(v*32767)/32767;
function controller() {
  // Leave the other player idle and prevent bots interfering with a walk.
  const f = new Float32Array(x.memory.buffer);
  for (let i=0; i<x.sim_ent_count(); i++) {
    const p = x.sim_ents()/4 + i*x.sim_ent_stride();
    x.sim_set_human(i,1,f[p+16],f[p+18],0,0,0,0,0,0,0,-1);
  }
  x.sim_get_move(0);
  const m = new Float32Array(x.memory.buffer,x.sim_move_buf(),33);
  const idle = m.slice(), reachable = reachableFrom({x:m[0],z:m[2]});
  return (route, sprint) => {
    const from = route[0];
    assert(reachable(from), 'Disconnected ground approach ' + JSON.stringify(from));
    // dbg_place alone preserves velocity. Reset only before each independent
    // round trip. Travel thereafter uses quantized player input exclusively.
    m.set(idle);
    x.sim_set_move(0);
    x.sim_dbg_place(0,from.x,from.z,0);
    x.sim_get_move(0);
    const checkpoints = [], hp = x.sim_sc_get(0,3);
    let ticks=0, minHeight=Infinity, peak=0, speed=0;
    for (const target of route) {
      for (let step=0; ; step++) {
        const dx = target.x-m[0], dz = target.z-m[2], d = Math.hypot(dx,dz);
        const arrived = d<.06;
        const fail = reason => {
          throw Error(reason + ' ' + JSON.stringify({ticks,target,at:[...m.slice(0,3)].map(round),
            standing:round(m[8]),ground:m[6],stance:m[7],mantle:m[13],climb:m[21],hp:x.sim_sc_get(0,3)}));
        };
        if (!m[26] || m[7] || m[8]<1.79 || m[13] || m[21] || m[28] || x.sim_sc_get(0,3)<hp) fail('Posture or health');
        minHeight = Math.min(minHeight,m[8]);
        peak = Math.max(peak,m[1]);
        speed = Math.max(speed,Math.hypot(m[3],m[5]));
        if (arrived && m[6] && Math.abs(m[1]-target.y)<.02) break;
        if (step>=240) fail('Missed landing');
        const scale = arrived ? 0 : 1/Math.max(d,.24);
        x.sim_clear_events();
        x.sim_input_e(0,pack(dx*scale),pack(dz*scale),0,+sprint,0,0,0,pack(dx/(d||1)),0,pack(dz/(d||1)));
        x.sim_tick();
        x.sim_get_move(0);
        ticks++;
      }
      checkpoints.push({ticks,x:round(m[0]),y:round(m[1]),z:round(m[2])});
    }
    assert(speed>(sprint?5.1:2), 'Movement speed too low: '+speed);
    return {ticks,minHeight:round(minHeight),peak:round(peak),speed:round(speed),checkpoints};
  };
}

function checkMap(map, expectedLevels, expectedDoors, fracture) {
  reset(map);
  const original = boxes().slice(), ids=[];
  for (let i=0; i<original.length; i+=7)
    if ([2,24].includes(original[i+6])) ids.push(i/7);
  const install = () => plans.install(x,{map,fracture,floorplan:plans.revision});
  // Historical recordings and remote hosts still use the original solids.
  plans.install(x,{map});
  plans.install(x,{map,floorplan:plans.revision,remoteAppearance:true});
  assert.throws(() => plans.install(x,{map,floorplan:'unknown'}), /Unsupported/);
  assert.deepEqual(boxes(),original,'Incompatible layout modified native collision');
  const plan = install();
  assert.deepEqual([...plan.rooms.keys()].sort((a,b)=>a-b),ids,'Unsurveyed native buildings');
  assert.equal(x.sim_box_count(),original.length/7+plan.shellIds.size);
  const table=boxes();
  for(let i=0;i<original.length;i++){
    const building=plan.rooms.get(Math.floor(i/7));
    const expected=building?.roofs&&i%7===4?-59:
      building&&i%7===1?(building.roofs?-60:Math.fround(building.ceiling)):original[i];
    assert.equal(table[i],expected,'Original map geometry changed at '+i);
  }
  const result = {map,colliders:x.sim_box_count(),layout:hash(boxes()),buildings:[]};
  const walk = controller(), failures=[];
  let doors=0, ascents=0;
  for (const [id,room] of plan.rooms) {
    const b = room.box, record = {id,name:room.name,levels:room.levels,doors:[]};
    const check = (label,route,sprint=false) => {
      try { return walk(route,sprint); }
      catch (e) { failures.push('Map '+map+' building '+id+' '+label+' '+e.message); }
    };
    result.buildings.push(record);
    assert(room.doors.length, 'No entrance to '+room.name);
    assert.equal(room.levels.length,expectedLevels(id),'Storeys in '+room.name);
    assert.equal(room.routes.length,room.levels.length-1,'Missing stair in '+room.name);
    for(const part of [...room.parts,...(room.roofs||[])]){
      const [x0,y0,z0,x1,h,z1]=table.subarray(7*part.i,7*part.i+6);
      const e=.00002;
      assert(x0>=b.x0-e && x1<=b.x1+e && z0>=b.z0-e && z1<=b.z1+e &&
        y0>=b.y0-e && h<=b.h+e,'Part extends beyond original building '+id);
    }
    if(map===1){
      const fixtures=new Set(['service','dispatch','cart','switchgear','rack','records','pallet']);
      for(const piece of room.parts.filter(p=>fixtures.has(p.role))){
        for(const other of room.parts){
          if(other===piece)continue;
          const overlap=['x','z','y'].every(k=>{
            const end=k==='y'?'h':k+'1';
            return Math.max(piece[k+'0'],other[k+'0'])<Math.min(piece[end],other[end])-.0001;
          });
          assert(!overlap,room.name+' '+piece.role+' intersects '+other.role);
        }
      }
      for(const [k,y] of room.levels.entries())
        assert(room.parts.some(p=>p.level===k&&fixtures.has(p.role)),room.name+' empty storey at '+y);
    }
    for(const [k,y] of room.levels.entries()){
      const name=plans.locate(plan,b.cx,y,b.cz);
      assert(name && (room.levels.length===1||name.endsWith('L'+k)));
    }
    assert.equal(plans.locate(plan,b.cx,b.h,b.cz),'');
    const up = room.routes.flat(), roundTrip = [...up,...up.slice(0,-1).reverse()];
    if (room.routes.length) {
      room.routes.forEach((path,j) => {
        assert(path.length>=2, 'Incomplete route in '+room.name);
        assert.equal(path[0].y,room.levels[j]);
        assert.equal(path.at(-1).y,room.levels[j+1]);
      });
      record.walk = check('walk',roundTrip);
      record.sprint = check('sprint',roundTrip,true);
      ascents += room.routes.length;
    }
    // Repeat continuously from the street, through each door, up and down
    // every flight and back out. Approach from beside the first step.
    const crossings=[];
    for (const {face,u} of room.doors) {
      const nx = {'+x':1,'-x':-1}[face]||0, nz = {'+z':1,'-z':-1}[face]||0;
      const point = depth => ({x:b.cx+nx*(b.w/2+depth)+nz*u,y:0,z:b.cz+nz*(b.d/2+depth)-nx*u});
      const inside = point(-.75), path = [point(.75),inside];
      crossings.push(path.slice());
      if (up.length) {
        const axis = up[0].x===up[1].x ? 'z' : 'x';
        path.push({...inside,[axis]:up[0][axis]});
      }
      const trip = check(face+' door', [...path,...roundTrip,...path.slice().reverse()]);
      record.doors.push({face,u,trip});
      doors++;
    }
    if(map===1){
      // Preserve both sides of the rotations through the loading bays.
      // Take the corner in the office, clear of the centre partition.
      const [a,b]=crossings;
      const turn=room.levels.length===3?[{...b[1],z:a[1].z}]:[];
      const route=[...a,...turn,...b.reverse()];
      record.crossing=[check('first entrance to second',route,true),
        check('second entrance to first',route.reverse(),true)];
    }
  }
  assert.equal(doors,expectedDoors);
  reset(map);
  assert.deepEqual(boxes(),original,'Stale room collision after sim_init');
  install();
  assert.equal(hash(boxes()),result.layout,'Non-deterministic room collision after restart');
  assert(!failures.length,failures.join('\n'));
  if(map===1)for(const west of result.buildings.filter(r=>r.id%2===0)){
    const east=result.buildings.find(r=>r.id===west.id+1);
    for(const [i,trip] of west.crossing.entries())
      assert(Math.abs(trip.ticks-east.crossing[i].ticks)<=1,'Side imbalance in '+west.name);
  }
  // Holdout installs extra native obstacles. Exercise every eligible ruleset
  // and leave free slots for the simulation's own transient props.
  for(let mode=0;mode<=26;mode++){
    if(map<4?[10,11,19,20,26].includes(mode):mode===13)continue;
    reset(map,mode);
    const before=x.sim_box_count();
    const again=install();
    assert.equal(again.shellIds.size,plan.shellIds.size);
    assert.equal(x.sim_box_count(),before+again.shellIds.size);
    assert(x.sim_box_count()<=680,'Insufficient spare colliders on '+map+' mode '+mode);
  }
  console.log('Map '+map+': '+ids.length+' buildings, '+doors+' doors, '+ascents+' upper levels walked and sprinted both ways.');
  return result;
}

// Both wine annexes are single-storey. Each clock tower has two upper levels.
checkMap(1, id => id<=7 ? 2 : id<=9 ? 3 : 1, 16); // earlier replays
const townLevels=id => id===6 || id===7 ? 1 : id>=24 ? 3 : 2;
checkMap(0,townLevels,42); // earlier replays
const maps = [checkMap(0,townLevels,42,2),
  checkMap(1, id => id<=7 ? 2 : id<=9 ? 3 : 1, 16, 1)];
if (process.argv[2]) fs.writeFileSync(process.argv[2],JSON.stringify({simulation:hash(wasm),maps},null,2)+'\n');
