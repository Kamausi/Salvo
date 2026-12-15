// Local contact under each saucer. Blend into the existing pavers so the
// cobble relief and the rain reflection stay visible through the penumbra.
// Use the same native ownership as the clay, including for shadow removal.
function vellaraSaucer(f,u,y,width,depth){
  const key="saucerShade";
  if(!MAT[key]){
    const m=new THREE.MeshBasicMaterial({vertexColors:true,transparent:true,depthWrite:false,
      fog:false,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1});
    m.onBeforeCompile=sh=>{
      sh.vertexShader="varying vec2 foot;\n"+sh.vertexShader.replace(
        "#include <begin_vertex>","#include <begin_vertex>\nfoot=uv*2.-1.;");
      sh.fragmentShader="varying vec2 foot;\n"+sh.fragmentShader.replace(
        "#include <color_fragment>",`
        #include <color_fragment>
        float r=length(foot);
        diffuseColor.a=.49*(1.-smoothstep(.4,.66,r))+.32*(1.-smoothstep(.42,1.,r));`);
    };
    m.customProgramCacheKey=()=>"saucer-shadow";
    SHARED_MATS.add(m);
    MAT[key]=m;
  }
  if(!BK[key])BK[key]=new Batch();
  fput(key,new THREE.PlaneGeometry(.336*width,.332*depth),f,u,y,.17,"#170e08",{rx:-Math.PI/2});
}

