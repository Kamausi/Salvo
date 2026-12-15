// SALVO Riviera. Shared vegetation, horizon geometry and skyline landmarks
// for Vellara, Kestrel and Varn. Included in the classic client. Static
// geometry uses its Batch/BK lifecycle and the active native box id.
// These draws keep the original map generator sequence after a detail swap.
const RIVIERA_FAR_DRAWS = 3 * (3 + 5 * 8);
function rivieraAdvance(draws) {
  for (let n = 0; n < draws; n++) RND();
}

// One evergreen atlas for airy branches, distant crowns, clipped hedges
// and cypress sprays. Interior hedge leaves retain their damage identifier.
let groveDepth=null, hedgeDepth=null, piazzaDepth=null;
function groveSurfaces(){
  if(MAT.groveLeaf)return;
  const r=rng32(83451);
  const bark=canvasTex(128,256,(g,w,h)=>{
    g.fillStyle="#817262";g.fillRect(0,0,w,h);
    for(let i=0;i<540;i++){
      const x=r()*w,y=r()*h,L=6+r()*49,W=.45+r()**3*7;
      const d=6*r()-3;
      for(const z of [y,y-h]){
        g.strokeStyle=i%3?"#3a312872":"#ccbc9c89";g.lineWidth=W;
        g.beginPath();g.moveTo(x,z);g.lineTo(x+d,z+L*.4);g.lineTo(x+d*.6,z+L);g.stroke();
      }
    }
  });
  const leaves=canvasTex(512,512,g=>{
    g.lineCap="round";
    // A small, eccentric leaf cloud around each branch tip. Layers alternate
    // shade and glints; gaps between leaf groups survive mipmapping.
    function cluster(x,y,radius,count,type,light){
      for(let k=0;k<count;k++){
        const a=r()*6.283,d=r()**.7*radius;
        const X=x+d*Math.cos(a),Y=y+d*Math.sin(a);
        const l=3.9+r()*5.1,w=l*(type===3?.28:.43);
        const v=light+Math.floor(67*r()),angle=type===3?r()-.5:a+r();
        g.fillStyle=rgba(v*.93,v,v*.82);g.beginPath();
        g.ellipse(X,Y,w,l,angle,0,6.29);g.fill();
        if(k%4===0){g.fillStyle="#fffdd738";g.beginPath();g.ellipse(X-w*.21,Y-l*.18,w*.76,l*.62,angle,0,6.29);g.fill();}
      }
    }
    for(let k=0;k<4;k++){
      g.save();g.translate(k%2*256,(k>>1)*256);
      g.beginPath();g.rect(4,4,248,248);g.clip();
      const conifer=k===3, far=k===1;
      const n=far?38:conifer?30:25;
      for(let j=0;j<n;j++){
        const a=j*2.4,t=.25+.75*Math.sqrt(r());
        const x=128+Math.cos(a)*89*t,y=122+Math.sin(a)*91*t;
        const bx=128+(x-128)*.43+r()*24-12,by=conifer?208:y*.36+105;
        if(!far){
          g.lineWidth=1.2+r()*2;g.strokeStyle="#887f59";
          g.beginPath();g.moveTo(128,conifer?228:185);
          g.quadraticCurveTo(bx,by,x,y);g.stroke();
        }
        cluster(x,y,20+r()*15,far?42:32,k,135+Math.floor((180-y)*.33));
        if(!far)cluster(bx,by,21,21,k,104+Math.floor((200-by)*.4));
      }
      g.restore();
    }
  });
  leaves.wrapS=leaves.wrapT=THREE.ClampToEdgeWrapping;
  const solid=canvasTex(256,256,g=>{
    g.fillStyle="#657053";g.fillRect(0,0,256,256);
    for(let i=0;i<1400;i++){
      const c=103+Math.floor(r()*128);
      g.fillStyle=rgba(.88*c,c,.78*c);
      g.beginPath();g.ellipse(r()*256,r()*256,3+r()*4,6+r()*4,r()*6.28,0,6.29);g.fill();
    }
  });
  const cutout={map:leaves,side:THREE.DoubleSide,alphaTest:.39};
  const depth=()=>new THREE.MeshDepthMaterial({...cutout,depthPacking:THREE.RGBADepthPacking});
  groveDepth=depth();hedgeDepth=depth();
  MAT.groveLeaf=std({...cutout,roughness:.86},{hillDetail:true});
  MAT.hedgeLeaf=std({...cutout,roughness:.86});
  MAT.hedgeHeart=std({map:solid,roughness:.94});
  MAT.groveBark=std({map:bark,roughness:.95});
  for(const key of ["groveLeaf","groveBark","hedgeLeaf","hedgeHeart"]){
    SHARED_MATS.add(MAT[key]);SHARED_TEX.add(MAT[key].map);
    BK[key]=new Batch();
  }
}

// Remain seed-compatible with the original cluster layout. These samples
// drove subsequent scenery placements on all three maps, including replays.
function groveSeed(x,z,draws){
  let seed=hash3(x,MAPID,z,29)*4294967296|0;
  for(let i=0;i<draws;i++)seed^=RND()*4294967296;
  return rng32(seed);
}
const groveCards=[];
function groveSpray(tile,x,y,z,w,h,yaw,tilt,roll,col){
  let g=groveCards[tile];
  if(!g){
    g=groveCards[tile]=new THREE.PlaneGeometry(1,1);
    const uv=g.attributes.uv;
    for(let i=0;i<4;i++)uv.setXY(i,(tile%2)*.5+.008+.484*uv.getX(i),.508-(tile>>1)*.5+.484*uv.getY(i));
    // Soften planar lighting at the cutout edges, as on a round tuft.
    const p=g.attributes.position,n=g.attributes.normal;
    for(let i=0;i<4;i++){
      _v.set(p.getX(i)*1.1,p.getY(i)*1.2,.92).normalize();
      n.setXYZ(i,_v.x,_v.y,_v.z);
    }
  }
  put(tile===2?"hedgeLeaf":"groveLeaf",g,x,y,z,col,{sx:w,sy:h,ry:yaw,rx:tilt,rz:roll});
}
// Break up hard plate edges with a tiled grain field. Growth follows V,
// with much longer fibres on cypress. The colour and relief use the same
// eroded surface, including at the seam on the back of each branch.
function vellaraBarkGrain(g,w,h,cypress){
  const r=rng32(cypress?9028:33829);
  const field=Float32Array.from({length:128*128},()=>r()-.5);
  function noise(x,y,mask=127){
    const X=x|0,Y=y|0,u=x-X,v=y-Y;
    const l=X&127,m=(X+1)&127,a=(Y&mask)*128,b=((Y+1)&mask)*128;
    return (1-v)*((1-u)*field[a+l]+u*field[a+m])+v*((1-u)*field[b+l]+u*field[b+m]);
  }
  const image=g.getImageData(0,0,w,h),out=image.data,base=out.slice();
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    const u=x*128/w,v=y*128/h;
    const fibre=cypress?noise(2*u,v*.5,63):noise(2*u,v*2),mottle=noise(u,v);
    const grain=noise(4*u,4*v);
    const px=(x+Math.round(5*mottle+2*fibre+grain))&(w-1);
    const py=(y+Math.round(4*fibre-2*grain))&(h-1);
    const delta=24*fibre+17*mottle+13*grain+20*(r()-.5);
    const k=(y*w+x)*4,i=(py*w+px)*4;
    out[k]=base[i]+delta;out[k+1]=base[i+1]+delta;out[k+2]=base[i+2]+delta;
  }
  g.putImageData(image,0,0);
}

