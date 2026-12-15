// Wall paper and bare plaster must agree on the phase of the mineral
// layer, the exposed undercoat and the strength of the relief.
const valeShells=new WeakMap();
const VALE_FINISH_GLSL=`
  // Slow variation controls which coat survives. The actual hairline
  // cracks are much finer and must track the same UVs on pasted paper.
  #ifdef VELLARA_LIME
  uniform sampler2D uValeCoatRelief;
  // A single distinctive scar in the mineral scan can otherwise appear
  // four times on one pier. Offset a shared patch at each lattice point.
  // Both halves of an edge use identical samples and weights there. The
  // derivatives follow the scan, never the offset at a triangle boundary.
  vec2 valePatch(vec2 p){
    vec3 v=fract(vec3(p.x,p.y,p.x)*vec3(.1031,.103,.0973));
    v+=dot(v,v.yzx+33.33);
    return fract((v.xx+v.yz)*v.zy);
  }
  vec3 valeMineral(sampler2D sheet,vec2 coord){
    vec2 cell=mat2(1.51,-.31,-.61,1.78)*coord+vec2(.27,.63);
    vec2 v=floor(cell),f=fract(cell);
    float upper=step(1.,f.x+f.y);
    vec3 weight=vec3(abs(1.-f.x-f.y),abs(f-vec2(upper)));
    weight*=weight;
    weight*=weight;
    weight/=weight.x+weight.y+weight.z;
    vec2 a=coord+valePatch(v+vec2(upper));
    vec2 b=coord+valePatch(v+vec2(1.-upper,upper));
    vec2 c=coord+valePatch(v+vec2(upper,1.-upper));
    vec2 dx=dFdx(coord),dy=dFdy(coord);
    return weight.x*textureGrad(sheet,a,dx,dy).rgb
          +weight.y*textureGrad(sheet,b,dx,dy).rgb
          +weight.z*textureGrad(sheet,c,dx,dy).rgb;
  }
  vec2 valeCoatUV(vec2 coord){return coord*vec2(1.96,2.07);}
  vec2 valeRelief(vec2 coord,vec2 grain,float cover){
    vec2 fine=texture2D(uValeCoatRelief,valeCoatUV(coord)).rg*2.-1.;
    // Aggregate in the final coat. Filter the slope to its own footprint
    // before fading it out, including through paper on this same wall.
    vec2 gritUv=valeCoatUV(coord)*3.71+vec2(.31,.69);
    vec2 grit=texture2D(uValeCoatRelief,gritUv).rg*2.-1.;
    vec2 span=fwidth(gritUv)*vec2(textureSize(uValeCoatRelief,0));
    float nearWeight=1.-smoothstep(2.,10.,max(span.x,span.y));
    return mix(1.45*grain,.29*grain+1.85*fine,cover)+grit*(1.56*nearWeight);
  }
  #endif
  vec4 valeSurface(sampler2D mineral,sampler2D valePaint,vec2 coord){
      #ifdef VELLARA_LIME
      vec2 coatUv=valeCoatUV(coord);
      #else
      vec2 coatUv=coord*vec2(.85,.92);
      #endif
      vec3 coat=texture2D(valePaint,coatUv).rgb*vec3(1.29,1.18,1.);
      #ifdef VELLARA_LIME
      vec3 chip=valeMineral(mineral,coord);
      #else
      vec3 chip=texture2D(mineral,coord).rgb;
      #endif
      vec2 drift=vec2(coord.x*.95+coord.y*.63,coord.y-coord.x*.6);
      // The flake threshold was authored on the sRGB red channel.
      // Only that mask needs the encoded value. Albedo samples are linear.
      float flake=sRGBTransferOETF(texture2D(valePaint,drift*.45)).r;
      float weather=.52*flake+.22*cos(dot(coord,vec2(1.83,1.27)))+.13*sin(dot(coord,vec2(4.3,-3.3)));
      weather+=.4*chip.r+.05*sin(coord.x*16.);
      #ifdef VELLARA_LIME
      // Abrasion opens small breaks in the finish above dark, friable
      // patches. Preserve clean plaster between those exposed edges.
      float valeCover=smoothstep(.387,.497,weather+.16*(chip.g-.258));
      coat*=vec3(.94,.926,.91);
      #else
      float valeCover=smoothstep(.33,.47,weather);
      #endif
      return vec4(mix(chip,coat,.1+.82*valeCover),valeCover);
  }
`;
function valeWallUV(uv,i,X,Y,Z,nx,nz,x,z,repeat){
  uv.setXY(i,(nx?-Z*nx:X*nz)/repeat+hash3(x,z,nx,912),Y/repeat+hash3(x,z,nz,41));
}

// Reuse the same CC0 source pairs in both settlements. Cache the material
// separately from the desert palette, keeping its own albedo and normal gain.
function valeMaterials(){
  if(MAT.valeStone)return;
  function add(key,source,strength,rgb){
    const map=loadSurfaceTexture(OASIS_DATA[source+'_diff']);
    const normalMap=loadSurfaceTexture(OASIS_DATA[source+'_nor_gl'],true);
    const m=std({map,normalMap,normalScale:new THREE.Vector2(strength,strength),roughness:.93});
    m.color.setRGB(...rgb);
    MAT[key]=m;BK[key]=new Batch();SHARED_MATS.add(m);
  }
  add('valeStone','plaster_stone_wall_02',.79,[2.56,2.74,3.21]);
  add('valeLime','rough_plaster_broken',.52,[2.59,3.54,6.66]);
  // Separate scales for the surface coat and the eroded undercoat. A broad,
  // irregular erosion mask leaves quiet patches between exposed sections.
  const wall=MAT.valeLime,standard=wall.onBeforeCompile,key=wall.customProgramCacheKey;
  wall.userData.coating=loadSurfaceTexture(RIVIERA_DATA.worn_cracked_plaster_diff);
  wall.userData.coatRelief=loadSurfaceTexture(RIVIERA_DATA.worn_cracked_plaster_nor_gl,true);
  wall.customProgramCacheKey=()=>key.call(wall)+'|vale-lime';
  wall.onBeforeCompile=(sh,renderer)=>{
    standard.call(wall,sh,renderer);
    // r187 can reuse this uniform table across programs after a district
    // switch. Resolve the pair at upload, even if the program was cached.
    sh.uniforms.valePaint={get value(){return wall.userData.coating;}};
    sh.uniforms.uValeCoatRelief={get value(){return wall.userData.coatRelief;}};
    sh.fragmentShader=VALE_FINISH_GLSL+'uniform sampler2D valePaint;\n'+sh.fragmentShader.replace('#include <map_fragment>',`
      vec4 pigment=valeSurface(map,valePaint,vMapUv);
      float valeCover=pigment.a;
      diffuseColor.rgb*=pigment.rgb;
    `).replace('#include <normal_fragment_maps>',THREE.ShaderChunk.normal_fragment_maps.replace(
      'mapN.xy *= normalScale;', `
      #ifdef VELLARA_LIME
        mapN=valeMineral(normalMap,vMapUv)*2.-1.;
        mapN.xy=normalScale*valeRelief(vMapUv,mapN.xy,valeCover);
      #else
        mapN.xy *= normalScale * (1.-.76*valeCover);
      #endif
    `));
  };
  // Long exposed fibres, hairline splitting, flecks of the previous coat,
  // and dark cut ends. This atlas is independent of the world layout seed.
  const timber=canvasTex(512,512,valeTimberCut);
  MAT.valeTimber=std({map:timber,roughness:.77});
  SHARED_TEX.add(timber);SHARED_MATS.add(MAT.valeTimber);BK.valeTimber=new Batch();
}
function valeTimberCut(g,width,height){
    // Keep the long strokes and scars in their original coordinates.
    // The 1K Old Town scan rasterises finer fibres between them.
    const w=512,h=512;
    g.save();
    if(width!==w||height!==h)g.scale(width/w,height/h);
    const rnd=rng32(734625);
    g.fillStyle='#ccc9c2';g.fillRect(0,0,w,h);
    for(let i=0;i<9100;i++){
      const x=rnd()*w,y=rnd()*h,d=rnd()**3;
      const drift=.84*Math.sin(x*.172)+.84*Math.sin(y*.028);
      g.strokeStyle=i%3===0?'#6b554284':i%3===1?'#53453549':'#fff6dfa0';
      g.lineWidth=.42+d*.69;g.beginPath();g.moveTo(x,y);
      g.quadraticCurveTo(x+drift,y+2+d*34,x+.43*drift,y+5+d*64);g.stroke();
    }
    for(let i=0;i<186;i++){
      const x=rnd()*w,y=rnd()*h;
      for(let j=0;j<12;j++){
        const u=x+23*(rnd()-.5),v=y+53*(rnd()-.5);
        g.fillStyle=j%3?'#563e2596':'#f7dfc799';g.fillRect(u,v,.2+3*rnd(),2+5*rnd());
      }
    }
    if(width>w){
      const fibre=rng32(384117);
      for(let i=0;i<13800;i++){
        const x=fibre()*w,y=fibre()*h,d=1+fibre()**2*22;
        g.strokeStyle=i%3?'#44312632':'#fffbe663';
        g.lineWidth=.26+fibre()*.29;
        g.beginPath();g.moveTo(x,y);
        g.quadraticCurveTo(x+.3*Math.sin(x*.172),y+.39*d,x+.43*Math.sin(y*.028),y+d);
        g.stroke();
      }
    }
    const edge=g.createLinearGradient(0,0,0,h);
    for(const [t,c] of [[0,'#1c180eb6'],[.08,'#342c1d00'],[.85,'#342c1d00'],[1,'#171e1484']])edge.addColorStop(t,c);
    g.fillStyle=edge;g.fillRect(0,0,w,h);
    g.restore();
}

// Local limewash, dark pine shutters and successive coats of marine paint.
// Existing colour choices are inputs, so these variations consume no layout RNG.
function valePalette(b,S,x,z){
  const r=hash3(x,b.h,z,221),village=MAPID!==0;
  const paint=village?['#b47e53','#c89869','#eac797','#efdbb8','#d9c1a1']:['#d6bc97','#c99577','#efd3a3','#e3c7ac','#e6d5be'];
  const trim=['#5d725b','#485851','#788773','#475651','#485348'];
  const doors=['#77978a','#799688','#9b8061','#867461','#667968'];
  S.wall=mixHex(S.wall,S.tower?'#eee5d1':paint[Math.floor(5*r)],.61);
  if(!village&&!S.tower&&Number.isInteger(b.i)){
    // Alternate washed ochre, clay and pale shell along the narrow streets.
    // The two sides of the piazza catch quite different amounts of sun.
    const lime=['#cf8767','#e9bb89','#bf795a','#edcfaa','#d2936d','#e5b795'];
    S.wall=mixHex(S.wall,lime[(b.i*5+Math.floor(r*3))%lime.length],.48);
    // A single iron-oxide wash marks the turn into Tanners’ Lane.
    if(MAPID===0&&b.i===23)S.wall=mixHex(S.wall,"#ca7f67",.71);
  }
  S.shutter=mixHex(S.shutter,trim[Math.floor(5*r)],village?.83:.68);
  S.door=mixHex(S.door,doors[Math.floor(5*hash3(x,z,r,284))],village?.91:.68);
  S.plinth=mixHex(S.plinth,'#c3b396',.78);
  S.trim=mixHex(S.trim,'#dac8aa',.76);
  S.stone=mixHex(S.stone,'#bda989',.52);
  S.band=mixHex(S.wall,'#cfbda9',.54);
}

// Use one world-space pigment field across every wall pier and lintel.
// Splitting a wall for an opening must not reset its limewash or runoff.
// Keep the original projected UVs on every wall and both horizontal caps.
// Each BoxGeometry side owns a consecutive run of vertices and indices.
// Split out the indoor plaster without overlaying a second, coplanar skin.
// Keep all three ranges on the same native part, including their baked light.
function vellaraFinishWall(g,room,face,x,y,z,tint){
  const index=g.index.array,groups=g.groups;
  const {position,normal}=g.attributes;
  const sign=face[0]==="+"?-1:1;
  const inside=groups.findIndex(({start})=>
    (face.endsWith("x")?normal.getX(index[start]):normal.getZ(index[start]))===sign);
  if(inside<0)throw new Error("Missing inside wall face "+face);
  function range(from,to,finish){
    if(from===to)return;
    const offset=groups[from].start,stop=groups[to]?.start??index.length;
    const lo=index[offset],hi=stop===index.length?position.count:index[stop];
    const panel=new THREE.BufferGeometry();
    for(const [key,attr] of Object.entries(g.attributes)){
      const size=attr.itemSize;
      panel.setAttribute(key,new THREE.BufferAttribute(attr.array.subarray(lo*size,hi*size),size));
    }
    panel.setIndex(new THREE.BufferAttribute(index.slice(offset,stop).map(i=>i-lo),1));
    const rgb=panel.userData.roomRadiance=g.userData.roomRadiance.subarray(lo*3,hi*3);
    if(finish){
      // Four metres per scan. Continuous across wall sections and lintels.
      // Allow darker absorption along the inside corners and ceiling line.
      const {position:p,uv}=panel.attributes,b=room.box;
      const u0=hash3(b.cx,b.cz,sign,701),v0=hash3(b.cz,b.cx,sign,705);
      for(let i=0;i<p.count;i++){
        const X=x+p.getX(i),Y=y+p.getY(i),Z=z+p.getZ(i);
        const axis=face.endsWith('x')?Z:X;
        uv.setXY(i,u0+axis*sign*(face.endsWith('x')?-.25:.25),v0+Y*.25);
        const end=face.endsWith('x')?b.d*.5-Math.abs(Z-b.cz):b.w*.5-Math.abs(X-b.cx);
        let edge=Math.abs(room.ceiling-Y);
        for(const floor of room.levels)edge=Math.min(edge,Math.abs(floor-Y),Math.abs(floor-Y-.16));
        const k=(1-.26*Math.exp(-6*Math.max(0,end-room.thickness)))*(1-.22*Math.exp(-5*edge));
        for(let channel=0;channel<3;channel++)rgb[i*3+channel]*=k;
      }
    }
    put(finish?"vellaraWashCoat":"valeLime",panel,x,y,z,finish?mixHex(tint,"#f3e4c9",.27):tint,
        finish?{lightRoom:room}:undefined);
    if(!finish&&g.userData.serviceShade)
      vellaraService.plaster(g,lo,hi,tint,facesOf(room.box).find(f=>f.id===face));
  }
  range(0,inside,false);
  range(inside,inside+1,true);
  range(inside+1,groups.length,false);
}

