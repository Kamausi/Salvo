// node tools/test_vellara_beds.cjs — Old Town collision, upper paths and replay compatibility.
'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const read=name=>fs.readFileSync(path.join(__dirname,'../src',name));
const plans=vm.runInNewContext(read('environment/floorplan.js')+'\nSalvoRooms');
const support=vm.runInNewContext(read('environment/support.js')+'\nSalvoSupport');
const sim=new WebAssembly.Instance(new WebAssembly.Module(read('assets/sim.wasm'))).exports;
const header={map:0,fracture:3,cascade:2,floorplan:plans.revision};

function install(mode,options){
  sim.sim_set_map(0);sim.sim_set_mode(mode);sim.sim_set_rules(0);sim.sim_spectate(0);
  sim.sim_init(1123,0,1,1,10000);sim.sim_set_time_limit(0);
  const layout=plans.install(sim,{...header,...options});
  assert.equal(layout.rooms.size,22);
  return layout;
}

const near=(a,b,label)=>assert(Math.abs(a-b)<.00001,label+' '+a+' vs '+b);
const center=(p,axis)=>(p[axis+'0']+p[axis+'1'])/2;
const cross=face=>face[1]==='x'?'z':'x';
const point=(x,z)=>({x0:x,x1:x,z0:z,z1:z});
const margin=(a,b)=>Math.min(b.x0-a.x0,a.x1-b.x1,b.z0-a.z0,a.z1-b.z1);
const gap=(a,b)=>Math.max(b.x0-a.x1,a.x0-b.x1,b.z0-a.z1,a.z0-b.z1);

// Start each trip at the foot of the actual staircase. After this single
// placement use only quantized movement inputs, including the return trip.
function controller(){
  const memory=new Float32Array(sim.memory.buffer);
  for(let i=0;i<sim.sim_ent_count();i++){
    const e=sim.sim_ents()/4+i*sim.sim_ent_stride();
    sim.sim_set_human(i,1,memory[e+16],memory[e+18],0,0,0,0,0,0,0,-1);
  }
  sim.sim_get_move(0);
  const m=new Float32Array(sim.memory.buffer,sim.sim_move_buf(),33),idle=m.slice();
  const pack=v=>Math.round(v*32767)/32767;
  return (route,sprint,label)=>{
    m.set(idle);sim.sim_set_move(0);sim.sim_dbg_place(0,route[0].x,route[0].z,0);
    sim.sim_get_move(0);
    const health=sim.sim_sc_get(0,3);
    let peak=0;
    for(const target of route){
      for(let ticks=0;;ticks++){
        const dx=target.x-m[0],dz=target.z-m[2],d=Math.hypot(dx,dz);
        if(!m[26]||m[7]||m[8]<1.79||m[13]||m[21]||m[28]||sim.sim_sc_get(0,3)<health)
          assert.fail(label+' lost health or standing posture');
        if(m[6]&&d<.06&&Math.abs(m[1]-target.y)<.02)break;
        if(ticks>=240)assert.fail(label+' could not reach '+JSON.stringify(target));
        const speed=d<.06?0:1/Math.max(d,.24);
        sim.sim_clear_events();
        sim.sim_input_e(0,pack(dx*speed),pack(dz*speed),0,+sprint,0,0,0,pack(dx/(d||1)),0,pack(dz/(d||1)));
        sim.sim_tick();sim.sim_get_move(0);
        peak=Math.max(peak,Math.hypot(m[3],m[5]));
      }
    }
    assert(peak>(sprint?5.1:2),label+' never reached full speed');
  };
}

// Flood from the last stair waypoint on a 5 cm grid. Each candidate must
// fit a 90 cm wide square, leaving more clearance than a standing player.
// Check the middle of the long side, since Tanners has no foot-end aisle.
function checkPaths(room,interior,turn,bed,window,lane){
  const obstacles=room.parts.filter(p=>p.h>bed.y0&&p.y0<bed.y0+1.8);
  const cabinet=obstacles.find(p=>p.role==='cabinet');
  const tiles=room.parts.filter(p=>p.role==='floor'&&p.h===bed.y0);
  const targets=new Map([
    ['bedside',[bed,bed.face[1]]],
    ['window',[lane,cross(window.face)]]
  ]);
  if(cabinet)targets.set('cabinet',[cabinet,cross(cabinet.face)]);
  const queue=[[0,0,-1]],seen=new Set(),paths=[];
  for(let i=0;i<queue.length&&targets.size;i++){
    const [u,v]=queue[i],key=u+','+v;
    if(seen.has(key))continue;
    seen.add(key);
    const pos=point(turn.x+u/20,turn.z+v/20);
    if(margin(interior,pos)<.45||gap(pos,room.stairZone)<.45||
        obstacles.some(p=>gap(pos,p)<.45)||!tiles.some(p=>margin(p,pos)>=0))continue;
    for(const [name,[area,axis]] of targets){
      if(gap(pos,area)>=(name==='window'?0:.57)||Math.abs(center(pos,axis)-center(area,axis))>=.2)continue;
      targets.delete(name);
      // Follow the parents back to the landing and keep just the bends.
      const path=[];
      let dx,dz;
      for(let j=i;j>0;j=queue[j][2]){
        const [a,b,k]=queue[j],[prevX,prevZ]=queue[k];
        if(a-prevX!==dx||b-prevZ!==dz)
          path.push({x:turn.x+a/20,y:bed.y0,z:turn.z+b/20});
        dx=a-prevX;dz=b-prevZ;
      }
      const route=room.routes[0].concat(path.reverse());
      paths.push([name,route.concat(route.slice(0,-1).reverse())]);
    }
    queue.push([u+1,v,i],[u-1,v,i],[u,v+1,i],[u,v-1,i]);
  }
  assert.equal(targets.size,0,room.name+' cannot reach '+[...targets.keys()].join(', '));
  return paths;
}

