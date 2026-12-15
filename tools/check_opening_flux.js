// Evaluate after test_environments.LOAD. By default verify the whole cycle.
// For matched SHOT captures use 'break', optionally 'recovered' after
// WEBGL_lose_context, and then 'reset' with freeze=true.
(phase)=>{
  phase??='all';
  if(MAPID!==0||!destruction||!floorplan.destructible||X.sim_event_count()||NET.on)
    throw Error('Expected a local Old Town match with an empty event queue');
  if(!['all','break','recovered','reset'].includes(phase))throw Error('Unknown pane review phase');
  const room=floorplan.rooms.get(13),control=floorplan.rooms.get(12);
  const pane=room.windows.find(w=>w.bottom<room.levels[1]);
  const sheet=worldGroup.children.find(o=>o.material===MAT.ferroCasement);
  if(!pane||!sheet?.geometry.attributes.bid?.array.includes(pane.i+1))
    throw Error('Missing ground-floor Well Street glass owner');
  const x=(pane.x0+pane.x1)/2,y=(pane.bottom+pane.top)/2,z=(pane.z0+pane.z1)/2;
  const result={room:room.id,name:room.name,control:control.id,pane:pane.i,centre:[x,y,z],weather:WEATHER};
  const keys=['vellaraWashCoat','vellaraOak'];
  const attributes=key=>worldGroup.children.find(o=>o.material===MAT[key]).geometry.attributes;
  const pending=phase==='reset'||phase==='recovered';
  if(window.qaOpeningFlux&&window.qaOpeningFlux.match!==MATCH)delete window.qaOpeningFlux;
  const state=pending?window.qaOpeningFlux:{match:MATCH,bytes:{},versions:{}};
  if(state?.match!==MATCH||!pending&&window.qaOpeningFlux)
    throw Error('Unexpected match or pending pane review');
  const wallIds=r=>new Set(r.parts.filter(p=>p.role==='wall').map(p=>p.i+1));
  const target=wallIds(room),other=wallIds(control);
  function compare(broken){
    if(destruction.stats().panes!==Number(broken)||destruction.stats().breaks||
       BOX_STATE.d[4*(pane.i+1)]!==(broken?255:0))throw Error('Unexpected structural state');
    const report={};
    for(const key of keys){
      const {position:p,bid,openingFlux:flux}=attributes(key),old=state.bytes[key],now=flux.array;
      if(old.length!==now.length||flux.version<=state.versions[key])throw Error('Stale '+key);
      state.versions[key]=flux.version;
      const row=report[key]={vertices:0,controlVertices:0,changed:0,peakByteGain:0};
      const inside=(i,b)=>p.getX(i)>b.x0&&p.getX(i)<b.x1&&p.getZ(i)>b.z0&&p.getZ(i)<b.z1;
      const wall=key==='vellaraWashCoat';
      for(let i=0;i<p.count;i++){
        const local=p.getY(i)<room.levels[1]&&(wall?target.has(bid.getX(i)):inside(i,room.box));
        if(local)row.vertices++;
        if(wall?other.has(bid.getX(i)):inside(i,control.box))row.controlVertices++;
        const j=i*3,r=now[j]-old[j],g=now[j+1]-old[j+1],b=now[j+2]-old[j+2];
        if(!r&&!g&&!b)continue;
        if(!broken||!local||Math.min(r,g,b)<0)throw Error('Unexpected flux change '+key+' '+i);
        row.changed++;
        if(Math.max(r,g,b)>row.peakByteGain){
          row.peakByteGain=Math.max(r,g,b);
          row.at=[p.getX(i),p.getY(i),p.getZ(i)];
          row.before=Array.from(old.subarray(j,j+3));
          row.after=Array.from(now.subarray(j,j+3));
        }
      }
      if(!row.controlVertices||broken&&!row.changed)throw Error('Missing control or response on '+key);
    }
    return report;
  }
  function reset(){
    delete window.qaOpeningFlux;
    startSim(false,MATCH);views();
    for(const s of soldiers)if(s){s.mesh.visible=false;if(s.marker)s.marker.visible=false;}
  }
  if(phase==='recovered'){
    if(destruction.stats().panes!==1||BOX_STATE.d[4*(pane.i+1)]!==255)
      throw Error('Restored a broken pane after graphics reset');
    for(const key of keys){
      const flux=attributes(key).openingFlux.array,expected=state.broken[key];
      if(flux.length!==expected.length||flux.some((v,i)=>v!==expected[i]))
        throw Error('Changed opening light after graphics reset on '+key);
    }
    return {...result,retained:true};
  }
  if(!pending){
    if(destruction.stats().panes||destruction.stats().breaks||BOX_STATE.d[4*(pane.i+1)])
      throw Error('Expected intact glass and structure');
    for(const key of keys){
      const {openingFlux:flux}=attributes(key);
      if(!flux?.normalized||!(flux.array instanceof Uint8Array))throw Error('Missing flux on '+key);
      state.bytes[key]=flux.array.slice();state.versions[key]=flux.version;
    }
    const {nx,nz}=facesOf(room.box).find(f=>f.id===pane.face);
    const checksum=X.sim_checksum(),event=new Float32Array(X.memory.buffer,X.sim_events(),8);
    const saved=event.slice();
    try{
      // Feed a replay segment directly across this pane's query sensor.
      // The live destruction controller handles the hit and light updates.
      try{
        event.set([1,x-.4*nx,y,z-.4*nz,x+.4*nx,y,z+.4*nz,0]);
        X.sim_net_set_events(1);
        destruction.afterTick(0);
      }finally{X.sim_clear_events();event.set(saved);}
      if(checksum!==X.sim_checksum())throw Error('Pane changed native simulation');
      result.nativeChecksum=checksum;
      result.broken=compare(true);
    }catch(error){reset();throw error;}
    if(phase==='break'){
      state.broken=Object.fromEntries(keys.map(key=>[key,attributes(key).openingFlux.array.slice()]));
      window.qaOpeningFlux=state;
      return result;
    }
  }
  reset();
  result.restored=compare(false);
  return result;
}
