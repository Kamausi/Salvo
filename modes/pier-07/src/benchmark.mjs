// On-device presentation cadence for the actual gameplay path.
// Deliberately avoid a synchronous GPU fence here. tools/capture.py measures
// a different quantity, the time to render and read a pixel back to the CPU.
import {take} from '../tools/take.mjs';

export function summarize(ms){
  const sorted=ms.slice().sort((a,b)=>a-b);
  const p=q=>sorted[Math.ceil(sorted.length*q)-1];
  return {frames:ms.length,meanFPS:1000*ms.length/ms.reduce((a,b)=>a+b,0),
    medianMs:p(.5),p95ms:p(.95),p99ms:p(.99),
    over17ms:ms.filter(n=>n>17).length,over33ms:ms.filter(n=>n>33.34).length};
}

export async function measure(app,frame){
  const {game,camera,post,renderer}=app;
  const next=()=>new Promise(ok=>requestAnimationFrame(ok));
  const check=()=>{if(document.hidden)throw Error('Keep the benchmark tab visible.')};
  const play=take(game,camera);
  // Draw the actual characters and materials once before collecting samples.
  post.reset();play(0);frame(0);
  const gl=renderer.getContext(),ext=gl.getExtension('WEBGL_debug_renderer_info');
  gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array(4));
  await next();
  const intervals=[];
  let hidden=false;
  const flag=()=>{hidden||=document.hidden};
  document.addEventListener('visibilitychange',flag);
  try{
    const start=await next();
    let prev=start;
    for(;;){
      check();
      if(hidden)throw Error('Tab was hidden. Run again in the foreground.');
      const t=(prev-start)*.001;
      play(Math.min(t,20));
      frame((intervals.at(-1)??16.67)*.001);
      const now=await next();
      intervals.push(now-prev);
      prev=now;
      if(now-start>=20000)break;
    }
    play(20);
    return {test:'Pier 07 / foreground animation frames',userAgent:navigator.userAgent,
      gpu:ext?gl.getParameter(ext.UNMASKED_RENDERER_WEBGL):'undisclosed',
      width:gl.drawingBufferWidth,height:gl.drawingBufferHeight,
      ...app.stats,...summarize(intervals),frameMs:intervals};
  }finally{
    document.removeEventListener('visibilitychange',flag);
  }
}
