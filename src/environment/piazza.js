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
function vellaraMajolica(g,w,h){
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
  for(let i=0;i<2800;i++){
    g.fillStyle=i%4?"#ccb18c8c":"#452f1cc4";
    g.fillRect(rand()*w,rand()*h,1+rand()**3*6,.8+rand()*3);
  }
}

// Use the same stone scan as the arcades. Water changes the surface locally:
// thin carbonate rims follow the pool line, patina below each tap and algae
// rising irregularly up the foot. Leave the shared town material untouched.
function vellaraFountainTiles(){
  oasisWaterSkin("vellaraFrieze",1024,256,vellaraMajolica,.52,.01);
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
  // Cast fittings share the limestone scan at a much finer scale.
  if(!MAT.vellaraBrass){
    const bronze=std({map:MAT.vellaraStone.map,normalMap:MAT.vellaraStone.normalMap,
      normalScale:new THREE.Vector2(.19,.19),roughness:.51,metalness:.48});
    bronze.color.copy(MAT.vellaraStone.color);
    MAT.vellaraBrass=bronze;SHARED_MATS.add(bronze);BK.vellaraBrass=new Batch();
  }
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
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.73,.69,.61)*vColor,.31);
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

// The pool sits above the pavement mirror. Trace the nearby limestone rim
// and the pillar analytically in the disturbed surface to avoid projecting
// the street's reflection through the basin or allocating a second capture.
function vellaraRipples(material,reach,level){
  if(material.userData.fountain)return;
  material.userData.fountain=true;
  material.customProgramCacheKey=()=>'vellara-water';
  material.onBeforeCompile=sh=>{
    Object.assign(sh.uniforms,{
      clockWater:GRASS_T,flowField:{value:atmosphereTile},
      waterSky:{value:hemi.color},jetRadius:{value:reach},waterLine:{value:level}
    });
    sh.fragmentShader=`
      uniform float clockWater,jetRadius,waterLine;
      uniform vec3 waterSky;
      uniform sampler2D flowField;
    `+sh.fragmentShader.replace('#include <map_fragment>',`
      vec3 poolWorld=(-vViewPosition-viewMatrix[3].xyz)*mat3(viewMatrix);
      vec2 p=poolWorld.xz;
      vec3 a=texture2D(flowField,p*.69+clockWater*vec2(.036,.047)).rgb;
      vec3 b=texture2D(flowField,p*1.38-clockWater*vec2(.082,.032)).rgb;
      vec2 wave=a.gb+b.rg-1.;
      vec2 axis=abs(p);
      vec2 spout=sign(p)*step(axis.yx,axis.xy);
      vec2 radial=p-jetRadius*spout;
      float radius=length(radial);
      float phase=radius*71.-clockWater*14.+wave.x*3.5+dot(spout,vec2(2.,5.));
      float energy=1.-smoothstep(.031,.56,radius);
      float ring=cos(phase)*energy;
      float rim=max(axis.x,axis.y);
      float nearWall=min(1.57-rim,rim-.35);
      vec2 slope=wave*.32+.112*ring*radial/max(.014,radius);
      vec3 waterNormal=normalize(vec3(slope.x,1.,slope.y));
      vec3 viewDir=normalize(vViewPosition)*mat3(viewMatrix);
      vec3 bent=refract(-viewDir,waterNormal,.75);
      // The bright tile floor is visible through a shallow layer of water.
      vec2 bottom=p+bent.xz*min(.2,.54*max(.0,nearWall))/max(.45,-bent.y);
      vec4 tiles=texture2D(map,.5+vec2(1.,-1.)*bottom/3.14);
      diffuseColor*=mapTexelToLinear(tiles);
      float focus=1.-smoothstep(.015,.092,abs(wave.x+.14*ring));
      diffuseColor.rgb*=(.68+.43*focus+.27*wave.y)*mix(.44,1.,smoothstep(.0,.25,nearWall));
    `).replace('#include <normal_fragment_maps>',`
      normal=mat3(viewMatrix)*waterNormal;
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
      float fresnel=.024+.976*pow(1.-clamp(dot(viewDir,waterNormal),0.,1.),5.);
      float foam=(1.-smoothstep(.025,.21,radius+.062*wave.x))*smoothstep(.21,.66,a.r+.24*ring);
      gl_FragColor.rgb=mix(gl_FragColor.rgb,reflected,.15+.78*fresnel);
      gl_FragColor.rgb+=vec3(.32,.36,.36)*foam;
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

  // Project each of the box's three-segment faces onto a filleted core.
  // Equal world texture pitch, fresh quarry cuts and a shallow bevel keep
  // courses separate without expanding the collision silhouette.
  function stoneBlock(w,h,d,x,y,z,ry,tint,r){
    const g=new THREE.BoxGeometry(2,2,2,3,3,3);
    const {position:p,normal:n,uv}=g.attributes;
    const du=rng(),dv=rng(),dir=new THREE.Vector3();
    for(let i=0;i<p.count;i++){
      const a=p.getX(i),b=p.getY(i),c=p.getZ(i);
      dir.set(Math.abs(a)===1?a:0,Math.abs(b)===1?b:0,Math.abs(c)===1?c:0).normalize();
      const X=Math.sign(a)*(w/2-r)+dir.x*r,Y=Math.sign(b)*(h/2-r)+dir.y*r,Z=Math.sign(c)*(d/2-r)+dir.z*r;
      const u=n.getX(i)?-n.getX(i)*Z:X,v=n.getY(i)?-n.getY(i)*Z:Y;
      uv.setXY(i,du+u*.63,dv+v*.63);
      p.setXYZ(i,X,Y,Z);n.setXYZ(i,dir.x,dir.y,dir.z);
    }
    put(stone,g,x,y,z,tint,{ry});
  }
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

// Wicker, painted linen and hand-lettered timber placards for the fruit market.
function vellaraMarket(){
  // Keep the stipple below the size of a fruit even at the closest stall.
  // The lower arc is shaded by the woven rim and its neighbours.
  freightMaterial("vellaraPeel",128,64,(g,w,h)=>{
    const R=rng32(9862);
    const shade=g.createLinearGradient(0,0,0,h);
    for(const [t,c] of [[0,"#675739"],[.12,"#dacc96"],[.3,"#f3ecdd"],
        [.53,"#dfd4bf"],[.81,"#998979"],[1,"#48322c"]])shade.addColorStop(t,c);
    g.fillStyle=shade;g.fillRect(0,0,w,h);
    for(let i=0;i<2100;i++){
      const x=w*R(),y=h*R();
      g.fillStyle=i%16===0?"#4f331179":i%2?"#39270226":"#fff1c438";
      g.fillRect(x,y,.4+R()*1.1,.35+.6*R());
    }
  },.18,0,.51);
  ferroSurface("vellaraWillow",128,.38,(g,w,h)=>{
    const r=rng32(294);
    for(let j=0;j<16;j++)for(let i=-1;i<8;i++){
      const x=(j%2)*8+i*16,y=j*8;
      g.fillStyle="#684628";g.fillRect(x,y,16,8);
      g.fillStyle=r()<.5?"#ce975d":"#b08049";g.fillRect(x+1,y+1,15,6);
      g.fillStyle="#efd095";g.fillRect(x+1,y+1,14,2);
    }
  });
  if(MAT.vellaraCanvas)return;
  const map=canvasTex(512,512,g=>{
    const r=rng32(779);
    for(let i=0;i<4;i++){
      const y=128*i,c=["#a64431","#326676","#bf8527","#467156"][i];
      g.fillStyle="#ecdcb9";g.fillRect(0,y,512,128);
      for(let x=0;x<512;x+=64){
        g.fillStyle=c;g.fillRect(x,y,32,128);
        const shade=g.createLinearGradient(x,0,x+64,0);
        shade.addColorStop(0,"#341f1a3b");shade.addColorStop(.32,"#fff2c02c");shade.addColorStop(.62,"#32221e57");shade.addColorStop(1,"#34242133");
        g.fillStyle=shade;g.fillRect(x,y,64,128);
      }
      for(const row of [4,120]){
        g.fillStyle="#efe5bd";g.fillRect(0,y+row,512,4);
        g.fillStyle="#715c3d";g.fillRect(0,y+row,512,1);
      }
    }
    for(let j=0;j<512;j+=2){g.fillStyle="#1f100a15";g.fillRect(0,j,512,1);}
    for(let i=0;i<1600;i++){g.fillStyle="#e6b77741";g.fillRect(r()*512,r()*512,r()*6,1);}
  });
  MAT.vellaraCanvas=std({map,roughness:.97,side:THREE.DoubleSide});
  BK.vellaraCanvas=new Batch();SHARED_TEX.add(map);SHARED_MATS.add(MAT.vellaraCanvas);
  oasisWaterSkin("vellaraPlacard",512,256,(g,w,h)=>{
    for(let i=0;i<4;i++){
      const x=i%2*256,y=(i>>1)*128;
      g.fillStyle="#805036";g.fillRect(x,y,256,128);
      g.fillStyle="#263a35";g.fillRect(x+7,y+7,242,114);
      g.strokeStyle="#bfa876";g.lineWidth=2;g.strokeRect(x+13,y+13,230,102);
      g.fillStyle="#fff0c5";g.textAlign="center";g.font="bold italic 44px serif";
      g.fillText(["Limoni","Uva","Arance","Fichi"][i],x+128,y+65,207);
      g.font="bold 16px serif";g.fillText("M E R C A T O",x+128,y+95);
    }
  },.79,0);
}
function vellaraBasket(p,radius,kind,seed){
  const rand=rng32(seed),h=radius*.61;
  put("vellaraWillow",new THREE.CylinderGeometry(radius,radius*.74,h,14),p.x,p.y+h*.5,p.z,"#ffffff");
  put("wood",new THREE.TorusGeometry(radius,.013,5,16),p.x,p.y+h,p.z,"#c69b63",{rx:Math.PI/2});
  const tint=["#d2a322","#5c3254","#d06710","#962e36"][kind];
  put("plain",new THREE.CylinderGeometry(radius*.97,radius*.96,.02,14),p.x,p.y+h,p.z,mixHex(tint,"#2c1a12",.52));
  const fruit=new THREE.SphereGeometry(1,9,6);
  const P=fruit.attributes.position;
  for(let i=0;i<P.count;i++){
    const x=P.getX(i),y=P.getY(i),z=P.getZ(i);
    const radius=1+.039*Math.cos(5*Math.atan2(x,z))*(1-.6*y*y);
    const pole=Math.abs(y)**18;
    const stretch=kind===0?1.07+.085*pole:1-.155*pole;
    P.setXYZ(i,x*radius,y*stretch,z*radius);
  }
  fruit.computeVertexNormals();
  const n=kind===1?31:14;
  for(let i=0;i<n;i++){
    const a=i*2.4,d=radius*(kind===1?.79:.73)*Math.sqrt(i/n);
    const s=radius*(kind===1?.151:.229)*(.87+.29*rand());
    const x=p.x+Math.cos(a)*d,y=p.y+h+s*(1.59-i/n)+rand()*.014,z=p.z+Math.sin(a)*d;
    const blush=mixHex(tint,i%3?"#f1aa42":"#541c24",.25*rand());
    put("vellaraPeel",fruit,x,y,z,blush,
      {sx:s,sy:s,sz:s,ry:rand()*6,rz:(rand()-.5)*(kind===0?2.64:1.12)});
    if(i%4===0&&kind!==0&&kind!==1){
      seg("wood",new THREE.Vector3(x,y+s*.73,z),new THREE.Vector3(x+.006,y+s*1.18,z),.005,"#49351c");
    }
  }
  for(let k=0;k<3;k++)put("leaf",fruit,p.x+radius*.37,p.y+h+radius*.41,p.z+radius*(k-1)*.23,
    k%2?"#54833c":"#395b2c",{sx:radius*.32,sy:.012,sz:radius*.117,ry:.5*(k-1),rz:.39});
}
function stall(b){
  vellaraMarket();
  const {L,D,pt,solid}=marketFrame(b),n=Math.floor((L-.1)/.5),yaw=b.w>=b.d?0:-Math.PI/2;
  const style=(b.cx>0?1:0)+(b.cz>0?2:0);
  const awning=pick(AWNINGS);
  solid("wood",L,.105,D,0,.898,0,"#b38858");
  for(const side of [-1,1]){
    const v=side*(D/2-.046);
    solid("wood",L,.088,.085,0,.807,v,"#744327");
    solid("wood",L,.047,.061,0,2.412,v,"#634328");
    for(const s of [-1,1]){
      const u=s*(L/2-.065);
      solid("wood",.09,.86,.089,u,.428,v,"#785333");
      solid("wood",.066,1.511,.066,u,1.68,v,"#886340");
      solid("metal",.078,.072,.079,u,2.362,v,"#876334");
      seg("wood",pt(u,2.166,v),pt(u-.242*s,2.407,v),.043,"#6e4f32");
    }
  }
  // Hip of the fabric is held on a timber ridge. The hem hangs in
  // shallow scallops with edge piping sharing the same physical folds.
  const panel=(w,d,z,y,skirt,offset)=>{
    const geo=new THREE.PlaneGeometry(1,1,64,skirt?2:8),P=geo.attributes.position,U=geo.attributes.uv;
    for(let i=0;i<P.count;i++){
      const u=U.getX(i),v=1-U.getY(i),fold=.014*Math.sin(16*Math.PI*u);
      const drop=skirt?v*(d+.045*Math.abs(Math.sin(u*8*Math.PI))):.154*Math.abs(v*2-1);
      P.setXYZ(i,(u-.5)*w,-drop+fold,skirt?fold*.34:(v-.5)*d);
      U.setXY(i,u,1-(offset*128+2+124*v)/512);
    }
    geo.computeVertexNormals();
    const p=pt(0,y,z);put("vellaraCanvas",geo,p.x,y,p.z,"#ffffff",{ry:yaw});
  };
  const span=L+.44,depth=D+.546;
  panel(span,depth,0,2.562,false,style);
  solid("wood",span,.048,.061,0,2.51,0,"#855734");
  for(const s of [-1,1]){
    panel(span,.107,s*depth/2,2.408,true,style);
    panel(L-.054,.586,s*(D/2-.02),.813,true,style);
    const sign=new THREE.PlaneGeometry(.724,.362),uv=sign.attributes.uv;
    for(let i=0;i<4;i++)uv.setXY(i,(style%2+uv.getX(i))*.5,1-((style>>1)+1-uv.getY(i))*.5);
    const p=pt(0,.576,s*(D/2+.021));
    solid("wood",.742,.381,.036,0,.576,s*D/2,"#6f4027");
    put("vellaraPlacard",sign,p.x,p.y,p.z,"#ffffff",{ry:yaw+(s<0?Math.PI:0)});
    for(const u of [-L/2+.06,L/2-.06])seg("wood",pt(u,2.52,0),pt(u,2.388,s*depth/2),.043,"#734727");
  }
  for(let j=0;j<n;j++){
    const variety=PRODUCE.indexOf(pick(PRODUCE))%4;
    for(const s of [-1,1])vellaraBasket(pt((j-(n-1)/2)*(L-.1)/n,.949,s*.27),.223,j%2?variety:style,144+j*17+s*11+AWNINGS.indexOf(awning));
  }
}
function cart(b){
  vellaraMarket();
  const {L,D,pt,solid}=marketFrame(b),yaw=b.w>=b.d?0:-Math.PI/2;
  solid("wood",L,.12,D,0,.718,0,"#94653e");
  for(const s of [-1,1]){
    for(const y of [.828,.947,1.067]){
      solid("wood",L,.111,.055,0,y,s*(D/2-.028),"#95603e");
      solid("wood",.059,.111,D-.11,s*(L/2-.03),y,0,"#845737");
    }
    for(const u of [-1.18,-.72,.72,1.18])solid("metal",.048,.461,.026,u,.904,s*D/2,"#564d41");
    const p=pt(0,.45,s*(D/2+.052));
    put("metal",new THREE.TorusGeometry(.42,.04,6,24),p.x,p.y,p.z,"#49443a",{ry:yaw});
    put("wood",new THREE.TorusGeometry(.382,.043,6,24),p.x,p.y,p.z,"#865b34",{ry:yaw});
    for(let i=0;i<6;i++){
      const u=.37*Math.cos(Math.PI*i/6),y=.37*Math.sin(Math.PI*i/6);
      seg("wood",pt(u,.45+y,s*(D/2+.052)),pt(-u,.45-y,s*(D/2+.052)),.038,"#825939");
    }
    put("metal",new THREE.CylinderGeometry(.088,.088,.173,10),p.x,p.y,p.z,"#9e8058",{ry:yaw,rx:Math.PI/2});
    seg("wood",pt(L/2,.78,s*(D/2-.125)),pt(L/2+1,.3,s*(D/2-.125)),.07,"#81603c");
  }
  solid("metal",.128,.11,D+.118,0,.45,0,"#463d34");
  for(let i=0;i<3;i++){
    const u=(i-1)*.779,seed=Math.floor(RND()*100000);
    solid("wood",.742,.159,D-.151,u,.853,0,"#976a43");
    for(const s of [-1,1])vellaraBasket(pt(u,.929,s*.307),.29,(i+(s>0?1:0))%4,seed+s);
  }
}

// Drainage through the limestone box leaves a damp foot. Sugar-white mortar
// and tiny fluted gravel contrast with the glossy, waxy ground cover.
function planter(b) {
  const {cx:x,cz:z,w,d,h}=b,seed=rng32(1777+b.i);
  const stone="vellaraStone";
  box(stone,w,h-.054,d,x,(h-.054)/2,z,"#d4c2a8",{tu:1.83,ao:true,segH:4});
  box(stone,w+.034,.12,d+.034,x,.06,z,"#756c4a",{tu:1.19,ao:true});
  box(stone,w+.061,.055,d+.061,x,h-.098,z,"#b5a782",{tu:1.12});
  box(stone,w+.10,.104,d+.10,x,h-.019,z,"#eee6cd",{tu:1.15});
  box("plain",w-.166,.058,d-.166,x,h+.01,z,"#44392e");
  tree(x,h,z,1);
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
    if(i%3===1)for(let j=0;j<5;j++){
      const r=seed()*.019+.016;
      put("plain",chip,sx+.038*Math.sin(1.25*j),h+.125+.094*seed(),sz+.038*Math.cos(1.25*j),
        i%2?"#b24935":"#c67065",{sx:r,sy:r*.79,sz:r,ry:j});
    }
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

function vellaraDrain(f,u,h) {
  // Copper scupper, pipe and wrought clamps are keyed to the existing
  // authored drain position. The stand-off clears the carved base course.
  const patina="#596453",iron="#453b31";
  fput("metal",new THREE.CylinderGeometry(.051,.055,h-.29,9),f,u,(h-.035)*.5,.115,patina);
  fput("metal",new THREE.CylinderGeometry(.115,.055,.176,9),f,u,h-.128,.115,"#735140");
  fput("metal",new THREE.CylinderGeometry(.059,.072,.188,9),f,u,.124,.153,patina,{rx:-.54});
  for(const y of [.255,1.23,2.996,h-.38]){
    if(y>h-.24)continue;
    fbox("metal",f,u,y,.033,.152,.052,.084,iron);
    fput("metal",new THREE.CylinderGeometry(.061,.062,.057,9),f,u,y,.115,iron);
  }
}
