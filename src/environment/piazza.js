// Enamel and glazed tile surfaces are shared within a scene. A private seed
// keeps weathering independent of the settlement's buildings and palms.
function oasisWaterSkin(key,w,h,draw,roughness,metalness) {
  if(!MAT[key]){
    const map=canvasTex(w,h,draw);
    MAT[key]=std({map,roughness,metalness});
    SHARED_TEX.add(map);SHARED_MATS.add(MAT[key]);
  }
  if(!BK[key]) BK[key]=new Batch();
}

// Each blue-ground cartouche fills one full architectural bay. Draw the
// winding stems first, then the glaze, firing variation and recessed joints.
function vellaraMajolica(g,width,height){
  // Paint the original bay proportions directly into the full atlas. Work
  // in design units so the grout lines still coincide with the stonework.
  const w=1024,h=256;
  g.save();g.scale(width/w,height/h);
  const rand=rng32(72314),tau=2*Math.PI;
  const deep="#385658",lagoon="#437b80",cream="#f4d9b6",gold="#eab45c",amber="#b47834";
  g.fillStyle=deep;g.fillRect(0,0,w,h);
  g.fillStyle=lagoon;g.fillRect(21,21,w-42,h-42);
  for(const [margin,width,ink] of [[6,5,amber],[12,7,gold],[23,3,cream]]){
    g.strokeStyle=ink;g.lineWidth=width;
    g.strokeRect(margin,margin,w-2*margin,h-2*margin);
  }
  g.save();g.translate(w/2,h/2);
  function rosette(x,y,size){
    g.save();g.translate(x,y);g.scale(size,size);
    for(let i=0;i<8;i++){
      g.rotate(tau/8);
      g.fillStyle=i%2?cream:"#ca764a";
      g.beginPath();g.moveTo(0,20);g.bezierCurveTo(-34,53,-10,79,0,82);
      g.bezierCurveTo(9,79,34,53,0,20);g.fill();
      g.fillStyle=gold;g.fillRect(33,73,9,9);
    }
    for(const [r,c] of [[23,gold],[17,"#aa4c2f"],[8,cream]]){
      g.fillStyle=c;g.beginPath();g.arc(0,0,r,0,tau);g.fill();
    }
    g.restore();
  }
  // One connected scroll. The curves broaden into ochre acanthus leaves
  // at the turns. The scale follows the 4:1 proportions of the inset.
  const branch=new Path2D("M87 0 C159 -12 168 89 272 85 C423 77 433 -90 302 -87 C218 -85 220 11 278 11 C310 9 310 -34 288 -33");
  const leaf=new Path2D("M0 0 Q20 -3 23 -25 L27 -16 Q39 -40 63 -36 Q54 -32 48 -15 Q35 17 0 0");
  for(const s of [-1,1]){
    g.save();g.scale(s,1);
    for(const t of [-1,1]){
      g.save();g.scale(1,t);
      g.strokeStyle=gold;g.lineCap="round";g.lineWidth=13;g.stroke(branch);
      for(const [x,y,a] of [[101,0,-.49],[167,32,-.09],[225,75,.31],[319,-85,1.63],[437,-10,-.04],[474,-63,-2.79]]){
        g.save();g.translate(x,y);g.rotate(a);
        g.fillStyle=gold;g.fill(leaf);
        g.strokeStyle=amber;g.lineWidth=3;g.beginPath();
        g.moveTo(1,0);g.quadraticCurveTo(27,3,42,-22);g.stroke();
        g.restore();
      }
      rosette(132,75,.29);
      g.restore();
    }
    rosette(417,0,.42);
    g.restore();
  }
  rosette(0,0,1.17);
  g.restore();
  // Local changes in kiln temperature and hairline fractures survive in the
  // close view. The wider, imperfect seams still read at the far arcade.
  for(let y=0;y<h;y+=32)for(let x=0;x<w;x+=32){
    const dx=x+rand(),dy=y+rand();
    g.fillStyle=rand()<.52?"#f7d7911a":"#20414928";g.fillRect(dx,dy,32,32);
    g.fillStyle="#2a242590";g.fillRect(dx,dy,32,1.6);g.fillRect(dx,dy,1.6,32);
    g.fillStyle="#fff8cb61";g.fillRect(dx,dy+2,32,1);
    if(rand()>.16)continue;
    g.strokeStyle="#1526297a";g.lineWidth=.85;
    g.beginPath();g.moveTo(dx+12,dy);g.lineTo(dx+21,dy+18);
    g.lineTo(dx+15,dy+32);g.moveTo(dx+21,dy+18);g.lineTo(dx+32,dy+13);g.stroke();
  }
  // The lime at the edge of the recess has flaked off onto the glaze.
  for(let i=0;i<90;i++){
    const x=rand()*w,y=i%2?0:h;
    const width=1+19*rand()**2,len=rand()**2*59;
    g.fillStyle=i%3?"#d3c8a563":"#6c5b3a59";
    for(let j=0;j<8;j++)g.fillRect(x+rand()*width,y,rand()*6,(y?-1:1)*len*rand());
  }
  const falloff=g.createLinearGradient(0,0,0,h);
  for(const [at,c] of [[0,"#241d12af"],[.14,"#241d1200"],[.8,"#241d1200"],[1,"#30261d5c"]])
    falloff.addColorStop(at,c);
  g.fillStyle=falloff;g.fillRect(0,0,w,h);
  g.restore();
  // Pinholes in the glaze and small rusty salt blooms, concentrated
  // toward the waterline. Avoid a regular stamp across the painted scroll.
  for(let i=0;i<4800;i++){
    const x=rand()*width,y=height*(1-rand()**1.5);
    const r=.65+rand()**5*3.7;
    g.fillStyle=i%4?"#d3b59175":"#40281293";
    g.beginPath();g.ellipse(x,y,r,r*.64,rand()*3.14,0,tau);g.fill();
    if(r>3){
      g.fillStyle="#f8e8c572";g.beginPath();g.arc(x+r*.7,y+1,1.56,0,tau);g.fill();
    }
  }
  // Glaze chips expose pale biscuit along a recessed grout edge. Each
  // fracture stays inside its own tile rather than crossing the joint.
  const step=width/32;
  for(let y=0;y<height;y+=step)for(let x=0;x<width;x+=step){
    const start=x+9+rand()*(step-18),depth=1+rand()**3*5;
    g.fillStyle="#e2ceaa9b";g.beginPath();
    g.moveTo(start-4,y+4);g.lineTo(start+3,y+4);g.lineTo(start+1,y+4+depth);g.fill();
    if(depth<3)continue;
    const dir=start<x+step*.5?1:-1;
    g.beginPath();g.moveTo(start+1,y+4+depth);g.lineTo(start+dir*7,y+14);
    g.lineTo(start+dir*4,y+21);g.lineTo(start+dir*12,y+25);
    g.moveTo(start+dir*7,y+14);g.lineTo(start+dir*14,y+16);
    g.strokeStyle="#291b18a0";g.lineWidth=.83;g.stroke();
  }
}

// Use the same stone scan as the arcades. Water changes the surface locally:
// thin carbonate rims follow the pool line, patina below each tap and algae
// rising irregularly up the foot. Leave the shared town material untouched.
function vellaraFountainTiles(){
  oasisWaterSkin("vellaraFrieze",2048,512,vellaraMajolica,.52,.01);
  const tile=MAT.vellaraFrieze;
  if(!tile.normalMap){
    const relief=reliefMaps(tile.map,.105,.51,.98);
    tile.normalMap=relief.n;tile.roughnessMap=relief.r;
    SHARED_TEX.add(relief.n);SHARED_TEX.add(relief.r);
    const base=tile.onBeforeCompile,key=tile.customProgramCacheKey;
    tile.customProgramCacheKey=()=>key()+"|majolica";
    tile.onBeforeCompile=sh=>{
      base(sh);
      sh.fragmentShader=sh.fragmentShader.replace('#include <normal_fragment_maps>',`
        #include <normal_fragment_maps>
        vec3 pos=(-vViewPosition-viewMatrix[3].xyz)*mat3(viewMatrix);
        vec2 wall=vec2(pos.x+pos.z,pos.y);
        vec3 glaze=texture2D(uSkyField,wall*vec2(.42,.099)+.2*pos.z).rgb;
        vec3 grain=texture2D(uSkyField,wall*vec2(1.7,.5)).rgb;
        float lime=smoothstep(.52,.73,glaze.r+.56*(grain.g-.5));
        float ash=1.-smoothstep(.162,.258,pos.y);
        diffuseColor.rgb*=1.+.63*(glaze.g-.5)-.46*ash;
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.44,.37,.25),lime*.49);
        roughnessFactor+=.18*lime;
      `);
    };
  }
  // The cast rings and spouts use the same patinated metal as the clock.
  vellaraAlloy("vellaraBrass");
  if(!MAT.vellaraTravertine){
    const scan=MAT.vellaraStone;
    const m=std({map:scan.map,normalMap:scan.normalMap,normalScale:new THREE.Vector2(.47,.47),roughness:.78});
    m.color.copy(scan.color);
    const base=m.onBeforeCompile,key=m.customProgramCacheKey;
    m.customProgramCacheKey=()=>key()+"|vellara-travertine";
    m.onBeforeCompile=sh=>{
      base(sh);
      sh.fragmentShader=sh.fragmentShader.replace('#include <normal_fragment_maps>',`
        #include <normal_fragment_maps>
        vec3 point=(-vViewPosition-viewMatrix[3].xyz)*mat3(viewMatrix);
        float span=max(abs(point.x),abs(point.z));
        float run=min(abs(point.x),abs(point.z));
        vec2 wall=vec2(point.x+point.z,point.y);
        vec3 stain=texture2D(uSkyField,.54*point.xz+.115*point.y).rgb;
        vec3 pits=texture2D(uSkyField,vec2(.94,.31)*wall+.07*stain.rg).rgb;
        vec3 grain=texture2D(uSkyField,wall*vec2(2.3,1.37)+.04*pits.gb).rgb;
        float drops=stain.r*.32+pits.g*.28+pits.b*.17+grain.g*.23;
        float h=point.y+.35*(drops-.48)+.072*(grain.r-.5);
        float inside=1.-smoothstep(1.58,1.72,span);
        float under=1.-smoothstep(.505,.605,h);
        float tap=(1.-smoothstep(.008,.084,run+.096*(grain.r-.5)+.22*(pits.b-.5)))*
                  (1.-smoothstep(1.38,1.49,point.y));
        float base=1.-smoothstep(.045,.247,h);
        float moss=smoothstep(.441,.546,drops+.28*(grain.b-.5))*base;
        float flake=smoothstep(.59,.68,grain.g+.67*(pits.b-.5));
        float drips=step(1.56,span)*smoothstep(.49,.659,drops+.63*(grain.r-.5));
        float mineral=inside*(1.-smoothstep(.011,.044,abs(h-.525)));
        float streak=inside*tap*smoothstep(.41,.64,pits.g+.44*(grain.b-.5));
        float wet=clamp(inside*under+streak+.75*base+.42*smoothstep(.42,.65,stain.g)+.8*drips,0.,1.);
        // Light limestone beneath an uneven damp film.
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.73,.69,.61)*vColor.rgb,.31);
        diffuseColor.rgb*=mix(vec3(1.),vec3(.55,.56,.52),wet);
        diffuseColor.rgb*=mix(vec3(1.),vec3(.42,.55,.50),streak);
        diffuseColor.rgb*=mix(vec3(1.),vec3(.27,.31,.14),moss);
        diffuseColor.rgb*=1.+.51*(grain.r-.5)-.32*flake;
        diffuseColor.rgb+=vec3(.135,.114,.074)*mineral;
        roughnessFactor=mix(roughnessFactor,.24+.13*pits.r,wet);
      `);
    };
    MAT.vellaraTravertine=m;SHARED_MATS.add(m);
    BK.vellaraTravertine=new Batch();
  }
}

// The pool and the street film share one footprint-filtered drop.
const vellaraRainPacketGLSL=`
      // Slopes in metres. Each drop dies inside its cell. A second rotated
      // lattice breaks the spacing without a neighbourhood loop or history.
      // Reference: GLSL Studies, liquids 02 and 14. Independent cell model.
      vec3 vellaraRainPacket(vec2 p,float t,float width,float pixel){
        vec2 cell=floor(p/width);
        uvec2 k=uvec2(ivec2(cell));
        uint seed=k.x*2246822519u+k.y*3266489917u+31847u;
        seed=(seed^(seed>>16u))*668265263u;
        float age=fract(t+float(seed&65535u)/65536.);
        uint cycle=uint(floor(t+float(seed&65535u)/65536.));
        uint bits=(seed^cycle)*747796405u+2891336453u;
        bits=((bits>>((bits>>28u)+4u))^bits)*277803737u;
        vec2 jitter=vec2(uvec2(bits,bits>>16u)&uvec2(65535u))/65536.-.5;
        vec2 delta=p-width*(cell+.5+.36*jitter);
        float r=length(delta), x=r-width*.39*age;
        // Outgoing packet, leading fine ripples, short central impulse.
        float w=width*(.042+.092*age);
        float mask=(1.-smoothstep(.23,.316,r/width))*smoothstep(0.,.04,age)
                  *(1.-smoothstep(.41,.81,age))*smoothstep(2.,5.,.032/max(.0001,pixel));
        float packet=exp(-x*x/(w*w))*cos(x*(161.+278.*x)+age*2.);
        float crown=exp(-2400.*r*r-12.*age);
        return vec3(delta/max(.006,r)*mask*(.070*packet/(1.+2.4*age)+.17*crown),mask*crown);
      }
`;

