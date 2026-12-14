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
let groveDepth=null, hedgeDepth=null;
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
  MAT.groveLeaf=std({...cutout,roughness:.86});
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
function groveLimb(a,b,r0,r1,n){
  const axis=b.clone().sub(a);
  const g=new THREE.CylinderGeometry(r1,r0,axis.length()+r1*.8,n,1,true);
  DUMMY.position.copy(a).lerp(b,.5);
  DUMMY.quaternion.setFromUnitVectors(_v.set(0,1,0),axis.normalize());
  DUMMY.scale.set(1,1,1);DUMMY.updateMatrix();
  BK.groveBark.add(g,DUMMY.matrix,"#dbc7aa",true);
}
const groveColors=[
  ["#7d963d","#6a7839","#9dad51","#b2b877","#94a951"], // silvery Vellara olive
  ["#677044","#777d47","#878852","#9a9963","#686e45"], // Kestrel sunlit oak
  ["#486e44","#657c3b","#69924a","#839f5a","#6f9545"]  // Varn riverbank
];
function groveTree(x,y,z,s,far){
  groveSurfaces();
  const r=groveSeed(x,z,far ? RIVIERA_FAR_DRAWS : 6*(4+14*8));
  const cols=groveColors[MAPID===0?0:MAPID===4?1:2];
  const phase=r()*6.28;
  const width=s*(far?.89+r()*.42:1.06);
  const height=s*(far?.81+r()*.53:1);
  const radius=(far?.16:.14)*s;
  const V=(a,b,c)=>new THREE.Vector3(x+a,y+b,z+c);
  const root=V(0,0,0),fork=V(0,1.82*height,0);
  const top=V(Math.cos(phase)*s*.16,2.82*height,Math.sin(phase)*s*.16);
  if(far)groveLimb(root,top,radius,.062*s,6);
  else{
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
      groveLimb(stem,knee,s*.076,s*.05,5);groveLimb(knee,end,s*.052,s*.016,5);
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
// A sequence of watersheds separated by cuts and saddles. Sampling the same
// field for every face and every tree root keeps the four corners seamless.
function rivieraHeight(x,z){
  const r=Math.max(Math.abs(x),Math.abs(z))-HALF;
  const town=MAPID===0,river=MAPID===6,seed=991+MAPID*13;
  const rise=rivieraEase((r-(town?62:0))/(town?36:44));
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
  const colors=['#40523e','#586237','#5f6e46','#464f2d','#636f42'].map(lin);
  function tuft(x,y,z,a,w,h,shade,gain,tall){
    const base=p.length/3,dx=Math.sin(a)*w*.5,dz=Math.cos(a)*w*.5;
    const tilt=.15*w*(rand()-.5);
    for(const v of [0,1])for(const u of [-1,1]){
      p.push(x+u*dx+tilt*v,y+v*h,z+u*dz);
      const k=gain*(v?1.4:.44);
      c.push(k*shade.r,k*shade.g,k*shade.b);
      normals.push(.32*u*Math.sin(a),.71+.27*v,.32*u*Math.cos(a));
      uv.push(.75+u*.24,(tall?.008:.508)+v*.484);
    }
    indices.push(base,base+1,base+2,base+2,base+1,base+3);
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
  const mesh=new THREE.Mesh(g,MAT.groveLeaf);mesh.name="Hillside groves";group.add(mesh);
}

function rivieraHills(group){
  if(qLevel>=2)rivieraOrchards(group);
  const town=MAPID===0,river=MAPID===6;
  const N=qLevel>1?(town?152:176):96,M=qLevel>1?76:46;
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
  const middle=lin(river?"#43565c":"#4a5960"),far=lin("#536776");
  const crag=lin(river?"#8f9083":"#a49881");
  for(let side=0;side<4;side++){
    const first=pos.length/3;
    for(let j=0;j<=M;j++){
      const r=HALF+1.46*j+(town?250:340)*(j/M)**2;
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
  const mesh=new THREE.Mesh(g,MAT.rivieraMeadow);mesh.name="Riviera watershed";group.add(mesh);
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
    for(let i=0;i<w*3;i++){
      const x=u+.77*w*(r()-.5);
      fput("foliage",new THREE.PlaneGeometry(.53,.515),ledge,x,3.621,.484,'#789959',
        {ry:r()-.5,rz:r()*.62-.31});
      valeBlossom(ledge,4+(r()*3|0),x,3.714,.642,.412+r()*.19,.46+r()*.56,r()-.5,r()*.44-.22);
    }
    valeGeraniums(ledge,u,3.559,.531,w,r()*1e6|0);
    valeGeraniums(ledge,u,3.457,.672,w,r()*1e6|0);
  }
}

function rivieraBasilica(x,z){
  const tau=Math.PI*2,cream="#eadab8",jade="#568379",dark="#375b57";
  const ring=(r,h,y,col,mat="stone",top=r)=>put(mat,new THREE.CylinderGeometry(top,r,h,32),x,y,z,col);
  box("plaster",15,13,21,x,6.5,z,cream,{tu:3});
  box("plaster",22,11,10,x,5.5,z,cream,{tu:3});
  gableRoof(x-7.5,x+7.5,z-10.5,z+10.5,13,false,2.2,.35,cream);
  ring(6.65,5.7,16,cream);ring(7,.3,14.8,"#bcaa8a");ring(7.1,.46,18.8,cream);
  ring(6.98,.24,19.12,dark,"metal");
  for(let i=0;i<16;i++){
    const a=tau*i/16,dx=Math.cos(a),dz=Math.sin(a);
    const f=face("bay",x+dx*6.64,z+dz*6.64,dx,dz,2.6);
    fbox("plain",f,0,16.49,0,1.04,2.23,.13,"#413f38");
    fput("plain",new THREE.CircleGeometry(.52,12),f,0,17.56,.071,"#413f38");
    fbox("stone",f,0,16.72,.082,.08,2.6,.06,cream);
    for(const u of [-.9,.9])fput("stone",new THREE.CylinderGeometry(.156,.19,3.62,8),f,u,16.72,.02,cream);
  }
  const shape=[];
  for(let j=0;j<=14;j++){
    const t=j*Math.PI/28;
    shape.push(new THREE.Vector2(6.88*Math.cos(t),8.35*Math.sin(t)));
  }
  put("metal",new THREE.LatheGeometry(shape,48),x,19.18,z,jade);
  for(let i=0;i<16;i++){
    const a=tau*i/16;
    const p=v=>new THREE.Vector3(x+(v.x+.035)*Math.cos(a),19.18+v.y,z+(v.x+.035)*Math.sin(a));
    for(let j=0;j<13;j++)seg("metal",p(shape[j]),p(shape[j+1]),.148,dark);
  }
  ring(1.65,.28,27.46,cream);ring(1.22,2.38,28.62,"#423e35","plain");
  for(let j=0;j<10;j++)put("stone",new THREE.CylinderGeometry(.136,.167,2.38,8),
    x+1.29*Math.cos(j*tau/10),28.62,z+1.29*Math.sin(j*tau/10),cream);
  ring(1.58,.23,29.9,cream);ring(1.48,1.74,30.87,jade,"metal",.12);
  ring(.078,1.37,32.12,"#af8549","metal");put("metal",new THREE.SphereGeometry(.25,10,6),x,32.74,z,"#c39758");
  for(const s of [-1,1]){
    const X=x+8.4*s,Z=z-7.8;
    box("plaster",3.35,18,3.35,X,9,Z,"#d6bb95",{tu:2});
    for(const y of [15,17.9,21.4])box("stone",3.94,.32,3.94,X,y,Z,cream);
    box("plain",2.83,3.3,2.83,X,19.65,Z,"#554e44");
    for(const u of [-1.55,1.55])for(const v of [-1.55,1.55])
      box("stone",.37,3.43,.37,X+u,19.65,Z+v,cream);
    put("metal",new THREE.ConeGeometry(2.88,4.8,4),X,23.89,Z,jade,{ry:Math.PI/4});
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

function rivieraTownHorizon() {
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
    const f = facesOf(lot).find(f => f.nx * -cx + f.nz * -cz > .3 * r);
    if (f) for (let floor = 0; floor < Math.floor(h / 3.1); floor++) {
      for (let u = -f.W / 2 + 1.2; u < f.W / 2 - .8; u += 2.2) {
        const tint = RND() < .5 ? "#3b3f40" : style.shutter;
        if (clear) fbox("plain", f, u, floor * 3.1 + 1.6, .02, .8, 1.3, .03, tint);
      }
    }
    if (RND() < .65) {
      const along = RND() < .5;
      if (clear) gableRoof(lot.x0, lot.x1, lot.z0, lot.z1, h, along, Math.min(w, d) * .27, .35, style.wall);
    } else if (clear) {
      box("stone", w + .3, .25, d + .3, cx, h, cz, style.cornice, {tu: 2});
    }
  }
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

// Terracotta roofs between the olive groves echo the terraces seen across
// the water at Pier 07. Sink the foundations into the downhill side so
// a change in tessellation cannot lift the buildings off the hillside.
function vellaraHillFarms(){
  const r=rng32(5036),walls=["#c0ae88","#cbbca6","#ccc3ad","#c78960"];
  for(let k=0;k<24;k++){
    const axis=k%2===0,sign=k%4<2?-1:1;
    const distance=HALF+110+r()*59;
    const slope=sign*distance,centre=distance*((k>>2)-2.55+r()*.55)/3.35;
    for(let j=0;j<4;j++){
      const tangent=centre+j*10+r()*1.5,radial=slope+(j%2)*8+4*r();
      const x=axis?tangent:radial,z=axis?radial:tangent;
      const w=6+2*r(),d=6+2*r(),y=rivieraHeight(x,z);
      const top=y+6.7+r()*4.1,wall=walls[Math.floor(4*r())];
      const corners=[];
      for(const i of [-1,1])for(const n of [-1,1])corners.push(rivieraHeight(x+i*w*.5,z+n*d*.5));
      if(y<19||Math.max(...corners)>top-1.2)continue;
      const bottom=Math.min(...corners)-6;
      box("plaster",w,top-bottom,d,x,(top+bottom)*.5,z,wall,{tu:3});
      gableRoof(x-w*.5,x+w*.5,z-d*.5,z+d*.5,top,axis,1.75,.35,wall);
      const front=face('farm',x-(axis?0:sign*w*.5),z-(axis?sign*d*.5:0),axis?0:-sign,axis?-sign:0,axis?w:d);
      for(let row=0;row<2;row++)for(const u of [-2,0,2]){
        fbox("plain",front,u,top-1.76-row*2.86,.04,.86,1.32,.14,"#403933");
      }
    }
  }
}
