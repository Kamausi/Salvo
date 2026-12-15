// node tools/test_vellara_layouts.cjs — check the same Classic instance
// switching from the original breakable town to the street-window revision.
'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const read=file=>fs.readFileSync(path.join(__dirname,'../src',file));
const plans=vm.runInNewContext(read('environment/floorplan.js')+'\nSalvoRooms');
const support=vm.runInNewContext(read('environment/support.js')+'\nSalvoSupport');
const x=new WebAssembly.Instance(new WebAssembly.Module(read('assets/sim.wasm'))).exports;
const capacity=700;
const geometry=({i,...rest})=>rest;
const street=new Map([[10,['-x',3]],[11,['+x',3]],[12,['+z',-3]],[13,['-z',-3]],
  [16,['+z',1.5]],[17,['-z',1.5]]]);

function inspect(mode,fracture){
  const label='Old Town mode '+mode+' v'+fracture;
  x.sim_set_map(0);x.sim_set_mode(mode);x.sim_set_rules(0);x.sim_spectate(0);
  x.sim_init(1123,7,8,1,10000);x.sim_set_time_limit(0);x.sim_set_view(0);
  const base=x.sim_box_count();
  const layout=plans.install(x,{map:0,floorplan:plans.revision,fracture,cascade:1});
  const end=x.sim_box_count(),panes=new Set(),fixed=new Set(),legacy=[];
  assert.equal(base,mode===15?88:84,label+' additional native obstacles');
  assert.equal(layout.rooms.size,22);
  assert.equal(end,base+(fracture===2?586:590),label+' changed structural allocation');
  assert.equal(layout.shellIds.size,end-base);
  let treads=0,walls=0;
  for(const room of layout.rooms.values()){
    const name=label+' '+room.name;
    const pieces=[...room.parts,...room.roofs],graph=support.build(pieces);
    for(const p of pieces){
      assert(layout.shellIds.has(p.i)&&p.i>=base&&p.i<end&&!fixed.has(p.i),name+' aliased part '+p.i);
      fixed.add(p.i);
      assert(graph.active(p.i)&&x.sim_box_hp(p.i)>0,name+' unsupported '+p.role+' '+p.i);
      if(p.role==='step')treads++;
      if(p.role==='wall')walls++;
    }
    const anchors=pieces.filter(p=>p.y0===0&&(p.role==='wall'||p.role==='divider'));
    const detached=graph.remove(anchors.map(p=>p.i));
    assert.deepEqual(Array.from(detached),pieces.filter(p=>p.y0>0).map(p=>p.i),name+' bearing loss');

    const ground=room.windows.filter(w=>w.bottom<2.38);
    const expected=fracture===3&&street.get(room.id);
    assert.equal(ground.length,expected?1:0,name+' unexpected shop opening');
    if(expected){
      const [w]=ground;
      assert.deepEqual([w.face,w.u,w.width,w.bottom,w.top],[...expected,1.4,1,2.24],name);
      // The glass is an independent sensor. Its surrounding four pieces
      // must retain actual supports, including the sill below the opening.
      const axis=w.face.endsWith('x')?'z':'x',lo=axis+'0',hi=axis+'1';
      const sides=room.parts.filter(p=>p.role==='wall'&&p.face===w.face);
      const spans=p=>p[lo]<=w[lo]+.00001&&p[hi]>=w[hi]-.00001;
      const jambs=sides.filter(p=>p.y0<=w.bottom&&p.h>=w.top);
      assert(sides.some(p=>p.h===w.bottom&&spans(p)),name+' missing sill');
      assert(sides.some(p=>p.y0===w.top&&spans(p)),name+' missing lintel');
      assert(jambs.some(p=>Math.abs(p[hi]-w[lo])<.00001),name+' missing low jamb');
      assert(jambs.some(p=>Math.abs(p[lo]-w[hi])<.00001),name+' missing high jamb');
    }
    for(const w of room.windows){
      assert(w.role==='glass'&&w.i>=capacity&&w.i<1023&&!panes.has(w.i),name+' bad pane '+w.i);
      panes.add(w.i);
    }
    // Only straight tread spacing and the new wall cuts may change.
    // Keep even individual steps on the return flights at their old coordinates.
    const unchanged=pieces.filter(p=>!(p.role==='wall'&&street.has(room.id))&&
      !(p.role==='step'&&room.routes[0]?.length===2));
    legacy.push({id:room.id,box:room.box,levels:room.levels,doors:room.doors,routes:room.routes,
      stairZone:room.stairZone,parts:unchanged.map(geometry),
      windows:room.windows.filter(w=>w.bottom>=2.38).map(geometry)});
  }
  assert.equal(panes.size,fracture===2?22:28);
  assert.equal(fixed.size,end-base);

  // Prove the spare slots are usable, then recycle a real destroyed wall
  // slot as the settled cover path does, even with all spares occupied.
  const add=i=>x.sim_sc_box_add(i-end-13,0,.2,.2,15,16,65);
  for(let i=end;i<capacity;i++)assert.equal(add(i),i,label+' slot '+i);
  assert.equal(add(capacity),-1,label+' overwrote first pane');
  const wall=layout.rooms.get(16).parts.find(p=>p.role==='wall'&&p.y0===0);
  x.sim_sc_box_damage(wall.i,x.sim_box_hp(wall.i));
  assert.equal(add(capacity),wall.i,label+' lost recyclable slot');
  assert.equal(x.sim_box_hp(wall.i),65);
  assert.equal(x.sim_box_count(),capacity);
  return {legacy,treads,walls,revision:layout.revision,free:capacity-end};
}

