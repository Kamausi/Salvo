// Harra Wells and Qarat Basin. This is render-only dressing. The map's
// native boxes own all collision and determine where the stalls and palms go.
// Materials are cached across map changes, vertex batches belong to one map.
function oasisMaterial(key, map, options, relief = 0) {
  if (relief) RELIEF_OF.set(map, relief);
  const material = std({ map, ...options });
  MAT[key] = material;
  SHARED_MATS.add(material);
  for (const tex of [map, material.normalMap, material.roughnessMap]) {
    if (tex) SHARED_TEX.add(tex);
  }
  BK[key] = new Batch();
}

// Shared desert vegetation. The cutout's spine, leaflets and tears also
// determine the sun shadow. Build only on first visit to either desert.
let FROND_DEPTH=null;
// Date-palm petioles are pruned in a spiral, leaving uneven, layered
// shoulders with longitudinal fibres. Wrap scars and their frayed edges
// over the seam so each trunk can take a different turn through the sheet.
function dateScars(g,w,h){
  const r=rng32(75241);
  g.fillStyle='#7f674e';g.fillRect(0,0,w,h);
  for(let j=0;j<17;j++){
    for(let k=0;k<9;k++){
      const x=(k+.48*(j%2)+.37*r())*w/9;
      const y=(j+.57*r()+k*.07)*h/17;
      const width=(.57+r()*.21)*w/9, height=(.81+.56*r())*h/17;
      const tilt=.67*(r()-.5),value=.7+.26*r(),chip=(r()-.5)*.6;
      for(const X of [x-w,x,x+w])for(const Y of [y-h,y,y+h]){
        if(X< -90||Y< -100||X>w+90||Y>h+100)continue;
        const scar=rng32(9882+j*37+k);
        g.save();g.translate(X,Y);g.rotate(tilt);g.scale(width,height);
        g.beginPath();g.moveTo(-.96,-.24);g.lineTo(-.91,-.44);
        for(let i=0;i<=9;i++)g.lineTo(-.96+i*.209,-.39-.19*scar()+.13*Math.sin(i*.55));
        g.lineTo(.89,-.12);g.lineTo(.61,.36);
        g.lineTo(chip+.21,.59);g.lineTo(chip-.11,.48);g.lineTo(-.6,.39);
        g.closePath();g.globalAlpha=value;
        const ridge=g.createLinearGradient(0,-.5,0,.63);
        for(const [t,col] of [[0,'#e8d9b6'],[.12,'#b2a181'],[.28,'#998063'],[.64,'#8d745a'],[1,'#564332']])
          ridge.addColorStop(t,col);
        g.fillStyle=ridge;g.fill();g.clip();
        for(let i=0;i<73;i++){
          const u=scar()*2-1,v=scar()-.68;
          const shade=i%3?'#4a331f6c':'#f9e8c29b';
          g.lineWidth=.012+.044*scar();g.strokeStyle=shade;
          g.beginPath();g.moveTo(u,v);
          g.lineTo(u+(chip-u)*(.16+.27*scar()),v+.19+.58*scar());g.stroke();
        }
        g.restore();
      }
    }
  }
  const image=g.getImageData(0,0,w,h),data=image.data,source=data.slice();
  const wrap=(x,n)=>(x+n)%n;
  // Warp the fibre grain at two scales. This relief also drives the bark
  // normal map, preserving fine splits on the shaded side of the trunk.
  for(let j=0;j<h;j++)for(let i=0;i<w;i++){
    const a=i*2*Math.PI/w,b=j*2*Math.PI/h;
    const x=wrap(i+Math.round(5*Math.sin(5*b+9*a)+2*Math.cos(64*b+21*a)),w);
    const y=wrap(j+Math.round(7*Math.sin(6*a+2*b)+2*Math.cos(43*a-17*b)),h);
    const d=(j*w+i)*4,s=(y*w+x)*4;
    const n=(r()-.5)*53+.7*(r()-.5)*22+11*Math.sin(2*a+5*b);
    for(let k=0;k<3;k++)data[d+k]=source[s+k]+n;
  }
  g.putImageData(image,0,0);
}

function datePalmSurfaces(){
  if(MAT.frond)return;
  const rand=rng32(59434);
  const bark=canvasTex(512,512,dateScars);
  const fronds=canvasTex(512,512,(g)=>{
    // Separate leaflet groups, half-ripped tips and a central yellow rib.
    for(let k=0;k<2;k++){
      g.save();g.translate(128+256*k,512);
      for(const side of [-1,1]){
        for(let i=0;i<83;i++){
          const t=(i+rand())/84, y=-42-t*435, l=Math.sin(.23+t*2.8)**.65;
          const x=side*118*l*(.78+.21*rand())*(rand()<.08?.48:1);
          const v=y-Math.min(505+y,(42+rand()*67)*l),bend=(rand()-.5)*21;
          const tip=Math.min(0,v+bend*.6);
          const gr=g.createLinearGradient(0,y,x,tip);
          gr.addColorStop(0,"#879376");gr.addColorStop(.35,"#d1dcca");
          gr.addColorStop(.83,"#fffbe5");gr.addColorStop(1,"#c7b182");
          g.fillStyle=gr;g.beginPath();g.moveTo(0,y+4);
          g.quadraticCurveTo(.65*x,.52*(y+v)+bend+6,x,tip);
          g.quadraticCurveTo(.65*x,.52*(y+v)+bend-3,0,y-2);g.closePath();g.fill();
          g.strokeStyle=i%3?"#343c2648":"#e5efcb8e";g.lineWidth=1.12;g.stroke();
        }
      }
      g.fillStyle="#ffe6a0";g.beginPath();g.moveTo(-5,-1);g.lineTo(0,-508);g.lineTo(5,-1);g.fill();
      g.restore();
    }
  });
  fronds.wrapS=fronds.wrapT=THREE.ClampToEdgeWrapping;
  const leaf={map:fronds,side:THREE.DoubleSide,alphaTest:.39};
  FROND_DEPTH=new THREE.MeshDepthMaterial({...leaf,depthPacking:THREE.RGBADepthPacking});
  SHARED_MATS.add(FROND_DEPTH);
  oasisMaterial('frond',fronds,{ ...leaf, roughness:.78 });
  oasisMaterial('dateBark',bark,{roughness:1},.53);
}

