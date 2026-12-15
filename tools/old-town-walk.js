// Same local prediction and 33-float movement snapshot as Classic multiplayer.
// A walk never advances the match clock, AI, progression or weapon state.
function oldTownWalker(sim, plan) {
  const m = new Float32Array(sim.memory.buffer, sim.sim_move_buf(), 33);
  sim.sim_get_move(0);
  const idle = m.slice();
  const destinations = [
    {room:24, level:0},
    {room:24, level:1, tail:[[-.86,18.69],[-.99,19.75]], look:[-1.19,4.99,21.75]},
    {room:24, level:2, tail:[[-.86,18.69],[-.99,20.06]], look:[-.87,7.99,21.75]},
    {ground:{x:-1.25,y:0,z:-7.51}, look:[-.16,2.18,0]},
    {room:12, level:1, tail:[[-19,-28.26],[-20.36,-25.89]], look:[-22.14,3.56,-23.70]},
    {room:24, level:2, tail:[[-1.1,18.69],[-1.15,20.99]], look:[-1.16,7.91,18.30]},
    {ground:{x:-8.64,y:0,z:-27.56}, look:[-8.50,1.30,-25.29]},
    {ground:{x:-21.7,y:0,z:10.9}, look:[-23.55,1.24,9.23]},
    {ground:{x:1.25,y:0,z:7.51}, look:[.16,2.18,0]},
    {ground:{x:-5.75,y:0,z:-4.71}, look:[-3.62,1.03,-4.14]},
    {ground:{x:9.65,y:0,z:-22.53}, look:[8.8,1.35,-28.8]},
    {ground:{x:20.01,y:0,z:25.45}, look:[22.11,.985,22.43]},
    {ground:{x:-27.57421,y:0,z:23.54055}, look:[-25.9,1.84,1.65]},
    {ground:{x:22.94,y:0,z:13.49}, look:[18.7,1.22,8.51]},
    {ground:{x:-21.84,y:0,z:25.8}, look:[-23.72,1.02,27.54]},
    {ground:{x:-21.12,y:0,z:11.05}, look:[-19.615,.35,12.1]},
    {ground:{x:20.55,y:0,z:11.47}, look:[18.61,.68,11.2]},
  ];
  let yaw = 0, pitch = 0, phase = 0, stride = 0, lag = 0, roll = 0;
  const clamp = (n,limit) => Math.max(-limit,Math.min(limit,n));

  function move(x,z,dx,dy,dz) {
    sim.sim_clear_events();
    sim.sim_input_e(0,x,z,0,0,0,0,0,dx,dy,dz);
    sim.sim_predict_tick(0);
    sim.sim_get_move(0);
  }

  function visit(index) {
    // Only a ground pad can be selected directly. Climb the same staircase
    // witnesses as tools/test_environments.py for every upstairs shortcut.
    const {room,ground,level,tail=[],look} = destinations[index];
    const area = plan.rooms.get(room);
    const route = ground ? [ground] : level===0 ? [area.routes[0][0]]
      : [...area.routes.slice(0,level).flat(), ...tail.map(([x,z])=>({x,z,y:area.levels[level]}))];
    m.set(idle);
    sim.sim_set_move(0);
    sim.sim_dbg_place(0,route[0].x,route[0].z,0);
    sim.sim_get_move(0);
    for (const point of route) {
      for (let i=0; ; ++i) {
        const x=point.x-m[0], z=point.z-m[2], d=Math.hypot(x,z);
        if (d<.06 && m[6] && Math.abs(m[1]-point.y)<.02) break;
        if (!m[26] || i>=240) throw Error('Blocked route to '+area?.name+' at '+point.x+', '+point.z);
        const k=d<.06 ? 0 : 1/Math.max(d,.24);
        move(x*k,z*k,x/(d||1),0,z/(d||1));
      }
    }
    // The destination is already supported by the simulation. Stop on
    // this tick so a fast arrival never coasts past the camera mark.
    m[3]=m[4]=m[5]=0;
    sim.sim_set_move(0);
    move(0,0,0,0,1);
    const firstStep = area?.routes[0][1];
    const [tx,ty,tz] = look || [firstStep.x,firstStep.y+1.18,firstStep.z];
    yaw = Math.atan2(m[0]-tx,m[2]-tz);
    pitch = Math.atan2(ty-(m[1]+m[8]-.18),Math.hypot(tx-m[0],tz-m[2]));
    phase = stride = lag = roll = 0;
  }

  function turn(horizontal,vertical) {
    yaw -= horizontal;
    pitch = clamp(pitch-vertical,1.556);
  }

  function tick(right,forward,fast) {
    const sin=Math.sin(yaw), cos=Math.cos(yaw), cp=Math.cos(pitch);
    const k=(fast ? .75 : .38)/Math.max(1,Math.hypot(right,forward));
    const x=m[0], y=m[1], z=m[2], vy=m[4], grounded=m[6];
    move((right*cos-forward*sin)*k,(-right*sin-forward*cos)*k,-sin*cp,Math.sin(pitch),-cos*cp);
    // Derive body motion from actual displacement. Walking into a wall
    // stops the stride. Keep x/z at capsule center even at full lean.
    const dist=m[6] ? Math.hypot(x-m[0],z-m[2]) : 0;
    phase += dist*Math.PI/.72;
    stride += (Math.min(1,dist*30)-stride)*.18;
    roll += (clamp((m[3]*cos-m[5]*sin)*-.005,.016)-roll)*.14;
    lag = clamp((lag+y-m[1])*.78,.095);
    if (!grounded && m[6]) lag = clamp(lag+Math.min(0,vy)*.011,.10);
  }

  function pose(steady) {
    const bob = .016*stride*Math.sin(2*phase);
    return {x:m[0], y:m[1]+m[8]-.18+(steady ? 0 : lag+bob), z:m[2],
      pitch, yaw, roll:steady ? 0 : roll+.006*stride*Math.cos(phase)};
  }

  return {visit,turn,tick,pose,feet:m};
}

