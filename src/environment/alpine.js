// A single seeded fir material for the lodge walls and a shared atlas of
// four frosted window lights. No random draws from the map layout stream.
function kessaCabinMaterials(){
  if(MAT.kessaFir) return;
  const r=rng32(248101);
  const fir=canvasTex(512,512,(g,w,h)=>{
    for(let y=0;y<h;y+=64){
      const light=.88+.23*r(), band=g.createLinearGradient(0,y,0,y+64);
      for(const [v,k] of [[0,.42],[.05,.56],[.14,.85],[.33,.96],[.56,.90],[.86,.68],[.96,.51],[1,.30]])
        band.addColorStop(v,rgba(175*k*light,124*k*light,78*k*light));
      g.fillStyle=band;g.fillRect(0,y,w,64);
      const knot=42+410*r(),Ky=y+17+28*r();
      for(let j=0;j<180;j++){
        const gy=y+5+r()*54,dy=gy-Ky,x0=r()*580-120,t=r()*7;
        g.strokeStyle=r()<.54?"#301e1642":"#e4a76c29";
        g.lineWidth=.4+r()*.69;g.beginPath();
        for(let x=x0;x<x0+170;x+=6)
          g.lineTo(x,gy+1.3*Math.sin(x*.035+t)+Math.sign(dy)*6*Math.exp(-(((x-knot)/25)**2+(dy/11)**2)));
        g.stroke();
      }
      // Long radial checks open along the sapwood. A lighter lower lip
      // picks up the incident snow light where the rough bark splits.
      for(let i=0;i<9;i++){
        const x=r()*w,dy=6+r()*51,L=16+r()*97;
        for(const flip of [1,0]){
          g.beginPath();g.moveTo(x,y+dy+flip);
          g.lineTo(x+L*.36,y+dy+1.2+flip);g.lineTo(x+L*.58,y+dy+.24+flip);
          g.lineTo(x+L,y+dy+.8+flip);
          g.strokeStyle=flip?"#efc18c57":"#1c0e06ac";
          g.lineWidth=flip?.93:1.43;g.stroke();
        }
      }
      for(let k=r()<.86?3:0;k>0;k--){
        g.beginPath();g.ellipse(knot,Ky,k*3.8,k*2.06,0,0,Math.PI*2);
        g.fillStyle="#31190989";g.fill();g.strokeStyle="#d3a4724f";g.stroke();
      }
      for(let i=0;i<14;i++){
        g.fillStyle="#eff8ff19";g.fillRect(r()*w,y+1,2+58*r(),.7+2.4*r());
      }
    }
    const wood=kessaSnowField(16,32,r),veins=kessaSnowField(8,128,r);
    const im=g.getImageData(0,0,w,h),p=im.data;
    for(let i=0;i<p.length;i+=4){
      const x=((i>>2)%w)/w,y=(i>>2)/(w*h);
      const swamp=wood(x,y),split=veins(x,y+swamp*.009);
      const n=31*swamp+27*split+53*(r()-.5);
      const frost=Math.max(0,swamp*.86+split*.36-.22)*53;
      p[i]+=n;p[i+1]+=n+frost*.48;p[i+2]+=n+frost;
    }
    g.putImageData(im,0,0);
  });
  const glass=canvasTex(512,512,g=>{
    for(let i=0;i<4;i++){
      g.save();g.translate(i%2*256,(i>>1)*256);
      const lit=i<2;
      const grad=g.createLinearGradient(0,0,0,255);
      const colors=lit?["#463b34","#bc8351","#91613e","#453933"]:["#4a5061","#a5b9c6","#8395a4","#344252"];
      [0,.30,.69,1].forEach((f,k)=>grad.addColorStop(f,colors[k]));
      g.fillStyle=grad;g.fillRect(0,0,256,256);
      if(lit){
        // Keep the lamp in a clear part of the pane, offset from the muntins.
        const xx=i===0?143:110,yy=i===0?88:77;
        const light=g.createRadialGradient(xx,yy,3,xx,yy,95);
        light.addColorStop(0,"#fffef3");light.addColorStop(.11,"#fff1be");light.addColorStop(.43,"#ffd586ad");
        light.addColorStop(1,"#ffb44a00");
        g.fillStyle=light;g.fillRect(0,0,256,256);
        g.fillStyle="#513929b7";g.fillRect(xx-1,0,2,yy-17);
        g.fillStyle="#e3b462e7";g.beginPath();g.moveTo(xx-5,yy-18);
        g.lineTo(xx+5,yy-18);g.lineTo(xx+15,yy);g.lineTo(xx-15,yy);g.fill();
        g.fillStyle="#fffdeb";g.beginPath();g.ellipse(xx,yy,15,3.8,0,0,2*Math.PI);g.fill();
        g.beginPath();g.arc(xx,yy,5.2,0,Math.PI);g.fill();
        for(const s of [1,-1]){
          g.save(); if(s<0){g.translate(256,0);g.scale(-1,1);}
          for(let j=0;j<6;j++){
            g.fillStyle=j%2?"#5740367a":"#813e2994";
            g.beginPath();g.moveTo(0,0);g.lineTo(74-j*11,0);g.quadraticCurveTo(12-j*2,133,45-j*8,256);g.lineTo(0,256);g.fill();
          }
          g.restore();
        }
      }
      // Overlapping spruce silhouettes reflected in the lower panes.
      for(let n=0;n<16;n++){
        const x=r()*256,h=56+103*r(),w=h*.19;
        g.fillStyle=lit?"#28303a19":"#253b5262";g.beginPath();
        for(let k=0;k<5;k++){
          const y=245-h+k*h*.16,d=(k+1)*w/4;
          g.moveTo(x,y);
          for(let a=1;a<=4;a++)
            g.lineTo(x+d*(a*.25+.13),y+h*(a*.09-.013*Math.sin(a*x)));
          g.lineTo(x-d*.1,y+h*.304);
          for(let a=4;a>=1;a--)
            g.lineTo(x-d*(a*.25+.03),y+h*(a*.09+.016*Math.sin(a*x)));
        }
        g.fill();
      }
      const frost=kessaSnowField(64,32,r);
      const pane=g.getImageData(i%2*256,(i>>1)*256,256,256);
      for(let y=0;y<256;y++)for(let x=0;x<256;x++){
        const coarse=frost(x/9,y/13),grain=27*(r()-.5),q=(y*256+x)*4;
        // Frost grows uphill from each horizontal glazing bar. Thinner
        // rivulets catch reflected sky beside the lead and the sill.
        const salt=frost(x/27,y/30),trickle=frost(x/7,y/137);
        const e=Math.min(x,255-x,y*.82,(255-y)*.23,
          .85*Math.abs(x-85)+3,.85*Math.abs(x-170)+3,.39*Math.abs(y-118)+4);
        const k=Math.max(0,Math.min(.86,.84+.34*coarse+.27*salt+.018*grain-e*.124))
          +.17*Math.max(0,trickle-.21);
        for(let c=0;c<3;c++)pane.data[q+c]=pane.data[q+c]*(1-k)+(209+c*13)*k+13*coarse+grain;
      }
      g.putImageData(pane,i%2*256,(i>>1)*256);
      for(let k=0;k<1800;k++){
        const x=r()*256,y=r()*256,edge=Math.min(x,256-x,y,256-y);
        g.fillStyle=edge<(i%2?19:10)?"#e3f5ff47":"#ffffff18";
        g.fillRect(x,y,.6+2*r(),1+4*r());
      }
      g.restore();
    }
  });
  glass.wrapS=glass.wrapT=THREE.ClampToEdgeWrapping;
  RELIEF_OF.set(fir,.76);
  MAT.kessaFir=std({map:fir,roughness:.87});
  MAT.kessaGlazing=new THREE.MeshBasicMaterial({map:glass,vertexColors:true});
  for(const key of ["kessaFir","kessaGlazing"]){
    const mat=MAT[key];
    for(const tex of [mat.map,mat.normalMap,mat.roughnessMap])if(tex)SHARED_TEX.add(tex);
    SHARED_MATS.add(mat); BK[key]=new Batch();
  }
}
// Cut each shutter board out of a different fir course, turning the grain
// along the long axis. Cap rails sit over the vertical planks.
function kessaBoard(f,u,y,d,w,h,t,c,tilt=0){
  const plank=new THREE.BoxGeometry(w,h,t),uv=plank.attributes.uv;
  const seed=hash3(f.cx+u,y,f.cz,31),band=Math.floor(8*seed);
  for(let i=0;i<uv.count;i++){
    const a=uv.getX(i),b=uv.getY(i);
    const across=w>=h?b:a,along=w>=h?a:b;
    uv.setXY(i,seed+along*Math.max(w,h)*.28,(band+.12+.76*across)/8);
  }
  fput("kessaFir",plank,f,u,y,d,c,{rz:tilt});
}

