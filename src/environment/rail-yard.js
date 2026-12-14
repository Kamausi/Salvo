// Built only when the yard is visited. Use local seeds so adding a detail does
// not change the layout of the scenery that follows the rail corridor.
function ferroSurface(key, size, strength, draw) {
  freightMaterial(key, size, size, draw, strength, 0, .93);
}

function ferroRailCrossing() {
  const pitch=.62, span=HALF+15, gauge=.72;
  // Six ties per tile. Draw chips into the surface once instead of instancing
  // thousands of loose stones. Ambient contact stripes follow the actual rails.
  ferroSurface("ferroBallast",512,1.15,(g,w,h)=>{
    const rand=rng32(718);
    g.fillStyle="#383431";g.fillRect(0,0,w,h);
    for(let i=0;i<12000;i++){
      const x=rand()*w,y=rand()*h,r=1+rand()*5;
      const c=64+Math.floor(rand()*85);
      g.fillStyle='rgb('+(c+5)+','+c+','+(c-6)+')';
      const chip=(a,b)=>{
        g.beginPath();g.moveTo(a-r,b-r*.45);g.lineTo(a+.3*r,b-r);
        g.lineTo(a+r,b+.3*r);g.lineTo(a-.35*r,b+r*.95);g.closePath();
        g.fill();g.strokeStyle="#1e171371";g.stroke();
        g.fillStyle="#ffefd732";g.fillRect(a-.55*r,b-.4*r,r,.3*r);
      };
      chip(x,y);
    }
    // The top face UVs use world x,z. Zero crosses the tile boundary.
    for(let i=0;i<=6;i++){
      const x=i*w/6, d=w*.2/(6*pitch);
      const a=g.createLinearGradient(x-d,0,x+d,0);
      a.addColorStop(0,"#20150b00");a.addColorStop(.5,"#20150bd9");a.addColorStop(1,"#20150b00");
      g.fillStyle=a;
      g.fillRect(x-d,0,2*d,h*.39);g.fillRect(x-d,h*.61,2*d,h*.39);
    }
    for(const s of [-1,1]){
      const y=h*(s<0 ? gauge/3.2 : 1-gauge/3.2), d=h*.3/3.2;
      const a=g.createLinearGradient(0,y-d,0,y+d);
      a.addColorStop(0,"#632f1000");a.addColorStop(.5,"#632f10a0");a.addColorStop(1,"#632f1000");
      g.fillStyle=a;g.fillRect(0,y-d,w,2*d);
    }
  });
  box("ferroBallast",2*span,.08,3.2,0,.04,0,"#ffffff",{tu:pitch*6,tv:3.2});
  const timber=["#665040","#513f35","#766251","#554939"];
  const rand=rng32(764);
  for(let i=-Math.floor(span/pitch);i<=Math.floor(span/pitch);i++){
    const x=i*pitch;
    if(Math.abs(x)<2)continue;
    box("wood",2.51,.104,.23,x,.098,0,timber[Math.floor(rand()*4)],{tu:1.36,ry:Math.PI/2});
    if(Math.abs(x)<HALF)for(const s of [-1,1])
      box("metal",.19,.037,.30,x,.155,s*gauge,"#483d35");
  }
  for(const s of [-1,1]){
    // Rail foot, oxidised web and burnished running surface. Original crown height.
    box("metal",2*span,.022,.14,0,.169,s*gauge,"#5c4539");
    box("metal",2*span,.064,.036,0,.211,s*gauge,"#885438");
    box("metal",2*span,.025,.075,0,.2475,s*gauge,"#b8b8b2");
    // Gantry tracks terminate at the crossing rather than clipping through ties.
    for(const end of [-1,1]){
      const len=HALF-1.6,z=end*(HALF+1.6)*.5;
      box("metal",.22,.025,len,s*4,.015,z,"#45413e");
      box("gantryFinish",.106,.036,len,s*4,.042,z,"#8a7d70",{tu:.58,tv:1.67});
      box("metal",.069,.004,len,s*4,.059,z,"#89857f");
      // Captive clips on opposite sides of the ground rail.
      for(let u=3;u<HALF;u+=2.158){
        for(const flank of [-1,1]){
          const x=s*4+flank*.092;
          box("metal",.089,.043,.13,x,.034,end*u,"#584238");
          box("metal",.035,.015,.036,x,.058,end*u,"#aea99e");
        }
      }
    }
    for(let x=5.8;x<HALF-.8;x+=3)for(const end of [-1,1])
      box("conc",1.6,.012,.14,end*x,.006,s*3.4,"#e6b446",{tu:.78});
  }
  // Precast infill with wheel flangeways. Keep paint on the deck, clear
  // of the steel. The old crossing stripes disappeared below the ballast.
  for(const z of [0,1.226,-1.226]){
    const width=z===0?1.24:.806;
    for(const x of [-1.5,-.5,.5,1.5])
      box("conc",.984,.166,width,x,.157,z,"#817e74",{tu:1.42});
    for(let k=0;k<6;k++)
      box("conc",.39,.006,width-.054,(k-2.5)*.60,.242,z,"#ece6cf",{tu:.48});
    for(const s of [-1,1])
      box("metal",.065,.016,width,s*1.959,.235,z,"#524e42");
  }
  for(const s of [-1,1]){
    // Sloped concrete approaches, top surface from y=.24 to asphalt.
    const tilt=s*Math.atan2(.234,1.22);
    box("conc",4,.085,Math.hypot(.234,1.22),0,.081,s*2.231,"#928f83",{rx:tilt,tu:1.4});
    box("conc",4,.012,.116,0,.007,s*3.03,"#e9ab31",{tu:.72});
  }
}

