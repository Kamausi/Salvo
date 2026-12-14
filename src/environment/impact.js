// A short compression on landing. Only the camera offset pauses for the
// initial contact. Input, the game clock and all collision continue at 60 Hz.
const SalvoLanding=(()=>{
  const hold=.032, span=.315;
  let age=span,level=0,dx=0,dz=0;
  function reset(){age=span;level=dx=dz=0;}
  function hit(p,eye,speed,volume,kind){
    if(!(speed>3&&volume>.045))return;
    const x=p.x-eye.x,z=p.z-eye.z,y=p.y-eye.y;
    const distance=Math.hypot(x,y,z);
    if(!(distance<13))return;
    const coupling=kind==="wood"?.44:kind==="metal"?.72:1;
    const strength=Math.min(1,volume*speed*speed/26)*coupling*(1-distance/13)**1.36;
    // Let the strongest slab speak for a group of simultaneous contacts.
    if(strength<.055||strength<=level*(1-age/span))return;
    level=strength;age=0;
    const norm=Math.max(1,distance);
    dx=x/norm;dz=z/norm;
  }
  function apply(camera,dt,enabled){
    if(age>=span)return;
    if(!enabled){reset();return;}
    const phase=Math.max(0,age-hold);
    const impulse=level*Math.exp(-15*phase)*Math.cos(44*phase);
    // Project onto the current horizontal right vector of the YXZ camera.
    // A landing straight ahead should compress the view without a sideways roll.
    const yaw=camera.rotation.y,rx=Math.cos(yaw),rz=-Math.sin(yaw);
    const side=dx*rx+dz*rz;
    camera.position.y-=.044*impulse;
    camera.position.x+=rx*side*.013*impulse;
    camera.position.z+=rz*side*.013*impulse;
    camera.rotation.z+=side*.012*impulse;
    age+=dt;
  }
  return {hit,apply,reset};
})();