// Indexed strips. Independent reach, rise, droop and lateral twist keep the
// crown three-dimensional from street level as well as high viewpoints.
function dateSpray(x,y,z,s,a,reach,lift,fall,tint,r,near){
  const c=Math.cos(a),d=Math.sin(a),N=near?8:5;
  const phase=r()*6.28,curve=(r()-.5)*.84,variant=r()<.5?0:.5;
  const p=[],uv=[],idx=[];
  for(let i=0;i<=N;i++){
    const t=i/N,f=Math.sin(t*Math.PI),along=reach*t*(1.46-.46*t);
    const altitude=lift*t*(2-t)-fall*t*t;
    const width=(.28+.21*f)*Math.min(1,reach*.68);
    const roll=.44*Math.sin(phase+t*3.7);
    for(let j=-1;j<=1;j++){
      const across=curve*t*t+j*width;
      p.push(x+s*(c*along-d*across), y+s*(altitude+width*(roll*j-Math.abs(j)*(.2+.34*t))), z+s*(d*along+c*across));
      uv.push(variant+.25+j*.244,.008+t*.984);
      if(i<N&&j<1){
        const u=i*3+j+1;
        idx.push(u,u+1,u+3,u+1,u+4,u+3);
      }
    }
  }
  const g=new THREE.BufferGeometry();
  g.setAttribute("position",new THREE.Float32BufferAttribute(p,3));
  g.setAttribute("uv",new THREE.Float32BufferAttribute(uv,2));
  g.setIndex(idx);g.computeVertexNormals();
  BK.frond.add(g,IDENT,tint,false);
}

// A low fibrous root collar meets the sand. The irregular flutes finish
// below ankle height, leaving the native trunk silhouette clear.
function dateFoot(x,y,z,s,radius,lean){
  const ring=new THREE.CylinderGeometry(1,1,1,18,2,true);
  const {position,uv}=ring.attributes;
  for(let i=0;i<position.count;i++){
    const a=uv.getX(i)*Math.PI*2;
    const t=1-uv.getY(i);
    const flute=.5+.3*Math.sin(7*a+lean)+.2*Math.sin(5*a-lean);
    const R=radius+s*(-.016+.058*t+.16*t*t*flute);
    position.setXYZ(i,position.getX(i)*R,s*(.14-.16*t+.078*flute*(1-t)),position.getZ(i)*R);
    uv.setXY(i,uv.getX(i),.13*uv.getY(i));
  }
  ring.computeVertexNormals();
  put('dateBark',ring,x,y,z,'#b59a73',{ao:true});
  // Sand and grit accumulate against the windward side.
  const chip=new THREE.IcosahedronGeometry(1,0);
  for(let i=0;i<7;i++){
    const a=i*2.4+lean,d=radius+s*(.117+.092*Math.sin(a)),size=.027+.019*Math.cos(5*a);
    put('plain',chip,x+d*Math.cos(a),y+.003,z+d*Math.sin(a),i%3?'#bd9667':'#9a7353',
        {sx:1.8*size,sy:size*.66,sz:size,ry:a,ao:true});
  }
}

// A few lifted stubs at arm's length give broken silhouettes and grazing
// light to the otherwise smooth trunk. Follow the same lean as the trunk.
function dateStubs(x,y,z,s,base,H,dx,dz,lean){
  if(qLevel<2)return;
  const r=rng32(519+Math.floor(997*lean)),p=[],uv=[],light=[],index=[];
  for(let j=0;j<13;j++)for(let k=0;k<6;k++){
    if(r()<.46)continue;
    const a=(k+(j%2)*.5+r()*.31)*Math.PI/3+lean;
    const height=(j+.25+.43*r())*.247+.24;
    const width=.3+.21*r(),size=.13+.076*r(),depth=.021+.021*r();
    const start=p.length/3,u=r(),v=r();
    function point(da,dh,dr,value){
      const angle=a+da,lift=height+dh,t=lift/H;
      const radius=base+s*(-.106*t+.04*(1-t)**12+dr);
      p.push(Math.sin(angle)*radius+dx*t**3,lift,Math.cos(angle)*radius+dz*t**3);
      light.push(value);uv.push(u+da*.094,v+dh*.43);
    }
    point(-width,.018,-.021,.66);point(-.14,-size,-.018,.48);
    point(width,.01,-.018,.84);point(.032,.037,depth,1.04);
    point(.08,.079,-.028,1.17);
    index.push(start,start+1,start+3,start+3,start+1,start+2,
      start,start+3,start+4,start+3,start+2,start+4);
  }
  const geo=new THREE.BufferGeometry();
  geo.setAttribute('position',new THREE.Float32BufferAttribute(p,3));
  geo.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
  geo.userData.hearthLight=light;geo.setIndex(index);geo.computeVertexNormals();
  put('dateBark',geo,x,y,z,'#d2b78f');
}

function palm(x,z,s,lean,groundY=0){
  datePalmSurfaces();
  const r=rng32(Math.floor(hash3(x,lean,z,137)*4294967296));
  const near=Math.max(Math.abs(x),Math.abs(z))<=HALF;
  const Q=MAPID===5,H=((Q?7.82:7.94)+1.31*Math.cos(lean*3))*s;
  const baseRadius=(Q?.217:.196)*s;
  const offset=(.45+1.88*r())*s, dx=Math.cos(lean)*offset,dz=Math.sin(lean)*offset;
  const tier=near?26:10, trunk=new THREE.CylinderGeometry(1,1,H,near?12:7,tier);
  const pos=trunk.attributes.position,tex=trunk.attributes.uv;
  const light=trunk.userData.hearthLight=new Float32Array(pos.count);
  // The lower metre stays on the native tree axis. Above head height the
  // individually tapered rings lean together, avoiding gaps between sections.
  for(let i=0;i<pos.count;i++){
    const t=Math.min(1,Math.max(0,pos.getY(i)/H+.5)),bend=t*t*t;
    const angle=2*Math.PI*tex.getX(i);
    const nub=.009*Math.cos(9*angle-t*99)+.007*Math.sin(7*angle+t*38);
    light[i]=(.46+.54*Math.min(1,t*13))*(1-.56*t**6)*(.98+.081*Math.cos(4*angle-t*11));
    const radius=baseRadius+s*(-.106*t+.131*t**9+.04*(1-t)**12+nub);
    pos.setXYZ(i,radius*pos.getX(i)+dx*bend,pos.getY(i),radius*pos.getZ(i)+dz*bend);
    tex.setXY(i,tex.getX(i)+.063*Math.sin(t*5)+lean,tex.getY(i)*3.43+.31*lean);
  }
  trunk.computeVertexNormals();
  put("dateBark",trunk,x,groundY+H*.5,z,"#d7c8b3",{ao:true});
  const X=x+dx,Z=z+dz,Y=groundY+H;
  put("dateBark",new THREE.SphereGeometry(.34*s,9,6),X,Y-.03*s,Z,"#af8964",{sy:1.35});
  const phase=r()*Math.PI*2;
  // Preserve the layout generator's eleven original palette draws per tree.
  for(let i=0;i<11;i++){
    const tint=pick(["#778842","#637744","#8e984b","#92904c"]);
    const a=phase+i*2*Math.PI/11+r()*.29;
    dateSpray(X,Y,Z,s,a,2.16+r()*.65,.79+r()*.62,2.04+r()*1.46,tint,r,near);
  }
  for(let i=0;i<(near?15:10);i++){
    const t=i/(near?14:9);
    const tint=["#597a3c","#72904b","#708643","#94a754"][Math.floor(r()*4)];
    dateSpray(X,Y+.07*s,Z,s,phase+i*2.4,2.67-1.85*t+.26*r(),1.64+t+.35*r(),1.28*(1-t)+.43*r(),tint,r,near);
  }
  if(!near)return;
  dateFoot(x,groundY,z,s,baseRadius,lean);
  dateStubs(x,groundY,z,s,baseRadius,H,dx,dz,lean);
  for(let j=0;j<6;j++){
    const a=phase+j*Math.PI/3;
    dateSpray(X,Y-.12*s,Z,s,a,.9+r()*.72,.12,1.69+.95*r(),j%2?"#9e783d":"#ab914f",r,true);
  }
  const fruit=new THREE.IcosahedronGeometry(.054*s,0);
  for(let i=0;i<3;i++){
    const a=phase+i*2.095,u=X+.43*s*Math.cos(a),v=Z+.43*s*Math.sin(a);
    const h=Y-(.47+.2*r())*s;
    seg("plain",new THREE.Vector3(X,Y,Z),new THREE.Vector3(u,h,v),.043*s,"#877032");
    for(let k=0;k<9;k++){
      const t=k/9,w=s*(.098-.058*t);
      put("plain",fruit,u+w*Math.cos(k*2.4),h-t*.29*s,v+w*Math.sin(k*2.4),
          ["#be6d1d","#d39227","#915322"][k%3],{sy:1.65});
    }
  }
}