// Overlay only the two open corridors between the crane rails. The slab
// crossing and transfer shed apron keep their own materials and markings.
function ferroLaneWear(gr){
  ferroOfficeApron(gr);
  const rand=rng32(30137), span=Math.min(26,HALF-3.5), width=7;
  const map=canvasTex(512,1024,(g,W,H)=>{
    g.scale(W/width,H/span);g.translate(width/2,0);
    // World units. Sweep sets of paired tyre scuffs into the loading lanes.
    for(let i=0;i<8;i++){
      const dir=i%2?1:-1, bend=dir*(2.3+rand()*3.7), x=(rand()-.5)*.8;
      const start=rand()*4;
      for(const tire of [-.85,.85]){
        g.save();g.translate(x+tire,start);
        const path=new Path2D();path.moveTo(0,0);path.bezierCurveTo(.2,10,-.5,15,bend,19+rand()*4);
        for(const [weight,tint] of [[.47,"#130d0a18"],[.265,"#0a090818"],[.046,"#08070730"]]){
          g.lineWidth=weight;g.strokeStyle=tint;g.stroke(path);
        }
        g.restore();
      }
    }
    for(let i=0;i<27;i++){
      const x=(rand()-.5)*6.8,z=rand()*25;
      g.fillStyle="#ac96741f";g.fillRect(x,z,.14+rand(),rand()*1.1);
      g.strokeStyle="#1c161871";g.lineWidth=.029;g.beginPath();g.moveTo(x,z);
      let v=0;
      for(let j=0;j<17;j++){v+=.15*(rand()-.5);g.lineTo(x+v,z+j*.094);}
      g.stroke();
    }
    // Inbound control lines and a chipped keep-clear stencil before the hoist.
    g.fillStyle="#e9b458cf";
    for(const s of [-1,1]){
      g.fillRect(2.07*s,0,s*.097,span);
      for(let j=0;j<7;j++){
        const y=1.1+j*.68;
        g.beginPath();g.moveTo(s*2.13,y);g.lineTo(s*3.37,y+.67);g.lineTo(s*3.37,y+.92);g.lineTo(s*2.13,y+.25);g.fill();
      }
      for(const y of [8.6,15.1,23.5])g.fillRect(s*2.07,y,s*.76,.095);
    }
    g.fillRect(-2.1,.25,4.2,.115);g.fillRect(-2.1,.53,4.2,.065);
    g.save();g.textAlign="center";g.font="900 81px sans-serif";
    g.fillStyle="#eadabcca";g.scale(.01,.0162);g.fillText("KEEP  CLEAR",0,123,373);g.restore();
    // Rubber and paint wear leave asphalt showing through the stencil.
    g.globalCompositeOperation="destination-out";
    for(let i=0;i<5100;i++){
      const x=rand()*7-3.5,y=rand()*(i%2?26:6);
      g.fillStyle=rand()<.55?"#000a":"#0006";
      g.fillRect(x,y,.01+rand()*.042,.014+rand()*.075);
    }
    g.globalCompositeOperation="source-over";
    // Recessed trench grates with steel lips at each side of the approach.
    for(const sign of [-1,1]){
      const x=sign*3.18-.19;
      for(const y of [7,17]){
        g.fillStyle="#0d1011";g.fillRect(x-.07,y-.085,.52,2.2);
        g.fillStyle="#746555";g.fillRect(x-.04,y-.05,.46,2.1);
        g.fillStyle="#121519";g.fillRect(x,y,.38,2);
        for(let j=0;j<20;j++){
          g.fillStyle="#68675e";g.fillRect(x,y+j*.1,.38,.044);
          g.fillStyle="#bbb299";g.fillRect(x,y+j*.1,.38,.012);
        }
        g.fillStyle="#5e5a54";g.fillRect(x+.17,y,.04,2);
      }
    }
  });
  map.userData={scoped:true};map.wrapS=map.wrapT=THREE.ClampToEdgeWrapping;
  const mat=new THREE.MeshStandardMaterial({map,roughness:.92,transparent:true,depthWrite:false,
    polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1});
  const panel=new THREE.PlaneGeometry(width,span);
  panel.rotateX(-Math.PI/2); panel.translate(0,.001,3.23+span*.5);
  for(const yaw of [0,Math.PI]){
    const m=new THREE.Mesh(panel,mat);m.rotation.y=yaw;m.receiveShadow=true;gr.add(m);
  }
}

// Each apron falls from the office downspouts to a trench alongside the
// crane rail. After rain these shallow ruts and grate edges dry last.
// Existing street-film BRDF and weather field supply the ragged borders.
const ferroDrainageGLSL=`
float ferroDrainage(vec2 xz,vec3 flow,vec3 edges){
  vec2 p=xz*sign(xz.y);
  vec2 bed=p+(edges.gb-.5)*1.38+(flow.gb-.5)*1.73;
  vec2 lip=abs(bed-vec2(-8.7,22.51));
  float office=max(lip.x*.298,lip.y*1.91);
  float rut=length((bed-vec2(-5.22,21.57))*vec2(1.42,.216));
  float trench=abs(abs(bed.x)-3.48);
  float drips=abs(mod(bed.y-6.2,10.)-5.);
  float drain=length(vec2(trench*1.3,drips*.36));
  float mask=min(office,min(rut,drain));
  float grit=dot(edges.gr-.5,vec2(.9,1.1));
  return .96-.54*smoothstep(.46,.81,mask+grit)-.42*smoothstep(.79,1.29,mask+grit);
}
`;