function rivieraShell(b,S,w,h,d,x,z,room){
  valeMaterials();
  valePalette(b,S,x,z);
  if(MAPID===4&&S.roof==="flat")parishTilework(b,S);
  const stone=!!S.tower||MAPID===6&&hash3(x,h,z,97)<.29;
  const repeat=stone?2.36:2.69+1.21*hash3(x,z,h,159);
  if(room&&MAPID===0)valeShells.set(room,{stone,x,z,repeat});
  const lights=room&&MAPID===0?vellaraRoomLights(room):[];
  const fittings=room&&MAPID===0?vellaraIronwork(room,stone):null;
  const finish=room&&MAPID===0&&!stone;
  if(finish)stockSurface("vellaraWashCoat",
    "@@SALVO_ASSET:assets/environment/riviera/plastered_wall_03_diff.webp@@",
    "@@SALVO_ASSET:assets/environment/riviera/plastered_wall_03_nor_gl.webp@@",
    [3.76,4.43,5.05],.78,.89);
  const tile=room?.52:Number.isInteger(b.i)?.77:2.4;
  const pieces=room?room.parts.filter(p=>p.role==="wall"):[{...b,y0:0}];
  for(const p of pieces) {
    const W=p.x1-p.x0,H=p.h-p.y0,D=p.z1-p.z0;
    const fixture=fittings?.get(p.i),fine=fixture&&fixture.kind!=="line";
    const entrance=room&&MAPID===0&&vellaraService.paint(room.id,p.face);
    const pitch=entrance?.172:fine?.242:tile;
    const g=new THREE.BoxGeometry(W,H,D,Math.ceil(W/pitch),Math.ceil(H/(entrance?.15:fine?.235:.44)),Math.ceil(D/pitch));
    const X=(p.x0+p.x1)*.5,Y=(p.y0+p.h)*.5,Z=(p.z0+p.z1)*.5;
    rivieraPigment(g,X,Y,Z,x,z,h,repeat,lights,p.face,MAPID===0?room:null,fixture);
    FerroOwners.withId(p.i+1,()=>finish
      ?vellaraFinishWall(g,room,p.face,X,Y,Z,S.wall)
      :put(stone?"valeStone":"valeLime",g,X,Y,Z,S.wall));
  }
}
function rivieraPigment(g,cx,cy,cz,x,z,h,repeat,lights,face,room,fixture){
  const {position:v,normal:n,uv}=g.attributes;
  const gain=new Float32Array(v.count*3);
  const holes=room&&face?[...room.doors,...room.windows].filter(d=>d.face===face):null;
  const edge=holes?(face.endsWith("x")?room.box.d:room.box.w)*.5:0;
  const service=room&&vellaraService.paint(room.id,face);
  for(let i=0;i<v.count;i++){
    const X=v.getX(i)+cx,Y=v.getY(i)+cy,Z=v.getZ(i)+cz;
    const nx=n.getX(i),nz=n.getZ(i);
    if(!nx&&!nz)uv.setXY(i,X/repeat,Z/repeat);
    else valeWallUV(uv,i,X,Y,Z,nx,nz,x,z,repeat);
    // Match runoff on adjacent faces by sampling at a common world corner.
    const rain=hash3(X,1,Z,282),chip=hash3(X,Y,Z,114);
    const drip=(.32+rain*.23)*Math.exp((Y-h)*2.1);
    const damp=(.14+rain*.27)*Math.exp(-Math.max(0,Y-.61)*2.67);
    const bias=.97+.082*(chip-.5)+.037*Math.sin(X*2.52+Z*.84+Y*1.4);
    const ao=AOF(Y);
    gain[3*i]=ao*(bias-drip-damp);
    gain[3*i+1]=ao*(bias-drip*.96-damp*1.05);
    gain[3*i+2]=ao*(bias-drip*.88-damp*1.16);
    if(holes && (face.endsWith("x")?nx:nz)*(face[0]==="+"?1:-1)>0){
      // Local shadow under eaves, along the stone reveals and at the feet
      // of the downpipes. Leave the interior wall and lit jambs unchanged.
      const u=nz*(X-x)-nx*(Z-z);
      const end=Math.max(0,edge-Math.abs(u));
      const runoff=Math.exp(-Math.abs(end-.19)*5.6)*(.09+.11*rain);
      let shade=0,stain=0;
      for(const d of holes){
        const du=Math.max(0,Math.abs(d.u-u)-d.width*.5);
        const dy=Math.max(0,(d.bottom||0)-Y,Y-(d.top||d.height));
        shade=Math.max(shade,.23*Math.exp(-5.8*(du+dy)));
        if(d.bottom>Y){
          // Rain tracks the sill ends. The same stain runs down adjacent
          // pieces, never through the reveal or onto the room face.
          const spill=Math.abs(Math.abs(d.u-u)-d.width*.5-.13);
          stain=Math.max(stain,(.24+.19*rain)*Math.exp(-5*spill-.91*(d.bottom-Y)));
        }
      }
      if(room.id===19&&face==="+x"){
        // Oxide red on the outer face of the fishmonger's return.
        gain[3*i]*=.92;gain[3*i+1]*=.47;gain[3*i+2]*=.38;
        // Contact under the zinc roof, deposits under the three wall
        // straps and warm bounce from the three opal shades.
        const along=Math.abs(u+.89);
        const bay=Math.max(0,Math.min(1,(1.98-along)/.39));
        shade+=.38*bay*Math.exp(-2.43*Math.abs(Y-3.23));
        const du=Math.min(Math.abs(along-1.56),along);
        if(Y<3.35)stain+=.18*Math.exp(-6*du+.79*(Y-3.35));
        const lamp=Math.min(Math.abs(along-1.11),along);
        const pool=.69*Math.exp(-3.6*lamp*lamp-2.9*(Y-2.08)**2);
        gain[3*i]+=pool;gain[3*i+1]+=.44*pool;gain[3*i+2]+=.12*pool;
      }
      if(room.id===11&&face==="-z"){
        // Planter above the old register, with a short trail of runoff
        // under its feet. The doorway lamp lights the two jambs.
        const end=Math.abs(u+2.17);
        shade+=.49*Math.exp(-7*Math.max(0,end-.57)-6*Math.abs(Y-3.13));
        if(Y<3.1)stain+=.21*Math.exp(-8*Math.abs(end-.522)+1.1*(Y-3.1));
        const pool=1.08*Math.exp(-2.51*u*u-2.78*(Y-2.5)**2);
        gain[3*i]+=pool;gain[3*i+1]+=.48*pool;gain[3*i+2]+=.13*pool;
      }
      if(service){
        const post=Math.abs(Math.abs(u)-.68);
        shade+=.47*Math.exp(-10*post-12*Math.abs(Y-2.87));
        stain+=.16*Math.exp(-6*post-3*Math.abs(Y-2.58));
      }
      if(fixture){
        const {l,r,u:anchor,y,kind,meter}=fixture;
        if(kind==="vine"){
          // Moisture held by the climber. Stop below the bell openings.
          stain+=.31*Math.exp(-5*(u-anchor)**2-2*Math.max(0,Y-y));
        }else if(kind==="basket"||meter){
          const dx=u-anchor,dy=Y-y;
          if(dy<0)stain+=.29*Math.exp(-4.7*Math.abs(dx)+dy*.84);
          if(meter)shade+=.43*Math.exp(-16*dx*dx-11*(Y-meter)**2);
          if(kind==="lamp"){
            const pool=Math.exp(-3.1*dx*dx-2.25*(dy+.56)**2)*Math.min(1,Math.max(0,-dy*4));
            gain[3*i]+=.86*pool;gain[3*i+1]+=.41*pool;gain[3*i+2]+=.12*pool;
          }
        }else if(Y<y){
          stain+=.26*Math.exp(-4*Math.min(Math.abs(u-l),Math.abs(u-r))+(Y-y)*.94);
        }
      }
      const light=Math.max(.42,1-shade-stain-runoff-.19*Math.exp(-Math.abs(Y-.62)*5.4));
      if(service){
        const pool=vellaraService.spill(u,Y,0);
        if(pool>0){
          (g.userData.serviceShade??=[]).push(i,gain[3*i]*light,gain[3*i+1]*light,gain[3*i+2]*light);
          gain[3*i]+=2.66*pool;gain[3*i+1]+=1.39*pool;gain[3*i+2]+=.48*pool;
        }
      }
      gain[3*i]*=light;gain[3*i+1]*=light;gain[3*i+2]*=light;
    }
    if(face && (face.endsWith("x")?nx:nz)*(face[0]==="+"?1:-1)<0) {
      for(const lamp of lights){
        const d2=(X-lamp.x)**2+(Y-lamp.y)**2+(Z-lamp.z)**2;
        const halo=.26/(.19+d2)*Math.max(0,1-d2/5);
        gain[3*i]+=halo;gain[3*i+1]+=halo*.68;gain[3*i+2]+=halo*.34;
      }
    }
  }
  g.userData.roomRadiance=gain;
}

// The small shops share a mains feed. A ceramic cleat, its slack cable and
// the associated hardware sit on one pier, so even the unsupported end of
// a wire cannot remain suspended after its wall goes down.
function vellaraIronwork(room,stone){
  const fittings=new Map(),b=room.box;
  for(const f of facesOf(b)){
    const trellis=stone&&room.id===24&&f.id==="+z";
    const flowers=room.id===23&&f.id==="-x";
    const service=room.id===11&&f.id==="-z";
    if((stone&&!trellis)||(f.W<5.5&&!trellis&&!flowers)||b.h<5.7||!exposed(...fpoint(f,0,.31)))continue;
    const seed=room.id*431+f.nx*71+f.nz*31;
    const door=room.doors.find(d=>d.face===f.id);
    const bay=room.windows.find(w=>w.face===f.id);
    for(const p of room.parts){
      if(p.role!=="wall"||p.face!==f.id||p.y0>.01||p.h<b.h-.2)continue;
      const center=f.tx*((p.x0+p.x1)*.5-f.cx)+f.tz*((p.z0+p.z1)*.5-f.cz);
      const half=(f.nx?p.z1-p.z0:p.x1-p.x0)*.5;
      const l=Math.max(center-half+.12,-f.W*.5+.52);
      const r=Math.min(center+half-.12,f.W*.5-.52);
      if(!exposed(...fpoint(f,l,.39))||!exposed(...fpoint(f,r,.39)))continue;
      const rand=rng32(seed+Math.sign(center)*281);
      let fitting;
      if(trellis&&l<.9&&r>1.44){
        fitting={kind:"vine",u:1.21,y:3.32};
      }else if(flowers&&l<1.13&&r>1.87){
        fitting={kind:"basket",u:1.55,y:3.29,scroll:true};
      }else if(stone||r-l<1.64)continue;
      else if(service&&l<-2.79&&r>-1.39){
        fitting={kind:"register",u:-2.18,y:2.39,meter:1.66};
      }else if(!door&&!bay){
        // Pass above the *decorative* upper lintels, leaving the eaves
        // and all the clothes hooks free. Skip shorter returns.
        const lintel=b.h<6.7?3.64+(b.h-5)*.145+1.45:5.63;
        const y=b.h-.404,drop=y-lintel-.063;
        if(drop<.095||rand()<.32)continue;
        fitting={kind:"line",l:l+rand()*.51,r:r-rand()*.65,y,sag:Math.min(drop,.22+.25*rand())};
      }else if(door&&bay&&door.u===0&&bay.u===0&&f.W===7){
        // Single shop bays. Keep the left drop inboard of street plates
        // and the right bracket off the vines trained on Bakers' Row.
        if(center<0&&door.width<2){
          fitting={kind:room.name.includes("Market")?"lamp":"meter",
            l,r:-1.57,u:-1.99-rand()*.085,y:2.5+.074*rand(),meter:1.47+.14*rand()};
        }else if((center>0&&room.id===16)||(center<0&&room.id===4)){
          fitting={kind:"basket",u:Math.sign(center)*(2.31+.135*rand()),y:b.h-.812};
        }
      }
      if(!fitting)continue;
      fittings.set(p.i,fitting);
      FerroOwners.withId(p.i+1,()=>{
        if(fitting.kind==="vine")vellaraTrellis(f,fitting);
        else if(fitting.kind==="register")vellaraRegister(f,fitting);
        else if(fitting.kind==="basket")vellaraWallBasket(f,fitting,rand);
        else if(fitting.kind==="line")vellaraFeed(f,fitting);
        else vellaraShopLight(f,fitting,b.h,rand);
      });
    }
  }
  return fittings;
}

function vellaraBend(f,path,radius,col,steps){
  const curve=new THREE.CatmullRomCurve3(path.map(p=>new THREE.Vector3(...p)));
  fput("metal",new THREE.TubeGeometry(curve,steps,radius,6),f,0,0,0,col);
}

// Wrought scrolls emerge tangentially from their rails and wind down to
// a forged tip. Work in facade coordinates so the bends follow the wall.
function vellaraScroll(f,u,y,z,side,span){
  const path=[];
  for(let i=0;i<=16;i++){
    const t=i/16,a=t*2.57*Math.PI,r=span*(1-.87*t);
    path.push([u+side*(span-r*Math.cos(a)),y+r*Math.sin(a),z]);
  }
  vellaraBend(f,path,.012,"#463b2f",22);
}

function vellaraTrellis(f,{u,y}){
  for(const s of [-1,1]){
    const x=u+s*.19;
    fbox("metal",f,x,y*.5+.11,.095,.023,y-.22,.027,"#443a2c");
    for(const v of [.31,1.83,y-.19]){
      fbox("metal",f,x,v,.052,.038,.052,.112,"#765136");
      fbox("metal",f,x,v,.109,.056,.033,.017,"#997047");
    }
    for(let k=0;k<4;k++)vellaraScroll(f,x,.58+k*.68+.24*s,.095,-s,.161);
  }
  vellaraBend(f,[[u-.19,y,.095],[u-.135,y+.175,.095],[u,y+.26,.095],
    [u+.135,y+.175,.095],[u+.19,y,.095]],.016,"#493d32",14);
}

// Equal-height catenary between two glazed bobbins. Solve the sag in
// facade metres to keep shorter leads above the trim as well.
function vellaraFeed(f,{l,r,y,sag}){
  const a=(r-l)*.5;
  let tension=a*a/(2*sag);
  for(let i=0;i<3;i++){
    const x=a/tension,k=Math.cosh(x)-1;
    tension-=(tension*k-sag)/(k-x*Math.sinh(x));
  }
  for(const u of [l,r]){
    fbox("metal",f,u,y,.024,.102,.132,.054,"#554132");
    for(const [rad,len,out,col] of [[.022,.154,.11,"#39342c"],[.049,.065,.159,"#dfd6ae"],
      [.057,.016,.121,"#baac8e"],[.052,.014,.189,"#e1d6af"],[.018,.02,.202,"#806448"]])
      fput("metal",new THREE.CylinderGeometry(rad,rad,len,8),f,u,y,out,col,{rx:Math.PI/2});
  }
  for(const side of [-1,1]){
    const path=[];
    for(let k=0;k<=8;k++){
      const t=k*.25-1,dy=tension*(Math.cosh(a*t/tension)-1)-sag;
      path.push([l+a*(t+1),y+side*.027+dy*(1-side*.124),.161+side*.013]);
    }
    vellaraBend(f,path,side<0?.011:.007,side<0?"#31291f":"#493729",14);
  }
}