// Snow held by a sill rounds off on its exposed edge. Each bank has
// a shallow windward face and an irregular lip dropping over the timber.
function kessaSnowCap(f,u,y,d,w,h,t,slope=0){
  const seed=hash3(f.cx+u,y,f.cz,97);
  const p=[],uv=[],index=[],shade=[],segments=Math.ceil(w/.132);
  const profile=[[.47,-.21],[.54,.24],[.38,.79],[.05,1],[-.38,.87],[-.48,-.13]];
  for(let i=0;i<=segments;i++){
    const a=i/segments,end=(i===0||i===segments);
    const wind=Math.sin(a*5.8+seed*8)*.16+.13*Math.sin(a*19.5+seed*14);
    const depth=h*(end?.55:.86+wind+.28*hash3(i,seed,3,4));
    for(let j=0;j<profile.length;j++){
      const [z,v]=profile[j],k=p.length/3;
      const crust=.5-hash3(i,j,seed,5);
      p.push((a-.5)*(w-(end?.049:0)*v),v*depth+crust*.017-t*z*slope,t*z+crust*.038);
      uv.push(a,.16*j);
      shade.push(.48+.41*Math.min(1,.12+j*.49)+.11*crust);
      if(i&&j){
        const q=k-profile.length;
        index.push(q-1,k-1,k,q-1,k,q);
      }
    }
  }
  for(const j of [1,2,3,4]){
    const last=segments*profile.length;
    index.push(0,j,j+1,last,last+j+1,last+j);
  }
  const bank=new THREE.BufferGeometry();
  bank.setAttribute("position",new THREE.Float32BufferAttribute(p,3));
  bank.setAttribute("uv",new THREE.Float32BufferAttribute(uv,2));
  bank.setIndex(index);bank.computeVertexNormals();
  bank.userData.hearthLight=new Float32Array(shade);
  fput("snow",bank,f,u,y,d,"#d9e4f5");
}
function kessaGlazing(fa,u,lit,big){
  // The occupied end of a two-bay cabin faces the lengthwise trail.
  // Keep both the lit and unlit variants in the larger lodges.
  if(!big && u>0)lit=true;
  const seed=hash3(fa.cx,u,fa.cz,9),id=(lit?0:2)+(seed<.5?0:1);
  const pane=new THREE.PlaneGeometry(1,1.035),uv=pane.attributes.uv;
  for(let k=0;k<uv.count;k++) uv.setXY(k,((id%2)*256+2+252*uv.getX(k))/512,1-((id>>1)*256+254-252*uv.getY(k))/512);
  const y=1.98,iron="#3f3a36",trim="#987e60";
  const board=(v,h,d,width,height,depth,c,rz)=>kessaBoard(fa,u+v,h,d,width,height,depth,c,rz);
  fbox("wood",fa,u,y,.036,1.23,1.262,.076,"#3a261d");
  fput("kessaGlazing",pane,fa,u,y,.079,lit?"#fff1da":"#cbccd6");
  for(const s of [-1,1]){
    board(s*.533,y,.088,.068,1.144,.071,"#c4a27f");
    board(0,y+s*.55,.092,1.14,.065,.069,"#cbb490");
    const a=s*.826;
    // Weathering concentrates where the hinge and diagonal brace meet.
    for(let j=-1;j<=1;j++) board(a+j*.15,y,.056,.148,1.147,.072,
      j===0?"#c7bfb3":s*j<0?"#aa9e91":"#d5ccbe");
    board(a,y,.116,.904,.071,.043,"#b8a999",s*1.166);
    for(const sign of [-1,1]){
      const h=y+.413*sign;
      board(a,h,.119,.452,.113,.058,"#d8cdc1");
      fbox("metal",fa,u+a-.05*s,h,.149,.369,.031,.022,iron);
      fbox("metal",fa,u+a-.171*s,h,.15,.122,.046,.029,iron);
      fbox("metal",fa,u+a-.205*s,h,.146,.031,.128,.036,iron);
      for(const d of [-.14,.14])
        fbox("metal",fa,u+a+d,h,.154,.023,.024,.026,"#4a4138");
    }
    // Snow collects below the latch, leaving the upper hinge exposed.
    if(seed*s>-.36)kessaSnowCap(fa,u+a,y-.363,.123,.439,.033,.083);
    fbox("metal",fa,u+s*.512,y-.326,.13,.034,.081,.024,iron);
    fbox("metal",fa,u+s*.488,y-.307,.149,.085,.019,.023,iron);
    fbox("wood",fa,u+s*.167,y,.098,.027,1.043,.054,trim);
  }
  fbox("wood",fa,u,y+.041,.102,1,.037,.053,trim);
  board(0,y-.602,.142,1.247,.09,.276,"#c9bcb2");
  kessaSnowCap(fa,u,y-.564,.195,1.19,.079,.174);
  board(0,y+.62,.128,2.245,.125,.211,"#aa9e90");
  kessaSnowCap(fa,u,y+.67,.138,2.218,.084,.222);
  if((u>0&&!big) || (lit&&seed>.58))kessaBench(fa,u);
  else if((!big && seed<.5) || hash3(fa.cx,u,fa.cz,47)<.18)kessaWoodStore(fa,u);
}

// The narrow boot bench and the firewood occupy the sill recess.
function kessaBench(f,u){
  const board=(x,y,z,w,h,d,tilt=0)=>kessaBoard(f,x,y,z,w,h,d,"#9c8770",tilt);
  for(const side of [-1,1]){
    const x=u+.626*side;
    board(x,.265,.19,.118,.544,.195,side*.102);
    board(x-.148*side,.404,.19,.322,.081,.091,-.573*side);
    fbox("metal",f,x,.414,.292,.043,.043,.027,"#474136");
  }
  board(u,.447,.166,1.59,.099,.081);
  board(u,.532,.155,1.882,.102,.286);
  kessaSnowCap(f,u,.552,.15,1.883,.155,.319);
}

// Short split firewood tucked under a sill. The rack stays inside the
// existing projection of the stone sill and never enters the walking lane.
function kessaWoodStore(f,u){
  kessaSpruceMaterials();
  const random=rng32(Math.floor(hash3(f.cx,u,f.cz,19)*4294967296));
  // The halves share their bark and outer growth rings, while irregular
  // lengths expose the lighter split faces between the two billets.
  const timber=[],caps=[];
  for(const pieces of [1,2]){
    const arc=Math.PI*2/pieces,count=12/pieces;
    timber.push(new THREE.CylinderGeometry(1,1,1,count,1,true,Math.PI/2,arc).rotateX(Math.PI/2));
    caps.push(new THREE.CircleGeometry(1,count,0,arc));
  }
  const split=new THREE.PlaneGeometry(2,1).rotateX(Math.PI/2);
  const grain=split.attributes.uv;
  for(let i=0;i<grain.count;i++)grain.setXY(i,grain.getY(i)*.13,.014+grain.getX(i)*.091);
  // The lowest course starts behind the powder bank. A dark backing
  // interrupts the fieldstone where gaps open between adjacent rounds.
  fbox("wood",f,u,.641,.129,1.358,.959,.019,"#382620");
  for(let row=0;row<5;row++)for(let j=0;j<6-(row&1);j++){
    const x=u+.226*(j-(row&1?2:2.5))+.011*(random()-.5);
    const h=.282+.181*row+.018*(random()-.5),r=.101+.012*random();
    const base=random()*Math.PI,part=random()<.44?1:0;
    for(let k=0;k<=part;k++){
      const angle=base+k*Math.PI,offset=part*.0036;
      const X=x-offset*Math.sin(angle),Y=h+offset*Math.cos(angle);
      const length=.073+.081*random(),end=.136+length;
      const scale={sx:r,sy:r*.936,sz:length,rz:angle};
      fput("kessaBark",timber[part],f,X,Y,end-length*.5,"#c1aea1",scale);
      if(part)fput("kessaFir",split,f,X,Y,end-length*.5,"#e7cda4",scale);
      const cut=length<.1?"#927e69":random()<.5?"#eadbc9":"#d7c2a6";
      fput("kessaRings",caps[part],f,X,Y,end,cut,scale);
    }
  }
  for(const side of [-1,1]){
    const x=u+side*.706;
    kessaBoard(f,x,.567,.176,.068,1.161,.162,"#947f67");
    for(const y of [.304,1.012]){
      fbox("metal",f,x,y,.178,.073,.067,.175,"#585249");
      fbox("metal",f,x,y,.274,.021,.023,.025,"#343538");
    }
  }
  kessaBoard(f,u,.167,.181,1.457,.073,.207,"#776554");
  kessaBoard(f,u,1.147,.149,1.561,.076,.287,"#978772");
  kessaSnowCap(f,u,1.162,.15,1.587,.149,.296);
  if(u<0&&Math.abs(u)+1.38<f.W*.5)kessaKindling(f,u-1.063,hash3(f.cx,u,f.cz,83));
}

