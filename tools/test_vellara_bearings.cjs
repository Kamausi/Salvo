// node tools/test_vellara_bearings.cjs — public graph API and native Old Town IDs.
'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const read=file=>fs.readFileSync(path.join(__dirname,'../src',file));
const {build}=vm.runInNewContext(read('environment/support.js')+'\nSalvoSupport');
const rooms=vm.runInNewContext(read('environment/floorplan.js')+'\nSalvoRooms');
const X=new WebAssembly.Instance(new WebAssembly.Module(read('assets/sim.wasm'))).exports;
X.sim_set_map(0);X.sim_set_mode(0);X.sim_set_rules(0);X.sim_spectate(0);
X.sim_init(1123,0,1,1,10000);X.sim_set_time_limit(0);X.sim_set_view(0);
const plan=rooms.install(X,{map:0,fracture:rooms.fractureVersion(0),floorplan:rooms.revision});
const options={requireTwoFaces:true};
const ascending=(a,b)=>a-b;
const lots=[...plan.rooms.values()].map(room=>{
  const parts=[...room.parts,...room.roofs].sort((a,b)=>ascending(a.i,b.i));
  return {room,parts,graph:build(parts,options)};
});
assert.equal(lots.length,22);
const totals={floors:0,roofs:0,roots:0,independent:0,same:0,opposite:0,adjacent:0,partial:0,divider:0};

for(const [index,{room,parts,graph}] of lots.entries()){
  const other=lots[(index+1)%lots.length];
  const roots=parts.filter(p=>p.y0===0&&(p.role==='wall'||p.role==='divider'));
  const plates=parts.filter(p=>p.role==='floor'||p.role==='roof');
  const legacy=build(parts),reversed=build(parts.slice().reverse(),options);
  const except=keep=>roots.filter(p=>!keep.includes(p)).map(p=>p.i);
  totals.roots+=roots.length;
  totals.floors+=plates.filter(p=>p.role==='floor').length;
  totals.roofs+=room.roofs.length;

  // Use ordinary reachability to identify which plates each single root
  // can reach. In the towers a window base links to only the lower floors.
  // An interior divider is grounded but contributes no facade label.
  const reachable=new Map();
  for(const root of roots){
    legacy.reset();
    legacy.remove(except([root]));
    const held=new Set(plates.filter(p=>legacy.active(p.i)));
    reachable.set(root,held);
    if(held.size===plates.length)totals.independent++;
  }
  if(room.id===16){
    // A single path reaches two mutually linked floors and the roof. The
    // floor loop must not invent a second side in new matches.
    legacy.reset();
    const lone=roots.find(p=>p.i===390);
    assert.ok(lone);
    legacy.remove(except([lone]));
    assert.deepEqual(plates.filter(p=>legacy.active(p.i)).map(p=>p.i),[381,382,398]);
  }

  function check(keep){
    const lost=except(keep);
    graph.reset();reversed.reset();
    assert.ok(parts.every(p=>graph.active(p.i)&&reversed.active(p.i)),room.name+' reset');
    const fallen=Array.from(graph.remove(lost));
    const reverse=lost.slice().reverse();
    assert.deepEqual(Array.from(reversed.remove(reverse)),fallen,room.name+' input order');
    assert.deepEqual(fallen,[...new Set(fallen)].sort(ascending),room.name+' repeated or unordered detach');
    assert.deepEqual(Array.from(graph.remove(lost)),[],room.name+' repeated removal');

    // Sequential loss must converge to the same state as one batch. Check
    // every prop and stair as well as the footprint of the released plates.
    reversed.reset();
    const staged=reverse.flatMap(id=>Array.from(reversed.remove([id])));
    assert.deepEqual(staged.sort(ascending),fallen,room.name+' staged removal');
    const gone=new Set([...lost,...fallen]);
    for(const p of parts){
      assert.equal(graph.active(p.i),!gone.has(p.i));
      assert.equal(reversed.active(p.i),graph.active(p.i));
    }
    for(const p of plates){
      const sides=new Set(keep.filter(q=>q.face&&reachable.get(q).has(p)).map(q=>q.face));
      assert.equal(graph.active(p.i),sides.size>=2,
        room.name+' '+p.role+' '+p.i+' with roots '+keep.map(q=>q.i));
    }
    assert.deepEqual(Array.from(other.graph.remove(lost)),[]);
    assert.ok(other.parts.every(p=>other.graph.active(p.i)),room.name+' changed another room');
  }

  check([]);
  for(const [i,a] of roots.entries()){
    check(roots.filter(b=>b!==a));
    check([a]);
    for(const b of roots.slice(i+1)){
      const pair=!a.face||!b.face?'divider':a.face===b.face?'same':
        reachable.get(a).size!==plates.length||reachable.get(b).size!==plates.length?'partial':
        a.face[1]===b.face[1]?'opposite':'adjacent';
      totals[pair]++;
      check([a,b]);
    }
  }
  graph.reset();
}
assert.deepEqual(totals,{floors:44,roofs:22,roots:150,independent:138,
  same:74,opposite:104,adjacent:210,partial:34,divider:24});
console.log('Vellara bearings passed for 22 lots, 150 single links and 446 pairs, including reset and legacy reachability.');