// Small bay and citrus trees trained flat against the gate houses. Work in
// wall metres, with the mouth of each pot at the origin of its own crown.
function vellaraCitrus(f,u,height,fruit,key,base,sidePot){
  const {sin,cos,PI,min,max}=Math,V=THREE.Vector3;
  const random=rng32(47013+Math.round(1000*height)+71*f.nx+17*f.nz);
  const phase=random()*2*PI;
  const tall=height>.8,scale=tall?.92:.77,soil=.254*scale,reach=height-soil;
  // Tile the fired surface with Pier 07's fine lime grain. Only sample
  // part of the base map to keep the turned grooves tight on a small pot.
  function pot(x,size,depth,angle,tint){
    const g=vellaraClay(angle).rotateY(PI);
    const uv=g.attributes.uv;
    for(let i=0;i<uv.count;i++)uv.setXY(i,uv.getX(i)*.34*size,uv.getY(i)*.19*size);
    fput("valeLime",g,f,u+x,base,.17,tint,{sx:size,sy:size,sz:depth});
    vellaraSaucer(f,u+x,base,size,depth);
  }
  const colors=["#bf7044","#be7950","#a66042","#cc8354"];
  pot(0,scale,.64,phase,colors[Math.floor(4*random())]);

  // Broken shell and grit catch the sun between the trunk and the lip.
  // Stay on the soil profile of the shared clay mesh.
  const grit=new THREE.OctahedronGeometry(1);
  const soilRandom=rng32(Math.round(10000*phase));
  for(let i=0;i<46;i++){
    const angle=phase+i*2.39996;
    const r=.027+.076*Math.sqrt(soilRandom()),size=.004+.008*soilRandom();
    const rim=r<.043?.258:r<.087?.258-.002*(r-.043)/.044:.256-.003*(r-.087)/.024;
    const tone=i%11===0?"#bfa580":i%4===0?"#8d573b":i%3?"#61402a":"#35271b";
    fput("plain",grit,f,u+scale*r*sin(angle),base+rim*scale,.17+.64*r*cos(angle),tone,
      {ry:angle,rx:.25*soilRandom(),sx:size,sy:size*.59,sz:size*.77});
  }

  // Collect fallen leaves and spilled soil in the shadow of the saucer.
  // Skip the raised drain. Nothing extends beyond the existing wall trim.
  if(!base){
    const leafShape=new THREE.BufferGeometry();
    leafShape.setAttribute("position",new THREE.Float32BufferAttribute([
      -1,0,0,-.31,.11,.36,.39,.015,.27,1,.07,0,.39,.11,-.26,-.31,.013,-.39,0,.16,0
    ],3));
    leafShape.setIndex([0,1,6,1,2,6,2,3,6,3,4,6,4,5,6,5,0,6]);
    leafShape.computeVertexNormals();
    const fall=["#66482c","#977535","#745430","#79662c","#493b25"];
    for(let i=0;i<49;i++){
      const s=soilRandom()<.5?-1:1;
      if(sidePot===s)continue;
      const x=s*(scale*.102+.12*soilRandom()**2);
      const z=.108+.12*soilRandom();
      const leaf=i<13,sz=leaf?.016+.013*soilRandom():.002+.006*soilRandom();
      const tint=leaf?fall[i%5]:i%8?"#4c3326":"#8e795e";
      fput("plain",leaf?leafShape:grit,f,u+x,leaf?.0012:0,z,tint,
        {sx:sz,sy:sz*.77,sz:sz,ry:1.2*soilRandom()-.6});
    }
  }

  // One indexed mesh in the existing double-sided verge and depth passes.
  // The stem and leaf share their wind weight at the point of attachment.
  const verts=[],shade=[],uv=[],index=[];
  const bark=lin("#785037"),twig=lin(fruit?"#7c782f":"#995731");
  const palette=(fruit?["#44622b","#536f2c","#658433","#849636"]:
    ["#385231","#466534","#537239","#778f47"]).map(lin);
  const amber=lin("#b49844"),flatten=.39;
  function depth(v){
    return .17-.039*min(1,3*max(0,(v.y-soil)/reach))+flatten*v.z;
  }
  function vertex(v,tint,gain,light=0,flex=0){
    // Fan out above the skirting and keep the new shoots inside the
    // native radius even at the peak of a gust.
    const t=max(0,(v.y-soil)/reach);
    verts.push(v.x,v.y,depth(v));
    shade.push(tint.r*gain,tint.g*gain,tint.b*gain);
    uv.push(light,.004*t*t+flex);
    return verts.length/3-1;
  }
  function stem(a,b,r1,r2,tint){
    const axis=b.clone().sub(a).normalize(),right=new V(0,0,1).cross(axis).normalize();
    const side=axis.clone().cross(right),base=verts.length/3;
    for(let i=0;i<5;i++){
      const angle=2*PI*i/5;
      const offset=right.clone().multiplyScalar(cos(angle)).addScaledVector(side,sin(angle));
      // Keep a round cross section after training the shoots.
      offset.z/=flatten;
      vertex(a.clone().addScaledVector(offset,r1),tint,.6+.18*sin(angle));
      vertex(b.clone().addScaledVector(offset,r2),tint,1+.11*cos(angle));
      const j=base+i*2,k=base+((i+1)%5)*2;
      index.push(j,k,j+1,k,k+1,j+1);
    }
  }
  // Train each petiole on the actual twig, including where the depth ramp
  // bends past the skirting. Interpolate both rings after the wall projection
  // so even a soft stem and its leaves move together in the verge shader.
  function sprig(a,b,r1,r2){
    const start=verts.length/3;
    stem(a,b,r1,r2,twig);
    const z=[0,0],sway=[0,0];
    for(let j=0;j<10;j++){
      z[j%2]+=verts[3*(start+j)+2]/5;
      sway[j%2]+=uv[2*(start+j)+1]/5;
    }
    return (t,angle,lift,len,young)=>{
      const root=a.clone().lerp(b,t),first=verts.length/3;
      root.z+=(z[0]+(z[1]-z[0])*t-depth(root))/flatten;
      leaf(root,angle,lift,len,young);
      uv[2*first+1]=sway[0]+(sway[1]-sway[0])*t;
    };
  }

  // A single dry-season sample per leaf, at build time. Use the same late
  // morning axis in the renderer and in isolated cooks without a sky. Rain
  // and a wall breaking during play shouldn't reverse months of weathering.
  const sun=new V(...(typeof THEMES==="undefined"?[.46,.71,.54]:THEMES[0].sun)).normalize();
  const facing=sun.x*f.nx+sun.z*f.nz,along=sun.x*f.tx+sun.z*f.tz;
  const ray=new THREE.Ray(new V(),sun),block=new THREE.Box3(),probe=new V();
  function exposure(root,dir,up,len){
    if(facing<=0)return 0;
    probe.copy(root).addScaledVector(dir,len*.7);
    // Inverse transpose for the depth compression and the lower ramp.
    const nz=up.z/flatten;
    const slope=probe.y>soil&&probe.y<soil+reach/3 ? .039*3/reach : 0;
    const ny=up.y+slope*nz;
    const incidence=(up.x*along+ny*sun.y+nz*facing)/Math.hypot(up.x,ny,nz);
    if(incidence<=0)return 0;
    const [x,z]=fpoint(f,u+probe.x,depth(probe));
    ray.origin.set(x,base+probe.y,z);
    for(const b of SOLIDS){
      if(ray.origin.y>=b.h)continue;
      block.min.set(b.x0,b.y0||0,b.z0);
      block.max.set(b.x1,b.h,b.z1);
      if(ray.intersectsBox(block))return 0;
    }
    return incidence;
  }
  // One narrow blade with a raised, lighter midrib. Older leaves curl
  // downward. Turn each blade about its petiole to vary the glint.
  function leaf(root,a,lift,len,young){
    const dir=new V(cos(a),lift,sin(a)).normalize();
    const cross=new V(sin(a),0,-cos(a)).applyAxisAngle(dir,1.67*(random()-.5));
    const up=dir.clone().cross(cross);
    const tint=young?palette[3]:palette[Math.floor(3*random())];
    const gain=(.72+.43*random())*(.63+.51*(root.y-soil)/reach);
    const age=1-random(),dry=exposure(root,dir,up,len)*(young?.18:.45+.55*age);
    const curve=len*(.11+.23*random()+.18*dry),bend=len*(random()-.5)*.27;
    const scorch=(young?.14:1)*min(1,max(0,(age-.84+.18*dry)/.2));
    const col=new THREE.Color();
    const width=len*(fruit?.232:.175);
    const base=vertex(root,tint,gain*.51,.14);
    for(const t of [.235,.52,.78,1]){
      const center=root.clone().addScaledVector(dir,t*len).addScaledVector(cross,bend*t*t);
      center.y+=.1*len*sin(PI*t)-curve*t*t;
      const tip=max(0,(t-.52)/.48),flex=.0034*t*(1+.22*dry*t);
      col.lerpColors(tint,amber,tip*(.09*dry+.83*scorch));
      const j=verts.length/3;
      if(t===1){
        vertex(center,col,gain*.87,.86,flex);
        index.push(j-3,j,j-2,j-2,j,j-1);
        break;
      }
      const w=width*sin(PI*t)**.77;
      for(const sign of [-1,0,1]){
        const pt=center.clone().addScaledVector(cross,w*sign);
        pt.addScaledVector(up,sign?w*(.13*sin(17*t+sign)-.16):w*.13);
        vertex(pt,col,gain*(sign?.87:1.37),sign?.77:.42,flex);
      }
      if(j===base+1)index.push(base,j,j+1,base,j+1,j+2);
      else for(const k of [j,j+1])index.push(k-3,k,k-2,k-2,k,k+1);
    }
  }

  // The last fruit on the street trees is small. Shape the nipple and the
  // green at the stalk independently from the saturated rind.
  function lemon(root){
    const r=.022+.009*random(),tilt=random()-.5;
    const neck=root.clone().add(new V(tilt*.015,-.018,0));
    stem(root,neck,.002,.0016,twig);
    const rind=lin(random()<.5?"#f4ba28":"#e5ad1d");
    const rings=[[.15,0],[.77,.29],[1,.95],[.91,1.61],[.49,2.04],[.15,2.18]];
    for(const [row,[width,drop]] of rings.entries()){
      const base=verts.length/3;
      for(let j=0;j<9;j++){
        const a=2*PI*j/9,w=r*width;
        const v=neck.clone().add(new V(w*cos(a)+tilt*r*drop*.42,-r*drop,w*sin(a)/flatten));
        vertex(v,row===0?twig:rind,(.8+.2*sin(drop*2))*(.91+.13*random()));
        const n=base+j,k=base+(j+1)%9;
        if(row)index.push(n-9,k-9,n,n,k-9,k);
        if((row===0||row===rings.length-1)&&j>0&&j<8)
          index.push(base,row?n:k,row?k:n);
      }
    }
  }

  // Alternate the fruit-bearing shoots across the front of the crown.
  // Shorter bay plants branch from the soil, citrus exposes more trunk.
  const count=tall?22:17;
  function trunk(t){
    return new V(.022*(sin(t*4+phase)-sin(phase)),soil+t*reach,.032*sin(5*t+phase));
  }
  for(let j=0;j<8;j++)
    stem(trunk(j?j*.11:-.023),trunk((j+1)*.11),.012-.001*j,.011-.001*j,bark);
  for(let j=0;j<count;j++){
    const stage=j/count;
    const t=(fruit?.26:.06)+(fruit?.53:.72)*stage;
    const ripe=j<fruit*2 && j%2===0;
    const a=ripe?(j%4?2.28:.88)+random()*.43:phase+2.39996*j;
    const root=trunk(t);
    const radius=(.159+.032*random())*(1-.49*stage**3);
    const end=root.clone().add(new V(radius*cos(a),reach*(.126+.072*random()),radius*sin(a)));
    const fork=root.clone().lerp(end,.53);
    fork.y-=.045*reach;
    stem(root,fork,.005,.0034,bark);
    for(const side of [-1,1]){
      const tip=end.clone();
      if(side<0){
        tip.x+=.059*sin(a)-.057*cos(a);
        tip.z-=.059*cos(a)+.057*sin(a);
        tip.y+=.044*reach;
      }
      const shoot=sprig(fork,tip,.003,.0013);
      for(let i=0;i<8;i++){
        const angle=a+side*.44+(i%2?1:-1)*(.84+random()*.58);
        shoot((i+.4)/8,angle,.05+.83*random(),.051+.041*random(),i===7&&random()<.79);
      }
      if(ripe&&side>0)lemon(fork.clone().lerp(tip,.85));
    }
  }
  if(sidePot){
    // Low-cut herb beside a taller tree. Keep the stems below the sill.
    const x=sidePot*.19,h=.254*.42;
    pot(x,.42,.41,phase+1,sidePot<0?"#d39160":"#ad6541");
    for(let j=0;j<16;j++){
      const a=phase+j*2.39996,spread=.009+.021*random();
      const root=new V(x+.02*cos(a),h-.006,.036*sin(a));
      const tip=root.clone().add(new V(spread*cos(a),.032+.061*random(),spread*sin(a)));
      const shoot=sprig(root,tip,.0016,.0008);
      for(let i=0;i<5;i++){
        shoot(.31+.17*i,a+(i%2?.52:-.52),.46+random(),.028+.013*random(),i>2);
      }
    }
  }
  const g=new THREE.BufferGeometry();
  g.setAttribute("position",new THREE.Float32BufferAttribute(verts,3));
  g.setAttribute("uv",new THREE.Float32BufferAttribute(uv,2));
  g.userData.roomRadiance=shade;
  g.setIndex(index);
  g.computeVertexNormals();
  fput(key,g,f,u,base,0,"#ffffff");
}