// The kindling basket fits in the recess between the rack and the wall
// return. Elliptical willow hoops and an alternating weave share the fir
// atlas with the billet rack, so all the wood stays in the same batch.
function kessaKindling(f,u,seed){
  const cx=.208,cy=.511,rx=.189,rz=.085,steps=24;
  const points=[],uv=[],idx=[],shade=[];
  for(let j=0;j<=9;j++){
    const v=j/9,y=cy-.371*(1-v)-(j===0?.15:0);
    for(let i=0;i<=steps;i++){
      const a=i*2*Math.PI/steps;
      const reed=(i+j)%2===0;
      const scale=.71+.29*v+(reed?.019:-.019);
      const k=points.length/3;
      points.push(rx*Math.cos(a)*scale,y,rz*Math.sin(a)*scale);
      uv.push(i/steps,.081+.659*v);shade.push((.41+.56*v)*(reed?1.01:.62));
      if(i&&j)idx.push(k-steps-2,k-1,k-steps-1,k-1,k,k-steps-1);
    }
  }
  const willow=new THREE.BufferGeometry();
  willow.setAttribute("position",new THREE.Float32BufferAttribute(points,3));
  willow.setAttribute("uv",new THREE.Float32BufferAttribute(uv,2));
  willow.setIndex(idx);willow.computeVertexNormals();willow.userData.hearthLight=new Float32Array(shade);
  fput("kessaFir",willow,f,u,0,cx,"#d9c4a7");
  const rim=new THREE.TorusGeometry(1,.074,4,steps).rotateX(-Math.PI/2);
  for(const v of [.44,1]){
    const t=.71+.29*v;
    fput("wood",rim,f,u,cy-.371*(1-v),cx,"#a28860",{sx:rx*t,sy:.142,sz:rz*t});
  }
  const handle=new THREE.TorusGeometry(1,.073,4,15,Math.PI);
  fput("wood",handle,f,u,cy,cx,"#aa835a",{sx:rx,sy:.191,sz:.134});
  const lid=new THREE.CircleGeometry(1,steps).rotateX(-Math.PI/2);
  fput("wood",lid,f,u,cy-.023,cx,"#3d3126",{sx:rx*.99,sz:rz*.99});
  const random=rng32(Math.floor(9827*seed));
  const bark=new THREE.CylinderGeometry(.027,.038,.157,7,1,true);
  const end=new THREE.CircleGeometry(.027,7).rotateX(-Math.PI/2);
  for(let j=-2;j<=2;j++){
    const x=u+j*.056,z=cx+(j%2?.028:-.018),y=cy-.05+.054*random();
    const angle=-j*.144+random()*.22;
    fput("kessaBark",bark,f,x,y,z,"#e5d4be",{rz:angle});
    fput("kessaRings",end,f,x-.0785*Math.sin(angle),y+.0785*Math.cos(angle),z,"#dfd1be",{rz:angle});
  }
}


function kessaMasonry(){
  ferroSurface("kessaRubble",512,.84,(g,w,h)=>{
    const r=rng32(91227);
    g.fillStyle="#483d36";g.fillRect(0,0,w,h);
    for(let row=0;row<6;row++){
      const y=row*h/6,sw=w/(row%3===0?3:4),shift=sw*r();
      for(let j=-1;j<w/sw;j++){
        const x=j*sw+shift,a=122+50*r(),b=a*(.77+.23*r());
        const points=[[x+2,y+10],[x+13,y+3],[x+sw-16,y+3],[x+sw-3,y+12],[x+sw-5,y+72],[x+sw-18,y+82],[x+10,y+79],[x+2,y+67]];
        for(const p of points){p[0]+=5*r();p[1]+=(r()-.5)*6;}
        for(const off of [0,w,-w]){
          const tone=g.createLinearGradient(0,y,0,y+h/6);
          tone.addColorStop(0,rgba(a*1.3,a*1.25,b*1.31));
          tone.addColorStop(.25,rgba(a,a*.975,b));
          tone.addColorStop(.78,rgba(.8*a,.78*a,b*.84));
          tone.addColorStop(1,rgba(a*.52,a*.48,b*.59));
          g.beginPath();for(const [px,py] of points)g.lineTo(px+off,py);
          g.closePath();g.fillStyle=tone;g.fill();
        }
      }
    }
    const field=kessaSnowField(64,64,r),src=g.getImageData(0,0,w,h),copy=src.data.slice();
    for(let y=0;y<h;y++)for(let x=0;x<w;x++){
      const dx=field(x/w,y/h),dy=field(y/h,1-x/w);
      const u=(x+Math.round(4*dx)+w)%w,v=(y+Math.round(4*dy)+h)%h;
      const d=18*dx+.5*dy+65*(r()-.5);
      for(let c=0;c<3;c++)src.data[4*(x+y*w)+c]=copy[4*(u+v*w)+c]+d;
    }
    g.putImageData(src,0,0);
  });
}

function kessaFlue(x,y,z){
  for(const s of [-1,1])for(const axis of [0,1]){
    const w=axis?.045:.948,d=axis?.948:.045;
    box("kessaRubble",w,3.45,d,x+(axis?s*.472:0),y-1.717,z+(axis?0:s*.472),"#cfc0ae",{tu:1.525});
  }
  box("kessaRubble",1.06,.16,1.06,x,y,z,"#958b7e",{tu:1.68});
  box("snow",1.015,.071,1.015,x,y+.091,z,SNOWW);
  const pipe=(a,b,h,dh,c)=>put("metal",new THREE.CylinderGeometry(a,b,h,12),x,y+dh,z,c);
  pipe(.176,.181,.738,.428,"#353330");
  for(const dy of [.2,.31,.731])pipe(.19,.19,.045,dy,"#54504a");
  for(const s of [-.135,.135])box("metal",.028,.121,.046,x+s,y+.824,z,"#393631");
  pipe(.078,.302,.093,.908,"#343434");
  CHIMNEYS.push([x,y+.96,z]);
}