// Keep the river and valley's existing bark, even when the player loads
// those maps after Old Town. Cypress trunks have long, peeling ridges.
function vellaraCypressBark(g,w,h){
  const r=rng32(83451),fibres=rng32(6401);
  g.fillStyle="#817262";g.fillRect(0,0,w,h);
  for(let i=0;i<540;i++){
    const x=r()*w,y=r()*h,len=24+r()*196,width=1.8+r()**3*28;
    const dx=24*r()-12;
    const strip=new Path2D();
    strip.moveTo(0,0);strip.lineTo(dx+width*.5,len*.4);strip.lineTo(dx*.6,len);
    strip.lineTo(dx-width*.43,len*.66);strip.lineTo(-width*.28,len*.16);strip.closePath();
    const split=new Path2D();
    split.moveTo(dx,len*.4);
    split.bezierCurveTo(dx-width*.32,len*.46,dx*.7,len*.56,
      dx*.45+width*(fibres()-.5),len*(.58+.41*fibres()));
    for(let v=y-h;v<h;v+=h)for(let u=x-w;u<w+32;u+=w){
      if(u< -32||v< -len)continue;
      g.save();g.translate(u,v);
      g.fillStyle=i%3?"#3a312889":"#ccbc9c9a";g.fill(strip);
      g.strokeStyle="#30221889";g.lineWidth=.7+width*.09;g.stroke(split);
      g.translate(-1.5,0);g.strokeStyle="#fae5b262";g.lineWidth=.9;g.stroke(split);
      g.restore();
    }
  }
  vellaraBarkGrain(g,w,h,true);
}
function groveLimb(a,b,r0,r1,n){
  const axis=b.clone().sub(a);
  const g=new THREE.CylinderGeometry(r1,r0,axis.length()+r1*.8,n,1,true);
  DUMMY.position.copy(a).lerp(b,.5);
  DUMMY.quaternion.setFromUnitVectors(_v.set(0,1,0),axis.normalize());
  DUMMY.scale.set(1,1,1);DUMMY.updateMatrix();
  const key=MAPID===0?"vellaraCypress":"groveBark";
  if(MAPID===0&&!BK[key])freightMaterial(key,512,1024,vellaraCypressBark,0,0,.95);
  BK[key].add(g,DUMMY.matrix,"#dbc7aa",true);
}
// The four pollarded plane trees carry individual folded leaves along their
// outer shoots. The original dense sprays still fill the interior. Keep the
// same alpha silhouette in the colour, depth and reflection passes.
function piazzaTreeSurfaces(){
  if(MAT.piazzaBark)return;
  groveSurfaces();
  // Glancing light hits hundreds of differently tilted leaves within a
  // single tuft. Keep the coarse card from reflecting one solid streak.
  const crown=MAT.piazzaCrown=std({map:MAT.groveLeaf.map,roughness:.86,
    side:THREE.DoubleSide,alphaTest:MAT.groveLeaf.alphaTest},{hillDetail:true});
  const compile=crown.onBeforeCompile;
  crown.onBeforeCompile=sh=>{
    compile(sh);
    sh.fragmentShader=sh.fragmentShader.replace('#include <lights_fragment_end>',
      `#include <lights_fragment_end>
      reflectedLight.directSpecular*=.048;`);
  };
  crown.customProgramCacheKey=()=>'vellara-crown-'+WEATHER;
  SHARED_MATS.add(crown);
  const bark=canvasTex(512,1024,(g,w,h)=>{
    const r=rng32(3496),peel=rng32(6948);
    g.fillStyle="#8b7b5d";g.fillRect(0,0,w,h);
    const plates=["#6d644f","#998e73","#716d55","#aa9e7f","#a28f69","#897c65"];
    for(let k=0;k<1080;k++){
      const x=w*r(),y=h*r(),scale=2*(.06+r()**3),rx=19*scale,ry=(16+r()*30)*scale;
      const path=new Path2D(),phase=r()*6.28;
      for(let j=0;j<24;j++){
        const a=phase+j*Math.PI/12,d=.79+.16*Math.sin(3*a)+.27*r();
        path.lineTo(rx*d*Math.cos(a),ry*d*Math.sin(a));
      }
      path.closePath();
      // Plane trees shed plates. A thin lip catches light over the dark
      // crevice, and the same split repeats across the cylindrical seam.
      const split=scale>.9&&peel()<.42,drift=rx*(peel()-.5);
      for(let v=y-h;v<h+136;v+=h)for(let u=x-w;u<w+58;u+=w){
        if(u< -58||v< -136)continue;
        g.save();g.translate(u,v);
        g.strokeStyle="#382c2163";g.lineWidth=2*scale;g.stroke(path);
        g.fillStyle=plates[k%plates.length];g.fill(path);
        g.strokeStyle=k%2?"#34291a69":"#ddcd9e94";g.lineWidth=.9*scale;g.stroke(path);
        if(split){
          g.clip(path);g.translate(0,1.6);
          g.strokeStyle="#f0dbad88";g.lineWidth=.89;g.stroke(path);
          g.strokeStyle="#4231229b";g.lineWidth=1.12;g.beginPath();
          g.moveTo(drift,ry*1.31);g.lineTo(drift+rx*.16,ry*.54);
          g.lineTo(drift+rx*.032,ry*.31);g.lineTo(drift*.76,-ry*.15);g.stroke();
        }
        g.restore();
      }
    }
    vellaraBarkGrain(g,w,h,false);
  });
  const veins=canvasTex(512,512,(g,w,h)=>{
    const r=rng32(4802);
    // Same folded blade UVs. The lighter ribs fan out from the stalk
    // and divide into capillaries toward the margins.
    const tint=g.createLinearGradient(0,0,w,0);
    for(const [at,c] of [[0,"#aca87d"],[.37,"#d3dabb"],[.49,"#edf1cd"],
        [.51,"#eeeac5"],[.62,"#dce0bc"],[1,"#bbb889"]])tint.addColorStop(at,c);
    g.fillStyle=tint;g.fillRect(0,0,w,h);
    const vein=(x,y,u,v,w)=>{
      const bend=(v-y)*.26;
      g.lineWidth=w;g.beginPath();g.moveTo(x,y);
      g.quadraticCurveTo((x+u)*.5,y+bend,u,v);g.strokeStyle="#fff8ce";g.stroke();
      for(let k=1;k<=6;k++){
        const t=(k+r()*.56)/7,X=x+(u-x)*t,Y=y+2*t*(1-t)*bend+(v-y)*t*t;
        g.strokeStyle="#fbffd283";g.lineWidth=1.12;
        g.beginPath();g.moveTo(X,Y);g.lineTo(X+(u-x)*.086,Y-17-r()*19);g.stroke();
      }
    };
    for(const sign of [-1,1]){
      for(let j=0;j<10;j++)vein(256,432-32*j+6*r(),256+sign*(140-1.08*j*j),332-36*j+10*r(),3.4-j*.16);
      vein(256,456,256+sign*240,204,8);
      vein(256,456,256+sign*204,424,6);
    }
    g.lineWidth=8.8;g.beginPath();g.moveTo(256,h);g.lineTo(256,12);
    g.strokeStyle="#fff8ce";g.stroke();
    for(let i=0;i<1800;i++){
      g.fillStyle=i%7?"#85834f3a":"#a1612d65";
      g.beginPath();g.ellipse(r()*w,r()*h,.4+r()**4*2,.7+2*r(),r()*3,0,6.29);g.fill();
    }
  });
  const finish=reliefMaps(bark,.27);
  MAT.piazzaBark=std({map:bark,normalMap:finish.n,roughnessMap:finish.r});
  MAT.piazzaVine=std({map:veins,roughness:.8,side:THREE.DoubleSide});
  const plane=loadSurfaceTexture("@@SALVO_ASSET:assets/foliage/plane.webp@@");
  plane.wrapS=plane.wrapT=THREE.ClampToEdgeWrapping;
  const cutout={map:plane,alphaTest:.36,side:THREE.DoubleSide};
  piazzaDepth=new THREE.MeshDepthMaterial({...cutout,depthPacking:THREE.RGBADepthPacking});
  SHARED_MATS.add(piazzaDepth);
  const leaf=MAT.piazzaLeaf=std({...cutout,roughness:.78});
  leaf.color.setRGB(1.54,1.56,2.2);
  // Feed a green-weighted fraction of the light through the back of
  // the leaf. The renderer has already sampled its shadow at this point.
  // Only the distal part flutters. Hold the stem at the woody branch and
  // sample the shared clock in both the shadow and visible material.
  for(const m of [leaf,piazzaDepth]){
    const prior=m.onBeforeCompile;
    m.customProgramCacheKey=()=>'vellara-leaf-'+m.type+WEATHER;
    m.onBeforeCompile=sh=>{
      prior(sh);
      sh.uniforms.vellaraTime=GRASS_T;
      sh.vertexShader='uniform float vellaraTime;\n'+sh.vertexShader.replace('#include <begin_vertex>',`
        #include <begin_vertex>
        float phase=dot(position.xz,vec2(1.35,-.48))-vellaraTime*2.7;
        float flutter=sin(phase)+.53*sin(phase*2.6+position.y*11.);
        transformed+=normal*(.009*uv.y*uv.y*flutter);
      `);
    };
  }
  const surface=leaf.onBeforeCompile;
  leaf.onBeforeCompile=sh=>{
    surface(sh);
    sh.fragmentShader=sh.fragmentShader.replace('#include <lights_physical_pars_fragment>',
      `#include <lights_physical_pars_fragment>
      void piazzaDirect(const in IncidentLight lamp, const in vec3 pos, const in vec3 n,
          const in vec3 viewDir, const in vec3 coatNormal,
          const in PhysicalMaterial mat, inout ReflectedLight energy){
        RE_Direct_Physical(lamp,pos,n,viewDir,coatNormal,mat,energy);
        float through=max(0.,-dot(n,lamp.direction));
        energy.directDiffuse+=mat.diffuseColor*lamp.color*RECIPROCAL_PI*vec3(.45,.52,.21)*through;
      }
      #undef RE_Direct
      #define RE_Direct piazzaDirect
      `);
  };
  for(const mat of ["piazzaBark","piazzaLeaf","piazzaVine"]){
    BK[mat]=new Batch();SHARED_MATS.add(MAT[mat]);
  }
  for(const t of [bark,finish.n,finish.r,veins])SHARED_TEX.add(t);
}

// Sweep connected, tapering rings through each knot. Project the previous
// ring's radial axis onto the new cross section to keep the grain continuous.
function piazzaBranch(path,radii,sides,tint){
  if(sides>=6){
    const curve=new THREE.CatmullRomCurve3(path);
    path=curve.getPoints(2*(path.length-1));
    radii=path.map((_,i)=>i%2?(radii[(i-1)/2]+radii[(i+1)/2])*.5:radii[i/2]);
  }
  const p=[],uv=[],indices=[],t=new THREE.Vector3(),b=t.clone(),a=new THREE.Vector3(1,0,0);
  let distance=0;
  for(let i=0;i<path.length;i++){
    const at=path[i],prev=path[Math.max(0,i-1)];
    distance+=at.distanceTo(prev);
    t.subVectors(path[Math.min(i+1,path.length-1)],prev).normalize();
    if(Math.abs(a.dot(t))>.98)a.set(Math.abs(t.x)<.7?1:0,0,Math.abs(t.x)<.7?0:1);
    b.crossVectors(t,a).normalize();a.crossVectors(b,t);
    for(let j=0;j<=sides;j++){
      const u=j/sides,theta=u*2*Math.PI;
      const radius=radii[i]*(1+.062*Math.sin(3*theta+.7*i)+.052*Math.cos(5*theta+.4*i));
      const knot=at.clone().addScaledVector(a,radius*Math.cos(theta)).addScaledVector(b,radius*Math.sin(theta));
      p.push(knot.x,knot.y,knot.z);uv.push(u,.59*distance);
      if(i&&j){
        const k=i*(sides+1)+j,l=k-sides-1;
        indices.push(l-1,l,k,k,k-1,l-1);
      }
    }
  }
  const g=new THREE.BufferGeometry();
  g.setAttribute("position",new THREE.Float32BufferAttribute(p,3));
  g.setAttribute("uv",new THREE.Float32BufferAttribute(uv,2));
  g.setIndex(indices);g.computeVertexNormals();
  const normal=g.attributes.normal;
  for(let k=0;k<normal.count;k+=sides+1){
    a.fromBufferAttribute(normal,k).add(b.fromBufferAttribute(normal,k+sides)).normalize();
    normal.setXYZ(k,a.x,a.y,a.z);normal.setXYZ(k+sides,a.x,a.y,a.z);
  }
  put("piazzaBark",g,0,0,0,tint,{ao:true});
}

