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
  const coating=loadSurfaceTexture(RIVIERA_DATA.worn_cracked_plaster_diff);
  wall.customProgramCacheKey=()=>key.call(wall)+'|vale-lime';
  wall.onBeforeCompile=(sh,renderer)=>{
    standard.call(wall,sh,renderer);
    sh.uniforms.valePaint={value:coating};
    sh.fragmentShader='uniform sampler2D valePaint;\n'+sh.fragmentShader.replace('#include <map_fragment>',`
      vec2 coatUv=vUv*vec2(.85,.92);
      vec3 coat=mapTexelToLinear(texture2D(valePaint,coatUv)).rgb*vec3(1.29,1.18,1.);
      vec3 chip=mapTexelToLinear(texture2D(map,vUv)).rgb;
      vec2 drift=vec2(vUv.x*.95+vUv.y*.63,vUv.y-vUv.x*.6);
      float flake=texture2D(valePaint,drift*.45).r;
      float weather=.52*flake+.22*cos(dot(vUv,vec2(1.83,1.27)))+.13*sin(dot(vUv,vec2(4.3,-3.3)));
      weather+=.4*chip.r+.05*sin(vUv.x*16.);
      float valeCover=smoothstep(.33,.47,weather);
      diffuseColor.rgb*=mix(chip,coat,.1+.82*valeCover);
    `).replace('#include <normal_fragment_maps>',THREE.ShaderChunk.normal_fragment_maps.replace(
      'mapN.xy *= normalScale;', 'mapN.xy *= normalScale * (1.-.76*valeCover);'));
  };
  // Long exposed fibres, hairline splitting, flecks of the previous coat,
  // and dark cut ends. This atlas is independent of the world layout seed.
  const timber=canvasTex(256,512,(g,w,h)=>{
    const rnd=rng32(734625);
    g.fillStyle='#ccc9c2';g.fillRect(0,0,w,h);
    for(let i=0;i<4500;i++){
      const x=rnd()*w,y=rnd()*h,d=rnd()**3;
      const drift=.84*Math.sin(x*.172)+.84*Math.sin(y*.028);
      g.strokeStyle=i%3===0?'#6b554284':i%3===1?'#53453549':'#fff6dfa0';
      g.lineWidth=.42+d*.69;g.beginPath();g.moveTo(x,y);
      g.quadraticCurveTo(x+drift,y+2+d*34,x+.43*drift,y+5+d*64);g.stroke();
    }
    for(let i=0;i<93;i++){
      const x=rnd()*w,y=rnd()*h;
      for(let j=0;j<12;j++){
        const u=x+23*(rnd()-.5),v=y+53*(rnd()-.5);
        g.fillStyle=j%3?'#563e2596':'#f7dfc799';g.fillRect(u,v,.2+3*rnd(),2+5*rnd());
      }
    }
    const edge=g.createLinearGradient(0,0,0,h);
    for(const [t,c] of [[0,'#1c180eb6'],[.08,'#342c1d00'],[.85,'#342c1d00'],[1,'#171e1484']])edge.addColorStop(t,c);
    g.fillStyle=edge;g.fillRect(0,0,w,h);
  });
  MAT.valeTimber=std({map:timber,roughness:.77});
  SHARED_TEX.add(timber);SHARED_MATS.add(MAT.valeTimber);BK.valeTimber=new Batch();
}

// Local limewash, dark pine shutters and successive coats of marine paint.
// Existing colour choices are inputs, so these variations consume no layout RNG.
function valePalette(b,S,x,z){
  const r=hash3(x,b.h,z,221),village=MAPID!==0;
  const paint=village?['#b47e53','#c89869','#eac797','#efdbb8','#d9c1a1']:['#d6bc97','#c99577','#efd3a3','#e3c7ac','#e6d5be'];
  const trim=['#5d725b','#485851','#788773','#475651','#485348'];
  const doors=['#77978a','#799688','#9b8061','#867461','#667968'];
  S.wall=mixHex(S.wall,S.tower?'#eee5d1':paint[Math.floor(5*r)],.61);
  S.shutter=mixHex(S.shutter,trim[Math.floor(5*r)],village?.83:.68);
  S.door=mixHex(S.door,doors[Math.floor(5*hash3(x,z,r,284))],village?.91:.68);
  S.plinth=mixHex(S.plinth,'#c3b396',.78);
  S.trim=mixHex(S.trim,'#dac8aa',.76);
  S.stone=mixHex(S.stone,'#bda989',.52);
  S.band=mixHex(S.wall,'#cfbda9',.54);
}