// Each hewn timber samples a different strip and phase of the fir atlas.
// The cut ends interlock at the corner. The lighter raised bands stay behind
// the sill, and the furthest end stays inside the old corner log envelope.
function kessaCladding(b){
  kessaCabinMaterials();kessaMasonry();kessaSpruceMaterials();
  kessaRings();
  const vertical=b.h-.6,rows=Math.round(vertical/.275),step=vertical/rows;
  const random=rng32(30019+b.i*23);
  const courses=[0,.14,.36,.68,.92,1],round=[-.019,.004,.019,.017,0,-.019];
  const cap=new THREE.CircleGeometry(step*.48,12);
  const tail=new THREE.CylinderGeometry(step*.48,step*.48,.32,12,1,true).rotateX(Math.PI/2);
  box("wood",b.w-.03,vertical,b.d-.03,b.cx,.6+vertical*.5,b.cz,"#5f4736");
  for(const f of facesOf(b)){
    fbox("kessaRubble",f,0,.311,.081,f.W+.227,.625,.079,"#dbd2c7",{tu:1.611});
    const p=[],uv=[],idx=[],shade=[];
    for(let row=0;row<rows;row++){
      const band=Math.floor(random()*8),phase=random();
      const tint=.67+.38*random(),foot=.56+.44*Math.min(1,row/5);
      const shadow=1-.51*Math.max(0,1-(rows-1-row)/3);
      const count=Math.ceil(f.W/.89);
      // Both courses sample the same boundary displacement, so the
      // joint stays closed along its length even as the timber bows.
      for(let j=0;j<courses.length;j++){
        const v=courses[j],y=.6+(row+v)*step;
        for(let i=0;i<=count;i++){
          const x=f.W*(i/count-.5),k=p.length/3;
          const bow=.01*Math.sin(x*1.36+row*4.12+v*4.12);
          const ripple=.011*(hash3(i,row+v,f.cz,811)-.5);
          const worn=.4*Math.sin(1.13*x+row)+.6*(hash3(i,row+v,f.cx,537)-.5);
          p.push(x,y+bow+ripple,round[j]+.012*worn);
          uv.push(phase+x/3.37,(band+.008+.984*v)/8);
          const corner=1-.29*Math.max(0,1-(f.W*.5-Math.abs(x))/.68);
          shade.push(tint*foot*shadow*corner*(.961+.176*worn));
          if(i&&j)idx.push(k-count-2,k-count-1,k-1,k-1,k-count-1,k);
        }
      }
      if((row&1)===Math.abs(f.nx))for(const sign of [-1,1]){
        const u=sign*(f.W*.5-.125),y=.6+(row+.5)*step,d=.027+.061*random();
        fput("kessaBark",tail,f,u,y,d,"#e9caad");
        fput("kessaRings",cap,f,u,y,d+.16,"#ad9f8b",{rz:Math.PI*Math.floor(random()*12)/6});
      }
    }
    const logs=new THREE.BufferGeometry();
    logs.setAttribute("position",new THREE.Float32BufferAttribute(p,3));
    logs.setAttribute("uv",new THREE.Float32BufferAttribute(uv,2));
    logs.setIndex(idx);logs.computeVertexNormals();
    logs.userData.hearthLight=new Float32Array(shade);
    fput("kessaFir",logs,f,0,0,0,"#ffffff");
  }
}

// One grain tile wraps a whole sewn bag. The pole-to-pole coordinate runs
// through the horizontal double seam and the darker compressed edges.
function kessaBags(b){
  ferroSurface("kessaCanvas",256,.44,(g,w,h)=>{
    const rand=rng32(411);
    const tint=g.createLinearGradient(0,0,0,h);
    for(const [p,c] of [[0,"#655e54"],[.32,"#fcfaea"],[.49,"#ddd9cc"],[.51,"#a09b8f"],[.68,"#efede5"],[1,"#655c53"]])tint.addColorStop(p,c);
    g.fillStyle=tint;g.fillRect(0,0,w,h);
    for(let k=0;k<w;k+=3){
      g.fillStyle="#4a423e36";g.fillRect(k,0,1,h);
      g.fillStyle="#faf3d839";g.fillRect(0,k,w,1);
    }
    for(let i=0;i<180;i++){
      const x=rand()*w,y=rand()>.5?42:209;
      g.fillStyle="#50392720";g.fillRect(x,y,rand()*4,(128-y)*rand());
    }
    g.fillStyle="#473e2f";g.fillRect(0,125,w,6);
    g.fillStyle="#e4d8b8";for(let i=0;i<w;i+=6)g.fillRect(i,126,4,3);
  });
  const X=b.w>=b.d,L=Math.max(b.w,b.d),D=Math.min(b.w,b.d),H=b.h-b.y0;
  const rows=Math.max(2,Math.round(H/.21)),n=Math.max(1,Math.round(L/.56)),pitch=L/n;
  const bag=new THREE.SphereGeometry(1,9,6),p=bag.attributes.position;
  const round=v=>Math.abs(v)<1e-5?0:Math.sign(v)*Math.pow(Math.abs(v),.51);
  for(let i=0;i<p.count;i++)p.setXYZ(i,round(p.getX(i)),round(p.getY(i)),round(p.getZ(i)));
  bag.computeVertexNormals();
  for(let j=0;j<rows;j++)for(let i=0;i<n;i++){
    const knot=k=>k===0||k===n?k*pitch:(k+(j%2?.21:-.21))*pitch;
    const t=(knot(i)+knot(i+1)-L)/2,len=knot(i+1)-knot(i);
    const x=b.cx+(X?t:0),z=b.cz+(X?0:t),v=hash3(x,j,z,7);
    const opts={sx:.496*len,sy:H/rows*.55,sz:D*(.45+.045*v),ry:(X?0:Math.PI/2)+.08*(v-.5),ao:true};
    put("kessaCanvas",bag,x,b.y0+(j+.5)*H/rows,z,pick(["#96896a","#b4a489","#ac9e80","#938875"]),opts);
    if(j===rows-1)put("snow",bag,x,b.h+.002,z,SNOWW,{...opts,sy:.039+.031*v,sz:opts.sz*.98,ao:false});
  }
}

function kessaRings(){
  if(BK.kessaRings)return;
  ferroSurface("kessaRings",128,.56,(g,w,h)=>{
    const rnd=rng32(462);
    g.fillStyle="#c49561";g.fillRect(0,0,w,h);
    g.translate(58,69);
    for(let r=2;r<81;r+=2+rnd()*4){
      g.beginPath();g.ellipse(0,0,r,r*.95,.04,0,Math.PI*2);
      g.lineWidth=rnd()*1.2+.4;g.strokeStyle="#7343209e";g.stroke();
    }
    for(let i=0;i<5;i++){
      g.rotate(rnd()*4);g.beginPath();g.moveTo(80,0);g.lineTo(39,2);g.lineTo(26,1);g.lineTo(14+rnd()*20,5);g.strokeStyle="#54351f";g.stroke();
    }
    const aged=kessaSnowField(16,8,rnd),slice=g.getImageData(0,0,w,h),src=slice.data.slice();
    for(let y=0;y<h;y++)for(let x=0;x<w;x++){
      const u=x/w,v=y/h,t=aged(u,v),crack=aged(v,u);
      const radius=Math.hypot(u-.5,v-.5);
      const bark=Math.max(0,Math.min(1,(radius+t*.046-.41)*19));
      const dx=Math.max(0,Math.min(w-1,Math.round(x+t*1.25)));
      const dy=Math.max(0,Math.min(h-1,Math.round(y+crack*1.48)));
      for(let c=0;c<3;c++){
        const light=55*(rnd()-.5)+24*t+13*crack;
        slice.data[4*(x+y*w)+c]=src[4*(dx+dy*w)+c]*(1-.62*bark)+light;
      }
    }
    g.putImageData(slice,0,0);
  });
}
function logPile(b){
  kessaRings();kessaSpruceMaterials();
  const X=b.w>=b.d,L=Math.max(b.w,b.d),r=Math.min(b.w,b.d)/6;
  const point=(t,y,d)=>new THREE.Vector3(b.cx+(X?t:d),y,b.cz+(X?d:t));
  for(let j=0;j<3;j++)for(let k=0;k<3-j;k++){
    const y=r*(1+j*Math.sqrt(3)),d=(2*k+j-2)*r;
    const p=point(0,y,d),length=L-hash3(k,j,b.cx,3)*.115;
    const timber=new THREE.CylinderGeometry(r,r,length,12);
    const uv=timber.attributes.uv;
    for(let i=0;i<uv.count;i++)uv.setXY(i,uv.getX(i)+d,uv.getY(i)*2+j*.23);
    put("kessaBark",timber,p.x,y,p.z,pick(["#ded1c8","#f7dcc4","#e4cfc1"]),X?{rz:Math.PI/2}:{rx:Math.PI/2});
    for(const s of [-1,1]){
      const a=point(s*(length/2+.003),y,d);
      put("kessaRings",new THREE.CircleGeometry(r*.878,12),a.x,y,a.z,"#ffffff",{ry:X?s*Math.PI/2:s<0?Math.PI:0,rz:j+k});
    }
    put("snow",new THREE.SphereGeometry(1,9,6),p.x,y+r*.87,p.z,SNOWW,
      {sx:length*.499,sy:.079,sz:r*.86,ry:X?0:Math.PI/2});
  }
  for(const s of [-1,1]){
    const t=s*L*.31;
    for(const z of [-1,1]){
      // Tangent to the outside of all three logs, then wrap the foot.
      const a=point(t,1.54*r,z*r*2.92),c=point(t,4.85*r,z*r*.92);
      seg("metal",point(t,.065,z*r*3),a,.067,"#434b49");
      seg("metal",a,c,.067,"#434b49");
      seg("metal",c,point(t,b.h-.077,0),.067,"#434b49");
    }
  }
}

