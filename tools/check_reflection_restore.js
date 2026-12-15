// Test the live GPU texture behind every existing binding. Reading the RGBE
// source bytes would pass even if all filtered roughness levels went black.
async () => {
  const gl=renderer.getContext();
  const loss=gl.getExtension("WEBGL_lose_context");
  if(!loss)throw Error("WEBGL_lose_context is unavailable");
  if(renderer.getRenderTarget())throw Error("Finish the frame before testing context loss");
  const sites=new Map(Array.from(shopReflections,([name,texture])=>[texture,name]));
  ENV_T.forEach((tex,i)=>{if(tex)sites.set(tex,"sky-"+i);});
  if(sites.size!==pmremSources.size||!sites.has(ENV))throw Error("Missing live probe or sky");
  const targets=Array.from(pmremSources.keys());
  async function measure(target){
    const {texture,width,height}=target;
    const site=sites.get(texture);
    if(!site||texture.type!==THREE.HalfFloatType)throw Error("Unexpected probe target");
    if((site.startsWith("sky-")?ENV_T[Number(site.slice(4))]:shopReflections.get(site))!==texture)
      throw Error("Disconnected "+site);
    // r187 uses six faces and an explicit mip chain, one framebuffer
    // per face and level. readRenderTargetPixels reads level zero only.
    const levels=texture.mipmaps;
    if(!target.isWebGLCubeRenderTarget||!levels.length)throw Error("Missing filtered cubemap");
    const pixels=new Float32Array(24*levels.reduce((n,r)=>n+r.width*r.height,0));
    let offset=0;
    try{
      for(let face=0;face<6;face++)for(const [level,r] of levels.entries()){
        renderer.setRenderTarget(target,face,level);
        gl.readPixels(0,0,r.width,r.height,gl.RGBA,gl.FLOAT,pixels,offset);
        const error=gl.getError();
        if(error)throw Error("Probe readback error "+error+" on "+site);
        offset+=4*r.width*r.height;
      }
    }finally{renderer.setRenderTarget(null);}
    const hash=await crypto.subtle.digest("SHA-256",pixels);
    let lit=0;
    for(let i=0;i<pixels.length;i+=4)if(pixels[i]+pixels[i+1]+pixels[i+2]>0)lit++;
    if(lit<pixels.length/16||!pixels.every(Number.isFinite))throw Error("Invalid reflection atlas "+site);
    return {site,width,height,levels:levels.length,lit,sha256:Array.from(new Uint8Array(hash),n=>n.toString(16).padStart(2,"0")).join("")};
  }
  const before=await Promise.all(targets.map(measure));
  await new Promise((resolve,reject)=>{
    const timer=setTimeout(()=>reject(Error("WebGL restore timed out")),60000);
    renderer.domElement.addEventListener("webglcontextrestored",()=>{
      clearTimeout(timer);
      resolve();
    },{once:true});
    renderer.domElement.addEventListener("webglcontextlost",()=>{
      setTimeout(()=>loss.restoreContext(),100);
    },{once:true});
    loss.loseContext();
  });
  if(gl.isContextLost())throw Error("Lost context after restore event");
  const after=await Promise.all(targets.map(measure));
  for(let i=0;i<after.length;i++)
    if(after[i].sha256!==before[i].sha256)throw Error("Changed reflection after context loss on "+before[i].site);
  return after;
}