// Shared templates curl around the main vein. The base remains at (0,0,0)
// so every petiole meets a real point on the woody shoot.
const piazzaBlades=[];
function piazzaBlade(i){
  if(piazzaBlades[i])return piazzaBlades[i];
  // Keep the petiole at the shoot and cup the blade along its central vein.
  // Only the drawn outline contributes to the canopy or its shadow.
  const p=[],uv=[],index=[],light=[];
  for(let row=0;row<=3;row++)for(let col=0;col<=2;col++){
    const u=col*.5,v=row/3,edge=col-1,k=3*row+col;
    const x=(u-.492)*(1.23+i*.057);
    p.push(x+.045*(i-1)*v*v,(v-.023)*1.13,
      (i-1)*v*v*.215+edge*v*.076-Math.abs(edge)*(.136-.029*i));
    uv.push(u,v);
    light.push(.76+.31*v+(col===1?.09:0));
    if(row&&col)index.push(k-4,k-3,k, k-4,k,k-1);
  }
  const g=new THREE.BufferGeometry();
  g.setAttribute("position",new THREE.Float32BufferAttribute(p,3));
  g.setAttribute("uv",new THREE.Float32BufferAttribute(uv,2));
  g.userData.hearthLight=light;
  g.setIndex(index);g.computeVertexNormals();
  return piazzaBlades[i]=g;
}
function piazzaVineBlade(){
  if(piazzaBlades[3])return piazzaBlades[3];
  const edge=[[0,0],[-.43,.27],[-.38,.66],[0,1.04],[.38,.66],[.43,.27]];
  const p=[0,.29,.045],uv=[.5,.33],index=[];
  edge.forEach(([u,v],j)=>{
    p.push(u,v,.38*v*v+.12*u*v-.22*u*u);
    uv.push(.5+u*.65,.093+v*.86);
    index.push(0,j+1,(j+1)%edge.length+1);
  });
  const g=new THREE.BufferGeometry();
  g.setAttribute("position",new THREE.Float32BufferAttribute(p,3));
  g.setAttribute("uv",new THREE.Float32BufferAttribute(uv,2));
  g.setIndex(index);g.computeVertexNormals();
  return piazzaBlades[3]=g;
}

function piazzaTree(x,y,z,s){
  const r=rng32(hash3(x,0,z,729)*4294967296);
  piazzaTreeSurfaces();
  const V=(u,h,v)=>new THREE.Vector3(x+u*s,y+h*s,z+v*s);
  const grow=(origin,a,length,rise)=>{
    const tip=origin.clone().addScaledVector(new THREE.Vector3(length*Math.cos(a),rise,length*Math.sin(a)),s);
    // Prune clear of the tiled corners. Keep new growth over the paving
    // outside the roof drip line, including the span of a mature leaf.
    // The central sightline serves both clocks. Fold the terminal growth
    // back into the crown as it nears the edge of this opening.
    const width=Math.abs(tip.x);
    if(width<2.23)tip.x=Math.sign(x)*(1.83+.4*Math.exp((width-2.23)/.4));
    const edge=smooth(Math.max(0,Math.min(1,(Math.abs(tip.x)-3.68)/.46)));
    tip.z+=Math.sign(z)*edge*Math.max(0,3.66-Math.abs(tip.z));
    return tip;
  };
  const trunk=[V(0,0,0),V(.01,.24,.015),V(-.03,.71,.023),V(.014,1.32,.006),
    V(0,1.82,0),V(-.035,2.16,-.02),V(-.02,2.62,.04),V(.015,2.98,.02)];
  piazzaBranch(trunk,[.254,.192,.152,.143,.169,.14,.1,.055],14,"#f2e5d0");
  for(let i=0;i<6;i++){
    const a=i*Math.PI/3+r()*.3;
    piazzaBranch([trunk[2],grow(trunk[1],a,.127,0),grow(trunk[0],a+.18,.249,.086),
      grow(trunk[0],a,.379,.021)],[.054,.073,.049,.022],6,"#d6c7a9");
  }
  const green=["#e2ebdf","#c4d6ee","#f3efd2","#c7eac2","#d4e7eb","#c5bcae"];
  function spray(root,angle,tip){
    const mid=grow(root,angle,.21,-.1+.33*r());
    const end=grow(mid,angle+r()-.5,.18+.24*r(),.105-r()*.58);
    end.y=Math.max(2.93,end.y);
    piazzaBranch([root,mid,end],[.012,.007,.002],3,"#bda782");
    const base=green[Math.floor(r()*green.length)];
    for(let j=0;j<9;j++){
      const a=angle+j*2.4+r()*.42,t=(j+1)*2/9;
      const p=t<1?root.clone().lerp(mid,t):mid.clone().lerp(end,t-1);
      const size=s*(.149+r()*.08)*(j>6?.87:1);
      const tint=tip&&j>6?"#fff7cf":r()<.56?base:green[Math.floor(r()*green.length)];
      put("piazzaLeaf",piazzaBlade(r()*3|0),p.x,p.y,p.z,tint,
        {ry:a,rx:1.07+1.55*r(),rz:r()-.5,sx:size,sy:size,sz:size});
    }
  }
  function crown(path,yaw,count){
    for(let j=0;j<count;j++){
      const k=Math.max(0,path.length-1-Math.floor(j*.68));
      const start=path[k],a=yaw+(j%2?1:-1)*(.39+r()*.96);
      const bend=grow(start,a,.18+.18*r(),-.12+r()*.43);
      const end=grow(bend,a+.64*(r()-.5),.25+.21*r(),.22-r()*.41);
      end.y=Math.max(3.28,end.y);
      piazzaBranch([start,bend,end],[.029,.018,.005],4,"#ebdaba");
      for(let n=0;n<4;n++){
        const p=n?bend.clone().lerp(end,n/3):bend;
        spray(p,a+(n%2?-1:1)*(.53+r()*1.05),n===3);
      }
    }
  }
  // Keep the original leader positions and interior clusters. An extra
  // fork on the southeast tree follows the open space over the fountain.
  if(x>0&&z<0){
    const sweep=[trunk[4],V(-.35,2.18,.13),V(-.88,2.52,.27),V(-1.27,2.8,.32),
      V(-1.52,3.06,.61),V(-1.65,3.24,1.08)];
    piazzaBranch(sweep,[.124,.12,.103,.091,.055,.012],9,"#e2d6b9");
    crown(sweep,Math.PI-.43,5);
  }
  return (base,knee,end,angle)=>{
    const start=trunk[4+Math.round(((base.y-y)/s-1.82)/.38)];
    const shoulder=start.clone().lerp(knee,.46);
    shoulder.y+=.08;
    const limb=[start,shoulder,knee,end];
    piazzaBranch(limb,[.08,.069,.052,.018],7,"#eaddc8");
    crown(limb,angle,4);
  };
}

const groveColors=[
  ["#7d963d","#6a7839","#9dad51","#b2b877","#94a951"], // silvery Vellara olive
  ["#677044","#777d47","#878852","#9a9963","#686e45"], // Kestrel sunlit oak
  ["#486e44","#657c3b","#69924a","#839f5a","#6f9545"]  // Varn riverbank
];
function groveTree(x,y,z,s,far){
  groveSurfaces();
  const r=groveSeed(x,z,far ? RIVIERA_FAR_DRAWS : 6*(4+14*8));
  const plane=MAPID===0&&!far?piazzaTree(x,y,z,s):null;
  const cols=groveColors[MAPID===0?0:MAPID===4?1:2];
  const phase=r()*6.28;
  const width=s*(far?.89+r()*.42:1.06);
  const height=s*(far?.81+r()*.53:1);
  const radius=(far?.16:.14)*s;
  const V=(a,b,c)=>new THREE.Vector3(x+a,y+b,z+c);
  const root=V(0,0,0),fork=V(0,1.82*height,0);
  const top=V(Math.cos(phase)*s*.16,2.82*height,Math.sin(phase)*s*.16);
  if(far)groveLimb(root,top,radius,.062*s,6);
  else if(!plane){
    groveLimb(root,fork,radius,.104*s,9);
    groveLimb(fork,top,.115*s,.05*s,7);
  }
  const limbs=far?5:7;
  const shade=r()>.45?"#666c3f":"#525c35";
  for(let j=0;j<limbs;j++){
    const a=phase+j*2.4+r()*.41,high=j===limbs-1;
    const X=Math.cos(a),Z=Math.sin(a),reach=width*(high?.27:.63+r()*.58);
    const level=(high?3.74:2.7+r()*.66)*height;
    const end=V(reach*X,level,reach*Z);
    if(!far){
      const stem=fork.clone().lerp(top,.06+r()*.68);
      const knee=V(reach*X*.57,level*.80,reach*Z*.57);
      if(plane)plane(stem,knee,end,a);
      else{groveLimb(stem,knee,s*.076,s*.05,5);groveLimb(knee,end,s*.052,s*.016,5);}
    }else if(j<3)groveLimb(fork,end,s*.085,s*.037,4);
    const spread=width*(.77+.29*r());
    const lift=s*(far?1.05:.9);
    for(let k=0;k<(far?5:12);k++){
      const th=a+k*2.4,dx=Math.cos(th),dz=Math.sin(th);
      const depth=spread*(.13+.59*r()),v=(r()-.45)*.98;
      const W=spread*((far?2.12:1.27)+.45*r()),H=lift*((far?1.54:1.1)+r()*.24);
      const color=v<-.18?shade:cols[Math.floor(r()*cols.length)];
      // Cross the interior cards and tilt the outer ones into a light-catching cap.
      groveSpray(far?1:0,end.x+depth*dx,end.y+lift*v,end.z+depth*dz,
        W,H,Math.atan2(dx,dz),-.16-.89*v+(r()-.5)*1.44,(r()-.5)*1.32,color);
    }
  }
}
function tree(x,y,z,s){groveTree(x,y,z,s,false);}
function treeFar(x,z,s,groundY=0){groveTree(x,groundY,z,s,true);}

function cypress(x,z,s,groundY=0){
  groveSurfaces();
  const r=groveSeed(x,z,16*2*8);
  const start=new THREE.Vector3(x,groundY,z),peak=start.clone();
  peak.y+=6.82*s;groveLimb(start,peak,.14*s,.024*s,6);
  const bend=(r()-.5)*.5*s;
  for(let k=0;k<14;k++){
    const t=k/13,y=groundY+(1.36+t*5.81)*s;
    const rad=s*(.26+.55*(1-t**1.7))*Math.min(1,.69+t*3);
    for(let i=0;i<4;i++){
      const a=k*2.4+i*1.57,dx=Math.sin(a),dz=Math.cos(a),d=(.33+.28*r())*rad;
      groveSpray(3,x+bend*t*t+dx*d,y,z+dz*d,rad*1.64,s*(1.58-.51*t),a,-.2,(r()-.5)*.51,
        ["#315235","#486339","#586e41","#3d623c"][Math.floor(r()*4)]);
    }
  }
}

