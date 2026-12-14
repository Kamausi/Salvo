// Low, short-lived clouds from joints parting and debris striking a floor.
// Two bounded draws per scene. Only simulation ticks advance the particles.
const SalvoDust=(()=>{
  const MAX_DUST=192, MAX_GRIT=512, GRAVITY=16.5, TAU=2*Math.PI;
  function smokeMap(){
    let state=14831;
    function noise(){
      state=(Math.imul(state,1664525)+1013904223)>>>0;
      return state/4294967296;
    }
    const data=new Uint8Array(128*128*4);
    const grid=Float32Array.from({length:128*128},noise);
    const blend=(a,b,u)=>a+(b-a)*u*u*(3-2*u);
    function sample(x,y){
      const i=Math.floor(x),j=Math.floor(y),k=j*128+i;
      return blend(blend(grid[k],grid[k+1],x-i),blend(grid[k+128],grid[k+129],x-i),y-j);
    }
    for(let i=0;i<128*128;i++){
      const x=(i%128+.5)/128,y=((i>>7)+.5)/128;
      let v=0;
      for(let n=0;n<6;n++){
        const f=3<<n;
        v+=sample(x*f+7,y*f+4)*Math.pow(.61,n);
      }
      const d=Math.hypot(x-.5,y-.5)*2;
      data[i*4]=Math.min(255,255*Math.pow(Math.max(0,1-d*d),2)*Math.max(0,v-.56));
      data[i*4+1]=Math.min(255,v*125);
      data[i*4+2]=255*sample(x*31+13,y*31+17);
      data[i*4+3]=255*sample(x*16+71,y*16+57);
    }
    const map=new THREE.DataTexture(data,128,128,THREE.RGBAFormat);
    map.generateMipmaps=map.needsUpdate=true;
    map.minFilter=THREE.LinearMipmapLinearFilter;map.magFilter=THREE.LinearFilter;
    return map;
  }
  // Broadside light along the sunward rim, warmer when looking into the
  // sun. Both scales of noise come from the original seeded density map.
  function dustMaterial(texture){
    const sun=typeof SUN!=="undefined"?SUN:new THREE.Vector3(.46,.71,.54).normalize();
    return new THREE.ShaderMaterial({
      transparent:true,depthWrite:false,
      uniforms:{clouds:{value:texture},sun:{value:sun},daylight:{value:1}},
      vertexShader:`
        uniform vec3 sun;
        varying vec2 st;
        varying vec4 flow;
        varying vec3 light;
        varying float fade;
        varying float aboveFloor;
        void main(){
          vec4 pivot=modelViewMatrix*vec4(instanceMatrix[3].xyz,1.);
          float angle=instanceMatrix[0].w;
          mat2 turn=mat2(cos(angle),sin(angle),-sin(angle),cos(angle));
          st=uv;
          flow=instanceMatrix[2];
          vec3 ray=mat3(viewMatrix)*sun;
          light=vec3(ray.xy*turn,ray.z);
          fade=instanceMatrix[1].w*smoothstep(.55,2.5,-pivot.z);
          vec2 delta=turn*(position.xy*vec2(instanceMatrix[0].x,instanceMatrix[1].y));
          aboveFloor=instanceMatrix[3].y-instanceMatrix[1].x+dot(delta,viewMatrix[1].xy);
          pivot.xy+=delta;
          gl_Position=projectionMatrix*pivot;
        }`,
      fragmentShader:`
        varying vec2 st;
        varying vec4 flow;
        varying vec3 light;
        varying float fade;
        varying float aboveFloor;
        uniform sampler2D clouds;
        uniform float daylight;
        void main(){
          // Sample a rising current in the grain. Confine distortion to the
          // circular interior so the boundary always fades to zero.
          vec2 q=2.*st-1.;
          float mask=max(0.,1.-dot(q,q));
          float grain=texture2D(clouds,vec2(.5,.63)+q*.32+vec2(flow.z,-.28*flow.x)).g;
          vec2 drift=vec2((q.y*q.y-.13)*flow.y+(grain-.52)*.39,(grain-.52)*.27);
          vec4 n=texture2D(clouds,st+drift*mask);
          // Approximate a lobe's optical depth along the viewing ray.
          // Keep the base feathered at the contact plane, even looking down.
          float depth=sqrt(mask);
          float contact=smoothstep(.005,.115,aboveFloor);
          float density=depth*sqrt(n.r)*(.36+grain+.45*n.b);
          float opacity=1.-exp(-density*fade*(.59+.84*daylight));
          vec3 normal=normalize(vec3(q+(n.ba-.5)*.39,depth+.03));
          float sunlit=smoothstep(-.65,.85,dot(normal,light)+.4*(grain+n.g-1.));
          float forward=max(0.,-light.z)*(1.-mask)*.62;
          vec3 base=mix(vec3(.14,.128,.116),vec3(.245,.148,.088),flow.w);
          vec3 day=mix(vec3(.81,.74,.63),vec3(1.35,.96,.63),flow.w);
          vec3 tint=mix(base,day,daylight*(.12+.8*sunlit+forward));
          tint*=.66+.34*smoothstep(.01,.52,aboveFloor);
          gl_FragColor=vec4(tint,opacity*contact);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`
    });
  }

  // Low powder travels fastest. Separate rolling lobes change direction as
  // they rise. At a popped joint the loose dust falls along the wall instead.
  function drift(a,t,data,i){
    const u=1-(1-t)**3, lift=a.curl?t*(2-t):0;
    const w=a.size*(.38+u*(a.curl ? .93 : 1.19));
    const dist=a.speed*(a.curl ? .81*u-.54*lift*lift : u);
    data[i]=w;
    data[i+4]=a.floor;
    data[i+5]=w*(a.curl ? .76+.5*lift : a.land ? .41 : .98);
    data[i+3]=a.curl ? a.spin*(.14+.77*lift) : a.roll*(a.land ? .21 : 1+t);
    data[i+7]=a.strength*Math.min(1,15*t)*(1-t)**1.42;
    data[i+8]=t;data[i+9]=a.spin*(.22+.34*lift);
    data[i+10]=a.roll*.47;data[i+11]=a.tint;
    data[i+12]=a.x+a.dx*dist+.35*t;
    data[i+13]=Math.max(.12,a.y+(a.curl ? a.rise*lift : a.land ? .17*u : -.77*u));
    data[i+14]=a.z+a.dz*dist;
  }

  function gritGeometry(){
    const g=new THREE.IcosahedronGeometry(1,0),p=g.attributes.position;
    for(let i=0;i<p.count;i++){
      const x=p.getX(i),y=p.getY(i),z=p.getZ(i);
      p.setXYZ(i,x+.19*y-.12*z,Math.min(.51,y+.14*x),z-.12*Math.abs(x));
    }
    g.computeVertexNormals();
    return g;
  }

  function create(scene,mapId){
    const town=mapId===0;
    const texture=smokeMap(),mat=dustMaterial(texture);
    const mesh=new THREE.InstancedMesh(new THREE.PlaneGeometry(1,1),mat,MAX_DUST);
    const grit=new THREE.InstancedMesh(gritGeometry(),new THREE.MeshLambertMaterial(),MAX_GRIT);
    const slots=Array.from({length:MAX_DUST},()=>({life:0}));
    const stones=Array.from({length:MAX_GRIT},()=>({life:0,axis:new THREE.Vector3()}));
    const pos=new THREE.Vector3(),size=new THREE.Vector3(),spin=new THREE.Quaternion();
    const model=new THREE.Matrix4(),rgb=new THREE.Color();
    mesh.name="Plaster and joint dust";
    grit.name="Loose impact grit";
    grit.setColorAt(0,rgb);
    grit.instanceColor.setUsage(THREE.DynamicDrawUsage);
    for(const draw of [mesh,grit]){
      draw.frustumCulled=draw.visible=false;
      draw.count=0;
      draw.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      scene.add(draw);
    }
    let next=0,chip=0,state=0,disposed=false;
    function rand(){
      state=(Math.imul(state,1664525)+1013904223)>>>0;
      return state/4294967296;
    }

    // The body bounds belong to the actual failing section or landing
    // fragment. Sample its perimeter so several adjacent hits do not form
    // a single thick cloud across the middle of a doorway.
    function burst(p,seed,land,kind='concrete',b){
      if(disposed||!p||!Number.isFinite(p.x+p.y+p.z)||!Number.isFinite(seed)||kind==='glass')return;
      const w=b?b.x1-b.x0:1, d=b?b.z1-b.z0:1, h=b?b.h-b.y0:1;
      if(!(w>0&&h>0&&d>0&&Number.isFinite(w+d+h)))return;
      const metal=kind==='metal',wood=kind==='wood',lime=!metal&&!wood;
      const major=b ? w*d*h>=(lime ? .15 : .37) : land;
      const floor=land?Math.max(0,p.y):0;
      // A support loss is reported at the panel centre. Follow the actual
      // seams rather than emitting every wall at the midpoint of a storey.
      const panel=major&&!land&&b&&Math.abs(2*p.x-b.x0-b.x1)<.01&&
        Math.abs(2*p.y-b.y0-b.h)<.01&&Math.abs(2*p.z-b.z0-b.z1)<.01;
      const wall=panel&&(b.role==='wall'||b.role==='divider');
      const foot=wall&&b.y0<.04;
      const tint=wood ? .69 : metal ? .08 : town ? .94 : .26;
      state=(seed^(land?0x993d1549:0xb329e945))>>>0;
      const count=major?6+Math.floor(rand()*5):2;
      const angle=rand()*TAU;
      for(let j=0;j<count;j++){
        const a=slots[next++%MAX_DUST];
        const heading=angle+TAU*(j+.31*rand())/count;
        a.dx=Math.cos(heading);a.dz=Math.sin(heading);
        const atBase=foot&&j%3===0;
        a.land=land||atBase;
        a.curl=a.land&&j%2===1;
        a.floor=floor;
        const edge=panel ? .46/Math.max(Math.abs(a.dx),Math.abs(a.dz)) : 0;
        a.x=p.x+a.dx*(panel ? w*edge+.06 : Math.min(.92,w*.36+.065));
        a.z=p.z+a.dz*(panel ? d*edge+.06 : Math.min(.92,d*.36+.065));
        const level=atBase ? 0 : wall ? b.y0+h*(.1+.8*rand()) : p.y;
        a.y=Math.max(floor+.12,level+.07+(a.land ? .06*rand() : (rand()-.5)*Math.min(.55,h)));
        a.roll=(rand()-.5)*.6;
        a.spin=a.roll<0?-1:1;
        a.speed=(major ? .64 : .41)+rand()*.57;
        a.size=(major?1:.66)*(.74+rand()*.66)*(a.curl ? .83 : 1);
        a.age=0;a.life=(a.land?54:38)+Math.floor(rand()*31);
        a.strength=(lime?1:wood ? .57 : .39)*(a.curl ? .36 : a.land ? .49 : .32);
        a.rise=.73+.53*rand();
        a.tint=tint;
      }

      // Grit is visual only. Precompute first contact against a local
      // horizontal plane, then a small inelastic hop on the same plane.
      const total=major?20+Math.floor(rand()*11):4;
      for(let j=0;j<total;j++){
        const a=stones[chip++%MAX_GRIT];
        const heading=angle+TAU*(j+.72*rand())/total;
        const dx=Math.cos(heading),dz=Math.sin(heading);
        a.radius=(.009+.026*rand()**2)*(major?1:.68);
        a.x=p.x+dx*(panel ? .46*w : Math.min(.74,.26*w));
        a.z=p.z+dz*(panel ? .46*d : Math.min(.74,.26*d));
        a.floor=floor+.016+a.radius*.65;
        a.y=Math.max(a.floor+.02,(wall ? b.y0+rand()*h : p.y)+.034+rand()*.042);
        const speed=.61+rand()*2.62;
        a.vx=dx*speed;a.vz=dz*speed;
        a.vy=land?1.32+rand()*4.04:rand()*2.37;
        const impact=Math.sqrt(a.vy*a.vy+2*GRAVITY*(a.y-a.floor));
        a.contact=(a.vy+impact)/GRAVITY;
        a.bounce=.21*impact;
        a.stop=a.contact+2*a.bounce/GRAVITY;
        a.age=0;a.life=Math.ceil(60*Math.min(1.85,a.stop+.18));
        a.axis.set(dx,rand()-.5,dz).normalize();
        a.roll=rand()*TAU;a.spin=(j%2?1:-1)*(7+rand()*18);
        a.aspect=.55+.36*rand();
        const clay=town&&lime&&rand()<.24;
        const albedo=.52+.68*rand();
        a.r=albedo*(wood ? .28 : metal ? .16 : clay ? .54 : town ? .61 : .38);
        a.g=albedo*(wood||clay ? .13 : metal ? .156 : town ? .46 : .34);
        a.b=albedo*(wood||clay ? .056 : metal ? .16 : town ? .30 : .29);
      }
    }
    function moveStone(a,dt,i,wet){
      const hop=Math.max(0,Math.min(dt,a.stop)-a.contact);
      const travel=Math.min(dt,a.contact)+.42*hop;
      const y=dt<a.contact ? a.y+a.vy*dt-.5*GRAVITY*dt*dt :
        a.floor+hop*(a.bounce-.5*GRAVITY*hop);
      pos.set(a.x+a.vx*travel,y,a.z+a.vz*travel);
      spin.setFromAxisAngle(a.axis,a.roll+a.spin*travel);
      const r=a.radius*Math.min(1,(a.life-a.age)/10);
      size.set(r,a.aspect*r,.82*r);
      grit.setMatrixAt(i,model.compose(pos,spin,size));
      const shade=(wet ? .62 : 1)*(.55+.45*Math.min(1,(y-a.floor)*4));
      grit.setColorAt(i,rgb.setRGB(a.r*shade,a.g*shade,a.b*shade));
    }
    function tick(){
      if(disposed)return;
      const wet=typeof WEATHER!=="undefined"&&WEATHER;
      mat.uniforms.daylight.value=wet ? .34 : 1;
      let n=0;
      for(const a of slots){
        if(a.age>=a.life||!a.life)continue;
        drift(a,++a.age/a.life,mesh.instanceMatrix.array,16*n++);
      }
      mesh.visible=n>0;mesh.count=n;
      if(n)mesh.instanceMatrix.needsUpdate=true;
      n=0;
      for(const a of stones){
        if(!a.life)continue;
        if(++a.age>=a.life){a.life=0;continue;}
        moveStone(a,a.age/60,n++,wet);
      }
      grit.visible=n>0;grit.count=n;
      if(n)grit.instanceMatrix.needsUpdate=grit.instanceColor.needsUpdate=true;
    }
    function reset(){
      for(const a of slots)a.life=0;
      for(const a of stones)a.life=0;
      mesh.visible=grit.visible=false;
      mesh.count=grit.count=next=chip=0;
    }
    return {burst,tick,reset,dispose(){
      if(disposed)return;
      disposed=true;
      reset();
      for(const draw of [mesh,grit]){
        scene.remove(draw);draw.dispose();draw.geometry.dispose();draw.material.dispose();
      }
      texture.dispose();
    }};
  }
  return {create};
})();