// Counter skirts, awnings and valances all share a single woven textile sheet.
// Seeded wear and variation are independent of the map's placement stream.
function oasisWeave(){
  if(MAT.oasisRug)return;
  const r=rng32(30178),map=canvasTex(512,512,g=>{
    for(let cell=0;cell<4;cell++){
      const [body,edge,light,accent]=[
        ["#8c342c","#362a28","#e0c99c","#ae803e"],
        ["#9e4234","#692f29","#ddbc91","#9c7747"],
        ["#24595e","#18333b","#e8d3ac","#be693c"],
        ["#e0bc80","#723a2f","#f7e2ba","#264751"]
      ][cell];
      g.save();g.translate((cell%2)*256,Math.floor(cell/2)*256);
      g.beginPath();g.rect(0,0,256,256);g.clip();
      function band(y,h,c){g.fillStyle=c;g.fillRect(0,y,256,h);}
      band(0,256,body);
      const diamond=(x,y,R,c)=>{
        g.fillStyle=c;g.beginPath();g.moveTo(x-R,y);g.lineTo(x,y-R*.86);g.lineTo(x+R,y);g.lineTo(x,y+R*.86);g.fill();
      };
      for(const y of [35,221]){
        band(y-32,64,edge);band(y-29,58,light);band(y-27,54,accent);band(y-21,42,edge);
        for(let x=0;x<256;x+=32){diamond(x+16,y,15,light);diamond(x+16,y,10,accent);diamond(x+16,y,5,edge);}
        for(const v of [-1,1])band(y+v*37,3,light);
      }
      band(97,62,light);band(103,50,accent);band(108,40,light);
      for(let x=0;x<=256;x+=32){diamond(x,128,15,edge);diamond(x,128,8,body);diamond(x,128,4,light);}
      for(let i=0;i<256;i+=2){
        band(i,1,"#39171420");g.fillStyle="#fff3be28";g.fillRect(i,0,1,256);
      }
      for(let i=0;i<850;i++){g.fillStyle=r()<.5?"#3a17142e":"#ffedba41";g.fillRect(r()*256,r()*256,r()*9,.9);}
      for(let i=0;i<12;i++){
        const x=i*256/12,shade=g.createLinearGradient(x,0,x+22,0);
        shade.addColorStop(0,"#25121036");shade.addColorStop(.54,"#fff4d014");shade.addColorStop(1,"#25121036");
        g.fillStyle=shade;g.fillRect(x,0,22,256);
      }
      g.restore();
    }
  });
  map.wrapS=map.wrapT=THREE.ClampToEdgeWrapping;
  oasisMaterial('oasisRug',map,{roughness:1,side:THREE.DoubleSide});
}
function oasisSurface(key,size,relief,draw){
  if(!MAT[key])oasisMaterial(key,canvasTex(size,size,draw),{},relief);
}
function marketFrame(b){
  const along=b.w>=b.d,L=Math.max(b.w,b.d),D=Math.min(b.w,b.d),yaw=along?0:-Math.PI/2;
  function pt(u,y,v){return new THREE.Vector3(b.cx+(along?u:-v),y,b.cz+(along?v:u));}
  function solid(mat,w,h,d,u,y,v,c){
    const p=pt(u,y,v);box(mat,w,h,d,p.x,y,p.z,c,{ry:yaw,local:true,tu:1,ao:true});
  }
  // Each cloth is a small curved patch, sagging between its own attachments.
  function cloth(width,depth,u,y,v,cell,drop,skirt=0,tilt=0){
    const segs=Math.max(8,Math.ceil(width*6)),geo=new THREE.PlaneGeometry(1,1,segs,skirt?2:6);
    const {position:P,uv}=geo.attributes;
    for(let i=0;i<P.count;i++){
      const a=uv.getX(i),t=1-uv.getY(i),sag=Math.sin(a*Math.PI);
      const wrinkle=Math.sin(a*segs*.86)*.012 + Math.sin(a*segs*1.86)*.006;
      const Y=skirt?-t*(depth+wrinkle)-drop*sag:tilt*(t-.5)-drop*sag-.029*Math.sin(t*Math.PI)+wrinkle;
      const Z=skirt?skirt*(wrinkle-.018*Math.sin(t*Math.PI)):(t-.5)*depth;
      P.setXYZ(i,(a-.5)*width,Y,Z);
      uv.setXY(i,((cell%2)*256+2+a*252)/512,1-((cell>>1)*256+2+t*252)/512);
    }
    geo.computeVertexNormals();
    const p=pt(u,y,v);put("oasisRug",geo,p.x,y,p.z,"#ffffff",{ry:yaw});
  }
  return {pt,L,D,solid,cloth};
}
function soukAwning(b){
  oasisWeave();
  const {pt,solid,cloth,L,D}=marketFrame(b);
  const n=Math.round(L/1.3),w=L/n,y=b.h-.045;
  const harra=MAPID===3, style=harra?0:2;
  for(let i=0;i<n;i++){
    const u=-L/2+w*(i+.5),col=(i%2)?3:style;
    cloth(w-.016,D,u,y,0,col,.084,0,.048);
    for(const s of [-1,1]){
      cloth(w-.015,.108,u,y+s*.024,s*D/2,col,.084,s);
      const rope=pt(u-w/2+.05,y+s*.024,s*(D/2-.018));
      seg("metal",rope,pt(u-w/2+.05,y-.162,s*(D/2-.018)),.018,"#67523a");
    }
  }
  for(const s of [-1,1]){
    solid("wood",L,.078,.083,0,b.y0+.047,s*(D/2-.125),"#705337");
    if(!harra){
      // Qarat's long span bridges two house corners. Seat crossbeams in
      // those facades above player height, clear of the passage beneath.
      // Across a north/south frame the local depth runs toward -X.
      const toward=-Math.sign(b.cx),u=s*(L/2-.035);
      solid("wood",.144,.144,D+1.16,u,b.y0+.08,toward*.58,"#624426");
      solid("metal",.192,.218,.18,u,b.y0+.08,toward*(D/2+.97),"#745236");
      seg("wood",pt(u,b.y0-.39,toward*(D/2+1.055)),
         pt(u,b.y0+.08,toward*(D/2+.16)),.079,"#795134");
    }else{
      // Back to the adobe wall, never down through the market below.
      const toward=Math.sign(b.cz),u=s*(L/2-.11);
      seg("wood",pt(u,b.y0-.31,toward*D/2),pt(u,b.y0+.04,0),.064,"#65462e");
    }
  }
  for(let i=0;i<=n;i++){
    const u=(i-n/2)*w;
    solid("wood",.049,.051,D,u,y-.035,0,"#926739");
    for(const s of [-1,1])solid("wood",.05,y-b.y0,.054,u,(y+b.y0)/2,s*(D/2-.125),"#72502d");
  }
}
// Woven grain sacks share one natural jute texture. Threads and an
// interrupted mill stripe run around the actual lathed bag profile.
function harraBurlap(g,w,h){
  const r=rng32(70553);
  g.fillStyle='#d8bc91';g.fillRect(0,0,w,h);
  for(let i=0;i<h;i+=3){
    g.fillStyle=i%2?'#702f1757':'#5c2f1c3a';g.fillRect(0,i,w,1);
    g.fillStyle='#ffeebb88';g.fillRect(0,i+1,w,1);
  }
  for(let j=0;j<w;j+=3){
    for(let i=0;i<h;i+=6){
      const y=i+(j%2)*3;
      g.fillStyle='#61402082';g.fillRect(j,y,1,3);
      g.fillStyle='#ffe4b2a4';g.fillRect(j+1,y,1,3);
    }
  }
  const image=g.getImageData(0,0,w,h),d=image.data;
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    const k=(y*w+x)*4,grain=(r()-.5)*43;
    const stripe=(y>104&&y<120||y>127&&y<131||y>97&&y<101)?r()*.7+.17:0;
    d[k]=d[k]*(1-.79*stripe)+grain;d[k+1]=d[k+1]*(1-.43*stripe)+grain;
    d[k+2]=d[k+2]*(1-.19*stripe)+grain;
  }
  g.putImageData(image,0,0);
}

