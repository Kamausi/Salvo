// Local structural tests. Only the ground-level supports are removed by hand.
// The support graph, gravity, damage and pile placement run in the game.
(sample)=>{
  const [label,lastSide]=Array.isArray(sample)?sample:[sample,false];
  if(label==="reset")startSim(false,MATCH);
  // West Market Street shop and the occupied house across the lane, or
  // west and east dock workshops. Resolve again after native slot reset.
  const town=MAPID===0;
  const room=floorplan.rooms.get(town?16:10), control=floorplan.rooms.get(town?14:11);
  if(![0,1].includes(MAPID)||!destruction||!room?.roofs||!control?.roofs)
    throw Error("Requires a local structural Ferro or Vellara match");
  const solid=r=>[...r.parts,...r.roofs];
  const hidden=p=>BOX_STATE.d[4*(p.i+1)]===255;
  const ground=room.parts.filter(p=>p.y0===0&&(p.role==="wall"||p.role==="divider"));
  const survivor=lastSide&&ground.find(p=>p.face==="-x");
  if(lastSide&&(!survivor||!town||floorplan.cascade!==2))throw Error("Missing one-sided market layout");
  const supports=ground.filter(p=>p!==survivor);
  const broken=label!=="intact"&&label!=="reset";
  const fixtureIds=o=>o.userData.partIds??(o.userData.partId===undefined?[]:[o.userData.partId]);
  const idsOf=parts=>parts.map(p=>p.i);
  const evidence={building:room.id,reference:control.id,supports:idsOf(supports),
    roofs:idsOf(room.roofs),floors:idsOf(room.parts.filter(p=>p.role==="floor")),panes:idsOf(room.windows)};
  if(survivor)evidence.survivor=survivor.i;
  if(!supports.length||!room.roofs.length||(town&&!evidence.floors.length))throw Error("Missing structural fixture");
  if(label==="intact"||label==="reset"){
    const ids=new Set();
    const roofIds=town&&new Set([...floorplan.rooms.values()].flatMap(r=>idsOf(r.roofs)));
    worldGroup.traverse(o=>{
      const tag=o.geometry?.attributes.bid;
      if(tag)for(let i=0;i<tag.count;i++){
        const id=tag.getX(i)-1;
        if(roofIds&&roofIds.has(id)&&o.geometry.attributes.position.getY(i)<.4)
          throw Error("Roof owns a fitting at street level "+id);
        ids.add(id);
      }
      for(const id of fixtureIds(o)){
        if(!o.visible)throw Error("Hidden fixture at match start "+id);
        ids.add(id);
      }
    });
    for(const r of floorplan.rooms.values())for(const p of [...solid(r),...r.windows]){
      if(!ids.has(p.i)||hidden(p))throw Error("Missing "+r.name+" "+p.role+" "+p.i);
      if(p.role!=="glass"&&!(X.sim_box_hp(p.i)>0))throw Error("Missing native "+p.role+" "+p.i);
    }
    for(let i=0;i<X.sim_ent_count();i++){
      X.sim_set_human(i,1,0,4,0,0,0,0,0,0,0,-1);
      if(soldiers[i]){
        soldiers[i].mesh.visible=false;
        if(soldiers[i].marker)soldiers[i].marker.visible=false;
      }
    }
    const s=destruction.stats();
    if(s.pending||s.breaks||s.cover||s.panes||s.rubble.active||s.chips.active)throw Error("Debris survived a restart");
    if(label==="intact")window.qaCollapseControl=solid(control).map(p=>X.sim_box_hp(p.i));
  }else if(label==="release"){
    X.sim_clear_events();
    for(const p of supports)X.sim_sc_box_damage(p.i,X.sim_box_hp(p.i));
    destruction.afterTick(0);
    // Until each stage, the pending structure keeps the original native
    // solid, its visual owner and fittings. Direct breaks leave immediately.
    for(const p of solid(room))if(p.y0>0||supports.includes(p)){
      const held=destruction.queued(p.i);
      if(held&&(supports.includes(p)||hidden(p)||X.sim_box_hp(p.i)<=0))
        throw Error("Lost pending "+p.role+" "+p.i);
      if(!held&&(!hidden(p)||X.sim_box_hp(p.i)>0))throw Error("Unsupported "+p.role+" "+p.i+" remains");
    }
    if(!destruction.stats().pending)throw Error("Collapse was not staged");
    if(!destruction.stats().detached)throw Error("No support loss");
  }else if(!["fall","impact","settled"].includes(label))throw Error("Unknown collapse phase");
  const t={release:5,fall:26,impact:45,settled:378}[label];
  if(t){
    while(destruction.stats().tick<t){X.sim_clear_events();simTick(null);}
    const s=destruction.stats();
    if(label==="fall"&&!s.rubble.active)throw Error("Missing falling pieces");
    if(label==="impact"&&!s.impacts)throw Error("No impact by tick "+t);
    if(label==="settled"&&(!s.impacts||!s.cover||s.chips.active||s.rubble.active))
      throw Error("Settlement failed "+JSON.stringify(s));
  }
  if(survivor&&(hidden(survivor)||X.sim_box_hp(survivor.i)<=0||destruction.queued(survivor.i)))
    throw Error("Surviving wall lost visibility or collision at "+label);
  if(solid(control).some((p,k)=>hidden(p)||X.sim_box_hp(p.i)!==window.qaCollapseControl[k])||
     control.windows.some(hidden))throw Error("Unrelated building changed "+control.name);
  if(broken){
    if(label==="release"){
      if(!room.roofs.some(p=>destruction.queued(p.i)&&!hidden(p)))throw Error("Roof released early");
    }else if(destruction.stats().pending||!room.windows.every(hidden)||!room.roofs.every(hidden))throw Error("Detached glass or roof survived");
    worldGroup.traverse(o=>{
      const tags=fixtureIds(o);
      if(tags.length && o.visible===tags.some(i=>hidden({i})))throw Error("Fixture visibility "+tags);
    });
  }
  const piles=destruction.cover();
  for(const p of piles)if(!(X.sim_box_hp(p.i)>0))throw Error("Missing native pile "+p.i);
  let dimmed=0,relit=0;
  if(town){
    // Removing a wall can brighten the exposed edge while the loss of
    // a lamp dims the floor beneath it. Test locality and reversibility.
    const {position:p,color:c}=worldGroup.children.find(m=>m.material===MAT.entryTiles).geometry.attributes;
    if(label==="intact")window.qaTileTint=c.array.slice();
    const baseline=window.qaTileTint,b=room.box;
    if(c.array.length!==baseline.length)throw Error("Tile layout changed at "+label);
    for(let i=0;i<p.count;i++){
      let changed=false;
      for(let k=3*i;k<3*i+3;k++){
        if(!Number.isFinite(c.array[k]))throw Error("Invalid tile light at "+i);
        if(c.array[k]!==baseline[k])changed=true;
      }
      if(!changed)continue;
      if(!broken||p.getX(i)<b.x0||p.getX(i)>b.x1||p.getZ(i)<b.z0||p.getZ(i)>b.z1)
        throw Error("Unexpected tile light at "+label+" vertex "+i);
      relit++;
    }
    if(broken&&!relit)throw Error("Missing shop floor lighting response");
    if(label==="reset")delete window.qaTileTint;
  }else{
    const {position:p,color:c,deckDust}=worldGroup.children.find(m=>m.material===MAT.ferroDeck).geometry.attributes;
    if(label==="intact")window.qaFerroDeckTint=c.array.slice();
    const baseline=window.qaFerroDeckTint,b=room.box;
    // All four panels of this single-storey bay have the same delay.
    // Their lights must stay on through the first, wall-only failure.
    const dark=broken&&label!=="release";
    const lamps=ferroRoomLights(room);
    if(!lamps.length||lamps.some(l=>hidden({i:l.owner})!==dark))
      throw Error("Workshop lights out of step with roof at "+label);
    for(let i=0;i<p.count;i++){
      const affected=dark&&p.getX(i)>b.x0&&p.getX(i)<b.x1&&p.getZ(i)>b.z0&&p.getZ(i)<b.z1;
      if(affected)dimmed++;
      if(deckDust.array[i]!== (affected?255:0))throw Error("Incorrect floor finish at "+label+" vertex "+i);
      for(let k=3*i;k<3*i+3;k++){
        if(affected?!(c.array[k]>0&&c.array[k]<baseline[k]):c.array[k]!==baseline[k])
          throw Error("Incorrect deck lighting at "+label+" vertex "+i);
      }
    }
    if(dark&&!dimmed)throw Error("Missing workshop slab");
    if(label==="reset")delete window.qaFerroDeckTint;
  }
  // Check the real plate cuts during the fall. A visually similar grey
  // filler or a sole intact shell would still pass the box-state checks.
  let roofCells=0;
  if(town){
    scene.traverse(o=>{
      if(!evidence.roofs.includes(o.userData.roofPlate))return;
      if(!o.userData.stoneCore||!o.castShadow||!o.visible||!o.geometry.attributes.uv2)
        throw Error("Unfinished roof fragment at "+label);
      roofCells++;
    });
    if(label==="fall"&&roofCells<2)throw Error("Market roof did not split into closed pieces");
    if(!["fall","impact"].includes(label)&&roofCells)throw Error("Roof pieces outside collapse at "+label);
  }
  if(label==="reset")delete window.qaCollapseControl;
  return {...destruction.stats(),evidence,dimmed,relit,piles,roofCells};
}