// The two dispatch crossings are survey paint on the existing paved slab.
// Local axes run east along the frontage and north towards the threshold.
// Scuffed paint and oil tide marks share the same non-colliding imprint.
function ferroOfficeApron(gr){
  const rand=rng32(832851),size=8;
  const map=canvasTex(512,512,(g,w,h)=>{
    g.scale(w/size,h/size);g.translate(11.95,-15.64);
    // Two wheel paths and tar repairs in the lorry pull-in.
    g.lineCap="round";g.lineJoin="round";
    for(const u of [-.87,.87]){
      for(let i=0;i<3;i++){
        const path=new Path2D();
        const x=-5.28+u+rand()*.278;
        path.moveTo(x,15.88);
        path.bezierCurveTo(x,18.89,-6.2+u,22.38,-10.996,22.38+u);
        for(const [thick,tint] of [[.331,"#100e0d09"],[.21,"#3325200c"],[.055,"#0d0b0a0a"]]){
          g.strokeStyle=tint;g.lineWidth=thick;g.stroke(path);
        }
      }
    }
    for(let i=0;i<32;i++){
      const start=-11.01+5.77*rand();
      const y=16.33+5.51*rand();
      const poly=new Path2D();
      let x=start;poly.moveTo(x,y);
      for(let j=0;j<13;j++){
        x+=(rand()-.56)*.171;poly.lineTo(x,y+j*.068);
      }
      g.lineWidth=.045;g.strokeStyle="#46342766";g.stroke(poly);
      g.lineWidth=.018;g.strokeStyle="#080809a6";g.stroke(poly);
    }
    g.fillStyle="#f6c971eb";
    for(let i=0;i<8;i++)g.fillRect(-9.631+i*.565,20.711,.269,.858);
    for(let i=0;i<7;i++)g.fillRect(-5.527,16.061+i*.985,.089,.652);
    g.fillRect(-9.874,21.785,4.133,.066);
    // Abrasion is strongest inside the wheel tracks, exposing the stone.
    g.globalCompositeOperation="destination-out";
    for(let i=0;i<3490;i++){
      const x=i%4?-10+rand()*5.2:-5.586+rand()*.201;
      const y=i%4?20.413+rand()*1.563:16+rand()*7;
      g.fillStyle=rand()<.53?"#000a":"#0005";
      g.fillRect(x,y,.017+rand()**2*.098,.015+rand()*.084);
    }
    for(const x of [-8.98,-7.316,-5.63]){
      const rubbed=g.createLinearGradient(x-.38,0,x+.38,0);
      rubbed.addColorStop(0,"#0000");rubbed.addColorStop(.5,"#0009");rubbed.addColorStop(1,"#0000");
      g.fillStyle=rubbed;g.fillRect(x-.4,20,.8,2);
    }
    // Wind gathers loose chips and ochre leaf litter on the lee side.
    g.globalCompositeOperation="source-over";
    for(let i=0;i<380;i++){
      const x=-11.844+5.642*rand(),z=22.82-rand()**4*1.321;
      if(x>-8.91&&x<-6.611&&rand()>.1)continue;
      g.save();g.translate(x,z);g.rotate(rand()*Math.PI);
      const a=.008+rand()**2*.053;
      g.fillStyle=i%3?"#b388569c":"#e8dcac85";
      g.fillRect(-.5*a,-.256*a,a,.5*a);
      g.fillStyle="#19151592";g.fillRect(.5*a,-.256*a,a*.341,.5*a);
      g.restore();
    }
    // Tight contact at the feet of the pallet and the two rain shoes.
    g.globalCompositeOperation="source-over";
    for(const [x,z,a,b] of [[-10.32,22.911,1.32,.334],[-11.73,22.877,.406,.496],
                             [-5.786,23.254,.477,.398],[-7.601,22.873,1.68,.524]]){
      g.save();g.translate(x,z);g.scale(a,b);
      const ink=g.createRadialGradient(0,0,0,0,0,1);
      ink.addColorStop(0,"#0d0a08d7");ink.addColorStop(.48,"#100f0c67");ink.addColorStop(1,"#15121100");
      g.fillStyle=ink;g.fillRect(-1,-1,2,2);g.restore();
    }
  });
  map.userData={scoped:true};map.wrapS=map.wrapT=THREE.ClampToEdgeWrapping;
  const mat=new THREE.MeshStandardMaterial({map,roughness:.83,transparent:true,depthWrite:false,
    polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1});
  const slab=new THREE.PlaneGeometry(size,size);
  slab.rotateX(-Math.PI/2);slab.translate(-7.95,.002,19.64);
  for(const yaw of [0,Math.PI]){
    const m=new THREE.Mesh(slab,mat);m.rotation.y=yaw;m.receiveShadow=true;gr.add(m);
  }
}