// Browser entry. Compiled after game.js in place of the normal lobby boot.
(async function launchWalk() {
  if (BOOT_FAILED) return;
  STATE='walk';
  $('menu').hidden=true;
  Object.assign(CFG,{team:1,map:0,mode:0,rules:0,weather:0,gfx:3,post:1,telemetry:0,music:0});
  applyQuality();
  const gate=$('walkGate'), enter=$('walkEnter'), pauseButton=$('walkPause'), stick=$('walkStick');
  const places=Array.from($('walkPlaces').children), held=new Set();
  const jump=new Map(places.map((button,i)=>{
    const k=button.querySelector('b').textContent;
    return [(/^[0-9]$/.test(k)?'Digit':'Key')+k,i];
  }));
  let active=false, lockedHere=false, steady=false, drag=null, joystick=null;
  let target=5, previous=0, elapsed=0, dirty=true;
  function steadyCam(value) {
    steady=value;
    document.documentElement.toggleAttribute('data-walk-steady',steady);
    $('walkMotion').setAttribute('aria-pressed',String(steady));
    $('walkMotionState').textContent=steady ? 'Steady camera on' : 'Steady camera off';
    dirty=true;
  }
  steadyCam(matchMedia('(prefers-reduced-motion: reduce)').matches);
  $('walkMotion').onclick=()=>steadyCam(!steady);
  await waitForBoot();
  if (BOOT_FAILED) return;
  startSim(false,{...matchHeader(false),seed:17075});
  X.sim_net_set_count(1);
  views();
  vm.visible=false;
  for (const s of soldiers) if (s) {
    s.mesh.visible=false;
    if(s.marker) s.marker.visible=false;
  }
  // Keep the normal renderer and environmental updates, with no match view.
  updateCamera=()=>{};
  updateSoldiers=updateTanks;
  const player=oldTownWalker(X,floorplan);
  const boots=makeWalkFeet(scene,WORLD_BOXES);
  const deadline=performance.now()+30000;
  while (typeof environmentTexturesReady==='function' && !environmentTexturesReady()) {
    if (performance.now()>deadline) throw Error('Could not decode Old Town textures');
    await new Promise(resolve=>setTimeout(resolve,50));
  }

  function clearInput() {
    held.clear();
    drag=joystick=null;
    stick.hidden=true;
    elapsed=0;
    previous=0;
  }

  function visit(i) {
    clearInput();
    player.visit(i);
    boots.reset();
    target=i;
    places.forEach((button,j)=>{
      if (j===target) button.setAttribute('aria-current','location');
      else button.removeAttribute('aria-current');
    });
    POST.resetMeter();
    resetCombatAudio();
    renderer.shadowMap.needsUpdate=true;
    dirty=true;
  }

  function resume(touch) {
    if (!BOOTED || active) return;
    if (!touch) requestLock();
    initAudio();
    clearInput();
    gate.hidden=true;
    pauseButton.hidden=!touch;
    active=true;
  }
  function suspend() {
    if (!active) return;
    active=false;
    clearInput();
    if (document.pointerLockElement===canvas) document.exitPointerLock?.();
    resetCombatAudio();
    AC?.suspend().catch(()=>{});
    pauseButton.hidden=true;
    $('walkAction').textContent='Resume walk';
    gate.hidden=false;
    enter.focus({preventScroll:true});
  }

  enter.onclick=e=>resume(e.pointerType==='touch'||TOUCH);
  pauseButton.onclick=suspend;
  places.forEach((button,i)=>button.onclick=()=>visit(i));
  addEventListener('blur',suspend);
  document.addEventListener('visibilitychange',()=>{if(document.hidden) suspend()});
  addEventListener('resize',()=>{dirty=true});
  document.addEventListener('pointerlockchange',()=>{
    const was=lockedHere;
    lockedHere=document.pointerLockElement===canvas;
    if (was && !lockedHere) suspend();
    if (!active && lockedHere) document.exitPointerLock?.();
  });
  addEventListener('mousemove',e=>{
    if (active && lockedHere) player.turn(e.movementX*.0022,e.movementY*.0022);
  });
  canvas.addEventListener('pointerdown',e=>{
    if (!active || lockedHere || e.button!==0) return;
    const p={id:e.pointerId,x:e.clientX,y:e.clientY,dx:0,dy:0};
    if (e.pointerType==='touch' && p.x<innerWidth/2 && !joystick) {
      joystick=p;
      stick.hidden=false;
      stick.style.left=p.x+'px';
      stick.style.top=p.y+'px';
      stick.firstElementChild.style.transform='none';
    } else if (!drag) drag=p;
    else return;
    canvas.setPointerCapture(e.pointerId);
  });
  canvas.addEventListener('pointermove',e=>{
    if (!active || lockedHere) return;
    if (e.pointerId===drag?.id) {
      const k=e.pointerType==='touch' ? .005 : .0035;
      player.turn((e.clientX-drag.x)*k,(e.clientY-drag.y)*k);
      drag.x=e.clientX;
      drag.y=e.clientY;
    } else if (e.pointerId===joystick?.id) {
      const x=e.clientX-joystick.x,y=e.clientY-joystick.y,r=Math.max(46,Math.hypot(x,y));
      joystick.dx=x/r;
      joystick.dy=y/r;
      stick.firstElementChild.style.transform='translate('+32*x/r+'px,'+32*y/r+'px)';
    }
  });
  for (const kind of ['pointerup','pointercancel','lostpointercapture']) canvas.addEventListener(kind,e=>{
    if (e.pointerId===drag?.id) drag=null;
    if (e.pointerId===joystick?.id) {joystick=null;stick.hidden=true}
  });

  addEventListener('keydown',e=>{
    if (e.altKey || e.ctrlKey || e.metaKey || !BOOTED) return;
    const code=e.code;
    if (code==='Enter' && !active && !e.target.closest('button')) resume(false);
    else if (code==='Escape' && active) suspend();
    else if (code==='KeyM' && !e.repeat) steadyCam(!steady);
    else if (jump.has(code) && !e.repeat) visit(jump.get(code));
    else if (active && /^(Key[WASD]|Arrow(Up|Down|Left|Right)|Shift(Left|Right))$/.test(code)) held.add(code);
    else return;
    e.preventDefault();
    e.stopImmediatePropagation();
  },true);
  addEventListener('keyup',e=>held.delete(e.code),true);

  function render(dt,now) {
    while (active && elapsed>=TICK) {
      player.turn((held.has('ArrowRight')-held.has('ArrowLeft'))*.03,
                  (held.has('ArrowDown')-held.has('ArrowUp'))*.024);
      player.tick(held.has('KeyD')-held.has('KeyA')+(joystick?.dx||0),
                  held.has('KeyW')-held.has('KeyS')-(joystick?.dy||0),
                  held.has('ShiftLeft')||held.has('ShiftRight'));
      elapsed-=TICK;
    }
    X.sim_set_view(0); // refresh render and footstep data after local prediction
    views();
    const pos=player.pose(steady);
    boots.update(dt,pos,player.feet,steady);
    camera.position.set(pos.x,pos.y,pos.z);
    camera.rotation.set(pos.pitch,pos.yaw,pos.roll,'YXZ');
    camera.updateMatrixWorld(true);
    camera.getWorldDirection(camDir);
    const m=player.feet;
    SalvoCloth.update(dt,{x:m[0],y:m[1],z:m[2]});
    if (++shadowFrame>=Q.every) {shadowFrame=0;renderer.shadowMap.needsUpdate=true}
    frameRest(dt,now);
    dirty=false;
  }

  function walkFrame(now) {
    if ((active || dirty) && !document.hidden) {
      const dt=previous ? Math.min(.2,(now-previous)/1000) : TICK;
      previous=active ? now : 0;
      if (active) elapsed+=dt;
      render(dt,now);
    }
    requestAnimationFrame(walkFrame);
  }
  visit(target);
  render(TICK,performance.now());
  BOOTED=true;
  $('walkAction').textContent='Enter Old Town';
  $('walkPlaces').hidden=false;
  enter.disabled=false;
  requestAnimationFrame(walkFrame);
})().catch(error=>{
  console.error(error);
  fatal('Old Town could not start. Please reopen the offline file in a WebGL 2 browser.');
});