function vellaraShopLight(f,{l,r,u,y,meter,kind},h,rand){
  const iron="#423830",brass="#a07946",enamel=rand()<.54?"#456052":"#4d5751";
  const high=h-.779-rand()*.24;
  vellaraFeed(f,{l,r,y:high,sag:.19+rand()*.17});
  // A surface-mounted drop follows the lip of the string course.
  vellaraBend(f,[[l,high,.16],[l+.084,high-.23,.134],[u-.071,high-.54,.049],
    [u,high-.73,.046],[u,3.39,.048],[u,3.269,.139],[u,3.09,.133],[u,2.989,.053],
    [u,y,.054],[u,meter+.132,.052]],.016,iron,34);
  for(const v of [meter+.36,y-.21,2.991,3.412,high-.791]){
    fbox("metal",f,u,v,.035,.106,.03,.074,brass);
    for(const s of [-1,1])fbox("metal",f,u+s*.036,v,.074,.013,.013,.008,iron);
  }
  // Cast meter cupboard, rolled rain hood, glazed register and catch.
  fbox("metal",f,u,meter,.069,.289,.411,.145,iron);
  fbox("metal",f,u,meter,.145,.264,.39,.027,enamel);
  fbox("metal",f,u,meter+.214,.099,.334,.026,.202,"#815a3c",{rx:.107});
  fbox("metal",f,u,meter+.067,.164,.186,.081,.019,brass);
  fbox("plain",f,u,meter+.067,.175,.161,.057,.009,"#282720");
  for(let k=-2;k<=2;k++)fbox("plain",f,u+k*.028,meter+.067,.181,.016,.027,.004,k===2?"#bc5831":"#c7be9b");
  for(let k=0;k<3;k++)fbox("metal",f,u-.017,meter-.054-k*.028,.161,.167,.012,.024,iron,{rx:.41});
  fput("metal",new THREE.CylinderGeometry(.018,.018,.032,8),f,u+.104,meter-.069,.171,brass,{rx:Math.PI/2});
  if(kind!=="lamp")return;

  // Bent iron stem, spun enamel bell with a pale underside, brass welt
  // and exposed opal glass. All lighting uses the existing lamp batch.
  fput("metal",new THREE.CylinderGeometry(.117,.129,.082,16),f,u,y,.04,iron,{rx:Math.PI/2});
  vellaraBend(f,[[u,y,.074],[u,y,.159],[u,y+.107,.262],[u,y+.156,.398],
    [u,y+.087,.518],[u,y-.005,.524]],.019,iron,18);
  fput("metal",new THREE.CylinderGeometry(.041,.066,.112,12),f,u,y-.033,.524,brass);
  const rim=[[.226,-.217],[.223,-.197],[.141,-.167],[.116,-.133],[.106,-.101],[.06,-.081]];
  const bell=(m,profile,tint)=>fput(m,new THREE.LatheGeometry(profile.map(p=>new THREE.Vector2(...p)),18),
    f,u,y,.524,tint);
  bell("metal",rim,enamel);
  bell("plain",rim.slice().reverse().map(([x,v])=>[x-.006,v-.007]),"#efcc8a");
  fput("metal",new THREE.TorusGeometry(.224,.009,5,20),f,u,y-.217,.524,brass,{rx:Math.PI/2});
  fput("plain",new THREE.CylinderGeometry(.043,.046,.116,10),f,u,y-.148,.524,"#f0c17a");
  fput("lamp",new THREE.SphereGeometry(.067,12,8),f,u,y-.247,.524,"#ffe0a4",{sy:1.26});
}

// An older porcelain meter beside the bakery. The lead doubles back to
// the ceramic cleat and enters from below, leaving a drip loop.
function vellaraRegister(f,{u,y,meter}){
  const iron="#3d3731",brass="#a37b4c",chalk="#d4c39f";
  const disk=(x,h,z,r,d,c)=>fput("metal",new THREE.CylinderGeometry(r,r,d,20),f,x,h,z,c,{rx:Math.PI/2});
  const riser=u+.39;
  vellaraBend(f,[[riser,2.97,.045],[riser,2.01,.045],[riser,meter-.25,.045],
    [u+.314,meter-.355,.046],[u+.173,meter-.36,.049],[u+.091,meter-.3,.058],
    [u+.085,meter-.12,.064]],.016,iron,28);
  for(const v of [1.55,1.99,2.49,2.88]){
    fbox("metal",f,riser,v,.033,.104,.031,.068,brass);
    for(const s of [-1,1])disk(riser+s*.036,v,.073,.008,.015,iron);
  }
  fbox("metal",f,riser,2.956,.034,.108,.113,.074,"#79634c");
  vellaraBend(f,[[u-.68,y+.11,-.012],[u-.62,y+.076,.061],[u-.489,y+.051,.082],
    [u-.17,y-.038,.093],[u,y-.1,.089],[u,meter+.16,.065]],.014,iron,21);
  for(const [z,r,c] of [[.028,.046,iron],[.065,.063,chalk],[.099,.041,"#99886b"],
    [.119,.059,chalk],[.141,.019,brass]])disk(u,y-.11,z,r,.041,c);
  fbox("metal",f,u,meter,.058,.307,.438,.12,iron);
  fbox("metal",f,u,meter,.117,.29,.418,.055,chalk);
  fbox("metal",f,u,meter+.22,.094,.34,.021,.193,"#81715e",{rx:.134});
  const dial=meter+.046;
  disk(u,dial,.149,.105,.043,"#806446");
  disk(u,dial,.173,.092,.015,iron);
  disk(u,dial,.182,.082,.006,"#ceb98c");
  for(let i=-6;i<=6;i++){
    const a=i*.336;
    fbox("metal",f,u+.067*Math.sin(a),dial+.067*Math.cos(a),.186,.005,i%3?.008:.016,.004,iron,{rz:-a});
  }
  fbox("metal",f,u-.019,dial+.024,.19,.005,.068,.006,"#93321f",{rz:.66});
  disk(u,dial,.194,.011,.012,iron);
  for(const side of [-1,1]){
    for(const v of [-.167,.172])disk(u+side*.114,meter+v,.149,.009,.016,"#755139");
    const x=u-.066+side*.031;
    vellaraBend(f,[[x,meter-.18,.127],[x,meter-.242,.129],[x+.012,meter-.26,.121]],.005,brass,5);
    fbox("metal",f,x+.012,meter-.304,.121,.04,.115,.016,side>0?"#932f21":"#b24934",{rz:.12*side});
    disk(x+.012,meter-.27,.13,.006,.006,brass);
  }
  fbox("metal",f,u,meter-.104,.145,.092,.053,.018,iron);
  for(let k=-2;k<=2;k++)fbox("plain",f,u+k*.016,meter-.104,.156,.01,.023,.005,k===2?"#b34832":chalk);
}

function vellaraWallBasket(f,{u,y,scroll},rand){
  const iron="#48372a",clay="#b9603a",z=.341;
  fbox("metal",f,u,y-.081,.027,.093,.32,.056,iron);
  vellaraBend(f,[[u,y-.211,.034],[u,y-.046,.216],[u,y-.012,z],[u,y+.04,z+.049],
    [u,y+.086,z],[u,y+.062,z-.036]],.017,iron,16);
  fbox("metal",f,u,y+.031,.164,.03,.037,.322,iron);
  if(scroll){
    vellaraBend(f,[[u,y,.031],[u+.151,y+.039,.032],[u+.333,y-.013,.032],
      [u+.477,y-.142,.032],[u+.511,y-.278,.032]],.017,iron,14);
    vellaraScroll(f,u+.511,y-.278,.032,-1,.133);
    vellaraScroll(f,u+.118,y+.029,.032,1,.079);
    fbox("metal",f,u+.506,y-.276,.026,.082,.231,.059,iron);
  }
  const base=y-.683;
  for(let j=0;j<3;j++){
    const a=j*Math.PI*2/3+.31;
    const x=u+.176*Math.sin(a),out=z+.176*Math.cos(a);
    vellaraBend(f,[[u,y,z],[x,base+.19,out],[x,base+.106,out]],.007,iron,6);
  }
  fput("valeLime",new THREE.CylinderGeometry(.178,.112,.235,16),f,u,base,z,clay);
  fput("valeLime",new THREE.CylinderGeometry(.198,.197,.052,16),f,u,base+.094,z,"#da8050");
  fput("plain",new THREE.CylinderGeometry(.18,.18,.009,12),f,u,base+.121,z,"#463728");
  for(let i=0;i<9;i++){
    const a=i*2.4,d=.114+rand()*.103;
    const height=.28+.36*rand(),x=u+Math.sin(a)*d,out=z+Math.cos(a)*d;
    valeBlossom(f,i%3?7:6,x,base+.18+rand()*.145,out,.252+rand()*.061,height,
      .76*Math.sin(a),.29*Math.cos(a));
  }
}

// One atlas for the three settlements. Merchandise, lettered fascia, folded
// cloth, street reflections and curtains share the same baked palette.
const RIVIERA_SHOPS=[
  ["PANIFICIO","FORNO A LEGNA","#79372a","#ad4331"],
  ["ENOTECA","VINI  •  OLIO","#51263a","#66374b"],
  ["ALIMENTARI","FRUTTA  E  VERDURA","#205048","#3b7963"],
  ["LIBRERIA","LIBRI  •  STAMPE","#22435d","#335f76"],
  // Old Town has two additional sign plates. Share the blue and claret
  // canopy rolls with the bookseller and wine merchant respectively.
  ["LA FONTE","ACQUA MINERALE","#216061"],
  ["SARTORIA","ABITI  •  SU MISURA","#6d402d"]
];
// Only signs, address plates and valances are decals in Old Town. Use a
// distinct cache entry so a map switch cannot restore the older window art.
function rivieraAtlasKey(){return MAPID===0?"vellaraEnamel":"rivieraGlass";}
function rivieraFacadeAtlas() {
  const key=rivieraAtlasKey(),enamel=MAPID===0;
  if(MAT[key])return;
  const rng=rng32(913227);
  const atlas=canvasTex(1024,1024,(g,w,h)=>{
    const rect=(x,y,w,h,c)=>{g.fillStyle=c;g.fillRect(x,y,w,h)};
    const oval=(x,y,w,h,c,a=0)=>{g.fillStyle=c;g.beginPath();g.ellipse(x,y,w,h,a,0,Math.PI*2);g.fill()};
    function shade(x,y,w,h,c1,c2){
      const a=g.createLinearGradient(x,y,x,y+h);a.addColorStop(0,c1);a.addColorStop(1,c2);rect(x,y,w,h,a);
    }
    const colors=["#943629","#c78333","#4d6852","#416176","#b4925d","#6d4239"];
    function stock(row,y,n){
      if(row===0){
        for(let j=0;j<8;j++){
          const x=32+j*27;
          if(n%2){
            if(j%2===0){
              oval(x+13,y-15,26,15,"#86421c");oval(x+13,y-18,25,15,"#cd8834");
              for(let k=0;k<4;k++)oval(x-1+9*k,y-24,1.8,6,"#ffdd8d",.49);
            }
            continue;
          }
          if(rng()<.15)continue;
          oval(x,y-24,12,29,"#ad5924",.28);oval(x-1,y-27,11,26,"#db9844",.28);
          for(let k=0;k<3;k++)oval(x+4-k*3,y-42+k*15,6,2.3,"#ffe297",-.29);
          oval(x,y-5,16,6,"#823814");
        }
      }else if(row===1){
        for(let j=0;j<9;j++){
          if(rng()<.13)continue;
          const x=26+j*25,m=colors[(n+(j>>2))%5];
          const glass=["#1b2519","#2c1b23","#2c452b","#462627"][n];
          g.save();g.translate(x,y);g.scale(.83+rng()*.17,.73+.24*rng());g.translate(-x,-y);
          rect(x-4,y-65,8,25,"#231f14");rect(x-5,y-69,10,10,m);
          oval(x,y-39,10,10,glass);rect(x-10,y-39,20,39,glass);
          rect(x-9,y-31,18,18,n%2?m:"#cfad79");rect(x-7,y-24,14,2,n%2?"#dfce8c":m);
          oval(x,y-24,3,4,"#dbc994");
          rect(x-7,y-43,2,37,"#ffffff48");rect(x-2,y-57,1,11,"#ffffff50");g.restore();
        }
      }else if(row===2){
        for(let j=0;j<3;j++){
          const c=["#b84622","#f49926","#9fa638"][(j+n)%3];
          for(let k=0;k<21;k++){
            const x=24+74*j+59*rng(),v=y-18-27*rng();
            oval(x,v,9,9,"#5c361f");oval(x,v-2,8,8,c);oval(x-2,v-5,2.5,2,"#ffe6ae9d");
          }
          rect(16+74*j,y-19,72,19,"#995b28");
          rect(16+74*j,y-16,72,4,"#d59651");rect(40+74*j,y-15,21,11,"#e4cf9d");
        }
      }else{
        for(let x=16;x<229;){
          const w=8+Math.floor(rng()*12),h=39+29*rng();
          rect(x,y-h,w-1,h,colors[Math.floor(rng()*colors.length)]);
          rect(x+2,y-h+5,w-4,2,"#dbb57e");rect(x+1,y-8,w-2,2,"#efc999");
          rect(x+1,y-h+12,2,h-23,"#fff5d82f");x+=w;
        }
      }
    }
    function reflect(H,strength){
      const grad=g.createLinearGradient(0,10,0,H*.96);
      grad.addColorStop(0,"#202737");grad.addColorStop(.43,"#b7cee0");grad.addColorStop(1,"#5a665e");
      g.save();g.globalAlpha=strength;rect(0,0,256,H,grad);
      for(let i=0;i<4;i++){
        const x=-10+78*i,y=H*(.29+.31*rng());
        rect(x,y,83,H,"#39393c");rect(x-2,y-8,86,9,"#573934");
        for(const v of [x+12,x+47])rect(v,y+17,15,28,"#242229");
      }
      g.fillStyle="#e7f8ff5c";g.beginPath();g.moveTo(94,0);g.lineTo(140,0);g.lineTo(0,H);g.lineTo(-45,H);g.fill();g.restore();
    }
    function plate(i,wear){
      const [name,tag,ink]=RIVIERA_SHOPS[i];
      g.save();g.translate((i%2)*512,448+128*(i>>1));
      rect(0,0,512,128,ink);
      for(const n of [6,10]){g.strokeStyle="#daa969";g.lineWidth=n===6?2:1;g.strokeRect(n,n,512-2*n,128-2*n);}
      g.textAlign="center";g.font="bold 61px Georgia, serif";g.fillStyle="#fff0cf";g.fillText(name,256,74,456);
      g.font="bold 21px sans-serif";g.fillStyle="#e9bf80";g.fillText(tag,256,104,280);
      for(const x of [20,492])for(const y of [20,108])oval(x,y,3,3,"#e3ce97");
      for(let k=0;k<300;k++)rect(wear()*509,wear()*125,1+wear()*4,1.1,k%2?"#ffe8b74e":"#1421214c");
      g.restore();
    }
    for(let i=0;i<4;i++){
      const canvas=RIVIERA_SHOPS[i][3];
      if(!enamel){
        g.save();g.translate(256*i,0);g.beginPath();g.rect(0,0,256,448);g.clip();
        rect(0,0,256,448,"#332116");shade(9,12,238,415,"#1f1711","#9a5724");
        for(let n=0;n<4;n++){
          const y=122+n*91;
          shade(12,y-77,232,77,"#4e2a18","#b88748");stock(i,y,n);
          rect(12,y,232,13,"#4d2d17");rect(12,y,232,4,"#cf944e");
          rect(32+n*39,y+2,25,9,"#e9d8ae");
        }
        for(const x of [49,201]){
          const l=g.createRadialGradient(x,42,1,x,42,65);
          l.addColorStop(0,"#ffe7a4a0");l.addColorStop(1,"#ffd68000");
          rect(0,0,256,120,l);rect(x-14,46,28,8,"#efbe6d");
        }
        reflect(448,.29);shade(0,0,256,61,"#28180da6","#25191000");g.restore();
      }
      // Four street numbers occupy the strip above each display case.
      for(let j=0;j<4;j++){
        const x=i*256+j*64;
        rect(x,0,64,40,"#21435a");rect(x+3,3,58,34,"#e4d8b9");rect(x+5,5,54,30,"#21435a");
        g.textAlign="center";g.font="bold 29px Georgia, serif";g.fillStyle="#f2e3c8";
        g.fillText(String(i*4+j+1),x+32,30);
      }
      // Sign-writer's enamel with small brass fasteners and rub-through.
      plate(i,rng);
      if(!enamel){
        // Four different sets of room curtains and aged casements.
        g.save();g.translate(256*i,704);g.beginPath();g.rect(0,0,256,256);g.clip();
        rect(0,0,256,256,"#1c2020");
        if(i<3)for(let j=0;j<9;j++){
          const x=j*12*(i===1?.59:1),d=i===2?0:35;
          const tone=j%2?"#ceb897":"#ac9575";
          g.fillStyle=tone;g.beginPath();g.moveTo(x,0);g.lineTo(x+13,0);
          g.quadraticCurveTo(x+13-d,123,x+9,256);g.lineTo(x-4,256);g.quadraticCurveTo(x-d,123,x,0);g.fill();
          rect(243-x,0,13,256,tone);
        }
        if(i===3)for(let y=5;y<200;y+=6)rect(3,y,251,4,"#cfb283");
        reflect(256,.57);shade(0,0,256,84,"#1c1918b8","#1c191800");
        for(const x of [2,123,245]){rect(x,0,10,256,"#48382b");rect(x,0,2,256,"#c6a074");}
        for(const y of [2,83,169,247]){rect(0,y,256,7,"#443b2d");rect(0,y,256,2,"#bda788");}
        g.restore();
      }
      for(let j=0;j<10;j++){
        const x=256*i+25.6*j;
        rect(x,960,25.9,64,j%2?canvas:"#f2e0bd");
        shade(x,960,25.9,64,"#381a124a","#fff9d711");
        rect(x,960,1.5,64,"#5d422534");
      }
    }
    // The enamel sheet has no painted windows. Use the first 128 px of
    // that vacant row without changing grain on the original four plates.
    if(enamel){
      const wear=rng32(913228);
      for(let i=4;i<RIVIERA_SHOPS.length;i++)plate(i,wear);
    }
    const data=g.getImageData(0,0,w,h),px=data.data;
    for(let i=0;i<px.length;i+=4){
      const d=(rng()-.5)*21;px[i]+=d;px[i+1]+=d;px[i+2]+=d;
    }
    g.putImageData(data,0,0);
  });
  atlas.wrapS=atlas.wrapT=THREE.ClampToEdgeWrapping;
  MAT[key]=std({map:atlas,roughness:.61});
  SHARED_TEX.add(atlas);SHARED_MATS.add(MAT[key]);BK[key]=new Batch();
}