function hedge(b){
  groveSurfaces();
  const along=b.w>=b.d,L=along?b.w:b.d,N=Math.max(2,Math.round(L/1.3));
  const r=groveSeed(b.cx,b.cz,N*7*8);
  box("hedgeHeart",b.w*.9,b.h*.82,b.d*.9,b.cx,b.h*.41,b.cz,"#486236",{tu:.86,ao:true,segH:3});
  const n=Math.ceil(L/.75);
  for(let k=0;k<n;k++){
    const t=((k+.5)/n-.5)*L;
    const x=b.cx+(along?t:0),z=b.cz+(along?0:t);
    for(const sign of [-1,1])for(let j=0;j<3;j++){
      const off=sign*(.56+r()*.08),h=b.h*(.21+j*.31+.044*r());
      const a=(along?0:Math.PI/2)+(sign===1?0:Math.PI);
      groveSpray(2,x+(along?0:off),h,z+(along?off:0),1.21,.96,
        a+(r()-.5)*.41,-.2*j,r()*.65-.32,["#426030","#617e39","#88a255"][j]);
    }
    groveSpray(2,x,b.h*.9,z,1.37,1.32,r()*6.28,-1.4,0,"#81994e");
  }
}

// A continuous apron outside the simulation boundary. Sample the same
// height function at tree roots and at every point on the four shared seams.
function rivieraEase(t){
  t=Math.max(0,Math.min(1,t));return t*t*(3-2*t);
}
function rivieraNoise(x,z,s){
  const i=Math.floor(x),j=Math.floor(z),u=rivieraEase(x-i),v=rivieraEase(z-j);
  return (hash3(i,0,j,s)*(1-u)+hash3(i+1,0,j,s)*u)*(1-v)
       + (hash3(i,0,j+1,s)*(1-u)+hash3(i+1,0,j+1,s)*u)*v;
}
// A limestone escarpment in the two passes seen down Vellara's gate roads.
// Leave the town shelf and the skyline behind the basilica at their old heights.
function vellaraSpur(x,z){
  const d=Math.hypot(x,z);
  if(d<180||d>294)return 0;
  const axis=rivieraEase((Math.abs(z/d)-.73)/.27);
  if(!axis)return 0;
  const warp=rivieraNoise(x/43,z/29,124)-.5;
  const v=(d-227+24*warp)/29;
  const fold=1-Math.abs(2*rivieraNoise(x/15+warp,z/23,773)-1);
  const gully=Math.abs(2*rivieraNoise((x+.17*z)/7,z/14,813)-1);
  return Math.exp(-v*v)*axis*rivieraEase((d-180)/24)*rivieraEase((294-d)/20)
    *(11+13*fold-5*gully);
}
// A sequence of watersheds separated by cuts and saddles. Sampling the same
// field for every face and every tree root keeps the four corners seamless.
function rivieraHeight(x,z){
  if(MAPID===0)return vellaraHeight(x,z)+vellaraSpur(x,z);
  const r=Math.max(Math.abs(x),Math.abs(z))-HALF;
  const river=MAPID===6,seed=991+MAPID*13;
  const rise=rivieraEase(r/44);
  const noise=(scale,offset)=>rivieraNoise(x/scale,z/scale,seed+offset)-.5;
  const swale=noise(61,1),ridge=noise(39,6),detail=noise(14,27);
  // Warp the watershed ridges independently. A higher-frequency, subdued
  // layer breaks the silhouette without turning the summits into needles.
  const crest=(distance,width,shift)=>{
    const t=(r-distance+shift)/width;
    return Math.exp(-t*t);
  };
  const green=crest(69,29,39*swale+14*detail);
  const lower=crest(139,43,42*ridge-20*swale);
  const high=crest(235,55,-48*swale+26*ridge);
  const far=crest(334,53,27*ridge);
  const basin=13*swale+7*ridge+3.6*detail+1.8*noise(6,33);
  const elevation=10+basin+green*(13+9*ridge)+lower*(34+basin)+high*(72+1.98*basin)+far*(99+2.62*basin);
  // Fold and erode the distant limestone. Leave every near root, field
  // boundary and the river abutments on the original height field.
  const wind=rivieraEase((r-99)/114);
  const rock=wind>0 ? 1-Math.abs(2*noise(21,84)+.36*detail) : 0;
  const y=rise*(elevation+wind*(rock*12-6+6*noise(9,85)));
  if(!river)return y;
  const bank=rivieraEase((Math.abs(x)-6)/2);
  const valley=rivieraEase((Math.abs(x)-6)/88);
  const bend=rivieraEase((Math.abs(z)-190)/108);
  const abutment=z<0?19*rivieraEase((Math.abs(x)-34)/27)*rivieraEase(1-Math.abs(z+142)/37):0;
  return y*(valley+(1-valley)*bend)+abutment-1.38*(1-bank);
}

// Cypress rows, copses and field boundaries. The same evergreen cutouts as
// the foreground canopy replace solid pyramids on distant orchard slopes.
function rivieraOrchards(group){
  groveSurfaces();
  const rand=rng32(6124+MAPID),p=[],c=[],normals=[],uv=[],indices=[];
  const river=MAPID===6,town=MAPID===0;
  const farms=town?vellaraFarmLots():null;
  const colors=['#40523e','#586237','#5f6e46','#464f2d','#636f42'].map(lin);
  function tuft(x,y,z,a,w,h,shade,gain,tall){
    const dx=Math.sin(a)*w*.5,dz=Math.cos(a)*w*.5;
    const tilt=.15*w*(rand()-.5);
    // Maintain the planted centre line, atlas and original tilt sequence.
    // A wide shoulder below a pointed leader survives at just a few pixels.
    const evergreen=town&&tall;
    const sections=evergreen?[[0,.68],[.68,1]]:[[0,1]];
    for(const [lo,hi] of sections){
      const start=p.length/3;
      for(const v of [lo,hi])for(const u of [-1,1]){
        const radius=evergreen?(v===1?.075:v===0?.87:1):1;
        p.push(x+u*dx*radius+tilt*v,y+v*h,z+u*dz*radius);
        const k=gain*(.44+.96*v);
        c.push(k*shade.r,k*shade.g,k*shade.b);
        normals.push(.32*u*Math.sin(a),.71+.27*v,.32*u*Math.cos(a));
        uv.push(.75+u*.24,(tall?.008:.508)+v*.484);
      }
      indices.push(start,start+1,start+2,start+2,start+1,start+3);
    }
  }
  for(let j=0;j<(town?86:176);j++){
    const theta=rand()*Math.PI*2,dir=rand()*Math.PI*2;
    const r=HALF+(town?73:27)+rand()*137;
    const tall=j%6===1,ox=r*Math.sin(theta),oz=r*Math.cos(theta);
    const count=tall?14:22;
    for(let k=0;k<count;k++){
      const distance=(k-count*.5)*(tall?3.7:2.1);
      const x=ox+distance*Math.sin(dir)+(rand()-.5)*(tall?.84:12);
      const z=oz+distance*Math.cos(dir)+(rand()-.5)*(tall?.84:12);
      if(Math.max(Math.abs(x),Math.abs(z))<HALF+(town?66:22)||(river&&Math.abs(x)<14))continue;
      const y=rivieraHeight(x,z)-1.32;
      const w=tall?1.6+rand()*.91:5.36+rand()*3.9,h=tall?7+rand()*5:5.37+rand()*3.57;
      const shade=tall?colors[0]:colors[1+(rand()*4|0)];
      const gain=.87+rand()*.49;
      if(farms&&farms.some(b=>Math.abs(b.x-x)<b.w/2+1.1&&Math.abs(b.z-z)<b.d/2+1.1)){
        // Keep later orchard rows in place when a house displaces a tree.
        rand();rand();if(tall)rand(); // one tilt per tuft
        continue;
      }
      const angle=Math.atan2(-z,x);
      tuft(x,y,z,angle,w,h,shade,gain,tall);
      tuft(x,y,z,angle+1.17,.88*w,.96*h,shade,gain*.88,tall);
      if(tall)tuft(x,y+.26*h,z,angle,.68*w,.74*h,shade,gain*1.12,tall);
    }
  }
  const g=new THREE.BufferGeometry();
  for(const [key,array,n] of [["position",p,3],["uv",uv,2],["color",c,3],["normal",normals,3]])
    g.setAttribute(key,new THREE.Float32BufferAttribute(array,n));
  g.setIndex(indices);
  // The distant cards need the same softened highlights as the crowns in
  // town. Otherwise one glossy plane stands in for a whole sunlit orchard.
  const mesh=new THREE.Mesh(g,surfaceMaterial("groveLeaf"));
  mesh.name="Hillside groves";group.add(mesh);
}

// The ridge can be nearly vertical above the gates. A ground-plane UV on
// its own stretches small patches of limestone into full-height stripes.
// Use the existing filtered noise texture along two oblique bedding planes.
// Leave the foreground, the other Riviera districts and their programs alone.
function vellaraHighlands(meadow){
  if(MAT.vellaraRidge)return MAT.vellaraRidge;
  const m=std({map:meadow.map,roughness:1});
  const prior=m.onBeforeCompile,cache=m.customProgramCacheKey;
  m.customProgramCacheKey=()=>cache.call(m)+"|vellara-limestone";
  m.onBeforeCompile=function(sh,renderer){
    prior.call(this,sh,renderer);
    sh.fragmentShader=sh.fragmentShader.replace("#include <map_fragment>",`
      #include <map_fragment>
      vec3 ridge=(-vViewPosition-viewMatrix[3].xyz)*mat3(viewMatrix);
      float heightMask=smoothstep(14.,48.,ridge.y);
      vec3 grain=texture2D(uSkyField,ridge.xz*.018).rgb;
      float rake=ridge.y+dot(ridge.xz,vec2(.116,.197))+5.*(grain.g-.5);
      vec2 bed=vec2(ridge.x+.34*ridge.z,rake);
      vec2 strataUV=vec2(ridge.z-.18*ridge.x,rake);
      vec3 cut=texture2D(uSkyField,bed*vec2(.009,.032)).rgb;
      vec3 ledge=texture2D(uSkyField,strataUV*vec2(.021,.057)+.07*cut.bg).rgb;
      float chalk=smoothstep(.39,.62,.56*cut.r+.29*ledge.b+.15*grain.g);
      float trees=smoothstep(.39,.62,.44*grain.r+.41*cut.b+.15*ledge.g);
      vec3 mineral=mix(vec3(.60,.66,.62),vec3(1.26,1.22,1.15),chalk);
      vec3 scrub=vec3(.22,.37,.29)*(.46+grain.b);
      vec3 pigment=mix(mineral,scrub,trees*(1.-chalk*.58));
      diffuseColor.rgb*=mix(vec3(1.),pigment,heightMask);
    `);
  };
  SHARED_MATS.add(m);
  MAT.vellaraRidge=m;
  return m;
}