// Shaded backcloth hangs directly behind the produce on the wall-backed
// stands only. The open-sided counters retain their original sightlines.
function harraDrapery(pt,front,L,D,cell,r){
  const g=new THREE.PlaneGeometry(1,1,36,7),{position:p,uv}=g.attributes;
  const light=g.userData.hearthLight=new Float32Array(p.count), rear=-front*(D*.5-.053);
  function hem(x,t){
    const fold=Math.sin(42*x+1.3*t)+.51*Math.sin(87*x-.7*t);
    return pt((x-.5)*(L-.21),2.468-.717*t-.064*Math.sin(Math.PI*x)+.021*t*fold,
      rear+front*(.03*fold+.029*t));
  }
  for(let i=0;i<p.count;i++){
    const x=uv.getX(i),t=1-uv.getY(i),v=hem(x,t);
    p.setXYZ(i,v.x,v.y,v.z);
    uv.setXY(i,(cell*256+4+t*248)/512,1-(5+245*x)/512);
    light[i]=(.53+.29*t)*(.91+.21*Math.cos(42*x+1.3*t));
  }
  g.userData.hearthLight=light;g.computeVertexNormals();
  put('oasisRug',g,0,0,0,'#f5dfca');
  for(let i=0;i<38;i++){
    const p=hem((i+.5)/38,1);
    seg('plain',p,p.clone().add(new THREE.Vector3(.013*r(),-.025-.048*r(),.008)),.009,i%3?'#cca371':'#863528');
  }
  // Peppers tied in bunches on the inside of the end posts.
  const pepper=new THREE.SphereGeometry(1,6,4);
  const P=pepper.attributes.position;
  for(let i=0;i<P.count;i++){
    const t=P.getY(i),k=.81+t*.37;
    P.setXYZ(i,P.getX(i)*k-.34*t*t,t,P.getZ(i)*k);
  }
  pepper.computeVertexNormals();
  for(const end of [-1,1]){
    const X=end*(L*.5-.196),y=2.27-.07*r();
    seg('plain',pt(X,2.485,0),pt(X,y-.29,0),.012,'#946837');
    for(let i=0;i<11;i++){
      const a=2.4*i,p=pt(X+.05*Math.cos(a),y-.028*i,.05*Math.sin(a));
      seg('plain',pt(X,p.y+.054,0),new THREE.Vector3(p.x,p.y+.053,p.z),.009,'#80743c');
      put('plain',pepper,p.x,p.y,p.z,i%3?'#b43719':'#812519',
        {sx:.022,sy:.063+r()*.037,sz:.024,rz:.5*Math.sin(a),rx:.6*Math.cos(a)});
    }
  }
}

// Fruit skins darken at contact and dip around the stem. Smooth normals
// cost fewer vertices than duplicating every triangle of a geodesic ball.
function harraFruit(upper){
  const geo=new THREE.SphereGeometry(1,upper?8:7,upper?6:4),{position:p}=geo.attributes;
  const shade=geo.userData.hearthLight=new Float32Array(p.count);
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),y=p.getY(i),z=p.getZ(i);
    const radius=1+.033*Math.cos(Math.atan2(z,x)*5)+.056*y;
    p.setXYZ(i,x*radius,y>.99?.846:y*.96,z*radius);
    shade[i]=y>.99?.33:.32+.85*Math.max(0,.37+y*.83)+.056*x;
  }
  return geo;
}

