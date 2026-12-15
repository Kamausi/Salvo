// The highest intact roof or awning stops both falling streaks and
// the material film. Store sixteenths of a metre, nearest-filtered so a
// missing roof quadrant cannot wet its neighbour. No per-frame raycasts.
const SalvoShelter=(()=>{
  const n=512, bytes=new Uint8Array(n*n);
  const texture=new THREE.DataTexture(bytes,n,n,THREE.RedFormat,THREE.UnsignedByteType);
  texture.magFilter=texture.minFilter=THREE.NearestFilter;
  texture.generateMipmaps=false;
  const uniforms={uShelter:{value:texture},uShelterScale:{value:0}};
  let half=0, texels=0, active=[];
  function build(){
    bytes.fill(0);
    const edge=u=>Math.max(0,Math.min(n,Math.ceil((u+half)*texels-.5)));
    const centre=i=>(i+.5)/texels-half;
    const pack=h=>Math.min(255,Math.round(h*16));
    for(const a of active){
      if(a.lost)continue;
      const lo=edge(a.x0), hi=edge(a.x1), end=edge(a.z1);
      const flat=a.heightAt?0:pack(a.h);
      for(let z=edge(a.z0);z<end;z++){
        const row=z*n;
        for(let x=lo;x<hi;x++){
          const h=a.heightAt?pack(a.heightAt(centre(x),centre(z))):flat;
          if(bytes[row+x]<h)bytes[row+x]=h;
        }
      }
    }
    texture.needsUpdate=true;
  }
  function reset(plan,radius,wet,awnings=[]){
    active=[];
    // Leave a dry border for scenery beyond the playable square.
    half=radius+1;texels=n/(half*2);
    if(wet)for(const room of plan.rooms.values()){
      // Copy bounds once. Weather state never mutates the simulation graph.
      for(const p of [...(room.roofs||[room.box]),...room.parts.filter(p=>p.role==='floor'||p.role==='landing')]){
        const {i,x0,x1,z0,z1,h}=p;
        active.push({i,x0,x1,z0,z1,h,lost:false});
      }
    }
    if(wet)for(const {i,x0,x1,z0,z1,heightAt} of awnings){
      active.push({i,x0,x1,z0,z1,heightAt,lost:false});
    }
    uniforms.uShelterScale.value=active.length ? 1/(half*2) : 0;
    build();
  }
  function changed(removed){
    // A seek can replace one missing piece with another at equal set size.
    let dirty=false;
    for(const p of active){
      const gone=removed.has(p.i);
      if(!!p.lost!==gone){p.lost=gone;dirty=true;}
    }
    if(dirty)build();
  }
  function at(x,z){
    if(!active.length||x<=-half||x>=half||z<=-half||z>=half)return 0;
    const j=Math.floor((z+half)*texels)*n+Math.floor((x+half)*texels);
    return bytes[j]/16;
  }
  return {uniforms,reset,changed,at};
})();