function rivieraHills(group){
  if(qLevel>=2)rivieraOrchards(group);
  const town=MAPID===0,river=MAPID===6;
  const N=qLevel>1?(town?224:176):96,M=qLevel>1?(town?70:76):46;
  const pos=[],colors=[],uv=[],idx=[];
  if(!MAT.rivieraMeadow){
    const map=canvasTex(512,512,(c,w,h)=>{
      const rnd=rng32(1752);
      c.fillStyle="#d0d0ca";c.fillRect(0,0,w,h);
      for(let n=0;n<24800;n++){
        const r=n<1600?4.5:1.44;
        c.fillStyle=rnd()<.47?"#4054383f":"#ffffef44";
        const x=rnd()*w,y=rnd()*h;
        c.beginPath();c.ellipse(x,y,r*(.7+rnd()),r*.55,rnd(),0,6.284);c.fill();
      }
    });
    MAT.rivieraMeadow=std({map,roughness:1});
    SHARED_MATS.add(MAT.rivieraMeadow);SHARED_TEX.add(map);
  }
  const olive=lin(town?"#8a9363":river?"#647e68":"#717f46");
  const straw=lin(town?"#c3b67b":river?"#a9b584":"#beaa6d");
  const forest=lin(river?"#485850":"#445744");
  const middle=lin(river?"#43565c":town?"#3f5355":"#4a5960"),far=lin(town?"#415677":"#536776");
  const crag=lin(river?"#8f9083":town?"#938a76":"#a49881");
  const scrub=town&&lin("#304741"),chalk=town&&lin("#beb5a2");
  for(let side=0;side<4;side++){
    const first=pos.length/3;
    for(let j=0;j<=M;j++){
      // Spend samples on the folded ridges, with a single quad spanning
      // the flat strip beneath Old Town's outer buildings.
      const r=town?(j===0?HALF:94+303*(j-1)/(M-1)):HALF+1.46*j+340*(j/M)**2;
      for(let i=0;i<=N;i++){
        const t=i*2/N-1,d=r*(river&&side%2===0?t*(.33+.67*t*t):t);
        const x=[d,r,-d,-r][side],z=[r,-d,-r,d][side],y=rivieraHeight(x,z);
        // Rotate and slightly deform field strips with the underlying folds.
        // Higher ridges cool toward the atmospheric blue of the sky.
        const sample=rivieraNoise(x/19,z/19,99);
        const sx=(x*.94+z*.34+4*sample)/33,sz=(z*.94-x*.34+2*sample)/21;
        const plot=hash3(Math.floor(sx),Math.floor(sz),0,522);
        const f=rivieraNoise(x/32,z/24,913);
        const c=olive.clone().lerp(straw,rivieraEase((.52*f+.48*plot-.19)*1.45));
        c.lerp(forest,rivieraEase((sample-.46)*3.4)*.66);
        c.lerp(middle,rivieraEase((r-HALF-68)/137));
        c.lerp(far,rivieraEase((r-HALF-205)/141));
        const exposed=rivieraEase((y-38+13*sample)/32);
        if(exposed>0){
          const vein=rivieraNoise(x/21+y/6,z/32-x/51,541);
          const fold=rivieraNoise(x/5,z/9,540);
          c.lerp(crag,exposed*rivieraEase((vein+fold*.37-.35)*1.83));
          c.multiplyScalar(1+exposed*(fold*.54-.36));
        }
        if(town&&r>104){
          // Fractured pale beds show through the darker scrub in long,
          // tilted seams. The existing distance fog softens the high belt.
          const rake=y+.116*x+.197*z+sample*6;
          const bluff=rivieraNoise((x+z*.34)/14,rake/6,872);
          const scree=rivieraNoise((z-.18*x)/6,rake/2.8,864);
          const rock=rivieraEase((.61*bluff+.39*scree-.49)*4.2);
          c.lerp(scrub,.28+.48*exposed);
          c.lerp(chalk,rock*(.21+.61*exposed));
          c.multiplyScalar(.64+.47*scree);
        }
        const treeLine=town?1:.57+.43*rivieraEase((r-HALF-12)/24);
        c.multiplyScalar(treeLine*(.82+.32*rivieraNoise(x/9,z/9,225)));
        pos.push(x,y-.018,z);uv.push(x/46,-z/46);colors.push(c.r,c.g,c.b);
        if(j<M&&i<N){
          const a=first+j*(N+1)+i,b=a+N+1;
          idx.push(a,b,a+1,a+1,b,b+1);
        }
      }
    }
  }
  const g=new THREE.BufferGeometry();
  for(const [key,array,n] of [["position",pos,3],["uv",uv,2],["color",colors,3]])
    g.setAttribute(key,new THREE.Float32BufferAttribute(array,n));
  g.setIndex(idx);g.computeVertexNormals();
  const meadow=MAT.rivieraMeadow;
  const mesh=new THREE.Mesh(g,town?vellaraHighlands(meadow):meadow);
  mesh.name="Riviera watershed";group.add(mesh);
}

// Profiled openings use a single closed arch spandrel per bay.
function rivieraSpandrel(f,width,rise,thick,spring,tint){
  const a=width*.5,s=new THREE.Shape();
  s.moveTo(-a,0);s.lineTo(-a,rise+.2);s.lineTo(a,rise+.2);s.lineTo(a,0);
  for(let i=0;i<=16;i++)s.lineTo(a*.89*Math.cos(i*Math.PI/16),rise*Math.sin(i*Math.PI/16));
  s.closePath();
  const g=new THREE.ExtrudeGeometry(s,{depth:thick,bevelEnabled:false});
  fput(MAPID===0?"valeLime":"stone",g,f,0,spring,-thick*.5,tint);
}
// Folded bougainvillea bracts in groups of three along each trailing stem.
let piazzaBloom;
function piazzaCascade(f,u,width,r){
  piazzaTreeSurfaces();
  if(!piazzaBloom){
    // Three paper-thin bracts fold back from the small white flowers.
    // Rounded rims and a dark throat keep the sprays readable from below.
    const p=[],idx=[],light=[];
    for(let k=0;k<3;k++){
      const a=k*2*Math.PI/3,c=Math.cos(a),s=Math.sin(a),base=p.length/3;
      for(const [h,w,depth,fold,shade] of [
        [0,.025,0,0,.42],[.28,.246,.204,.086,.67],[.628,.36,.294,.127,.91],
        [.856,.205,.23,.08,1.15],[1,.006,.14,.002,1.28]]){
        for(const j of [-1,0,1]){
          const x=w*j+.112*h*h,y=h*(1-.041*k);
          p.push(x*c-y*s,y*c+x*s,depth+Math.abs(j)*fold+h*.085*k);
          light.push(shade*(j===0?.8:1));
          const m=p.length/3-1;
          if(j!==-1&&m>=base+3)idx.push(m-4,m-3,m,m-4,m,m-1);
        }
      }
    }
    piazzaBloom=new THREE.BufferGeometry();
    piazzaBloom.setAttribute("position",new THREE.Float32BufferAttribute(p,3));
    piazzaBloom.userData.hearthLight=light;
    piazzaBloom.setIndex(idx);piazzaBloom.computeVertexNormals();
  }
  const blooms=["#a92b5d","#ba3657","#d54373","#a32152","#e95f8c","#82253d"];
  const leaves=["#49591e","#657639","#425822","#6e813f"];
  const point=(t,h,d)=>{
    const [x,z]=fpoint(f,t,d);return new THREE.Vector3(x,h,z);
  };
  const hearts=new THREE.IcosahedronGeometry(.009,0);
  const n=Math.ceil(width*10),phase=6.28*r();
  for(let i=0;i<n;i++){
    const t=u+width*((i+r())/n-.5),splay=r()-.5;
    const depth=.661+.14*r(),sag=.17+.24*r()+.36*Math.max(0,Math.sin(9*t+phase));
    const a=point(t,3.57,.49),b=point(t+splay*.14,3.69+.2*r(),depth),
          c=point(t+splay*.25,3.6-.36*sag,depth+.08),d=point(t+splay*.42,3.64-sag,depth+.12);
    piazzaBranch([a,b,c,d],[.013,.011,.008,.002],3,"#aaa25c");
    // The darker trailing stems grow behind the individual flowers. Reuse
    // the window-box cutouts to fill the shaded heart of each planter.
    if(i%2===0)valeBlossom(f,4+(i%3),t,3.74+.13*r(),depth-.02,.37+.17*r(),sag+.23,
      splay*.81,splay*.44);
    const flowering=r()<.72;
    for(let j=0;j<=12;j++){
      const p=j<4?a.clone().lerp(b,j/4):j<8?b.clone().lerp(c,j/4-1):c.clone().lerp(d,j/4-2);
      const size=.092+.078*r(),yaw=f.yaw+(j%2?-1:1)*(.39+1.26*r());
      put("piazzaVine",piazzaVineBlade(),p.x,p.y,p.z,leaves[r()*4|0],{
        ry:yaw,rx:(j<4?.41:1.31)+r(),rz:r()-.5,sx:size*.8,sy:size,sz:size*.72});
      if(j<3||(!flowering&&j<10))continue;
      const flower=.041+.036*r(),turn=f.yaw+(r()-.5)*1.96;
      put("fabric",piazzaBloom,p.x,p.y,p.z,blooms[r()*blooms.length|0],
        {ry:turn,rx:r()*.81-.19,rz:6.28*r(),sx:flower,sy:flower,sz:flower});
      if(j%3===1)put("plain",hearts,p.x+.016*Math.sin(turn),p.y-.008,p.z+.016*Math.cos(turn),"#fbebaf");
    }
  }
}

