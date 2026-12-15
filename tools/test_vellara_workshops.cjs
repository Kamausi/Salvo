// node tools/test_vellara_workshops.cjs
// Sun and rain share the native floorplan. Check the same ground views in
// the static layout, the fracture layout, and after opening both roofs.
'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const root=path.resolve(__dirname,'..');
const read=file=>fs.readFileSync(path.join(root,file));
const rooms=vm.runInNewContext(read('src/environment/floorplan.js')+'\nSalvoRooms');
const wasm=new WebAssembly.Module(read('src/assets/sim.wasm'));
const list=read('tools/test_environments.py').toString().match(/^TANNERS_LANE\s*=\s*\[([\s\S]*?)^\]/m);
assert(list,'Missing TANNERS_LANE capture list');
// Reject unrecognised rows instead of silently skipping a new viewpoint.
const marks=list[1].replace(/#.*/g,'').trim().split(/\n+/).filter(s=>s.trim()).map(row=>{
  const match=row.match(/^\s*\(\s*['"]([^'"]+)['"],\s*\[([^\]]+)\],\s*([\d.]+)\s*\),?\s*$/);
  assert(match,'Unsupported Tanners’ Lane mark '+row);
  const [,name,coords,lens]=match,values=coords.split(',').map(Number);
  assert(values.length===5&&values.every(Number.isFinite)&&lens>0&&lens<180,name);
  return [name,...values];
});
assert(marks.length===16&&new Set(marks.map(m=>m[0])).size===marks.length,'Missing or duplicate camera names');

const checkSight=require('./standing_sight.cjs');

function check(layout){
  const X=new WebAssembly.Instance(wasm).exports;
  X.sim_set_map(0);X.sim_set_mode(0);X.sim_init(17075,0,1,1,30);
  const plan=rooms.install(X,{map:0,floorplan:rooms.revision,...layout});
  const m=new Float32Array(X.memory.buffer,X.sim_move_buf(),33);
  const boxes=new Float32Array(X.memory.buffer,X.sim_boxes(),7*X.sim_box_count());
  X.sim_get_move(0);
  const idle=m.slice();
  function visit([name,x,z,...target]){
    const sign=Math.sign(x),room=plan.rooms.get(sign<0?22:23);
    const {cx,cz,w}=room.box,door=cx-sign*w/2;
    m.set(idle);X.sim_set_move(0);
    X.sim_dbg_place(0,door-sign*.68,cz,0);
    // Only the point on the street is placed. Cross the middle of the
    // threshold before walking to the requested position on the shop floor.
    for(const [tx,tz] of [[door+sign,cz],[x,z]]){
      for(let n=0;;n++){
        X.sim_get_move(0);
        assert(m[26]&&m[6]&&!m[7]&&Math.abs(m[1])<.001&&Math.abs(m[8]-1.8)<.001,name+' stance');
        const dx=tx-m[0],dz=tz-m[2],d=Math.hypot(dx,dz);
        if(d<.015)break;
        assert(n<180,name+' cannot reach camera through '+room.name);
        const k=.64/Math.max(d,.3);
        X.sim_clear_events();
        X.sim_input_e(0,k*dx,k*dz,0,0,0,0,0,dx/d,0,dz/d);
        X.sim_predict_tick(0);
      }
    }
    checkSight(boxes,[x,1.62,z],target,name);
    checkSight(boxes,[m[0],m[1]+m[8]-.18,m[2]],target,name);
  }
  marks.forEach(visit);
  if(plan.destructible){
    for(const id of [22,23]){
      const {i}=plan.rooms.get(id).roofs[0],hp=X.sim_box_hp(i);
      assert(hp>0);
      X.sim_sc_box_damage(i,hp);
      assert(boxes[i*7+4]<0,'roof did not clear');
    }
    marks.forEach(visit);
  }
}
check({});
const fracture=rooms.fractureVersion(0);
check({fracture,cascade:rooms.cascadeVersion(0,fracture),bedrooms:1});
console.log('Tanners’ Lane:',marks.length,'standing approaches and sightlines passed across three layouts.');