// Marea is berthed on the east quay. The stations describe half breadth,
// deck rise and rake at each section. The water is 1.10 m below the apron.
function dockHullPaint(){
  freightMaterial("dockHull", 1024, 128, (g,w,h)=>{
    const rnd=rng32(27191);
    const rect=(x,y,a,b,c)=>{g.fillStyle=c;g.fillRect(x,y,a,b);};
    rect(0,0,w,h,"#243f4b");
    rect(0,0,w,6,"#d9c1a0");rect(0,88,w,4,"#ecd6ab");rect(0,92,w,36,"#9f3826");
    for(let i=0;i<w;i+=44){
      rect(i,6,1,116,"#151d2052");rect(i+1,6,1,116,"#d7c09b21");
      rect(i,7,44,118,rnd()<.5?"#10142516":"#ffc7980c");
    }
    for(let i=0;i<12;i++){
      const x=65+i*81;
      rect(x,7,11,5,"#0b161e");rect(x,12,11,1,"#eee6d5");
      for(let j=0;j<6;j++)rect(x+rnd()*13-1,13,.9+2*rnd(),5+59*rnd()**2,"#b15c3347");
    }
    for(const x of [78,512,941])for(let j=0;j<9;j++)rect(x,62+j*5,4+j%2*3,1.45,"#f3e4c8");
    g.fillStyle="#f9eada";g.font="bold 31px sans-serif";
    g.fillText("MAREA",100,49);g.font="bold 14px sans-serif";g.fillText("FERRO    /    07",100,68);
    for(let k=0;k<3;k++){
      g.beginPath();g.moveTo(753+k*16,14);g.lineTo(766+k*16,14);
      g.lineTo(741+k*16,81);g.lineTo(728+k*16,81);g.fill();
    }
    for(let i=0;i<1900;i++)rect(w*rnd(),i%3?122-rnd()**2*38:rnd()*96,1+9*rnd()**3,.45+1.5*rnd(),
      i%5?"#161d2951":"#ecba834d");
  }, 0, .17, .77);
  const map = MAT.dockHull.map;
  map.wrapS = map.wrapT = THREE.ClampToEdgeWrapping;
}
function dockFreighter(){
  dockHullPaint();freightBatch();
  const x0=101.4,dummyOrder=DUMMY.rotation.order;
  const steel="#344148",deck="#713d31",ivory="#dfdac5",cream="#bfb8a3",
    dark="#142733",ochre="#d79945",oxide="#b44426",glass="#284655";
  const batches={plain:new Batch(),freightSteel:new Batch(),dockHull:new Batch(),lamp:new Batch()};
  function add(mat,g,x,y,z,c,ry=0,rx=0){
    DUMMY.position.set(x0+x,y,z);DUMMY.scale.set(1,1,1);
    DUMMY.rotation.set(rx,ry,0,"YXZ");DUMMY.updateMatrix();
    batches[mat].add(g,DUMMY.matrix,c,false);
  }
  const boxAt=(x,y,z,w,h,d,c,m="plain")=>add(m,new THREE.BoxGeometry(w,h,d),x,y,z,c);
  const pipe=(x,y,z,r,R,h,c,n=10)=>add("plain",new THREE.CylinderGeometry(r,R,h,n),x,y,z,c);
  const line=(a,b,d,c)=>{
    const p=new THREE.Vector3(...a),q=new THREE.Vector3(...b);
    DUMMY.position.copy(p).lerp(q,.5);DUMMY.scale.set(1,1,1);DUMMY.lookAt(q);
    DUMMY.position.x+=x0;DUMMY.updateMatrix();
    batches.plain.add(new THREE.BoxGeometry(d,d,p.distanceTo(q)),DUMMY.matrix,c,false);
  };
  const stations=[[-58,.28,8.6,5.8],[-55,3.12,8.42,4.4],[-49,6.43,7.71,2.58],
     [-41,8.9,6.65,.82],[-34,9.82,6.24,0],[-26,9.9,6.24,0],[36,9.9,6.24,0],
     [47,9.77,6.24,0],[54,9.3,6.56,-.65],[58,8.32,6.9,-1.9],[59,7.42,7.04,-2.9]];
  const sections=stations.map(([z,w,h,rake])=>[
    [w*.75,-2.05,z+rake],[w*.94,-.56,z+rake*.72],[w*.999,h-.52,z],[w,h,z]]);
  function skin(cols,mat,c,reverse){
    const pos=[],uv=[],ix=[],len=cols[0].length;
    for(let i=0;i<cols.length;i++)for(let j=0;j<len;j++){
      const [x,y,z]=cols[i][j],p=i*len+j;
      pos.push(x,y,z);
      const top=cols[i][len-1][1],row=mat==="dockHull"?(y+2.05)/(top+2.05):j/(len-1);
      uv.push(mat==="dockHull"&&reverse?1-(z+58)/117:(z+58)/117,row);
      if(i&&j){
        const a=p-len-1,b=p-1,d=p-len;
        if(reverse)ix.push(a,d,b,d,p,b);else ix.push(a,b,d,d,b,p);
      }
    }
    const g=new THREE.BufferGeometry();
    g.setAttribute("position",new THREE.Float32BufferAttribute(pos,3));
    g.setAttribute("uv",new THREE.Float32BufferAttribute(uv,2));
    g.setIndex(ix);g.computeVertexNormals();add(mat,g,0,0,0,c);
  }
  for(const s of [-1,1]){
    skin(sections.map(r=>r.map(([x,y,z])=>[s*x,y,z])),"dockHull","#ffffff",s>0);
    for(let i=1;i<stations.length;i++){
      const [a,u,v]=stations[i-1],[b,w,h]=stations[i];
      line([s*u,v+.13,a],[s*w,h+.13,b],.28,steel);
      line([s*u,v+.95,a],[s*w,h+.95,b],.097,cream);
      const n=Math.ceil((b-a)/3.3);
      for(let j=0;j<n;j++)boxAt(s*(u+(w-u)*j/n),v+.5+(h-v)*j/n,a+(b-a)*j/n,.093,1,.093,steel);
    }
  }
  skin(stations.map(([z,w,h])=>[[-w,h,z],[w,h,z]]),"plain",deck,false);
  for(const s of [-1,1]){
    const face=sections[s<0?0:sections.length-1];
    skin([-1,1].map(k=>face.map(([x,y,z])=>[x*k,y,z])),"plain",steel,s<0);
  }
  // Each hold presents the folded sheet only on the outside of a stack.
  // The stacks are below all three cranes' existing parked spreaders.
  const colors=["#914837","#ba734c","#d2c7ae","#296067","#3a525d","#ae8b58","#546762"];
  function panel(x,y,z,w,h,ry,c,end){
    const g=new THREE.PlaneGeometry(w,h),u=g.attributes.uv;
    for(let i=0;i<u.count;i++)u.setXY(i,((end?770:2)+u.getX(i)*(end?252:764))/1024,
      1-(2+(1-u.getY(i))*316)/512);
    add("freightSteel",g,x,y,z,c,ry);
  }
  const rows=[[-36,2],[-29.5,4],[-23,3],[-16.5,3],[6,4],[12.5,4],[19,2],[25.5,3],[32,4],[38.5,3],[45,2]];
  for(const [z,n] of rows){
    const wide=z< -34?2:3;
    boxAt(0,6.73,z,wide*5.3+.7,.98,6.22,steel);
    for(let j=-wide;j<wide;j++){
      const x=(j+.5)*2.53,height=n-(j>0&&j%2?1:0);
      boxAt(x,7.22+height*1.30,z,2.49,height*2.6,6.1,"#303738");
      for(let t=0;t<height;t++){
        const c=colors[Math.floor(hash3(x,t,z,13)*colors.length)],y=8.52+t*2.6;
        if(j===-wide||j===wide-1){
          const s=Math.sign(x);
          panel(x+s*1.252,y,z,5.94,2.47,s*Math.PI/2,c,false);
        }
        for(const s of [-1,1])panel(x,y,z+s*3.061,2.38,2.44,s>0?0:Math.PI,c,true);
      }
      boxAt(x,7.25+height*2.6,z,2.43,.08,6.03,colors[Math.floor(hash3(x,height-1,z,13)*colors.length)]);
    }
  }
  // Accommodations below a glazed bridge with cantilevered wing stations.
  const mid=-4.8;
  boxAt(0,12.6,mid,13,12.8,10,ivory);
  for(let n=0;n<4;n++){
    const y=7.93+n*3;
    boxAt(0,y+1.3,mid,14.15,.28,10.65,cream);
    for(const s of [-1,1]){
      for(let i=-2;i<=2;i++){
        const z=mid+i*1.71;
        boxAt(6.54*s,y,z,.1,1.14,1.17,steel);
        if((n+2*i+s+4)%4===1)boxAt(6.61*s,y,z,.065,.89,.91,"#ffcd82","lamp");
        boxAt(i*2.57,y,mid+5.04*s,1.61,1.12,.13,glass);
      }
      boxAt(7.04*s,y+2.26,mid,.086,.095,10.32,steel);
      for(let j=-2;j<=2;j++)boxAt(7.04*s,y+1.76,mid+j*2.54,.084,1.07,.088,steel);
    }
  }
  for(const s of [-1,1]){
    for(const j of [-1,1]){
      line([s*6.46,16.22,mid+j*2.5],[s*9.82,19.1,mid+j*2.5],.32,cream);
      line([s*6.54,10.2,mid+j*2.5],[s*8.32,11.82,mid+j*2.5],.24,steel);
    }
    const tender=new THREE.SphereGeometry(1,12,6);
    tender.scale(1.28,1.16,3.32);
    add("plain",tender,s*8.32,11.85,mid,"#ed7132");
    const rubRail=new THREE.CylinderGeometry(1,1,.15,18);
    rubRail.scale(1.32,1,3.36);
    add("plain",rubRail,s*8.32,11.85,mid,dark);
    for(const j of [-1,1]){
      line([s*7.02,15.19,mid+j*2.19],[s*8.62,14.29,mid+j*2.19],.18,cream);
      line([s*8.62,14.29,mid+j*2.19],[s*8.62,12.44,mid+j*2.19],.078,steel);
    }
    boxAt(s*8.31,12.77,mid,1.64,.71,3.42,oxide);
    boxAt(s*9.17,12.84,mid,.055,.38,1.87,dark);
  }
  for(const [y,w,h,d,c] of [[19.2,20.4,.52,9,ivory],[19.87,19.2,.96,7.7,cream],
       [21.06,19.73,1.56,8.09,dark],[22.0,20.65,.43,9.1,ivory],[22.32,20.53,.22,8.79,oxide]]){
    boxAt(0,y,mid,w,h,d,c);
  }
  for(const s of [-1,1]){
    for(let i=-6;i<=6;i++)boxAt(i*1.605,21.09,mid+s*4.08,.16,1.57,.18,ivory);
    for(let i=-2;i<=2;i++){
      boxAt(s*9.91,21.09,mid+i*1.55,.14,1.57,.13,ivory);
      if(i!==2)boxAt(s*9.88,21.09,mid+(i+.5)*1.55,.055,1.38,1.34,i===0?"#ac8260":"#50717b");
    }
    for(let j=-6;j<=6;j++)boxAt(j*1.5,22.78,mid+s*4.26,.066,.88,.066,steel);
    boxAt(0,23.18,mid+s*4.26,18.13,.069,.069,steel);
    line([s*7,22.43,mid],[0,30.85,mid],.054,steel);
    line([0,22.48,mid+1.95*s],[0,29.2,mid],.21,cream);
    line([s*3.4,22.48,mid],[0,29.2,mid],.21,cream);
    pipe(s*5,22.87,mid,.4,.64,.87,steel);
    add("plain",new THREE.SphereGeometry(1.01,10,7),s*5,24.1,mid,ivory);
    pipe(s*8,23.65,mid+1.5,.079,.14,2.59,cream);
  }
  pipe(0,27.85,mid,.114,.44,11,ivory);
  for(let i=0;i<3;i++){
    boxAt(0,25.9+i*2.66,mid,.58,.23,8-i*2.18,cream);
    pipe(0,26.55+i*2.66,mid+1,.29,.45,.54,steel);
  }
  boxAt(0,31.68,mid,3.92,.27,.64,ivory);
  boxAt(0,33.48,mid,.29,.32,.29,"#ff5c39","lamp");
  // Separate stack casing and twin flues. The aft crane stands at Z=46.
  boxAt(1,9.24,52,10,5.86,5,cream);
  for(const [y,r,h,c] of [[13.19,3.12,2.16,steel],[16.23,3,4.16,oxide],[17.0,3.05,.74,ivory],[18.96,3.14,1.48,dark]])
    pipe(1,y,52,r,r,h,c,14);
  for(const s of [-1,1])pipe(1+s,20.33,52,.71,.72,1.46,dark);
  // Quay fenders, bollards and taut bow and stern lines.
  for(const z of [-49,-34,-14,6,26,46,57]){
    boxAt(-11.53,-.67,z,.59,2.18,1.9,dark);
    pipe(-13,.38,z,.39,.48,.82,steel);
    pipe(-13,.88,z,.61,.61,.2,ochre);
  }
  for(const [z,t,h] of [[-49,-38,6.46],[-34,-30,6.24],[46,39,6.24],[57,46,6.24]]){
    for(const d of [-.44,.44]){
      pipe(-8.9,h+.41,t+d,.25,.25,.96,steel);
      pipe(-8.9,h+.91,t+d,.34,.34,.13,ochre);
      line([-13,.74,z],[-8.9,h+.72,t+d],.116,d<0?cream:steel);
    }
  }
  DUMMY.rotation.set(0,0,0,dummyOrder);
  for(const [key,b] of Object.entries(batches)){
    const mesh=b.mesh(MAT[key],false);
    mesh.name="ferro-berth-"+key;
    WORLD_EXTRA.push(mesh);
  }
}