function rivieraLoggia(b){
  const s=Math.sign(b.cx);
  const pillars=[-2.75,-.95,.85,2.65].map(z=>s===1?-z:z);
  for(let i=1;i<4;i++){
    const f=face("arch",4.85*s,(pillars[i-1]+pillars[i])*.5,-s,0,1.8);
    rivieraSpandrel(f,1.8,.47,.36,2.58,"#e3d3ba");
    for(let k=0;k<13;k++){
      const a=(k+.5)*Math.PI/13;
      fbox("valeLime",f,.824*Math.cos(a),2.58+.53*Math.sin(a),.2,.161,.14,.055,
        k===6?"#eadbbf":k%2?"#dac6a9":"#cab698",{rz:a-Math.PI/2});
    }
    fbox("valeLime",f,0,3.1,.218,.124,.222,.09,"#f1e3c6");
  }
  for(const z of pillars)for(const y of [.36,.43,2.48,2.555])
    put("valeLime",new THREE.CylinderGeometry(.242,.243,.052,16),4.85*s,y,z,"#c2b298");
  box("valeLime",b.w+.09,.11,b.d+.06,b.cx,3.26,b.cz,"#b8aa8e");
  box("wood",b.w+.15,.07,b.d+.12,b.cx,3.46,b.cz,"#715440");
  // Each bracket hooks over the stone cornice. The plants hang only over
  // the outside of the arch faces, never through the walkable arcade.
  const ledge=face("loggia",4.85*s,0,-s,0,5.4),r=rng32(2042+s);
  const planters=s<0?[[1.73,1.58],[-.57,1.01],[-2.21,.69]]:[[1.92,1.24],[-1.23,1.66]];
  for(const [u,w] of planters){
    for(const sign of [-1,1]){
      const v=u+sign*w*.39;
      fbox("metal",ledge,v,3.347,.359,.042,.044,.529,"#493a2b");
      fbox("metal",ledge,v,3.243,.36,.034,.04,.364,"#483d2f",{rx:-.48});
    }
    fbox("valeLime",ledge,u,3.458,.481,w,.201,.233,"#b56845",{tu:.65});
    fbox("valeLime",ledge,u,3.546,.481,w+.045,.053,.271,"#d98f65",{tu:.55});
    fbox("plain",ledge,u,3.577,.487,w-.018,.016,.191,"#392814");
    piazzaCascade(ledge,u,w,r);
  }
}

// A visible, unreachable landmark above the western arcade. The belfries
// flank the dome on the city-facing axis so one cannot silhouette the other
// along the main street. Their open recesses remain hollow at oblique angles.
function rivieraBasilica(x,z){
  const tau=Math.PI*2,cream="#dfcfb2",stone="#cbb295",flint="#827868";
  const gold="#b48d57",iron="#3d3930",oxide="#365c58",lead="#67998b";
  const random=rng32(478201);
  freightMaterial("patinatedCopper",512,512,(g,w,h)=>{
    // Standing seams, variable sheet age, streaks from water running down
    // the plates. All surfaces share these repeatable sheets.
    g.fillStyle="#446761";g.fillRect(0,0,w,h);
    const oxide=rng32(18951);
    for(let sy=0;sy<h;sy+=128)for(let sx=0;sx<w;sx+=64){
      const k=random()*22;
      g.fillStyle=rgba(47+k,79+k*1.5,81+k*1.3);
      g.fillRect(sx+2,sy+2,60,124);
      for(let j=0;j<22;j++){
        g.fillStyle=j%3?"#8fb8ab2b":"#1a23291f";
        g.fillRect(sx+random()*62,sy+6,2+random()*8,random()*116);
      }
      // Verdigris follows the folded edges and collects at the lower seam.
      for(let j=0;j<130;j++){
        const x=sx+32+(j%2?1:-1)*30*(1-oxide()**3);
        g.fillStyle=j%4?"#b2ddbd40":"#422d226f";
        g.fillRect(x,sy+124-120*oxide()**2,1+oxide(),1+oxide()*4);
      }
      g.fillStyle="#97cabe80";g.fillRect(sx,sy+2,2.2,124);
      g.fillStyle="#1b292eb0";g.fillRect(sx+62,sy,1.86,128);g.fillRect(sx,sy,64,2.5);
    }
  },.061,.23,.62);
  const round=(u,v,y,r,h,top,c,m="stone",steps=28)=>{
    const g=new THREE.CylinderGeometry(top,r,h,steps);
    put(m,g,u,y,v,c);
  };
  const ring=(r,h,y,col,mat="stone",top=r)=>round(x,z,y,r,h,top,col,mat,40);
  const sphere=(u,y,v,r,c)=>put("metal",new THREE.SphereGeometry(r,12,8),u,y,v,c);
  const point=(u,v,r,y,a)=>new THREE.Vector3(u+r*Math.sin(a),y,v+r*Math.cos(a));
  function cap(u,v,start,section,flutes,trim){
    const g=new THREE.LatheGeometry(section.map(([r,y])=>new THREE.Vector2(r,y)),flutes*3);
    const uv=g.attributes.uv;
    for(let k=0;k<uv.count;k++)uv.setXY(k,uv.getX(k)*flutes*.5,uv.getY(k)*2);
    put("patinatedCopper",g,u,start,v,"#e1edee");
    for(let j=0;j<flutes;j++){
      const a=tau*j/flutes;
      for(let i=1;i<section.length;i++){
        const [r,y]=section[i-1],[s,h]=section[i];
        seg("stone",point(u,v,r+trim*.22,start+y,a),point(u,v,s+trim*.22,start+h,a),
          trim,j%2?lead:"#8caf9d");
      }
    }
  }
  function finial(u,v,y,s){
    round(u,v,y+.21*s,.19*s,.42*s,.107*s,iron,"metal",10);
    sphere(u,y+.412*s,v,.211*s,gold);
    round(u,v,y+.94*s,.055*s,1.18*s,.035*s,iron,"metal",8);
    box("metal",.69*s,.083*s,.098*s,u,y+1.19*s,v,iron,{ry:-.93});
  }
  box("plaster",15,13,21,x,6.5,z,cream,{tu:3});
  box("plaster",22,11,10,x,5.5,z,cream,{tu:3});
  gableRoof(x-7.5,x+7.5,z-10.5,z+10.5,13,false,2.2,.35,cream);
  ring(6.65,5.7,16,stone);ring(7,.3,14.8,flint);
  ring(7.1,.46,18.8,cream);ring(6.98,.24,19.12,oxide,"metal");
  for(let i=0;i<16;i++){
    const a=tau*i/16,dx=Math.cos(a),dz=Math.sin(a);
    const f=face("bay",x+dx*6.64,z+dz*6.64,dx,dz,2.6);
    fbox("plain",f,0,16.49,0,1.04,2.23,.13,"#413f38");
    fput("plain",new THREE.CircleGeometry(.52,12),f,0,17.56,.071,"#413f38");
    fbox("stone",f,0,16.72,.082,.08,2.6,.06,cream);
    for(const u of [-.9,.9])fput("stone",new THREE.CylinderGeometry(.156,.19,3.62,8),f,u,16.72,.02,cream);
    fbox("stone",f,0,18.44,.051,2.56,.23,.35,cream);
    fbox("stone",f,0,15.31,.051,1.36,.24,.47,cream);
  }
  const shell=[];
  for(let i=0;i<=10;i++){
    const t=i*.138;
    shell.push([6.88*Math.cos(t),8.35*Math.sin(t)]);
  }
  cap(x,z,19.18,shell,16,.153);
  ring(1.67,.29,27.44,cream);ring(1.426,.29,27.62,flint);
  ring(.88,2.37,28.64,"#51463e","plain");
  for(let j=0;j<10;j++)round(x+1.25*Math.sin(j*tau/10),z+1.25*Math.cos(j*tau/10),
    28.67,.167,2.38,.139,cream,"stone",8);
  ring(1.58,.23,29.9,cream);
  cap(x,z,29.99,[[1.38,0],[1.26,.49],[.75,.89],[.39,1.12],[.23,1.56]],10,.073);
  finial(x,z,31.52,1.18);

  const profile=[[1.82,0],[1.62,.32],[1.52,.8],[1.38,1.14],[.97,1.57],[.61,1.69],[.4,2.25],[.25,2.4]];
  const bell=new THREE.LatheGeometry([[.61,0],[.64,.078],[.49,.21],[.32,.78],[.274,.87],[.038,.93]]
    .map(([r,y])=>new THREE.Vector2(r,y)),16);
  for(const s of [-1,1]){
    const X=x+6.31+s*5.38,Z=z-4.52+s*7.61;
    box("plaster",3.35,18,3.35,X,9,Z,"#d6bb95",{tu:2});
    for(const y of [15,17.94,21.72]){
      box("stone",3.81,.19,3.81,X,y-.194,Z,flint);
      box("stone",3.99,.26,3.99,X,y,Z,cream);
    }
    for(const u of [-1.33,1.33])for(const v of [-1.33,1.33]){
      box("stone",.82,3.64,.82,X+u,19.8,Z+v,stone);
      box("stone",.93,.194,.93,X+u,19.94,Z+v,cream);
      box("stone",.94,.298,.94,X+u,18.24,Z+v,cream);
      round(X+u,Z+v,22.13,.185,.59,.143,cream,"stone",8);
      sphere(X+u,22.47,Z+v,.158,cream);
    }
    for(const f of facesOf({x0:X-1.55,x1:X+1.55,z0:Z-1.55,z1:Z+1.55})){
      rivieraSpandrel(f,2.15,1.07,.36,19.92,stone);
      fbox("stone",f,0,21.352,0,3.41,.33,.41,cream);
      fbox("plain",f,0,16.59,.126,.58,1.36,.085,iron);
      for(const u of [-1.31,1.31])fput("stone",new THREE.CylinderGeometry(.13,.15,3.256,8),f,u,19.76,.236,cream);
      for(let k=0;k<9;k++){
        const a=(k+.5)*Math.PI/9;
        fbox("stone",f,1.05*Math.cos(a),19.92+1.119*Math.sin(a),.196,.188,.386,.169,
          k%2?cream:stone,{rz:a});
      }
    }
    box("wood",.346,.36,3.13,X,20.729,Z,"#574432");
    round(X,Z,20.341,.077,.56,.09,iron,"metal",8);
    put("metal",bell,X,19.141,Z,"#574634");
    round(X,Z,19.143,.041,.43,.041,iron,"metal",6);
    sphere(X,18.938,Z,.125,iron);
    cap(X,Z,21.81,profile,12,.067);
    finial(X,Z,24.2,.93);
  }
}