// A grocer works against the back wall of the Harra souk. Position the sacks
// under the counter and the shelf over its back edge to keep the aisle clear.
function harraGrocer(b,cell,r){
  const {pt,L,D,solid,cloth}=marketFrame(b);
  const across=b.w>=b.d,front=across?-Math.sign(b.cz):Math.sign(b.cx);
  const stall=face("stall",b.cx,b.cz,across?0:-1,across?1:0,L);
  oasisSurface('harraSack',256,.35,harraBurlap);
  if(across)harraDrapery(pt,front,L,D,cell,rng32(20051+b.i));
  const bins=Math.floor((L-.1)/.5),step=(L-.12)/bins;
  const beam="#f7efe2",sun="#fff5de";
  const rough=(w,h,d,x,y,z,tint=beam)=>solid("planks",w,h,d,x,y,z,tint);
  rough(L,.101,D,0,.90,0);
  for(const s of [-1,1]){
    rough(L,.079,.077,0,.812,s*(D/2-.07));
    rough(L,.073,.067,0,2.49,s*(D/2-.07));
    for(const t of [-1,1]){
      const u=s*(L/2-.063),v=t*(D/2-.065);
      oasisBoard(stall,u,1.255,v,.086,2.51,.094,beam);
      seg("wood",pt(u,2.165,v),pt(u-s*.267,2.48,v),.054,"#ba9373");
      rough(.101,.067,.102,u,2.42,v);
    }
  }
  // The weft continues down the lip, with an uneven stitched hem.
  const length=L+.80,width=D+.737;
  cloth(length,width,0,2.558,0,cell,.124,0,-front*.083);
  for(const t of [-1,1])cloth(length,.202,0,2.558-t*front*.0415,t*width*.5,cell,.114,t);
  const cord=rng32(603+b.i);
  for(let i=0;i<54;i++){
    const x=(i+.5)/54,y=2.314-.114*Math.sin(Math.PI*x),u=length*(x-.5);
    const a=pt(u,y+.02,front*width*.5);
    seg('plain',a,pt(u+.016*cord(),y-.035-.031*cord(),front*width*.5),.012,i%3?'#dcb37e':'#99492e');
  }
  rough(.076,.063,width,0,2.46,0);
  for(const t of [-1,1]){
    rough(.074,.074,width,t*(length*.5-.102),2.496,0);
    const u=t*(length*.5-.09);
    for(let j=0;j<3;j++){
      const a=pt(u,2.41,front*(width*.5-.015)),b=a.clone();
      b.y-=.146+.018*j;b.x+=.017*t*j;
      seg("plain",a,b,.011,"#b0a077");
    }
  }
  const sack=(u,v,scale,color)=>{
    const profile=[[.02,-.014],[.178,.004],[.209,.075],[.218,.343],[.201,.408],
      [.155,.476],[.072,.522],[.055,.538],[.111,.598],[.017,.557]];
    const g=new THREE.LatheGeometry(profile.map(([x,y])=>new THREE.Vector2(x*scale,y*scale)),14);
    const {position:p,uv}=g.attributes;
    const occlusion=g.userData.hearthLight=new Float32Array(p.count);
    for(let i=0;i<p.count;i++){
      const angle=uv.getX(i)*Math.PI*2,level=p.getY(i)/scale;
      occlusion[i]=(.35+.55*Math.min(1,level*8))*(.87+.14*Math.sin(6*angle+level*2));
      const k=1+.064*Math.sin(6*angle+level*2)+.037*Math.sin(11*angle-level*3);
      p.setXYZ(i,p.getX(i)*k+level*.052,p.getY(i)+Math.max(0,level-.44)*.15*Math.sin(4*angle),p.getZ(i)*k*.88);
      uv.setXY(i,uv.getX(i)*4,level*2.15);
    }
    g.computeVertexNormals();
    const P=pt(u,0,v);
    put("harraSack",g,P.x,.01,P.z,color,{ao:true});
    put("plain",new THREE.TorusGeometry(.063*scale,.012,5,12),P.x+.028,.535*scale+.01,P.z,"#80542f",{rx:Math.PI/2});
  };
  // Open slats, nailed corners, and three cloth sacks showing below the shelf.
  for(let i=0;i<2;i++){
    const x=front*(L*.26-.1)+.051*i;
    const tint=i?beam:sun;
    const y=.174+i*.357;
    rough(.73,.294,.57,x,y,0,"#806244");
    for(const side of [-1,1]){
      for(const j of [-1,0,1])rough(.852,.095,.042,x,y+j*.112,side*.308,tint);
      for(const s of [-1,1])oasisBoard(stall,x+s*.36,y,side*.335,.079,.337,.052,beam);
    }
  }
  for(let i=0;i<3;i++)
    sack(-front*(L*.43-.215-.38*(i%2)),front*(i<2?D*.25:-D*.21),.92+r()*.32,
      ["#f3d9b4","#d9b88a","#ffe9c8"][i]);
  const fruit=new THREE.IcosahedronGeometry(1,0);
  const round=harraFruit(true),packed=harraFruit(false);
  function crate(u,v,y,base,count){
    // Keep the fruit contained even in the narrowest stall.
    const half=step*.48,depth=Math.min(.21,D*.212);
    rough(half*2,.127,depth*2,u,y+.069,v,"#69533d");
    for(const s of [-1,1]){
      for(const high of [.039,.114]){
        rough(half*2,.062,.02,u,y+high,v+s*depth,high<.05?beam:sun);
        rough(.021,.063,depth*2,u+s*half,y+high,v);
        const tack=pt(u+s*(half-.038),y+high,v+front*(depth+.013));
        put('metal',fruit,tack.x,tack.y,tack.z,'#533e29',{sx:.008,sy:.008,sz:.008});
      }
      for(const t of [-1,1])rough(.035,.153,.037,u+s*(half-.037),y+.082,v+t*(depth-.017));
    }
    for(let j=0;j<count;j++){
      const upper=j>=12,ix=upper?(j-12)%3:j%4,iz=upper?Math.floor((j-12)/3):Math.floor(j/4);
      const size=.047+r()*.016;
      const x=u+(ix-(upper?1:1.5))*half*.435+.015*r();
      const z=v+(iz-(upper?.5:1))*depth*.535+.008*r();
      const a=pt(x,y+(upper?.215:.145)+.021*r(),z);
      const tint=mixHex(base,r()>.51?"#e8ad47":"#50261b",.3*r());
      put('plain',upper?round:packed,a.x,a.y,a.z,tint,{sx:size,sy:size*(.88+r()*.21),sz:size,ry:r()*6,rz:r()*.7-.35});
      if(upper)put('plain',fruit,a.x,a.y+size*.88,a.z,'#715225',{sx:.005,sy:.012,sz:.005,rz:.57});
      if(upper&&r()>.66)
        put("plain",fruit,a.x+.017,a.y+size*.88,a.z,"#56712c",{sx:.033,sy:.006,sz:.012,rz:.3,ry:r()*4});
    }
  }
  const colors=["#c17a23","#a42e23","#809137","#e38b29","#9b6f38"];
  const rear=b.w>=b.d;
  if(rear){
    rough(L-.15,.056,D*.46,0,1.267,-front*D*.25);
    for(const t of [-1,1])rough(.058,.34,.36,t*(L*.5-.146),1.114,-front*D*.25);
  }
  for(let k=0;k<bins;k++){
    const u=(k-(bins-1)*.5)*step;
    const warm=pick(PRODUCE);
    crate(u,front*D*.25,.955,colors[k%5],18);
    crate(u,-front*D*.25,rear?1.3:.955,mixHex(colors[(k+2)%5],warm,.34),16);
  }
}