function rivieraPanel(f,u,y,out,w,h,x0,y0,dx,dy,scallop=false){
  const p=new THREE.PlaneGeometry(w,h,scallop?60:1,1),v=p.attributes.position,uv=p.attributes.uv;
  for(let k=0;k<uv.count;k++){
    const a=uv.getX(k),b=uv.getY(k);
    if(!b&&scallop)v.setY(k,v.getY(k)-.031*Math.abs(Math.sin(a*10*Math.PI)));
    uv.setXY(k,(x0+Math.sign(dx)*2+a*(dx-Math.sign(dx)*4))/1024,1-(y0+2+(1-b)*(dy-4))/1024);
  }
  fput(rivieraAtlasKey(),p,f,u,y,out,"#ffffff");
}
function rivieraShade(f,u,y,w,id){
  if(MAPID===0)id=id===4?3:id===5?1:id;
  // Vellara shop hoods. The cloth starts clear of the string moulding.
  // Keep the lowest scallop within .19 m of the roller, even on a flat
  // view across the square where perspective cannot lift it off the sign.
  const rear=.128,d=.716,angle=.112,front=rear+d*Math.cos(angle),edge=y-d*Math.sin(angle);
  // Map the same canvas stripes to both faces, including the exposed lining.
  const cover=new THREE.BoxGeometry(w,.028,d),uv=cover.attributes.uv,v=cover.attributes.position;
  for(let i=0;i<uv.count;i++){
    uv.setXY(i,(256*id+128+252*v.getX(i)/w)/1024,1-(992+58*v.getZ(i)/d)/1024);
  }
  fput(rivieraAtlasKey(),cover,f,u,(edge+y)*.5,(front+rear)*.5,"#ffffff",{rx:angle});
  rivieraPanel(f,u,edge-.029,front+.002,w,.097,id*256,960,256,64,true);
  fbox("metal",f,u,edge-.022,front-.022,w,.027,.043,"#473f35");
  fbox("metal",f,u,y,.077,w+.06,.058,.154,"#554739");
  for(const s of [-1,1]){
    const x=u+s*(w/2-.032);
    fbox("metal",f,x,y-.158,.074,.058,.363,.145,"#54412e");
    fbox("metal",f,x,edge-.034,(front+rear)*.5,.038,.041,front-rear,"#4f4a3e");
    fbox("metal",f,x,edge-.138,.31,.038,.043,.394,"#52432e",{rx:-.48});
  }
}
function rivieraSign(f,u,y,w,id){
  const h=Math.min(.54,w*.243);
  fbox("wood",f,u,y,.127,w+.067,h+.075,.149,"#453425");
  rivieraPanel(f,u,y,.209,w,h,id%2*512,448+(id>>1)*128,512,128);
  for(const sign of [-1,1])
    fbox("metal",f,u,y+sign*(h/2+.022),.213,w+.12,.034,.054,"#967046");
}
function rivieraStock(f,u,w,id){
  if(MAPID===0)return vellaraShopShelves(f,u,w,id);
  const paint=RIVIERA_SHOPS[id][2],shade=mixHex(paint,"#171612",.37);
  fbox("wood",f,u,1.212,.075,w,2.42,.13,paint,{tu:1.25});
  const frames=w>1.8?2:1;
  for(let j=0;j<frames;j++){
    const x=u+w*((j+.5)/frames-.5),width=w/frames-.125;
    rivieraPanel(f,x,1.408,.154,width,1.852,(id+j)*256,40,j?-256:256,408);
    fbox("wood",f,x,.246,.158,width,.325,.042,shade);
    fbox("wood",f,x,.246,.19,width-.093,.222,.039,paint);
    if(j)fbox("wood",f,u,1.4,.169,.067,1.86,.053,paint);
  }
  fbox("wood",f,u,2.074,.168,w-.06,.042,.055,paint);
  fbox("valeLime",f,u,.466,.146,w+.058,.059,.232,"#d0ad7e",{tu:.82});
  for(const s of [-1,1]){
    fbox("wood",f,u+s*(w/2-.047),1.212,.171,.084,2.407,.068,paint);
    fbox("wood",f,u+s*(w/2-.047),2.31,.175,.126,.091,.112,"#986c43");
  }
}

// Keep the same two layout draws per shop. Only the sign painter, glass and
// stock change. The caller omits display bays across walkable entrances.
function shopAt(f,u,sp,S) {
  pick(SIGNS);
  const use=RND();
  if (MAPID!==0 && use>.21) {
    rivieraPane(f,u,1,S,false);
    for(const s of [-1,1])rivieraShutter(f,u+s*.752,1.71,1.43,0,S.shutter);
    fbox("valeLime",f,u,.95,.094,1.32,.084,.227,S.stone,{tu:1.37});
    fbox("valeLime",f,u,2.53,.071,1.32,.138,.17,S.trim,{tu:1.37});
    return;
  }
  const w=Math.min(sp-.55,2.27),id=f.trade ?? Math.floor(use*4);
  f.plateExclusions?.push([u,w*.5+.083]);
  if(MAPID===0&&!Batch.omit)(f.shopSpans??=[]).push([u,w*.5]);
  rivieraStock(f,u,w,id);
  rivieraSign(f,u,2.687,w+.046,id);
  // Keep the supports outside both brass rails and below the loft sill.
  if(f.awning)rivieraShade(f,u,3.3,w+.34,id);
}

// The old stone footing is visible where the lowest coat of lime has
// spalled away. Carry the plinth's local UVs across its irregular upper
// edge. Each strip stops at a real jamb and belongs to one piece of wall.
function vellaraPlinth(f,b,S) {
  const room=floorplan.rooms.get(b.i);
  if(!room)return;
  // The original street seed started after 84 Classic objects. Some
  // playlists allocate more objects before the first ground-floor pier.
  const seedOffset=84-floorplan.shellIds.values().next().value;
  const doors=f.openings.filter(d=>d.height);
  for(const p of room.parts){
    if(p.role!=="wall"||p.face!==f.id||p.y0>.01)continue;
    const center=f.tx*((p.x0+p.x1)*.5-f.cx)+f.tz*((p.z0+p.z1)*.5-f.cz);
    const half=(f.nx?p.z1-p.z0:p.x1-p.x0)*.5;
    const a=center-half;
    if(half<.14||!exposed(...fpoint(f,center,.13)))continue;
    const rand=rng32(7817*(p.i+seedOffset)+193*b.i+f.nz);
    const left=doors.find(d=>d.u<center),right=doors.find(d=>d.u>center);
    const section=f.footings?.find(s=>center>=s.l&&center<=s.r);
    const mid=section?.mid??((left?left.u+left.width*.5:-f.W*.5-.032)+(right?right.u-right.width*.5:f.W*.5+.032))*.5;
    FerroOwners.withId(p.i+1,()=>{
      // Worn limestone toe, darker at the cobbles, with shallow broken
      // arrises. Build just the exposed section of the profile.
      const pos=[],tex=[],light=[],indices=[];
      const n=Math.ceil(half*2/.77),pitch=half*2/n;
      for(let i=0;i<n;i++){
        const lo=a+pitch*i+.004,hi=lo+pitch-.008;
        const top=.113+.027*rand(),d=.073+.013*rand();
        const tone=.91+.16*rand();
        const profile=[[.003,d-.009,.29],[.019,d,.43],[top,d-.002,.62],
          [top+.016,d-.015,.83],[top+.018,.039,.70]];
        let last;
        for(const [y,out,gain] of profile){
          const j=light.length;
          for(const u of [lo,hi]){
            pos.push(u,y,out);tex.push((u-mid)/1.27,y/1.27);light.push(tone*gain);
          }
          if(last!==undefined)indices.push(last,last+1,j,j,last+1,j+1);
          last=j;
        }
      }
      const g=new THREE.BufferGeometry();
      g.setAttribute("position",new THREE.Float32BufferAttribute(pos,3));
      g.setAttribute("uv",new THREE.Float32BufferAttribute(tex,2));
      g.setIndex(indices);g.computeVertexNormals();g.userData.hearthLight=light;
      fput("valeLime",g,f,0,0,0,mixHex(S.stone,"#7a654c",.33));
      townVerge.joint(f,p,center,half,b.i);
      if(!section||half<.54||rand()<.28)return;
      const skin=valeShells.get(room);
      if(!skin||skin.stone)return;
      const width=Math.min(half*1.37,.72+1.34*rand());
      const u0=a+.16+rand()*(2*half-width-.32),peak=.09+.36*rand();
      // Weathering follows a few connected patches of loose mortar.
      // Fit the contour as a whole below the prints and window openings.
      // Clamping individual tips cut a ruler-straight line across the break.
      const noise=n=>{
        const samples=Array.from({length:n+1},()=>rand()-.5);
        return t=>{
          const i=Math.min(n-1,Math.floor(t*n)),v=t*n-i;
          return samples[i]+(samples[i+1]-samples[i])*v*v*(3-2*v);
        };
      };
      const breakLine=noise(5),chips=noise(17),grain=noise(43);
      // The bookshop has two close approaches. Elsewhere trade some
      // longitudinal subdivisions for the new cross section.
      const steps=Math.ceil(width/(room.id===15?.017:.041));
      const ceiling=Math.min(.945,p.h-.014),line=[];
      if(ceiling<.636)return;
      let highest=0;
      for(let k=0;k<=steps;k++){
        const t=(k+(k&&k<steps?.48*(rand()-.5):0))/steps;
        const u=u0+width*t,rise=Math.sqrt(Math.max(0,4*t*(1-t)));
        const lift=peak*(.67+.59*breakLine(t)+.16*chips(t))+.02*grain(t);
        const radius=.75+.31*rand()+.34*chips(t),depth=.003+.0015*rand();
        const height=lift*rise;
        highest=Math.max(highest,height);
        line.push({u,height,radius,depth,fade:Math.min(1,2.8*rise)});
      }
      const scale=Math.min(1,(ceiling-.632)/highest);
      // Bury both ends in the projecting stone course. The last stone row
      // and first lime row share an edge, but keep distinct shading normals.
      for(const lime of [false,true]){
        const patch=[],tex=[],gain=[],tris=[];
        for(const {u,height,radius,depth:d,fade} of line){
          const y=.568+.034*fade+scale*height;
          const r=radius*(.44+.56*fade);
          // Dark undercut, friable white arris, rounded shoulder and a
          // return through the original wall plane. No floating top edge.
          const profile=lime?[
            [y-.003,d,.33],[y+.001*r,d+.009*r,.76],
            [y+.005*r,d+.013*r,1.38],[y+.009*r,d+.011*r,1.22],
            [y+.015*r,d+.004*r,.94],[y+.024*r,-.0015,1]
          ]:[[.548,.006,.74],[y-.012,d,.86],[y-.003,d,.39]];
          const start=gain.length,n=profile.length;
          for(const [v,out,tint] of profile){
            patch.push(u,v,out);tex.push((u-mid)/2.48,(v-.302)/2.48);gain.push(tint);
          }
          if(start)for(let i=start;i<start+n-1;i++)tris.push(i-n,i,i-n+1,i-n+1,i,i+1);
        }
        const scar=new THREE.BufferGeometry();
        const coords=new THREE.Float32BufferAttribute(patch,3);
        scar.setAttribute("position",coords);
        scar.setAttribute("uv",new THREE.Float32BufferAttribute(tex,2));
        scar.setIndex(tris);
        if(lime){
          // Project the intact coat first, including its UV origin, damp
          // and local shade. Only then fold it around the exposed stone.
          const flat=coords.clone(),normal=coords.clone();
          for(let i=0;i<coords.count;i++){
            const [x,z]=fpoint(f,coords.getX(i),0);
            flat.setXYZ(i,x,coords.getY(i),z);
            normal.setXYZ(i,f.nx,0,f.nz);
          }
          scar.setAttribute("position",flat);scar.setAttribute("normal",normal);
          rivieraPigment(scar,0,0,0,skin.x,skin.z,b.h,skin.repeat,[],f.id,room);
          const rgb=scar.userData.roomRadiance;
          for(let i=0;i<rgb.length;i++)rgb[i]*=gain[Math.floor(i/3)];
          scar.setAttribute("position",coords);
        }else scar.userData.hearthLight=gain;
        scar.computeVertexNormals();
        // At the crest the profile turns through the wall normal. Sharing
        // the area-weighted slope there can light one of the two faces
        // backwards on a steep break. Return to wall shading at the top.
        if(lime)for(let j=0;j<coords.count;j+=6){
          scar.attributes.normal.setXYZ(j+2,0,0,1);
          scar.attributes.normal.setXYZ(j+5,0,0,1);
        }
        fput(lime?"valeLime":"valeStone",scar,f,0,0,0,lime?S.wall:S.plinth);
        if(scar.userData.serviceShade)vellaraService.plaster(scar,0,coords.count,S.wall,f,gain);
      }
    });
  }
}