// Ferro's dry bulk terminal. Only the scenery outside the fence gets long
// baked shadows. The playable lanes keep the game's live shadow receiver.
function ferroHarbor(perimeter) {
  dockFreighter();
  const feet=[];
  const ground=(x,z,w,d,h)=>feet.push({x,z,w,d,h});
  const paint=["#8b4738","#9a5b44","#406674","#4c7371","#b0945d","#68737a","#c3b9a7","#345367"];
  // The classic layout consumes 90 consignments (5 draws plus one per
  // container), 26 buildings (5 each), then 14 hill controls (4 each).
  // Assign the same draws to surveyed rows to keep the next map RNG state
  // identical while avoiding intersecting stacks and blocking the runout.
  function stack(x, z, alongX, reserve=false) {
    const occupancy=RND(), offset=RND()-.5, age=RND(), n=1+Math.floor(RND()*3);
    const patina=RND()<.5?"#504338":"#d9c7ae";
    x+=alongX?offset*.15:offset*.33;
    z+=alongX?offset*.33:offset*.15;
    const empty=reserve || occupancy<.17;
    for(let i=0; i<n; i++){
      const color=mixHex(pick(paint),patina,age*.22);
      if(!empty) freightStack(x,2.6*i,z,alongX,color);
    }
    if(!empty) ground(x,z,alongX?6.1:2.44,alongX?2.44:6.1,n*2.6);
  }
  for(const {b,wall} of perimeter) if(!wall)
    ground((b.x0+b.x1)*.5,(b.z0+b.z1)*.5,b.x1-b.x0,b.z1-b.z0,b.h);
  // The runout ends in a braced stop and rubber buffers on both tracks.
  for(const s of [-1,1]){
    const x=(HALF+14.45)*s;
    for(const t of [-.72,.72]){
      box("metal",.19,1.2,.19,x,.8,t,"#39454a");
      seg("metal",new THREE.Vector3(x-1.48*s,.22,t),new THREE.Vector3(x,1.22,t),.16,"#5b4940");
      box("metal",.35,.3,.38,x-.26*s,1.16,t,"#302f30");
    }
    box("hazard",.28,.41,2.71,x,1.16,0,"#e0c999",{tu:.95});
    ground(x,0,1.8,2.6,1.4);
    // Parallel rows leave clear truck alleys, crane rails and a rail throat.
    for(const end of [-1,1]) for(let row=0;row<(s<0?3:2);row++){
      const px=s*(HALF+20.5+row*4.2);
      for(let j=0;j<7;j++){
        const z=end*(8.8+j*6.45+(j>=4?6.5:0));
        stack(px,z,false,row===0 && j===0);
      }
    }
    for(let i=-5;i<=6;i++) {
      if(Math.abs(i)===2) continue;
      stack(i*6.5,s*(HALF+22),true);
    }
  }
  portCrane(70,-30,"#c23a2e"); portCrane(70,8,"#e6e2da"); portCrane(70,46,"#c23a2e");
  for(const x of [63,77]){
    box("metal",.32,.13,146,x,.055,0,"#555861");
    for(const z of [-39,-21,-1,17,37,55]) ground(x,z,2.2,5.2,4);
  }
  // Silo batteries share a transfer gallery, crown bands and dust collectors.
  const steel="#49565c", pale="#abaea4";
  ferroSurface("ferroSilo",256,0,(g,w,h)=>{
    const r=rng32(943);
    g.fillStyle="#e1e0d8";g.fillRect(0,0,w,h);
    for(let j=0;j<h;j+=32){
      const start=j%64?-32:0;
      for(let i=start;i<w;i+=64){
        g.fillStyle="rgba(63,54,41,"+r()*.16+")";g.fillRect(i,j,64,32);
        g.strokeStyle="#46372862";g.strokeRect(i,j,64,32);
      }
    }
    for(let i=0;i<550;i++){
      g.fillStyle=i%4?"#62504419":"#b0673821";
      g.fillRect(w*r(),h* Math.pow(r(),2),r()*3,6+r()*39);
    }
  });
  function battery(x,z,n,alongX,h){
    const length=(n-1)*7.8, w=alongX?length+7:7,d=alongX?7:length+7;
    ground(x,z,w,d,h);
    for(let i=0;i<n;i++){
      const u=i*7.8-length/2,X=x+(alongX?u:0),Z=z+(alongX?0:u);
      const drum=(y,r1,r2,height,c)=>put("metal",new THREE.CylinderGeometry(r1,r2,height,18),X,y,Z,c);
      put("ferroSilo",new THREE.CylinderGeometry(3.61,3.61,h,18),X,h*.5,Z,i%3?"#959c9e":"#7c878c");
      const px=X+(alongX?0:3.78),pz=Z+(alongX?3.78:0);
      put("metal",new THREE.CylinderGeometry(.145,.145,h,6),px,h*.5,pz,"#665d4b");
      for(const y of [1,h*.4,h-.2])box("metal",.53,.24,.53,px,y,pz,steel);
      drum(h+.93,1.16,3.7,1.9,pale);
      drum(h+2.21,.77,.77,1,"#566267");
      for(const y of [1,h*.4,h-.2])drum(y,3.72,3.72,.35,steel);
      drum(h-2.7,3.66,3.66,1.27,"#8d4a36");
    }
    const bridge=(y,off,depth,height,color)=>
      box("metal",alongX?w:depth,height,alongX?depth:d,x+(alongX?0:off),y,z+(alongX?off:0),color);
    bridge(h+2.86,0,2.4,.42,steel);bridge(h+3.57,0,1.28,1.14,pale);
    for(const sign of [-1,1])bridge(h+4.03,sign*1.17,.09,.1,steel);
    for(let j=-length/2-2;j<=length/2+2;j+=3.7)for(const k of [-1.17,1.17])
      box("metal",.103,1.1,.103,x+(alongX?j:k),h+3.5,z+(alongX?k:j),steel);
    const towerX=x+(alongX?length/2+6:0),towerZ=z+(alongX?0:length/2+6);
    box("corr",4.9,h+9,5.4,towerX,(h+9)/2,towerZ,"#727e7d",{tu:.55,tv:4,ao:true});
    box("metal",5.5,.4,5.9,towerX,h+9,towerZ,steel);
    box("metal",5.04,1.33,5.56,towerX,h+7,towerZ,"#28363e");
  }
  battery(-76,-12,5,false,19);
  battery(16,-72,4,true,16);
  for(const [x,z,h] of [[-66,-65,37],[-76,-65,32],[-70,50,43]]){
    put("conc",new THREE.CylinderGeometry(1.22,2.15,h,12),x,h/2,z,"#9d998c");
    for(const y of [h-1.6,h-7.6])
      put("metal",new THREE.CylinderGeometry(1.27+(h-y-1.5)/h,1.28+(h-y+1.5)/h,3,12),x,y,z,"#a14838");
    put("metal",new THREE.CylinderGeometry(1.74,1.74,.38,12),x,h-10,z,steel);
    box("lamp",.3,.34,.3,x,h+.16,z,"#fc7b46");
    ground(x,z,4,4,h);
  }
  // Break up the far quay and give the pier a visible edge at water level.
  box("conc",.55,1.94,180,-89.72,-.61,0,"#737575",{tu:3});
  for(let z=-42;z<=42;z+=7){
    put("metal",new THREE.CylinderGeometry(.35,.49,.84,8),-88.85,.42,z,"#424749");
    put("metal",new THREE.CylinderGeometry(.56,.56,.17,8),-88.85,.93,z,"#ac8450");
  }
  // Recede the central business district in two depths. Tops step down as
  // the skyline crosses the harbour basin, leaving the crane outlines open.
  for(let k=0;k<26;k++){
    const x=-154+k*12+RND()*3, z=(k%2?154:190)+RND()*14;
    const w=10+RND()*10,h=14+(20+42*Math.exp(-Math.pow((x+30)/64,2)))*(.32+.68*RND());
    const depth=w*(.64+.36*RND());
    box("towers",w,h,depth,x,h/2,z,"#abb9cc",{tu:26,tv:46});
    box("plain",w*.61,3,depth*.77,x,h+1.5,z,"#626977");
    if(k%4===1)box("plain",.58,8,.58,x-1,h+6,z,"#474f5f");
  }
  const hills=Array.from({length:14},()=>[RND(),RND(),RND(),RND()]);
  return {feet,hills};
}