function rivieraAqueduct(){
  const z=-142;
  for(let i=-3;i<=3;i++){
    const f=face("arch",i*18,z,0,1,18);
    rivieraSpandrel(f,18,8,4.1,8.1,"#c7b799");
    for(let k=0;k<15;k++){
      const a=(k+.5)*Math.PI/15;
      fbox("stone",f,8.4*Math.cos(a),8.1+8.4*Math.sin(a),2.1,.817,1.78,.36,k%2?"#dcc9a5":"#caba9d",{rz:a});
    }
  }
  for(let i=-4;i<4;i++){
    const x=(i+.5)*18;
    box("stone",2.01,10,4.1,x,3.1,z,"#b7aa93",{tu:2});
    box("stone",2.8,.56,4.94,x,7.88,z,"#ddcdb1");
    box("stone",2.84,3.82,5.04,x,.1,z,"#837863",{tu:1.8});
  }
  box("stone",126,1.28,4.1,0,16.92,z,"#c7b799",{tu:2});
  box("stone",126,.37,4.7,0,17.68,z,"#a69982");
  box("stone",126,.84,4.15,0,18.27,z,"#d5c4af");
}

// Stone piers, arches and foliage never enter the collision definition.
// Keep the river channel open, including through the far tree belt.
function rivieraValleyHorizon() {
  for (let side = 0; side < 4; side++) {
    for (let t = -HALF - 12; t <= HALF + 12; t += 7.5) {
      for (let row = 0; row < 2; row++) {
        const off = HALF + 4 + row * 8 + RND() * 3, al = t + RND() * 3;
        const x = side === 0 ? -off : side === 1 ? off : al;
        const z = side === 2 ? -off : side === 3 ? off : al;
        const scale = 1.4 + RND() * 0.8;
        if (MAPID === 6 && Math.abs(x) <= 9) rivieraAdvance(RIVIERA_FAR_DRAWS);
        else treeFar(x, z, scale, rivieraHeight(x, z) - .25);
      }
    }
  }
  // Original 16 ellipsoids each sampled angle, radius, tint and three scales.
  rivieraAdvance(16 * 6);
  if (MAPID === 6) rivieraAqueduct();
}

// Small silhouettes beyond the playable walls. Work in ridge coordinates
// and derive the base height at the roof pitch, including the uphill edge.
function vellaraRooftop(cx,cz,w,d,y,rise,along,lot,style){
  if(qLevel<1)return;
  const rng=rng32(37203+lot*139);
  const length=along?w:d,half=(along?d:w)*.5;
  const at=(u,h,v)=>new THREE.Vector3(cx+(along?u:v),y+h,cz+(along?v:u));
  const rod=(a,b,r,color)=>seg("metal",a,b,r,color);
  const oxide="#5a4c42",clay="#a25235",ridge=rise+.025;
  seg("stone",at(-length/2-.21,ridge,0),at(length/2+.21,ridge,0),.15,clay);
  if(rng()>.81)return;
  const u=(rng()-.5)*(length-1.9),v=half*(.23+rng()*.38)*(rng()>.5?1:-1);
  const pitch=rise/half;
  const base=rise-pitch*(Math.abs(v)+.41)-.075;
  const [x,z]=along?[cx+u,cz+v]:[cx+v,cz+u];
  const top=Math.max(base+1.04,rise+.07+rng()*.84);
  const soot=mixHex(style.wall,"#564638",.4);
  box("plaster",.64,top-base,.68,x,y+(base+top)*.5,z,style.wall,{tu:1.31});
  box("stone",.71,.094,.74,x,y+top-.11,z,soot);
  box("plain",.52,.249,.56,x,y+top+.121,z,"#42332a");
  for(const dx of [-.255,.255])for(const dz of [-.274,.274])
    box("stone",.125,.28,.133,x+dx,y+top+.116,z+dz,style.cornice);
  box("stone",.833,.099,.87,x,y+top+.287,z,clay);
  if(qLevel<2||rng()>.35)return;
  // Flush straps tie the mast to the rear of the flue.
  const a=u+.352,b=top+1.36+rng()*.98;
  const tip=at(a,b,v),silver="#8f8376";
  rod(at(a,base+.33,v),tip,.052,oxide);
  const skew=rng()*.55-.27;
  rod(at(a-1,b,v-skew),at(a+1,b,v+skew),.032,oxide);
  for(let i=-4;i<=4;i++){
    const t=i*.229,l=.56+t*.19;
    rod(at(a+t,b,v+t*skew-l),at(a+t,b,v+t*skew+l),.025,silver);
  }
  rod(at(a,b-.73,v),at(a+.69,b,v+.69*skew),.024,oxide);
}

// The first ring beyond the town wall can be seen from both clock galleries.
// Reuse three small profiles across the skyline, in the street material batches.
function vellaraSkylineJoinery() {
  const blades=vellaraLouvres(.74,1.18,12,.032);
  // At distance the split between two raised and fielded leaves matters
  // more than individual slats. Keep the centre joint in relief.
  const leaves=new THREE.PlaneGeometry(.8,1.3,6,3);
  const {position:p}=leaves.attributes;
  const tone=leaves.userData.hearthLight=new Float32Array(p.count);
  for(let i=0;i<p.count;i++){
    const col=i%7,row=Math.floor(i/7);
    const high=col!==0&&col!==3&&col!==6;
    p.setXYZ(i,[-.4,-.357,-.039,0,.039,.357,.4][col],[.65,.56,-.57,-.65][row],
      high&&(row===1||row===2)?.041:0);
    tone[i]=(high?1.07:.36)*(row===0?.58:row===3?.77:1);
  }
  leaves.computeVertexNormals();
  // Closed front, top and sloped underside of a projecting limestone sill.
  const sill=new THREE.PlaneGeometry(.956,.071,2,3);
  const ledge=sill.attributes.position;
  for(let i=0;i<ledge.count;i++){
    const row=Math.floor(i/3);
    ledge.setY(i,[0,-.008,-.054,-.071][row]);
    ledge.setZ(i,[0,.146,.146,0][row]);
  }
  sill.computeVertexNormals();
  return function(f,u,y,tint,style){
    const [x,z]=fpoint(f,u,0);
    const near=Math.hypot(Math.max(0,Math.abs(x)-HALF),Math.max(0,Math.abs(z)-HALF))<18;
    const paint=mixHex(tint,style.shutter,.51+.17*hash3(x,y,z,962));
    // Keep the recessed backing and its shadow. Raised joinery conceals it
    // except for the thin reveal along the sides.
    fbox("plain",f,u,y,.02,.8,1.3,.03,tint);
    if(near){
      const edge=mixHex(paint,style.cornice,.18);
      fput("valeTimber",blades,f,u,y,.039,paint);
      for(const s of [-1,1]){
        fbox("valeTimber",f,u+s*.384,y,.056,.032,1.3,.052,edge);
        fbox("valeTimber",f,u,y+s*.621,.056,.738,.062,.052,edge);
      }
      fbox("valeTimber",f,u,y,.08,.036,1.18,.027,edge);
    }else fput("valeTimber",leaves,f,u,y,.036,paint);
    fput("stone",sill,f,u,y-.65,0,style.stone);
  };
}

// The gate streets look across the perimeter roofs at the *ends* of the
// houses behind them. Fit the visible storeys downwards from the cornice.
// A ground-up course would put the top sill behind the nearer roof ridge.
function vellaraStreetEnd(f,h,rise,style,shutter){
  const stone=style.stone,shade=mixHex(style.wall,"#584333",.51);
  const count=Math.round(f.W/2.2),pitch=f.W/count;
  for(let floor=0;floor<(qLevel>=2?2:1);floor++){
    const y=h-1.35-3.1*floor;
    for(let i=0;i<count;i++){
      const u=(i+.5)*pitch-f.W*.5;
      const fade=hash3(f.cx+u,y,f.cz,173);
      const tint=mixHex("#292823",style.shutter,.23+.72*fade);
      shutter(f,u,y,tint,style);
      // Projecting stone heads and jambs stand proud of the folded blades.
      // The existing four-course sill returns to the plaster underneath.
      for(const side of [-1,1])
        fbox("vellaraStone",f,u+side*.441,y,.046,.082,1.30,.106,stone);
      fbox("vellaraStone",f,u,y+.712,.058,1.052,.124,.129,style.cornice);
    }
  }

  // A continuous stringcourse turns the corner onto the original facade.
  const y=h-(rise?.276:.219);
  fbox("vellaraStone",f,0,y,.056,f.W+.21,.134,.123,style.cornice);
  for(const side of [-1,1])
    fbox("vellaraStone",f,side*(f.W*.5+.048),y,-.285,.114,.134,.56,style.cornice);
  fbox("valeTimber",f,0,y-.091,.013,f.W,.051,.043,shade);
  if(!rise)return;

  // Match gableRoof's .35 m tile overhang and .21 m projection beyond
  // the wall. Both returns tuck under the slope, below the existing crest.
  const slope=2*rise/f.W;
  function rake(mat,height,depth,offset,drop,tint){
    // A centre subdivision keeps the ridge mitre closed at any pitch.
    const g=new THREE.BoxGeometry(f.W+.7,height,depth,2);
    const {position:p,uv,normal}=g.attributes;
    for(let i=0;i<p.count;i++){
      const x=p.getX(i),y=p.getY(i);
      if(!normal.getX(i))uv.setXY(i,x*Math.hypot(1,slope),normal.getY(i)?p.getZ(i):y);
      p.setY(i,y-Math.abs(x)*slope);
    }
    g.computeVertexNormals();
    fput(mat,g,f,0,h+rise-drop-height*.5,offset,tint);
  }
  rake("valeTimber",.16,.20,.091,.013,"#66422f");
  rake("plain",.066,.036,.192,.003,"#b76743");

  // Match the inhabited houses' attic oculi. The recessed mouth is dark
  // behind five individually pitched blades fitted to the circular reveal.
  const vent=h+.379*rise;
  fput("vellaraStone",new THREE.TorusGeometry(.293,.067,6,20),f,0,vent,.049,stone);
  fput("plain",new THREE.CircleGeometry(.277,20),f,0,vent,.021,"#292326");
  for(let i=-2;i<=2;i++){
    const dy=i*.082;
    fbox("valeTimber",f,0,vent+dy,.062,2*Math.sqrt(.066-dy*dy),.043,.068,"#645047",{rx:.35});
  }
}