function inspect(room,p){
  const {box:b,thickness:t,name}=room;
  const interior={x0:b.x0+t,x1:b.x1-t,z0:b.z0+t,z1:b.z1-t};
  const turn=room.routes[0].at(-1);
  assert.match(p.face,/^[+-][xz]$/);
  assert(p.width>=.92&&p.width<=1.44&&p.length>=1.95&&p.length<=2.04,name+' mattress');
  const axis=p.face[1],side=cross(p.face),head=axis+(p.face[0]==='+'?1:0);
  near(p[side+'1']-p[side+'0'],p.width+.14,name+' bed sides');
  near(p[axis+'1']-p[axis+'0'],p.length+.08+.06,name+' bed ends');
  near(p.y0,room.levels[1],name+' bed base');
  near(p.h-p.y0,.57,name+' bed height');
  assert(Math.abs(interior[head]-p[head])<=.15&&margin(interior,p)>.05,name+' head wall');
  assert(gap(p,room.stairZone)>.18&&gap(p,point(turn.x,turn.z))>1,name+' stairs');
  const windows=room.windows.filter(w=>w.bottom>p.y0);
  assert.equal(windows.length,1,name+' upstairs window');
  const [window]=windows,lane={...window},along=cross(window.face);
  const sign=window.face[0]==='+'?1:-1,normal=window.face[1];
  lane[along+'0']-=.29;lane[along+'1']+=.29;
  lane[normal+(sign>0?0:1)]=interior[normal+(sign>0?1:0)]-sign*1.04;
  assert(gap(lane,p)>0,name+' window approach');
  for(const other of room.parts)
    if(other!==p&&other.role!=='wall'&&other.h>p.y0&&other.y0<p.h)
      assert(gap(p,other)>.18,name+' bed too close to '+other.role);

  const decks=room.parts.filter(a=>a.role==='floor'&&a.h===p.y0&&margin(a,p)>0);
  assert.equal(decks.length,1,name+' must rest on exactly one floor');
  const graph=support.build([...room.parts,...room.roofs],{requireTwoFaces:true});
  assert(graph.active(p.i)&&graph.remove([decks[0].i]).includes(p.i),name+' detached from deck');
  assert(sim.sim_box_hp(p.i)>0,name+' missing native bed');
  const row=new Float32Array(sim.memory.buffer,sim.sim_boxes()+28*p.i,6);
  ['x0','y0','z0','x1','h','z1'].forEach((k,i)=>near(row[i],p[k],name+' collider '+k));
  return checkPaths(room,interior,turn,p,window,lane);
}

for(const mode of [0,15]){
  const old=install(mode),count=sim.sim_box_count();
  assert.equal(count,mode===15?678:674,'legacy native allocation');
  const current=install(mode,{bedrooms:1});
  assert.equal(sim.sim_box_count(),count+18);
  const follow=controller();
  let trips=0;
  for(const [id,room] of current.rooms){
    const previous=old.rooms.get(id);
    const beds=room.parts.filter(p=>p.role==='bed');
    assert.equal(beds.length,+(id===4||id===5||id>=8&&id<=23),room.name);
    const unchanged=room.parts.filter(p=>p.role!=='bed');
    assert.deepEqual(unchanged,previous.parts,room.name+' existing layout or IDs changed');
    assert.deepEqual(room.roofs,previous.roofs);
    assert.deepEqual(room.routes,previous.routes);
    assert.deepEqual(room.windows,previous.windows);
    for(const p of beds){
      assert(current.shellIds.has(p.i),room.name+' missing owner');
      for(const [goal,path] of inspect(room,p)){
        for(const sprint of [false,true]){
          follow(path,sprint,room.name+' '+goal+(sprint?' sprint':' walk'));
          trips++;
        }
      }
    }
  }
  assert.equal(trips,104); // 18 beds, 18 windows and 16 cabinets, walking and sprinting
  // Panes use IDs from 700. A full match must still be able to recycle a
  // fallen bed's native slot as rubble without colliding with the glass.
  const add=i=>sim.sim_sc_box_add(i-700,0,.1,.1,15,16,65);
  for(let i=sim.sim_box_count();i<700;i++)assert.equal(add(i),i);
  assert.equal(add(700),-1);
  const bed=current.rooms.get(22).parts.find(p=>p.role==='bed');
  sim.sim_sc_box_damage(bed.i,sim.sim_box_hp(bed.i));
  assert.equal(add(700),bed.i);
  assert.deepEqual(install(mode),old,'legacy replay changed after bedroom match');
  assert.throws(()=>install(mode,{bedrooms:2}),/bedroom/);
  assert.throws(()=>install(mode,{bedrooms:1,fracture:2,cascade:1}),/bedroom/);
  assert.notEqual(current.revision,old.revision,'bed geometry shares legacy cache key');
}
console.log('Old Town beds verified in modes 0 and 15. 208 round trips, all 18 beds follow their decks.');
