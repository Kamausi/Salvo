// Optional Old Town walk only. These are environmental boots worn by the
// walking camera. No operator, rig, first-person model or simulation changes.
function makeWalkFeet(scene, boxes) {
  const root=new THREE.Group();
  root.name='Old Town walking clothes';
  root.visible=false;
  const identity=new THREE.Matrix4(), tau=2*Math.PI;
  const clamp=(n,lo,hi)=>Math.min(hi,Math.max(lo,n));
  const sides=[-1,1].map(side=>({
    side, shoe:new THREE.Group(),
    batches:{plain:new Batch(), metal:new Batch(), vellaraTravel:new Batch()}
  }));

  // Route the actual last, welt, eyelets, heel, tongue and laces into two
  // movable groups. Discard only the static prop's household placement.
  const worldBatches=BK;
  try {
    BK={};
    for (const key of Object.keys(sides[0].batches)) {
      BK[key]={add(geometry,matrix,color,ao) {
        const foot=sides[matrix.elements[12]<0?0:1];
        // Use a dark oiled hide. Keep the original sole and brass.
        foot.batches[key].add(geometry,identity,key==='vellaraTravel'?'#adbdcc':color,ao);
      }};
    }
    vellaraBoots(face('walk',0,0,0,1,1),0,0,17075);
  } finally {
    BK=worldBatches;
  }

  // Draw the same cotton duck as the hanging coats. Sample only its
  // unprinted weave. Model the hem, stacked folds, leg seam and knee creases.
  function makeTrouser(side) {
    // Height from ankle tuck through high waist, half-width, depth.
    const bands=[
      [.17,.031,.034],[.208,.04,.039],[.24,.045,.042],[.248,.051,.045],
      [.252,.068,.058],[.261,.071,.061],[.272,.065,.056],[.286,.059,.054],
      [.30,.071,.068],[.32,.077,.071],[.335,.072,.067],[.364,.076,.073],
      [.402,.077,.074],[.437,.068,.064],[.454,.073,.072],[.473,.067,.065],
      [.496,.074,.078],[.525,.078,.081],[.545,.076,.071],[.566,.079,.080],
      [.617,.087,.093],[.687,.096,.102],[.783,.103,.112],[.881,.113,.126],
      [.955,.119,.124],[1.03,.123,.126],[1.12,.128,.128],[1.31,.124,.115]
    ];
    const segments=24, count=bands.length*(segments+1);
    const g=new THREE.BufferGeometry();
    const positions=new THREE.BufferAttribute(new Float32Array(count*3),3);
    const uv=new THREE.BufferAttribute(new Float32Array(count*2),2);
    const color=new THREE.BufferAttribute(new Float32Array(count*3),3);
    const rest=new Float32Array(count*3), indices=[];
    const base=lin('#706f57');
    for (let j=0,i=0;j<bands.length;j++) {
      const [h,w,d]=bands[j];
      for(let k=0;k<=segments;k++,i++) {
        const u=k/segments, a=tau*u;
        const seam=k===(side>0?6:18);
        const bunch=Math.exp(-(((h-.30)*15)**2))+.63*Math.exp(-(((h-.48)*18)**2));
        const fold=Math.cos(6*a+.54*side+.5*Math.sin(37*h))+Math.sin(3*a-17*h);
        const wrinkle=Math.sin(82*h+1.9*Math.sin(a+.55*side));
        const r=1+.037*fold+.056*bunch*wrinkle+(seam?.034:0);
        rest[3*i]=w*Math.sin(a)*r;
        rest[3*i+1]=h+bunch*(.006*Math.sin(a+j*.27)+.004*Math.sin(a*3+2*side));
        rest[3*i+2]=d*Math.cos(a)*r;
        const value=(seam?1.26:1)*(j<4?.54:j===4?.71:1)*(1+.09*fold+.20*bunch*wrinkle);
        color.setXYZ(i,base.r*value,base.g*value,base.b*value);
        uv.setXY(i,.02+.96*u,.24+.73*(h-.17)/1.14);
        if(j && k) {
          const lower=i-segments-1;
          indices.push(lower-1,lower,i-1,lower,i,i-1);
        }
      }
    }
    g.setAttribute('position',positions.setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('uv',uv);
    g.setAttribute('color',color);
    g.setIndex(indices);
    const pants=new THREE.Mesh(g,MAT.vellaraDuck);
    pants.name='Pressed duck trousers';
    pants.castShadow=pants.receiveShadow=true;
    // Constant bounds contain the complete ankle and knee sweep.
    g.boundingSphere=new THREE.Sphere(new THREE.Vector3(0,.66,0),1.04);
    root.add(pants);
    return (shoe,sway,lift)=>{
      // Blend each ring from boot shaft to knee, then knee to hip. The
      // upper rings continue behind the near frustum even looking straight down.
      const ankleX=shoe.position.x-.08*Math.sin(shoe.rotation.y);
      const ankleZ=shoe.position.z-.08*Math.cos(shoe.rotation.y);
      const kneeZ=.69*ankleZ-.020+.47*lift;
      for (let j=0,i=0;j<bands.length;j++) {
        const h=bands[j][0];
        const shin=clamp((h-.232)/.29,0,1), thigh=clamp((h-.522)/.46,0,1);
        const hip=clamp((h-.982)/.328,0,1);
        const x=ankleX+(side*.113-ankleX)*shin+(sway-side*.017)*thigh;
        const y=shoe.position.y*(1-.4*shin-.6*thigh);
        const z=ankleZ+(kneeZ-ankleZ)*shin+(-.24-kneeZ)*thigh-.25*hip;
        for(let k=0;k<=segments;k++,i++)
          positions.setXYZ(i,x+rest[3*i],y+rest[3*i+1],z+rest[3*i+2]);
      }
      positions.needsUpdate=true;
      g.computeVertexNormals();
    };
  }
  for (const leg of sides) {
    leg.shoe.name=leg.side>0?'Walking boot L':'Walking boot R';
    for (const [key,batch] of Object.entries(leg.batches))
      leg.shoe.add(batch.mesh(MAT[key]));
    delete leg.batches;
    root.add(leg.shoe);
    leg.fit=makeTrouser(leg.side);
  }
  // Some of the shared materials are also patched for destructible rooms.
  // Explicit zero means this geometry never inherits a room owner.
  root.traverse(o=>{
    if (o.isMesh && o.material.userData.collapse)
      o.geometry.setAttribute('bid',new THREE.BufferAttribute(new Float32Array(o.geometry.attributes.position.count),1));
  });
  scene.add(root);

  // Index the native collision boxes once. WORLD_BOXES has one role per
  // stair tread and slab. This walk has no damage or mutable map colliders.
  const tiles=new Map();
  const cell=(x,z)=>Math.floor(x)*512+Math.floor(z);
  for (const b of boxes) {
    if (!b.kind || b.h<=0) continue;
    for(let x=Math.floor(b.x0);x<=b.x1;x++) for(let z=Math.floor(b.z0);z<=b.z1;z++) {
      const id=cell(x,z);
      if (!tiles.has(id)) tiles.set(id,[]);
      tiles.get(id).push(b);
    }
  }
  const empty=[];
  function support(x,z,y) {
    let h=0;
    for (const b of tiles.get(cell(x,z))||empty) {
      if (x<b.x0 || x>b.x1 || z<b.z0 || z>b.z1 || b.y0>y+.28) continue;
      if (b.h>y+.29) return Infinity; // riser, bed or wall
      h=Math.max(h,b.h);
    }
    return h;
  }
  let lastX,lastZ,phase,reachX,reachZ,stairs;
  function reset() {
    lastX=lastZ=undefined;
    stairs=phase=reachX=reachZ=0;
    root.visible=false;
  }

  function update(dt,pos,m,steady) {
    const x=m[0],y=m[1],z=m[2],a=pos.yaw+Math.PI;
    const sin=Math.sin(a),cos=Math.cos(a);
    const dx=x-(lastX??x),dz=z-(lastZ??z);
    lastX=x;
    lastZ=z;
    // Phase is travelled distance. With the heel planted the rearward
    // boot motion cancels forward travel for half the cycle.
    const dist=m[6]?Math.hypot(dx,dz):0;
    // Standing height advances when the capsule touches a riser, before
    // its centre crosses the edge. Shorten the next few placements there.
    stairs=m[6] && Math.abs(support(x,z,y)-y)>.08 ? .35 : Math.max(0,stairs-dt);
    const length=stairs>0 ? .31 : .65, blend=1-Math.exp(-18*dt);
    phase=(phase+dist/(2*length))%1;
    const k=dist>1e-5?length/(Math.max(dist,dt*1.4)):0;
    reachX+=((dx*cos-dz*sin)*k-reachX)*blend;
    reachZ+=((dx*sin+dz*cos)*k-reachZ)*blend;
    root.visible=pos.pitch<-.48;
    if (!root.visible) return;
    root.position.set(x,y,z);
    root.rotation.y=a;
    const weight=clamp(Math.hypot(reachX,reachZ)/length,0,1);
    const sway=steady?0:Math.sin(phase*tau)*weight*.018;
    for (const {shoe,side,fit} of sides) {
      const t=(phase+(side>0?.5:0))%1, swing=Math.max(0,2*t-1);
      const stride=t<.5?.5-2*t:swing*swing*(3-2*swing)-.5;
      const lift=weight*Math.sin(Math.PI*swing);
      const lateral=side*clamp(.115+side*reachX*stride,.079,.268);
      const forward=.048+.031*side+stride*reachZ;
      const toe=side*(.095+.042*(1-weight));
      const tx=Math.sin(a+toe),tz=Math.cos(a+toe);
      let fx,fz,top;
      // Check ball, toe and heel against successive treads. Pull a reach
      // back into the standing capsule if it would cross a vertical face.
      for (let step=5;step>=0;step--) {
        fx=side*.093+(lateral-side*.093)*step/5;
        fz=forward*step/5;
        const cx=x+fx*cos+fz*sin,cz=z-fx*sin+fz*cos;
        top=Math.max(support(cx,cz,y),
          support(cx+.137*tx,cz+.137*tz,y),support(cx-.13*tx,cz-.13*tz,y));
        if (isFinite(top)) break;
      }
      const floor=m[6]&&isFinite(top)?clamp(top-y,-.26,.29):0;
      shoe.position.set(fx,floor+.004+.099*lift,fz);
      shoe.rotation.set(.14*lift*(.5-swing),toe,0,'YXZ');
      fit(shoe,sway,Math.max(0,floor)+.18*lift);
    }
  }
  reset();
  return {reset,update,dispose(){
    root.removeFromParent();
    root.traverse(o=>o.geometry?.dispose());
  }};
}
