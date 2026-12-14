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
  if(!village&&!S.tower&&Number.isInteger(b.i)){
    // Alternate washed ochre, clay and pale shell along the narrow streets.
    // The two sides of the piazza catch quite different amounts of sun.
    const lime=['#cf8767','#e9bb89','#bf795a','#edcfaa','#d2936d','#e5b795'];
    S.wall=mixHex(S.wall,lime[(b.i*5+Math.floor(r*3))%lime.length],.48);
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
function rivieraShell(b,S,w,h,d,x,z,room){
  valeMaterials();
  valePalette(b,S,x,z);
  if(MAPID===4&&S.roof==="flat")parishTilework(b,S);
  const stone=!!S.tower||MAPID===6&&hash3(x,h,z,97)<.29;
  const repeat=stone?2.36:2.69+1.21*hash3(x,z,h,159);
  const lights=room&&MAPID===0?vellaraRoomLights(room):[];
  const tile=room?.52:Number.isInteger(b.i)?.77:2.4;
  const pieces=room?room.parts.filter(p=>p.role==="wall"):[{...b,y0:0}];
  for(const p of pieces) {
    const W=p.x1-p.x0,H=p.h-p.y0,D=p.z1-p.z0;
    const g=new THREE.BoxGeometry(W,H,D,Math.ceil(W/tile),Math.ceil(H/.44),Math.ceil(D/tile));
    const X=(p.x0+p.x1)*.5,Y=(p.y0+p.h)*.5,Z=(p.z0+p.z1)*.5;
    rivieraPigment(g,X,Y,Z,x,z,h,repeat,lights,p.face,MAPID===0?room:null);
    FerroOwners.withId(p.i+1,()=>put(stone?"valeStone":"valeLime",g,X,Y,Z,S.wall));
  }
}
function rivieraPigment(g,cx,cy,cz,x,z,h,repeat,lights,face,room){
  const {position:v,normal:n,uv}=g.attributes;
  const gain=new Float32Array(v.count*3);
  const holes=room&&face?[...room.doors,...room.windows].filter(d=>d.face===face):null;
  const edge=holes?(face.endsWith("x")?room.box.d:room.box.w)*.5:0;
  for(let i=0;i<v.count;i++){
    const X=v.getX(i)+cx,Y=v.getY(i)+cy,Z=v.getZ(i)+cz;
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
    if(holes && (face.endsWith("x")?nx:nz)*(face[0]==="+"?1:-1)>0){
      // Local shadow under eaves, along the stone reveals and at the feet
      // of the downpipes. Leave the interior wall and lit jambs unchanged.
      const u=nz*(X-x)-nx*(Z-z);
      const end=Math.max(0,edge-Math.abs(u));
      const runoff=Math.exp(-Math.abs(end-.19)*5.6)*(.09+.11*rain);
      let shade=0;
      for(const d of holes){
        const du=Math.max(0,Math.abs(d.u-u)-d.width*.5);
        const dy=Math.max(0,(d.bottom||0)-Y,Y-(d.top||d.height));
        shade=Math.max(shade,.23*Math.exp(-5.8*(du+dy)));
      }
      const light=Math.max(.48,1-shade-runoff-.19*Math.exp(-Math.abs(Y-.62)*5.4));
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

// One atlas for the three settlements. Merchandise, lettered fascia, folded
// cloth, street reflections and curtains share the same baked palette.
const RIVIERA_SHOPS=[
  ["PANIFICIO","FORNO A LEGNA","#79372a","#ad4331"],
  ["ENOTECA","VINI  •  OLIO","#51263a","#66374b"],
  ["ALIMENTARI","FRUTTA  E  VERDURA","#205048","#3b7963"],
  ["LIBRERIA","LIBRI  •  STAMPE","#22435d","#335f76"]
];
function rivieraFacadeAtlas(interiors=false) {
  const key=interiors?"vellaraGlass":"rivieraGlass";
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
    if(interiors)vellaraInteriors(g,rng,rect,oval,shade,stock);
    else for(let i=0;i<4;i++){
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
  MAT[key]=interiors?vellaraGlassMaterial(atlas):std({map:atlas,roughness:.61});
  SHARED_TEX.add(atlas);SHARED_MATS.add(MAT[key]);BK[key]=new Batch();
}

// Old Town. The sign painter's stock palette also supplies two different
// display cases per trade. Keep the room backgrounds free of painted sky,
// street reflections and muntins. Those belong to the actual glass surface.
function vellaraInteriors(g,rng,rect,oval,shade,stock) {
  function pool(x,y,r,color){
    const l=g.createRadialGradient(x,y,0,x,y,r);
    l.addColorStop(0,color);l.addColorStop(1,"#ffb34b00");
    rect(x-r,y-r,2*r,2*r,l);
  }
  function display(trade,variant){
    rect(0,0,256,320,"#170f0a");
    for(let i=0;i<3;i++){
      const y=111+i*93;
      shade(5,y-84,246,84,"#251610","#98633d");
      pool(variant?164:87,y-46,118,"#fbc56660");
      const featured=i===1&&variant;
      if(featured&&trade===3){
        // One illustrated book on a stand with stacked clothbound volumes.
        for(const x of [13,166]){
          for(let k=0;k<3;k++){
            const left=x+rng()*6,top=y-16*(k+1);
            rect(left,top,68,15,k===1?"#48332a":"#1e4147");
            rect(left+2,top+4,61,7,"#c6ad86");
          }
        }
        rect(96,y-77,60,77,"#35251a");rect(96,y-77,55,75,"#c5aa73");
        rect(99,y-73,49,67,"#633e2a");rect(102,y-70,43,61,"#224757");
        rect(108,y-63,31,4,"#e0c080");rect(113,y-56,21,2,"#dbc795");
        oval(124,y-33,12,13,"#b79e5f");oval(124,y-34,10,11,"#bcd6c4");
        oval(124,y-28,8,4,"#647043");
      }else if(featured&&trade===1){
        // Corked demijohns distinguish the oil counter from the wine rack.
        for(let j=0;j<4;j++){
          const x=38+60*j,c=j%2?"#383e1f":"#241b12";
          rect(x-6,y-67,12,34,c);rect(x-7,y-71,14,8,"#ad7540");
          oval(x,y-25,24,29,c);oval(x-11,y-34,4,9,"#fef4d570",.37);
          rect(x-23,y-24,46,21,"#a27138");
          for(let k=0;k<4;k++)rect(x-22,y-7-4*k,44,2,"#d7ad6c");
          rect(x-12,y-25,24,19,"#ede2c8");oval(x,y-17,5,6,"#844a33");
        }
      }else stock(trade,y,variant?(i+1)%3:i);
      shade(7,y-19,242,19,"#1a111000","#21150991");
      rect(4,y,248,10,"#36221a");rect(4,y,248,2,"#c88d46");
      rect(4,y+3,248,2,"#875b32");
      const x=27+Math.floor(rng()*141);
      rect(x,y-5,24,13,"#efdbae");rect(x+5,y-2,14,2,"#713d23");
    }
    // The overhead lamps illuminate the shelving, staying behind the glass.
    for(const x of [52,204]){
      pool(x,34,95,"#ffbc4e6b");
      rect(x-16,27,32,6,"#f9b964");rect(x-12,31,24,3,"#fff2bf");
    }
    shade(0,0,256,30,"#170c09","#23191000");
  }
  function room(i){
    const lit=i===1||i===6;
    shade(0,0,256,192,lit?"#21190e":"#101318",lit?"#946033":"#4a4238");
    if(lit){
      const x=i===1?164:93;
      pool(x,91,101,"#f9ae598b");
      rect(x-1,0,2,81,"#362721");
      oval(x,82,17,12,"#573420");
      oval(x,88,17,4,"#ffe3a3");oval(x,90,8,5,"#fff4d6");
    }
    rect(0,149,256,7,"#412c1c");
    for(const x of [18,56,91,174,205,231]){
      const h=9+25*rng();
      rect(x,149-h,7+9*rng(),h,"#201f19");
    }
    if(i===3||i===7){
      const bottom=i===3?179:88;
      for(let y=4;y<bottom;y+=8){
        shade(4,y,248,7,"#48372b","#bfa77d");
        rect(4,y+6,248,1,"#dbc499");
      }
      for(const x of [34,217])rect(x,0,3,bottom,"#695746");
    }else{
      // Draw the curtain in strips. Vertically varying tension gathers the
      // pleats at the ties and lets the fabric flare out over the sill.
      const width=[108,66,95,0,117,46,98][i];
      const tone=[1,.92,.84,0,.78,.54,.96][i],tie=(i===0||i===6)?.11:.47;
      const cloth=document.createElement("canvas");
      cloth.width=256;cloth.height=192;
      const ctx=cloth.getContext("2d"),layer=ctx.createImageData(256,192),pixels=layer.data;
      for(const side of [0,1]){
        const half=width*(.84+.21*rng());
        for(let y=0;y<192;y++){
          const w=half*(1-tie*Math.sin(2.5*y/192)**2);
          for(let u=0;u<w;u++){
            const f=u/w;
            const v=tone*(.78+.17*Math.sin(36*f)+.084*Math.cos(72*f))
              *(.74+.25*f)*(1-.14*Math.cos(y*.71)*Number(y>153&&y<164));
            const k=4*(256*y+(side?255-u:u));
            pixels[k]=184*v;pixels[k+1]=166*v;pixels[k+2]=139*v;pixels[k+3]=237;
          }
        }
      }
      ctx.putImageData(layer,0,0);g.drawImage(cloth,0,0);
    }
    shade(0,0,256,64,"#130f0ce3","#1a151100");
    shade(0,163,256,29,"#25160e00","#25160eba");
  }
  for(let row=0;row<4;row++)for(let col=0;col<4;col++){
    const shop=row<2,h=shop?320:192;
    g.save();g.translate(col*256,shop?row*h:640+(row-2)*h);
    g.beginPath();g.rect(0,0,256,h);g.clip();
    if(shop)display(col,row);else room(4*(row-2)+col);
    const edge=g.createLinearGradient(0,0,256,0);
    for(const [x,c] of [[0,"#130f0cee"],[.15,"#170f0c00"],[.85,"#170f0c00"],[1,"#130f0cee"]])edge.addColorStop(x,c);
    rect(0,0,256,h,edge);g.restore();
  }
}

// A shallow, opaque display cavity avoids crossing the collision boundary
// or adding a transparency pass. The pane sees the same HDR sky as the
// street. Only the stock behind the glass moves in pane space.
function vellaraGlassMaterial(atlas){
  const mat=std({map:atlas,roughness:.2,metalness:.018,envMap:ENV,envMapIntensity:.62});
  const base=mat.onBeforeCompile,key=mat.customProgramCacheKey;
  mat.customProgramCacheKey=()=>key.call(mat)+'|vellara-glass';
  mat.onBeforeCompile=(sh,r)=>{
    base.call(mat,sh,r);
    sh.fragmentShader=sh.fragmentShader.replace('#include <map_fragment>',`
      float isShop=step(.375,vUv.y);
      vec2 panelSize=vec2(.25,mix(.1875,.3125,isShop));
      vec2 cells=(vUv-vec2(0.,.375*isShop))/panelSize;
      vec2 frame=fract(cells);
      vec3 ray=-normalize(vViewPosition)*mat3(viewMatrix);
      vec3 faceN=normalize(vNormal)*mat3(viewMatrix);
      float incidence=max(.18,-dot(ray,faceN));
      vec2 slope=vec2(dot(ray.xz,vec2(faceN.z,-faceN.x)),ray.y)/incidence;
      vec2 hit=frame+slope*vec2(.082,.049);
      vec2 gap=min(hit,1.-hit);
      // Mask the walls instead of clamping UVs. Constant derivatives on
      // the corners can give invalid anisotropic LODs on Mesa.
      float back=smoothstep(.008,.036,min(gap.x,gap.y));
      vec2 sampleUv=vUv+panelSize*(hit-frame);
      vec3 tint=mapTexelToLinear(texture2D(map,sampleUv)).rgb;
      vec2 reveal=min(frame,1.-frame);
      float seal=smoothstep(.01,.059,min(reveal.x,reveal.y));
      vec3 room=mix(vec3(.032,.018,.013),tint,back)*(.46+.54*seal);
      diffuseColor.rgb*=room*mix(.19,.34,isShop);
      totalEmissiveRadiance+=room*mix(.14,.53,isShop);
    `);
  };
  return mat;
}

function vellaraPane(f,u,y,out,w,h,col,row){
  rivieraFacadeAtlas(true);
  const pane=new THREE.PlaneGeometry(w,h),uv=pane.attributes.uv;
  const height=row<2?320:192,top=row<2?row*320:640+(row-2)*192;
  for(let k=0;k<uv.count;k++){
    uv.setXY(k,(256*col+2+252*uv.getX(k))/1024,1-(top+2+(1-uv.getY(k))*(height-4))/1024);
  }
  fput("vellaraGlass",pane,f,u,y,out,"#ffffff");
}

function rivieraPanel(f,u,y,out,w,h,x0,y0,dx,dy,scallop=false){
  const p=new THREE.PlaneGeometry(w,h,scallop?60:1,1),v=p.attributes.position,uv=p.attributes.uv;
  for(let k=0;k<uv.count;k++){
    const a=uv.getX(k),b=uv.getY(k);
    if(!b&&scallop)v.setY(k,v.getY(k)-.031*Math.abs(Math.sin(a*10*Math.PI)));
    uv.setXY(k,(x0+Math.sign(dx)*2+a*(dx-Math.sign(dx)*4))/1024,1-(y0+2+(1-b)*(dy-4))/1024);
  }
  fput("rivieraGlass",p,f,u,y,out,"#ffffff");
}
function rivieraShade(f,u,y,w,id){
  // Vellara shop hoods. The cloth starts clear of the string moulding.
  // Keep the lowest scallop within .19 m of the roller, even on a flat
  // view across the square where perspective cannot lift it off the sign.
  const rear=.128,d=.716,angle=.112,front=rear+d*Math.cos(angle),edge=y-d*Math.sin(angle);
  // Map the same canvas stripes to both faces, including the exposed lining.
  const cover=new THREE.BoxGeometry(w,.028,d),uv=cover.attributes.uv,v=cover.attributes.position;
  for(let i=0;i<uv.count;i++){
    uv.setXY(i,(256*id+128+252*v.getX(i)/w)/1024,1-(992+58*v.getZ(i)/d)/1024);
  }
  fput("rivieraGlass",cover,f,u,(edge+y)*.5,(front+rear)*.5,"#ffffff",{rx:angle});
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
  const paint=RIVIERA_SHOPS[id][2],shade=mixHex(paint,"#171612",.37);
  fbox("wood",f,u,1.212,.075,w,2.42,.13,paint,{tu:1.25});
  const frames=w>1.8?2:1;
  for(let j=0;j<frames;j++){
    const x=u+w*((j+.5)/frames-.5),width=w/frames-.125;
    if(MAPID===0)vellaraPane(f,x,1.408,.154,width,1.852,id,j);
    else rivieraPanel(f,x,1.408,.154,width,1.852,(id+j)*256,40,j?-256:256,408);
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
  const doors=f.openings.filter(d=>d.height);
  for(const p of room.parts){
    if(p.role!=="wall"||p.face!==f.id||p.y0>.01)continue;
    const center=f.tx*((p.x0+p.x1)*.5-f.cx)+f.tz*((p.z0+p.z1)*.5-f.cz);
    const half=(f.nx?p.z1-p.z0:p.x1-p.x0)*.5;
    const a=center-half, end=center+half;
    if(half<.14||!exposed(...fpoint(f,center,.13)))continue;
    const rand=rng32(7817*p.i+193*b.i+f.nz);
    const left=doors.find(d=>d.u<center),right=doors.find(d=>d.u>center);
    const mid=((left?left.u+left.width*.5:-f.W*.5-.032)+(right?right.u-right.width*.5:f.W*.5+.032))*.5;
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
      townVerge.joint(f,p,center,half);
      if(half<.54 || rand()<.28)return;
      const width=Math.min(half*1.37,.72+1.34*rand());
      const u0=a+.16+rand()*(2*half-width-.32),peak=.09+.36*rand();
      const patch=[],uv=[],shading=[],tris=[];
      for(let k=0;k<=27;k++){
        const t=k/27,u=u0+width*t,falloff=Math.sin(t*Math.PI);
        const y=.603+peak*Math.sqrt(falloff)*(.68+.22*Math.cos(t*11)+.38*rand());
        const j=shading.length;
        for(const [v,out,tint] of [[.592,.008,.84],[y,.008,.88+.15*rand()],[y+.017,.002,.44]]){
          patch.push(u,v,out);uv.push((u-mid)/2.48,(v-.302)/2.48);shading.push(tint);
        }
        if(k)for(let l=j;l<=j+1;l++)tris.push(l-3,l,l-2,l-2,l,l+1);
      }
      const scar=new THREE.BufferGeometry();
      scar.setAttribute("position",new THREE.Float32BufferAttribute(patch,3));
      scar.setAttribute("uv",new THREE.Float32BufferAttribute(uv,2));
      scar.setIndex(tris);scar.computeVertexNormals();scar.userData.hearthLight=shading;
      fput("valeStone",scar,f,0,0,0,S.plinth);
    });
  }
}

// A shop shutter folded flat against the street wall. The paired doors
// open outwards, leaving the full native opening clear even at the hinge.
function vellaraFoldedDoor(f,side,jamb,width,h,paint,age){
  const u=jamb+side*(width*.5+.025),edge=width*.5-.044;
  const wear=mixHex(paint,"#c8b695",.19+.13*age), iron="#42382b";
  const plank=(dx,y,out,w,height,d,color)=>fbox("valeTimber",f,u+dx,y,out,w,height,d,color,{stretch:true});
  plank(0,h*.5,.14,width,h-.062,.053,mixHex(paint,"#281f16",.5));
  for(const s of [-1,1])
    plank(s*edge,h*.5,.166,.087,h-.074,.033,paint);
  for(const y of [.143,.812,h-.097])plank(0,y,.166,width-.158,y===.143?.202:.115,.034,paint);
  for(const [lo,hi] of [[.249,.748],[.878,h-.163]]){
    const w=width-.211;
    for(const s of [-1,1]){
      plank(s*(w*.5+.009),(lo+hi)*.5,.169,.018,hi-lo,.021,wear);
      plank(0,s<0?lo+.009:hi-.009,.169,w,.018,.021,s<0?wear:paint);
      plank(s*w*.251,(lo+hi)*.5,.165,w*.49,hi-lo-.041,.015,paint);
    }
  }
  for(const y of [.36,h-.37]){
    const hook=jamb+side*.069;
    fput("metal",new THREE.CylinderGeometry(.018,.018,.133,7),f,hook,y,.188,iron);
    fbox("metal",f,hook+side*.082,y,.187,.175,.039,.014,iron);
    for(const x of [.049,.143])fput("metal",new THREE.CylinderGeometry(.01,.01,.008,6),
      f,hook+side*x,y,.197,"#ae895b",{rx:Math.PI*.5});
  }
  fbox("metal",f,u, .072,.186,width-.038,.055,.009,"#93734a");
  const x=u+side*edge;
  fbox("metal",f,x,1.074,.186,.053,.155,.015,iron);
  fput("metal",new THREE.SphereGeometry(.024,7,5),f,x,1.11,.207,"#b38b4f");
  fput("metal",new THREE.TorusGeometry(.032,.006,4,12),f,x,1.084,.218,"#987241");
}

function vellaraEntries(f,b,S){
  const n=Math.max(1,Math.floor(f.W/2.5)),spacing=f.W/n;
  const wear=hash3(f.cx,f.nz,f.cz,b.i);
  const paint=mixHex(S.door,["#416355","#6b8176","#85513c","#586669"][b.i%4],.67);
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
          vellaraFoldedDoor(f,side,jamb,leaf,d.height,paint,wear);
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
  if(MAPID===0&&f.openings){
    vellaraPlinth(f,b,S);
    vellaraEntries(f,b,S);
  }
  if(street&&MAPID===4){parishService(f,b);parishFooting(f,817*b.i+7*f.nx+f.nz);}
  if (!street && f.W<4.5) return;
  const trim=mixHex(S.trim,S.wall,.48);
  const room=MAPID===0&&f.openings?floorplan.rooms.get(b.i):null;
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
      if(S.shutters||seed<.71)for(const s of [-1,1])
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
function rivieraPane(f,u,yb,S,tall,h=tall?2.15:1.45){
  fbox("wood",f,u,yb+h*.5,.027,.95,h,.056,"#463a2e");
  if(MAPID===0){
    const [x,z]=fpoint(f,u,0);
    const i=Math.floor(hash3(x,yb,z,19)*8);
    vellaraPane(f,u,yb+h*.5,.063,.87,h-.079,i%4,2+(i>>2));
  }else{
    const i=Math.floor(hash3(f.cx+u,yb,f.cz,19)*4);
    rivieraPanel(f,u,yb+h*.5,.063,.87,h-.079,i*256,704,256,256);
  }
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
function wallLamp(f,u,y){
  if(MAPID===0){
    // Some street plates already have a lamp directly beside the doorway.
    if(f.lampLocations?.some(x=>Math.abs(x-u)<1.42))return;
    (f.lampLocations??=[]).push(u);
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
  const paint=bell?(f.cz>0?'#355a5e':'#576147')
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