function oasisStall(b){
  oasisWeave();
  const {pt,solid,cloth,L,D}=marketFrame(b);
  const r=rng32(Math.round(b.cx*279+b.cz*547)),n=Math.floor((L-.1)/.5);
  // Retain one canopy and n produce draws from the original layout stream.
  const cell=(AWNINGS.indexOf(pick(AWNINGS))+(MAPID===5?2:0))%4;
  if(MAPID===3)return harraGrocer(b,cell%2,r);
  oasisSurface("oasisPowder",64,.42,(g,w,h)=>{
    const rand=rng32(808);
    for(let i=0;i<w;i++)for(let j=0;j<h;j++){
      const v=175+rand()*80;
      g.fillStyle=rgba(v,v,v);g.fillRect(i,j,1,1);
    }
  });
  solid("wood",L,.088,D,0,.906,0,"#b78b57");
  for(const s of [-1,1]){
    solid("wood",L,.069,.063,0,.842,s*(D/2-.054),"#653926");
    cloth(L-.03,.609,0,.854,s*(D/2-.024),cell,.031,s);
    solid("wood",L,.045,.05,0,2.433,s*(D/2-.055),"#67412b");
    for(const e of [-1,1]){
      const u=s*(L/2-.065),v=e*(D/2-.065);
      solid("wood",.093,.87,.093,u,.435,v,"#744832");
      solid("wood",.061,1.566,.06,u,1.72,v,"#805735");
      solid("metal",.073,.072,.074,u,2.379,v,"#77562f");
      seg("wood",pt(u,2.145,v),pt(u-s*.28,2.424,v),.041,"#664328");
    }
  }
  const depth=D+.462,span=L+.348;
  for(let i=0;i<2;i++){
    const u=(i-.5)*span/2,c=i?cell:3;
    cloth(span/2+.008,depth,u,2.492,0,c,.049);
    for(const s of [-1,1])cloth(span/2,.125,u,2.49,s*depth/2,c,.049,s);
  }
  solid("wood",.044,.057,depth,0,2.461,0,"#623a25");
  // Tied corners keep the cloth edges anchored to the stand. Brass beads
  // and tassels are confined to the outer seams, above the shop opening.
  const tassel=new THREE.CylinderGeometry(.013,.043,.104,6);
  const bead=new THREE.OctahedronGeometry(.036);
  for(const s of [-1,1])for(const e of [-1,1]){
    const corner=pt(s*(span/2-.034),2.477,e*(depth/2-.011));
    seg("wood",corner,pt(s*(L/2-.065),2.373,e*(D/2-.065)),.017,"#77562f");
    const end=corner.clone();end.y-=.155;
    seg("plain",corner,end,.013,"#bf9d64");
    put("metal",bead,end.x,end.y,end.z,"#d39d54");
    put("plain",tassel,end.x,end.y-.064,end.z,MAPID===3?"#a93627":"#245c69");
  }
  oasisSurface("oasisCane",128,.47,(g,w,h)=>{
    for(let y=0;y<h;y+=8)for(let x=-8;x<w;x+=16){
      const k=x+(y%16?8:0);
      g.fillStyle="#714024";g.fillRect(k,y,16,8);
      g.fillStyle="#b37942";g.fillRect(k+1,y,14,7);
      g.fillStyle="#deb67b";g.fillRect(k+2,y+1,12,3);
    }
  });
  const fruit=new THREE.IcosahedronGeometry(1,0);
  for(let k=0;k<n;k++){
    const fruitTint=pick(PRODUCE);
    for(const s of [-1,1]){
      const radius=Math.min(.226,D*.235),u=(k-(n-1)*.5)*((L-.074)/n);
      const p=pt(u,0,s*(D*.25-.008));
      put("oasisCane",new THREE.CylinderGeometry(radius,radius*.79,.13,14),p.x,1.012,p.z,"#ffffff",{ao:true});
      put("wood",new THREE.TorusGeometry(radius,.014,4,14),p.x,1.071,p.z,"#cf985f",{rx:Math.PI/2});
      if(s<0 && k%3!==2) {
        const tint=["#d99319","#bd421e","#805533","#b08b43","#934339"][k%5];
        put("oasisPowder",new THREE.ConeGeometry(radius*.95,.13,13),p.x,1.139,p.z,tint);
      }else{
        const color=s>0?fruitTint:"#8daf40";
        put("plain",new THREE.CylinderGeometry(radius*.91,radius*.90,.024,13),p.x,1.079,p.z,mixHex(color,"#24150c",.49));
        for(let j=0;j<13;j++){
          const a=j*2.4,rho=.68*radius*Math.sqrt(j/12),size=(.224+r()*.057)*radius;
          put("plain",fruit,p.x+Math.cos(a)*rho,1.141-.04*(j/12)+r()*.01,p.z+Math.sin(a)*rho,
            mixHex(color,j%3?"#ffed79":"#3e2519",r()*.29),{sx:size,sy:size*.97,sz:size,ry:6*r()});
        }
      }
    }
  }
}