// The exposed stone and its snow share a continuous skin. Buried lower
// facets avoid point contacts, while the crown and sides respect the
// exact height and horizontal extents of the native obstruction.
function boulder(b){
  ferroSurface("kessaGneiss",256,1.12,(g,w,h)=>{
    const r=rng32(48431),field=kessaSnowField(64,64,r);
    const noise=(u,v,scale)=>field(u*scale/64,v*scale/64);
    const tex=g.createImageData(w,h);
    for(let j=0;j<h;j++)for(let i=0;i<w;i++){
      const u=i/w,v=j/h,n=(j*w+i)*4;
      const a=noise(u,v,4),uv=noise(v,u,8),f=noise(u,v,32);
      const cleft=noise(u+.075*uv,v+.13*a,4);
      const seam=Math.exp(-1600*cleft*cleft);
      const mica=r()<.035 ? 36 : 0;
      const l=185+18*a+10*uv+16*f-49*seam+65*(r()-.5)+mica;
      tex.data[n]=l+6*a;tex.data[n+1]=l;tex.data[n+2]=l-5*a;tex.data[n+3]=255;
    }
    g.putImageData(tex,0,0);
  });
  const k=hash3(b.cx,0,b.cz,27)*6.283;
  const stone=new THREE.IcosahedronGeometry(1,6);
  const {position:p,uv}=stone.attributes;
  const shape=a=>Math.sign(a)*Math.abs(a)**.68;
  const light=new Float32Array(p.count*3);
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),y=p.getY(i),z=p.getZ(i);
    const fold=.95+.105*Math.sin(5*x+k+2*y)*Math.cos(z*4+y*1.5)+.055*Math.sin(11*z+7*x+k);
    const u=shape(x)*fold+.07*Math.sin(k+2*z)-.06*y;
    const v=shape(z)*fold+.065*Math.cos(3*x-k);
    const relief=shape(y)*fold+.2*x*Math.cos(k)-.15*z*Math.sin(k);
    p.setXYZ(i,u,relief,v);
    uv.setXY(i,uv.getX(i)*3,uv.getY(i)*2);
  }
  stone.computeBoundingBox();
  const min=stone.boundingBox.min,max=stone.boundingBox.max;
  const ease=t=>Math.max(0,Math.min(1,t));
  for(let i=0;i<p.count;i++){
    const u=(p.getX(i)-min.x)/(max.x-min.x)-.5;
    const v=(p.getZ(i)-min.z)/(max.z-min.z)-.5;
    const y=1.28*(p.getY(i)-min.y)/(max.y-min.y)-.28;
    const drift=.09*Math.sin(8*u+2*v+k)+.037*Math.cos(15*v+11*u-k);
    const t=ease((y-.665+drift)*8);
    // Blown powder gathers around the damp foot of the stone.
    const foot=ease((.066-y+drift*.41)*12);
    const ice=Math.max(t*t*(3-2*t),foot*foot*(3-2*foot)*.88);
    const grain=.85+.21*Math.cos(13*y+3*u-4*v);
    const shade=(.58+.42*ease(y*4))*(grain+(1-grain)*ice);
    light[3*i]=shade*(.38+1.39*ice);
    light[3*i+1]=shade*(.397+1.49*ice);
    light[3*i+2]=shade*(.449+1.56*ice);
    p.setXYZ(i,u*b.w,y*b.h,v*b.d);
  }
  // Recompute the final normals after deformation. The batch computes
  // the combined world bounds, so the source bounds no longer apply.
  stone.boundingBox=null;
  stone.computeVertexNormals();
  stone.userData.roomRadiance=light;
  put("kessaGneiss",stone,b.cx,0,b.cz,"#ffffff");
}