function vellaraSkylineBlocks(shutter){
  const ends=[];
  for (let k = 0; k < 110; k++) {
    const a = RND() * Math.PI * 2, r = 44 + RND() * 50;
    const cx = Math.cos(a) * r, cz = Math.sin(a) * r;
    if (Math.abs(cx) < 40 && Math.abs(cz) < 40) continue;
    const w = 5 + RND() * 7, d = 5 + RND() * 7, h = 5 + RND() * 8 + (r - 44) * .08;
    const style = makeStyle();
    const lot = {x0: cx - w / 2, x1: cx + w / 2, z0: cz - d / 2, z1: cz + d / 2};
    // Omit lots crossing the basilica courtyard but always sample their
    // shutters and roof direction so the rest of the city stays put.
    const clear = Math.hypot(cx + 62, cz - 44) >= 15;
    if (clear) box("plaster", w, h, d, cx, h / 2, cz, style.wall, {tu: 3});
    const faces=facesOf(lot);
    const f = faces.find(f => f.nx * -cx + f.nz * -cz > .3 * r);
    if (f) for (let floor = 0; floor < Math.floor(h / 3.1); floor++) {
      for (let u = -f.W / 2 + 1.2; u < f.W / 2 - .8; u += 2.2) {
        const tint = RND() < .5 ? "#3b3f40" : style.shutter;
        if (clear) shutter(f,u,floor*3.1+1.6,tint,style);
      }
    }
    // The roof lottery includes omitted lots. Only pitched roofs draw a ridge direction.
    const pitched=RND()<.65,along=pitched&&RND()<.5;
    if(!clear)continue;
    const rise=pitched?Math.min(w,d)*.27:0;
    if (pitched) {
      gableRoof(lot.x0,lot.x1,lot.z0,lot.z1,h,along,rise,.35,style.wall);
      vellaraRooftop(cx,cz,w,d,h,rise,along,k,style);
    } else {
      box("stone", w + .3, .25, d + .3, cx, h, cz, style.cornice, {tu: 2});
    }
    // Only tall, near houses whose X wall already has shutters and whose
    // Z wall is an exposed end. Leave the bake cut (HALF+10) plus room
    // for the maximum roof overhang. These details have no structural ID.
    const setback=Math.max(lot.x0,-lot.x1,lot.z0,-lot.z1)-HALF;
    if(f?.nx&&!along&&h>=12&&setback>=10.5&&setback<18)
      ends.push({lot,f:faces.find(side=>side.nz===(cz<0?1:-1)),h,rise,style});
  }
  // Some blocks share a party wall. Keep the sills and attic vent out
  // of a higher neighbour, whichever of the two was generated first.
  return ends.filter(({lot,f,h})=>!ends.some(b=>b.lot!==lot&&b.h>=h&&
    b.lot.x0<lot.x1&&b.lot.x1>lot.x0&&b.lot.z0<f.cz&&b.lot.z1>f.cz));
}

function rivieraTownHorizon() {
  const shutter=vellaraSkylineJoinery();
  for(const {f,h,rise,style} of vellaraSkylineBlocks(shutter))
    vellaraStreetEnd(f,h,rise,style,shutter);
  rivieraBasilica(-62, 44);
  if(qLevel>=2)vellaraHillFarms();
  for (let k = 0; k < 46; k++) {
    const a = RND() * Math.PI * 2, r = 46 + RND() * 60;
    const x = Math.cos(a) * r, z = Math.sin(a) * r;
    if (Math.abs(x) > 40 || Math.abs(z) > 40) {
      const scale = .9 + RND() * .7;
      if (Math.hypot(x + 62, z - 44) < 13) rivieraAdvance(16 * 2 * 8);
      else cypress(x, z, scale, rivieraHeight(x, z) - .18);
    }
  }
  // Original 18 cones each sampled angle, radius, height, width and tint.
  rivieraAdvance(18 * 5);
}

// Work in contour coordinates. Each holding has a principal house and
// shallower wings on other levels. The nearest sites are well beyond the
// cathedral and the native map edge. Neither pass consumes the scene RNG.
function vellaraFarmLots(){
  const rand=rng32(5036),lots=[];
  for(let i=0;i<24;i++){
    const angle=(i+(rand()-.5)*.57)*Math.PI/12;
    const dx=Math.sin(angle),dz=Math.cos(angle);
    const alongX=Math.abs(dz)>Math.abs(dx),sign=Math.sign(alongX?dz:dx);
    const radius=Math.max(146+rand()*32,130/Math.max(Math.abs(dx),Math.abs(dz)));
    const cx=dx*radius,cz=dz*radius;
    const side=rand()<.5?1:-1;
    const pads=[[0,0],[side*10,-7],[-side*8,10],[side*6,14],[-side*17,-4]];
    const count=2+Math.floor(rand()*4);
    for(let j=0;j<count;j++){
      const u=pads[j][0]+3*(rand()-.5),v=sign*(pads[j][1]+5*(rand()-.5));
      const x=cx+(alongX?u:v),z=cz+(alongX?v:u);
      const span=j===0?8+rand()*3:4.6+rand()*4.4;
      const depth=4.2+rand()*3.8,w=alongX?span:depth,d=alongX?depth:span;
      if(lots.some(b=>Math.abs(b.x-x)<(w+b.w)*.5+.86&&Math.abs(b.z-z)<(d+b.d)*.5+.86))continue;
      const y=rivieraHeight(x,z),corners=[];
      for(const a of [-.5,.5])for(const b of [-.5,.5])corners.push(rivieraHeight(x+a*w,z+b*d));
      const high=Math.max(...corners),low=Math.min(...corners);
      if(y<14||high-low>8)continue;
      const floors=j===0?2+(i%5===1?1:0):1+(rand()>.77?1:0);
      const top=Math.max(y,high-.75)+floors*2.83+.46+rand()*.7;
      const ridge=rand()<.68?alongX:!alongX;
      const rise=(ridge?d:w)*(.142+.095*rand());
      lots.push({x,z,w,d,top,bottom:low-4,alongX,sign,floors,ridge,rise,principal:j===0});
    }
  }
  return lots;
}

function vellaraHillFarms(){
  const lots=vellaraFarmLots(),rand=rng32(81034);
  const walls=["#c7ac7f","#ddd1b3","#b3a897","#b07a59","#e8c296","#ba9074"];
  const tiles=["#e7b493","#c79878","#fff0e1","#b99076"];
  const choose=colors=>colors[Math.floor(rand()*colors.length)];
  for(const b of lots){
    const {x,z,w,d,top,bottom,alongX,sign,floors,ridge,rise}=b;
    const wall=choose(walls),cornice=mixHex(wall,"#3c312a",.48);
    box("plaster",w,top-bottom,d,x,(top+bottom)*.5,z,wall,{tu:3});
    box("stone",w+.24,.24,d+.24,x,top-.1,z,cornice,{tu:2});
    gableRoof(x-w/2,x+w/2,z-d/2,z+d/2,top,ridge,rise,.38,wall,"roof",choose(tiles));
    // The chimney meets the high flank of the roof below its ridge.
    if(b.principal||rand()>.52){
      const offset=(rand()<.5?-1:1)*.27*(ridge?w:d);
      const X=x+(ridge?offset:0),Z=z+(ridge?0:offset),h=rise+.53+rand()*.78;
      box("plaster",.69,h,.69,X,top+h/2,Z,wall);
      box("stone",.895,.27,.895,X,top+h,Z,"#784632");
    }
    const front=face("farm",x-(alongX?0:sign*w/2),z-(alongX?sign*d/2:0),
      alongX?0:-sign,alongX?-sign:0,alongX?w:d);
    const bays=Math.max(2,Math.floor(front.W/(1.94+rand()*.95)));
    const shutter=choose(["#4c5146","#443834","#604b40"]);
    for(let row=0;row<floors;row++)for(let j=0;j<bays;j++){
      const u=front.W*((j+.5)/bays-.5),y=top-1.57-2.83*row;
      if(row===floors-1&&j===0){
        fbox("plain",front,u,y-.52,.04,Math.min(1.94,front.W/bays-.31),2.32,.14,"#403933");
      }else{
        const open=rand()>.58;
        fbox("plain",front,u,y,.04,open ? .78 : 1.16,1.33,.14,open?"#262625":shutter);
        if(open&&b.principal)for(const s of [-1,1])
          fbox("plain",front,u+s*.61,y,.073,.33,1.38,.16,shutter);
      }
    }
    if(!b.principal)continue;
    // Cypresses break the eaves at the ends of lanes. Use the existing
    // leaf atlas with crossed, tapering crowns, rooted on the same slope.
    for(const side of [-1,1]){
      const count=1+Math.floor(rand()*4);
      for(let n=0;n<count;n++){
        const [X,Z]=fpoint(front,side*(front.W/2+1.9+n*2.53),rand()*4-1);
        if(lots.some(l=>Math.abs(l.x-X)<l.w/2+1.1&&Math.abs(l.z-Z)<l.d/2+1.1))continue;
        const Y=rivieraHeight(X,Z)-.84,h=6.3+rand()*6.7;
        const tint=choose(["#2c483a","#435039","#4e613d"]);
        for(let i=0;i<3;i++){
          const a=i*Math.PI/3+rand()*.15;
          groveSpray(3,X,Y+h*.42,Z,2.28,h*.99,a,0,0,tint);
          groveSpray(3,X,Y+h*.78,Z,1.26,h*.64,a+.38,0,0,tint);
        }
      }
    }
  }
}
