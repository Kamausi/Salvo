async frames=>{
  const Math=Object.create(globalThis.Math);
  /* WALK_SOURCE */
  // Run with the original build's WASM and room helpers. No canvas or game render.
  const {instance:{exports:X}} = await WebAssembly.instantiate(Uint8Array.from(atob(WASM_B64), c => c.charCodeAt(0)));
  const MAPID=0, SIM_MODE=0, STATE='walk', CFG={vol:1,sfx:1,amb:1};
  // Default walk profile. The starting profile affects native walking speed.
  X.sim_set_loadout(0);
  X.sim_set_class(0,4,33,0,73,2,1);
  X.sim_set_gear(0,0,-1);
  X.sim_set_map(MAPID);
  X.sim_set_mode(SIM_MODE);
  X.sim_spectate(0);
  X.sim_set_rules(0);
  X.sim_init(17075,0,1,1,30);
  X.sim_set_view(0);
  X.sim_set_time_limit(600);
  const fracture=SalvoRooms.fractureVersion(MAPID);
  const plan=SalvoRooms.install(X,{map:MAPID,fracture,cascade:SalvoRooms.cascadeVersion(MAPID,fracture),
                                  bedrooms:1,floorplan:SalvoRooms.revision});
  X.sim_net_set_count(1);
  const player=oldTownWalker(X,plan);
  const F=new Float32Array(X.memory.buffer),ES=X.sim_ent_stride();
  const acousticFooting=vellaraFooting(plan);
  const ACOUSTICS=new SalvoCombatAudio.World(),FOOTSTEPS=new SalvoCombatAudio.Steps();
  const camera={},document={hidden:false},combatAudioFocused=true,PHOTO={},NET={},KCAM=false;
  let acousticMap=-1,acousticRefresh=0,acousticInterior=0;
  function mOut(){return null;}
  const WORLD_AUDIO=null,WORLD_SOURCES=new SalvoWorldAudio.Sources();
  function visualAudioSources(sources){if(sources.length)throw Error('Unexpected world audio');}
  let cue;
  const AUDIO_SCENE={update(mix){cue.mix=mix;}};
  const COMBAT_AUDIO={play(kind,surface,opts){
    if(kind!=='step'||!opts.own||cue.sound)throw Error('Invalid local event');
    cue.sound={kind,surface,opts};
  }};
  function trace(rows,visit,now){
    player.visit(visit);
    FOOTSTEPS.reset();
    WORLD_SOURCES.reset();
    acousticRefresh=0;
    const result=[];
    let elapsed=0;
    for(const r of rows){
      const prev=now;
      now=r.tickTime??(now+1000/24);
      const dt=r.frame?(now-prev)/1000:1/60;
      elapsed+=dt;
      player.turn(r.mouse[0]*.0022,r.mouse[1]*.0022);
      const k=r.movement;
      while(elapsed>=1/60){
        player.tick((k==='d')-(k==='a'),(k==='w')-(k==='s'),false);
        elapsed-=1/60;
      }
      X.sim_set_view(0);
      const {x,y,z,pitch,yaw,roll}=player.pose(false);
      if(!(Math.hypot(x-r.eye[0],y-r.eye[1],z-r.eye[2],pitch-r.rotation[0],yaw-r.rotation[1],roll-r.rotation[2])<=1e-6))return null;
      camera.position={x,y,z};
      cue={frame:r.frame};
      updateCombatAudio(dt);
      result.push(cue);
    }
    return result;
  }
  // The first frame after a visit uses one tick. At 24 fps the following
  // frames alternate two and three 60 Hz ticks. Replay the recorded clock.
  function replay(rows,index){
    if('tickTime' in rows[0]){
      const key=rows[0].visit;
      const visit=key?.length===1?'1234567890BFGHJKL'.indexOf(key.toUpperCase()):-1;
      if(visit<0||!rows.every(r=>Number.isFinite(r.tickTime)))throw Error('Incomplete timing in shot '+index);
      const result=trace(rows,visit,0);
      if(!result)throw Error('Camera path differs from the recorded clock in shot '+index);
      return result;
    }
    // The first reel stored controls and poses only. Roundoff can put an
    // exact tick boundary on either side. Test both clocks and, if necessary,
    // a clock that crossed a power of two during a four-second cut. Keep
    // only an exact replay of the recorded eyes and camera rotations.
    const visit=[3,7,4,2,8][index];
    const clocks=[32768,65536];
    for(const start of clocks){
      const result=trace(rows,visit,start);
      if(Array.isArray(result))return result;
    }
    for(const start of clocks)for(let n=1;n<96;n++){
      const result=trace(rows,visit,start-(n+.5)*1000/24);
      if(Array.isArray(result))return result;
    }
    throw Error('Camera path differs from the original native walk in shot '+index);
  }
  const shots=frames.map(replay);
  const report={cuts:shots.map((rows,i)=>({
    shot:i,matchedFrames:rows.length,
    steps:rows.filter(r=>r.sound).map(r=>({frame:r.frame,material:r.sound.surface,at:i*4+r.frame/24})),
    interior:[Math.min(...rows.map(r=>r.mix.interior)),Math.max(...rows.map(r=>r.mix.interior))]
  }))};
  if(!globalThis.OfflineAudioContext)return report;

  // Give the live mixer's AudioParam and source scheduling the recorded time.
  // Visits reset all voices and acoustic envelopes, so render a fresh graph
  // per cut. Only the choice of step sample needs a deterministic RNG.
  const rate=48000;
  const rng=new SalvoRuntimeContracts.SeededRandom(17075);
  Math.random=()=>rng.next();
  const pcm=new Float32Array(2*rate*4*shots.length);
  let next=0, peak=0;
  for(const rows of shots){
    const ctx=new OfflineAudioContext(2,rate*4,rate);
    let time=0;
    const clock={sampleRate:rate,state:'running',get currentTime(){return time;}};
    for(const fn of ['createConvolver','createGain','createBufferSource','createBuffer','createBiquadFilter'])
      clock[fn]=ctx[fn].bind(ctx);
    const output=ctx.createGain(), effects=ctx.createGain(), ambience=ctx.createGain();
    output.connect(ctx.destination);
    effects.connect(output);
    ambience.connect(output);
    output.gain.value=CFG.vol;
    effects.gain.value=.55*CFG.sfx;
    ambience.gain.value=.55*CFG.amb;
    const mixer=SalvoAcousticScene.create(clock,{effects,ambience,output});
    const foley=SalvoCombatAudio.create(clock,effects,RiposteFoley);
    const materials=new Set(rows.filter(r=>r.sound).map(r=>r.sound.surface));
    for(const surface of materials){
      if(!await foley.prepare('step',surface))throw Error('Missing step bank for '+surface);
    }
    for(const r of rows){
      time=r.frame/24;
      mixer.update(r.mix);
      if(r.sound&&!foley.play(r.sound.kind,r.sound.surface,r.sound.opts))
        throw Error('Could not render contact at '+r.frame);
    }
    if(!mixer.stats.reverb||mixer.stats.voices!==2||foley.stats.dropped)
      throw Error('Incomplete scene audio '+mixer.stats.error);
    const rendered=await ctx.startRendering();
    const left=rendered.getChannelData(0),right=rendered.getChannelData(1);
    for(let j=0;j<rendered.length;j++){
      // Click protection on both sides of the cut, with no timeline overlap.
      const gain=Math.min(1,j/(.008*rate),(rendered.length-1-j)/(.008*rate));
      pcm[next++]=left[j]*gain;
      pcm[next++]=right[j]*gain;
      peak=Math.max(peak,Math.abs(pcm[next-2]),Math.abs(pcm[next-1]));
    }
  }
  if(!(Number.isFinite(peak)&&peak>0)||next!==pcm.length)throw Error('Invalid audio render');
  // Keep the game's relative levels. One peak trim across the complete reel.
  const trim=10**(-3/20)/peak;
  const samples=new Uint8Array(2*pcm.length),view=new DataView(samples.buffer);
  for(let i=0;i<pcm.length;i++)view.setInt16(2*i,Math.round(pcm[i]*trim*32767),true);
  let binary='';
  for(let j=0;j<samples.length;j+=16384)binary+=String.fromCharCode(...samples.subarray(j,j+16384));
  return {...report,sampleRate:rate,trim,pcm:btoa(binary)};
}