// A single enamel atlas supplies the watchtower fascia and mast service labels.
function kessaStationPlate(fa, row, y, out, width) {
  const mat="kessaEnamel";
  if(!MAT[mat]){
    const map=canvasTex(512,256,(g,w,h)=>{
      const rand=rng32(241157);
      ["WEST  LOOKOUT","EAST  LOOKOUT","RADIO  MAST","KESSA  RIDGE"].forEach((name,i)=>{
        const z=i*64;
        g.fillStyle=["#793828","#22555d","#24323a","#24323a"][i];g.fillRect(0,z,w,64);
        g.lineWidth=2;g.strokeStyle="#c5c2ae";g.strokeRect(4,z+4,w-8,56);
        g.fillStyle="#f7e0b4";g.font="900 46px sans-serif";g.textAlign="center";
        g.fillText(name,w/2,z+49,435);
        for(const x of [17,w-17])for(const y of [16,48]){
          g.fillStyle="#56514b";g.fillRect(x-4,z+y-3,8,8);
          g.fillStyle="#e0d6c1";g.fillRect(x-3,z+y-3,6,5);
        }
      });
      for(let j=0;j<1300;j++){
        g.fillStyle=j%2?"#130f0d34":"#ffe5ca35";g.fillRect(rand()*w,rand()*h,1+4*rand(),.9+rand());
      }
    });
    MAT[mat]=std({map,roughness:.64,metalness:.08});
    SHARED_TEX.add(map); SHARED_MATS.add(MAT[mat]); BK[mat]=new Batch();
  }
  const g=new THREE.PlaneGeometry(width,width*.125),uv=g.attributes.uv;
  for(let i=0;i<uv.count;i++)
    uv.setXY(i,(2+508*uv.getX(i))/512,1-(row*64+62-60*uv.getY(i))/256);
  fput(mat,g,fa,0,y,out,"#ffffff");g.dispose();
}
function towerPost(b){
  const x=b.cx,z=b.cz;
  // Map one continuous grain along each upright, avoiding plank seams across it.
  const post=new THREE.BoxGeometry(b.w,b.h,b.d,1,7,1), uv=post.attributes.uv;
  for(let i=0;i<uv.count;i++){
    const tx=uv.getX(i),ty=uv.getY(i);
    uv.setXY(i,ty*1.47,(.07+tx*.84+Math.floor(hash3(x,0,z,63)*8))/8);
  }
  put("kessaFir",post,x,b.h/2,z,"#eee7d8",{ao:true});
  box("metal",b.w+.035,.17,b.d+.035,x,.085,z,"#545b59");
  for(const y of [.34,b.h-.27])for(const s of [-1,1]){
    box("metal",.04,.055,.055,x+s*(b.w/2+.02),y,z,"#c1b392");
    box("metal",.055,.055,.04,x,y,z+s*(b.d/2+.02),"#c1b392");
  }
  for(const y of [.34,b.h-.27]){
    box("metal",b.w+.024,.24,b.d+.024,x,y,z,"#485253");
    for(const delta of [-.09,.09])box("metal",b.w+.031,.026,b.d+.031,x,y+delta,z,"#858a83");
  }
}
function towerDeck(b) {
  const y = b.y0, cx = b.cx, cz = b.cz, w = b.w, d = b.d;
  box("wood", w, b.h - y, d, cx, (y + b.h) / 2, cz, "#6d5038", { tu: 1 });
  box("snow", w, 0.06, d, cx, b.h + 0.03, cz, SNOWW);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) box("wood", 0.12, 3.0, 0.12, cx + sx * (w / 2 - 0.1), b.h + 1.5, cz + sz * (d / 2 - 0.1), "#5e4532");
  for (const s of [-1, 1]) {
    const edge = cz + s * (d/2 - .1);
    box("wood", .08, .1, d, cx+s*(w/2-.1), b.h+1, cz, "#5e4532");
    if (s === -Math.sign(cz)) {
      // The actual ladder normal comes from the two mirrored centre-facing Z sides.
      const gap = 1.16, piece = (w-.2-gap)/2;
      for (const sign of [-1,1]) {
        const x = cx + sign*(gap/2+piece/2);
        box("wood",piece,.10,.08,x,b.h+1,edge,"#5e4532");
        box("kessaFir",piece,.9,.06,x,b.h+.5,edge,"#ffffff",{tu:2});
        box("wood",.08,.98,.08,cx+sign*(gap/2+.04),b.h+.5,edge,"#604d37");
      }
    } else {
      box("wood",w,.10,.08,cx,b.h+1,edge,"#5e4532");
      box("kessaFir",w-.2,.9,.06,cx,b.h+.5,edge,"#ffffff",{tu:2});
    }
  }
  box("kessaFir", 0.06, 0.9, d - 0.2, cx + (w / 2 - 0.1), b.h + 0.5, cz, "#ffffff", { tu: 2 });
  // Keep the native ladder opening clear on the centre-facing Z rail.
  for(const sx of [-1,1])for(const sz of [-1,1]){
    const x=cx+sx*(w/2-.4),z=cz+sz*(d/2-.4);
    const foot=new THREE.Vector3(x,y-.82,z);
    for(const [dx,dz] of [[-.78*sx,0],[0,-.78*sz]]){
      seg("wood",foot,new THREE.Vector3(x+dx,y,z+dz),.146,"#dfc6a0");
    }
  }
  const yRoof=b.h+3.08, reach=w/2+.36, pitch=1.14/(w/2);
  const dark="#394546",wood="#543f31";
  // Both labels sit on the roof lintel above the native ladder opening.
  gableRoof(b.x0,b.x1,b.z0,b.z1,yRoof,false,1.14,.36,"#c6a987","snow",SNOWW,"kessaFir");
  box("wood",w+.2,.12,d+.2,cx,yRoof-.06,cz,wood);
  for(const face of facesOf(b)){
    if(face.nz){
      fbox("wood",face,0,yRoof-.17,.025,w+.15,.35,.13,wood);
      kessaStationPlate(face,cx<0?0:1,yRoof-.167,.094,2.37);
      for(const sx of [-1,1]){
        const x=sx*(w/2-.1);
        fbox("metal",face,x,b.h+.91,.018,.172,.212,.068,dark);
        fbox("metal",face,x,b.h+.91,.053,.061,.061,.02,"#b4ad96");
      }
    }else{
      fbox("wood",face,0,yRoof-.36,.26,d+.41,.15,.12,wood);
      fbox("snow",face,0,yRoof-.228,.34,d+.43,.09,.14,SNOWW,{tu:2});
      for(let k=-2;k<=2;k++)fbox("wood",face,k*.68,yRoof-.32,.12,.085,.088,.4,wood);
    }
  }
  for(const sz of [-1,1])for(const sx of [-1,1]){
    const z=cz+sz*(d/2+.16);
    seg("wood",new THREE.Vector3(cx,yRoof+1.07,z),
      new THREE.Vector3(cx+sx*reach,yRoof+1.07-pitch*reach,z),.128,wood);
    // Corner knee braces are overhead. The centre of the ladder stays unobstructed.
    const x=cx+sx*(w/2-.1), edge=cz+sz*(d/2-.1);
    seg("wood",new THREE.Vector3(x,b.h+2.31,edge),
      new THREE.Vector3(x,b.h+2.94,edge-sz*.58),.10,wood);
  }
  for(const sign of [-1,1])
    box("wood",Math.hypot(pitch*reach,reach)+.055,.105,d+.425,cx+sign*reach/2,
      yRoof+1.06-pitch*reach*.5,cz,wood,{rz:-sign*Math.atan(pitch)});
  // Enclosed pendant under the rafters.
  box("metal",.13,.28,.13,cx,b.h+2.84,cz,dark);
  put("metal",new THREE.CylinderGeometry(.11,.235,.12,10),cx,b.h+2.69,cz,dark);
  put("lamp",new THREE.CylinderGeometry(.108,.094,.175,10),cx,b.h+2.55,cz,"#ffdf9e");
  put("metal",new THREE.CylinderGeometry(.113,.098,.043,10),cx,b.h+2.448,cz,dark);
  LAMPS.push([cx,b.h+2.55,cz,1.1]);
}
function radioMast(b){
  const x=b.cx,z=b.cz,H=20,base=b.h,top=base+H;
  const steel="#465152",ivory="#d8dedc",paint="#ad4934";
  box("conc",b.w,b.h,b.d,x,b.h/2,z,"#b9b6ae",{tu:2,ao:true});
  box("snow",b.w+.1,.1,b.d+.1,x,b.h+.05,z,SNOWW);
  // Recessed electrical boxes, ventilation slots and enamel signs on the concrete plinth.
  for(const face of facesOf(b)){
    fbox("metal",face,0,base-.42,.01,1.36,.24,.02,steel);
    kessaStationPlate(face,2,base-.42,.024,1.31);
    fbox("metal",face,0,.947,.009,1.03,1.085,.018,steel);
    for(const s of [-1,1]){
      const u=s*.245;
      fbox("metal",face,u,.95,.021,.472,1,.014,"#748181");
      for(let i=0;i<4;i++)
        fbox("metal",face,u,1.17+i*.054,.028,.345,.028,.02,steel,{rx:.25});
      fbox("metal",face,s*.083,.88,.033,.05,.142,.022,"#263031");
    }
  }
  const point=(k,h)=>{
    const r=(.6-.42*h/H)/Math.SQRT2;
    return new THREE.Vector3(x+(k%4===0||k%4===3?r:-r),base+h,z+(k%4<2?r:-r));
  };
  const bays=12;
  for(let j=0;j<bays;j++){
    const lo=H*j/bays,hi=H*(j+1)/bays,coat=Math.floor(j/2)%2?paint:ivory;
    for(let k=0;k<4;k++){
      seg("metal",point(k,lo),point(k,hi),.085,coat);
      seg("metal",point(k,hi),point(k+1,hi),.052,steel);
      seg("metal",point(k,j%2?lo:hi),point(k+1,j%2?hi:lo),.041,coat);
    }
  }
  // Mount backs, flared reflectors, rim bands and receivers.
  for(const [s,h,r] of [[1,12,.74],[-1,8,.6]]){
    const y=base+h,rot={rz:-s*Math.PI/2};
    box("metal",.67,.14,.158,x+s*.32,y,z,steel);
    put("metal",new THREE.CylinderGeometry(r,r*.28,.33,18),x+s*.68,y,z,ivory,rot);
    put("metal",new THREE.CylinderGeometry(r+.013,r+.013,.062,18),x+s*.815,y,z,steel,rot);
    put("plain",new THREE.CylinderGeometry(r*.948,r*.948,.04,18),x+s*.848,y,z,"#e4e1d8",rot);
    for(const dz of [-1,1])seg("metal",new THREE.Vector3(x+s*.88,y-.21,z+dz*r*.75),
      new THREE.Vector3(x+s*1.27,y,z),.03,steel);
    box("metal",.21,.135,.164,x+s*1.28,y,z,steel);
  }
  for(const s of [-1,1]){
    box("metal",.15,.09,.66,x,top-2,z+.33*s,steel);
    box("plain",.247,1.67,.136,x,top-1.97,z+.66*s,ivory);
  }
  // The upper lattice terminates precisely at the beacon base.
  for(const [y,r,h] of [[0,.32,.13],[.124,.183,.13],[.48,.192,.055]])
    put("metal",new THREE.CylinderGeometry(r,r,h,10),x,top+y,z,steel);
  put("lamp",new THREE.CylinderGeometry(.134,.156,.306,12),x,top+.32,z,"#ff4831");
  LAMPS.push([x,top+.32,z,2.4]);
  for(let k=0;k<4;k++){
    const a=k*Math.PI/2+Math.PI/4,ax=x+Math.cos(a)*7,az=z+Math.sin(a)*7;
    const foot=new THREE.Vector3(ax,.18,az),anchor=point(k,H*.7);
    seg("metal",foot,anchor,.018,steel);
    seg("metal",foot,foot.clone().lerp(anchor,.056),.044,"#c78a39");
    box("conc",.4,.2,.4,ax,.1,az,"#9a9790");
  }
}