// The rear doors of the leather shop and bakery have paired shade lamps.
// Use the same lamp position for the stonework and the folded panels.
const vellaraService=(()=>{
  const arm=.68,wick=2.746,reach=.528;
  function paint(id,side){
    if(id===23&&side==="-x")return "#46aaa2";
    if(id===20&&side==="-z")return "#51b2d9";
    return null;
  }
  function spill(u,y,out){
    const drop=wick-y,z=reach-out;
    // The rolled rim cuts off light above the glass. Below it, soften
    // the inverse square near the globe and taper to zero at two metres.
    const cone=Math.max(0,Math.min(1,(drop+.21)*4.7));
    let sum=0;
    for(const x of [-arm,arm]){
      const d2=(u-x)**2+drop*drop+z*z;
      sum+=Math.max(0,1-d2*.25)**2/(.31+d2);
    }
    return cone*sum;
  }
  // Both shades are fixed to the lintel. The plaster and timber on either
  // side keep their own masonry IDs, so they can outlive the light source.
  function support(f,u=0){
    const [x,z]=fpoint(f,u,0);
    return FerroOwners.at(x,wick,z);
  }
  function record(batch,owner,j,r,g,b){
    if(!owner||owner===CUR_BID)return;
    const sources=batch.serviceLights??=new Map();
    let run=sources.get(owner-1);
    if(!run)sources.set(owner-1,run={at:[],dark:[]});
    run.at.push(j);
    run.dark.push(r,g,b);
  }
  function plaster(g,lo,hi,tint,f,profile){
    const owner=support(f),batch=BK.valeLime;
    const start=batch.count-(hi-lo),c=lin(tint),v=g.userData.serviceShade;
    // Match the Float32 wall pigment, including a second pass if the
    // spalled edge was folded and shaded after the flat coat was baked.
    function shade(i,value){
      const flat=Math.fround(value);
      return profile?Math.fround(flat*profile[i]):flat;
    }
    for(let k=0;k<v.length;k+=4){
      const i=v[k];
      if(i<lo||i>=hi)continue;
      record(batch,owner,3*(start+i-lo),c.r*shade(i,v[k+1]),c.g*shade(i,v[k+2]),c.b*shade(i,v[k+3]));
    }
  }
  function bind(group,batch,geometry){
    const color=geometry.attributes.color,updates=group.serviceLights??=[];
    for(const [id,run] of batch.serviceLights){
      const at=Uint32Array.from(run.at),other=Float32Array.from(run.dark);
      let on=true;
      updates.push(removed=>{
        const active=!removed?.has(id);
        if(active===on)return;
        // Swap exact colors in place to avoid drift on replay. Each run is
        // in batch order, so a transition uploads only the affected span.
        const a=color.array;
        for(let i=0,k=0;i<at.length;i++)for(let j=at[i];j<at[i]+3;j++,k++){
          const old=a[j];a[j]=other[k];other[k]=old;
        }
        color.addUpdateRange(at[0],at[at.length-1]+3-at[0]);
        color.needsUpdate=true;
        on=active;
      });
    }
  }
  function lightBoards(f,first){
    // Preserve the UVs, contact shadows, wear and shaded mouldings
    // already stamped into the leaf. Only its own new vertices receive light.
    const b=BK.vellaraShutter,owner=support(f);
    for(let i=first;i<b.count;i++){
      const {position:p,normal:n,color:c}=b.data,j=3*i;
      const x=p[j]-f.cx,z=p[j+2]-f.cz;
      const out=f.nx*x+f.nz*z,u=x*f.tx+z*f.tz;
      const facing=.3+.7*Math.max(0,n[j]*f.nx+n[j+2]*f.nz);
      const pool=vellaraService.spill(u,p[j+1],out)*facing;
      // Damp timber at the foot, with a higher tide mark by the hinge.
      const rail=.37+.13*Math.max(0,1-Math.abs(u)*.7);
      const damp=1-.55*Math.max(0,1-p[j+1]/rail)**2;
      if(pool>0)record(b,owner,j,c[j]*(damp*1.54),c[j+1]*(damp*1.97),c[j+2]*(damp*1.84));
      c[j]*=damp*(1.54+4.7*pool);
      c[j+1]*=damp*(1.97+2.52*pool);
      c[j+2]*=damp*(1.84+.83*pool);
    }
  }
  // A cut stone eyebrow sits on the existing lintel. The return of
  // each block reaches behind its outer face. The cap casts a drip edge.
  function casing(f,u,y,id){
    const put=(mat,g,x,h,d,c,o)=>fput(mat,g,f,u+x,h,d,c,o);
    const brass="#bd8a51",iron="#443831",enamel=id===23?"#316b5f":"#374d69";
    const base=y-.38;
    function stone(x,h,d,w,height,depth,splay,c){
      const g=new THREE.BoxGeometry(w,height,depth,Math.ceil(w/.07),2,2);
      const {position:p,uv,normal:n}=g.attributes;
      const rgb=g.userData.roomRadiance=[];
      for(let i=0;i<p.count;i++){
        const t=p.getY(i)/height+.5,offset=p.getX(i)*(1+splay*t);
        p.setX(i,offset);
        const X=x+offset,Y=h+p.getY(i),D=d+p.getZ(i);
        uv.setXY(i,(Math.abs(n.getX(i))>.5?D:X)/1.46,(Math.abs(n.getY(i))>.5?D:Y)/1.46);
        const exposure=.78+.22*Math.max(0,n.getZ(i));
        const k=exposure*(1-.34*t**4);
        const pool=spill(X,Y,D)*exposure;
        rgb.push(k+1.84*pool,k+1.07*pool,k+.36*pool);
      }
      g.computeVertexNormals();
      put("valeLime",g,x,h,d,c);
    }
    for(let j=-3;j<=3;j++){
      const c=j%2?"#d5ba94":"#ead2ac";
      stone(j*.279,base+.082,j?.142:.156,.274,.151,.098,0,c);
    }
    stone(0,base+.178,.17,2.06,.054,.167,0,"#977451");
    stone(0,base+.221,.16,2.104,.041,.212,.011,"#e0c6a4");
    for(const s of [-1,1]){
      const x=s*arm;
      const disk=(r,h,d,length,c)=>put("metal",new THREE.CylinderGeometry(r,r,length,20),
        x,h,d,c,{rx:Math.PI/2});
      disk(.127,2.875,.025,.052,iron);
      disk(.103,2.875,.058,.018,brass);
      disk(.091,2.875,.067,.024,enamel);
      for(const h of [2.802,2.948])disk(.012,h,.086,.015,brass);
      const path=[[x,2.875,.069],[x,2.875,.147],[x,2.979,.282],
        [x,2.997,.42],[x,2.944,reach-.012],[x,2.869,reach]];
      vellaraBend(f,path.map(([x,h,d])=>[x+u,h,d]),.024,iron,20);
      put("metal",new THREE.TorusGeometry(.045,.008,6,20),x,2.911,.289,brass,{ry:Math.PI/2});
      vellaraBend(f,[[x+u,2.843,.067],[x+u,2.841,.19],
        [x+u,2.878,.352],[x+u,2.991,.419]],.01,iron,14);
      // Spun enamel, a brass collar and a liner catching the hot glass.
      function lathe(mat,profile,c){
        const g=new THREE.LatheGeometry(profile.map(([r,y])=>new THREE.Vector2(r,y)),24);
        g.userData.hearthLight=Array.from({length:g.attributes.position.count},(_,i)=>profile[i%profile.length][2]);
        put(mat,g,x,wick,reach,c);
      }
      lathe("metal",[[.058,.104,.48],[.059,.153,1],[.042,.169,1.31],[.021,.168,1]],brass);
      lathe("metal",[[.227,.021,.52],[.226,.039,1.26],[.172,.058,1],[.102,.081,1.14],
        [.069,.119,1],[.044,.129,.88]],enamel);
      lathe("lamp",[[.042,.115,1.82],[.083,.077,1.4],[.147,.049,.91],
        [.218,.023,.34]],"#ffbf72");
      put("metal",new THREE.TorusGeometry(.222,.009,8,24),x,wick+.024,reach,brass,{rx:Math.PI/2});
      const globe=new THREE.SphereGeometry(.086,18,14),p=globe.attributes.position;
      const color=globe.userData.roomRadiance=[];
      for(let i=0;i<p.count;i++){
        const hot=1-.73*(p.getY(i)/.086)**2;
        color.push(1.78+3.7*hot,.73+2.7*hot,.41+1.09*hot);
      }
      put("lamp",globe,x,wick,reach,"#ffe1a1",{sy:1.18});
    }
  }
  return {paint,spill,support,lightBoards,casing,plaster,bind};
})();

// A shop shutter folded flat against the street wall. The paired doors
// open outwards, leaving the full native opening clear even at the hinge.
function vellaraFoldedDoor(f,side,jamb,width,h,paint,age,service){
  const first=service?BK.vellaraShutter?.count??0:0;
  vellaraShutters.leaf(f,side,jamb,width,h,paint,age);
  if(service)vellaraService.lightBoards(f,first);
}

function vellaraEntries(f,b,S){
  const n=Math.max(1,Math.floor(f.W/2.5)),spacing=f.W/n;
  const wear=hash3(f.cx,f.nz,f.cz,b.i);
  const service=vellaraService.paint(b.i,f.id);
  const paint=service||mixHex(S.door,["#416355","#6b8176","#85513c","#586669"][b.i%4],.67);
  for(const d of f.openings){
    if(!d.height)continue;
    for(const side of [-1,1]){
      const jamb=d.u+side*d.width*.5;
      let span=f.W*.5-side*jamb-.48;
      // Reproduce the bay grid used by house(). A sealed display, window,
      // lamp or drain in a neighbouring bay takes precedence over the leaf.
      for(let i=0;i<n;i++){
        const dist=side*((i+.5)*spacing-f.W*.5-jamb);
        if(dist>=1.02)span=Math.min(span,dist-Math.max(1.092,spacing*.5-.16));
      }
      if(f.vineRoot!==undefined && (f.vineRoot-jamb)*side>-.12)
        span=Math.min(span,(f.vineRoot-jamb)*side-.203);
      if(span<.41)continue;
      const w=d.width*.5-.013,leaf=span>w+.064?w:d.width*.25-.011;
      const [x,z]=fpoint(f,jamb+side*.24,.14);
      if(!exposed(x,z))continue;
      const owner=FerroOwners.at(x,1.24,z);
      FerroOwners.withId(owner,()=>{
        if(span>leaf+.064 && leaf>.4 && exposed(...fpoint(f,jamb+side*leaf,.19))){
          vellaraFoldedDoor(f,side,jamb,leaf,d.height,paint,wear,service);
        }else{
          // Narrow service entrances have only a hooded letter slot and
          // enamel house number on the masonry beside the portal.
          const u=jamb+side*.329;
          fbox("metal",f,u,1.224,.047,.235,.291,.094,paint);
          fbox("metal",f,u,1.379,.069,.261,.027,.146,"#75583b",{rx:.12});
          fbox("plain",f,u,1.311,.096,.198,.031,.008,"#211a14");
          fbox("metal",f,u,1.315,.109,.213,.032,.012,"#a78049",{rx:.46});
          rivieraNumber(f,u,1.205,.098);
        }
      });
    }
  }
}

// Entrances and display bays use the same ground-floor trade on every face.
// Only perimeter addresses without interiors keep the seeded assortment.
function rivieraFront(f,b,S) {
  rivieraFacadeAtlas();
  const [px,pz]=fpoint(f,0,.24);
  const street=exposed(px,pz);
  const room=MAPID===0&&f.openings?floorplan.rooms.get(b.i):null;
  if (MAPID===0) {
    if(room)f.trade=vellaraShopId(room);
    if(room?.id===19&&f.id==="+x")f.fishShop=true;
    f.awning=b.h<6.7;
  } else {
    f.trade=MAPID===4?1:0;
  }
  if(street)valeGarden(f,b);
  if(street&&MAPID===0)vellaraStreet(f,b,S);
  if(MAPID===0&&f.openings){
    vellaraEntries(f,b,S);
  }
  if(street&&MAPID===4){parishService(f,b);parishFooting(f,817*b.i+7*f.nx+f.nz);}
  if (!street && f.W<4.5) return;
  const trim=mixHex(S.trim,S.wall,.48);
  vellaraWallStrip(room,f,b.h-.232,-f.W/2,f.W/2,(l,r)=>{
    fbox("valeLime",f,(l+r)*.5,b.h-.232,.055,r-l,.109,.117,trim,{tu:1.5});
  });
  // A two-course string moulding follows the original ground-floor ceiling.
  if (MAPID===0 && b.h>=5 && b.h<6.7) {
    vellaraWallStrip(room,f,3.16,-f.W/2,f.W/2,(l,r)=>{
      fbox("valeLime",f,(l+r)*.5,3.131,.033,r-l,.126,.072,S.band,{tu:3});
      fbox("valeLime",f,(l+r)*.5,3.21,.057,r-l,.049,.119,S.stone,{tu:1.5});
    });
  }
  // Loft windows for the half storeys missed by the 3.1 m floor cadence.
  // Their layout does not advance the map's dressing random stream.
  if(b.h>=5 && b.h<6.7 && f.W>2.63){
    const n=Math.max(1,Math.floor(f.W/2.5)),step=f.W/n;
    const h=Math.min(1.45,b.h-4.12),y=3.498+(b.h-5)*.145;
    for(let i=0;i<n;i++){
      const x=(i+.5)*step-f.W*.5;
      const [px,pz]=fpoint(f,x,.7);
      if(!exposed(px,pz)||crossesBay(f,x,1.03,y))continue;
      rivieraPane(f,x,y,S,false,h);
      for(const s of [-1,1])fbox("valeLime",f,x+s*.529,y+h*.5,.042,.104,h,.091,trim,{tu:1.28});
      fbox("valeLime",f,x,y-.046,.087,1.264,.094,.217,S.stone,{tu:.89});
      fbox("valeLime",f,x,y+h+.074,.061,1.213,.134,.146,S.trim,{tu:.92});
      const seed=hash3(f.cx+x,y,f.cz,2044);
      if(MAPID!==0&&(S.shutters||seed<.71))for(const s of [-1,1])
        rivieraShutter(f,x+s*.73,y+h*.5,h,s*.092,S.shutter,.071);
      if(seed>.33||h<.9||f.vines)continue;
      if(MAPID===0){
        fbox("valeTimber",f,x,y+.068,.24,.83,.184,.202,"#9b593a",{stretch:true});
        fbox("plain",f,x,y+.156,.24,.852,.031,.221,"#b26c46");
        for(const s of [-1,1]){
          fbox("metal",f,x+s*.259,y+.074,.35,.026,.166,.018,"#413a32");
          fbox("metal",f,x+s*.259,y-.041,.21,.026,.034,.294,"#413a32");
        }
      }else fbox("plain",f,x,y+.068,.24,.83,.184,.202,"#ad5e3d");
      valeGeraniums(f,x,y+.155,.358,.83,seed*4294967296);
    }
  }
  if(MAPID!==0)return;
  // Shallow end quoins stay flush with the existing door surrounds.
  for(const s of [-1,1]){
    const x=s*(f.W/2-.126);
    if(f.W<2.28)continue;
    // Anchor the tall return at its foot. At a mitred corner most of
    // the plaster is outside the short wall's collision box. A nearest
    // surface lookup can otherwise carry a whole strip away with the roof.
    vellaraWallStrip(room,f,.55,x-.125,x+.125,(l,r)=>{
      fbox("valeLime",f,(l+r)*.5,b.h*.5,.029,r-l,b.h-.133,.064,trim,{tu:1.1,ao:true});
    });
    if(!Number.isInteger(b.i))continue;
    for(let k=0;k<5;k++)
      fbox("valeLime",f,x-s*(k%2)*.054,.782+k*.369,.048,k%2?.391:.293,.343,.113,k%2?S.stone:trim,{tu:.78});
  }

}