// Low, broken foothills behind the industrial park. Both skirts share one
// geometry. Periodic noise avoids a gap where the horizon closes.
function ferroFoothills(gr,hills){
  const p=[],c=[],idx=[],N=320;
  for(let layer=0;layer<2;layer++){
    const base=p.length/3, seed=517+layer, radius=layer?145:205;
    for(let i=0;i<=N;i++){
      const a=i*Math.PI*2/N, x=Math.cos(a), z=Math.sin(a);
      let height=0;
      for(let m=0;m<5;m++){
        const f=14<<m,t=(i%N)*f/N,k=Math.floor(t),b=smooth(t-k);
        height+=((1-b)*hash3(k,m,0,seed)+b*hash3((k+1)%f,m,0,seed))*(layer?11:27)*Math.pow(.53,m);
      }
      const section=i%N*hills.length/N, k=Math.floor(section), u=smooth(section-k);
      const near=hills[k],far=hills[(k+1)%hills.length];
      const scale=.80+.42*((1-u)*near[layer]+u*far[layer]);
      const h=(height*scale+4)*(1-.58*Math.max(0,x));
      const r=radius+14*((1-u)*near[layer+2]+u*far[layer+2]-.5);
      p.push(r*x,-4,r*z,r*x,h,r*z);
      const lo=lin(layer?"#997a71":"#ba8d80"),hi=lin(layer?"#554f62":"#6b6276");
      c.push(lo.r,lo.g,lo.b,hi.r,hi.g,hi.b);
      const j=base+i*2;
      if(i<N)idx.push(j,j+1,j+2,j+1,j+3,j+2);
    }
  }
  const g=new THREE.BufferGeometry();
  g.setAttribute("position",new THREE.Float32BufferAttribute(p,3));
  g.setAttribute("color",new THREE.Float32BufferAttribute(c,3));g.setIndex(idx);
  gr.add(new THREE.Mesh(g,new THREE.MeshBasicMaterial({vertexColors:true,side:THREE.DoubleSide})));
}