// Short wheelbase market pickup. Keep the original orientation, glass line,
// load height and RNG draw, including when the road runs north to south.
function pickup(b){
  const {pt,L,D,solid}=marketFrame(b),yaw=b.w>=b.d?0:-Math.PI/2;
  const coat=pick(["#d8d2c2","#9a3a2a","#5d6e7a","#c9a24a"]);
  const dark=mixHex(coat,"#2e2924",.46),rim="#a99d86",iron="#41413f",depth=D/2;
  const panel=(w,h,d,u,y,v,c,mat="metal")=>solid(mat,w,h,d,u,y,v,c);
  function part(mat,g,u,y,v,c,rx=0,rz=0){
    const p=pt(u,y,v);put(mat,g,p.x,y,p.z,c,{ry:yaw,rx,rz,ao:true});
  }
  oasisSurface("oasisCoachwork",256,0,(g,w,h)=>{
    const rand=rng32(3927);
    const fade=g.createLinearGradient(0,0,0,h);
    fade.addColorStop(0,"#c9c7c3");fade.addColorStop(.18,"#ffffff");fade.addColorStop(1,"#a89271");
    g.fillStyle=fade;g.fillRect(0,0,w,h);
    g.fillStyle="#655145";g.fillRect(0,63,w,17);g.fillRect(0,90,w,6);
    for(const x of [3,80,160,248]){
      g.fillStyle="#4c433e";g.fillRect(x,0,1.3,h);
      g.fillStyle="#f5f0e3";g.fillRect(x+1.3,0,1,h);
    }
    for(let i=0;i<1200;i++){
      g.fillStyle=i%2?"#42281849":"#fbefd780";g.fillRect(rand()*w,h*(1-rand()**3),rand()*3,1+rand()*5);
    }
  });
  const nose=L*.5,side=depth-.078;
  panel(L-.22,.26,D-.45,0,.47,0,iron);
  panel(L-.10,.41,D-.16,0,.783,0,coat,"plain");
  panel(L-.14,.062,D-.147,0,.606,0,dark);
  panel(.165*L,.098,D-.17,.405*L,1.01,0,coat);
  // Taper the A-pillars and leave a dark reveal around all four panes.
  const cab=new THREE.BoxGeometry(.32*L,.753,D-.256),P=cab.attributes.position;
  for(let i=0;i<P.count;i++)if(P.getX(i)>0&&P.getY(i)>0)P.setX(i,P.getX(i)-.29);
  cab.computeVertexNormals();
  part("plain",cab,L*.18,1.36,0,coat);
  part("glass",new THREE.BoxGeometry(.036,.58,D-.425),.34*L-.133,1.37,0,"#aec7cf",0,.368);
  panel(.039,.39,D-.48,.019*L,1.42,0,"#a5bfc7","glass");
  panel(.278*L,.068,D-.185,.148*L,1.733,0,coat);
  panel(.304*L,.047,D-.19,.17*L,1.053,0,dark);
  // Bed liner covers the cargo base. Metal rails return over the tailgate.
  panel(.485*L,.066,D-.21,-.226*L,.999,0,iron);
  panel(.076,.153,D-.14,-nose+.07,1.067,0,coat);
  panel(.05,.16,D-.44,nose-.038,.849,0,iron);
  for(let i=0;i<3;i++)panel(.065,.02,D-.81,nose-.036,.785+.062*i,0,rim);
  for(const e of [-1,1]){
    const sidewall=pt(0,.813,e*(depth-.075));
    put("oasisCoachwork",new THREE.PlaneGeometry(L-.129,.34),sidewall.x,.813,sidewall.z,
      coat,{ry:yaw+(e<0?Math.PI:0)});
    panel(.088,.145,D-.06,e*(nose-.05),.554,0,iron);
    panel(.021,.12,.418,e*(nose-.011),.636,0,"#ecdab8");
    panel(.02,.182,.303,nose-.012,.859,e*(depth-.3),"#f0d5a1","plain");
    panel(.069,.214,.149,-nose+.027,.895,e*(depth-.215),"#a83124");
    panel(.478*L,.163,.073,-.227*L,1.05,e*(depth-.131),coat);
    panel(.479*L,.047,.077,-.227*L,1.135,e*(depth-.131),iron);
    panel(.203*L,.522,.034,.153*L,1.387,e*(depth-.124),"#c5d8db","glass");
    panel(.052,.60,.044,.109*L,1.37,e*(depth-.11),dark);
    panel(.16,.047,.035,.075*L,.94,e*(side+.01),iron);
    panel(.12,.114,.136,.239*L,1.209,e*(depth-.069),iron);
    for(const t of [-.3*L,.3*L]){
      const wheel=(radius,d,v,c)=>part("metal",new THREE.CylinderGeometry(radius,radius,d,14),t,.363,e*v,c,Math.PI/2);
      wheel(.365,.226,depth-.125,"#252521");
      wheel(.206,.031,depth-.023,rim);
      wheel(.132,.032,depth-.014,iron);
      wheel(.078,.042,depth-.013,"#b5aa95");
    }
  }
  for(let i=0;i<3;i++){
    const t=-L*.25+i*.45,v=(i-1)*.3;
    panel(.42,.352,.42,t,1.204,v,"#bd9762","crate");
    for(const s of [-1,1])panel(.026,.361,.429,t+s*.131,1.204,v,"#665542");
  }
}

