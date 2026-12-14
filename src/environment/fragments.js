// Camera-visible breakup only. The shared Rapier world owns the fixed map
// colliders (group 1) and is stepped once by the caller before each tick.
const SalvoFragments = (() => {
  const LIMIT=144, GROUPS=0x00020001, SHRINK=30;
  const finishes={
    glass:    {count:28,size:.135,width:.57,depth:.077,kick:4.7,bounce:.36,color:0xbde5ef,rough:.11,metal:.16},
    concrete: {count:18,size:.108,width:.76,depth:.63, kick:3.1,bounce:.25,color:0xb6ada0,rough:.93,metal:0},
    wood:     {count:20,size:.218,width:.2, depth:.12, kick:3.8,bounce:.29,color:0xd09b64,rough:.78,metal:0},
    metal:    {count:12,size:.105,width:.53,depth:.24, kick:4.1,bounce:.48,color:0xb0ada4,rough:.38,metal:.61}
  };

  // Counterclockwise break lines in the local XY plane. Two different cuts
  // per surface keep the wide faces, thin cross sections and fresh edges.
  const cuts={
    glass:[[-.5,-.47,.5,-.11,-.18,.5],[-.5,-.22,.18,-.5,.5,.44,-.26,.29]],
    concrete:[[-.5,.06,-.28,-.45,.27,-.5,.5,-.05,.21,.5,-.34,.36],
              [-.5,-.44,.26,-.34,.5,-.12,.36,.31,-.21,.5]],
    wood:[[-.5,-.47,.23,-.33,.5,.09,.07,.04,.21,.42,-.27,.5],
          [-.5,-.3,-.28,-.46,.5,.3,.24,.5,-.26,.18]],
    metal:[[-.5,.06,-.27,-.46,.32,-.5,.5,.35,-.21,.49],
           [-.5,-.35,.09,-.5,.5,-.1,.21,.39,-.46,.5]]
  };
  function chip(kind,outline){
    const xyz=[],rgb=[],rock=kind==="concrete",glass=kind==="glass";
    const n=outline.length/2;
    function point(i,z){
      const x=outline[i*2],y=outline[i*2+1];
      const trim=rock?(z>0?.72:.88):1;
      return [x*trim,y*trim,rock?z*(.36+.42*(i%2)):z];
    }
    function triangle(a,b,c,v){
      xyz.push(...a,...b,...c);
      for(let i=0;i<3;i++)rgb.push(v,v,v);
    }
    for(let i=0;i<n;i++){
      const j=(i+1)%n,a=point(i,.5),b=point(j,.5),c=point(i,-.5),d=point(j,-.5);
      const tint=rock?.78+.12*(i%3):1;
      triangle([0,0,.5],a,b,tint);
      triangle([0,0,-.5],d,c,tint*.88);
      const edge=glass?1.85:kind==="wood"&&Math.abs(a[0]-b[0])<.35?1.34:.72;
      triangle(a,c,d,edge);
      triangle(a,d,b,edge);
    }
    const geometry=new THREE.BufferGeometry();
    geometry.setAttribute("position",new THREE.Float32BufferAttribute(xyz,3));
    geometry.setAttribute("color",new THREE.Float32BufferAttribute(rgb,3));
    geometry.computeVertexNormals();
    return geometry;
  }

  function create(R,world,scene){
    const batches={},slots=Array.from({length:LIMIT},()=>({body:null,scale:new THREE.Vector3()}));
    let active=0,spawned=0,evicted=0,expired=0,disposed=false;
    const pos=new THREE.Vector3(),rot=new THREE.Quaternion(),scale=new THREE.Vector3();
    const matrix=new THREE.Matrix4(),tint=new THREE.Color(),spin=new THREE.Vector3();
    const axis=new THREE.Vector3(0,0,1),normal=new THREE.Vector3();
    const twist=new THREE.Quaternion(),angles=new THREE.Euler();
    for(const kind of Object.keys(finishes)){
      const spec=finishes[kind],glass=kind==="glass";
      const material=new THREE.MeshStandardMaterial({
        vertexColors:true,roughness:spec.rough,metalness:spec.metal,
        transparent:glass,opacity:glass?.62:1,depthWrite:!glass,emissive:glass?0x071216:0
      });
      batches[kind]=cuts[kind].map(outline=>{
        const mesh=new THREE.InstancedMesh(chip(kind,outline),material,LIMIT);
        mesh.name="Fragments / "+kind;
        mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
        mesh.instanceColor=new THREE.InstancedBufferAttribute(new Float32Array(3*LIMIT),3);
        mesh.instanceColor.setUsage(THREE.DynamicDrawUsage);
        mesh.frustumCulled=false;
        mesh.count=0;
        mesh.visible=false;
        scene.add(mesh);
        return {mesh,owners:new Array(LIMIT)};
      });
    }

    // Slots retain their age and scale, while each draw uses a dense prefix.
    // Moving the tail also preserves the last transform of a sleeping body.
    function release(slot){
      const {mesh,owners}=slot.batch,i=slot.index,last=--mesh.count;
      if(i!==last){
        owners[i]=owners[last];
        owners[i].index=i;
        mesh.instanceMatrix.array.copyWithin(16*i,16*last,16*last+16);
        mesh.instanceColor.array.copyWithin(3*i,3*last,3*last+3);
        mesh.instanceMatrix.needsUpdate=mesh.instanceColor.needsUpdate=true;
      }
      owners[last]=null;
      mesh.visible=last>0;
      world.removeRigidBody(slot.body);
      slot.body=null;
      active--;
    }
    function acquire(){
      let oldest=slots[0];
      for(let i=0;i<LIMIT;i++){
        const slot=slots[i];
        if(!slot.body)return slot;
        if(slot.id<oldest.id)oldest=slot;
      }
      release(oldest);
      evicted++;
      return oldest;
    }
    function sync(slot){
      const body=slot.body,mesh=slot.batch.mesh;
      const asleep=body.isSleeping();
      if(asleep&&slot.asleep&&slot.ttl>=SHRINK)return;
      slot.asleep=asleep;
      // Rapier 0.21 accepts output objects for both pose reads.
      body.translation(pos);
      body.rotation(rot);
      const t=Math.min(1,slot.ttl/SHRINK);
      scale.copy(slot.scale).multiplyScalar(t*t*(3-2*t));
      mesh.setMatrixAt(slot.index,matrix.compose(pos,rot,scale));
      mesh.instanceMatrix.needsUpdate=true;
    }

    function spawn(bounds,hit,seed,kind){
      if(disposed||!bounds||!hit||!Object.hasOwn(finishes,kind))return 0;
      const {x0,x1,y0,h,z0,z1}=bounds,spec=finishes[kind];
      if(![x0,x1,y0,h,z0,z1,hit.x,hit.y,hit.z,seed].every(Number.isFinite)||
          x1<x0||z1<z0||h<y0)return 0;
      let state=(seed|0)||0x6139ac17;
      function rand(){
        state^=state<<13;state^=state>>>17;state^=state<<5;
        return (state>>>0)/4294967296;
      }
      const clamp=(v,a,b)=>Math.max(a,Math.min(v,b));
      const x=clamp(hit.x,x0,x1),y=clamp(hit.y,y0,h),z=clamp(hit.z,z0,z1);
      const dx=Math.min(x-x0,x1-x),dy=Math.min(y-y0,h-y),dz=Math.min(z-z0,z1-z);
      if(dx<=dy&&dx<=dz)normal.set(hit.x<(x0+x1)/2?-1:1,0,0);
      else if(dz<=dy)normal.set(0,0,hit.z<(z0+z1)/2?-1:1);
      else normal.set(0,hit.y<(y0+h)/2?-1:1,0);
      const glass=kind==="glass";
      const count=spec.count+Math.floor(rand()*5);
      for(let i=0;i<count;i++){
        const slot=acquire(),size=spec.size*(.27+.85*rand()**2);
        slot.scale.set(size,size*spec.width*(.76+.53*rand()),Math.max(.007,size*spec.depth));
        // Sample a disc on the damaged face. Concentrate the impulse at
        // the contact and throw a minority of glass through the far side.
        const radius=rand(),phi=rand()*Math.PI*2,dist=radius*(glass?.52:.29);
        const a=Math.cos(phi),b=Math.sin(phi),side=glass&&rand()<.3?-1:1;
        const nx=normal.x*side,ny=normal.y*side,nz=normal.z*side;
        const tx=nx?0:a,ty=ny?0:b,tz=nz?0:nx?a:b;
        const gap=slot.scale.z*.52+.005;
        pos.set(nx?(nx<0?x0:x1)+nx*gap:clamp(x+tx*dist,x0,x1),
          ny?(ny<0?y0:h)+ny*gap:clamp(y+ty*dist,y0,h),
          nz?(nz<0?z0:z1)+nz*gap:clamp(z+tz*dist,z0,z1));
        rot.setFromUnitVectors(axis,normal).multiply(twist.setFromEuler(
          angles.set((rand()-.5)*.65,(rand()-.5)*.65,rand()*Math.PI*2)));
        const speed=spec.kick*(.45+.68*rand())*(1-.62*radius);
        spin.set(rand()-.5,rand()-.5,rand()-.5).multiplyScalar(glass?32:24);
        const body=world.createRigidBody(R.RigidBodyDesc.dynamic()
          .setTranslation(pos.x,pos.y,pos.z).setRotation(rot)
          .setLinvel(speed*(nx+tx),speed*(ny+ty*.71)+.49+rand()*1.29,speed*(nz+tz))
          .setAngvel(spin).setLinearDamping(.45).setAngularDamping(1.18)
          .setCcdEnabled(true).setCanSleep(true));
        const s=slot.scale;
        world.createCollider(R.ColliderDesc.cuboid(s.x*.47,s.y*.47,s.z*.5)
          .setCollisionGroups(GROUPS).setSolverGroups(GROUPS)
          .setFriction(.69).setRestitution(spec.bounce),body);
        slot.body=body;
        slot.id=++spawned;
        slot.ttl=180+Math.floor(rand()*121);
        slot.asleep=false;
        slot.batch=batches[kind][rand()<.5?0:1];
        const {mesh,owners}=slot.batch;
        slot.index=mesh.count++;
        owners[slot.index]=slot;
        mesh.visible=true;
        tint.setHex(spec.color).convertSRGBToLinear().multiplyScalar(.65+rand()*.64);
        mesh.setColorAt(slot.index,tint);
        mesh.instanceColor.needsUpdate=true;
        sync(slot);
        active++;
      }
      return count;
    }

    function tick(){
      if(!active)return;
      for(let i=0;i<LIMIT;i++){
        const slot=slots[i];
        if(!slot.body)continue;
        if(--slot.ttl===0){
          release(slot);
          expired++;
        }else sync(slot);
      }
    }
    function dispose(){
      if(disposed)return;
      disposed=true;
      for(const slot of slots)if(slot.body)release(slot);
      for(const pair of Object.values(batches)){
        for(const {mesh} of pair){
          scene.remove(mesh);
          mesh.dispose();
          mesh.geometry.dispose();
        }
        pair[0].mesh.material.dispose();
      }
    }
    function stats(){
      let sleeping=0;
      for(const slot of slots)if(slot.body&&slot.asleep)sleeping++;
      return {active,sleeping,capacity:LIMIT,spawned,evicted,expired};
    }
    return {spawn,tick,dispose,stats};
  }
  return {create};
})();
