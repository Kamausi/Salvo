// Low, short-lived clouds from joints parting and debris striking a floor.
// Age in simulation ticks. One camera-facing instanced draw for the whole yard.
const SalvoDust=(()=>{
  const limit=64;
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
      data[i*4+3]=255;
    }
    const map=new THREE.DataTexture(data,128,128,THREE.RGBAFormat);
    map.generateMipmaps=map.needsUpdate=true;
    map.minFilter=THREE.LinearMipmapLinearFilter;map.magFilter=THREE.LinearFilter;
    return map;
  }
  function create(scene){
    const texture=smokeMap();
    const mat=new THREE.ShaderMaterial({
      transparent:true,depthWrite:false,uniforms:{clouds:{value:texture}},
      vertexShader:`
        varying vec2 st;
        varying float fade;
        void main(){
          vec4 pivot=modelViewMatrix*vec4(instanceMatrix[3].xyz,1.);
          float angle=instanceMatrix[0].w;
          mat2 turn=mat2(cos(angle),sin(angle),-sin(angle),cos(angle));
          st=uv;
          fade=instanceMatrix[1].w*smoothstep(.55,2.5,-pivot.z);
          pivot.xy+=turn*(position.xy*vec2(instanceMatrix[0].x,instanceMatrix[1].y));
          gl_Position=projectionMatrix*pivot;
        }`,
      fragmentShader:`
        varying vec2 st;
        varying float fade;
        uniform sampler2D clouds;
        void main(){
          vec2 n=texture2D(clouds,st).rg;
          vec3 shade=mix(vec3(.072,.054,.041),vec3(.47,.38,.28),n.g*.53+st.y*.43);
          gl_FragColor=vec4(shade,n.r*fade);
          #include <tonemapping_fragment>
          #include <encodings_fragment>
        }`
    });
    const mesh=new THREE.InstancedMesh(new THREE.PlaneGeometry(1,1),mat,limit);
    mesh.name="Plaster and joint dust";
    mesh.frustumCulled=mesh.visible=false;
    mesh.count=0;mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    scene.add(mesh);
    const slots=Array.from({length:limit},()=>({life:0}));
    let next=0;
    function burst(p,seed,land){
      let state=(seed|0)||1;
      const rand=()=>((state=Math.imul(state,1664525)+1013904223|0)>>>0)/4294967296;
      for(let j=0;j<(land?3:2);j++){
        const a=slots[next++%limit],angle=rand()*Math.PI*2;
        a.dx=Math.cos(angle);a.dz=Math.sin(angle);
        a.x=p.x+a.dx*.15;a.z=p.z+a.dz*.15;a.y=Math.max(.12,p.y+.07);
        a.roll=(rand()-.5)*.6;a.size=(land?1.4:.95)*(.71+rand()*.83);
        a.age=0;a.life=(land?57:38)+Math.floor(rand()*31);
        a.land=land;
      }
    }
    function tick(){
      let n=0;
      const data=mesh.instanceMatrix.array;
      for(const a of slots){
        if(a.age>=a.life||!a.life)continue;
        const t=++a.age/a.life, u=1-(1-t)**3;
        const w=a.size*(.25+1.37*u),dist=(a.land?.86:.54)*u;
        const i=16*n++;
        data[i]=w;data[i+5]=w*(a.land?.65:.87);data[i+3]=a.roll*(1+t);
        data[i+7]=(a.land?.42:.29)*Math.min(1,10*t)*(1-t)**1.6;
        data[i+12]=a.x+a.dx*dist+.39*t;
        data[i+13]=Math.max(.12,a.y+(a.land?.52:-.43)*u);
        data[i+14]=a.z+a.dz*dist;
      }
      mesh.visible=n>0;mesh.count=n;
      if(n)mesh.instanceMatrix.needsUpdate=true;
    }
    return {burst,tick,dispose(){
      scene.remove(mesh);mesh.dispose();mesh.geometry.dispose();mat.dispose();texture.dispose();
    }};
  }
  return {create};
})();