// Same name keys as vellaraFurnishings. The Arcade and Market Street both
// sell produce. The two Little Square houses have ledger counters.
function vellaraShopId(room){
  const name=room.name;
  if(name.includes("Bakers"))return 0;
  if(name.includes("Wine"))return 1;
  if(name.includes("Market")||name.includes("Arcade"))return 2;
  if(name.includes("Well"))return 4;
  if(name.includes("Tanners"))return 5;
  return 3;
}
function rivieraPane(f,u,yb,S,tall,h=tall?2.15:1.45){
  if(MAPID===0){
    // This bay is a piece of structural masonry. Only roomFront, which
    // consumes the simulation openings, may emit a glazed pane here.
    const y=yb+h*.5;
    const ink=f.fishShop?"#24746b":S.shutter,patina=mixHex(ink,"#7b694c",.26);
    fbox("valeTimber",f,u,y,.029,.952,h,.058,patina,{tu:.85});
    for(const side of [-1,1]){
      vellaraShutter(f,u+side*.229,y,h-.031,0,ink,.085);
      fbox("valeTimber",f,u+side*.464,y,.071,.029,h,.067,patina,{tu:1.21});
    }
    fbox("metal",f,u,y-.057,.143,.177,.034,.024,"#554331");
    fbox("metal",f,u+.019,y-.055,.154,.028,.064,.021,"#957449");
    return;
  }
  const i=Math.floor(hash3(f.cx+u,yb,f.cz,19)*4);
  rivieraPanel(f,u,yb+h*.5,.063,.87,h-.079,i*256,704,256,256);
  fbox("wood",f,u,yb+h*.5,.077,.048,h-.045,.036,"#7c6249");
  for(const y of [.333,.667])fbox("wood",f,u,yb+h*y,.075,.869,.029,.031,"#694833");
}
// Weathered louvre cassettes with open relief. The black recess, blades
// and stiles still fit inside the two hinges of each original shutter.
function vellaraShutter(f,x,y,h,angle,ink,out){
  const faded=hash3(f.cx+x,f.cz,y,162);
  const paint=mixHex(ink,"#465143",.33),edge=mixHex(paint,"#a29679",.08+.16*faded);
  const cos=Math.cos(angle),sin=Math.sin(angle);
  function bar(mat,dx,dy,dz,width,height,depth,col){
    fbox(mat,f,x+cos*dx+sin*dz,y+dy,out+cos*dz-sin*dx,width,height,depth,col,{stretch:true,ry:angle});
  }
  bar("plain",0,0,-.012,.427,h-.015,.025,"#242723");
  const blades=Math.max(6,Math.round((h-.15)/.082)),span=(h-.15)/blades;
  const g=new THREE.PlaneGeometry(.36,h-.15,1,blades*2);
  const {position:p,normal:n}=g.attributes;
  const shade=g.userData.hearthLight=new Float32Array(p.count);
  for(let i=0;i<=blades*2;i++){
    const lip=i%2===1;
    const depth=lip?.034:.004;
    const height=(h-.15)*.5-span*(Math.floor(i/2)+(lip?.83:0));
    for(const j of [2*i,2*i+1]){
      p.setY(j,height);p.setZ(j,depth);
      n.setXYZ(j,0,.36,.933);
      shade[j]=lip?1.2:.23;
    }
  }
  fput("valeTimber",g,f,x,y,out,edge,{ry:angle});
  for(const s of [-1,1]){
    bar("valeTimber",s*.198,0,.011,.052,h,.068,edge);
    bar("valeTimber",0,s*(h/2-.037),.011,.36,.074,.068,edge);
    bar("metal",0,s*.39*h,.046,.379,.022,.015,"#3e3930");
  }
}

function rivieraShutter(f,x,y,h,angle,ink,out=.057){
  if(MAPID===0)return vellaraShutter(f,x,y,h,angle,ink,out);
  fbox("slats",f,x,y,out,.448,h,.054,mixHex(ink,"#474239",.3),{stretch:true,ry:angle});
  for(const s of [-1,1]){
    fbox("valeTimber",f,x+Math.sin(angle)*.036,y+s*h*.39,out+Math.cos(angle)*.036,.433,.049,.042,ink,{ry:angle});
    fbox("metal",f,x+Math.sin(angle)*.06,y+s*h*.39,out+Math.cos(angle)*.06,.256,.026,.021,"#443a32",{ry:angle});
  }
}

function flowerBox(fa, u, yb, ww) {
  fbox("wood", fa, u, yb + 0.06, 0.2, ww, 0.18, 0.22, "#7a5636", { tu: 1 });
  for (const s of [-1, 1]) fput("foliage", new THREE.PlaneGeometry(.569,.361), fa,u+s*.209,yb+.224,.234,"#719548",{ry:s*.36});
  if(MAPID===0){
    // The original seven flowers consumed radius, three offsets and color.
    rivieraAdvance(35);
    valeGeraniums(fa,u,yb+.154,.296,ww,hash3(fa.cx+u,yb,fa.cz,695)*4294967296);
    return;
  }
  for (let k = 0; k < 7; k++) {
    const r = 0.08 + RND() * 0.06;
    fput("leaf", new THREE.IcosahedronGeometry(r*.56, 0), fa, u - ww / 2 + 0.1 + RND() * (ww - 0.2), yb + 0.2 + RND() * 0.08, 0.2 + (RND() - 0.5) * 0.12, k < 3 ? pick(GREENS) : pick(FLOWERS));
  }
}
function windowAt(fa, u, yb, S, tall, ground) {
  const wh = tall ? 2.15 : 1.45, ww = 0.95, yc = yb + wh / 2;
  rivieraPane(fa,u,yb,S,tall);
  // The limestone reveal has the same finish and light falloff as its
  // projecting drip edge. Keep the opening and every layout draw intact.
  const reveal=MAPID===0?"valeLime":"plain";
  const colour=MAPID===0?mixHex(S.trim,S.stone,.62):S.trim;
  fbox(reveal, fa, u, yb + wh + 0.04, 0.05, ww + 0.16, 0.08, 0.1, colour);
  fbox(reveal, fa, u - ww / 2 - 0.04, yc, 0.05, 0.08, wh + 0.08, 0.1, colour);
  fbox(reveal, fa, u + ww / 2 + 0.04, yc, 0.05, 0.08, wh + 0.08, 0.1, colour);
  fbox("valeLime", fa, u, yb + wh + 0.17, 0.06, ww + 0.4, 0.18, 0.12, S.stone, { tu: 1.2 });
  if (!tall) fbox("valeLime", fa, u, yb - 0.04, 0.1, ww + 0.32, 0.08, 0.22, S.stone, { tu: 1.2 });
  // Keep this legacy draw even on closed panels. Later addresses, balconies
  // and trees must keep the same seeds regardless of the window finish.
  if (ground && RND() < 0.45) { // iron grille on street-level windows
    if(MAPID===0)return;
    for (let k = 0; k < 5; k++) fbox("metal", fa, u - ww / 2 + 0.12 + k * (ww - 0.24) / 4, yc, 0.12, 0.025, wh, 0.025, "#2f2f2c");
    fbox("metal", fa, u, yc, 0.12, ww, 0.03, 0.03, "#2f2f2c");
    return;
  }
  const st = RND();
  if(MAPID!==0 && S.shutters && st<.88)for(const s of [-1,1]){
    const open=st<.52||(st>.74&&s===1),a=open?st*.29:0;
    rivieraShutter(fa,u+s*(open?.766:.231),yc,wh,-s*a,S.shutter,open?.106:.149);
  }
  if (!tall && !ground && RND() < 0.18) flowerBox(fa, u, yb, ww);
}
function balconyAt(fa, u, yf, S) {
  fbox("valeLime", fa, u, yf + 0.06, 0.45, 1.7, 0.12, 0.9, S.stone, { tu: 1.2 });
  for (const s of [-1, 1]) fbox("valeLime", fa, u + s * 0.6, yf - 0.12, 0.25, 0.1, 0.24, 0.5, S.stone);
  fbox("metal", fa, u, yf + 1.05, 0.87, 1.7, 0.045, 0.045, "#2f2f2c");
  for (const s of [-1, 1]) fbox("metal", fa, u + s * 0.83, yf + 1.05, 0.45, 0.045, 0.045, 0.85, "#2f2f2c");
  for (let x = -0.8; x <= 0.81; x += 0.135) fbox("metal", fa, u + x, yf + 0.6, 0.87, 0.022, 0.9, 0.022, "#2f2f2c");
  for (const s of [-1, 1]) for (let z = 0.15; z < 0.85; z += 0.17) fbox("metal", fa, u + s * 0.83, yf + 0.6, z, 0.022, 0.9, 0.022, "#2f2f2c");
  windowAt(fa, u, yf + 0.12, S, true, false);
  if (RND() < 0.6) for (let k = 0; k < 3; k++) { // potted plants on the balcony
    const pu = u + (k - 1) * 0.55;
    fput("plain",new THREE.CylinderGeometry(.154,.099,.266,9),fa,pu,yf+.253,.644,"#a5583a");
    fput("plain",new THREE.CylinderGeometry(.17,.17,.054,9),fa,pu,yf+.38,.644,"#ca784e");
    for(const s of [-1,1])fput("foliage",new THREE.PlaneGeometry(.468,.531),fa,pu,yf+.61,.644,"#729146",{ry:s*.619});
    fput("leaf", new THREE.IcosahedronGeometry(0.083, 0), fa, pu, yf + 0.69, 0.732, k === 1 ? pick(FLOWERS) : pick(GREENS));
  }
}

// In the port the lantern glass is brighter at its wick and amber around
// the collar. The same basic material still handles all lights in one batch.
function vellaraLantern(f,u,y){
  const glass=new THREE.CylinderGeometry(.096,.077,.208,6,4);
  const p=glass.attributes.position,light=glass.userData.roomRadiance=new Float32Array(3*p.count);
  for(let k=0;k<p.count;k++){
    const heat=Math.exp(-338*(p.getY(k)-.008)**2);
    light[3*k]=1.21+3.67*heat;
    light[3*k+1]=.63+2.2*heat;
    light[3*k+2]=.22+.81*heat;
  }
  fput("lamp",glass,f,u,y-.204,.327,"#ffdd9f");
  fput("metal",new THREE.CylinderGeometry(.129,.135,.017,6),f,u,y-.102,.327,"#906637");
  fput("metal",new THREE.TorusGeometry(.062,.008,4,12,Math.PI*1.68),f,u,y-.04,.161,
    "#4a3825",{ry:Math.PI*.5,rz:.55});
}

