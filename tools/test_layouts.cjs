// node tools/test_layouts.cjs [report.json]
// Classic initial conditions. Each mode gets a fresh native world, before
// the first tick. Digest inputs are the unmodified maps in ascending mode order.
'use strict';
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const {createHash} = require('node:crypto');
const assert = require('node:assert/strict');
const read = name => fs.readFileSync(path.join(__dirname, '../src', name));
const fixture = require('./classic-layouts.json');
const wasm = read('assets/sim.wasm');
const code = new WebAssembly.Module(wasm);
const plans = vm.runInNewContext(read('environment/floorplan.js') + '\nSalvoRooms');

function init(map, mode) {
  const x = new WebAssembly.Instance(code).exports;
  const team = mode===13 ? 2 : [15,20,26].includes(mode) ? 4 : 8;
  x.sim_set_map(map);
  x.sim_set_mode(mode);
  x.sim_spectate(0);
  x.sim_set_rules(0);
  x.sim_init(fixture.seed, team-1, team, 1, 30);
  x.sim_set_view(0);
  x.sim_set_time_limit(0);
  return x;
}

function modes(map) {
  // Large-only playlists use maps 4–6. Standoff uses the small arenas.
  return Array.from({length:27},(_,k)=>k).filter(k =>
    map<4 ? ![10,11,19,20,26].includes(k) : k!==13);
}

function snapshot(x, originalCount) {
  const floats = (p,n) => new Float32Array(x.memory.buffer,p,n).slice();
  const stride = x.sim_ent_stride();
  const actors = floats(x.sim_ents(),x.sim_ent_count()*stride);
  const spawns = [];
  for(let p=0; p<actors.length; p+=stride) {
    spawns.push(actors[p],actors[p+1],actors[p+2],actors[p+7],actors[p+8]); // xyz, alive, team
  }
  // Flags, the full mode block (sites, caches, routes), Holdout equipment
  // and the separate objective points available to gameplay scripts.
  const objectives = [...floats(x.sim_flags(),4*x.sim_flag_count()),...floats(x.sim_mode(),32)];
  if(x.sim_mode_id()===15) objectives.push(...floats(x.sim_forts(),48));
  for(let i=0;i<x.sim_sc_point_count();i++) objectives.push(x.sim_sc_point(i,0),x.sim_sc_point(i,1));
  return {
    boxes:floats(x.sim_boxes(),originalCount*7),
    ladders:floats(x.sim_ladders(),x.sim_ladder_count()*6),
    spawns:Float32Array.from(spawns),
    objectives:Float32Array.from(objectives)
  };
}

function fingerprint(worlds) {
  return Object.fromEntries(Object.keys(worlds[0]).map(key => {
    const hash = createHash('sha256');
    for(const world of worlds) hash.update(world[key]);
    return [key,hash.digest('hex')];
  }));
}

// Check door coordinates against the pre-existing entrance survey, independent
// of which stairs or props are in the current plan. Only the two documented
// office frontage offsets differ from that survey.
function doorsFor(map, id, doors) {
  return doors.map(([face,u,w,h]) => {
    const edit = fixture.adjustments.find(a=>a.map===map && a.id===id && a.face===face);
    if(edit) assert.equal(u,edit.from,'Unrecognized survey adjustment');
    return [face,edit ? edit.to : u,w,h];
  });
}

// Slice the installed collision at mid-wall depth to catch a correct survey
// record producing an offset, narrowed or sealed doorway in the simulation.
function checkDoor(room, table, [face,u,w,h]) {
  const {box:b,thickness:t} = room;
  const nx = ({'+x':1,'-x':-1})[face] || 0, nz = ({'+z':1,'-z':-1})[face] || 0;
  const center = nx ? b.cx+nx*(b.w-t)/2 : b.cz+nz*(b.d-t)/2;
  const left=u-w/2, right=u+w/2, e=.0001;
  let low=false, high=false, lintel=false;
  for(const {i} of room.parts) {
    const [x0,y0,z0,x1,y1,z1]=table.subarray(7*i,7*i+6);
    if(nx ? center<x0 || center>x1 : center<z0 || center>z1) continue;
    const a=nz*(x0-b.cx)-nx*(z0-b.cz), c=nz*(x1-b.cx)-nx*(z1-b.cz);
    const l=Math.min(a,c), r=Math.max(a,c);
    if(y0<b.y0+h-e && y1>b.y0+e) {
      assert(l>=right-e || r<=left+e,room.name+' blocked entrance '+face);
      low ||= Math.abs(r-left)<e;
      high ||= Math.abs(l-right)<e;
    }
    lintel ||= l<u && r>u && Math.abs(y0-(b.y0+h))<e;
  }
  assert(low && high && lintel,room.name+' changed jambs or lintel '+face);
}

