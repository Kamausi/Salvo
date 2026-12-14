// Camera-visible breakup only. The shared Rapier world owns the fixed map
// colliders (group 1) and is stepped once by the caller before each tick.
const SalvoFragments = (() => {
  const LIMIT=144, GROUPS=0x00020001, SHRINK=30;
  const finishes={
    glass:    {count:28,size:.135,width:.57,depth:.077,kick:4.7,bounce:.36,color:0xbde5ef,rough:.11,metal:.16},
    concrete: {count:18,size:.108,width:.76,depth:.63, kick:3.1,bounce:.25,color:0xb6ada0},
    wood:     {count:20,size:.218,width:.2, depth:.12, kick:3.8,bounce:.29,color:0xd09b64,rough:.78,metal:0},
    metal:    {count:12,size:.105,width:.53,depth:.24, kick:4.1,bounce:.48,color:0xb0ada4,rough:.38,metal:.61}
  };

  // Thin materials retain their cut outlines. Solid stone has a separate
  // fracture profile so it reads differently from sheets and splinters.
  const cuts={
    glass:[[-.5,-.47,.5,-.11,-.18,.5],[-.5,-.22,.18,-.5,.5,.44,-.26,.29]],
    wood:[[-.5,-.47,.23,-.33,.5,.09,.07,.04,.21,.42,-.27,.5],
          [-.5,-.3,-.28,-.46,.5,.3,.24,.5,-.26,.18]],
    metal:[[-.5,.06,-.27,-.46,.32,-.5,.5,.35,-.21,.49],
           [-.5,-.35,.09,-.5,.5,-.1,.21,.39,-.46,.5]]
  };
  function chip(kind,outline){
    const xyz=[],rgb=[],glass=kind==="glass";
    const n=outline.length/2;
    function point(i,z){
      return [outline[i*2],outline[i*2+1],z];
    }
    function triangle(a,b,c,v){
      xyz.push(...a,...b,...c);
      for(let i=0;i<3;i++)rgb.push(v,v,v);
    }
    for(let i=0;i<n;i++){
      const j=(i+1)%n,a=point(i,.5),b=point(j,.5),c=point(i,-.5),d=point(j,-.5);
      triangle([0,0,.5],a,b,1);
      triangle([0,0,-.5],d,c,.88);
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

  // Art generation has its own stream. Neither the shape count nor the
  // number of pores in a tile may perturb the fixed-tick replay sequence.
  function random(seed){
    return ()=>{
      seed^=seed<<13;seed^=seed>>>17;seed^=seed<<5;
      return (seed>>>0)/4294967296;
    };
  }

  // Two fractured faces meet along a jagged belt. Keep adjacent rings on
  // the same radial lines and fit the result to the Rapier cuboid exactly.
  // Every triangle owns its normals, including the narrow fresh breaks.
  function spall(sides){
    const rand=random(Math.imul(sides,0x9e3779b1)),phase=rand()*Math.PI*2;
    const top=[],belt=[],base=[],extent=[0,0,0,0];
    for(let i=0;i<sides;i++){
      const angle=phase+(i+.32*rand())*Math.PI*2/sides;
      const r=i===1?.48:.69+.37*rand();
      const x=r*Math.cos(angle),y=r*Math.sin(angle);
      const flank=sign=>{
        const taper=.44+.51*rand();
        return [x*taper,y*taper,sign*(.2+.24*rand())];
      };
      top.push(flank(1));
      belt.push([x,y,(rand()-.5)*.23]);
      base.push(flank(-1));
      extent[0]=Math.max(extent[0],x);extent[1]=Math.max(extent[1],-x);
      extent[2]=Math.max(extent[2],y);extent[3]=Math.max(extent[3],-y);
    }
    for(const ring of [top,belt,base])for(const p of ring){
      p[0]*=.47/extent[p[0]>0?0:1];
      p[1]*=.47/extent[p[1]>0?2:3];
    }
    const xyz=[],rgb=[],uv=[],peak=[0,0,.5],foot=[0,0,-.5];
    function facet(a,b,c,gain){
      xyz.push(...a,...b,...c);
      for(let i=0;i<3;i++)rgb.push(gain,gain,gain);
    }
    for(let i=0;i<sides;i++){
      const j=(i+1)%sides;
      facet(peak,top[i],top[j],1+.16*rand());
      facet(foot,base[j],base[i],.83+.16*rand());
      for(const [upper,lower] of [[top,belt],[belt,base]]){
        const grain=.74+.41*rand();
        facet(upper[i],lower[i],lower[j],grain);
        facet(upper[i],lower[j],upper[j],grain*(.87+.21*rand()));
      }
    }
    const g=new THREE.BufferGeometry();
    g.setAttribute("position",new THREE.Float32BufferAttribute(xyz,3));
    g.setAttribute("color",new THREE.Float32BufferAttribute(rgb,3));
    g.computeVertexNormals();
    // Dominant-axis projection avoids stretching the aggregate across edges.
    const n=g.attributes.normal.array;
    for(let i=0;i<xyz.length;i+=3){
      const x=Math.abs(n[i]),y=Math.abs(n[i+1]),z=Math.abs(n[i+2]);
      uv.push(.5+xyz[i+(x>y&&x>z?2:0)],.5+xyz[i+(y>x&&y>z?2:1)]);
    }
    g.setAttribute("uv",new THREE.Float32BufferAttribute(uv,2));
    return g;
  }

  // A shared tile of mortar pores and chipped aggregate. Pits darken and
  // roughen toward the core, with a narrow raised lip. Wrap at both seams.
  function masonry(){
    const size=64,rand=random(0xd09f42),relief=new Float32Array(size*size);
    for(let i=0;i<150;i++){
      const x=rand()*size,y=rand()*size,r=.74+2.34*rand()**2;
      const amp=rand()<.23?.51:-1;
      for(let j=Math.floor(y-r);j<=y+r;j++)for(let k=Math.floor(x-r);k<=x+r;k++){
        const d=((j-y)**2+(k-x)**2)/(r*r);
        if(d>=1)continue;
        const at=((j+size)%size)*size+(k+size)%size;
        relief[at]+=amp*(1-d)*(1-1.69*d);
      }
    }
    const paint=new Uint8ClampedArray(size*size*4),finish=new Uint8ClampedArray(paint.length);
    for(let i=0;i<relief.length;i++){
      const j=4*i,grain=rand()-.5,v=relief[i],tone=224+48*grain+109*v;
      paint[j]=paint[j+1]=paint[j+2]=tone;
      finish[j]=145+62*grain+138*v;
      finish[j+1]=226+29*grain-39*v;
      paint[j+3]=finish[j+3]=255;
    }
    function tile(bytes){
      const t=new THREE.DataTexture(new Uint8Array(bytes.buffer),size,size,THREE.RGBAFormat);
      t.wrapS=t.wrapT=THREE.RepeatWrapping;
      t.magFilter=THREE.LinearFilter;t.minFilter=THREE.LinearMipmapLinearFilter;
      t.generateMipmaps=t.needsUpdate=true;
      return t;
    }
    const map=tile(paint),bumpMap=tile(finish);
    return new THREE.MeshStandardMaterial({map,bumpMap,bumpScale:.0013,roughnessMap:bumpMap,
      roughness:1,metalness:0,vertexColors:true,flatShading:true});
  }

  function create(R,world,scene,heavy=false){
    const batches={},slots=Array.from({length:LIMIT},()=>({body:null,scale:new THREE.Vector3()}));
    let active=0,spawned=0,evicted=0,expired=0,disposed=false;
    const pos=new THREE.Vector3(),rot=new THREE.Quaternion(),scale=new THREE.Vector3();
    const matrix=new THREE.Matrix4(),tint=new THREE.Color(),spin=new THREE.Vector3();
    const axis=new THREE.Vector3(0,0,1),normal=new THREE.Vector3();
    const twist=new THREE.Quaternion(),angles=new THREE.Euler();
    for(const kind of Object.keys(finishes)){
      const spec=finishes[kind],glass=kind==="glass",stone=kind==="concrete";
      const material=stone?masonry():new THREE.MeshStandardMaterial({
        vertexColors:true,roughness:spec.rough,metalness:spec.metal,
        transparent:glass,opacity:glass?.62:1,depthWrite:!glass,emissive:glass?0x071216:0
      });
      const shapes=stone?[5,6,7,8,9,10].map(spall):cuts[kind].map(outline=>chip(kind,outline));
      batches[kind]=shapes.map(geometry=>{
        const mesh=new THREE.InstancedMesh(geometry,material,LIMIT);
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
      const rand=random((seed|0)||0x6139ac17);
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
        const collider=R.ColliderDesc.cuboid(s.x*.47,s.y*.47,s.z*.5)
          .setCollisionGroups(GROUPS).setSolverGroups(GROUPS);
        if(heavy&&kind==="concrete")collider.setDensity(2.4).setFriction(.85).setRestitution(.05);
        else collider.setFriction(.69).setRestitution(spec.bounce);
        world.createCollider(collider,body);
        slot.body=body;
        slot.id=++spawned;
        slot.ttl=180+Math.floor(rand()*121);
        slot.asleep=false;
        slot.batch=batches[kind][Math.floor(rand()*batches[kind].length)];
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
      for(const group of Object.values(batches)){
        for(const {mesh} of group){
          scene.remove(mesh);
          mesh.dispose();
          mesh.geometry.dispose();
        }
        const material=group[0].mesh.material;
        material.map?.dispose();material.bumpMap?.dispose();
        material.dispose();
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