// Block-printed shade cloth. Each bolt has a pair of stitched selvages,
// resist-dyed rosettes and a lighter band of fading along the crown.
function sunbreakCotton(g){
  const r=rng32(73465);
  for(let k=0;k<4;k++){
    const [ground,hem,ink,print]=[
      ['#923626','#50292a','#d69458','#d4b38a'],
      ['#bf843e','#774126','#d4a45c','#ad5843'],
      ['#288486','#183c47','#72c4bc','#ffdda1'],
      ['#dfc187','#265959','#b06839','#265959']
    ][k];
    g.save();g.translate(256*k,0);
    g.beginPath();g.rect(0,0,256,1024);g.clip();
    const band=(x,y,w,h,c)=>{g.fillStyle=c;g.fillRect(x,y,w,h);};
    const star=(x,y,R,c,n)=>{
      g.fillStyle=c;g.beginPath();
      for(let j=0;j<2*n;j++){
        const a=j*Math.PI/n,m=j%2?R*.55:R;
        g.lineTo(x+m*Math.cos(a),y+m*Math.sin(a));
      }
      g.closePath();g.fill();
    };
    band(0,0,256,1024,ground);
    // Several short runs of woven geometry read at arm's length. A folded
    // and slightly weathered plain ground separates the brighter warp bands.
    for(const [x,span] of [[0,17],[26,31],[78,14],[103,50],[164,14],[199,31],[239,17]]){
      band(x,0,span,1024,hem);
      band(x+2,0,span-4,1024,ink);
      band(x+4,0,span-8,1024,ground);
      if(span>=18){
        band(x+6,0,span-12,1024,hem);
        for(let y=0;y<=1024;y+=24){
          star(x+span*.5,y,span*.36,print,4);
          star(x+span*.5,y,span*.228,ground,4);
          star(x+span*.5,y,span*.102,ink,6);
        }
      }
    }
    for(let y=9;y<1024;y+=17)for(const x of [67,188])
      star(x,y,5,ink,4);
    for(const y of [7,29,993,1015])band(0,y,256,4,hem);
    for(let x=0;x<256;x+=2)band(x,0,1,1024,'#ffebc52b');
    for(let y=0;y<1024;y+=3)band(0,y,256,1,'#42231921');
    for(let n=0;n<3200;n++)band(256*r(),1024*r(),2,6*r()+1,r()<.5?'#301a1827':'#fff1c541');
    const wash=g.createLinearGradient(0,0,256,0);
    for(let i=0;i<=12;i++)wash.addColorStop(i/12,i%2?'#ffeebe1a':'#2a170f17');
    band(0,0,256,1024,wash);
    g.restore();
  }
}
function sunbreakSouks(houses){
  const harra=MAPID===3;
  if(!harra&&MAPID!==5)return;
  if(!MAT.soukPrint){
    const map=canvasTex(1024,1024,sunbreakCotton);
    map.wrapS=map.wrapT=THREE.ClampToEdgeWrapping;
    oasisMaterial('soukPrint',map,{roughness:.96,side:THREE.DoubleSide});
  }
  const P=(x,y,z)=>new THREE.Vector3(x,y,z);
  const brass='#c98e49',iron='#513327',rope='#7f5836';
  function pendant(p,size){
    // Pierced brass cage around a warm octagonal glass core.
    const {x,y,z}=p;
    const disk=(key,top,base,h,dy,color)=>put(key,
      new THREE.CylinderGeometry(top*size,base*size,h*size,8),
      x,y+dy*size,z,color);
    disk('metal',.011,.011,.21,-.105,iron);
    disk('metal',.03,.165,.13,-.275,brass);
    disk('metal',.17,.17,.035,-.35,iron);
    disk('lamp',.133,.114,.244,-.488,'#ffe29a');
    disk('metal',.15,.15,.036,-.624,iron);
    disk('metal',.14,.029,.119,-.7,brass);
    disk('metal',.025,.006,.072,-.788,iron);
    for(let j=0;j<8;j++){
      const a=j*Math.PI/4;
      const pos=(r,h)=>P(x+r*size*Math.cos(a),y-h*size,z+r*size*Math.sin(a));
      seg('metal',pos(.144,.35),pos(.124,.62),.013*size,iron);
    }
  }
  for(const sign of [1,-1]){
    // Both streets have opposite frontage. Qarat opens diagonally across
    // the square, whereas the Harra lane runs between parallel parapets.
    function house(x,z){
      return houses.find(b=>b.x0<x*sign&&b.x1>x*sign&&b.z0<z*sign&&b.z1>z*sign);
    }
    const a=harra?house(-10,-9):house(-17,7);
    const b=harra?house(-10,10):house(-5,16);
    if(!a||!b)continue;
    const edge=(h,axis,positive)=>h[axis+((sign===1)===positive?'1':'0')];
    const origin=t=>harra?P(sign*(-7.25-4.5*t),a.h+.22,edge(a,'z',true)):
      P(edge(a,'x',true),a.h+.22,sign*(4.15+6.15*t));
    const end=t=>P(sign*(harra?-7.25-4.5*t:-2.8-5.55*t),b.h+.22,edge(b,'z',false));
    const dir=origin(.5).sub(end(.5));dir.y=0;dir.normalize();
    function pin(p,out){
      box('metal',.14,.2,.14,p.x,p.y,p.z,iron);
      const knot=p.clone().addScaledVector(dir,out*.24);
      seg('wood',p,knot,.076,rope);
      put('metal',new THREE.TorusGeometry(.068,.016,5,10),knot.x,knot.y,knot.z,brass,{ry:-Math.atan2(dir.z,dir.x)});
      return knot;
    }
    const count=3;
    for(let i=0;i<count;i++){
      const left=(i+.02)/count,right=(i+.98)/count;
      const cell=harra?(i===1?1:0):2+((i+(sign===1?0:1))%2);
      const sag=harra?.89+i*.068:.81-i*.14;
      const cols=14,rows=32;
      const g=new THREE.PlaneGeometry(1,1,cols,rows);
      const {position,uv}=g.attributes;
      const light=new Float32Array(position.count);
      // Four tension points. A catenary gives the drop between the walls,
      // a second arch bows the free edges inward and a small bias forms folds.
      for(let j=0;j<position.count;j++){
        const s=uv.getX(j),t=1-uv.getY(j);
        const drop=(Math.cosh(.56)-Math.cosh(.56*(2*t-1)))/(Math.cosh(.56)-1);
        const span=(left+right)*.5+(s-.5)*(right-left)*(1-.139*drop);
        const fold=Math.sin(Math.PI*s),pleat=Math.sin(5*Math.PI*s+.7*Math.sin(Math.PI*t));
        const u=t*(1-.035*fold)+.0175*fold;
        const point=origin(span).lerp(end(span),u).addScaledVector(dir,.34*(2*u-1));
        point.y-=sag*drop+(.112+.051*pleat)*fold+.065*drop*pleat;
        position.setXYZ(j,point.x,point.y,point.z);
        uv.setXY(j,(cell*256+5+s*246)/1024,1-(4+1016*t)/1024);
        light[j]=.864+.151*pleat-.27*Math.pow(2*t-1,8);
        // Stitched selvage along the free edges, sagging with the fabric.
        if(j>cols&&(j%(cols+1)===0||j%(cols+1)===cols)){
          const prev=P(0,0,0).fromBufferAttribute(position,j-cols-1);
          seg('plain',prev,point,.019,'#8a5f38');
        }
      }
      // Carry tension-line shading into the classic world batch's
      // linear vertex colours without changing the shared Batch format.
      g.computeVertexNormals();
      const batch=BK.soukPrint,first=batch.count;
      batch.add(g,IDENT,'#ffffff',false);
      for(let i=0;i<light.length;i++){
        const v=3*(first+i);
        batch.data.color.fill(light[i],v,v+3);
      }
      for(const t of [left,right]){
        for(const [e,out] of [[origin,-1],[end,1]]){
          const knot=pin(e(t),out);
          seg('metal',knot,knot.clone().addScaledVector(dir,out*.135),.035,brass);
        }
      }
    }
    // String of lamps follows the open side, hung at actual rope vertices.
    const wire=sagPoints(pin(origin(-.037),-1),pin(end(-.037),1),harra?.66:.96,24);
    for(let i=1;i<wire.length;i++)seg('metal',wire[i-1],wire[i],.021,iron);
    for(const i of [4,9,14,19])pendant(wire[i],i===9?1.12:.81);
  }
}