// One lazy atlas for Kessa's maintenance fleet. Panels, louvres, wraparound
// glazing and track cleats stay in the same static batch.
function kessaCatFinish() {
  if(!MAT.kessaCat) {
    const map=canvasTex(512,512,g=>{
      const rand=rng32(84590);
      function rect(x,y,w,h,c){g.fillStyle=c;g.fillRect(x,y,w,h);}
      rect(0,0,512,512,"#b3451e");
      // Service panels and their fasteners.
      rect(0,0,512,134,"#e16628");
      for(let x=0;x<512;x+=128) {
        g.strokeStyle="#813119";g.lineWidth=3;g.strokeRect(x+1,5,126,120);
        for(const i of [10,117])for(const j of [15,116]){
          rect(x+i-2,j-2,5,5,"#6e341c");rect(x+i-2,j-2,4,2,"#efc69e");
        }
      }
      for(let i=0;i<9;i++) {
        rect(20,18+10*i,93,6,"#332820");rect(20,18+10*i,93,2,"#fe965d");
        rect(143,18+10*i,93,6,"#332820");rect(143,18+10*i,93,2,"#fe965d");
      }
      rect(265,75,240,27,"#e9d7b7");rect(265,98,240,7,"#2f3d44");
      g.fillStyle="#ffead1";g.font="900 43px sans-serif";g.fillText("KESSA",281,64,177);
      for(let i=0;i<4;i++)rect(463+i*8,31,4,33,"#ffe4a2");
      for(let i=0;i<1900;i++)rect(rand()*512,126-125*rand()**3,.6+rand()**4*12,.5+rand()*2,i%3?"#52291b71":"#ffddae88");
      // Frosted glass with the reflection of the forest and an inset gasket.
      rect(0,134,512,186,"#1a252e");
      const glass=g.createLinearGradient(0,140,0,311);
      for(const [p,c] of [[0,"#334959"],[.43,"#94b2c6"],[.75,"#35495b"],[1,"#1a2631"]])glass.addColorStop(p,c);
      rect(8,143,496,167,glass);
      for(let i=0;i<88;i++){
        const x=16+rand()*480,y=208+rand()*56;
        g.fillStyle="#192b3f71";g.beginPath();g.moveTo(x,y);g.lineTo(x+8,309);g.lineTo(x-8,309);g.fill();
      }
      for(let i=0;i<1750;i++)rect(8+rand()*495,i%2?143+rand()**3*17:308-rand()**3*24,rand()*3,1+rand(),"#c4e5f66a");
      g.fillStyle="#d3ecf825";g.beginPath();g.moveTo(163,143);g.lineTo(245,143);g.lineTo(143,308);g.lineTo(67,308);g.fill();
      // Track plates and radiator grille.
      rect(0,320,512,192,"#1c2224");
      for(let j=0;j<8;j++){
        const y=322+23*j;
        rect(7,y,244,15,"#414345");rect(7,y,244,5,"#767575");
        for(const x of [25,205])rect(x,y+2,17,12,"#20272a");
      }
      for(let i=0;i<25;i++)rect(267+i*9.8,332,4,158,"#495153");
      for(let i=0;i<16;i++)rect(265,334+i*10,238,2,"#667071");
      for(let i=0;i<400;i++)rect(rand()*245,322+rand()*188,rand()*13,rand()*3,"#d2e3ed74");
    });
    map.wrapS=map.wrapT=THREE.ClampToEdgeWrapping;
    MAT.kessaCat=std({map,roughness:.64,metalness:.12});
    SHARED_MATS.add(MAT.kessaCat);SHARED_TEX.add(map);
  }
  if(!BK.kessaCat)BK.kessaCat=new Batch();
}
function snowcat(b) {
  kessaCatFinish();
  // Model points along local -Z. Rotate the complete vehicle together for
  // east-west placements, including the wheels and the canted windscreen.
  const lng=b.d>=b.w,L=lng?b.d:b.w,W=lng?b.w:b.d,yaw=lng?0:Math.PI/2;
  const orange="#be592b",trim="#353a3e",iron="#737576",rubber="#25272a";
  const point=(x,y,z)=>new THREE.Vector3(b.cx+(lng?x:z),y,b.cz+(lng?z:-x));
  function part(mat,geo,x,y,z,col,ry=0,rx=0,rz=0) {
    const p=point(x,y,z);put(mat,geo,p.x,p.y,p.z,col,{ry:ry+yaw,rx,rz,ao:true});
  }
  const block=(w,h,d,x,y,z,c,mat="metal",tilt=0)=>part(mat,new THREE.BoxGeometry(w,h,d),x,y,z,c,0,tilt);
  const skin=(w,h,x,y,z,ry,u,v,du,dv,pitch=0)=>{
    const geo=new THREE.PlaneGeometry(w,h),uv=geo.attributes.uv;
    for(let i=0;i<4;i++)uv.setXY(i,(u+du*uv.getX(i))/512,1-(v+dv*(1-uv.getY(i)))/512);
    part("kessaCat",geo,x,y,z,"#ffffff",ry,pitch);
  };
  const nose=-L*.445,side=W/2;
  block(W-1,.59,L-.39,0,.62,0,trim);
  block(W-.08,.12,L-.16,0,.9,0,trim);
  block(W-.21,.55,L*.453,0,1.21,nose+.2265*L,orange,"plain");
  skin(W-.89,.405,0,1.227,nose-.01,Math.PI,259,323,250,184);
  block(W-.18,.052,L*.45,0,1.495,nose+.226*L,orange);
  // Sloped windshield above the bonnet.
  const shell=new THREE.BoxGeometry(W-.28,1.24,L*.425),P=shell.attributes.position;
  for(let i=0;i<P.count;i++)if(P.getZ(i)<0 && P.getY(i)<0)P.setZ(i,P.getZ(i)-.32);
  shell.computeVertexNormals();
  part("metal",shell,0,1.57,.2125*L,orange);
  skin(W-.405,.668,0,1.822,-.111,Math.PI,1,136,510,181,-Math.atan(.32/1.24));
  block(.041,.66,.054,0,1.818,-.119,trim,"metal",.253);
  skin(W-.43,.59,0,1.832,L*.425+.008,0,1,136,510,181);
  block(W-.18,.064,L*.472,0,2.212,L*.211,trim);
  block(W-.23,.061,L*.458,0,2.266,L*.211,SNOWW,"snow");
  for(const s of [-1,1]){
    const angle=s*Math.PI*.5,tx=s*(side-.29);
    // Rounded track ends and inset running gear.
    block(.485,.689,L-.75,tx,.372,0,rubber);
    for(let i=-2;i<=2;i++){
      const z=i*(L-.78)/4;
      part("metal",new THREE.CylinderGeometry(.338,.338,.504,14),tx,.369,z,trim,0,0,Math.PI/2);
      part("metal",new THREE.CylinderGeometry(.232,.232,.03,14),s*(side-.029),.369,z,"#8e6347",0,0,Math.PI/2);
      part("metal",new THREE.CylinderGeometry(.094,.094,.016,8),s*(side-.011),.369,z,trim,0,0,Math.PI/2);
    }
    for(const y of [.056,.687])block(.51,.1,L-.74,tx,y,0,rubber);
    for(const end of [-1,1])for(let i=0;i<6;i++){
      const a=(i+.5)*Math.PI/6;
      block(.528,.07,.191,tx,.37+.332*Math.cos(a),end*((L-.78)/2+.332*Math.sin(a)),i%2?trim:"#464649","metal",-end*a);
    }
    skin(.506,.509,tx,.392,-L/2+.003,Math.PI,0,321,255,189);
    for(const y of [.19,.69])block(.51,.052,.052,tx,y,-L/2+.083,iron);
    skin(L*.44,.459,s*(side-.099),1.228,nose+L*.227,angle,2,4,251,124);
    skin(.489,.752,s*.566,1.526,nose+.723,0,259,323,250,184,-Math.PI/2);
    block(.035,.024,L*.329,s*.858,1.531,nose+.736,trim);
    block(.068,.258,.03,s*(side+.046),.596,-L/2-.299,"#e9ab5c","metal",.205);
    skin(L*.399,.65,s*(side-.133),1.818,L*.21,angle,1,136,510,181);
    block(.049,.676,.056,s*(side-.143),1.818,L*.269,trim);
    block(.063,.049,.236,s*(side-.113),1.37,L*.068,trim);
    block(.059,.072,.089,s*(side-.118),1.12,L*.023,iron);
    skin(L*.276,.32,s*(side-.134),1.222,L*.253,angle,258,4,252,124);
    for(const h of [.965,1.433])block(.071,.042,L*.403,s*(side-.136),h,L*.21,trim);
    block(.28,.24,.086,s*(side-.281),1.307,nose-.037,trim);
    block(.215,.132,.02,s*(side-.281),1.316,nose-.089,"#ffe4ac","lamp");
    block(.125,.13,.051,s*(side-.25),1.274,L*.429,"#b8331c","lamp");
    // Recovery rack, amber beacon and snow blade linkage.
    block(.04,.092,L*.345,s*(side-.232),2.323,L*.22,trim);
    block(W-.38,.046,.053,0,2.38,L*(.219+s*.134),trim);
    block(.212,.096,.094,s*(side-.388),2.299,-.045,trim);
    block(.154,.054,.023,s*(side-.388),2.307,-.099,"#fff1cd","lamp");
    block(.117,.095,.52,s*.51,.509,-L*.49,iron,"metal",.18);
  }
  part("metal",new THREE.CylinderGeometry(.125,.14,.07,12),0,2.33,L*.214,trim);
  part("lamp",new THREE.CylinderGeometry(.081,.099,.084,12),0,2.406,L*.214,"#ff9e22");
  // The windshield wipers and safety mirrors share the cab's local frame.
  for(const s of [-1,1]){
    const W=s*.88;
    const rod=(x,y,z,x2,y2,z2,d,c)=>seg("metal",point(x,y,z),point(x2,y2,z2),d,c);
    rod(s*.21,1.538,-.218,s*.44,1.78,-.148,.021,trim);
    rod(s*.22,1.72,-.178,s*.672,1.854,-.144,.024,rubber);
    rod(W,1.872,.14,s*1.057,1.936,-.023,.027,trim);
    block(.088,.165,.061,s*1.027,1.939,-.044,trim);
    block(.061,.129,.018,s*1.027,1.939,-.012,iron);
    // Fluted snow blade ribs, frost cap, corner studs and crawler lugs.
    for(let i=0;i<4;i++){
      const x=s*(.1+i*.27);
      block(.026,.402,.035,x,.581,-L*.5-.278,trim,"metal",.205);
    }
    for(let i=0;i<5;i++){
      const z=(i-2)*(L-.78)*.25;
      for(let j=0;j<6;j++){
        const angle=j*Math.PI/3;
        block(.031,.046,.046,s*(side-.029),.369+.168*Math.cos(angle),z+.168*Math.sin(angle),trim);
      }
    }
    block(.111,.12,.022,s*(side-.25),1.425,L*.429,trim);
    block(.107,.03,.226,s*(side-.134),1.042,L*.282,trim);
  }

  block(W+.38,.504,.124,0,.593,-L*.5-.209,"#7b8284","metal",.205);
  block(W+.39,.071,.091,0,.369,-L*.5-.285,trim);
  block(W+.376,.041,.113,0,.836,-L*.5-.167,SNOWW,"snow");
}