// The pool sits above the pavement mirror. Trace the nearby limestone rim
// and the pillar analytically in the disturbed surface to avoid projecting
// the street's reflection through the basin or allocating a second capture.
function vellaraRipples(material,reach,level){
  if(material.userData.fountain)return;
  material.userData.fountain=true;
  material.customProgramCacheKey=()=>'vellara-water-optics-v2';
  material.onBeforeCompile=sh=>{
    Object.assign(sh.uniforms,{
      clockWater:GRASS_T,flowField:{value:atmosphereTile},fountainRain:WET,
      waterSky:{value:hemi.color},jetRadius:{value:reach},waterLine:{value:level}
    });
    sh.fragmentShader=`
      uniform float clockWater,jetRadius,waterLine,fountainRain;
      uniform vec3 waterSky;
      uniform sampler2D flowField;
      @@SALVO_INCLUDE:vendor/water.glsl@@

      ${vellaraRainPacketGLSL}
    `+sh.fragmentShader.replace('#include <map_fragment>',`
      vec3 poolWorld=(-vViewPosition-viewMatrix[3].xyz)*mat3(viewMatrix);
      vec2 p=poolWorld.xz;
      float pixel=max(length(dFdx(p)),length(dFdy(p)));
      vec3 a=texture2D(flowField,p*.69+clockWater*vec2(.036,.047)).rgb;
      vec3 b=texture2D(flowField,p*1.38-clockWater*vec2(.082,.032)).rgb;
      vec2 wave=a.gb+b.rg-1.;
      vec2 axis=abs(p);
      vec2 spout=sign(p)*step(axis.yx,axis.xy);
      vec2 radial=p-jetRadius*spout;
      float radius=length(radial);
      float phase=radius*71.-clockWater*14.+wave.x*3.5+dot(spout,vec2(2.,5.));
      float energy=1.-smoothstep(.031,.56,radius);
      float ring=cos(phase)*energy*smoothstep(2.,6.,.0885/max(.0001,pixel));
      float rim=max(axis.x,axis.y);
      float nearWall=min(1.57-rim,rim-.35);
      vec4 chop=waterWaveD(p,clockWater,vec2(.84,-.45),.264,.00093,.20,pixel)
               +waterWaveD(p,clockWater,vec2(.5,.62),.153,.00046,.20,pixel);
      vec3 rainPacket=vec3(0.);
      if(fountainRain>.001){
        mat2 spin=mat2(.8,.6,-.6,.8);
        vec3 small=vellaraRainPacket(spin*p+vec2(.21,.71),clockWater*1.14,.339,pixel);
        rainPacket=fountainRain*(vellaraRainPacket(p,clockWater*.91,.458,pixel)+vec3(small.xy*spin,small.z));
      }
      vec2 slope=wave*.235-chop.yz+.116*ring*radial/max(.014,radius)+rainPacket.xy;
      vec3 waterNormal=normalize(vec3(slope.x,1.,slope.y));
      vec3 viewDir=normalize(vViewPosition)*mat3(viewMatrix);
      vec3 bent=refract(-viewDir,waterNormal,1./1.333);
      // The bottom is 20 cm below the water. Clip its optical path near
      // masonry and sample the actual tile bed before the lighting pass.
      float pathInWater=min(.20,.54*max(.0,nearWall))/max(.45,-bent.y);
      vec2 bottom=p+bent.xz*pathInWater;
      vec4 tiles=texture2D(map,.5+vec2(1.,-1.)*bottom/3.14);
      vec3 transmit=beerTransmittance(vec3(.91,.42,.28),pathInWater);
      diffuseColor.rgb*=tiles.rgb*transmit+vec3(.048,.096,.085)*(1.-transmit);
      float focus=1.-smoothstep(.021,.112,abs(wave.x+.14*ring));
      // Project moving caustics onto the bed. Filter before losing detail
      // and let the standard material handle sun occlusion and exposure.
      float threads=causticLace(7.8*bottom+.12*wave,clockWater*.87,7.8*pixel);
      float caustic=(1.-.86*fountainRain)*(.30*threads+.026*chop.w);
      diffuseColor.rgb*=(.71+.28*focus+.23*wave.y+caustic)*mix(.44,1.,smoothstep(.0,.25,nearWall));
    `).replace('#include <normal_fragment_maps>',`
      normal=mat3(viewMatrix)*waterNormal;
      roughnessFactor+=.038*fountainRain+.045*smoothstep(.008,.046,pixel);
    `).replace('#include <tonemapping_fragment>',`
      vec3 ray=reflect(-viewDir,waterNormal);
      vec2 ends=2.*step(vec2(0.),ray.xz)-1.;
      vec2 inv=ends/max(abs(ray.xz),vec2(.0001));
      vec2 front=(-.35*ends-p)*inv,back=(.35*ends-p)*inv;
      float hit=max(front.x,front.y);
      // Fade the reflected profile through the bevel and contact penumbra.
      float pierY=waterLine+hit*ray.y;
      float crossing=min(back.x,back.y)-hit;
      float column=step(.0,hit)*smoothstep(-.045,.14,crossing)*(1.-smoothstep(2.06,2.33,pierY));
      vec2 times=(1.57*ends-p)*inv;
      float wallY=waterLine+min(times.x,times.y)*ray.y;
      float sky=smoothstep(.16,.71,ray.y);
      vec3 reflected=mix(vec3(.23,.18,.136),waterSky,sky);
      float wall=1.-smoothstep(.65,.72,wallY);
      reflected=mix(reflected,vec3(.31,.23,.16),wall);
      float facing=step(front.x,front.y);
      vec2 phi=p+ray.xz*hit;
      float seamX=abs(mix(phi.y,phi.x,facing));
      float streak=(1.-smoothstep(.02,.11,seamX))*(1.-smoothstep(1.32,1.51,pierY));
      float stone=.64+.27*smoothstep(.602,.91,pierY)+wave.y*.32;
      reflected=mix(reflected,vec3(.146,.104,.073)*stone*(1.-.45*streak),column);
      float fresnel=fresnelDielectric(dot(viewDir,waterNormal),1.,1.333);
      float foam=(1.-smoothstep(.025,.21,radius+.062*wave.x))*smoothstep(.21,.66,a.r+.24*ring);
      gl_FragColor.rgb=mix(gl_FragColor.rgb,reflected,.065+.90*fresnel);
      gl_FragColor.rgb+=vec3(.32,.36,.36)*foam+vec3(.24,.30,.30)*rainPacket.z;
      #include <tonemapping_fragment>
    `);
  };
}

function vellaraPoolBed(g,w,h){
  const random=rng32(897);
  g.fillStyle="#464c43";g.fillRect(0,0,w,h);
  for(let x=0;x<w;x+=16)for(let y=0;y<h;y+=16){
    g.fillStyle=["#526660","#6e796a","#6a7870","#617070"][Math.floor(random()*4)];
    g.fillRect(x+.5,y+.5,15,15);
    g.fillStyle="#f1e8ac59";g.fillRect(x+1,y+1,14,1);
  }
  for(let i=0;i<4600;i++){
    g.fillStyle=i%4?"#1033333c":"#e7ebc936";
    g.fillRect(random()*w,random()*h,random()*4,random()*3);
  }
}