// Lanterns and closed timber doors are wall details, never open passages.
function wallLamp(f,u,y,roomId){
  if(MAPID===0){
    // Some street plates already have a lamp directly beside the doorway.
    if(f.lampLocations?.some(x=>Math.abs(x-u)<1.42))return;
    (f.lampLocations??=[]).push(u);
    if(vellaraService.paint(roomId,f.id)){
      return FerroOwners.withId(vellaraService.support(f,u),()=>vellaraService.casing(f,u,y,roomId));
    }
  }
  const iron="#34332d",bronze="#8e6a42";
  fbox("metal",f,u,y,.03,.092,.314,.08,iron);
  fbox("metal",f,u,y+.037,.198,.039,.042,.387,iron);
  fbox("metal",f,u,y-.018,.16,.036,.028,.268,iron,{rx:-.46});
  fput("metal",new THREE.CylinderGeometry(.048,.145,.107,6),f,u,y-.049,.327,iron);
  if(MAPID===0)vellaraLantern(f,u,y);
  else fput("lamp",new THREE.CylinderGeometry(.096,.077,.208,6),f,u,y-.204,.327,"#ffdf97");
  for(let k=0;k<6;k++){
    const a=Math.PI*k/3;
    fbox("metal",f,u+.088*Math.sin(a),y-.202,.327+.088*Math.cos(a),.014,.218,.015,iron);
  }
  fput("metal",new THREE.CylinderGeometry(.097,.051,.055,6),f,u,y-.335,.327,bronze);
  fput("metal",new THREE.SphereGeometry(.035,6,4),f,u,y-.38,.327,iron);
}
// Arched transoms are shallow relief on sealed openings. Low fanlights avoid
// the balcony supports and leave the original walkable doorway width intact.
function valeFanlight(f,u,S){
  const y=2.134,r=.513;
  if(MAPID===0)fput("valeTimber",new THREE.CircleGeometry(r,18,0,Math.PI),f,u,y,.049,S.door);
  else fput("plain",new THREE.CircleGeometry(r,18,0,Math.PI),f,u,y,.049,"#222520");
  fput("metal",new THREE.RingGeometry(r*.69,r*.72,20,1,0,Math.PI),f,u,y,.072,"#847768");
  for(let i=1;i<=5;i++){
    const a=i*Math.PI/6,x=Math.cos(a),z=Math.sin(a);
    fbox("metal",f,u+r*.5*x,y+r*.5*z,.082,r,.022,.021,"#826e50",{rz:a});
  }
  fput("metal",new THREE.CircleGeometry(.074,12,0,Math.PI),f,u,y,.102,"#a08a64");
  for(let k=0;k<9;k++){
    const sweep=Math.PI/9;
    const arch=new THREE.RingGeometry(.508,k===4?.714:.674,3,1,k*sweep+.004,sweep-.008);
    fput("valeLime",arch,f,u,y,k===4?.155:.142,k%2?S.stone:S.trim);
  }
  // Give the arch a continuous underside and outer edge.
  for(const [radius,back] of [[.507,true],[.673,false]]){
    const band=new THREE.CylinderGeometry(radius,radius,.15,27,1,true,-Math.PI/2,Math.PI);
    band.rotateX(-Math.PI*.5);
    if(back){
      const ix=band.index,n=band.attributes.normal;
      for(let j=0;j<ix.count;j+=3){
        const v=ix.getX(j);ix.setX(j,ix.getX(j+1));ix.setX(j+1,v);
      }
      for(let j=0;j<n.count;j++)n.setXYZ(j,-n.getX(j),-n.getY(j),-n.getZ(j));
    }
    fput("valeLime",band,f,u,y,.067,S.stone);
  }
}
// The twin campanili mirror one another across the square. Read from
// either front door, the left route reaches Tanners' Lane and the right
// route reaches Little Square. The bronze edging stays on the wall.
function vellaraBellDoor(f,u,open=false){
  const port=f.cz>0;
  oasisWaterSkin("vellaraArms",512,512,g=>{
    const r=rng32(81936),gold="#d3aa68",ivory="#ebdfbd",tau=Math.PI*2;
    function line(points,w){
      g.strokeStyle=gold;g.lineWidth=w;g.beginPath();
      for(const [x,y] of points)g.lineTo(x,y);
      g.stroke();
    }
    function border(y,w,h,c){
      g.fillStyle=c;g.fillRect(0,y,w,h);
      for(const inset of [8,14]){
        g.strokeStyle=gold;g.lineWidth=inset===8?4:1.5;
        g.strokeRect(inset,y+inset,w-2*inset,h-2*inset);
      }
    }
    g.lineJoin="round";g.lineCap="round";g.textAlign="center";
    for(const harbor of [true,false]){
      g.save();g.translate(harbor?0:256,0);
      border(0,256,256,harbor?"#1a3a46":"#343f2e");
      g.translate(128,94);g.lineWidth=3;
      g.beginPath();g.arc(0,0,63,0,tau);g.stroke();
      if(harbor){
        g.beginPath();g.arc(0,-35,9,0,tau);g.stroke();
        line([[0,-25],[0,39]],7);line([[-21,-15],[21,-15]],5);
        for(const s of [-1,1]){
          line([[0,39],[s*18,32],[s*36,11]],6);
          line([[s*23,12],[s*38,7],[s*39,21]],5);
        }
      }else{
        line([[-26,41],[-1,6],[26,-36]],4);
        for(let i=0;i<6;i++){
          const s=i%2?1:-1;
          g.fillStyle=gold;g.beginPath();
          g.ellipse(i*7-18+s*15,21-i*9,5,17,s===1?1.19:.02,0,tau);g.fill();
        }
        for(const [x,y] of [[-19,7],[9,15],[18,-5]]){
          g.fillStyle=ivory;g.beginPath();g.ellipse(x,y,6,9,.25,0,tau);g.fill();
        }
      }
      g.fillStyle=ivory;g.font="bold 20px serif";g.fillText("T O R R E",0,93);
      g.font="bold 32px serif";g.fillText(harbor?"DEL PORTO":"DELL’OLIVO",0,130,206);
      g.restore();
    }
    border(256,512,256,"#323430");
    g.fillStyle=ivory;g.font="bold 34px serif";
    g.fillText("VIA DEI CONCIATORI",282,348,362);
    g.fillText("PIAZZETTA",182,449);
    line([[38,384],[474,384]],2);
    for(const [x,y,d] of [[38,337,1],[474,438,-1]]){
      line([[x+d*44,y],[x,y]],6);line([[x+d*18,y-16],[x,y],[x+d*18,y+16]],6);
    }
    for(let i=0;i<8600;i++){
      g.fillStyle=i%2?"#baa87847":"#5e45374d";
      g.fillRect(512*r(),512*r(),.4+2.9*r(),1.7*r());
    }
  },.47,.14);
  const x=u-1.143;
  for(const [y,h,row] of [[1.85,.706,0],[1.279,.352,1]]){
    const geo=new THREE.PlaneGeometry(.706,h),uv=geo.attributes.uv;
    for(let j=0;j<uv.count;j++){
      const s=uv.getX(j),t=uv.getY(j);
      uv.setXY(j,row?.005+.99*s:((port?0:1)+.01+.98*s)/2,(1-row+.015+.97*t)/2);
    }
    fbox("metal",f,x,y,.035,.733,h+.027,.063,"#6e5134");
    fput("vellaraArms",geo,f,x,y,.069,"#ffffff");
  }
  if(open)return;
  for(const s of [-1,1]){
    const dx=u+s*.249;
    fbox("metal",f,dx,.233,.111,.466,.184,.023,"#7d633c");
    for(const k of [-1,1])
      fput("metal",new THREE.SphereGeometry(.013,6,4),f,dx+k*.199,.238,.125,"#a58854");
  }
}

const parishThresholds=new WeakMap();
function doorAt(f,u,S){
  if(MAPID===4&&f.nz&&f.nz*f.cz<0&&Math.abs(f.cz)<10){
    if(!parishThresholds.has(SOLIDS))parishThresholds.set(SOLIDS,[]);
    parishThresholds.get(SOLIDS).push(fpoint(f,u,.28));
  }
  const aged=hash3(f.cx,u,f.cz,533),arched=!S.tower&&(aged<.67||f.vines&&u<0);
  const h=arched?2.134:2.29, stain=mixHex(S.door,'#342d23',.32);
  const bell=MAPID===0&&S.tower;
  if(bell)vellaraBellDoor(f,u);
  const paint=f.fishShop?"#366959":bell?(f.cz>0?'#355a5e':'#576147')
    :f.vines&&MAPID===4?mixHex(S.door,'#98beaa',.93)
    :mixHex(S.door,aged>.61?'#8c694b':'#759481',.41);
  fbox("plain",f,u,h*.5,.022,1.11,h,.063,"#211d17");
  for(const side of [-1,1]){
    const x=u+side*.251;
    fbox("valeTimber",f,x,h*.5,.056,.493,h-.015,.042,stain,{stretch:true});
    for(const dx of [-.208,.208])
      fbox("valeTimber",f,x+dx,h*.5,.077,.075,h,.042,paint,{stretch:true});
    for(const y of [.177,.837,1.835,h-.055])
      fbox("valeTimber",f,x,y,.078,.362,.109,.046,paint,{stretch:true});
    for(const [y,height] of [[.509,.473],[1.335,.811]]){
      fbox("valeTimber",f,x,y,.073,.269,height,.036,paint,{stretch:true});
      fbox("wood",f,x,y-height*.5,.088,.289,.019,.035,'#887257');
    }
    // Alternating cut limestone blocks. The mortar beds recess at the joints.
    const n=arched?5:6,step=h/n;
    for(let k=0;k<n;k++){
      const v=k*step+step*.5,w=.158+.012*Math.cos(k*2.77+side*aged);
      fbox("valeLime",f,u+side*(.512+w*.5),v,.056,w,step-.007,.159,k%3?S.trim:S.stone,{tu:1.47});
    }
    for(const y of [.168,h-.044])fbox("valeLime",f,u+side*.588,y,.075,.201,.154,.19,S.stone,{tu:1.21});
    fbox("metal",f,u+side*.083,1.12,.094,.061,.171,.023,"#4c412d");
    fput("metal",new THREE.SphereGeometry(.029,7,4),f,u+side*.083,1.16,.126,"#ad8753");
    fput("metal",new THREE.TorusGeometry(.046,.01,4,10),f,u+side*.083,1.111,.143,"#a78055");
  }
  if(arched){
    f.plateExclusions?.push([u,.43]);
    valeFanlight(f,u,S);
  }
  else{
    fbox("valeLime",f,u,h+.076,.079,1.367,.148,.176,S.stone,{tu:1.63});
    fbox("valeLime",f,u,h+.17,.121,1.458,.063,.231,S.trim,{tu:1.39});
    fbox("valeLime",f,u,h+.046,.143,.163,.212,.116,S.trim);
  }
  fbox("valeTimber",f,u,h-.009,.104,1.036,.061,.091,paint,{stretch:true});
  fbox("valeLime",f,u,.053,.195,1.384,.11,.421,S.stone,{tu:1.42});
  const x=u+(u>0?-1:1)*.948;
  if(RND()<.5||bell)wallLamp(f,x,2.75);
  if(RND()<.25){
    fbox("plain",f,x,1.783,.027,.187,.134,.053,"#e8e1d0");
    rivieraNumber(f,x,1.783,.056);
  }
}
function rivieraNumber(f,x,y,out){
  rivieraFacadeAtlas();
  const n=Math.floor(hash3(f.cx,x,f.cz,1627)*16);
  rivieraPanel(f,x,y,out,.164,.109,n*64,0,64,40);
}
// The two narrow Vellara annex walls have no available room for doorways.
// A louvred attic hatch and cast-stone sill finish these blind end walls.
function rivieraEndWall(f,b,S){
  if(MAPID!==0 || ![6,7].includes(b.i) || !exposed(...fpoint(f,0,.21)))return;
  fbox("valeLime",f,0,b.h-.232,.055,f.W,.109,.117,S.stone,{tu:1.5});
  fbox("valeLime",f,0,2.647,.047,.937,.722,.116,S.stone,{tu:.81});
  fbox("plain",f,0,2.647,.115,.769,.565,.036,"#29251d");
  for(let i=0;i<8;i++)
    fbox("wood",f,0,2.406+i*.067,.136,.735,.042,.082,S.shutter,{rx:.42});
  fbox("valeLime",f,0,2.249,.094,1.079,.11,.198,S.trim,{tu:1.14});
}
function acUnit(f,u,y) {
  fbox("metal",f,u,y,.2,.72,.48,.36,"#d9d9d4");
  fbox("plain",f,u-.071,y,.385,.463,.364,.018,"#43443d");
  for(let i=0;i<7;i++)fbox("metal",f,u-.071,y-.143+i*.047,.399,.468,.024,.027,"#c4c0ac",{rx:.42});
  for(const s of [-1,1])fbox("metal",f,u+s*.247,y-.27,.197,.043,.053,.343,"#646054");
}

// Flower clusters use their own alpha-cut depth material. Four top swatches
// are common wisteria. Lower swatches carry balcony geraniums and trumpet vine.
let valeBloomDepth=null;
const valeBloomCards=[];
function valeGardenAtlas(){
  if(MAT.valeBloom)return;
  const r=rng32(22894),tau=Math.PI*2;
  const map=canvasTex(1024,512,g=>{
    function petal(x,y,w,h,a,c){
      g.fillStyle=c;g.beginPath();g.ellipse(x,y,w,h,a,0,tau);g.fill();
    }
    function stem(x,y,u,v,w,c){
      g.strokeStyle=c;g.lineWidth=w;g.beginPath();g.moveTo(x,y);g.lineTo(u,v);g.stroke();
    }
    for(let i=0;i<8;i++){
      const violet=i<4;
      g.save();g.translate(i%4*256,i<4?0:256);
      g.beginPath();g.rect(4,4,248,248);g.clip();
      if(violet){
        // Pairs of wing petals close around a central keel. Smaller buds at
        // the tip cast a much less uniform outline than stacked cones.
        const sway=8+r()*21;
        stem(128,9,122+sway,224,2.5,'#805a2d');
        for(let k=0;k<165;k++){
          const t=r(),a=r()*tau,scale=(1-t*.6)*(.78+r()*.67);
          const x=128+t*sway+Math.cos(a)*(26+r()*39)*(1-t**1.8),y=32+t*199;
          const col=(a>Math.PI?'#9573a6':'#c5acdc');
          petal(x,y,14*scale,7*scale,.65,col);
          petal(x+8*scale,y-2*scale,10*scale,5*scale,-.86,'#e2c9f5');
          petal(x-4*scale,y,10*scale,5*scale,.76,k%3?'#a783bf':'#d3b9ef');
          petal(x,y+6*scale,7*scale,5*scale,.53,'#82559a');
          petal(x-3,y-2,4*scale,2*scale,.22,'#fff2f8');
        }
      }else{
        const warm=i===7;
        for(let j=0;j<17;j++){
          const x=r()*207+23,y=r()*121+41;
          stem(116,43,x,y,2,'#615f32');
          for(let k=0;k<6;k++){
            const u=x+23*(r()-.5),v=y+21*(r()-.5);
            petal(u,v,13,20,r()*tau,k%2?'#4f672e':'#718236');
            stem(u,v-10,u+4,v+13,1.1,'#939d55');
          }
        }
        for(let j=0;j<13;j++){
          const x=36+r()*178,y=39+r()*143;
          const color=warm?'#ce540f':i===6?'#b11940':'#ba1854';
          const light=warm?'#ffb148':i===6?'#ff5957':'#ff5e94';
          for(let k=0;k<18;k++){
            const a=r()*tau,d=r()*27,u=x+d*Math.cos(a),v=y+d*Math.sin(a);
            petal(u,v,10,8,a,color);petal(u+3,v-3,7,4,a,light);
            petal(u,v-3,2,2,0,'#ffe18e');
          }
        }
      }
      g.restore();
    }
  });
  const props={map,side:THREE.DoubleSide,alphaTest:.44};
  MAT.valeBloom=std({...props,roughness:.93});
  BK.valeBloom=new Batch();SHARED_TEX.add(map);SHARED_MATS.add(MAT.valeBloom);
  valeBloomDepth=new THREE.MeshDepthMaterial({...props,depthPacking:THREE.RGBADepthPacking});
}
function valeBlossom(f,i,x,y,z,w,h,yaw,tilt){
  valeGardenAtlas();
  let g=valeBloomCards[i];
  if(!g){
    g=valeBloomCards[i]=new THREE.PlaneGeometry(1,1,4,2);
    const {uv,position:p}=g.attributes;
    for(let j=0;j<uv.count;j++){
      const a=uv.getX(j),b=uv.getY(j);
      uv.setXY(j,(i%4+a)*.25,b*.5+(i<4?.5:0));
      p.setZ(j,-.09*Math.cos(a*Math.PI*2)+.15*b);
    }
    g.computeVertexNormals();g.translate(0,-.5,0);
  }
  const tint=MAPID===0?mixHex("#936e63","#f2d6c7",hash3(f.cx+x,y,f.cz,464)):"#ffffff";
  fput("valeBloom",g,f,x,y,z,tint,{sx:w,sy:h,sz:w,ry:yaw,rz:tilt});
}

// Iron stands support the window boxes. The shoots alternate direction, so
// one stem can reach out over the stonework without colouring an opening.
function valeGeraniums(f,x,y,z,w,seed){
  const r=rng32(seed);
  const n=Math.ceil(w/.21);
  for(let k=0;k<n;k++){
    const u=x+w*((k+.5)/n-.5);
    valeBlossom(f,4+(r()*3|0),u,y+.212+r()*.095,z+.024*r(),.336+r()*.185,.295+r()*.303,r()-.5,(r()-.5)*.38);
  }
}