// The palisade follows the same uninterrupted play limits as the native
// collision box. Both ends of the road terminate at a braced timber wall.
function kessaPerimeter(){
  kessaSpruceMaterials();
  const square=HALF+.25,n=Math.ceil(2*HALF/.42),beam="#997761";
  const r=rng32(8581);
  const poles=new THREE.CylinderGeometry(.222,.228,1,8,1,true);
  const snow=new THREE.CylinderGeometry(.147,.235,1,8,1,false);
  for(const f of facesOf({x0:-square,x1:square,z0:-square,z1:square})){
    for(let i=0;i<n;i++){
      const u=f.W*((i+.5)/n-.5),[x,z]=fpoint(f,u,0);
      // Keep one palette draw for every original post. The cap and
      // height variation use their own stream, independent of the map.
      const c=pick(["#f2e1ce","#e1ccba","#cebbb0"]);
      const centre=f.nx&&Math.abs(u)<3.31;
      const h=centre ? 3.62 : 2.86+.121*Math.sin(u)+.365*r();
      const cap=.077+.111*r();
      put("kessaBark",poles,x,h*.5,z,c,{sy:h,ry:i*Math.PI*.25});
      put("snow",snow,x,h+cap*.48,z,SNOWW,{sy:cap});
    }
    for(const y of [1.24,2.34]){
      fbox("wood",f,0,y,-.23,f.W,.16,.105,beam,{tu:2});
      fbox("snow",f,0,y+.098,-.23,f.W,.05,.114,SNOWW,{tu:3});
    }
    for(let i=-7;i<=7;i++){
      const u=i*4;
      if(!u&&f.nx)continue;
      fbox("wood",f,u,1.51,-.262,.219,3.02,.162,beam);
      fbox("snow",f,u,3.057,-.26,.234,.12,.192,SNOWW);
      for(const y of [1.24,2.34])
        fbox("metal",f,u,y,-.347,.087,.066,.043,"#7f7d75");
    }
    // Let the edge roll up into the pilings. The drift ends below the
    // ground plane so its surface never fights the packed snow.
    const bank=new THREE.PlaneGeometry(f.W,1,188,6);
    const {position:p,uv}=bank.attributes;
    const ao=new Float32Array(p.count);
    for(let i=0;i<p.count;i++){
      const u=p.getX(i),t=uv.getY(i);
      const ripple=Math.sin(u*2.34+t*.6)+.64*Math.sin(u*5.17+t*1.64);
      const edge=.63+.21*Math.sin(u*.55)+.18*hash3(Math.floor(u*.5),1,f.cz,117)+.073*ripple;
      const h=edge*(f.nx ? .57+.43*Math.min(1,Math.abs(u)/3.2):1);
      p.setXYZ(i,-u,h*t*t*(1.27-.27*t)+.015*ripple*t-.011,-(1-t)*(1.034+h*.56+.068*ripple));
      uv.setXY(i,u/3.7,t*.45);ao[i]=.69-.21*t*t+.027*ripple;
    }
    bank.computeVertexNormals();bank.userData.hearthLight=ao;
    fput("snow",bank,f,0,0,0,"#d7e1fa");
    if(!f.nx)continue;
    // A survey marker across the blind end of the road. Continue full
    // height timber behind it, with no false opening in the fence.
    const inward=face(f.id,f.cx,f.cz,-f.nx,0,f.W);
    for(const side of [-1,1]){
      const u=side*3.2;
      fbox("wood",f,u,2.04,-.18,.298,4.08,.38,beam);
      fbox("metal",f,u,3.58,-.386,.262,.64,.143,"#353e41");
      fbox("lamp",f,u,3.58,-.47,.203,.386,.048,"#ffdfaa");
      fbox("metal",f,u,3.846,-.386,.328,.076,.368,"#434947");
      fbox("snow",f,u,3.913,-.386,.359,.071,.373,SNOWW);
      fbox("wood",f,side*1.6,1.74,-.278,3.95,.124,.071,beam,{rz:-side*.72});
      for(const y of [1.24,2.34]){
        fbox("metal",f,u,y,-.356,.353,.223,.075,"#5f5c5a");
        for(const shift of [-.12,.12])fbox("metal",f,u+shift,y,-.405,.047,.048,.028,"#2d2621");
      }
    }
    fbox("wood",f,0,3.842,0,7.14,.71,.56,beam);
    fbox("metal",f,0,3.012,-.345,.58,.314,.069,"#544538");
    for(const sign of [-1,1]){
      for(const dv of [.101,.208])
        fbox("metal",f,dv*sign,3.13-dv,-.398,.054,.054,.044,"#302722");
    }
    kessaSnowCap(inward,0,4.18,0,7.38,.215,.67);
    fbox("metal",f,0,3.84,-.306,4.29,.591,.078,"#4a5052");
    kessaStationPlate(inward,3,3.84,.352,4.19);
  }
}