// One scoped, baked apron texture for the entire off-map freight terminal.
// Draw road paint first so the long dusk shadows also fall across markings.
function ferroHardstand(gr,{feet,hills}){
  const R=90;
  function paint(g,w,h) {
    const rnd=rng32(87991);
    g.save();
    g.translate(w/2,h/2);g.scale(w/(2*R),h/(2*R));
    for(let x=-R;x<R;x+=12)for(let z=-R;z<R;z+=12)g.drawImage(TX.asphalt.image,x,z,12,12);
    g.fillStyle="#85858063"; g.fillRect(-R,-R,2*R,2*R);
    for(let i=-R;i<R;i+=6){
      g.fillStyle="#201d2161";g.fillRect(i,-R,.10,2*R);g.fillRect(-R,i,2*R,.10);
      for(let j=-R;j<R;j+=6){g.fillStyle="rgba(28,26,24,"+rnd()*.138+")";g.fillRect(i,j,6,6);}
    }
    // Lane edges, worn tyre bands, centre dashes and the hatch at the stop.
    for(const s of [-1,1]){
      for(const x of [s*(HALF+1.45),s*(HALF+11.9),s*(HALF+16.4),s*(HALF+18.3)]){
        g.fillStyle="#e9c079cc";g.fillRect(x,-56,.18,112);
        for(const t of [-1,1]){
          g.fillStyle="#1518213b";g.fillRect(x+t*.63,-56,.42,112);
        }
      }
      for(let z=-54;z<54;z+=4){
        g.fillStyle="#ccc9aa";g.fillRect(s*(HALF+14),z,.2,2);
        if(Math.abs(z)>5){g.fillStyle="#cba873";g.fillRect(s*(HALF+19),z,2*s,.16);}
      }
      g.save();g.scale(s,1);g.translate(HALF+16,0);g.strokeStyle="#e4b74c";g.lineWidth=.21;
      g.strokeRect(0,-3.3,9,6.6);
      for(let j=0;j<7;j++){g.beginPath();g.moveTo(.5+j*1.2,-3.2);g.lineTo(1.3+j*1.2,3.2);g.stroke();}
      g.restore();
    }
    // Shadows use the map's sun vector. Rain has softer contact shade only.
    if(!WEATHER){
      const [sx,sy,sz]=THEMES[1].sun;
      g.beginPath();
      for(const {x,z,w,d,h} of feet){
        const a=x-w/2,b=x+w/2,c=z-d/2,e=z+d/2;
        const dx=-sx*h/sy,dz=-sz*h/sy;
        g.moveTo(a,c);g.lineTo(a+dx,c+dz);g.lineTo(b+dx,c+dz);g.lineTo(b+dx,e+dz);
        g.lineTo(b,e);g.lineTo(a,e);g.closePath();
      }
      g.fillStyle="#141c3659";g.fill();
    }
    for(const {x,z,w,d} of feet)for(const gap of [1.1,.61,.32,.15]){
      g.fillStyle="#0c0c1630";g.fillRect(x-w/2-gap,z-d/2-gap,w+2*gap,d+2*gap);
    }
    g.fillStyle="#272a33a9";g.fillRect(-HALF-15,-1.76,2*HALF+30,3.52);
    g.fillStyle="#18172878";g.fillRect(-HALF-15,-1.53,2*HALF+30,3.06);
    g.restore();
  }
  const surface=canvasTex(1024,1024,paint);
  surface.userData={scoped:true};
  surface.wrapS=surface.wrapT=THREE.ClampToEdgeWrapping;
  const p=[],uv=[],indices=[];
  function strip(x0,z0,x1,z1){
    const k=p.length/3;
    for(const [x,z] of [[x0,z0],[x0,z1],[x1,z1],[x1,z0]]){
      p.push(x,0,z);uv.push(.5+x/(2*R),.5-z/(2*R));
    }
    indices.push(k,k+1,k+2,k,k+2,k+3);
  }
  strip(-R,-R,-HALF,R);strip(HALF,-R,R,R);
  strip(-HALF,-R,HALF,-HALF);strip(-HALF,HALF,HALF,R);
  const plane=new THREE.BufferGeometry();
  plane.setAttribute("position",new THREE.Float32BufferAttribute(p,3));
  plane.setAttribute("uv",new THREE.Float32BufferAttribute(uv,2));
  plane.setIndex(indices);plane.computeVertexNormals();
  const yard=new THREE.Mesh(plane,new THREE.MeshStandardMaterial({map:surface,roughness:.92}));
  // A rematch can switch weather without rebuilding this world. Repaint
  // only the scoped apron on that transition, reusing the existing canvas.
  let lighting=WEATHER;
  yard.onBeforeRender=()=>{
    if(lighting===WEATHER) return;
    const c=surface.image;
    paint(c.getContext("2d"),c.width,c.height);
    surface.needsUpdate=true;
    lighting=WEATHER;
  };
  yard.receiveShadow=true;gr.add(yard);
  const water=new THREE.Mesh(new THREE.PlaneGeometry(580,580),new THREE.MeshStandardMaterial({color:lin("#394755"),roughness:.66}));
  water.rotation.x=-Math.PI/2;water.position.y=-1.1;gr.add(water);
  ferroFoothills(gr,hills);
}