function checkRooms(map, ref, original, layout, table, active) {
  const ids = [];
  for(let i=0;i<original.length;i+=7) if([2,24].includes(original[i+6])) ids.push(i/7);
  assert.deepEqual(ids,ref.rooms.map(r=>r[0]),'Surveyed building IDs');
  assert.equal(layout.rooms.size,active ? ids.length : 0,'Number of opened buildings');
  const expected = original.slice(), first = original.length/7, assigned = new Set();
  for(const [id,name,doors] of ref.rooms) {
    const [x0,lo,z0,x1,hi,z1,kind] = original.subarray(id*7,id*7+7);
    const bays = doorsFor(map,id,doors);
    for(const [face,u,w,h] of bays) {
      const span = face.endsWith('x') ? z1-z0 : x1-x0;
      assert(Math.abs(u)+w/2<=span/2 && h<=hi-lo,name+' door outside footprint');
    }
    if(!active) continue;
    const room = layout.rooms.get(id);
    assert(room,'Missing '+name);
    const b = room.box;
    assert.deepEqual([b.x0,b.y0,b.z0,b.x1,b.h,b.z1,b.kind],[x0,lo,z0,x1,hi,z1,kind],name+' bounds');
    const actual = Array.from(room.doors,d=>[d.face,d.u,d.width,d.height]);
    assert.deepEqual(actual.sort(),bays.sort(),name+' door position or dimensions');
    for(const bay of bays) checkDoor(room,table,bay);
    if(room.roofs) {
      expected[id*7+1]=-60;
      expected[id*7+4]=-59;
      assert.equal(room.roofs.length,map===0?1:4);
      const area=room.roofs.reduce((a,p)=>a+(p.x1-p.x0)*(p.z1-p.z0),0);
      assert.ok(Math.abs(area-b.w*b.d)<.0001,name+' lost roof coverage');
    }else expected[id*7+1]=hi-.16;
    for(const {i,role} of [...room.parts,...(room.roofs||[])]) {
      assert(i>=first && layout.shellIds.has(i) && !assigned.has(i),name+' collider ID '+i);
      assigned.add(i);
      const [a,y,c,d,top,f] = table.subarray(i*7,i*7+6);
      const e=.0001;
      assert(a>=x0-e && c>=z0-e && d<=x1+e && f<=z1+e && y>=lo-e && top<=hi+e,
        name+' '+role+' collider '+i+' extends beyond original building');
    }
  }
  assert.equal(assigned.size,table.length/7-first,'Unexpected new colliders');
  return expected;
}

function checkMap(ref, map) {
  const active = plans.supports(map);
  if(map<2) assert(active,'Missing local floorplan');
  const worlds = [];
  let spawnSlots=0, flags=0;
  for(const mode of modes(map)) {
    try {
      const x = init(map,mode), count = x.sim_box_count();
      assert.equal(x.sim_map_id(),map);
      assert.equal(x.sim_mode_id(),mode);
      assert.equal(x.sim_half(),ref.half);
      assert.equal(count,ref.boxes+(mode===15?4:0),'Holdout reserves four equipment boxes');
      assert.equal(x.sim_ladder_count(),ref.ladders);
      const before = snapshot(x,count);
      worlds.push(before);
      spawnSlots+=x.sim_ent_count();
      flags+=x.sim_flag_count();
      const layout = plans.install(x,{map,fracture:plans.fractureVersion(map),floorplan:active ? plans.revision : undefined});
      const after = snapshot(x,count);
      assert.equal(x.sim_half(),ref.half,'World boundary changed');
      const table = new Float32Array(x.memory.buffer,x.sim_boxes(),x.sim_box_count()*7);
      const expected = checkRooms(map,ref,before.boxes,layout,table,active);
      for(const key of Object.keys(before)) {
        const wanted = key==='boxes'?expected:before[key];
        assert.equal(after[key].length,wanted.length,key+' count changed');
        const i = wanted.findIndex((v,k)=>!Object.is(v,after[key][k]));
        if(i!==-1) throw Error(key+'['+i+'] changed from '+wanted[i]+' to '+after[key][i]);
      }
    } catch(error) {
      throw Error(ref.name+' mode '+mode+': '+error.message);
    }
  }
  const digests=fingerprint(worlds);
  for(const key of Object.keys(digests)) {
    assert.equal(digests[key],ref.digests[key],ref.name+' original '+key+' digest mismatch');
  }
  const doors=ref.rooms.reduce((n,r)=>n+r[2].length,0);
  const adjusted=fixture.adjustments.filter(a=>a.map===map).length;
  console.log(ref.name+': '+worlds.length+' modes, '+ref.boxes+' boxes, '+ref.ladders+' ladders, '+
    ref.rooms.length+' buildings, '+doors+(active?' verified':' surveyed')+' doors'+
    (adjusted?' ('+adjusted+' documented shifts)':'')+'.');
  return {map,name:ref.name,modes:worlds.length,spawnSlots,flags,boxes:ref.boxes,ladders:ref.ladders,
    rooms:ref.rooms.length,doors,adjusted,installed:active,digests};
}

try {
  assert.equal(createHash('sha256').update(wasm).digest('hex'),fixture.simulation,
    'Revalidate the Classic layout baseline against the changed simulation');
  assert.equal(fixture.maps.length,7);
  const maps = fixture.maps.map(checkMap);
  if(process.argv[2]) fs.writeFileSync(process.argv[2],JSON.stringify({
    simulation:fixture.simulation,seed:fixture.seed,adjustments:fixture.adjustments,maps
  },null,2)+'\n');
} catch(error) {
  console.error(error.message);
  process.exitCode=1;
}
