// Deterministic workshop load test. Only the six foundation hits are scripted.
// The support graph, gravity, damage and pile placement run in the game.
(label)=>{
  const room=floorplan.rooms.get(10), pose=()=>[...room.parts,...room.roofs,...room.windows];
  if(!destruction||!room?.roofs)throw Error("Requires a local structural Ferro match");
  const hidden=p=>BOX_STATE.d[4*(p.i+1)]===255;
  if(label==="reset")startSim(false,MATCH);
  if(label==="intact"||label==="reset"){
    const ids=new Set();
    worldGroup.traverse(o=>{
      const tag=o.geometry?.attributes.bid;
      if(tag)for(let i=0;i<tag.count;i++)ids.add(tag.getX(i)-1);
      if(o.userData.partId!==undefined){
        if(!o.visible)throw Error('Hidden fixture at match start');
        ids.add(o.userData.partId);
      }
    });
    for(const r of floorplan.rooms.values())for(const p of [...r.parts,...r.roofs,...r.windows]){
      if(!ids.has(p.i)||hidden(p))throw Error("Missing "+p.role+' '+p.i);
    }
    for(let i=0;i<X.sim_ent_count();i++){
      X.sim_set_human(i,1,0,4,0,0,0,0,0,0,0,-1);
      if(soldiers[i]){
        soldiers[i].mesh.visible=false;
        if(soldiers[i].marker)soldiers[i].marker.visible=false;
      }
    }
    if(destruction.stats().breaks||destruction.stats().cover)throw Error("Debris survived a restart");
  }else if(label==="release"){
    X.sim_clear_events();
    for(const p of room.parts)if(p.role==="wall"&&p.y0===0)X.sim_sc_box_damage(p.i,X.sim_box_hp(p.i));
    destruction.afterTick(0);
    if(!room.roofs.every(hidden)||!pose().filter(p=>p.role==="wall").every(hidden))
      throw Error("Unsupported section remains visible");
    if(!floorplan.rooms.get(11).roofs.every(p=>!hidden(p)))throw Error("Unrelated roof fell");
  }else if(!["fall","impact","settled"].includes(label))throw Error("Unknown collapse phase");
  const t={release:5,fall:26,impact:45,settled:378}[label];
  if(t){
    while(destruction.stats().tick<t){X.sim_clear_events();simTick(null);}
    const s=destruction.stats();
    if(label==="fall"&&!s.rubble.active)throw Error("Missing falling pieces");
    if(label==="settled"&&(!s.impacts||!s.cover||s.chips.active||s.rubble.active))
      throw Error("Settlement failed "+JSON.stringify(s));
  }
  const {position:p,color:c,deckDust}=worldGroup.children.find(m=>m.material===MAT.ferroDeck).geometry.attributes;
  if(label==="intact")window.qaFerroDeckTint=c.array.slice();
  const baseline=window.qaFerroDeckTint,b=room.box,broken=label!=="intact"&&label!=="reset";
  let dimmed=0;
  for(let i=0;i<p.count;i++){
    const affected=broken&&p.getX(i)>b.x0&&p.getX(i)<b.x1&&p.getZ(i)>b.z0&&p.getZ(i)<b.z1;
    if(affected)dimmed++;
    if(deckDust.array[i]!== (affected?255:0))throw Error("Incorrect floor finish at "+label+" vertex "+i);
    for(let k=3*i;k<3*i+3;k++){
      if(affected?!(c.array[k]>0&&c.array[k]<baseline[k]):c.array[k]!==baseline[k])
        throw Error("Incorrect deck lighting at "+label+" vertex "+i);
    }
  }
  if(broken&&!dimmed)throw Error("Missing workshop slab");
  if(label==="reset")delete window.qaFerroDeckTint;
  return {...destruction.stats(),dimmed,piles:destruction.cover()};
}
