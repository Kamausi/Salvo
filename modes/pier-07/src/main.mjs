import {engine} from './engine.mjs';
import {makeGame} from './play.mjs';
import {prepareInfantry} from './infantry.mjs';
import {prepareAmbience} from './sound.mjs';
import {drawHUD} from './hud.mjs';

const $=id=>document.getElementById(id),canvas=$('view'),hud=$('hud'),ctx=hud.getContext('2d');
const args=new URLSearchParams(location.search),capture=args.has('capture'),low=args.has('low');
const menu=$('menu'),go=$('go'),restart=$('restart'),benchmark=$('benchmark');
// Only offer a return path when launched from SALVO. Top-level navigation
// keeps both renderers, input handlers and audio graphs in separate documents.
if(location.hash==='#from-salvo'){
  const home=$('home');
  home.href=(globalThis.pierFiles?'./':'../../')+'index.html#pier-return';
  home.hidden=false;
}
const dimensions=()=>{
  const ratio=low?1:devicePixelRatio;
  return [Math.round(+args.get('w')||innerWidth*ratio),Math.round(+args.get('h')||innerHeight*ratio)];
};

async function boot(){
  let [w,h]=dimensions();
  const [app]=await Promise.all([engine({canvas,w,h,low,capture,hdrCanvas:args.has('hdr')?$('hdr'):null}),prepareInfantry()]);
  const {camera,scene,colliders,render,renderer,post}=app;
  let state,mode='ready',last=0,scheduled=0;
  const game=makeGame({canvas,camera,scene,colliders,onState:s=>state=s,onPause:pause});
  scene.traverse(o=>{if(o.isSkinnedMesh)o.layers.enable(2)});
  function frame(dt){
    render(dt);
    ctx.clearRect(0,0,w,h);
    drawHUD(ctx,w,h,state,camera);
  }
  function resize(){
    if(mode==='benchmark')return;
    [w,h]=dimensions();hud.width=w;hud.height=h;
    app.resize(w,h);frame(0);
  }
  camera.position.set(.35,1.65,11.8);camera.rotation.set(.045,.245,0,'YXZ');
  resize();
  if(!capture){
    window.addEventListener('resize',resize);
    prepareAmbience();
  }
  function tick(now){
    if(mode!=='play')return;
    const dt=Math.min(.25,(now-last)*.001);
    last=now;
    game.step(dt);
    if(mode!=='play')return;
    frame(dt);
    if(state.done){
      mode='end';menu.hidden=false;go.textContent='Play again';restart.hidden=true;
      $('title').textContent=state.won?'SECURED':state.health<=0?'KIA':'TIME UP';
      $('kicker').textContent='PIER 07   /   AFTER ACTION';
      $('brief').textContent=state.hits+' of '+state.total+' eliminated  ·  '+state.score+' points  ·  '+state.elapsed.toFixed(1)+' seconds';
      scheduled=requestAnimationFrame(settle);
    }else scheduled=requestAnimationFrame(tick);
  }
  // Finish the visible outcome, with the simulation clock and score frozen.
  function settle(now){
    if(mode!=='end'||!game.settling||document.hidden)return;
    const dt=Math.min(.25,(now-last)*.001);last=now;
    game.step(dt);frame(dt);
    if(game.settling)scheduled=requestAnimationFrame(settle);
  }
  function begin(fresh){
    if(mode==='play'||mode==='benchmark')return;
    cancelAnimationFrame(scheduled);
    benchmark.hidden=true;
    if(fresh)game.start();else game.resume();
    post.reset();
    mode='play';menu.hidden=true;last=performance.now();scheduled=requestAnimationFrame(tick);
  }
  function pause(){
    if(mode!=='play'||state?.done)return;
    mode='pause';cancelAnimationFrame(scheduled);game.pause();
    menu.hidden=false;go.textContent='Resume';restart.hidden=false;
    $('title').textContent='PAUSED';$('kicker').textContent='PIER 07   /   SKIRMISH';
    $('brief').textContent=(state.total-state.hits)+' opponents left  ·  '+Math.ceil(state.seconds)+' seconds remaining';
  }
  const runTest=async()=>{
    if(mode==='benchmark')return;
    mode='benchmark';menu.hidden=true;
    try{
      const {measure}=await import('./benchmark.mjs');
      w=args.get('bench')==='4k'?3840:1920;h=w*9/16;
      hud.width=w;hud.height=h;app.resize(w,h);
      const result=await measure({...app,game},frame);
      window.salvo.benchmark=result;
      $('kicker').textContent=w+' × '+h+'   /   20-SECOND REPLAY';
      $('title').textContent=result.meanFPS.toFixed(1)+' FPS';
      $('brief').textContent='Median '+result.medianMs.toFixed(1)+' ms  ·  95th percentile '+result.p95ms.toFixed(1)+' ms';
      benchmark.textContent='Save results';
      benchmark.onclick=()=>{
        const a=document.createElement('a');
        a.href=URL.createObjectURL(new Blob([JSON.stringify(result,null,2)],{type:'application/json'}));
        a.download='pier07-'+h+'p.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);
      };
    }catch(error){
      $('title').textContent='TEST ENDED';$('brief').textContent=error.message;
    }finally{
      mode='end';menu.hidden=false;resize();
    }
  };
  benchmark.onclick=runTest;
  go.onclick=()=>begin(mode!=='pause');
  restart.onclick=()=>begin(true);
  window.addEventListener('keydown',e=>{
    if(capture||mode==='benchmark'||e.repeat)return;
    if(e.code==='Escape'||e.code==='KeyP'&&mode==='play')pause();
    else if((e.code==='Enter'||e.code==='KeyP'&&mode==='pause')&&mode!=='play'&&!e.target.closest('button,a,input,select'))go.click();
  });
  function controllerMenu(){
    if(mode!=='play'){
      const focused=!document.hidden&&document.hasFocus();
      const buttons=game.samplePad(focused?mode:'reset');
      if(buttons.start)go.click();
      if(buttons.restart)begin(true);
    }
    requestAnimationFrame(controllerMenu);
  }
  if(!capture)requestAnimationFrame(controllerMenu);
  document.addEventListener('pointerlockchange',()=>{if(!document.pointerLockElement)pause()});
  window.addEventListener('blur',pause);
  $('brief').textContent='Clear the pier in 90 seconds. Six enemy infantry are holding the route to the waterfront.';
  go.disabled=benchmark.disabled=false;menu.hidden=capture;
  window.salvo={...app,game,frame,get state(){return state},get mode(){return mode}};
  if(args.has('bench')&&!capture)await runTest();
}
boot().catch(e=>{console.error(e);$('brief').textContent='Could not load Pier 07. '+e.message;});