// The stream and its splash share a transparent draw. Store the stream's
// time of flight in UV.x. Droplets use UV.y>1 for a launch direction and
// UV.x as a private clock offset, so nothing is spawned or freed per frame.
function vellaraSpring(level,reach){
  const start=.555,height=1.43,gravity=9.81;
  const flight=Math.sqrt(2*(height-level)/gravity),speed=(reach-start)/flight;
  const random=rng32(799),streams=new Batch(),identity=new THREE.Matrix4();
  const faces=facesOf({x0:-.305,x1:.305,z0:-.305,z1:.305});
  for(const fa of faces){
    // A cast bronze flower fixed to the face with a turned outlet.
    const bronze="#6d5642",verdigris="#425445";
    for(let i=0;i<10;i++){
      const a=i*Math.PI/5;
      fput("vellaraBrass",new THREE.SphereGeometry(1,8,5),fa,.082*Math.cos(a),height+.082*Math.sin(a),.006,
        i%3?"#574e39":verdigris,{sx:.051,sy:.031,sz:.026,rz:a});
    }
    for(const [z0,z1,r0,r1,tint] of [[0,.04,.092,.08,verdigris],[.038,.066,.079,.057,"#ac8859"],
        [.065,.216,.048,.036,bronze],[.211,.23,.042,.051,verdigris],[.229,.249,.05,.048,bronze]]){
      fput("vellaraBrass",new THREE.CylinderGeometry(r1,r0,z1-z0,16),fa,0,height,(z0+z1)/2,tint,{rx:Math.PI/2});
    }
    fput("vellaraBrass",new THREE.TorusGeometry(.045,.005,5,16),fa,0,height,.248,"#b89059");
    fput("plain",new THREE.CircleGeometry(.033,14),fa,0,height,.2495,"#182221");

    // Sample at equal travel times. Horizontal speed stays constant. The
    // cross-section decreases as the stream gains vertical speed (A*v=Q).
    const points=[],normals=[],uv=[],idx=[],steps=23,sides=8;
    for(let i=0;i<=steps;i++){
      const t=i/steps,fall=gravity*flight*t,v=Math.hypot(speed,fall),r=.026*Math.sqrt(speed/v);
      for(let j=0;j<=sides;j++){
        const theta=j*2*Math.PI/sides,s=Math.sin(theta),c=Math.cos(theta);
        const x=fa.tx*c+fa.nx*s*fall/v,y=s*speed/v,z=fa.tz*c+fa.nz*s*fall/v;
        const d=start+(reach-start)*t;
        points.push(fa.nx*d+r*x,height-(height-level)*t*t+r*y,fa.nz*d+r*z);
        normals.push(x,y,z);
        uv.push(t,j/sides-fa.yaw*.1);
        const k=i*(sides+1)+j;
        if(i&&j)idx.push(k-sides-2,k-sides-1,k,k,k-1,k-sides-2);
      }
    }
    const jet=new THREE.BufferGeometry();
    jet.setAttribute("position",new THREE.Float32BufferAttribute(points,3));
    jet.setAttribute("normal",new THREE.Float32BufferAttribute(normals,3));
    jet.setAttribute("uv",new THREE.Float32BufferAttribute(uv,2));
    jet.setIndex(idx);
    streams.add(jet,identity,"#ffffff",false);
    const at=new THREE.Matrix4().makeTranslation(reach*fa.nx,level,reach*fa.nz);
    for(let j=0;j<40;j++){
      const drop=new THREE.IcosahedronGeometry(.003+random()**2*.01,0);
      const phase=random(),angle=random()*Math.PI*2;
      for(let v=0;v<drop.attributes.uv.count;v++)drop.attributes.uv.setXY(v,phase,2+angle);
      streams.add(drop,at,"#ffffff",false);
    }
  }
  const material=new THREE.MeshStandardMaterial({transparent:true,depthWrite:false,roughness:.18});
  material.customProgramCacheKey=()=>"vellara-jet";
  material.onBeforeCompile=sh=>{
    Object.assign(sh.uniforms,{uJetClock:GRASS_T,uJetNoise:{value:atmosphereTile},uJetFlight:{value:flight}});
    const header=`
      varying vec2 vFlow;
      uniform float uJetClock,uJetFlight;
    `;
    sh.vertexShader=header+sh.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      vFlow=uv;
      if(uv.y>1.5){
        float duration=.101+.227*fract(uv.x*17.);
        float t=fract(uv.x+uJetClock/duration)*duration;
        float angle=uv.y-2.;
        transformed.xz+=vec2(cos(angle),sin(angle))*t*(.22+.48*fract(uv.x*24.));
        transformed.y+=4.905*t*(duration-t);
      }else{
        float phase=uv.x-uJetClock/uJetFlight;
        float swell=.43*sin(phase*37.+position.x*17.)+.57*sin(phase*23.+position.z*15.);
        transformed+=normal*(.001+.004*uv.x)*swell;
      }
    `);
    sh.fragmentShader=header+'uniform sampler2D uJetNoise;\n'+sh.fragmentShader.replace('#include <normal_fragment_maps>',`
      #include <normal_fragment_maps>
      vec2 flow=vec2(vFlow.x-uJetClock/uJetFlight,vFlow.y);
      vec3 churn=texture2D(uJetNoise,flow*vec2(.76,.19)).rgb;
      vec3 frothGrain=texture2D(uJetNoise,flow*vec2(2.2,.4)).rgb;
      vec3 bend=mat3(viewMatrix)*(churn-.5);
      normal=normalize(normal+bend*(.5+vFlow.x));
      float edge=1.-clamp(dot(normal,normalize(vViewPosition)),.0,1.);
      float froth=step(1.5,vFlow.y);
      float bubble=smoothstep(.55,.75,frothGrain.g+.6*(churn.r-.5));
      float gloss=edge*.44+.2*churn.b+.46*bubble;
      diffuseColor=vec4(mix(vec3(.14,.19,.20),vec3(.58,.74,.78),churn.g),
                        clamp(.085+gloss+.33*froth,.04,.95));
      totalEmissiveRadiance+=vec3(.11,.13,.14)*(.4+edge+2.5*froth+6.4*bubble);
    `);
  };
  const spray=streams.mesh(material,false);
  spray.name="Vellara / spring and spray";
  WORLD_EXTRA.push(spray);
}

// Keep wet limestone and garden work in their existing material batches.
// The UV windows for dressed blocks lie within single stones in the monastery
// scan. Pier 07 provides the fine relief in metres over that broad colour.
function vellaraMason(stone,rng,dressed=false){
  // Stay clear of the diagonal mortar line in the lower right of the scan.
  // One patch covers at most 75 pixels plus four pixels of jitter per side.
  const cuts=[[.479,.607],[.291,.917],[.621,.405],[.605,.337],[.525,.915],[.394,.29]];
  // Project each of the box's three-segment faces onto a filleted core.
  // Equal world texture pitch, fresh quarry cuts and a shallow bevel keep
  // courses separate without expanding the collision silhouette.
  return function stoneBlock(w,h,d,x,y,z,ry,tint,r){
    const g=new THREE.BoxGeometry(2,2,2,3,3,3);
    const {position:p,normal:n,uv}=g.attributes;
    const dir=new THREE.Vector3();
    let du=rng(),dv=rng(),pitch=.63;
    if(dressed){
      const [u,v]=cuts[Math.floor(rng()*cuts.length)];
      du=u+.015*(du-.5);
      dv=v+.016*(dv-.5);
      pitch=Math.min(.34,.145/Math.max(w,h,d));
    }
    for(let i=0;i<p.count;i++){
      const a=p.getX(i),b=p.getY(i),c=p.getZ(i);
      dir.set(Math.abs(a)===1?a:0,Math.abs(b)===1?b:0,Math.abs(c)===1?c:0).normalize();
      const X=Math.sign(a)*(w/2-r)+dir.x*r,Y=Math.sign(b)*(h/2-r)+dir.y*r,Z=Math.sign(c)*(d/2-r)+dir.z*r;
      const u=n.getX(i)?-n.getX(i)*Z:X,v=n.getY(i)?-n.getY(i)*Z:Y;
      uv.setXY(i,du+u*pitch,dv+v*pitch);
      p.setXYZ(i,X,Y,Z);n.setXYZ(i,dir.x,dir.y,dir.z);
    }
    put(stone,g,x,y,z,tint,{ry,ao:dressed});
  };
}

// The stonework follows native cover. Outside of rim ±1.90, top .70.
// The central pilaster is .70 square and the top of the orb is at 2.40.
function fountain(){
  const level=.518,reach=1.248;
  const pale="#f7eedb",warm="#e4d4bc",brass="#937244",stone="vellaraTravertine";
  const rng=rng32(17802);
  vellaraFountainTiles();
  oasisWaterSkin("vellaraPool",512,512,vellaraPoolBed,.30,.01);
  vellaraRipples(MAT.vellaraPool,reach,level);
  put("vellaraPool",new THREE.PlaneGeometry(3.16,3.16),0,level,0,"#ffffff",{rx:-Math.PI/2});
  vellaraSpring(level,reach);

  const stoneBlock=vellaraMason(stone,rng);
  function course(width,lo,hi,c,r){
    stoneBlock(width,hi-lo,width,0,(lo+hi)/2,0,0,c,r);
  }

  // Recess the tiles within each opening. Mortar behind the coping stones
  // also closes the inner edge all the way down to the water.
  for(const fa of facesOf({x0:-1.9,x1:1.9,z0:-1.9,z1:1.9})){
    function piece(u,lo,hi,out,width,d,tint,r){
      const [x,z]=fpoint(fa,u,out);
      stoneBlock(width,hi-lo,d,x,(lo+hi)/2,z,fa.yaw,tint,r);
    }
    fbox(stone,fa,0,.34,-.184,3.476,.674,.28,"#b5a68f",{tu:1.34});
    piece(0,0,.138,-.159,3.16,.316,warm,.012);
    piece(0,.133,.169,-.169,3.16,.323,pale,.006);
    piece(0,.537,.592,-.163,3.16,.302,warm,.008);
    piece(0,.154,.562,-.149,.264,.294,pale,.014);
    fput("vellaraBrass",new THREE.TorusGeometry(.031,.007,6,16),fa,0,.404,-.002,brass);
    fput("vellaraBrass",new THREE.SphereGeometry(.025,8,5),fa,0,.404,-.008,"#45534a",{sz:.66});
    for(const side of [-1,1]){
      fput("vellaraFrieze",new THREE.PlaneGeometry(1.455,.372),fa,side*.857,.353,-.027,
        rng()<.5?"#ffffff":"#edeff3");
      for(let j=0;j<2;j++)piece(side*(.392+j*.782),.589,.697+rng()*.003,-.179,.779,.358,
        j?warm:pale,.012);
    }
  }
  for(const sx of [-1,1])for(const sz of [-1,1]){
    for(const [size,lo,hi,r] of [[.32,0,.155,.011],[.304,.148,.559,.015],[.32,.55,.604,.009],[.34,.599,.7,.012]]){
      stoneBlock(size,hi-lo,size,sx*1.73,(lo+hi)/2,sz*1.73,0,pale,r);
    }
  }
  for(const args of [
    [.7,.46,.622,warm,.016],[.659,.616,.714,pale,.01],[.632,.706,.801,warm,.014],
    [.61,.785,1.862,pale,.019],[.65,1.845,1.898,warm,.009],[.672,1.891,1.982,pale,.018],
    [.7,1.975,2.044,warm,.013],[.448,2.038,2.072,pale,.009],
  ])course(...args);
  for(const fa of facesOf({x0:-.305,x1:.305,z0:-.305,z1:.305})){
    for(const s of [-1,1]){
      const [x,z]=fpoint(fa,s*.259,0);
      stoneBlock(.04,1.084,.035,x,1.321,z,fa.yaw,warm,.007);
    }
  }
  put("vellaraBrass",new THREE.CylinderGeometry(.097,.151,.067,24),0,2.103,0,brass);
  put(stone,new THREE.SphereGeometry(.15,32,16),0,2.25,0,pale);
}

// Woven market trays. All distances passed to the public helpers are metres.
// Geometry is shared across trays, but the batch stores each instance's fruit
// placement, tint and parent box id. Nothing consumes the map's RND stream.
const MarketProduce = (() => {
  const tau = Math.PI * 2, sin = Math.sin, cos = Math.cos;
  const clamp = x => Math.min(1, Math.max(0, x));
  const cache = new Map();
  const batches = ['marketSkin','marketReed','marketLeaf'];
  const counterBatches = ['counterSkin','counterReed','counterLeaf'];
  const kinds = {
    citrus: { tile:0, palette:['#fff3ce','#ffd9a1','#fff5d5','#ffcf94'], stem:.17,
      shape:[[0,-.86],[.17,-.93],[.44,-.87],[.71,-.68],[.92,-.39],[1,.015],
        [.94,.37],[.75,.67],[.46,.85],[.23,.916],[.09,.88],[0,.84]] },
    apple: { tile:1, palette:['#ffd6c0','#fff3d5','#ffb299','#f9ce9d'], stem:.49 },
    lemon: { tile:2, palette:['#ffffbd','#fff0ae','#ffec98','#f7fdb9'], stem:.13,
      shape:[[0,-1.35],[.093,-1.33],[.19,-1.18],[.54,-.95],[.82,-.64],[.97,-.29],
        [1,.09],[.92,.49],[.72,.81],[.42,1.05],[.18,1.155],[.09,1.24],[0,1.24]] },
    pear: { tile:3, palette:['#f4ecb1','#fff2ae','#ffe380','#e0f290'], stem:.45,
      shape:[[0,-.85],[.22,-.93],[.55,-.88],[.855,-.64],[1,-.26],[.94,.17],
        [.77,.47],[.583,.78],[.46,1.11],[.39,1.39],[.254,1.55],[.12,1.58],[0,1.55]] }
  };

  // The four tiles share UV layout across albedo, physical peel relief and
  // roughness. Wax streaks change colour without denting the underlying skin.
  function skinMaps() {
    const w=512, h=256, W=w*2, H=h*2, r=rng32(47902);
    const bump=new Float32Array(W*H);
    const field=new Float32Array(64*64);
    for(let i=0;i<field.length;i++)field[i]=r();
    function noise(x,y) {
      const i=Math.floor(x), j=Math.floor(y), u=smooth(x-i), v=smooth(y-j);
      const left=i&63, right=(i+1)&63, a=(j&63)*64, b=((j+1)&63)*64;
      return (1-v)*((1-u)*field[a+left]+u*field[a+right]) + v*((1-u)*field[b+left]+u*field[b+right]);
    }
    const map=canvasTex(W,H,g=>{
      const img=g.createImageData(W,H), d=img.data;
      for(let tile=0;tile<4;tile++) for(let y=0;y<h;y++) for(let x=0;x<w;x++) {
        const t=x/w, v=y/h, u=t*tau, pole=Math.abs(v*2-1);
        const i=((tile>>1)*h+y)*W+(tile%2)*w+x;
        const m=noise(64*t,32*v+9*tile), mottling=m-.5, spot=r();
        const patch=noise(4.8*cos(u),4.8*sin(u)+v*6+tile*11);
        const fleck=spot>.989, grain=(r()-.5)*10 + 12*mottling;
        let R,G,B;
        if(tile===1){
          const streak=noise(64*t+.48*sin(5*v+3*u),v*3);
          const blush=clamp(.29+.31*cos(u-.41)+.44*(streak-.48)+.53*(patch-.5)+.64*pole**4);
          R=146+84*blush; G=15+87*blush**2; B=27+11*blush;
          if(fleck){R+=39;G+=105;B+=44;}
        }else if(tile===3){
          // Warm, freckled skin. The ripe patch wraps a single cheek.
          // Longitude is periodic, so the blush survives the seam cut.
          const cloud=noise(2.1*cos(u),2.1*sin(u)+v*3);
          const blush=smooth(clamp(.54*cos(u+1.71)+.24*cloud+.4*patch-.23-.95*Math.abs(v-.58)));
          const russet=clamp(.89*pole**3+patch*.75+.28*m-.5);
          const ripe=clamp(.25*patch+.89*cloud-.11);
          R=156+ripe*52+blush*31-36*russet;
          G=169+ripe*8-52*blush-69*russet;
          B=70-ripe*11-20*blush-32*russet;
          if(spot<.032){R*=.61;G*=.45;B*=.44;}
          if(spot>.984){R+=28;G+=25;B+=16;}
        }else{
          const lemon=tile===2, ripe=patch-.5, green=clamp((.61-v)*1.35-ripe-.27);
          R=(lemon?205:193)-56*green; G=(lemon?141:78)+35*ripe+12*green;
          B=(lemon?22:12)+12*ripe;
          if(fleck){R-=42;G-=45;B-=9;}
        }
        d[4*i]=R+grain; d[4*i+1]=G+grain; d[4*i+2]=B+grain; d[4*i+3]=255;
        bump[i]=(r()-.5)*(tile%2?.045:.08)+mottling*.31+patch*.36;
      }
      // Irregular concave oil glands in the zest, with a lip around each pit.
      for(const offset of [0,h*W]) for(let j=0;j<5500;j++){
        const x=2+Math.floor(r()*(w-4)), y=2+Math.floor(r()*(h-4));
        const depth=.11+r()*.27;
        for(let a=-1;a<=1;a++)for(let b=-1;b<=1;b++){
          const i=offset+(y+a)*W+x+b;
          const delta=!a&&!b?-depth:depth*.13;
          bump[i]+=delta;
          d[i*4+1]+=48*delta;
        }
      }
      g.putImageData(img,0,0);
    });
    const normalMap=canvasTex(W,H,g=>{
      const img=g.createImageData(W,H), d=img.data;
      for(let y=0;y<H;y++)for(let x=0;x<W;x++){
        const i=y*W+x;
        const nx=bump[x%w?i-1:i+w-1]-bump[(x+1)%w?i+1:i-w+1];
        const ny=bump[y%h<h-1?i+W:i]-bump[y%h?i-W:i]; // flipped canvas V
        const k=127/Math.hypot(nx,ny,1);
        d[4*i]=128+k*nx;d[4*i+1]=128+k*ny;d[4*i+2]=128+k;d[4*i+3]=255;
      }
      g.putImageData(img,0,0);
    },false);
    const roughnessMap=canvasTex(W,H,g=>{
      const img=g.createImageData(W,H),d=img.data,base=[153,87,147,159];
      for(let y=0;y<H;y++)for(let x=0;x<W;x++){
        const i=y*W+x;
        d[i*4+1]=base[(x>=w?1:0)+(y>=h?2:0)]-78*(bump[i]-.18);
        d[i*4+3]=255;
      }
      g.putImageData(img,0,0);
    },false);
    return {map,normalMap,roughnessMap,roughness:1};
  }
  function materials() {
    if(MAT.marketSkin)return;
    const skin=skinMaps(), r=rng32(28174);
    const reed=canvasTex(2048,512,(g,w,h)=>{
      g.fillStyle='#cfb494';g.fillRect(0,0,w,h);
      for(let i=0;i<530;i++){
        g.fillStyle=i%3?'#663f2130':'#fff9d955';
        g.fillRect(r()*2448-400,r()*h,32+r()*832,2.56+r()*6.72);
      }
      // Longitudinal split fibres continue across each turn of the weave.
      // Use a separate seed so the market leaves retain their vein layout.
      const fibre=rng32(37455);
      for(let i=0;i<2200;i++){
        const x=w*fibre(), y=h*fibre(), len=14+fibre()**2*308;
        const bend=fibre()*5-2.5;
        g.strokeStyle=i%3?'#582e1164':'#fff4bfa2';g.lineWidth=.6+fibre();
        g.beginPath();
        for(let u=x;u+len>0;u-=w){
          g.moveTo(u,y);g.quadraticCurveTo(u+len*.37,y+bend,u+len,y);
        }
        g.stroke();
      }
    });
    const vein=reliefMaps(reed,.27);
    MAT.marketReed=std({map:reed,normalMap:vein.n,roughness:.82,side:THREE.DoubleSide});
    const blade=canvasTex(512,1024,(g,w,h)=>{
      const tint=g.createLinearGradient(0,0,w,0);
      for(const [u,c] of [[0,'#998f50'],[.16,'#b4bc79'],[.47,'#edf0b1'],
          [.50,'#fff6bd'],[.53,'#c0cb85'],[.8,'#adb67a'],[1,'#88894c']])tint.addColorStop(u,c);
      g.fillStyle=tint;g.fillRect(0,0,w,h);
      const branch=rng32(24761);
      for(let v=232;v<1112;v+=72){
        for(const s of [-1,1]){
          const y=v+r()*32,rise=164+r()*36;
          g.beginPath();g.moveTo(256,y);
          g.quadraticCurveTo(256+s*124,y-44,256+s*260,y-rise);
          g.strokeStyle='#ffef9977';g.lineWidth=4.8;g.stroke();
          for(let j=1;j<10;j++){
            const t=(j+.6*branch())*.1;
            const X=256+s*t*(248+12*t),Y=y-t*(88*(1-t)+rise*t);
            g.beginPath();g.moveTo(X,Y);g.lineTo(X+s*(7+branch()*21),Y-24-branch()*34);
            g.strokeStyle='#f8ed925f';g.lineWidth=1.3;g.stroke();
          }
        }
      }
      for(let i=0;i<3800;i++){
        g.fillStyle=i%4?'#4a401f34':'#ffffb25e';
        g.beginPath();g.ellipse(r()*w,r()*h,.45+r(),.8+r()*2,r()*1.2-.6,0,tau);g.fill();
      }
    });
    MAT.marketLeaf=std({map:blade,roughness:.46,side:THREE.DoubleSide});
    MAT.marketSkin=std(skin);
    for(const k of batches){
      BK[k]=new Batch();
      SHARED_MATS.add(MAT[k]);
      for(const slot of ['map','normalMap','roughnessMap'])if(MAT[k][slot])SHARED_TEX.add(MAT[k][slot]);
    }
  }

  // The three high-density materials belong only to this stand. Keeping
  // each stand's bounding sphere local lets the renderer cull it as a unit.
  function finish(id,fit){
    for(const k of batches){
      const mesh=BK[k].mesh(MAT[k]);
      if(!mesh)continue;
      if(fit)fit(mesh,k);
      mesh.name='Vellara / market '+id+' / '+k;
      WORLD_EXTRA.push(mesh);
      BK[k]=new Batch();
    }
  }

  // Indexed quads in (across, along) order, with one normal across the UV wrap.
  function grid(cols,rows,sample,loop=true,closedPoles=false) {
    const p=[],uv=[],ao=[],index=[],stride=cols+1;
    for(let j=0;j<=rows;j++)for(let i=0;i<=cols;i++){
      const [x,y,z,u,v,light]=sample(i/cols,j/rows,i,j);
      p.push(x,y,z);uv.push(u,v);ao.push(light);
      if(i&&j){
        const k=j*stride+i;
        if(!closedPoles || j>1)index.push(k-stride-1,k-stride,k);
        if(!closedPoles || j<rows)index.push(k,k-1,k-stride-1);
      }
    }
    const g=new THREE.BufferGeometry();
    g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));
    g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
    g.setIndex(index);g.computeVertexNormals();
    if(loop) {
      const n=g.attributes.normal,a=new THREE.Vector3(),b=a.clone();
      for(let i=0;i<n.count;i+=stride){
        a.fromBufferAttribute(n,i).add(b.fromBufferAttribute(n,i+cols)).normalize();
        n.setXYZ(i,a.x,a.y,a.z);n.setXYZ(i+cols,a.x,a.y,a.z);
      }
    }
    if(closedPoles)for(let i=0;i<=cols;i++){
      const n=g.attributes.normal;
      n.setXYZ(i,0,-1,0);
      n.setXYZ(rows*stride+i,0,1,0);
    }
    g.userData.hearthLight=ao;
    return g;
  }

  // A tapered cross section for stems and bound willow, with the grain
  // running along the reed rather than around its circumference.
  function rod(steps,sides,path,thickness) {
    let p,a,b,size;
    return grid(sides,steps,(u,v,i)=>{
      if(!i){
        p=path(v);
        const axis=path(v+.0001).sub(path(v-.0001)).normalize();
        const ref=a || (Math.abs(axis.y)<.92?new THREE.Vector3(0,1,0):new THREE.Vector3(1,0,0));
        a=ref.addScaledVector(axis,-axis.dot(ref)).normalize();
        b=new THREE.Vector3().crossVectors(axis,a);
        size=typeof thickness==='number'?thickness:thickness(v);
      }
      const x=cos(tau*u)*size,y=sin(tau*u)*size;
      return [p.x+a.x*x+b.x*y,p.y+a.y*x+b.y*y,p.z+a.z*x+b.z*y,v*steps/11,u,.83+.17*cos(tau*u)];
    });
  }
  // Infinigen mesh rings, sampled by the offline cooker. Use the original
  // atlas, contact shading and batch owner on all three distance budgets.
  let orchard;
  function orchardPeel(variant,hero,lower) {
    if(!orchard){
      const data=new DataView(assetBytes("@@SALVO_ASSET:assets/props/vellara/orchard.bin@@"));
      if(data.byteLength!==12+3*25*32*6 || data.getUint32(0)!==0x4f524331 ||
         data.getUint16(4,true)!==3 || data.getUint16(6,true)!==25 ||
         data.getUint16(8,true)!==32 || data.getUint16(10,true)!==8192)
        throw Error("Invalid Vellara orchard geometry");
      orchard=data;
    }
    const offset=12+variant*25*32*6;
    const coord=i=>orchard.getInt16(i,true)/8192;
    const cols=hero?32:lower?8:16;
    const levels=hero?null:lower?[0,1,5,9,12,16,21,23,24]:[0,1,2,4,7,10,12,15,18,20,22,23,24];
    const peel=grid(cols,levels?levels.length-1:24,(u,v,i,j)=>{
      const ring=levels?levels[j]:j, t=ring/24;
      const k=offset+(ring*32+(i%cols)*(32/cols))*6;
      const ao=(.48+.52*smooth(clamp(t*1.6)))*(1-.65*t**10);
      return [coord(k),coord(k+2),coord(k+4),.504+.492*u,.51+.48*t,ao];
    },true,true);
    peel.userData.stemHeight=coord(offset+24*32*6+2);
    return peel;
  }
  function fruitParts(type,hero,lower,seed) {
    const variant=type==='apple'?(seed>>>0)%3:0;
    const key=type+variant+(hero?'-loose':lower?'-packed':'');
    if(cache.has(key))return cache.get(key);
    const {tile,shape,stem}=kinds[type];
    const pear=type==='pear', apple=type==='apple', citrus=!pear&&!apple;
    const neck=t=>pear?.208*t**4:0;
    const peel=apple?orchardPeel(variant,hero,lower):turnedPeel();
    const top=apple?peel.userData.stemHeight:shape[shape.length-1][1];
    function turnedPeel(){
      // Omit hidden latitude rings on the fruit sitting against the liner.
      const meridian=lower?[0,2,4,5,6,shape.length-4,shape.length-2,shape.length-1]:null;
      const contour=hero?new THREE.CatmullRomCurve3(shape.map(([w,h])=>new THREE.Vector3(w,h,0))):null;
      const rings=hero?(shape.length-1)*2:(meridian||shape).length-1;
      return grid(hero?30:lower?10:14,rings,(u,v,i,j)=>{
        if(meridian){j=meridian[j];v=j/(shape.length-1);}
        const sample=hero?contour.getPoint(v):null;
        const w=hero?sample.x:shape[j][0],h=hero?sample.y:shape[j][1],a=tau*u;
        const lobes=cos(5*a+.46*v), irregular=.014*sin(3*a+.5)+.008*sin(7*a-.16);
        const bulge=.011*lobes+irregular;
        const r=Math.max(.001,w*(1+bulge));
        const height=h+w*(.018*lobes+.034*cos(a+.9));
        // Hold a few texels back from adjacent species at oblique mip levels.
        const U=(tile%2+.008+u*.984)*.5,V=1-((tile>>1)+.02+(1-v)*.96)*.5;
        const ao=(.48+.52*smooth(clamp(v*1.6)))*(1-.24*v**10);
        return [sin(a)*r+neck(v),height,cos(a)*r,U,V,ao];
      });
    }
    const stemPath=t=>new THREE.Vector3(neck(1)+(.065*t+.084*t*t)*(pear?1.43:1),
      top-.031+stem*t,.023*sin(t*4));
    const twig=rod(hero?5:2,hero?7:5,stemPath,t=>.055-.019*t);
    // Five sepals hug the peel around the stalk.
    const calyx=grid(10,1,(u,v,i)=>{
      const r=v ? (i%2?.104:citrus?.226:.157) : .016;
      const slope=apple?.56:pear?.19:type==='lemon'?-.38:.26;
      return [neck(1)+r*sin(tau*u),top+(type==='lemon'?.048:.021)+slope*r,r*cos(tau*u),u,v,1];
    });
    const branch=stemPath(.91);
    const leaf=grid(6,hero?10:5,(u,v)=>{
      const transverse=Math.sign(u-.5)*Math.abs(2*u-1)**2.92, span=.342*sin(Math.PI*v)**.79+.003;
      const a=branch.x+1.36*v,b=branch.y+.196*sin(Math.PI*v)+.04*v-.21*v*v;
      const curl=span*(.29*transverse*transverse+.24*transverse*cos(6*v));
      const light=(u===.5?2.25:u===0||u===1?.58:1)*(.79+.21*v);
      return [a,b+curl,branch.z+span*transverse+.14*sin(v*3.4),u,v,light];
    },false);
    const parts={peel,twig,calyx,leaf,base:peel.userData.hearthLight};
    cache.set(key,parts);
    return parts;
  }
  function fruit(x,y,z,radius,seed,type,cluster,point,onTable=false,keys=batches) {
    materials();
    const hero=!cluster, indoor=keys===counterBatches;
    const r=rng32(seed), {palette}=kinds[type], {peel,twig,calyx,leaf,base}=fruitParts(type,hero,point?.lower,seed);
    const citrus=type==='citrus'||type==='lemon';
    const tilt=hero?.46:type==='lemon'?1.44:type==='pear'?1.01:1.34;
    const pose={sx:radius,sy:radius*(.933+.13*r()),sz:radius*(.95+.083*r()),
      ry:tau*r(),rz:(r()*2-1)*tilt,rx:(r()-.5)*tilt};

    let exposed=true;
    if(onTable){
      const P=peel.attributes.position;
      const q=new THREE.Quaternion().setFromEuler(new THREE.Euler(pose.rx,pose.ry,pose.rz,'YXZ'));
      const size=new THREE.Vector3(pose.sx,pose.sy,pose.sz), p=new THREE.Vector3();
      const relativeY=new Float32Array(P.count);
      let bottom=Infinity;
      for(let i=0;i<P.count;i++){
        relativeY[i]=p.fromBufferAttribute(P,i).multiply(size).applyQuaternion(q).y;
        bottom=Math.min(bottom,p.y);
      }
      y-=bottom;
      peel.userData.hearthLight=relativeY.map((height,i)=>
        base[i]*(.48+.52*smooth(clamp((height-bottom)/(radius*.29)))));
    }
    if(cluster) {
      // Transform nearby fruit back into this peel's axes. A short, smooth
      // distance falloff softens contact even under a shaded awning.
      const inv=new THREE.Quaternion().setFromEuler(new THREE.Euler(pose.rx,pose.ry,pose.rz,'YXZ')).invert();
      const P=peel.attributes.position;
      const shade=new Float32Array(base);
      for(const other of cluster){
        if(other===point)continue;
        const d=new THREE.Vector3(other.u-point.u,other.y-point.y,other.v-point.v);
        if(d.lengthSq()>(other.s+1.85*radius)**2)continue;
        d.applyQuaternion(inv).multiplyScalar(1/radius);
        const size=other.s/radius;
        if(d.y>.94 && d.x*d.x+d.z*d.z<1.43)exposed=false;
        for(let i=0;i<P.count;i++){
          const q=(P.getX(i)-d.x)**2+(P.getY(i)-d.y)**2+(P.getZ(i)-d.z)**2;
          const distance=clamp((q-size*size)*.39);
          shade[i]*=.29+.71*smooth(distance);
        }
      }
      // A pale counter bounces light back into the narrow gaps. Keep some
      // colour even between several neighbours under a deep wine shelf.
      if(indoor)for(let i=0;i<P.count;i++)shade[i]=.16+.84*Math.sqrt(shade[i]);
      peel.userData.hearthLight=shade;
    }
    put(keys[0],peel,x,y,z,palette[Math.floor(r()*palette.length)],pose);
    peel.userData.hearthLight=base;
    if(!exposed)return;
    const stemColor=citrus?'#69632c':'#69411e';
    put(keys[1],calyx,x,y,z,citrus?'#728039':'#694c25',pose);
    put(keys[1],twig,x,y,z,stemColor,pose);
    // Only the higher fruit carry leaves on the narrow sideboards. The
    // outer bottom ring would let tips project past the marble nosing.
    if(indoor && point.lower)return;
    if(hero || r()<(indoor ? .49 : .17))put(keys[2],leaf,x,y,z,r()<.52?'#506127':'#66752a',pose);
  }

  // Leafy cuttings tucked into the willow and tied to the corner posts.
  // Alternate leaves on each stem. A folded midrib catches a narrow glint.
  function sprig(path,seed,count){
    const r=rng32(seed);
    const stem=rod(count+2,5,path,t=>.0053-.0039*t);
    put('marketReed',stem,0,0,0,'#776132');
    if(!cache.has('blade')){
      cache.set('blade',grid(8,10,(u,v)=>{
        const side=2*u-1, width=.203*Math.sin(Math.PI*v)**.79+.002;
        const midrib=.014*Math.exp(-75*side*side);
        const curl=.182*sin(Math.PI*v)-.116*v*v+width*(.21*side**2+.27*side*sin(6*v));
        return [v,curl+midrib,side*width+.055*sin(Math.PI*v),u,v,(side===0?1.46:.96)*(.7+.3*v)];
      },false));
    }
    const angle=tau*r();
    for(let i=0;i<count;i++){
      const p=path(.16+.82*i/(count-1)),length=.099+.058*r();
      put('marketLeaf',cache.get('blade'),p.x,p.y,p.z,r()<.64?'#486024':'#72862c',
        {sx:length,sy:length,sz:length*(.94+.29*r()),ry:angle+i*2.4+r()*.47,
         rz:-.86+.95*r(),rx:r()-.5});
    }
  }

  function willow(large) {
    const key=large?'largeTray':'smallTray';
    if(cache.has(key))return cache.get(key);
    const pieces=[],stakes=large?26:20,courses=large?11:9;
    const V=(a,r,h)=>new THREE.Vector3(sin(a)*r,h,cos(a)*r);
    const envelope=t=>.68+t*.274+.045*sin(t*Math.PI);
    const base=.038, rim=.604;
    // Uprights lean out with the willow. Every other horizontal course
    // passes behind a stake, then returns in front of the following one.
    for(let j=0;j<stakes;j++){
      pieces.push([rod(3,4,t=>V(tau*j/stakes,envelope(t),base+(rim-base)*t),.0154),0]);
    }
    for(let j=0;j<courses;j++){
      const band=grid(stakes*2,2,(u,v)=>{
        const a=u*tau, t=(j+.052+.895*v)/courses;
        const wave=cos(a*stakes*.5)*(j%2?-1:1);
        const round=sin(v*Math.PI);
        const rad=envelope(t)+.020*wave+.009*round;
        const height=base+(rim-base)*t+.003*sin(3*a)+.002*cos(a*7+v);
        const light=(.75+.22*round+.13*wave)*(.69+.31*t);
        return [sin(a)*rad,height,cos(a)*rad,6*u,j*.32+v*.29,light];
      });
      pieces.push([band,(j===1||j===courses-3)?2:1]);
    }
    pieces.push([rod(32,4,t=>V(tau*t,.68,.031),.031),2]);
    for(const phase of [0,Math.PI]){
      const braid=large?20:16;
      pieces.push([rod(7*braid,4,t=>{
        const angle=t*tau, twist=phase+angle*braid;
        return V(angle,.953+.017*cos(twist),rim+.019*sin(twist)+.004*sin(angle*3));
      },.023),phase?1:3]);
    }
    for(const side of [0,Math.PI]){
      const handle=t=>V(side+.246*cos(Math.PI*t),.943+.024*sin(Math.PI*t),rim-.041+.291*sin(Math.PI*t));
      pieces.push([rod(14,6,handle,.029),2]);
      // Narrow cane lashes wound tightly over both handle feet.
      for(const sign of [-1,1]){
        pieces.push([rod(15,4,t=>{
          const a=tau*3*t;
          return V(side+sign*(.265-.056*t),.955+.043*cos(a),rim+.047*sin(a));
        },.008),3]);
      }
    }
    cache.set(key,pieces);
    return pieces;
  }

  // A lower layer fills the flared tray. Settle each later fruit into the
  // lowest available pocket on its neighbours, favouring a central mound.
  function basket(x,floor,z,radius,seed,type,keys=batches) {
    materials();
    const r=rng32(seed), R=radius, turn=r()*tau;
    const canes=['#c4935c','#d9b67e','#e6c395','#be935f','#d9a960','#c89c64'];
    const indoor=keys===counterBatches, height=indoor?R*1.26:R;
    const pose={ry:turn,sx:R,sy:height,sz:R};
    // The shaded liner closes the gaps below the first layer.
    put('wood',new THREE.CylinderGeometry(.848,.665,.37,24),x,floor+.195*height,z,'#593b24',pose);
    for(const [part,band] of willow(R>=.27)){
      const tint=band===3?'#ffdf9f':band===2?'#aa7246':canes[Math.floor(r()*canes.length)];
      put(keys[1],part,x,floor,z,tint,pose);
    }
    if(!type)return; // Bakeries fill the lined tray with scored rolls.

    const count=indoor?9:Math.min(18,Math.max(12,Math.round(1+R*43)));
    const size=.913*R/(1+1/sin(Math.PI/count));
    const extent=.907*R-size;
    const stretch=type==='apple'?.84:type==='citrus'?.93:.99;
    const pile=[];
    // Concentric packing on the liner. Set the rings out independently so a
    // few millimetres of local variation never lift an entire row into the air.
    let lastRing=extent;
    for(let d=extent, n=count;d>size*1.22&&n>0;d-=size*1.84,n-=6) {
      lastRing=d;
      const shift=tau*r();
      for(let i=0;i<n;i++){
        const angle=shift+tau*(i+.069*r())/n;
        const dist=d+size*(r()-.5)*.12,s=size*(.92+.1*r());
        pile.push({u:dist*cos(angle),v:dist*sin(angle),s,lower:true,y:.374*height+s*(.85+.12*r())});
      }
    }
    if(lastRing>size*1.81){
      pile.push({u:0,v:0,s:size,lower:true,y:.374*height+size*.94});
    }
    const top=Math.ceil(pile.length*.54);
    for(let i=0;i<top;i++){
      const s=size*(.91+.114*r());
      let score=Infinity,best;
      for(let j=0;j<48;j++){
        const d=Math.sqrt(r())*extent*.855,a=tau*r(),u=cos(a)*d,v=sin(a)*d;
        let y=.41*height+s;
        for(const other of pile) {
          const left=((s+other.s)*.988)**2-(u-other.u)**2-(v-other.v)**2;
          if(left>0)y=Math.max(y,other.y+stretch*Math.sqrt(left));
        }
        const merit=y+d*.217+r()*size*.22;
        if(merit<score){score=merit;best={u,v,s,y};}
      }
      pile.push(best);
    }
    for(const [i,p] of pile.entries()){
      // The small fruit bowls indoors carry a few pieces of contrasting
      // citrus. Use orange in place of apple on top, where sizes match.
      const mixed=indoor && type==='apple' && !p.lower && i%3===1;
      fruit(x+p.u,floor+p.y,z+p.v,p.s,(r()*4294967296)>>>0,mixed?'citrus':type,pile,p,false,keys);
    }
  }

  // Counter goods share the market textures, but belong to the cabinet.
  // Keep their part-tagged batches in buildWorld's normal collapse path
  // even when the first outdoor stand flushes its own local geometry.
  function counterMaterials(){
    materials();
    for(let i=0;i<batches.length;i++){
      const key=counterBatches[i];
      if(MAT[key])continue;
      const {map,normalMap,roughnessMap,roughness,side}=MAT[batches[i]];
      MAT[key]=std({map,normalMap,roughnessMap,roughness,side});
      MAT[key].color.setScalar(i===1 ? 1.43 : 1.66);
      SHARED_MATS.add(MAT[key]);
      BK[key]=new Batch();
    }
  }
  function counter(x,floor,z,seed,type){
    counterMaterials();
    basket(x,floor,z,.154,seed,type,counterBatches);
  }
  function tray(pile,type){
    counterMaterials();
    for(const p of pile)fruit(p.u,p.y,p.v,p.s,p.seed,type,pile,p,false,counterBatches);
  }
  return {basket,fruit,sprig,finish,counter,tray};
})();

const vellaraProduce=['lemon','pear','citrus','apple'];
function vellaraBasket(p,radius,kind,seed){
  MarketProduce.basket(p.x,p.y,p.z,radius,seed,vellaraProduce[kind]);
}

// Wicker, painted linen and hand-lettered timber placards for the fruit market.
function vellaraMarket(){
  if(MAT.vellaraCanvas)return;
  valeMaterials();
  const map=canvasTex(1024,512,(g,w,h)=>{
    const r=rng32(779);
    for(let i=0;i<4;i++){
      const y=128*i,c=["#8e1d24","#326676","#bc7622","#467156"][i];
      for(let x=0;x<w;x+=64){
        g.fillStyle=x%128?"#ecd6b3":c;g.fillRect(x,y,64,128);
        const shade=g.createLinearGradient(x,0,x+64,0);
        shade.addColorStop(0,"#341f1a67");shade.addColorStop(.12,"#fff2c018");
        shade.addColorStop(.62,"#f5d49f20");shade.addColorStop(1,"#34242136");
        g.fillStyle=shade;g.fillRect(x,y,64,128);
        for(let j=0;j<128;j+=5){
          g.fillStyle="#e7c89196";g.fillRect(x+2,y+j,1,3);
        }
      }
      for(const row of [4,120]){
        g.fillStyle="#ffedb744";g.fillRect(0,y+row,w,4);
        g.fillStyle="#715c3d";g.fillRect(0,y+row,w,1);
        for(let x=0;x<w;x+=7){g.fillStyle="#ecdaa4c4";g.fillRect(x,y+row+2,5,1);}
      }
    }
    for(let i=0;i<w;i+=2){g.fillStyle="#331d151c";g.fillRect(i,0,1,h);}
    for(let j=0;j<h;j+=2){g.fillStyle="#1f100a15";g.fillRect(0,j,w,1);}
    for(let i=0;i<6400;i++){g.fillStyle="#f6d79738";g.fillRect(r()*w,r()*h,r()*6,1);}
  });
  const weave=reliefMaps(map,.27);
  MAT.vellaraCanvas=std({map,normalMap:weave.n,roughness:.97,side:THREE.DoubleSide});
  BK.vellaraCanvas=new Batch();SHARED_TEX.add(map);SHARED_TEX.add(weave.n);SHARED_MATS.add(MAT.vellaraCanvas);
  oasisWaterSkin("vellaraPlacard",1024,512,(g,w,h)=>{
    const wear=rng32(28263);
    for(let i=0;i<4;i++){
      const x=i%2*w*.5,y=(i>>1)*h*.5;
      g.save();g.translate(x,y);
      g.fillStyle="#805036";g.fillRect(0,0,512,256);
      g.fillStyle="#263a35";g.fillRect(14,14,484,228);
      g.strokeStyle="#bfa876";g.lineWidth=4;g.strokeRect(26,26,460,204);
      g.fillStyle="#fff0c5";g.textAlign="center";g.font="bold italic 88px serif";
      g.fillText(["Limoni","Pere","Arance","Mele"][i],256,130,414);
      g.font="bold 32px serif";g.fillText("M E R C A T O",256,190);
      // Sun cracks run with the grain. Bare timber shows first where
      // fingers lift the sign from its two iron pins.
      for(let j=0;j<520;j++){
        const length=3+91*wear()**3;
        const u=wear()*(512-length),v=wear()*256;
        const edge=Math.min(v,256-v);
        g.fillStyle=edge<26?"#ce864a85":j%3?"#130f1228":"#fff0cd23";
        g.fillRect(u,v,length,.4+wear()*(edge<26?2.2:.8));
      }
      for(const pin of [34,478]){
        g.fillStyle="#191a17";g.beginPath();g.arc(pin,34,4.6,0,Math.PI*2);g.fill();
        g.fillStyle="#94846b";g.beginPath();g.arc(pin-.6,33,3,0,Math.PI*2);g.fill();
      }
      g.restore();
    }
  },.79,0);
}
// The rain map samples the very same pitched canvas as the mesh. The native
// box ends at the tabletop and has no information about this overhang.
function vellaraMarketRoof(b){
  const along=b.w>=b.d, span=Math.max(b.w,b.d)+.42,depth=Math.min(b.w,b.d)+.522;
  const dx=(along?span:depth)/2,dz=(along?depth:span)/2,seed=9401+b.i*289;
  const phase=rng32(seed)()*6.28, sin=Math.sin;
  function roof(u,v){
    const slope=Math.abs(2*v-1);
    const fold=.009*sin(16*Math.PI*u+.46*sin(5*v+phase))+.004*sin(39*u+phase);
    return 2.562-.146*slope-.019*sin(Math.PI*slope)+fold*(.32+.68*slope);
  }
  // Inverse of marketFrame.pt, including the quarter-turn on long Z stalls.
  function heightAt(x,z){
    const u=along?x-b.cx:z-b.cz,v=along?z-b.cz:b.cx-x;
    return roof(.5+u/span,.5+v/depth);
  }
  return {i:b.i,x0:b.cx-dx,x1:b.cx+dx,z0:b.cz-dz,z1:b.cz+dz,
    span,depth,seed,phase,roof,heightAt};
}

// Keep each stand in its original three culling batches. The awning scatters
// light over the stock, but the same fruit on an open cart or in a shop sees
// a different sky. Share the source pixels, not the material instances.
function vellaraStallLight(mesh,key,canopy){
  const skin=key==='marketSkin',leaf=key==='marketLeaf';
  const name=key.replace('market','vellaraStall');
  const g=mesh.geometry,p=g.attributes.position;
  const opening=new Uint8Array(p.count);
  // Project the solar ray to the hem. Use a broad soft edge for the
  // scattered component and keep the actual shadow test on the mesh.
  for(let i=0;i<p.count;i++){
    const t=(2.31-p.getY(i))/SUN.y;
    const x=p.getX(i)+SUN.x*t,z=p.getZ(i)+SUN.z*t;
    const gap=Math.max(canopy.x0-x,x-canopy.x1,canopy.z0-z,z-canopy.z1);
    opening[i]=Math.round(255*smooth(Math.min(1,Math.max(0,(gap+.36)/.72))));
  }
  g.setAttribute('marketOpen',new THREE.BufferAttribute(opening,1,true));
  if(!MAT[name]){
    const {map,normalMap,roughnessMap,side}=MAT[key];
    const m=std({map,normalMap,roughnessMap,side,roughness:skin?1:leaf?.63:.89});
    if(skin)m.normalScale.setScalar(.76);
    const base=m.onBeforeCompile,program=m.customProgramCacheKey;
    m.customProgramCacheKey=()=>program.call(m)+'|'+name;
    m.onBeforeCompile=function(sh,renderer){
      base.call(this,sh,renderer);
      sh.vertexShader='attribute float marketOpen; varying float vMarketOpen;\n'+
        sh.vertexShader.replace('#include <begin_vertex>',`
          #include <begin_vertex>
          vMarketOpen=marketOpen;
        `);
      sh.fragmentShader='varying float vMarketOpen;\n'+sh.fragmentShader
        .replace('#include <aomap_fragment>',`
          // A warm diffuse underside and the open sides both fill the
          // shadows. Use the directional light's actual colour and energy
          // so filtered light falls with the sun under an overcast sky.
          #if NUM_DIR_LIGHTS > 0
            vec3 marketN=normal*mat3(viewMatrix);
            float sky=.5+.5*marketN.y;
            float reach=.5+.5*dot(marketN,uSkySun);
            float shade=1.-vMarketOpen;
            float spread=(.038+.094*shade)*(.22+.51*sky+.27*reach);
            ${leaf?'spread+=.11*(1.-reach);':''}
            ${skin?'spread+=.049*shade*(.48+.52*sky);':''}
            ${skin?`
              // An open hem can still face the shadow of the upper storey.
              // Three has already tested the sun against the live walls.
              // Compare it to the available skylight before filtering either.
              if(vMapUv.x>.5 && vMapUv.y>.5){
                vec3 weights=vec3(.56,.34,.10);
                float blocked=marketShade(dot(reflectedLight.directDiffuse,weights),
                                          dot(reflectedLight.indirectDiffuse,weights));
                // Red wax reflects a broad patch of pale canvas high on
                // the cheek. Let the original contact tint close the lobe
                // against neighbouring fruit and the bottom of the basket.
                float up=dot(reflect(-geometryViewDir,normal),viewMatrix[1].xyz);
                float wax=blocked*smoothstep(.61,.98,up)*(.58+.42*vMarketOpen);
                float source=reflectedLight.indirectDiffuse.r/max(.34,material.diffuseContribution.r);
                reflectedLight.indirectSpecular+=material.specularColor*vec3(1.,.84,.67)*(wax*source);
                // Outside the canopy's projected shade the opening returns
                // sky light instead. The normal room probe still applies.
                reflectedLight.indirectDiffuse*=1.+vec3(.88,.63,.43)*(blocked*vMarketOpen*sky*sky);
              }
            `:''}
            vec3 canvas=vec3(1.,.82,.61)*directionalLights[0].color;
            reflectedLight.indirectDiffuse+=canvas*material.diffuseContribution*(spread/PI);
            reflectedLight.directDiffuse*=mix(.31,.62,vMarketOpen);
            reflectedLight.directSpecular*=mix(.21,.56,vMarketOpen);
            ${skin?'reflectedLight.directSpecular*=vec3(1.24,1.12,.96);':''}
          #endif
          #include <aomap_fragment>
        `);
      if(!skin)return;
      // At the stall a shopper can see both poles of the fruit. Grow the
      // blush in three dimensions so the mottles keep a constant physical
      // scale around the stem and never pinch together at the UV poles.
      sh.fragmentShader=`
        float marketShade(float direct,float indirect){
          return 1.-smoothstep(.44,1.84,direct/max(indirect,.0001));
        }
        float marketHash(vec2 p){
          vec3 q=fract(p.xyx*vec3(.1031,.1137,.1379));
          q+=dot(q,q.yzx+19.19);
          return fract((q.x+q.y)*q.z);
        }
        float marketSlice(vec2 p){
          vec2 c=floor(p),f=fract(p);
          f=f*f*(3.-2.*f);
          return mix(mix(marketHash(c),marketHash(c+vec2(1,0)),f.x),
            mix(marketHash(c+vec2(0,1)),marketHash(c+1.),f.x),f.y);
        }
        float marketMottle(vec3 p){
          vec2 stepY=vec2(17.,37.);
          vec2 q=p.xz+floor(p.y)*stepY;
          return mix(marketSlice(q),marketSlice(q+stepY),smoothstep(0.,1.,fract(p.y)));
        }
      `+sh.fragmentShader.replace('#include <map_fragment>',`
        #include <map_fragment>
        vec3 orchard=(-vViewPosition-viewMatrix[3].xyz)*mat3(viewMatrix);
        float ripe=marketMottle(orchard*35.)-.5;
        float grain=marketMottle(orchard*163.)-.5;
        if(vMapUv.x<.5){
          // Keep the pigment variation per piece from the vertex colour
          // and leave a little of the original green around the calyx.
          vec3 lemon=vec3(.629,.361,.018)+ripe*vec3(-.14,.092,.004);
          vec3 orange=vec3(.565,.157,.010)+ripe*vec3(-.074,.101,.002);
          diffuseColor.rgb=mix(diffuseColor.rgb,vMapUv.y<.5?lemon:orange,.73);
        }else if(vMapUv.y>.5){
          diffuseColor.rgb+=vec3(.023,.018,.005)*(2.-vMarketOpen);
        }
        diffuseColor.rgb*=1.+.092*grain+.071*ripe;
      `).replace('#include <roughnessmap_fragment>',`
        #include <roughnessmap_fragment>
        vec2 peel=fract(vMapUv*2.);
        vec2 cells=peel*vec2(126.,64.);
        float resolved=1.-smoothstep(.34,1.22,length(fwidth(cells)));
        if(vMapUv.x<.5){
          float dimple=smoothstep(.61,.704,roughnessFactor);
          vec2 slot=floor(cells),local=fract(cells)-.5;
          vec2 pit=local+.39*(vec2(marketHash(slot),marketHash(slot+23.))-.5);
          float pore=resolved*(1.-smoothstep(.04,.31,length(pit)));
          float spot=step(.954,marketHash(slot+77.))*pore;
          diffuseColor.rgb*=1.-.16*dimple-.31*pore-.42*spot;
          roughnessFactor+=.03*pore;
        }
        roughnessFactor=max(.46,mix(roughnessFactor,.80-.325*vMarketOpen,.66));
      `);
    };
    MAT[name]=m;
    SHARED_MATS.add(m);
  }
  mesh.material=MAT[name];
}

function stall(b){
  vellaraMarket();
  const frame=marketFrame(b),{L,D,pt,solid}=frame,n=Math.floor((L-.1)/.5),yaw=b.w>=b.d?0:-Math.PI/2;
  const style=(b.cx>0?1:0)+(b.cz>0?2:0);
  const awning=pick(AWNINGS), canopy=vellaraMarketRoof(b),seed=canopy.seed, random=rng32(seed);
  const spacing=(L-.1)/n;
  vellaraOak();
  // Keep the original six supports and their level top. Turn the grain
  // around each edge on the continuous oak map, with rounded, worn corners
  // and the last few millimetres picked out by the light.
  function timber(w,h,d,u,y,v,tint,top=false){
    const size=[w,h,d],steps=top?[102,3,12]:[3,Math.ceil(h/.08)+2,3];
    const g=new THREE.BoxGeometry(w,h,d,...steps);
    const {position:P,uv,normal:N}=g.attributes;
    const shade=g.userData.hearthLight=new Float32Array(P.count),shift=random();
    const offset=new THREE.Vector3(),point=offset.clone(),r=top?.007:.004;
    const coords=[0,0,0],inside=[0,0,0],axis=top?0:1;
    const fade=t=>smooth(Math.min(1,Math.max(0,t)));
    for(let i=0;i<P.count;i++){
      const face=N.getX(i)?0:N.getY(i)?1:2;
      for(let j=0;j<3;j++){
        const t=P.getComponent(i,j),end=size[j]/2;
        // Concentrate two rings on each bevel and weld the corner
        // positions mathematically across the three UV islands.
        const s=Math.round((t/size[j]+.5)*steps[j]);
        coords[j]=s===0?-end:s===steps[j]?end:(2*(s-1)/(steps[j]-2)-1)*(end-r);
        inside[j]=Math.min(end-r,Math.max(-end+r,coords[j]));
      }
      offset.fromArray(coords).sub(point.fromArray(inside));
      const corner=offset.lengthSq()>1.1*r*r;
      const chip=Math.sin(62*coords[axis]+29*shift)*Math.sin(19*coords[axis]+shift);
      offset.normalize();
      point.addScaledVector(offset,r*(corner?.78+.21*chip:1));
      const {x,y:dy,z}=point;
      P.setXYZ(i,x,dy,z);
      N.setXYZ(i,offset.x,offset.y,offset.z);
      const along=face===axis?(face+1)%3:axis;
      uv.setXY(i,shift+point.getComponent(along)/2.4,
        .35+shift*.8+point.getComponent(3-face-along)/2.4);
      let light=(.57+.43*fade((y+dy)/.19))*(corner?1.19+.19*chip:1);
      if(top&&N.getY(i)>0){
        // The first course of willow is on a 152 mm radius. Trace the
        // ring on all six planks, including the two meeting under a tray.
        const dist=Math.hypot(x-Math.round(x/spacing)*spacing,Math.abs(z+v)-.27);
        const edge=dist-.152;
        light*=.105+.43*fade((edge+.024)/.047)+.465*fade(edge/.12);
        const fruit=Math.hypot(Math.abs(x)-(L/2-.096),z+v-Math.sign(x)*.014);
        const post=Math.hypot(Math.abs(x)-(L/2-.065),Math.abs(z+v)-(D/2-.046));
        light*=.085+.915*fade((Math.min(fruit,post-.015)-.012)/.068);
        light*=1-.23*fade((Math.abs(z)-d*.5+.015)/.013);
      }else if(!top){
        light*=.61+.39*fade(Math.min(Math.abs(y+dy-.942),Math.abs(y+dy-2.395))/.11);
      }
      shade[i]=light;
    }
    const p=pt(u,y,v);
    put("vellaraOak",g,p.x,y,p.z,tint,{ry:yaw});
  }
  for(let i=0;i<6;i++){
    timber(L,.105,D/6-.002,0,.898,(i-2.5)*D/6,mixHex('#b79b80','#eacda8',random()),true);
  }
  // Forged pins sit in a darker countersink near the two feet. A pair
  // of ferrules protects the lower posts from the splash off the street.
  for(const sign of [-1,1]){
    for(const side of [-1,1]){
      const u=sign*(L/2-.065),v=side*(D/2-.046);
      solid("metal",.093,.096,.092,u,.053,v,"#423b32");
      for(const y of [.014,.095])solid("metal",.097,.008,.096,u,y,v,"#75624a");
      for(const y of [.046,.794,2.358]){
        const p=pt(u,y,v+side*(y<.1?.047:.043));
        put("metal",new THREE.CylinderGeometry(.014,.015,.003,12),p.x,y,p.z,"#44372a",{ry:yaw,rx:Math.PI/2});
      }
    }
    for(let i=0;i<6;i++){
      const p=pt(sign*(L/2-.046),.9505,(i-2.5)*D/6);
      put("metal",new THREE.CylinderGeometry(.009,.012,.002,12),p.x,p.y,p.z,"#513a29");
      put("metal",new THREE.CylinderGeometry(.006,.008,.0025,7),p.x,p.y+.001,p.z,"#9b8765");
    }
  }
  for(const side of [-1,1]){
    const v=side*(D/2-.046);
    solid("wood",L,.088,.085,0,.807,v,"#744327");
    solid("wood",L,.047,.061,0,2.412,v,"#634328");
    for(const s of [-1,1]){
      const u=s*(L/2-.065);
      timber(.09,.86,.089,u,.428,v,"#987959");
      timber(.066,1.511,.066,u,1.68,v,"#c2a380");
      solid("metal",.078,.072,.079,u,2.362,v,"#876334");
      seg("wood",pt(u,2.166,v),pt(u-.242*s,2.407,v),.043,"#6e4f32");
      for(const h of [.797,2.358]){
        const p=pt(u,h,v+side*.043);
        put("metal",new THREE.CylinderGeometry(.012,.012,.012,6),p.x,h,p.z,"#5d4635",{ry:yaw,rx:Math.PI/2});
      }
    }
  }
  vellaraMarketCloth(frame,yaw,style,canopy);
  for(const s of [-1,1]){
    const sign=new THREE.PlaneGeometry(.724,.362),uv=sign.attributes.uv;
    for(let i=0;i<4;i++)uv.setXY(i,(style%2+uv.getX(i))*.5,1-((style>>1)+1-uv.getY(i))*.5);
    const p=pt(0,.576,s*(D/2+.021));
    solid("wood",.742,.381,.036,0,.576,s*D/2,"#6f4027");
    put("vellaraPlacard",sign,p.x,p.y,p.z,"#ffffff",{ry:yaw+(s<0?Math.PI:0)});
    // Empty fruit crates stowed below the counter. Keep the feet and slats
    // recessed behind the legs so no boards extend into the alley.
    for(let layer=0;layer<(s>0?2:1);layer++){
      const u=s*(L*.5-.505-.033*layer),v=.046*layer,y=.317*layer;
      solid("wood",.633,.026,.806,u,y+.013,v,"#573820");
      for(const sign of [-1,1]){
        for(const j of [-1,1])timber(.044,.308,.046,u+.284*sign,y+.163,v+.35*j,"#926135");
        for(let j=0;j<3;j++){
          const level=y+.073+.099*j;
          solid("wood",.022,.079,.806,u+sign*.317,level,v,j===1?"#815432":"#956538");
          solid("wood",.608,.079,.024,u,level,v+sign*.388,"#855331");
        }
      }
    }
  }
  for(let j=0;j<n;j++){
    const variety=PRODUCE.indexOf(pick(PRODUCE))%4;
    const kind=j===n-2?(style+2)%4:j%2?variety:style;
    for(const s of [-1,1])vellaraBasket(pt((j-(n-1)/2)*spacing,.9505,s*.27),.223,kind,144+j*17+s*11+AWNINGS.indexOf(awning));
  }
  for(const s of [-1,1]){
    const p=pt(s*(L/2-.096),.9505,.014*s);
    MarketProduce.fruit(p.x,p.y,p.z,.041,seed+s,vellaraProduce[(style+2)%4],null,null,true);
    const k=seed+s*43;
    // A cutting amongst the fruit, with a second bunch lashed to the post.
    MarketProduce.sprig(t=>pt(s*(spacing*(n-1)/2-.133*t),1.095+.17*t-.065*t*t,
      -s*(.29+.21*t)),k,7);
    MarketProduce.sprig(t=>pt(s*(spacing-.03-.29*t),1.09+.32*t-.233*t*t,
      -s*(.426+.057*t)),k+22,11);
    const u=s*(L/2-.065),v=-s*(D/2-.046),h=1.876+.16*random();
    for(let j=0;j<3;j++){
      const a=pt(u,h+j*.007,v);
      put('marketReed',new THREE.TorusGeometry(.046,.0036,4,14),a.x,a.y,a.z,'#bb9464',{rx:Math.PI/2});
    }
    for(const dir of [-1,1]){
      MarketProduce.sprig(t=>pt(u-s*(.036+.17*t+.047*Math.sin(t*Math.PI)),h-(.37+dir*.09)*t*t,
        v+s*(.127+dir*.098)*t),k+dir*7,12);
    }
    MarketProduce.sprig(t=>pt(u+s*.032*Math.sin(4*t),h-.35*t*t,
      v+s*(.039+.307*t)),k+45,14);
  }
  MarketProduce.finish(b.i,(mesh,key)=>vellaraStallLight(mesh,key,canopy));
}
function cart(b){
  vellaraMarket();
  const {L,D,pt,solid}=marketFrame(b),yaw=b.w>=b.d?0:-Math.PI/2;
  // The two deliveries facing the square arrived from opposite ends. All
  // fittings are local to the native 2.6 x 1.5 m footprint, including grips.
  const r=rng32(71083+b.i),dir=b.i%2?1:-1,end=L/2-.16,side=D/2-.14;
  const oak=()=>mixHex('#845439','#c28b58',r()),iron='#52483e';
  const spindle=(mat,u,y,v,radius,len,tint,n=10)=>{
    const p=pt(u,y,v);
    put(mat,new THREE.CylinderGeometry(radius,radius,len,n),p.x,y,p.z,tint,{ry:yaw,rx:Math.PI/2});
  };
  // A low slatted bed exposes the woven rims and keeps the fruit piles
  // below the top of the cart's solid volume.
  for(let i=-4;i<=4;i++)solid('wood',2*end,.062,.135,0,.729,i*.139,oak());
  for(const s of [-1,1]){
    solid('wood',2*end,.085,.089,0,.658,s*.403,'#67452e');
    solid('wood',.136,.232,.091,0,.505,s*.403,'#67452e');
    for(let i=0;i<3;i++){
      const y=.731+i*.085,h=.074+r()*.007;
      solid('valeTimber',2*end-.047-r()*.013,h,.036,0,y,s*side,oak());
      solid('valeTimber',.044,h,2*side+.026,s*(end-.022),y,0,oak());
    }
    for(const u of [-1.048,-.683,.683,1.048]){
      solid('metal',.044,.29,.018,u,.805,s*(side+.025),iron);
      for(const y of [.734,.902])spindle('metal',u,y,s*(side+.039),.013,.012,'#b59870',6);
    }

    // Hardwood spokes, iron tyre and a capped axle. Each rim contacts the paving.
    const v=s*(D/2-.082),p=pt(0,.4,v);
    for(const [mat,radius,thick,color] of [['metal',.37,.03,iron],['wood',.334,.036,oak()]]){
      put(mat,new THREE.TorusGeometry(radius,thick,8,28),p.x,p.y,p.z,color,{ry:yaw,ao:true});
    }
    for(let i=0;i<12;i++){
      const a=i*Math.PI/6,u=Math.cos(a),h=Math.sin(a);
      seg('wood',pt(.06*u,.4+.06*h,v),pt(.334*u,.4+.334*h,v),.032,oak());
    }
    spindle('wood',0,.4,v,.091,.093,oak(),14);
    spindle('metal',0,.4,v+s*.044,.094,.025,iron,14);
    spindle('metal',0,.4,v+s*.063,.046,.031,'#977857',6);
    // Stowed shafts and iron shoes on the parking stand.
    const leg=.92*dir;
    solid('wood',.071,.594,.07,leg,.315,s*.403,'#745239');
    solid('metal',.093,.052,.092,leg,.026,s*.403,iron);
    seg('wood',pt(leg,.22,s*.403),pt(.535*dir,.63,s*.403),.048,'#805838');
    solid('wood',.57,.065,.063,dir*(L/2-.286),.659,s*.403,oak());
    solid('metal',.032,.078,.076,dir*1.145,.659,s*.403,iron);
  }
  spindle('metal',0,.4,0,.042,D-.154,iron);

  // A single empty tray left on the suspended willow rack under the tail.
  const rack=-dir*.764;
  for(const u of [-.208,0,.208])solid('wood',.196,.039,.893,rack+u,.245,0,oak());
  for(const s of [-1,1])for(const u of [-.26,.26])
    solid('metal',.039,.412,.023,rack+u,.431,s*.41,iron);
  const tray=pt(rack,.265,(r()-.5)*.228);
  MarketProduce.basket(tray.x,tray.y,tray.z,.259,b.i*817,null);

  if(b.i===70||b.i===71){
    // Furled awning strapped across the tailboard. Use only one sun-bleached
    // stripe band from the existing market atlas, including its stitched hem.
    const u=-dir*(end+.063),y=.851,p=pt(u,y,0);
    const roll=new THREE.CylinderGeometry(.066,.064,1.256,14,22);
    const {position:P,normal,uv}=roll.attributes;
    for(let i=0;i<P.count;i++){
      const t=P.getY(i)/1.256+.5,fold=1+.04*Math.sin(55*t)+.026*Math.cos(119*t);
      P.setXYZ(i,P.getX(i)*fold,P.getY(i),P.getZ(i)*fold);
      // Keep the circular cuts planar so the weave has valid tangents.
      const cap=Math.abs(normal.getY(i))>.99;
      const a=cap ? .074+.041*uv.getX(i):t*.625,wrap=cap?uv.getY(i):uv.getX(i);
      uv.setXY(i,a,1-((b.i%2)*128+2+124*wrap)/512);
    }
    roll.computeVertexNormals();
    put('vellaraCanvas',roll,p.x,y,p.z,'#fff1d2',{ry:yaw,rx:Math.PI/2});
    for(const s of [-1,1]){
      const v=s*.417;
      for(const dv of [-.008,.008]){
        const q=pt(u,y,v+dv);
        put('marketReed',new THREE.TorusGeometry(.066,.007,5,16),q.x,y,q.z,'#986b42',{ry:yaw});
      }
      seg('marketReed',pt(u,y+.067,v),pt(-dir*(end-.041),.948,v),.013,'#ac8050');
      seg('marketReed',pt(u,y-.067,v),pt(-dir*(end-.02),.72,v),.013,'#ac8050');
    }
  }

  // Retain all six deliveries and exactly three original town seed draws.
  for(let i=0;i<3;i++){
    const u=(i-1)*.779,seed=Math.floor(RND()*100000);
    for(const s of [-1,1])vellaraBasket(pt(u,.76,s*.307),.29,(i+(s>0?1:0))%4,seed+s);
  }
  MarketProduce.finish(b.i);
}

// Garden loam under the four trees. Embed the granular relief in the existing
// material pass and darken the inset at the stone edge and under the root ball.
function piazzaEarth(b) {
  freightMaterial("piazzaEarth",512,512,(ctx,w,h)=>{
    const r=rng32(732845);
    const pixels=ctx.createImageData(w,h);
    for(let i=0;i<w*h;i++){
      const u=i%w/w-.5,v=Math.floor(i/w)/h-.5;
      const edge=Math.min(.5-Math.abs(u),.5-Math.abs(v));
      const shade=(1-.61*Math.exp(-edge*47))*(1-.51*Math.exp(-13*(u*u+v*v)));
      const value=(78+67*r()**2+19*Math.sin(22*u+Math.sin(11*v))*Math.cos(37*v-3*u))*shade;
      pixels.data.set([value,value*.784,value*.54,255],i*4);
    }
    ctx.putImageData(pixels,0,0);
    const chips=["#2d2116","#866346","#20190f","#9d805f","#463a22","#321f0b","#675934"];
    // Seat each stone in the loam with a dark socket. A short glint
    // on the exposed lip separates the ochre gravel from leaf litter.
    for(let i=0;i<4100;i++){
      const x=w*(.021+.958*r()),y=h*(.021+.958*r());
      const a=(1+5*r()**4)*w/384,d=(.45+1.34*r())*h/384,angle=r()*Math.PI;
      ctx.beginPath();ctx.ellipse(x,y+.7,a+.9,d+.8,angle,0,Math.PI*2);
      ctx.fillStyle="#27170e80";ctx.fill();
      ctx.beginPath();
      ctx.ellipse(x,y,a,d,angle,0,Math.PI*2);
      ctx.fillStyle=chips[i%chips.length];ctx.fill();
      if(a>4){
        ctx.beginPath();ctx.ellipse(x,y,a,d,angle,3.5-angle,5.5-angle);
        ctx.strokeStyle="#ebce9b81";ctx.lineWidth=.8;ctx.stroke();
      }
    }
  },.105,0,.985);
  box("piazzaEarth",b.w-.166,.058,b.d-.166,b.cx,b.h+.01,b.cz,"#e2d7c6",
    {stretch:true,ry:Math.PI*(b.i%2)});
}

// Alternate which pair of courses passes right through the corners. A
// recessed core behind every bed joint seals the reveal, even at knee height.
function vellaraTreeBed(b){
  const rand=rng32(4309+b.i),block=vellaraMason("vellaraStone",rand,true);
  const shades=["#d9ccb4","#e3d5bd","#dbceb7","#d2c4ae","#efe2cb"];
  const {w,d,cx,cz,h}=b,lip=h-.071,neck=lip-.055;
  function course(row,bottom,top,over,depth,r,tint){
    const mid=(top+bottom)*.5;
    const low=row?bottom-.009:0,high=row===5?top-.022:top;
    box("vellaraStone",w+2*over-.042,high-low,d+2*over-.042,cx,(low+high)/2,cz,
      row===0?"#7a755c":"#a29683",{tu:1.17});
    for(const face of facesOf(b)){
      const returns=(face.nx===0)===(row%2===0);
      const reach=face.W/2+over-(returns?depth:0);
      const split=(rand()-.5)*.17+(row%2?.065:-.065);
      for(const side of [-1,1]){
        const [x,z]=fpoint(face,(split+side*reach)*.5,over-depth*.5);
        const width=reach-side*split-.004;
        const tone=tint||shades[Math.floor(rand()*shades.length)];
        block(width,top-bottom-.003,depth,x,mid,z,face.yaw,tone,r*(.86+.22*rand()));
      }
    }
  }
  course(0,0,.12,.017,.135,.009,"#bdb199");
  const rise=(neck-.12)/3;
  for(let row=1;row<=3;row++)
    course(row,.12+rise*(row-1),.12+rise*row,0,.124,.008);
  course(4,neck,lip,.0305,.123,.006,"#c4b497");
  course(5,lip,h+.033,.05,.14,.012,"#fff4db");

  // Patinated weep holes at the two low points facing the fountain.
  for(const face of facesOf(b)){
    if(face.nx*cx+face.nz*cz>=0)continue;
    const u=face.W*.248*(b.i%2===0?1:-1);
    fput("vellaraBrass",new THREE.CircleGeometry(.028,12),face,u,.183,.001,"#171c15");
    fput("vellaraBrass",new THREE.TorusGeometry(.029,.006,5,12),face,u,.183,.005,"#696c53");
  }
}

function planter(b) {
  const {cx:x,cz:z,w,d,h}=b,seed=rng32(1777+b.i);
  const stone="vellaraStone";
  vellaraTreeBed(b);
  piazzaEarth(b);
  tree(x,h,z,1);
  townVerge.bed(b);
  const chip=new THREE.IcosahedronGeometry(1,0);
  for(let k=0;k<41;k++){
    const a=seed()*Math.PI*2,rad=.018+seed()*.046;
    const dx=(seed()-.5)*(w-.24),dz=(seed()-.5)*(d-.24);
    put(stone,chip,x+dx,h+.042,z+dz,k%3?"#8f784d":"#dbc893",{ry:a,sx:rad,sy:rad*.53,sz:rad*.84});
  }
  for(let i=0;i<26;i++){
    const t=i*2.4,depth=.63+.37*seed();
    const sx=x+Math.cos(t)*(w-.23)*.5*depth,sz=z+Math.sin(t)*(d-.23)*.5*depth;
    const span=.232+seed()*.23;
    for(let j=0;j<3;j++)
      groveSpray(0,sx,h+.088,sz,span,span*.77,j*2.094+t,.35+seed()*.67,seed()-.5,
        ["#486428","#819444","#415b30"][j]);
    // Keep the seeded positions of the original broad-leaf understorey.
    if(i%3===1)for(let j=0;j<10;j++)seed();
  }
}

function vellaraColumn(x,z) {
  const stone="vellaraStone";
  box(stone,.525,.19,.525,x,.095,z,"#ac9974",{ao:true});
  // Shallow entasis and lipped collar, all within the original pier width.
  const profile=[[.26,.182],[.255,.222],[.245,.258],[.25,.27],[.25,.316],
    [.204,.351],[.206,.42],[.208,.999],[.189,2.08],[.18,2.41],[.205,2.49],
    [.226,2.574],[.22,2.637],[.251,2.68],[.259,2.79],[.265,2.911]];
  const drum=new THREE.LatheGeometry(profile.map(v=>new THREE.Vector2(...v)),24);
  const uv=drum.attributes.uv,pos=drum.attributes.position;
  for(let i=0;i<uv.count;i++)
    uv.setXY(i,uv.getX(i)+.21*z,pos.getY(i)/1.388+.13*x);
  put(stone,drum,x,0,z,"#f5e7cf",{ao:true});
  for(const y of [.371,2.398,2.608,2.724]){
    put(stone,new THREE.TorusGeometry(y<2.4?.205:.249,.018,5,24),x,y,z,"#f6e8cb",{rx:Math.PI/2});
  }
  box(stone,.546,.307,.546,x,3.049,z,"#ecdbb4");
}

// The old port's cobalt enamel street plaques are cousins of the numbered
// quay plates. A street is named by its alignment, never by the camera.
function vellaraStreet(f,b,S) {
  if(!Number.isInteger(b.i)||f.W<3.4||b.h<4)return;
  const rand=rng32(3461*b.i+247*f.nx+163*f.nz);
  const a=f.W*.5, iron="#413e34";
  // Stone quoins interrupt the flat plaster at exposed corners. Use a thin
  // reveal so the cap stones meet even round a ninety-degree turn.
  for(const side of [-1,1]) {
    const [cx,cz]=fpoint(f,side*(a-.09),.26);
    if(!exposed(cx,cz))continue;
    const n=Math.round((b.h-.96)/.36),step=(b.h-.96)/n;
    const base=mixHex(S.stone,"#917251",.29);
    const edge=side*(a-.13);
    for(let j=0;j<n;j++){
      const w=(j%2===+(f.nz===0)?.298:.181)+.039*rand();
      const y=.602+step*(j+.5);
      const shade=mixHex(base,j<2?"#594535":"#e8d2a8",rand()*.22);
      fbox("valeLime",f,side*(a-w*.5),y,.017,w+.012,step-.012,.052,shade,{tu:1.19});
    }
    if(side<0||rand()<.26)continue;
    // Shallow ceramic and ironwork remain inside the depth of the reveals.
    for(const y of [.98,2.67]){
      fbox("metal",f,edge,y,.06,.136,.061,.056,iron);
      fput("metal",new THREE.CylinderGeometry(.02,.02,.029,6),f,edge,y,.096,
        "#92754a",{rx:Math.PI/2});
    }
  }
  if(Math.abs(f.cx*f.nx+f.cz*f.nz)>22)return;
  const spot=rand();
  if(spot<.45&&f.W>4.1&&b.h>=5)f.plateExclusions=[];
  if(spot>.55 && b.h>=5){
    const x=a-.346;
    wallLamp(f,x,2.992);
    fbox("metal",f,x,2.07,.044,.017,1.66,.038,iron);
    fbox("metal",f,x,1.287,.063,.139,.201,.071,"#544c3e");
    fbox("metal",f,x,1.289,.109,.127,.18,.02,"#806d58");
    for(const v of [-1,1])fbox("metal",f,x,2.071+.49*v,.063,.069,.029,.027,"#977749");
  }
  if(f.vines || Math.abs(f.cx)<8){
    const dry=["#956730","#a28b42","#865630","#594a2d","#666633"];
    // Creased leaves and petals catch in recesses along walls and drains.
    const leaf=new THREE.BufferGeometry();
    leaf.setAttribute("position",new THREE.Float32BufferAttribute(
      [-1,0,0,-.16,.22,-.45,.98,0,0,-.19,.17,.47],3));
    leaf.setIndex([0,2,1,0,3,2]);leaf.computeVertexNormals();
    for(let j=0;j<3;j++){
      const centre=(rand()-.5)*(f.W-.2);
      for(let i=0;i<14;i++){
        const s=.014+.035*rand(),x=centre+.87*(rand()-.5),out=.13+rand()**2*1.45;
        const [X,Z]=fpoint(f,x,out);
        if(!exposed(X,Z))continue;
        const tint=f.vines&&rand()<.3?"#aa3653":dry[Math.floor(rand()*dry.length)];
        fput("plain",leaf,f,x,Math.abs(X)<6?.015:.004,out,tint,{ry:rand()*6.28,sx:s,sy:s,sz:s});
      }
    }
  }
}

// Label an exposed corner only after its first-floor fixtures are known.
// Leave a gap for the downpipe, its couplings and the quoins on either end.
// If both bays are signed, omitting the plaque beats hiding it behind glass.
function vellaraStreetPlate(f){
  const margin=.36+.465;
  const u=[margin-f.W*.5, f.W*.5-margin].find(x=>{
    if(f.plateExclusions.some(([pos,r])=>Math.abs(x-pos)<r+.5))return false;
    if(f.lampLocations?.some(pos=>Math.abs(x-pos)<.71))return false;
    return exposed(...fpoint(f,x,.31));
  });
  if(u===undefined)return;
  const iron="#413e34";
  if(!MAT.vellaraStreets){
    oasisWaterSkin("vellaraStreets",512,512,(g,w,h)=>{
      const rng=rng32(174);
      const titles=["PIAZZA DELLA FONTE","VIA CAMPANA","VIA DEI LIMONI","VICO DEI MOLI"];
      g.textAlign="center";
      for(let i=0;i<4;i++){
        const y=i*128;
        g.fillStyle="#32271e";g.fillRect(0,y,w,128);
        g.fillStyle="#183846";g.fillRect(4,y+4,w-8,120);
        g.strokeStyle="#d0bc91";g.lineWidth=3;g.strokeRect(11,y+11,w-22,106);
        g.font="bold 20px serif";g.fillStyle="#ecbf76";g.fillText("C I T T À    D I    V E L L A R A",256,y+43);
        g.font="bold 40px serif";g.fillStyle="#f2e1c4";g.fillText(titles[i],256,y+92,448);
        for(const x of [24,w-24]){
          g.fillStyle="#ac8956";g.beginPath();g.arc(x,y+64,6,0,2*Math.PI);g.fill();
          g.fillStyle="#221206";g.fillRect(x-4,y+63,8,2);
        }
        for(let j=0;j<1600;j++){
          g.fillStyle=rng()<.5?"#c2b08060":"#29170a38";
          g.fillRect(rng()*w,y+3+rng()*121,rng()*3,rng()*1.9);
        }
      }
    },.45,.18);
  }
  const street=f.nx?(Math.abs(f.cx)<9?0:1):(Math.abs(f.cz)<12?2:3);
  const plate=new THREE.PlaneGeometry(.909,.229),uv=plate.attributes.uv;
  for(let i=0;i<uv.count;i++)uv.setY(i,(3-street+.016+.968*uv.getY(i))/4);
  fbox("metal",f,u,2.863,.057,.93,.241,.041,iron);
  fput("vellaraStreets",plate,f,u,2.863,.079,"#ffffff");
}

function vellaraDrain(f,u,h,room) {
  // Copper scupper, pipe and wrought clamps are keyed to the existing
  // authored drain position. The stand-off clears the carved base course.
  const patina="#596453",iron="#453b31";
  // The wall socket owns the entire downpipe, including the collector at
  // the eaves. Its tall bounds alone can resolve to the overhead slab.
  const [x,z]=fpoint(f,u,-.045);
  const support=FerroOwners.at(x,1.23,z);
  FerroOwners.withId(support,()=>{
    const top=h-.18;
    fput("metal",new THREE.CylinderGeometry(.051,.055,top-.36,16,1,true),f,u,(top+.36)*.5,.115,patina);
    fput("metal",new THREE.CylinderGeometry(.115,.055,.176,16),f,u,h-.128,.115,"#735140");
    const mouth=vellaraOutlet(f,u);
    for(const y of [.448,1.23,2.996,h-.38]){
      if(y>h-.24)continue;
      fbox("metal",f,u,y,.033,.152,.052,.084,iron);
      fput("metal",new THREE.CylinderGeometry(.061,.062,.043,16),f,u,y,.115,iron);
      if(y<2)for(const side of [-1,1]){
        fbox("metal",f,u+side*.06,y,.115,.038,.027,.011,"#705341");
        fput("metal",new THREE.CylinderGeometry(.008,.008,.017,6),f,u+side*.07,y,.12,"#9a7a54",{rx:Math.PI/2});
      }
    }
    if(room)vellaraRills.place(room.id,f,u,support,mouth);
  });
}

// A turned lip with a second, darker inner wall. Sweep both skins on the
// same bend so even a view from the side sees an open, continuous pipe.
function vellaraOutlet(f,u) {
  const g=new THREE.BufferGeometry(),p=[],colors=[],uv=[],indices=[];
  const n=20,r=.15,a=1.10,s=Math.sin(a),c=Math.cos(a);
  const phase=1.3*f.cx+.21*f.cz+u;
  function ring(y,z,t,radius,shade){
    const base=p.length/3;
    for(let i=0;i<n;i++){
      const q=i*Math.PI*2/n,k=radius*Math.sin(q);
      p.push(radius*Math.cos(q),y+Math.sin(t)*k,z+Math.cos(t)*k);
      const streak=Math.sin(6*q+phase)+.5*Math.cos(11*q+31*y)+Math.sin(q-4*z+phase);
      const copper=Math.max(0,Math.min(1,.32+.39*streak));
      colors.push(shade*(.077+.108*copper),shade*(.143-.067*copper),shade*(.117-.079*copper));
      uv.push(i/n,y);
      if(base){
        const b=base+i,d=base+(i+1)%n;
        indices.push(b-n,d-n,b,d-n,d,b);
      }
    }
  }
  function bend(i,inside){
    const t=a*i/8;
    ring(.36-r*Math.sin(t),.115+r*(1-Math.cos(t)),t,.055+(inside?-.004:0),inside?.065:1);
  }
  function tip(offset,radius,shade){
    ring(.36-r*s-offset*c,.115+r*(1-c)+offset*s,a,radius,shade);
  }
  for(let i=0;i<=8;i++)bend(i,false);
  tip(.081,.055,1);tip(.091,.057,.7);tip(.104,.057,.97);
  tip(.106,.061,.84);tip(.113,.061,1.14);tip(.116,.059,1.6);
  tip(.116,.054,1.15);tip(.113,.052,.46);tip(.090,.051,.17);
  for(let i=8;i>=0;i--)bend(i,true);
  g.setAttribute("position",new THREE.Float32BufferAttribute(p,3));
  g.setAttribute("uv",new THREE.Float32BufferAttribute(uv,2));
  g.setIndex(indices);g.computeVertexNormals();
  g.userData.roomRadiance=new Float32Array(colors);
  fput("metal",g,f,u,0,0,"#ffffff",{ao:false});
  // The bed of the channel is one wall thickness inside the rolled lip.
  return {height:.36-r*s-.116*c-.049*s,out:.115+r*(1-c)+.116*s-.049*c};
}