assert(plans.hasFracture(0,2)&&plans.hasFracture(0,3));
assert(!plans.hasFracture(0,1)&&!plans.hasFracture(1,3));
assert.equal(plans.fractureVersion(0),3);
// Exercise the browser header factory as well as direct simulation installs.
// The idle tour used to load the original town with shut ground bays.
const game=read('game.js').toString(),CFG={map:0,mode:0,team:1};
const header=vm.runInNewContext(game.slice(game.indexOf('const MAPS = '),game.indexOf('function teamSizes('))+game.slice(game.indexOf('function matchHeader(spectate)'),
  game.indexOf('/* Display-only mission assessment'))+'\nmatchHeader',{
  CFG,SalvoRooms:plans,SIM_SHA256:require('node:crypto').createHash('sha256').update(read('assets/sim.wasm')).digest('hex'),REPLAY_V:1,BUILD_ID:1,AppearanceUI:{local:()=>({})},simClass:()=>({}),PROG:{}
});
for(const spectate of [true,false]){
  const h=header(spectate);
  assert.equal(h.fracture,3);assert.equal(h.cascade,2);assert.equal(h.bedrooms,1);
  x.sim_set_map(0);x.sim_set_mode(h.mode);x.sim_spectate(h.spect);x.sim_init(1123,0,1,1,10000);
  const layout=plans.install(x,h);
  assert.equal([...layout.rooms.values()].flatMap(r=>r.windows).length,28);
  assert.equal([...layout.rooms.values()].flatMap(r=>r.parts).filter(p=>p.role==="bed").length,18);
}
assert.equal(plans.cascadeVersion(0,2),1);
assert.equal(plans.cascadeVersion(0,undefined),undefined);
assert.equal(plans.hasCascade(0,2,2),false);
assert.equal(plans.hasCascade(0,3,1),true);
assert.equal(plans.hasCascade(0,3,2),true);
assert.equal(plans.hasCascade(0,3,3),false);
assert.equal(plans.hasCascade(1,1,2),false);
CFG.map=1;
assert.equal(header(false).cascade,1);
assert.equal(header(true).cascade,undefined);
assert.equal(header(true).fracture,undefined);
assert.equal(header(false).bedrooms,undefined);
assert.equal(header(false).fracture,plans.fractureVersion(1));
// Include even the large playlists normally redirected by the browser.
for(let mode=0;mode<=26;mode++){
  const old=inspect(mode,2),current=inspect(mode,3);
  assert.notEqual(old.revision,current.revision,'Map cache cannot distinguish layouts');
  assert.deepEqual(current.legacy,old.legacy,'Changed original traversal or upper panes in mode '+mode);
  assert.equal(old.treads-current.treads,14);
  assert.equal(current.walls-old.walls,18);
  assert.equal(current.free,mode===15?22:26);
}
console.log('Old Town v2/v3 passed all 27 native mode IDs. Six new panes, 26 slots free (22 in Holdout).');