// Each building retains its sealed native box. The vertex field under the
// original plaster adds uneven limewash, eave staining and damp at the curb.
// Keep the original projected UVs on every wall and both horizontal caps.
function rivieraShell(b,S,w,h,d,x,z){
  valeMaterials();
  valePalette(b,S,x,z);
  if(MAPID===4&&S.roof==="flat")parishTilework(b,S);
  const stone=!!S.tower||MAPID===6&&hash3(x,h,z,97)<.29;
  const repeat=stone?2.36:2.69+1.21*hash3(x,z,h,159);
  // Only one face of a perimeter house can be seen from the town.
  const tile=Number.isInteger(b.i)?.77:2.4;
  const sx=Math.ceil(w/tile),sz=Math.ceil(d/tile),sy=Math.ceil(h/.44);
  const g=new THREE.BoxGeometry(w,h,d,sx,sy,sz);
  const {position:v,normal:n,uv}=g.attributes;
  const gain=new Float32Array(v.count*3);
  for(let i=0;i<v.count;i++){
    const X=v.getX(i)+x,Y=v.getY(i)+h*.5,Z=v.getZ(i)+z;
    const nx=n.getX(i),nz=n.getZ(i);
    if(!nx&&!nz)uv.setXY(i,X/repeat,Z/repeat);
    else uv.setXY(i,(nx?-Z*nx:X*nz)/repeat+hash3(x,z,nx,912),Y/repeat+hash3(x,z,nz,41));
    // Match runoff on adjacent faces by sampling at a common world corner.
    const rain=hash3(X,1,Z,282),chip=hash3(X,Y,Z,114);
    const drip=(.32+rain*.23)*Math.exp((Y-h)*2.1);
    const damp=(.14+rain*.27)*Math.exp(-Math.max(0,Y-.61)*2.67);
    const bias=.97+.082*(chip-.5)+.037*Math.sin(X*2.52+Z*.84+Y*1.4);
    const ao=AOF(Y);
    gain[3*i]=ao*(bias-drip-damp);
    gain[3*i+1]=ao*(bias-drip*.96-damp*1.05);
    gain[3*i+2]=ao*(bias-drip*.88-damp*1.16);
  }
  g.userData.roomRadiance=gain;
  put(stone?"valeStone":"valeLime",g,x,h*.5,z,S.wall);
}