// A woody climber trained along a wire, with hanging flowers, shoots reaching
// up the corner and an irregular trunk growing between the original bays.
function valeGarden(f,b){
  if(f.W<3.25||b.h<4.35)return;
  const parish=MAPID===4;
  const streets=MAPID===0
    ? {4:"+x",5:"+z",12:"+z",13:"-z",16:"-z",19:"-x",20:"+z",21:"-z"}
    : parish
    ? {4:"-z",6:"-z+x",9:"-x",10:"+z",13:"-x",29:"-z",30:"+x",
       49:"+x-z",50:"+z",51:"+z",52:"-x-z",54:"-x"}
    : {14:"+x",16:"-x-z",17:"+z",18:"+x",20:"+z",21:"-x",42:"+z",
       60:"+z",61:"-x",62:"+x-z",63:"-x+z"};
  if(!streets[b.i]?.includes(f.id))return;
  f.vines=true;
  const r=rng32(14761*b.i+329*MAPID+5*f.nx+f.nz);
  const tau=2*Math.PI,base=3.335+.11*r()+(MAPID===0?.23:0);
  const bays=Math.max(1,Math.floor(f.W/2.5));
  const step=f.W/bays;
  let anchor=bays<2?-.5*f.W+.354:step*(Math.floor(bays*.5)-bays*.5);
  if(crossesBay(f,anchor,.48,0))anchor=[-.5*f.W+.45,.5*f.W-.45].find(u=>!crossesBay(f,u,.29,0))??anchor;
  // Train the vine up the wider pier. Keep the wire, hooks and overhang
  // to the same side of a real upstairs opening, even in a narrow bay.
  let dir=anchor<0||r()<.55?1:-1;
  const bay=f.openings?.find(d=>d.top);
  if(bay){
    dir=bay.u>0?-1:1;
    anchor=bay.u+dir*(bay.width/2+.82);
  }
  const back=bay ? .28 :Math.min(.85,Math.max(0,f.W*.5-.54+dir*anchor));
  const x0=anchor-dir*back,end=dir*(f.W*.5-.433);
  if(MAPID===0)f.vineRoot=anchor;
  function limb(x,y,u,v,z,w){
    fbox("valeTimber",f,(x+u)*.5,(y+v)*.5,z,Math.hypot(u-x,v-y)+.018,w,w,
         "#745e47",{rz:Math.atan2(v-y,u-x),tu:.69});
  }
  function leaves(x,y,z,w){
    const ink=["#6c7c39","#889943","#6d793a","#99a14b"];
    for(let j=0;j<3;j++){
      const d=w*(.56+r()*.62);
      fput("foliage",new THREE.PlaneGeometry(d,d*.76),f,x+.19*(r()-.5),y+.17*(r()-.5),z+.13*j,
           ink[Math.floor(4*r())],{ry:r()*1.92-.96,rz:r()*1.15-.58});
    }
  }
  // Keep the root within the pilaster strip. No new collision or opaque cover.
  let x=anchor,y=0;
  for(let j=1;j<=17;j++){
    const t=j/17,u=anchor+(.042+.055*t)*Math.sin(17*t)+t*.038,v=base*t;
    limb(x,y,u,v,.135,.095-.04*t);
    limb(x+.025*Math.sin(j),y,u+.043*Math.cos(j),v,.169,.041);
    if(t>.53){
      const tip=u+(r()-.5)*.58;
      limb(u,v,tip,v+.225,.167,.027);leaves(tip,v+.246,.218,.282);
    }
    x=u;y=v;
  }
  leaves(anchor,.176,.196,.319);
  if(parish)parishPots(f,anchor,rng32(119617*b.i+3*f.nx+f.nz));
  const n=Math.ceil(Math.abs(end-x0)/.143),phase=tau*r();
  const hooks=Math.ceil(Math.abs(end-x0)/1.54);
  for(let i=0;i<=hooks;i++){
    const u=x0+(end-x0)*i/hooks;
    fbox("metal",f,u,base-.087,.061,.071,.293,.129,"#494433");
    fbox("metal",f,u,base-.041,.257,.044,.042,.48,"#544a3b");
    fbox("metal",f,u,base-.149,.242,.035,.039,.393,"#443a2d",{rx:-.59});
  }
  x=x0;y=base;
  for(let j=0;j<=n;j++){
    const t=j/n,u=x0+(end-x0)*t,v=base-.062*Math.sin(Math.PI*t*hooks)**2+.046*Math.sin(phase+t*16);
    const mass=(.553+.172*Math.cos(phase+11*t)+.221*r())*(1-.25*t*t);
    if(j)limb(x,y,u,v,.31,.047);
    x=u;y=v;leaves(u,v+.04,.248,mass);
    if(r()<.19)continue;
    const drop=(parish?.41:.29)+mass*(.43+.44*r());
    if(parish){
      if(j%2===0)leaves(u,v+.098,.267,mass*1.27);
      for(let k=0;k<2;k++){
        const size=k?drop*.68:drop;
        valeBlossom(f,Math.floor(4*r()),u+k*.058,v+.157*r(),.398+k*.24,.224+.24*r(),size,
                    (r()-.5)*1.4,(r()-.5)*.39);
      }
    }else if(MAPID===0){
      // Vary the sprays by stem instead of trimming the vine to one strip.
      const rose=4+(r()*3|0),yaw=r()-.5,tilt=(r()-.5)*.42;
      const cluster=hash3(f.cx+u,v,f.cz,242);
      if(cluster<.28)continue;
      const len=.194+drop*(.31+.35*cluster);
      valeBlossom(f,rose,u,v+.126+.13*cluster,.412+.164*cluster,.33,len,1.45*yaw,tilt);
      if(cluster>.82)valeBlossom(f,rose,u+.07,v+.082,.522,.215,len*.71,yaw-1.18,-tilt);
    }else{
      valeBlossom(f,7,u,v+.27,.562,.439,.296+drop*.54,r()-.5,(r()-.5)*.42);
    }
  }
  // Trained climbing tips avoid the shutter opening at eye level.
  const start=dir*(f.W*.5-.265),turns=Math.ceil((b.h-base-.29)/.199);
  x=end;y=base;
  for(let i=1;i<=turns;i++){
    const t=i/turns,u=start+.079*Math.sin(t*9),v=base+(b.h-base-.39)*t;
    limb(x,y,u,v,.267,.03);leaves(u,v,.231,.473-.154*t);
    if(i%3===0)valeBlossom(f,parish?1:MAPID===0?5:7,u,v,.393,.337,.445,.02,.146);
    x=u;y=v;
  }
}

// Build a shallow pan-tile roof around the flat parapet. The existing roof
// still owns its chimney positions, rooftop aerials and random stream.
function parishTilework(b,S){
  const run=Math.min(b.w,b.d)*.5+.394, rise=1.042, y=b.h+.053;
  const slope=Math.atan2(rise,run), tint=mixHex(S.wall,"#b87c57",.48);
  for (const f of facesOf(b)){
    const w=f.W+.788, half=w*.5, ridge=Math.max(0,half-run);
    const p=[-half,y,.394, half,y,.394, ridge,y+rise,.394-run, -ridge,y+rise,.394-run];
    const uv=[];
    for(let k=0;k<4;k++)uv.push(p[3*k]/2.21,(p[k*3+1]-y)/Math.sin(slope)/2.05);
    const g=new THREE.BufferGeometry();
    g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));
    g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
    g.setIndex(ridge?[0,1,2,0,2,3]:[0,1,2]);g.computeVertexNormals();
    fput("roof",g,f,0,0,0,"#daae97");
    const a=fpoint(f,-half,.394),e=fpoint(f,-ridge,.394-run);
    seg("roof",new THREE.Vector3(a[0],y+.035,a[1]),new THREE.Vector3(e[0],y+rise+.047,e[1]),.14,"#ddae92");
    fbox('valeTimber',f,0,y-.061,.275,w-.14,.095,.148,'#745441',{tu:1.38});
    // Half-round tile ends, irregularly fired clay and short rafter tails
    // break up the long, ruler-straight shadow across the house front.
    const street=f.nz?Math.abs(f.cz)<6.8:Math.abs(f.cz)<14&&f.cx*f.nx<0;
    const count=street&&qLevel>1?Math.floor(w/.198):0;
    const end=new THREE.CylinderGeometry(.071,.076,.268,4,1,true,-Math.PI/2,Math.PI);
    const clay=["#cd8e66","#cb8562","#a76544","#ebac7c","#bc7457"];
    for(let i=0;i<count;i++){
      const u=(i+.5)*w/count-half;
      const r=hash3(f.cx,u,f.cz,47);
      fput("plain",end,f,u,y+.012,.289+r*.024,clay[Math.floor(r*5)],{rx:-Math.PI/2+slope});
      if(i%3===1&&Math.abs(u)<f.W/2-.065)
        fbox("wood",f,u,y-.139,.225,.092,.111,.35,tint,{rx:slope});
    }
    if(f.nz){
      fbox("metal",f,0,y-.105,.408,w,.079,.094,"#765448");
      // The downspouts added by the standard facade kit sit on the
      // opposite end of each street front. Keep one drain per corner.
      if (f.nz<0&&b.i!==4&&b.i!==49)continue;
      if (f.nz>0&&[4,7,9,30,49].includes(b.i))continue;
      const x=f.W*.5-.066;
      const pipe=(r,h)=>new THREE.CylinderGeometry(r,r,h,8,1,true);
      fput("metal",pipe(.057,y-.76),f,x,(y+.044)*.5,.208,"#71514a");
      fput("metal",pipe(.059,.333),f,x,y-.234,.309,"#735446",{rx:.691});
      fput("metal",pipe(.059,.267),f,x,.3,.297,"#61423c",{rx:-.74});
      for(let k=.49;k<y-.3;k+=1.66){
        fput("metal",pipe(.068,.044),f,x,k,.208,"#422f26");
        fbox("metal",f,x,k,.104,.055,.04,.198,"#392e26");
      }
    }
  }
  const len=Math.abs(b.w-b.d);
  if(len>.06)box("roof",b.w>b.d?len:.18,.117,b.w>b.d?.18:len,b.cx,y+rise+.04,b.cz,"#e1bfa0",{tu:.73});
}

// Feeder lines run from the original service poles to porcelain wall
// insulators on the occupied street. The middle of each span clears 4 m.
function parishService(f,b) {
  if(!f.nz||f.nz*f.cz>=0||Math.abs(f.cz)>9||Math.abs(f.cx)<35||b.h<5)return;
  const xPole=Math.round(f.cx/16)*16, zPole=3.6;
  if(Math.abs(xPole)>64||COVER_AVOID.some(q=>xPole>q.x0-1&&xPole<q.x1+1&&zPole>q.z0-1&&zPole<q.z1+1))return;
  const at=f.W*.5-.338, y=b.h-.59;
  const [x,z]=fpoint(f,at,.295),side=Math.sign(z-zPole);
  const lean=(hash3(xPole,1,zPole,3)-.5)*.04;
  const poleAt=v=>xPole-Math.tan(lean)*(v-3.7);
  const mid=6.37;
  box("metal",.088,.268,.23,poleAt(mid),mid,zPole+side*.106,"#544d40");
  for(const sign of [-1,1])box("metal",.056,.047,.49,poleAt(mid),mid+sign*.104,zPole+side*.227,"#453c34");
  fbox("metal",f,at,y,.107,.085,.274,.147,"#483c32");
  for(const sign of [-1,1])fbox("metal",f,at,y+sign*.084,.15,.052,.051,.279,"#564431");
  for(const sign of [-1,1]){
    const a=y+sign*.084,t=mid+sign*.104;
    const knob=new THREE.CylinderGeometry(.059,.065,.136,8);
    fput("plain",knob,f,at,a,.319,"#b7ad9c",{rx:Math.PI*.5});
    put("plain",knob,poleAt(t),t,zPole+side*.476,"#ccc4ae",{rx:Math.PI*.5});
    let p=new THREE.Vector3(x,a,z);
    const sag=Math.min(.57,.074*Math.hypot(x-xPole,z-zPole));
    for(let k=1;k<=13;k++){
      const u=k/13;
      const q=new THREE.Vector3(x+(poleAt(t)-x)*u,a+(t-a)*u-4*sag*u*(1-u),z+(zPole+side*.476-z)*u);
      seg("metal",p,q,.014,"#352e28");
      p=q;
    }
  }
}

// A cluster of low fired-clay pots occupies the existing trained-vine strip.
function parishPots(f,anchor,rand){
  const profile=[[.093,.012],[.111,.012],[.119,.043],[.163,.233],[.174,.241],
    [.178,.278],[.163,.286],[.151,.278],[.147,.228]].map(p=>new THREE.Vector2(...p));
  const pot=new THREE.LatheGeometry(profile,13);
  const soil=new THREE.CylinderGeometry(.148,.144,.03,12);
  const leaf=new THREE.PlaneGeometry(.343,.325);
  for(let i=0;i<2;i++){
    const u=anchor+(i?.275:-.064);
    if(Math.abs(u)>f.W*.5-.154)continue;
    const scale=i?.65:1.06,z=i?.234:.289;
    const size={sx:scale,sy:scale,sz:scale};
    fput("valeLime",pot,f,u,0,z,i?"#cc8c5b":"#ae6949",size);
    fput("plain",soil,f,u,.233*scale,z,"#483423",size);
    for(let j=0;j<4;j++)
      fput("foliage",leaf,f,u,.365*scale,z,"#72832b",{...size,ry:j*1.34,rz:rand()-.5});
    if(!i)for(let j=0;j<3;j++)
      valeBlossom(f,4+(rand()*3|0),u+.13*Math.cos(j*2.094),.563,z+.073+.111*Math.sin(j*2.094),
        .262,.336,j*2.094,rand()*.43-.22);
  }
}

// Irregular loss of limewash above the stone footing. The broken lip follows
// the same silhouette as the exposed rubble, leaving the sills uninterrupted.
function parishFooting(f,seed) {
  const random=rng32(seed), w=Math.min(1.49,f.W*.38);
  const side=random()<.5?-1:1, base=side*(f.W*.5-.071-w*.5);
  const h=.124+.54*random();
  const outline=[];
  for(let i=0;i<=19;i++){
    const u=i/19, falloff=Math.sin(Math.PI*u)**.51;
    const y=.596+h*falloff*(.66+.19*Math.sin(u*8)+.33*random());
    outline.push([(u-.5)*w,y]);
  }
  for(const lip of [false,true]) {
    const pos=[],uv=[],tris=[];
    for(let j=0;j<outline.length;j++){
      const [x,y]=outline[j],i=pos.length/3;
      pos.push(x,lip?y:.574,.006,x,y+(lip?.023:0),lip?.009:.006);
      uv.push((base+x+seed%5)/2.1,.23,(base+x+seed%5)/2.1,y/2.1);
      if(j)tris.push(i-2,i,i-1,i,i+1,i-1);
    }
    const geo=new THREE.BufferGeometry();
    geo.setAttribute("position",new THREE.Float32BufferAttribute(pos,3));
    geo.setAttribute("uv",new THREE.Float32BufferAttribute(uv,2));
    geo.setIndex(tris);geo.computeVertexNormals();
    fput(lip?"plain":"valeStone",geo,f,base,0,0,lip?"#c9b28c":"#c0a37e");
  }
}