// One atlas for the three settlements. Merchandise, lettered fascia, folded
// cloth, street reflections and curtains share the same baked palette.
const RIVIERA_SHOPS=[
  ["PANIFICIO","FORNO A LEGNA","#79372a","#ad4331"],
  ["ENOTECA","VINI  •  OLIO","#51263a","#66374b"],
  ["ALIMENTARI","FRUTTA  E  VERDURA","#205048","#3b7963"],
  ["LIBRERIA","LIBRI  •  STAMPE","#22435d","#335f76"]
];
function rivieraFacadeAtlas() {
  if(MAT.rivieraGlass)return;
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
    for(let i=0;i<4;i++){
      const [name,tag,ink,canvas]=RIVIERA_SHOPS[i];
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
      // Four street numbers occupy the strip above each display case.
      for(let j=0;j<4;j++){
        const x=i*256+j*64;
        rect(x,0,64,40,"#21435a");rect(x+3,3,58,34,"#e4d8b9");rect(x+5,5,54,30,"#21435a");
        g.textAlign="center";g.font="bold 29px Georgia, serif";g.fillStyle="#f2e3c8";
        g.fillText(String(i*4+j+1),x+32,30);
      }
      // Sign-writer's enamel with small brass fasteners and rub-through.
      g.save();g.translate((i%2)*512,448+128*(i>>1));
      rect(0,0,512,128,ink);
      for(const n of [6,10]){g.strokeStyle="#daa969";g.lineWidth=n===6?2:1;g.strokeRect(n,n,512-2*n,128-2*n);}
      g.textAlign="center";g.font="bold 61px Georgia, serif";g.fillStyle="#fff0cf";g.fillText(name,256,74,456);
      g.font="bold 21px sans-serif";g.fillStyle="#e9bf80";g.fillText(tag,256,104,280);
      for(const x of [20,492])for(const y of [20,108])oval(x,y,3,3,"#e3ce97");
      for(let k=0;k<300;k++)rect(rng()*509,rng()*125,1+rng()*4,1.1,k%2?"#ffe8b74e":"#1421214c");
      g.restore();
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
      for(let j=0;j<10;j++){
        const x=256*i+25.6*j;
        rect(x,960,25.9,64,j%2?canvas:"#f2e0bd");
        shade(x,960,25.9,64,"#381a124a","#fff9d711");
        rect(x,960,1.5,64,"#5d422534");
      }
    }
    const data=g.getImageData(0,0,w,h),px=data.data;
    for(let i=0;i<px.length;i+=4){
      const d=(rng()-.5)*21;px[i]+=d;px[i+1]+=d;px[i+2]+=d;
    }
    g.putImageData(data,0,0);
  });
  atlas.wrapS=atlas.wrapT=THREE.ClampToEdgeWrapping;
  MAT.rivieraGlass=std({map:atlas,roughness:.61});
  SHARED_TEX.add(atlas);SHARED_MATS.add(MAT.rivieraGlass);BK.rivieraGlass=new Batch();
}
function rivieraPanel(f,u,y,out,w,h,x0,y0,dx,dy,scallop=false){
  const p=new THREE.PlaneGeometry(w,h,scallop?60:1,1),v=p.attributes.position,uv=p.attributes.uv;
  for(let k=0;k<uv.count;k++){
    const a=uv.getX(k),b=uv.getY(k);
    if(!b&&scallop)v.setY(k,v.getY(k)-.057*Math.abs(Math.sin(a*10*Math.PI)));
    uv.setXY(k,(x0+Math.sign(dx)*2+a*(dx-Math.sign(dx)*4))/1024,1-(y0+2+(1-b)*(dy-4))/1024);
  }
  fput("rivieraGlass",p,f,u,y,out,"#ffffff");
}
function rivieraShade(f,u,y,w,id){
  const d=.82,angle=.31,front=.068+d*Math.cos(angle),edge=y-d*Math.sin(angle);
  // Map the same canvas stripes to both faces, including the exposed lining.
  const cover=new THREE.BoxGeometry(w,.028,d),uv=cover.attributes.uv,v=cover.attributes.position;
  for(let i=0;i<uv.count;i++){
    uv.setXY(i,(256*id+128+252*v.getX(i)/w)/1024,1-(992+58*v.getZ(i)/d)/1024);
  }
  fput("rivieraGlass",cover,f,u,(edge+y)*.5,(front+.068)*.5,"#ffffff",{rx:angle});
  rivieraPanel(f,u,edge-.048,front+.011,w,.168,id*256,960,256,64,true);
  fbox("metal",f,u,edge-.008,front-.02,w,.027,.043,"#473f35");
  fbox("metal",f,u,y,.051,w+.06,.092,.099,"#554739");
  for(const s of [-1,1]){
    const x=u+s*(w/2-.022);
    fbox("metal",f,x,edge+.022,.043,.058,.498,.087,"#54412e");
    fbox("metal",f,x,edge-.025,front*.5,.038,.044,front,"#4f4a3e");
    fbox("metal",f,x,edge-.119,.232,.038,.043,.438,"#52432e",{rx:-.45});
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
// stock change. No wall is removed from the native collision footprint.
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
  rivieraStock(f,u,w,id);
  rivieraSign(f,u,2.687,w+.046,id);
  if(f.awning)rivieraShade(f,u,3.385,w+.16,id);
}

// Assign a trade to each street address. Other shop bays keep the seeded
// assortment. Don't add a canopy directly through an upper balcony.
function rivieraFront(f,b,S) {
  rivieraFacadeAtlas();
  const [px,pz]=fpoint(f,0,.24);
  const street=exposed(px,pz);
  if (MAPID===0) {
    if (f.nz && (b.i===4||b.i===5)) f.trade=1;
    else if (f.nz && (b.i===8||b.i===9)) f.trade=2;
    else if (f.nz && (b.i===10||b.i===11)) f.trade=0;
    else if (f.nx && (b.i===16||b.i===17)) f.trade=2;
    else if (b.i===18||b.i===19) f.trade=3;
    else if (b.i===20||b.i===21) f.trade=0;
    f.awning=b.h<6.7;
  } else {
    f.trade=MAPID===4?1:0;
  }
  if(street)valeGarden(f,b);
  if(street&&MAPID===0)vellaraStreet(f,b,S);
  if(street&&MAPID===4){parishService(f,b);parishFooting(f,817*b.i+7*f.nx+f.nz);}
  if (!street && f.W<4.5) return;
  const trim=mixHex(S.trim,S.wall,.48);
  fbox("valeLime",f,0,b.h-.232,.055,f.W,.109,.117,trim,{tu:1.5});
  // A two-course string moulding follows the original ground-floor ceiling.
  if (MAPID===0 && b.h>=5 && b.h<6.7) {
    fbox("valeLime",f,0,3.131,.033,f.W,.126,.072,S.band,{tu:3});
    fbox("valeLime",f,0,3.21,.057,f.W,.049,.119,S.stone,{tu:1.5});
  }
  // Loft windows for the half storeys missed by the 3.1 m floor cadence.
  // Their layout does not advance the map's dressing random stream.
  if(b.h>=5 && b.h<6.7 && f.W>2.63){
    const n=Math.max(1,Math.floor(f.W/2.5)),step=f.W/n;
    const h=Math.min(1.45,b.h-4.12),y=3.498+(b.h-5)*.145;
    for(let i=0;i<n;i++){
      const x=(i+.5)*step-f.W*.5;
      const [px,pz]=fpoint(f,x,.7);
      if(!exposed(px,pz))continue;
      rivieraPane(f,x,y,S,false,h);
      for(const s of [-1,1])fbox("valeLime",f,x+s*.529,y+h*.5,.042,.104,h,.091,trim,{tu:1.28});
      fbox("valeLime",f,x,y-.046,.087,1.264,.094,.217,S.stone,{tu:.89});
      fbox("valeLime",f,x,y+h+.074,.061,1.213,.134,.146,S.trim,{tu:.92});
      const seed=hash3(f.cx+x,y,f.cz,2044);
      if(S.shutters||seed<.71)for(const s of [-1,1])
        rivieraShutter(f,x+s*.73,y+h*.5,h,s*.092,S.shutter,.071);
      if(seed>.33||h<.9||f.vines)continue;
      fbox("plain",f,x,y+.068,.24,.83,.184,.202,"#ad5e3d");
      valeGeraniums(f,x,y+.155,.358,.83,seed*4294967296);
    }
  }
  if(MAPID!==0)return;
  // Shallow end quoins stay flush with the existing door surrounds.
  for(const s of [-1,1]){
    const x=s*(f.W/2-.126);
    if(f.W<2.28)continue;
    fbox("valeLime",f,x,b.h*.5,.029,.25,b.h-.133,.064,trim,{tu:1.1,ao:true});
    if(!Number.isInteger(b.i))continue;
    for(let k=0;k<5;k++)
      fbox("valeLime",f,x-s*(k%2)*.054,.782+k*.369,.048,k%2?.391:.293,.343,.113,k%2?S.stone:trim,{tu:.78});
  }

}
function rivieraPane(f,u,yb,S,tall,h=tall?2.15:1.45){
  const i=Math.floor(hash3(f.cx+u,yb,f.cz,19)*4);
  fbox("wood",f,u,yb+h*.5,.027,.95,h,.056,"#463a2e");
  rivieraPanel(f,u,yb+h*.5,.063,.87,h-.079,i*256,704,256,256);
  fbox("wood",f,u,yb+h*.5,.077,.048,h-.045,.036,"#7c6249");
  for(const y of [.333,.667])fbox("wood",f,u,yb+h*y,.075,.869,.029,.031,"#694833");
}
function rivieraShutter(f,x,y,h,angle,ink,out=.057){
  fbox("slats",f,x,y,out,.448,h,.054,mixHex(ink,"#474239",.3),{stretch:true,ry:angle});
  for(const s of [-1,1]){
    fbox("valeTimber",f,x+Math.sin(angle)*.036,y+s*h*.39,out+Math.cos(angle)*.036,.433,.049,.042,ink,{ry:angle});
    fbox("metal",f,x+Math.sin(angle)*.06,y+s*h*.39,out+Math.cos(angle)*.06,.256,.026,.021,"#443a32",{ry:angle});
  }
}

function flowerBox(fa, u, yb, ww) {
  fbox("wood", fa, u, yb + 0.06, 0.2, ww, 0.18, 0.22, "#7a5636", { tu: 1 });
  for (const s of [-1, 1]) fput("foliage", new THREE.PlaneGeometry(.569,.361), fa,u+s*.209,yb+.224,.234,"#719548",{ry:s*.36});
  for (let k = 0; k < 7; k++) {
    const r = 0.08 + RND() * 0.06;
    fput("leaf", new THREE.IcosahedronGeometry(r*.56, 0), fa, u - ww / 2 + 0.1 + RND() * (ww - 0.2), yb + 0.2 + RND() * 0.08, 0.2 + (RND() - 0.5) * 0.12, k < 3 ? pick(GREENS) : pick(FLOWERS));
  }
}
function windowAt(fa, u, yb, S, tall, ground) {
  const wh = tall ? 2.15 : 1.45, ww = 0.95, yc = yb + wh / 2;
  rivieraPane(fa,u,yb,S,tall);
  fbox("plain", fa, u, yb + wh + 0.04, 0.05, ww + 0.16, 0.08, 0.1, S.trim);
  fbox("plain", fa, u - ww / 2 - 0.04, yc, 0.05, 0.08, wh + 0.08, 0.1, S.trim);
  fbox("plain", fa, u + ww / 2 + 0.04, yc, 0.05, 0.08, wh + 0.08, 0.1, S.trim);
  fbox("valeLime", fa, u, yb + wh + 0.17, 0.06, ww + 0.4, 0.18, 0.12, S.stone, { tu: 1.2 });
  if (!tall) fbox("valeLime", fa, u, yb - 0.04, 0.1, ww + 0.32, 0.08, 0.22, S.stone, { tu: 1.2 });
  if (ground && RND() < 0.45) { // iron grille on street-level windows
    for (let k = 0; k < 5; k++) fbox("metal", fa, u - ww / 2 + 0.12 + k * (ww - 0.24) / 4, yc, 0.12, 0.025, wh, 0.025, "#2f2f2c");
    fbox("metal", fa, u, yc, 0.12, ww, 0.03, 0.03, "#2f2f2c");
    return;
  }
  const st = RND();
  if(S.shutters && st<.88)for(const s of [-1,1]){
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

// Lanterns and closed timber doors are wall details, never open passages.
function wallLamp(f,u,y){
  const iron="#34332d",bronze="#8e6a42";
  fbox("metal",f,u,y,.03,.092,.314,.08,iron);
  fbox("metal",f,u,y+.037,.198,.039,.042,.387,iron);
  fbox("metal",f,u,y-.018,.16,.036,.028,.268,iron,{rx:-.46});
  fput("metal",new THREE.CylinderGeometry(.048,.145,.107,6),f,u,y-.049,.327,iron);
  fput("lamp",new THREE.CylinderGeometry(.096,.077,.208,6),f,u,y-.204,.327,"#ffdf97");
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
  fput("plain",new THREE.CircleGeometry(r,18,0,Math.PI),f,u,y,.049,"#222520");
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
const parishThresholds=new WeakMap();
function doorAt(f,u,S){
  if(MAPID===4&&f.nz&&f.nz*f.cz<0&&Math.abs(f.cz)<10){
    if(!parishThresholds.has(SOLIDS))parishThresholds.set(SOLIDS,[]);
    parishThresholds.get(SOLIDS).push(fpoint(f,u,.28));
  }
  const aged=hash3(f.cx,u,f.cz,533),arched=!S.tower&&(aged<.67||f.vines&&u<0);
  const h=arched?2.134:2.29, stain=mixHex(S.door,'#342d23',.32);
  const paint=f.vines&&MAPID===4?mixHex(S.door,'#98beaa',.93)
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
  if(arched)valeFanlight(f,u,S);
  else{
    fbox("valeLime",f,u,h+.076,.079,1.367,.148,.176,S.stone,{tu:1.63});
    fbox("valeLime",f,u,h+.17,.121,1.458,.063,.231,S.trim,{tu:1.39});
    fbox("valeLime",f,u,h+.046,.143,.163,.212,.116,S.trim);
  }
  fbox("valeTimber",f,u,h-.009,.104,1.036,.061,.091,paint,{stretch:true});
  fbox("valeLime",f,u,.053,.195,1.384,.11,.421,S.stone,{tu:1.42});
  const x=u+(u>0?-1:1)*.948;
  if(RND()<.5)wallLamp(f,x,2.75);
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
  fput("valeBloom",g,f,x,y,z,"#ffffff",{sx:w,sy:h,sz:w,ry:yaw,rz:tilt});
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
  const anchor=bays<2?-.5*f.W+.354:step*(Math.floor(bays*.5)-bays*.5);
  const dir=anchor<0||r()<.55?1:-1;
  const back=Math.min(.85,Math.max(0,f.W*.5-.54+dir*anchor));
  const x0=anchor-dir*back,end=dir*(f.W*.5-.433);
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
    }else{
      valeBlossom(f,MAPID===0?4+(r()*3|0):7,u,v+.27,.562,.439,.296+drop*.54,r()-.5,(r()-.5)*.42);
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
