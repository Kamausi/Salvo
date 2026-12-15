// Vellara's turned brass. Keep the original 1903 seed and age fields but
// generate at the same native tile size as Pier 07, down to individual cuts.
function vellaraAlloyPixels(albedo=new Uint8ClampedArray(512*512*4)) {
  const n=512, rand=rng32(1903), sat=v=>Math.max(0,Math.min(1,v));
  const tool=new Float32Array(n*n);
  const grain=Float32Array.from({length:256},()=>15*rand()-8);
  const stain=Float32Array.from({length:1024},rand);
  const salt=Float32Array.from({length:128*128},rand);
  function field(data,pitch,size,x,y) {
    const u=x*size/n,v=y*size/n,a=u|0,b=v|0;
    const c=(a+1)&(size-1),lo=b*pitch,hi=((b+1)&(size-1))*pitch;
    const dx=u-a,dy=v-b;
    return (1-dy)*(data[lo+a]*(1-dx)+data[lo+c]*dx)+dy*(data[hi+a]*(1-dx)+data[hi+c]*dx);
  }
  // One narrow burr on the lip of each lathe cut. A few oblique marks
  // cross the grain where the mechanism was handled and polished.
  function mark(x,y,depth) {
    const row=Math.floor(y),f=y-row;
    tool[(row&511)*n+(x&511)]+=depth*(1-f);
    tool[((row+1)&511)*n+(x&511)]+=depth*f;
  }
  for(let i=0;i<1800;i++) {
    const x=rand()*n|0,y=rand()*n,hand=i%13===0;
    const len=3+Math.floor(rand()**3*78),slope=(rand()-.5)*(hand ? .88 : .032);
    const pressure=17+rand()*49;
    for(let k=0;k<len;k++){
      const t=k/len,v=y+slope*k,d=pressure*Math.min(1,6*t,6*(1-t));
      mark(x+k,v,-d);
      mark(x+k,v+1.1,d*.48);
    }
  }
  for(let y=0,i=0;y<n;y++) {
    const row=grain[y>>1]+(rand()-.5)*7;
    for(let x=0;x<n;x++,i+=4) {
      const age=.58*field(stain,32,8,x,y)+.42*field(stain,32,32,x,y);
      const crystal=field(salt,128,128,x,y),pits=rand();
      const oxide=sat((age+.19*crystal+.08*pits-.69)*2.3);
      const pit=pits<.008+.047*oxide ? 58 : 0;
      const tone=231+row+31*(pits-.5)-64*(age-.5)-pit+tool[i>>2];
      albedo[i]=tone-114*oxide;
      albedo[i+1]=tone-46*oxide;
      albedo[i+2]=tone+13*oxide;
      albedo[i+3]=255;
    }
  }
  // The clouds and tool marks wrap. Match the residual lathe grain over
  // the same twelve-texel strip as Pier before differentiating the tile.
  for(let axis=0;axis<2;axis++)for(let u=0;u<n;u++)for(let k=0;k<12;k++){
    const a=4*(axis?u+n*k:u*n+k),b=4*(axis?u+n*(n-1-k):u*n+n-1-k);
    for(let c=0;c<3;c++){
      const delta=(albedo[b+c]-albedo[a+c])*.5*(1-k/12)**2;
      albedo[a+c]+=delta;
      albedo[b+c]-=delta;
    }
  }
  return albedo;
}

function vellaraAlloyPaint(g,w,h) {
  const im=g.createImageData(w,h);
  vellaraAlloyPixels(im.data);
  g.putImageData(im,0,0);
  return im.data;
}

function vellaraAlloy(key="vellaraClockwork") {
  if(typeof vellaraAlloySurface==="function") return vellaraAlloySurface(key);
  // Isolated room exports have only the stock freight material helper.
  // Retain the same full-resolution painter and use its standard relief.
  freightMaterial(key,512,512,vellaraAlloyPaint,.21,.58,.47,{roomLight:true});
  return key;
}

// The lamp mesh, the patch traced offline and the warm pool on the floor
// share a single mount. A missing beam leaves no residual light.
function vellaraRafterPlan(room,storey){
  const b=room.box,t=room.thickness,{floor,level,top}=storey;
  if(top-floor<2.43||Math.min(b.w,b.d)<2.1)return;
  const alongX=room.edge.endsWith("x"),sign=room.edge[0]==="+"?1:-1;
  const f=face("lintel",b.cx,b.cz,alongX?0:1,alongX?1:0,alongX?b.w:b.d);
  const width=f.W-2*t,depth=(alongX?b.d:b.w)-2*t;
  const span=room.stairZone;
  const clear=!span?width:width-(alongX?span.x1-span.x0:span.z1-span.z0);
  const center=(alongX?-sign:sign)*(width-clear)/2;
  const rows=Math.max(2,Math.round(depth/1.79));
  const slabs=level===room.levels.length-1?room.roofs:room.parts.filter(p=>p.role==="floor"&&Math.abs(p.y0-top)<.002);
  const beamH=Math.min(.144,top-floor-2.416);
  if(beamH<.044)return;
  const row=Math.floor(rows/2),out=depth*((row+.5)/rows-.5);
  const [x,z]=fpoint(f,center,out);
  const mount=top-beamH-.018,drop=Math.min(.81,mount-floor-2.39);
  const pendant=top-floor>=2.85&&clear>=2.58&&drop>=.15 ?
    {x,y:mount-drop-.139,z,row,mount,drop}:null;
  return {b,top,alongX,f,depth,center,clear,rows,slabs,beamH,pendant};
}

// The beech worktop and mill deliveries share one printed atlas. Either
// can be the first part assembled when the world batches are rebuilt.
function vellaraFornoMaterial(){
  const tau=2*Math.PI;
  const mat="vellaraForno";
  freightMaterial(mat,1024,512,(g,w,h)=>{
    const r=rng32(48163);
    g.fillStyle="#e9d6ae";g.fillRect(0,0,w,h);
    g.fillStyle="#f7e3c1";g.fillRect(0,318,656,194);
    for(let j=0;j<8;j++){
      g.fillStyle=["#c98b50","#c3844e","#d59864","#b77a43"][j%4];
      g.fillRect(0,j*39,656,39);
      g.fillStyle="#673a27";g.fillRect(0,j*39,656,1);
      for(let i=0;i<46;i++){
        const x=r()*740-40,y=r()*35+j*39;
        g.strokeStyle=i%3?"#692c182a":"#ffdda648";g.lineWidth=.6+r();
        g.beginPath();g.moveTo(x-320,y+3*r());
        g.quadraticCurveTo(x,y-5*r(),x+177*r(),y+3*r());g.stroke();
      }
    }
    // Scoring and flour smears follow the working area on the board.
    for(let i=0;i<130;i++){
      const x=164+r()*406,y=37+r()*192;
      g.strokeStyle=i%4?"#562a163c":"#fff8ee58";g.lineWidth=.5+r();
      g.beginPath();g.moveTo(x,y);g.lineTo(x+63*(r()-.5),y+67*r());g.stroke();
    }
    for(let i=0;i<4500;i++){
      const a=r()*tau,d=Math.sqrt(r()),x=344+246*d*Math.cos(a),y=123+96*d*Math.sin(a);
      const k=(.6+5*r()**4)*(1.5-d);
      g.fillStyle=i%4?"#fff8e597":"#fff1d449";g.fillRect(x,y,k,k*.85);
    }
    const red="#932e22",blue="#224251";
    for(const y of [48,411]){
      g.fillStyle=blue;g.fillRect(660,y,364,5);
      g.fillStyle=red;g.fillRect(660,y+10,364,19);
    }
    g.textAlign="center";
    for(const [name,y,size,col] of [["MOLINO VELLARA",155,27,blue],["FARINA",231,63,red],
      ["TIPO 00",281,31,blue],["5 kg",378,24,red]]){
      g.fillStyle=col;g.font="bold "+size+"px serif";g.fillText(name,842,y,266);
    }
    for(const side of [-1,1])for(let j=0;j<6;j++){
      g.fillStyle=blue;g.beginPath();g.ellipse(842+side*(39+j*12),336-j*6,6,14,side*.44,0,tau);g.fill();
    }
    const img=g.getImageData(0,0,w,h),p=img.data;
    for(let y=0;y<h;y++)for(let x=0;x<w;x++){
      const i=(y*w+x)*4,grain=(r()-.5)*28+(x>656?((x^y)&2?9:-9):0);
      p[i]+=grain;p[i+1]+=grain;p[i+2]+=grain;
    }
    g.putImageData(img,0,0);
  },.21,0,.84);
  return mat;
}

// Countertop packet. One continuous paper skin folds over a flat foot.
function vellaraFlourSack(){
  // Millimetres from the board, half-width, half-depth, inward pleat,
  // forward offset of the lip and shade under each turn of the paper.
  const rows=[
    [0,91,64,0],[3,96,68,0],[10,99,75,3],[18,101,77,9],[30,102,78,8],
    [47,104,80,6],[68,105,81,4],[92,106,82,4],[123,105,84,4],
    [154,105,83,5],[184,104,82,7],[210,103,78,9],[227,102,74,13],
    [241,101,68,16],[255,100,56,24],[268,101,43,28],[281,102,29,24],
    [294,103,15,14],[302,104,6,5],[307,105,2,0],
    // Turn the pinched neck forward and roll the cut edges into the hem.
    [310,105,1.6,0,1,.46],[311,106,5,0,4,.73],[314,106,5.5,0,4],
    [318,106,4,0,3],[320,106,4,0,2,.72],[321,106,5,0,3.5],
    [328,106,4.5,0,0],[331,105,3,0,-1],[332,104,1,0,-1]
  ];
  const sack=new THREE.BoxGeometry(1,1,1,16,rows.length-1,8);
  const crease=x=>Math.max(0,1-Math.abs(x));
  const {position:p,normal,uv}=sack.attributes;
  const light=sack.userData.hearthLight=new Float32Array(p.count);
  for(let i=0;i<p.count;i++){
    const u=2*p.getX(i),v=2*p.getZ(i),edge=Math.abs(u);
    const [h,w,d,tuck,lip=0,seam=1]=rows[Math.round((p.getY(i)+.5)*(rows.length-1))];
    const upper=Math.max(0,(h-184)/148),body=Math.min(1,h/19,d/36);
    const valley=1-Math.abs(v);
    // Diagonal creases pull the corners in as the paper opens over the
    // flour and gathers again at the shoulders. Leave the print legible.
    const knee=(h-6)/73,shoulder=(h-214)/72;
    const pleat=crease((knee-.94+edge-.11*u)*3.3)*crease(knee-.51)
      +crease((shoulder-.2-(1-edge)*.88-.07*u)*4)*crease(shoulder-.43);
    const crimp=crease((h-42*valley)/12);
    const ripple=.82*Math.sin(11*u+h*.028)+.52*Math.cos(19*u-h*.053);
    const x=u*(w+body*(6*(1-v**4)-6*crimp-2*valley**6)-tuck*valley)+upper*3;
    const y=h+upper*(3*u-7*(1-u*u)+1.6*Math.sin(7*u))+body*(ripple-3*pleat);
    const z=v*(d*(1-.17*edge**6)+body*(ripple-7*pleat))+
      lip+upper*(4*Math.sin(4*u)-u);
    p.setXYZ(i,x*.001,y*.001,z*.001);
    // Readable on both faces. Mirror the margin per gusset segment to
    // carry the bands around the corners without stretching the grain.
    const a=normal.getX(i)?1014-28*(Math.round(4*v)&1):842+171*u*(normal.getZ(i)||1);
    const b=normal.getY(i)?(h?14:478)+6*v:484-1.4*h;
    uv.setXY(i,a/1024,1-b/512);
    light[i]=(.51+.72*Math.min(1,h/52))*seam*
      (1-body*(.36*pleat+.26*crimp+.11*valley**6)+.03*body*ripple-.58*valley*tuck/28);
  }
  sack.computeVertexNormals();
  return sack;
}

function vellaraCrust(){
  if(!MAT.vellaraCrust){
    const map=loadSurfaceTexture("@@SALVO_ASSET:assets/props/vellara/crust.webp@@");
    const normalMap=loadSurfaceTexture("@@SALVO_ASSET:assets/props/vellara/crust-nor.webp@@",true);
    const roughnessMap=loadSurfaceTexture("@@SALVO_ASSET:assets/props/vellara/crust-rough.webp@@",true);
    const m=std({map,normalMap,roughnessMap,roughness:1,normalScale:new THREE.Vector2(.68,.68)});
    // uv2 carries the opening in the dough and the area dusted before
    // scoring. Keep these separate from the light falling on each loaf.
    const base=m.onBeforeCompile,key=m.customProgramCacheKey;
    m.customProgramCacheKey=()=>key.call(m)+'|vellara-crust';
    m.onBeforeCompile=function(sh,renderer){
      base.call(this,sh,renderer);
      sh.vertexShader=`
        #ifndef USE_UV2
        attribute vec2 uv2;
        #endif
        varying vec2 vScore;
      `+sh.vertexShader.replace('#include <begin_vertex>',`
        #include <begin_vertex>
        vScore=uv2;`);
      sh.fragmentShader='varying vec2 vScore;\n'+sh.fragmentShader
        .replace('#include <map_fragment>',`
          vec3 crust=texture2D(map,vMapUv).rgb;
          // Break up the line of the cut with a second, finer set of
          // pores. The torn interior replaces the skin instead of
          // multiplying white specks of flour by a blue vertex gain.
          float grain=texture2D(map,vMapUv.yx*2.+vec2(.29,.71)).r;
          float cut=smoothstep(.13,.87,vScore.x+.39*(grain-.52));
          float dust=vScore.y*smoothstep(.08,.37,crust.g+.26*(grain-.52));
          vec3 toasted=crust*vec3(.93,1.06,1.08);
          vec3 flour=vec3(.77,.60,.39)*(.67+.58*grain);
          vec3 crumb=vec3(.84,.51,.205)*clamp(.18+.94*grain+.59*crust.r,.26,1.15);
          diffuseColor.rgb*=mix(mix(toasted,flour,.68*dust),crumb,cut);
        `)
        .replace('#include <roughnessmap_fragment>',`
          #include <roughnessmap_fragment>
          // Raise the dry roughness before the standard rain and shelter
          // pass. Powder and torn crumb scatter more than the baked skin.
          roughnessFactor=mix(roughnessFactor,1.,.56+.29*max(cut,dust));
        `)
        .replace('#include <lights_physical_fragment>',`
          #include <lights_physical_fragment>
          float sheen=mix(.42,.19,max(cut,dust));
          material.specularColor*=sheen;
          material.specularColorBlended*=sheen;
          material.specularF90*=sheen;
        `);
    };
    MAT.vellaraCrust=m;
    SHARED_MATS.add(m);
  }
  if(!BK.vellaraCrust)BK.vellaraCrust=new Batch();
}

// Dressing for the old town. All dimensions are in wall coordinates in metres.
// Keep the walkable centres and the reveals completely free. The only deep
// pieces are the existing, physically solid sideboards.
const vellaraFurnishings=(()=>{
  const brass="#d2a25a",bronze="#956338",iron="#2a3030",oak="#925f3e",
    walnut="#5b3929",ivory="#e5d4b1",linen="#d9c29d",ink="#233731";
  const spines=["#933e2c","#4b5940","#9e673a","#294453","#693a47","#472f24"];
  const bobbins=["#edd8ac","#98412b","#32484a","#376a6a","#a46740","#582932"];
  const shelfHeight={bottle:.364,thread:.193,books:.302,jar:.244};
  const tau=2*Math.PI;
  let stock;
  // Reuse these profiles as source geometry. The existing world batches
  // transform and combine their vertices, including any structural tag.
  function kit(){
    const turned=(points,n=9)=>new THREE.LatheGeometry(points.map(p=>new THREE.Vector2(...p)),n);
    return {
      cylinder:new THREE.CylinderGeometry(1,1,1,8),
      oval:new THREE.SphereGeometry(1,8,5),
      ring:new THREE.TorusGeometry(1,.107,5,15),
      wheel:new THREE.TorusGeometry(1,.048,6,40),
      bowl:turned([[.001,0],[.053,0],[.091,.019],[.128,.047],[.124,.051],
        [.088,.025],[.039,.012],[0,.012]],16),
    };
  }

  function fittings(f,u,base,rand){
    const add=(mat,g,x,y,z,c,o)=>fput(mat,g,f,u+x,base+y,z,c,o);
    function block(x,y,z,w,h,d,c=oak,mat="valeTimber",rz=0){
      fbox(mat,f,u+x,base+y,z,w,h,d,c,{tu:.56,tv:1.23,rz});
    }
    function post(x,y,z,r,h,c=brass,axis="y",mat="metal"){
      add(mat,stock.cylinder,x,y,z,c,{sx:r,sy:h,sz:r,rx:axis==="z"?tau/4:0,rz:axis==="x"?tau/4:0});
    }
    function hoop(x,y,z,r,c,shape="ring",mat="metal"){
      add(mat,stock[shape],x,y,z,c,{sx:r,sy:r,sz:r});
    }
    function ball(x,y,z,w,h,d,c,mat="plain"){
      add(mat,stock.oval,x,y,z,c,{sx:w,sy:h,sz:d});
    }
    function diagonal(ax,ay,bx,by,z,size,color,mat="metal"){
      block((ax+bx)/2,(ay+by)/2,z,Math.hypot(bx-ax,by-ay),size,size,color,mat,Math.atan2(by-ay,bx-ax));
    }
    const choose=colors=>colors[rand()*colors.length|0];
    function vessel(x,y,z,type,col,merchant){
      return vellaraStock(add,x,y,z,type,col,rand,merchant);
    }
    function spool(x,y,z,col){
      vellaraBobbin(f,u+x,base+y,z,col);
    }
    // Six gilt spine strips above a neutral cloth swatch. The right-hand
    // strip is cut across the page grain at both ends of the book.
    function bookCloth(g,w,h){
      const rng=rng32(7419),gold="#efc173";
      const rect=(c,x,y,a,b)=>{g.fillStyle=c;g.fillRect(x,y,a,b);};
      const titles=["CASSA","VELLARA","ORDINI","PORTO","SALDI","RICETTE"];
      rect("#dbcead",384,0,128,h);
      for(let x=384;x<w;x++)rect(rng()<.42?"#5a331f50":"#fff3d466",x,0,1,h);
      rect("#ded5c7",0,256,384,256);
      g.strokeStyle="#87735d";g.strokeRect(20,275,344,218);
      g.textAlign="center";g.font="bold 13px serif";
      for(let i=0;i<spines.length;i++){
        const x=64*i;
        rect(spines[i],x,0,64,256);
        // Worn corners, two raised cords, a leather title label and volume.
        for(const y of [10,246])rect("#d4ac7b",x+5,y,54,3);
        for(const y of [46,218]){
          rect("#341f1e98",x+5,y-4,54,8);
          rect(gold,x+5,y-3,54,2);rect(gold,x+5,y+1,54,2);
        }
        rect(i%2?"#44201e":"#282324",x+10,57,44,42);
        for(const y of [60,94])rect(gold,x+12,y,40,1.7);
        g.fillStyle="#ffe6a2";
        g.fillText(titles[i],x+32,81,35);
        g.fillText(["III","IV","VII","IX","I","II"][i],x+32,151,30);
        if(i%2){
          rect("#e3cda1",x+13,175,38,26);
          g.fillStyle="#463429";g.fillText(String(178+i*73),x+32,193,32);
        }else for(const y of [125,166]){
          rect(gold,x+24,y,16,1.6);rect(gold,x+30,y-2,4,5.5);
        }
      }
      const image=g.getImageData(0,0,w,h),pixels=image.data;
      for(let y=0,j=0;y<h;y++)for(let x=0;x<w;x++,j+=4){
        const edge=x<384&&y<256?Math.max(0,1-Math.min(x%64,63-x%64,y,255-y)/13):0;
        const wear=138*edge*rng()**3;
        const tooth=20*(rng()-.5)+((x+y)%2?4:-4)-(rng()<.019?37:0);
        pixels[j]+=wear+tooth;pixels[j+1]+=wear*.68+tooth;pixels[j+2]+=wear*.39+tooth;
      }
      g.putImageData(image,0,0);
    }
    function bookShape(){
      // Recess the pages inside two projecting cover boards. Templates
      // remain in unit coordinates so every shelf uses the same seven UV sets.
      const edge=paper=>{
        const g=new THREE.BoxGeometry(1,1,1);
        const {position:p,uv}=g.attributes,k=g.userData.hearthLight=new Float32Array(p.count);
        for(let i=0;i<p.count;i++){
          const x=p.getX(i)+.5,y=p.getY(i)+.5,z=p.getZ(i)+.5;
          if(paper)uv.setXY(i,(391+x*114)/512,(12+z*256+y*220)/512);
          else uv.setXY(i,(8+z*368)/512,(9+y*238)/512);
          k[i]=(.52+.48*y)*(.55+.45*z);
        }
        return g;
      };
      const backs=spines.map((_,i)=>{
        const g=new THREE.PlaneGeometry(1,1,6,8);
        const {position:p,uv}=g.attributes,k=g.userData.hearthLight=new Float32Array(p.count);
        const rows=[1,.87,.842,.815,.5,.176,.148,.12,0];
        for(let v=0;v<p.count;v++){
          const s=uv.getX(v),a=(s-.5)*Math.PI,t=rows[Math.floor(v/7)];
          const rib=t===.842||t===.148;
          p.setXYZ(v,.5*Math.sin(a),t,.35+Math.cos(a)*(rib?.15:.135));
          uv.setXY(v,(i*64+5+54*s)/512,1-(8+240*(1-t))/512);
          k[v]=(.54+.55*Math.cos(a))*(t===0?.45:rib?1.26:1);
        }
        g.computeVertexNormals();
        // Close both headbands. Keep the curved spine's normals smooth
        // and separate from the folded cloth on each horizontal face.
        const cap=new THREE.CircleGeometry(1,6,Math.PI,Math.PI);
        const {position,uv:cover}=cap.attributes;
        for(let v=0;v<position.count;v++){
          const x=position.getX(v),z=-position.getY(v);
          position.setXYZ(v,x*.5,0,.35+.135*z);
          cover.setXY(v,(i*64+32+27*x)/512,1-(8+6*z)/512);
        }
        cap.computeVertexNormals();
        return {g,cap};
      });
      return {pages:edge(true),board:edge(false),backs};
    }
    function books(x,y,z,num){
      const mat="vellaraBindings";
      freightMaterial(mat,512,512,bookCloth,.18,.04,.77);
      const {pages,board,backs}=stock.books??=bookShape();
      for(let i=0;i<num;i++){
        // Three draws per book preserve all later stock and room seeds.
        const w=.034+.029*rand(),h=.154+.1*rand(),slot=rand()*spines.length|0;
        const d=(z<.15?.092:.126)+.009*(h-.154)/.1;
        x+=w*.5;
        const tint=spines[slot],{g,cap}=backs[slot],shape={sx:w,sy:h,sz:d};
        for(const sign of [-1,1]){
          add(mat,board,x+sign*(w*.5-.0016),y+h*.5,z-.075*d,tint,{sx:.0032,sy:h,sz:d*.85});
        }
        add(mat,pages,x,y+h*.5,z-.055*d,"#fff9e9",{sx:w-.0064,sy:h-.006,sz:d*.81});
        add(mat,g,x,y,z,"#ffffff",shape);
        add(mat,cap,x,y+h,z,"#ffffff",shape);
        add(mat,cap,x,y,z,"#ffffff",{...shape,rz:Math.PI});
        x+=w*.5+.004;
      }
    }

    // The account books lie flat. Reuse the cloth, page grain and six spine
    // stamps from the standing books. A rubbed corner exposes the lighter
    // weave underneath the dye, while each sewn signature catches the light.
    function folioShape(){
      const outline=new THREE.Shape(),a=.1834,b=.1264,r=.005;
      outline.moveTo(-a+r,-b);outline.lineTo(a-r,-b);
      outline.quadraticCurveTo(a,-b,a,-b+r);outline.lineTo(a,b-r);
      outline.quadraticCurveTo(a,b,a-r,b);outline.lineTo(-a+r,b);
      outline.quadraticCurveTo(-a,b,-a,b-r);outline.lineTo(-a,-b+r);
      outline.quadraticCurveTo(-a,-b,-a+r,-b);
      const board=new THREE.ExtrudeGeometry(outline,{depth:.002,curveSegments:3,
        bevelThickness:.0006,bevelSize:.0006,bevelSegments:1});
      board.translate(0,0,-.001).rotateX(-tau/4);
      const {position:p,uv}=board.attributes,dye=board.userData.roomRadiance=new Float32Array(3*p.count);
      for(let i=0;i<p.count;i++){
        const x=p.getX(i),z=p.getZ(i),h=p.getY(i);
        uv.setXY(i,(192+1000*x)/512,(128-930*z)/512);
        const wear=Math.max(0,1-120*(a+b-Math.abs(x)-Math.abs(z)));
        const light=h<0?.56:h<.0015?1.22:1;
        dye.set([light+1.4*wear,light+.67*wear,light+.28*wear],i*3);
      }
      const leaves=new THREE.BoxGeometry(1,1,1,1,18,1);
      const {position:q,uv:grain}=leaves.attributes,k=leaves.userData.hearthLight=new Float32Array(q.count);
      for(let i=0;i<q.count;i++){
        const x=q.getX(i),y=q.getY(i)+.5,z=q.getZ(i),row=Math.round(y*18);
        const seam=row%3===0;
        q.setXYZ(i,x*(seam?.997:1),y-.5,z*(seam?.994:1));
        grain.setXY(i,(391+114*y)/512,(256+238*x+221*z)/512);
        k[i]=(seam?.62:1)*(.64+.36*Math.sin(Math.PI*y));
      }
      leaves.computeVertexNormals();
      return {board,leaves};
    }

    function closedLedgers(){
      const mat="vellaraBindings",{backs}=stock.books;
      const {board,leaves}=stock.folios??=folioShape();
      for(let j=0;j<4;j++){
        // Preserve both stock draws. Turn two books fore-edge out.
        const shift=rand(),x=.574+shift*.044,y=.018+j*.036,slot=rand()*spines.length|0;
        const w=[.368,.359,.351,.363][j],d=[.264,.255,.261,.248][j];
        const ry=[.025,tau/2-.066,tau/2+.018,-.083][j]+.025*(shift-.5);
        const s=Math.sin(ry),c=Math.cos(ry);
        const place=(g,dx,dy,dz,tint,o)=>add(mat,g,x+c*dx+s*dz,y+dy,.202+c*dz-s*dx,tint,{...o,ry});
        for(const side of [-1,1])
          place(board,0,side*.0164,-.005,spines[slot],{sx:w/.368,sz:(d-.01)/.254});
        place(leaves,0,0,-.003,["#f5ca91","#fff4d6","#e5b683","#fff7e6"][j],
          {sx:w-.007,sy:.0296,sz:d-.014});
        const {g,cap}=backs[slot],z=d*.5-.010-.35*.064;
        const pose={sx:.036,sy:w,sz:.064,rz:-tau/4};
        place(g,-w/2,0,z,"#ffffff",pose);
        place(cap,w/2,0,z,"#ffffff",pose);
        place(cap,-w/2,0,z,"#ffffff",{...pose,rz:tau/4});
        if(j===3){
          // Gilt rules either side of the dark hinge and a matching title
          // ticket on the exposed cover. Keep the lettering upright.
          for(const dz of [.078,.081,.085])
            place(stock.books.board,0,.0183,dz,dz===.081?"#271810":"#ddb371",
              {sx:w-.006,sy:.0006,sz:dz===.081?.003:.0011});
          const label=new THREE.PlaneGeometry(.067,.045).rotateX(-tau/4);
          const uv=label.attributes.uv;
          for(let i=0;i<uv.count;i++)
            uv.setXY(i,(64*slot+10+44*uv.getX(i))/512,1-(99-42*uv.getY(i))/512);
          place(label,0,.01825,-.023,"#fff2db",{});
        }
      }
    }

    // Soft contact shade on the two exposed timber faces. Work in shelf
    // space while the actual product positions are known, including gaps
    // and the change in diameter at the shoulder of each bottle.
    function shelfShade(width,y,height,items,jar){
      const nx=Math.ceil(width/.019),radius=jar?.048:.041;
      for(const back of [false,true]){
        const h=back?height:.112;
        const face=new THREE.PlaneGeometry(width,h,nx,back?12:6);
        const {position:p,uv}=face.attributes;
        const shade=face.userData.hearthLight=new Float32Array(p.count);
        for(let i=0;i<p.count;i++){
          const x=p.getX(i),t=p.getY(i)+h*.5,z=.1505-t;
          const edge=Math.min(width*.5-Math.abs(x),back?Math.min(t,h-t):h-t);
          let gain=1-.69*Math.exp(-Math.max(0,edge)*43);
          for(const obj of items){
            const dx=x-obj.x;
            if(Math.abs(dx)>.118)continue;
            if(back){
              const neck=jar?0:Math.max(0,Math.min(1,(t/obj.h-.57)*5));
              const clearance=Math.hypot(dx,Math.max(0,t-obj.h))-radius*(1-.65*neck);
              gain*=1-.54*Math.exp(-Math.max(0,clearance)*32);
            }else{
              const gap=Math.max(0,Math.hypot(dx,z-obj.z)-radius*.9);
              gain*=1-.92*Math.exp(-gap*97);
            }
          }
          shade[i]=gain;
          uv.setXY(i,(x+u)/.56,(back?t+y:z+y)/1.23);
        }
        if(!back)face.rotateX(-Math.PI/2);
        add("valeTimber",face,0,y+(back?h*.5:0),back?.0385:.0945,back?"#d1a574":"#ebc295");
      }
    }

    // V-grooved backboards, projecting shelf noses and brass key pegs.
    // Maximum depth is 15 cm, even on the short returns of the wine annex.
    function shelves(width,mode,rows,bakeware=false,finishedTop=false,merchant=null){
      if(mode==="bread")return coolingShelf(width);
      const cell=shelfHeight[mode];
      const h=cell*rows+.069,edge=width/2-.023;
      if(bakeware)vellaraBakeware(f,u,base+h+.58);
      const glass=mode==="jar"||mode==="bottle";
      // Recess the backing and plank core by 1.5 mm under the shaded faces.
      block(0,h/2,glass?.02125:.022,width-.016,h,glass?.0315:.033,"#d1a574");
      for(let i=1;i<Math.ceil(width/.218);i++){
        block(width*(i/Math.ceil(width/.218)-.5),h/2,.04,.009,h,.005,"#3c281d","plain");
      }
      for(const x of [-edge,edge]){
        block(x,h/2,.082,.046,h,.129,"#e3b686");
        post(x,h-.079,.148,.011,.005,brass,"z");
        post(x,.075,.148,.011,.005,brass,"z");
      }
      for(let j=0;j<=rows;j++){
        const y=.024+j*cell;
        if(glass&&j<rows)block(0,y-.00075,.085,width,.0325,.131,"#ebc295");
        else if(j!==rows||!finishedTop)block(0,y,.085,width,j===rows?.046:.034,.131,"#ebc295");
        block(0,y-.013,.143,width,.012,.014,"#bb8751","plain");
        if(j===rows)break;
        const low=y+.017;
        if(mode==="books"){
          const sets=Math.max(1,Math.floor(width/.52)),span=(width-.1)/sets;
          for(let i=0;i<sets;i++)books(-edge+.032+span*i,low,.095,Math.floor(span/.075));
          continue;
        }
        const n=Math.floor((width-.112)/(mode==="jar"?.124:.113));
        const items=[],shade=choose([ink,"#693224","#676b3b","#46411f"]);
        for(let i=0;i<n;i++){
          if(i>2&&i<n-1&&rand()<.13)continue;
          const x=(i-(n-1)/2)*(width-.102)/n,z=.091+rand()*.006;
          if(mode==="thread")spool(x,low,z,bobbins[(i+j*2)%bobbins.length]);
          else {
            const h=vessel(x,low,z,mode,i%4?shade:choose(["#a55227",ink,"#7b3926"]),merchant);
            if(h)items.push({x,z,h});
          }
        }
        if(glass)shelfShade(width-.092,low,cell-(j===rows-1?.04:.034),items,mode==="jar");
      }
      if(mode==="thread"){
        for(let i=-2;i<=2;i++)post(i*width*.17,-.038,.06,.013,.12,bronze,"z");
        vellaraSwatches(f,u,base,width);
        // The right eye rests on the centre peg. Tilt the pair so the
        // pivot hangs directly below it and the two loops clear each other.
        const angle=Math.atan2(.039,.11),c=Math.cos(angle),a=Math.sin(angle);
        const hang=(x,y)=>[(x-.039)*c-y*a,-.0564+(x-.039)*a+y*c];
        for(const s of [-1,1]){
          hoop(...hang(s*.039,0),.101,.035,iron);
          diagonal(...hang(s*.035,-.031),...hang(-s*.035,-.189),.102+s*.005,.014,"#918a79");
        }
        post(...hang(0,-.11),.115,.012,.009,brass,"z");
      }
    }

    function scoredLoaves(){
      if(stock.loaves)return stock.loaves;
      // Cut three angled vents into each domed crust. Raised toasted lips
      // cast shadows across the pale crumb exposed inside each cut.
      function roll(j){
        const g=new THREE.PlaneGeometry(1,1,28,48);
        const {position:p,uv}=g.attributes,light=g.userData.hearthLight=new Float32Array(p.count);
        const score=new THREE.BufferAttribute(new Float32Array(p.count*2),2);
        g.setAttribute("uv2",score);
        for(let i=0;i<p.count;i++){
          const angle=p.getX(i)*tau,t=p.getY(i)*2,s=Math.sin(angle),c=Math.cos(angle);
          const dome=(1.000001-Math.abs(t)**2.8)**.56;
          const cut=t+.199*s+.033*Math.sin(4*angle+j);
          const gap=Math.abs(cut-.512*Math.max(-1,Math.min(1,Math.round(cut/.512))));
          const opening=Math.max(0,(c-.48)/.52);
          const crumb=opening*Math.exp(-((gap/.079)**2));
          const lip=opening*Math.exp(-(((gap-.108)/.051)**2));
          const radius=dome*(1+.028*Math.sin(5*angle+.76*j+2*t)+.105*lip-.19*crumb);
          p.setXYZ(i,-.034*s*radius,Math.max(-.031,.043*c*radius),t*(j?.105:.129));
          uv.setXY(i,uv.getX(i)+.1*j,uv.getY(i)+.17*j);
          light[i]=(.61+.88*Math.max(0,c))*(.78+.22*dome)*(1-.4*lip);
          score.setXY(i,crumb,Math.max(0,c)*.72);
        }
        g.computeVertexNormals();
        return g;
      }
      return stock.loaves=[roll(-1),roll(0),roll(1)];
    }

    // Shallow willow tray over the flour delivery. Start in the middle of a
    // straight run and walk by arc length around the two half-round ends.
    // Stakes, courses and the bound rim therefore share the same stations.
    function willowTray(){
      const stakes=64,straight=.466,turn=Math.PI*.06;
      function edge(a,t,d=0){
        a-=Math.floor(a);
        const r=.054+.009*t+d;
        let s=(2*a%1)*(straight+turn);
        const sign=a<.5?1:-1;
        if(s<straight)return [sign*(s-straight/2),sign*r];
        const b=(s-straight)/.06;
        return [sign*(straight/2+r*Math.sin(b)),sign*r*Math.cos(b)];
      }
      function willow(n,r,tint,point,loop=false,flat=1){
        const curve=new THREE.Curve();
        curve.getPoint=curve.getPointAt=(t,v=new THREE.Vector3())=>v.fromArray(point(t));
        curve.arcLengthDivisions=n*2;
        const g=new THREE.TubeGeometry(curve,n,r,5,loop);
        const {position:p,uv}=g.attributes;
        const k=g.userData.hearthLight=new Float32Array(p.count);
        for(let i=0;i<p.count;i++){
          const a=uv.getX(i);
          if(flat!==1){
            const y=point(a)[1];
            p.setY(i,y+(p.getY(i)-y)*flat);
          }
          // Darker between courses and on the inside of the basket.
          const t=Math.min(1,p.getY(i)/.103);
          const along=Math.min(1,Math.abs(p.getZ(i))/.059);
          // Peeled willow reflects more than the stained pantry timber
          // that supplies the grain. Keep the brighter outer reed faces.
          k[i]=(1.21+1.89*t)*(.8+.24*along)*(.87+.13*Math.cos(uv.getY(i)*tau));
          uv.setXY(i,a*(loop?6:.56),uv.getY(i)*.09);
        }
        if(flat!==1)g.computeVertexNormals();
        add("valeTimber",g,0,0,.074,tint);
      }
      // A flat bottom sits directly on the folded liner. The first and
      // last pair of stakes at each end also carry the loop handles.
      const outline=new THREE.Shape();
      outline.moveTo(-.233,.054);
      outline.lineTo(.233,.054);outline.absarc(.233,0,.054,Math.PI/2,-Math.PI/2,true);
      outline.lineTo(-.233,-.054);outline.absarc(-.233,0,.054,-Math.PI/2,-Math.PI*1.5,true);
      // Ease the lip inwards, retaining the 9 mm board between linen and
      // bread. The stock extrusion unwraps this thin cut along the dark
      // plank joint. Run the long fibres down the centre of a clear plank
      // instead, bending the growth lines round the two exposed ends.
      const lip=.00125;
      const bed=new THREE.ExtrudeGeometry(outline,{depth:.009-2*lip,curveSegments:8,
        bevelOffset:-lip,bevelSize:lip,bevelThickness:lip,bevelSegments:2});
      bed.rotateX(-tau/4).translate(0,lip,0);
      const {position:p,normal:n,uv}=bed.attributes,shade=bed.userData.hearthLight=[];
      for(let i=0;i<p.count;i++){
        const x=p.getX(i),y=p.getY(i),z=p.getZ(i),ny=n.getY(i);
        const end=Math.max(0,Math.abs(x)-.233);
        if(Math.abs(ny)>.99)uv.setXY(i,.43+z*2,.48+1.12*x);
        else{
          const run=end?Math.sign(x)*(.233+.054*Math.atan2(end,Math.abs(z))):x;
          const bend=.002*Math.sin(31*x+4*z)+end*.21*Math.cos(57*z);
          uv.setXY(i,.32+4.7*y+bend,.48+1.12*run);
        }
        shade.push(Math.abs(ny)>.99?.67:(1.89+.37*ny-.26*end/.054)*(1-.31*y/.009));
      }
      add("valeTimber",bed,0,.002,.074,"#ecb474");
      const willowTints=["#ffcd84","#e7aa6c","#f9cb95","#da9459","#f8c286"];
      for(let i=0;i<stakes;i++){
        const [x,z]=edge(i/stakes,0),[u,v]=edge(i/stakes,1);
        willow(2,.0032,willowTints[i*3%5],t=>[x+(u-x)*t,.007+.094*t,z+(v-z)*t]);
      }
      const rows=12;
      for(let i=0;i<rows;i++){
        const t=(i+.5)/rows;
        willow(stakes*3,.00245,willowTints[i*2%5],a=>{
          const [x,z]=edge(a,t,.0054*Math.cos((a*stakes+i)*Math.PI));
          return [x,.009+.089*t+.00071*Math.sin(11*tau*a+i*.2),z];
        },true,1.51);
      }
      for(const side of [-1,1]){
        willow(stakes*4,.0032,side>0?"#edb576":"#ffdb9f",a=>{
          const b=tau*a*32,[x,z]=edge(a,1,side*.00295*Math.cos(b));
          return [x,.102+side*.00295*Math.sin(b),z];
        },true);
        willow(22,.0054,"#fece91",t=>{
          const s=Math.sin(Math.PI*t);
          return [side*(.285+.031*s),.088+.099*s,.039*Math.cos(Math.PI*t)];
        });
      }
    }

    // Split the crown across both axes, with the cut facing outwards.
    function crossRoll(phase,height){
      const g=new THREE.SphereGeometry(1,48,30);
      const {position:p,uv}=g.attributes,light=g.userData.hearthLight=new Float32Array(p.count);
      const score=new THREE.BufferAttribute(new Float32Array(p.count*2),2);
      g.setAttribute("uv2",score);
      const c=Math.cos(phase),s=Math.sin(phase);
      for(let i=0;i<p.count;i++){
        const x=p.getX(i),y=p.getY(i),z=p.getZ(i),v=.8*z-.6*y;
        const gap=Math.min(Math.abs(x*c+v*s),Math.abs(v*c-x*s));
        const crown=Math.max(0,Math.min(1,(.8*y+.6*z-.17)*2.2));
        const cut=crown*Math.exp(-((gap/.091)**2));
        const ridge=crown*Math.exp(-(((gap-.137)/.061)**2));
        const h=1+.023*Math.sin(8*x+2*y+phase)*Math.cos(7*z)-.13*cut+.039*ridge;
        const a=Math.max(-.76,y*h);
        p.setXYZ(i,.063*x*h+.009*phase*(a+.6),height*a,.047*z*h);
        // The rim shields the bread below the shoulder. Leave less flour
        // on the toasted ridges where the dough stretched apart.
        light[i]=(.46+1.19*Math.min(1,Math.max(0,y+.43))+.18*crown)*(1-.31*ridge)*(1-.34*x**6);
        score.setXY(i,cut,crown*(1-.73*ridge));
        // Equal-area chart over the crown. Keep the stretched pole of
        // a sphere's default UVs out of the split. Fold under at the base.
        const tile=.28/Math.sqrt(Math.max(.32,1+y));
        uv.setXY(i,.5+phase+tile*x,.5+phase*.51-.82*tile*z);
      }
      g.computeVertexNormals();
      return g;
    }

    // A running count of bread coupons, two strips stamped, a third still
    // loose. Split the atlas down the right edge for independently bent slips.
    function breadTally(){
      const paper="vellaraBuoni";
      freightMaterial(paper,1024,1024,(g,w,h)=>{
        const r=rng32(1434),ink="#493527",red="#8f442c",blue="#41416c";
        function line(x,y,u,v,size=2,tint=ink){
          g.lineWidth=size;g.strokeStyle=tint;
          g.beginPath();g.moveTo(x,y);g.lineTo(u,v);g.stroke();
        }
        function text(s,x,y,size,tint=ink,font="bold",span=670){
          g.fillStyle=tint;g.textAlign="center";g.font=font+" "+size+"px serif";
          g.fillText(s,x,y,span);
        }
        function stamp(x,y,slope){
          g.save();g.translate(x,y);g.rotate(slope);
          g.globalAlpha=.67;
          g.strokeStyle=blue;g.lineWidth=6;g.strokeRect(-100,-37,200,74);
          text("V E L L A R A",0,-4,22,blue);
          text("FORNO   N.  3",0,25,23,blue);
          g.restore();
        }
        g.fillStyle="#ecdab4";g.fillRect(0,0,w,h);
        for(let x=30;x<=730;x+=700){
          line(x,37,x,975,4);line(x+6*(x===30?1:-1),44,x+6*(x===30?1:-1),968,1);
        }
        for(const y of [37,975])line(30,y,730,y,4);
        line(36,44,724,44,1);line(36,968,724,968,1);
        text("M U N I C I P I O   D I   V E L L A R A",380,114,24);
        text("P A N E",380,229,112,red);
        text("BUONI  RITIRATI",380,274,37);
        line(37,305,723,305,4);
        for(let j=0;j<3;j++){
          const y=365+183*j;
          // Ghosts of the glue and impressions along the edges of the slips.
          g.fillStyle="#866d4839";g.fillRect(76,y-8,510,126);
          line(38,y+147,722,y+147,2,"#76533391");
          if(j===2)continue;
          for(let i=0;i<4;i++)line(611+21*i,y+27+r()*5,605+21*i,y+92+r()*6,7,"#403a3da2");
          if(!j)line(596,y+82,689,y+32,8,"#403a3da2");
        }
        text("IL FORNAIO",202,934,23,ink,"italic");
        stamp(568,912,-.083);
        for(let i=0;i<3;i++){
          g.save();g.translate(1001,19+i*333);g.rotate(Math.PI/2);
          g.scale(310/620,216/161);
          g.fillStyle=["#f7e9c7","#e5cea4","#f4dea9"][i];g.fillRect(-4,-2,628,165);
          g.strokeStyle=ink;g.lineWidth=2;g.strokeRect(8,8,604,145);
          for(let col=0;col<3;col++){
            const x=8+col*122;
            for(const y of [8,81]){
              text("PANE",x+61,y+34,28);
              text((1+6*i+2*col+(y===8?0:1))+" · "+(19+i),x+61,y+62,20);
            }
            line(x+122,8,x+122,153);
          }
          line(8,81,374,81);
          text("Timbro dell’esercente",493,41,21,ink,"italic");
          if(i<2)stamp(490,99,.056+i*.028);
          g.restore();
        }
        const img=g.getImageData(0,0,w,h),data=img.data;
        for(let y=0,k=0;y<h;y++)for(let x=0;x<w;x++,k+=4){
          const fold=22*Math.exp(-(((y-560+.01*x)/6)**2));
          const stain=(r()-.5)*35+fold-46*(x<761?Math.abs(x/380-1)**10:0);
          for(let c=0;c<3;c++)data[k+c]+=stain;
        }
        g.putImageData(img,0,0);
      },0,0,.94);
      // Pinch the sheet at the rail. Lower corners lift off the stone.
      const sheet=new THREE.PlaneGeometry(1,1,18,22);
      const {position:p,uv}=sheet.attributes;
      const shade=sheet.userData.hearthLight=new Float32Array(p.count);
      for(let i=0;i<p.count;i++){
        const s=uv.getX(i),t=1-uv.getY(i);
        const fold=t*(.0011*Math.sin(14*s+3*t)+.009*t**7*s**3);
        p.setXYZ(i,(s-.5)*.247,.696-.331*t,.004+fold);
        uv.setXY(i,(4+752*s)/1024,1-(5+1014*t)/1024);
        shade[i]=(.88+.09*Math.sin(14*s+3*t)*t)*(.6+.4*Math.min(1,t*10));
      }
      sheet.computeVertexNormals();
      add(paper,sheet,-.048,0,0,"#fffcef");
      for(let i=0;i<3;i++){
        const slip=new THREE.PlaneGeometry(1,1,14,6);
        const {position:p,uv}=slip.attributes;
        const k=slip.userData.hearthLight=new Float32Array(p.count);
        for(let j=0;j<p.count;j++){
          const s=uv.getX(j),t=1-uv.getY(j),lift=i===2?.022:.004;
          const drop=i===2?.017*s:.0018*s*(i?1:-1);
          p.setXYZ(j,(s-.5)*.154,.576-.06*i-.04*t-drop,.0078+.001*Math.sin(7*s)+lift*s**6);
          uv.setXY(j,(785+(1-t)*216)/1024,1-(19+i*333+310*s)/1024);
          k[j]=.84+.13*Math.sin(7*s);
        }
        slip.computeVertexNormals();
        add(paper,slip,-.063,0,0,"#fffae9");
        post(-.134,.564-.06*i,.009,.0031,.005,bronze,"z");
      }
      block(-.048,.691,.009,.282,.019,.018,"#bd8155");
      for(const x of [-.173,.077])post(x,.691,.019,.004,.006,brass,"z");
    }

    function coolingShelf(width){
      vellaraCrust();
      block(0,-.018,.071,width,.036,.142,"#c79865");
      block(0,-.031,.143,width,.009,.004,"#825330");
      // Round the three iron straps inside the original bearing faces.
      // Oxide collects on the flats, leaving brighter rubbed edges.
      function strap(x,y,z,w,h,d,rx=0){
        const size=[w,h,d],cuts=size.map(k=>2+Math.ceil(k/.012)),rim=.00135;
        const g=new THREE.BoxGeometry(1,1,1,...cuts),{position:p,normal:n}=g.attributes;
        const q=new THREE.Vector3(),axis=q.clone(),tint=g.userData.roomRadiance=[];
        for(let i=0;i<p.count;i++){
          q.fromBufferAttribute(p,i);
          for(let j=0;j<3;j++){
            const last=cuts[j],step=Math.round((q.getComponent(j)+.5)*last);
            axis.setComponent(j,step===0?-1:step===last?1:0);
            const t=Math.max(0,Math.min(1,(step-1)/(last-2)));
            q.setComponent(j,(t-.5)*(size[j]-2*rim));
          }
          const polished=axis.lengthSq()>1;
          axis.normalize();q.addScaledVector(axis,rim);
          p.setXYZ(i,q.x,q.y,q.z);n.setXYZ(i,axis.x,axis.y,axis.z);
          const patina=.5+.29*Math.sin(231*q.y+78*x+45*q.z)+.21*Math.sin(371*q.x+89*q.z);
          const k=(polished?1.46:.87)*(.77+.38*patina);
          tint.push(k*(1+.33*patina),k,k*(1-.32*patina));
        }
        add("metal",g,x,y,z,"#554f48",{rx});
      }
      // Turned washer with a dark seat visible down the screwdriver slot.
      const profile=[[.0104,0,.47],[.0104,.0005,.78],[.0091,.0016,1.34],
        [.0082,.0016,1],[.006,.0016,.52],[.0056,.0016,.22],[0,.0016,.22]];
      const washer=new THREE.LatheGeometry(profile.map(([r,z])=>new THREE.Vector2(r,z)),24).rotateX(tau/4);
      washer.userData.hearthLight=Array.from({length:washer.attributes.position.count},
        (_,i)=>profile[i%profile.length][2]);
      const arc=new THREE.Shape(),slot=Math.asin(.00105/.00555);
      arc.absarc(0,0,.00555,slot,Math.PI-slot);
      arc.closePath();
      const head=new THREE.ExtrudeGeometry(arc,{depth:.0026,curveSegments:6,
        bevelSize:.00045,bevelThickness:.00045,bevelSegments:2});
      for(const side of [-1,1]){
        const x=side*(width/2-.071);
        strap(x,-.112,.006,.032,.174,.012);
        strap(x,-.042,.074,.027,.012,.126);
        strap(x,-.102,.064,.018,.011,.153,-.81);
        for(const h of [-.068,-.18]){
          add("metal",washer,x,h,.012,"#765938");
          for(const turn of [0,Math.PI])
            add("metal",head,x,h,.01405,h<-.1?"#946c41":"#86603e",{rz:turn+side*.72+11*h});
        }
      }
      willowTray();
      breadTally();
      const bread=scoredLoaves();
      // Two lengths of bread on the tray, then a row of cross-cut rolls.
      // The shelf test fits each roll to the actual triangles beneath it.
      add("vellaraCrust",bread[1],-.131,.011+.031*.91,.074,"#dbb897",{sx:1.16,sy:.91,sz:1,ry:Math.PI/2});
      add("vellaraCrust",bread[0],.13,.011+.031*.96,.074,"#d4b591",{sx:1.16,sy:.96,sz:1.19,ry:-Math.PI/2});
      for(const [x,y,z,phase,height,tint] of [
        [-.204,.128865,.077,.23,.066,"#ffece5"],[-.068,.135624,.071,-.49,.073,"#fffdf4"],
        [.067,.130462,.078,.58,.062,"#fff6db"],[.204,.13644,.073,-.17,.071,"#fff7ef"]
      ])add("vellaraCrust",crossRoll(phase,height),x,y,z,tint);
      // A cloth folded double on the left trails over the oak, pinched
      // between the willow and the board. The right end is tucked under.
      freightMaterial("vellaraDuck",1024,512,vellaraDuck,.31,0,.91);
      const cloth=new THREE.PlaneGeometry(width-.042,1,144,24);
      const {position:p,uv}=cloth.attributes;
      const dye=cloth.userData.roomRadiance=new Float32Array(p.count*3);
      for(let i=0;i<p.count;i++){
        const x=p.getX(i),j=i%145,k=i/145|0,t=Math.max(0,(k-10)/14);
        const fold=Math.sin(49*x-1.7*t)+.39*Math.cos(87*x+2*t);
        const fall=.09+.91*Math.min(1,Math.max(0,(-x-.018)*5))**1.55;
        const z=k<10?.005+.01445*k:.147+.002*t*fold*fall;
        const h=k<10?.002:-.001-t*fall*(.082-.096*x+.011*fold);
        p.setXYZ(i,x,h,z);
        const inside=(Math.hypot(Math.max(0,Math.abs(x)-.233),z-.074)-.054);
        const shadow=.32+.6*(1-Math.exp(-Math.max(0,inside)*51));
        const gain=shadow*(1+.28*t*fold)*(k===23?.56:1);
        const edge=Math.min(j,144-j),stripe=edge===5||edge===9||edge===10||edge===14;
        dye.set([gain,stripe?.128*gain:gain,stripe?.096*gain:gain],i*3);
        uv.setXY(i,.033+.933*j/144,.946-1.75*(k<10?z:.147-h));
      }
      cloth.computeVertexNormals();
      add("vellaraDuck",cloth,0,0,0,"#fbe6be");
    }

    function food(x,bread){
      // Keep the original one choice per fruit tray, none for the bakery.
      const [cx,cz]=fpoint(f,u+x,.23),seed=hash3(cx,base,cz,461)*4294967296>>>0;
      MarketProduce.counter(cx,base,cz,seed,bread?null:choose(["citrus","lemon","apple"]));
      if(!bread)return;

      vellaraCrust();
      if(!stock.baking){
        // A folded tea towel follows the inner taper, with two woven stripes.
        const towel=new THREE.PlaneGeometry(1,1,48,24);
        const P=towel.attributes.position,dye=new Float32Array(3*P.count);
        for(let i=0;i<P.count;i++){
          const a=P.getX(i)*2,b=P.getY(i)*2,d=Math.max(Math.abs(a),Math.abs(b));
          const crease=.004*Math.sin(a*14+b*3)+.003*Math.cos(23*b-2*a);
          const lift=d**8*(.049+.012*Math.cos(9*a-4*b));
          P.setXYZ(i,.138*a*Math.sqrt(1-b*b*.5),.078+crease+lift,-.138*b*Math.sqrt(1-a*a*.5));
          const gain=.59+.41*d;
          const edge=Math.abs(a)>.78&&Math.abs(a)<.87;
          dye.set([gain,gain*(edge?.22:1),gain*(edge?.16:1)],i*3);
        }
        towel.computeVertexNormals();
        // A rosetta stamp presses a central button and six petals into
        // the risen dough. Pale splits follow the edges of each segment.
        const bun=new THREE.SphereGeometry(1,48,22);
        const p=bun.attributes.position,light=bun.userData.hearthLight=new Float32Array(p.count);
        const score=new THREE.BufferAttribute(new Float32Array(p.count*2),2);
        bun.setAttribute("uv2",score);
        for(let i=0;i<p.count;i++){
          const a=p.getX(i),b=p.getZ(i),c=p.getY(i),t=Math.atan2(b,a);
          const radius=Math.hypot(a,b);
          const rim=Math.exp(-(((radius-.29)/.105)**2));
          const groove=radius>.29?Math.cos(t*3+.33*radius)**10:0;
          const split=Math.max(rim,groove)*Math.max(0,c);
          const scale=.056*(1-.12*groove+.021*Math.sin(5*t));
          p.setXYZ(i,a*scale,Math.max(-.028,.049*c-.011*split),b*scale);
          light[i]=(.65+.96*Math.max(0,c))*(1-.28*groove);
          score.setXY(i,split,Math.max(0,c)*.56);
          const tile=.26/Math.sqrt(Math.max(.46,1+c));
          bun.attributes.uv.setXY(i,.5+tile*a,.5-tile*b);
        }
        bun.computeVertexNormals();
        stock.baking={towel,dye,bun,rolls:scoredLoaves()};
      }
      const {towel,dye,bun,rolls}=stock.baking;
      const P=towel.attributes.position,shade=towel.userData.roomRadiance=dye.slice();
      // The cloth darkens directly beneath this basket's individual rolls.
      // Compute before batching so each layout gets its own contact shadows.
      function contact(cx,cz,sx,sz){
        for(let k=0;k<P.count;k++){
          const dx=(P.getX(k)-cx)/sx,dz=(P.getZ(k)-cz)/sz;
          const gain=1-.94*Math.exp(-.88*(dx*dx+dz*dz));
          shade[3*k]*=gain;shade[3*k+1]*=gain;shade[3*k+2]*=gain;
        }
      }
      const r=rng32(seed),phase=r()*tau;
      for(let i=0;i<3;i++){
        if(x<0){
          const a=phase+tau*i/3,dx=.063*Math.cos(a),dz=.063*Math.sin(a);
          contact(dx,dz,.052,.052);
          add("vellaraCrust",bun,x+dx,.102,.23+dz,
            r()<.5?"#fff8e2":"#ffe8bf",{ry:r()*tau,rz:(r()-.5)*.14});
        }else{
          const dx=(i-1)*.069,dz=.008*r()-.004;
          contact(dx,dz,.034,i===1?.124:.101);
          add("vellaraCrust",rolls[i],x+dx,.108,.23+dz,
            r()<.5?"#fff0db":"#ffdab2",{ry:(r()-.5)*.054,rz:(r()-.5)*.17});
        }
      }
      add("fabric",towel,x,0,.23,ivory);
    }

    // The shuttered shop and house on each side of the street use
    // the same stock, with different work in hand.
    function bakeTable(){
      const mat=vellaraFornoMaterial();
      const [cx,cz]=fpoint(f,u,.213),side=cx<0?1:-1;
      const r=rng32(hash3(cx,base,cz,8801)*4294967296),y=.044;
      const pinAngle=(r()-.5)*.22,bag=-.258*side,pin=.096*side;
      const pieces=[[0,.148,.114,.071],[.197*side,.133,.055,.052]];
      if(Math.abs(cx)<10)pieces.push([.315*side,.161,.051,.048]);
      // Contact shadows are attached to the same cabinet as the tools.
      const board=new THREE.PlaneGeometry(.81,.34,78,32);
      board.rotateX(-Math.PI/2);
      const {position:p,uv}=board.attributes,shade=board.userData.hearthLight=new Float32Array(p.count);
      const contacts=[[bag,.196,.102,.095],...pieces];
      for(let i=0;i<p.count;i++){
        const x=p.getX(i),z=p.getZ(i)+.214;
        if(Math.abs(x)>.404||Math.abs(z-.214)>.169)p.setY(i,-.003);
        const depth=z-.3+(x-pin)*Math.tan(pinAngle);
        const underPin=Math.exp(-((depth/.027)**2+(Math.max(0,Math.abs(x-pin)-.15)/.038)**2));
        let k=(.76+1.73*z)*(1-.89*underPin);
        for(const [a,b,w,d] of contacts)
          k*=1-.96*Math.exp(-.89*(((x-a)/w)**2+((z-b)/d)**2));
        shade[i]=k;
        uv.setXY(i,(328+side*x*776)/1024,1-(156+(z-.214)*862)/512);
      }
      board.computeVertexNormals();
      block(0,.0205,.214,.81,.041,.34,"#cd9054");
      block(0,.012,.383,.804,.006,.004,"#633217");
      for(const x of [-.347,.347])post(x,.024,.385,.006,.004,bronze,"z");
      add(mat,board,0,y,.214,"#ffffff");

      add(mat,vellaraFlourSack(),bag,y,.196,"#fffdf1");

      // The centre barrel rests on the board. Turn the profile around its
      // original vertical axis first, then lay the pin across the flour.
      const half=[[.032,.147],[.031,.156],[.026,.16],[.012,.16],[.011,.166],
        [.014,.177],[.016,.213],[.013,.224],[.006,.228],[0,.228]];
      const profile=half.slice().reverse().map(([a,h])=>[a,-h]).concat(half);
      const roller=new THREE.LatheGeometry(profile.map(v=>new THREE.Vector2(...v)),20);
      const roll=roller.attributes.position,dye=roller.userData.hearthLight=new Float32Array(roll.count);
      for(let i=0;i<roll.count;i++){
        const body=Math.abs(roll.getY(i))<.16;
        dye[i]=(body?1.38:.55)*(.86+10*roll.getX(i));
      }
      add("valeTimber",roller,pin,y+.032,.3,"#e2af6c",{rz:tau/4,ry:pinAngle});
      for(const [x,z,w,d] of pieces){
        const dough=new THREE.SphereGeometry(1,22,12);
        const {position:v,uv:skin}=dough.attributes,light=dough.userData.hearthLight=new Float32Array(v.count);
        for(let i=0;i<v.count;i++){
          const h=v.getY(i),k=1+.05*Math.sin(4*v.getX(i)+7*v.getZ(i)+h);
          v.setXYZ(i,v.getX(i)*w*k,Math.max(0,h+.46)*d*.78,v.getZ(i)*d*k);
          skin.setXY(i,(18+590*skin.getX(i))/1024,(16+146*skin.getY(i))/512);
          light[i]=.53+.71*Math.max(0,h+.2);
        }
        dough.computeVertexNormals();
        add(mat,dough,x,y,z,"#fff5d6");
      }
    }

    function account(){
      books(-.809,0,.175,6);
      closedLedgers();
      const {lamp}=vellaraAccounts;
      vellaraAccounts.set(f,u,base);
      vellaraLedgerLamp(f,u+lamp.x,base,lamp.z);
    }

    // West bakery. A pocket transistor set stands in the narrow clear
    // strip between the willow rim and the left end of the marble slab.
    function bakeryRadio(){
      const x=-.826,z=.29,dark="#211d18",teal="#244541";
      for(const side of [-1,1]){
        block(x+side*.038,.003,z,.017,.006,.054,dark,"plain");
      }
      // Rounded walnut sleeve and an inset brass lip worn through at
      // the corners. Bevel the case so the work light grazes the edges.
      const outline=new THREE.Shape();
      outline.moveTo(-.042,-.084);outline.lineTo(.042,-.084);
      outline.quadraticCurveTo(.05,-.084,.05,-.076);outline.lineTo(.05,.076);
      outline.quadraticCurveTo(.05,.084,.042,.084);outline.lineTo(-.042,.084);
      outline.quadraticCurveTo(-.05,.084,-.05,.076);outline.lineTo(-.05,-.076);
      outline.quadraticCurveTo(-.05,-.084,-.042,-.084);
      const shell=new THREE.ExtrudeGeometry(outline,{depth:.058,curveSegments:4,
        bevelThickness:.004,bevelSize:.004,bevelSegments:2});
      add("valeTimber",shell,x,.094,z-.029,"#bb784b");
      block(x,.094,z+.033,.097,.166,.005,bronze,"metal");
      block(x,.094,z+.036,.092,.161,.004,teal,"metal");
      // Perforated speaker plate over a recessed dark cone. Stagger the
      // punched slots, leaving a solid margin around the rivets.
      const grille=new THREE.Shape();
      grille.moveTo(-.042,-.04);grille.lineTo(.042,-.04);
      grille.lineTo(.042,.04);grille.lineTo(-.042,.04);grille.closePath();
      for(let row=-4;row<=4;row++){
        const n=row%2?9:10;
        for(let j=0;j<n;j++){
          const hole=new THREE.Path();
          hole.absarc((j-(n-1)/2)*.0078,row*.0078,.00265,0,tau,true);
          grille.holes.push(hole);
        }
      }
      block(x,.091,z+.039,.083,.079,.002,dark,"plain");
      add("metal",new THREE.ShapeGeometry(grille,4),x,.091,z+.041,"#d8b77c");
      for(const sign of [-1,1])for(const v of [.056,.126])
        post(x+sign*.039,v,z+.041,.0018,.002,bronze,"z");
      // Amber tuning cursor, pale station ticks and two knurled dials.
      block(x,.152,z+.039,.084,.029,.004,brass,"metal");
      block(x,.152,z+.042,.08,.024,.003,dark,"plain");
      for(let i=-9;i<=9;i++)
        block(x+.004*i,.153,z+.044,.001,i%3?.006:.013,.001,ivory,"plain");
      block(x+.014,.152,z+.045,.0018,.022,.001,"#ff6838","plain");
      for(const side of [-1,1]){
        const u=x+side*.025;
        post(u,.032,z+.04,.014,.004,brass,"z");
        post(u,.032,z+.048,.012,.015,dark,"z");
        post(u,.032,z+.056,.009,.002,brass,"z");
        block(u+.003*side,.037,z+.057,.0015,.006,.001,dark,"plain",-.5*side);
      }
      // The stitched leather carrying loop clips under both brass studs.
      const path=[[-.048,.18],[-.045,.215],[-.03,.223],[.032,.223],[.046,.214],[.048,.18]];
      for(let i=1;i<path.length;i++){
        const [a,b]=path[i-1],[c,d]=path[i];
        diagonal(x+a,b,x+c,d,z,.008,walnut,"fabric");
      }
      for(const side of [-1,1])post(x+side*.047,.181,z,.005,.007,brass);
    }

    function counter(work,roomId,level){
      // Tall contents stay forward of the 46 mm picture-frame reveal.
      // Older layouts can put a second workbench upstairs with another
      // spool arrangement. Only the shop floor owns a local light bake.
      if(work==="thread")vellaraTailor(f,u,base,rand,level?undefined:roomId);
      else if(work==="books")account();
      else{
        vellaraCounter(f,u,base,work);
        // Contact plane for the scale and produce is the new polished slab.
        if(work==="bakery")bakeTable();
        else vellaraBalance(f,u,base);
        food(-.605,work==="bakery");
        if(work==="market"||work==="bakery"){
          food(.611,work==="bakery");
          if(work==="bakery"&&roomId===10)bakeryRadio();
        }
        else if(work==="water"){
          vellaraEwer(f,u+.583,base,.233);
          vessel(.79,0,.195,"bottle",ink);
        }else for(let i=0;i<4;i++)vessel(.445+i*.109,0,.187,
          "jar",choose([ink,"#572f1e","#9b5925"]));
      }
    }

    function clock(size,level,height,east){
      // Distances in the elevation follow the gear module. The frame reaches
      // from the deck to just below the ceiling joists on each landing.
      const s=Math.min(size/1.43,(height-1.25)/1.26),axis=.61,high=level===2;
      const foot=((level?0:.017)-1.01)/s,head=(height-1.21)/s;
      const steel="#434039",oil="#201d19",edge="#f6d59a",verdigris="#51665c",cast="#996c42";
      const alloy=vellaraAlloy();
      const strut=(x,y,z,w,h,d,c,a=0)=>block(x*s,y*s,z,w*s,h*s,d,c,alloy,a);
      const bolt=(x,y,z,r,c=steel)=>post(x*s,y*s,z,r*s,.009,c,"z",alloy);
      // Cache turned profiles in wall coordinates. The wall can contract
      // in width and height but the available depth is fixed at 180 mm.
      function lathe(key,x,y,z,profile,c,segments=20){
        const g=stock[key]??=new THREE.LatheGeometry(profile.map(p=>new THREE.Vector2(...p)),segments);
        add(alloy,g,x*s,y*s,z,c,{sx:s,sy:1,sz:s,rx:tau/4});
      }
      const bush=(x,y,z,r,c)=>post(x*s,y*s,z,r*s,.014,c,"z",alloy);
      // Ease the front corners of the trestle, map the long grain along
      // each cut and darken the timber where iron straps bear on it.
      function timber(x,y,z,w,h,d,row,vertical=false){
        const a=s*(vertical?w:h)/2,b=d/2,len=s*(vertical?h:w);
        const section=new THREE.Shape();
        section.moveTo(-a,b);section.lineTo(-a,-b+.006);section.lineTo(-a+.006,-b);
        section.lineTo(a-.006,-b);section.lineTo(a,-b+.006);section.lineTo(a,b);section.closePath();
        const g=new THREE.ExtrudeGeometry(section,{depth:len,bevelEnabled:false,steps:Math.ceil(len*9)});
        g.rotateX(-tau/4).translate(0,-len*.5,0);
        const {position:p,normal:n,uv}=g.attributes;
        const l=g.userData.hearthLight=new Float32Array(p.count);
        for(let i=0;i<p.count;i++){
          const t=p.getY(i),end=Math.abs(n.getY(i))>.5,side=Math.abs(n.getX(i))>.8;
          const transverse=side?p.getZ(i)/b:p.getX(i)/a;
          uv.setXY(i,(end?p.getZ(i):t)*.52+row*.39,(row+.5+.43*transverse)/16);
          const dist=vertical?Math.abs(Math.abs(t/s+y-.63)-.539):len/2-Math.abs(t);
          l[i]=(1-.62*Math.exp(-dist*19))*(p.getZ(i)<0?.48:1.12);
        }
        add("vellaraBoards",g,x*s,y*s,z,east?"#eacfa7":"#f8e2bf",{rz:vertical?0:tau/4});
      }
      const px=.46,py=.967,cx=px+.081;
      timber(0,1.169,.058,1.41,.109,.112,level*3);
      // The lower crossbeam has an open mortise for the falling weight line.
      timber((cx-.724)/2,.091,.058,.686+cx,.118,.112,level*3+1);
      timber((cx+.724)/2,.091,.058,.686-cx,.118,.112,level*3+2);
      strut(cx,.091,.032,.046,.116,.051,steel);
      for(const k of [-1,1]){
        const x=k*.642;
        timber(x,(head+foot)/2,.069,.094,head-foot,.072,11+level+k,true);
        for(const h of [head-.115,foot+.154]){
          strut(x,h,.057,.103,.08,.113,steel);
          bolt(x,h,.117,.019,cast);
        }
        strut(x,foot+.037,.072,.129,.074,.133,steel);
        strut(x,foot+.085,.072,.113,.018,.107,verdigris);
        strut(x,head-.022,.061,.114,.044,.119,steel);
        for(const t of [-1,1]){
          const y=.63+t*.539;
          strut(x,y,.118,.077,.207,.009,steel);
          for(const q of [-1,1]){
            const yy=y+q*.067;
            bush(x,yy,.126,.021,oil);
            bolt(x,yy,.137,.014,cast);
            strut(x,yy,.142,.02,.003,.002,oil,k*t*.72);
          }
        }
      }
      // Sample involute flanks from the base circle through the pitch
      // point to the tip. Leave backlash and a deeper root for the mate.
      const modulePitch=.0165;
      function rim(n){
        const key="clockRim"+n;
        if(stock[key])return stock[key];
        const pitch=n*modulePitch/2,step=tau/n,pressure=tau/18;
        const root=pitch-1.23*modulePitch,tip=pitch+modulePitch;
        const base=pitch*Math.cos(pressure),inner=root-(n>30?.035:.022);
        const involute=a=>Math.tan(a)-a;
        const half=r=>.235*step+involute(pressure)-involute(Math.acos(Math.min(1,base/r)));
        const foot=Math.max(base,root+.003),flank=[
          [half(foot)+.053*step,root],[half(foot),foot],
          [half(pitch),pitch],[half(tip),tip]
        ];
        const profile=flank.map(([a,r])=>[-a,r]).concat(flank.reverse());
        const pos=[],rgb=[],uv=[],indices=[],count=n*profile.length;
        // Separate normal seams at the chamfers. Oil collects on the
        // inner lip and at the roots, with polish on working tooth tips.
        const sections=[
          [inner,-.018,.38],[0,-.018,.48],[0,.014,.71],
          [-.002,.017,1.27],[inner+.005,.017,.82],
          [inner+.002,.016,.43],[inner,.013,.98],[inner,-.018,.35]
        ];
        for(let band=0;band<sections.length-1;band++){
          const start=pos.length/3;
          for(let i=0;i<count;i++){
            const [da,r]=profile[i%profile.length],a=da+Math.floor(i/profile.length)*step;
            const wear=(r-root)/(tip-root),ca=Math.cos(a),sa=Math.sin(a);
            const patina=Math.max(0,.55*Math.sin(9*a)+.37*Math.cos(21*a)+.25*Math.sin(83*a));
            for(const k of [band,band+1]){
              const [radius,z,light]=sections[k],outer=radius<=0;
              const rho=outer?r+radius:radius;
              const age=patina*(outer?.53*(1-wear):.82);
              const v=light*(outer?.64+.64*wear:1)*(.91+.09*Math.sin(197*a));
              pos.push(rho*ca,rho*sa,z);
              uv.push((rho+z)*ca*3,(rho+z)*sa*3);
              rgb.push(v*(1-.76*age),v*(1-.24*age),v*(1+.66*age));
            }
            const p=start+i*2,q=start+((i+1)%count)*2;
            indices.push(p,q,q+1,p,q+1,p+1);
          }
        }
        const g=new THREE.BufferGeometry();
        g.setAttribute("position",new THREE.Float32BufferAttribute(pos,3));
        g.setAttribute("uv",new THREE.Float32BufferAttribute(uv,2));
        g.setIndex(indices);
        g.computeVertexNormals();
        g.userData.roomRadiance=new Float32Array(rgb);
        return stock[key]=g;
      }
      const main=high?36:level?44:42,pinion=64-main;
      const left=-.214,right=left+(main+pinion)*modulePitch/2;
      function wheel(x,n,phase,tint,large){
        const r=n*modulePitch/2,reach=r-(large?.054:.041);
        const z=.12;
        strut(x,.63,.017,.081,1.04,.026,steel);
        strut(x,axis,.043,.092,.092,.048,"#45443e");
        for(const k of [-1,1]){
          strut(x,axis+k*.438,.052,.131,.095,.051,cast);
          bolt(x,axis+k*.438,.081,.018,steel);
        }
        // Only the main arbor carries a deep, cable-wound drum.
        if(large&&!high){
          lathe("clockDrum",x,axis,.065,[[.064,-.031],[.177,-.031],[.18,-.026],
            [.18,-.021],[.157,-.018],[.157,.016],[.18,.019],[.18,.025],[.176,.028],[.061,.028]],cast,36);
          for(let i=0;i<6;i++)
            lathe("clockWinding",x,axis,.048+i*.006,[[.157,-.003],[.163,-.002],[.163,.001],[.157,.003]],i%2?oil:"#41392f",36);
        }
        add(alloy,rim(n),x*s,axis*s,z,tint,{sx:s,sy:s,sz:1,rz:phase*tau/n});
        const arms=large?high?8:6:5;
        for(let i=0;i<arms;i++){
          const a=(i+.18+phase)*tau/arms,dx=Math.cos(a),dy=Math.sin(a);
          const rib=(p,w,h,d,depth,col)=>strut(x+dx*p,axis+dy*p,depth,w,h,d,col,a);
          rib(reach/2,reach+.005,large?.033:.025,.023,z,tint);
          rib(reach/2,reach-.01,.009,.006,z+.013,edge);
          rib(reach-.008,.021,large?.056:.036,.028,z,cast);
          bolt(x+dx*(reach-.009),axis+dy*(reach-.009),z+.016,large?.009:.006,steel);
        }
        post(x*s,axis*s,.107,.038*s,.11,oil,"z");
        lathe("clockBearing",x,axis,.114,[[.032,-.018],[.06,-.018],[.069,-.011],
          [.069,.021],[.065,.026],[.057,.026],[.055,.03],[.042,.03],[.042,.02],[.032,.02]],tint,28);
        bush(x,axis,.14,.041,oil);
        bush(x,axis,.151,.029,edge);
        bush(x,axis,.163,.021,steel);
        bolt(x,axis,.173,.012,cast);
        for(let i=0;i<6;i++){
          const a=i*tau/6;
          bolt(x+.05*Math.cos(a),axis+.05*Math.sin(a),.146,.006,oil);
        }
      }
      wheel(left,main,0,high?"#e1b266":"#cc9755",true);
      wheel(right,pinion,.5,high?"#b78051":"#e8bb73",false);
      if(high){
        // Escapement landing. A long brass rod runs in front of the
        // great wheel. Its bob clears the wall rail, and a blued steel
        // point reads off the beat arc under the bob.
        const bob=-.424/s,r=axis+.718/s;
        strut(left,(axis+bob)/2,.154,.018,axis-bob,.014,edge);
        for(const y of [axis-.096,bob+.17,bob+.20]){
          strut(left,y,.152,.037,.031,.024,cast);
          bolt(left,y,.167,.008,steel);
        }
        lathe("clockBob",left,bob,.126,[[.008,-.033],[.096,-.029],[.135,-.018],
          [.15,-.007],[.152,.004],[.149,.012],[.143,.015],[.141,.011],
          [.132,.012],[.128,.019],[.074,.034],[.03,.038],[.008,.038]],"#e8ac55",44);
        bush(left,bob,.164,.022,oil);
        bolt(left,bob,.174,.014,edge);
        strut(left,(bob-.718/s)/2,.122,.015,.294/s,.014,steel);
        for(const y of [bob-.156,bob-.171])strut(left,y,.124,.048,.012,.031,edge);
        const span=Math.asin(.272/r);
        const arc=new THREE.RingGeometry(r-.045,r+.043,32,1,-tau/4-span,2*span);
        add(alloy,arc,left*s,axis*s,.081,edge,{sx:s,sy:s});
        for(let i=-12;i<=12;i++){
          const a=i*span/12,x=left+r*Math.sin(a),y=axis-r*Math.cos(a);
          strut(x,y,.084,i%4?.003:.006,i%4?.023:.054,.004,oil,a);
          if(Math.abs(i)===12){
            strut(x,y,.042,.068,.093,.077,steel);
            bolt(x,y,.091,.012,cast);
          }
        }
        // An anchor with two inclined pallet shoes above the escape
        // wheel, hung from the upper trimmer.
        strut(right,1.052,.042,.077,.246,.077,steel);
        post(right*s,.961*s,.113,.022*s,.093,cast,"z",alloy);
        for(const k of [-1,1]){
          strut(right+.069*k,.921,.15,.17,.026,.017,"#b17e48",-k*.51);
          strut(right+.136*k,.841,.15,.025,.09,.019,steel,k*.35);
          strut(right+.148*k,.806,.13,.019,.038,.052,edge,k*.35);
        }
        bush(right,.961,.163,.024,steel);
        bolt(right,.961,.173,.01,edge);
      }else{
        // Ground handwheel and first landing winding key. Both arbors
        // have a fixed front bearing with a pair of splayed iron feet.
        for(const k of [-1,1]){
          strut(left+.082*k,.366,.153,.026,.512,.018,steel,k*.333);
          strut(left+.165*k,.149,.137,.083,.058,.056,verdigris);
          bolt(left+.165*k,.149,.169,.014,cast);
        }
        if(!level){
          hoop(right*s,axis*s,.154,.224*s,cast,"wheel",alloy);
          for(let i=0;i<4;i++){
            const a=(i+.5)*tau/4;
            strut(right+.112*Math.cos(a),axis+.112*Math.sin(a),.153,.224,.023,.014,cast,a);
          }
        }else{
          const a=east?-2.23:-1.16;
          const handle=(t,y,z,w,h,d,c)=>strut(right+t*Math.cos(a)-y*Math.sin(a),
            axis+t*Math.sin(a)+y*Math.cos(a),z,w,h,d,c,a);
          handle(.104,0,.154,.21,.031,.017,cast);
          handle(.103,0,.164,.147,.009,.004,edge);
          handle(.212,.042,.154,.032,.11,.021,steel);
          handle(.212,.12,.153,.042,.121,.039,"#ab6338");
          for(const y of [.071,.17])handle(.212,y,.153,.045,.014,.046,edge);
        }
        // The keeper's spare bell pull hangs in loose coils on a peg.
        const peg=-.163/s;
        strut(-.103,peg,.044,.112,.135,.079,steel);
        post(-.103*s,peg*s,.112,.017*s,.123,cast,"z",alloy);
        bolt(-.103,peg,.174,.026,edge);
        const coil=stock.clockCoil??=new THREE.TorusGeometry(1,.066,6,36);
        for(let i=0;i<4;i++){
          const h=.245+.027*i;
          add("valeTimber",coil,-.103*s,(peg-h+.022)*s,.091+i*.019,
            i%2?"#e7c38a":"#d4a96e",{sx:(.123+i*.013)*s,sy:h*s,sz:.137,rz:.035*(i-2)});
        }
      }

      // A continuous return: pinion barrel, hemp over the grooved pulley,
      // line through the open mortise, eye splice and turned counterweight.
      const cy=(high?-.648:level?-.324:-.505)/s;
      strut(px,1.044,.037,.052,.214,.048,steel);
      post(px*s,py*s,.083,.026*s,.095,oil,"z");
      lathe("clockBarrel",right,axis,.08,[[.028,-.016],[.072,-.016],[.072,-.011],
        [.059,-.008],[.059,.011],[.072,.013],[.072,.019],[.028,.019]],cast,24);
      lathe("clockSheave",px,py,.087,[[.018,-.015],[.08,-.015],[.086,-.012],[.086,-.007],
        [.075,-.004],[.075,.004],[.086,.007],[.086,.012],[.08,.015],[.018,.015]],cast,24);
      bush(px,py,.108,.059,verdigris);
      bush(px,py,.12,.036,oil);
      bolt(px,py,.132,.017,edge);
      const hemp="#ce9f65",reach=py-cy-.136;
      const half=stock.clockLine??=new THREE.TorusGeometry(.081,.006,6,24,Math.PI);
      add("valeTimber",half,px*s,py*s,.087,hemp,{sx:s,sy:s,sz:s});
      post((px-.081)*s,(py+axis)*s/2,.087,.006*s,(py-axis)*s,hemp,"y","valeTimber");
      const rope=new THREE.CylinderGeometry(.006*s,.006*s,reach*s,9,Math.ceil(reach*s*54),true);
      const p=rope.attributes.position,uv=rope.attributes.uv;
      const twist=rope.userData.hearthLight=new Float32Array(p.count);
      for(let i=0;i<p.count;i++){
        const t=uv.getX(i)*3+p.getY(i)*21;
        twist[i]=.82+.31*Math.sin(t*tau);
        uv.setXY(i,uv.getX(i),t);
      }
      add("valeTimber",rope,cx*s,(py-reach/2)*s,.087,hemp);
      hoop(cx*s,(cy+.124)*s,.087,.019*s,steel);
      for(let i=0;i<4;i++)post(cx*s,(cy+.144+i*.006)*s,.087,.011*s,.005*s,cast);
      const weight=stock.clockWeight??=new THREE.LatheGeometry([
        [.001,-.196],[.037,-.196],[.048,-.186],[.048,-.168],[.043,-.162],[.043,.074],
        [.048,.08],[.048,.094],[.027,.102],[.01,.108],[.001,.108]
      ].map(p=>new THREE.Vector2(...p)),24);
      add(alloy,weight,cx*s,cy*s,.087,high?verdigris:cast,{sx:s,sy:s,sz:s});
      for(const y of [-.17,-.145,.055,.08])
        add(alloy,stock.ring,cx*s,(cy+y)*s,.087,edge,{sx:.045*s,sy:.045*s,sz:.045*s,rx:tau/4});
    }
    return {shelves,counter,clock,books};
  }

  // Reserve the exact mounted prints, signs and sconces. Keep wall racks
  // clear of the return walls and any adjacent cabinet at a corner.
  function wallSpace(storey){
    const {runs,dressing,lamps}=storey,open=[];
    for(const {f,a,z} of runs){
      const obstacles=dressing.filter(p=>p.f===f).map(p=>[p.u,p.w*.5+.103]);
      for(const l of lamps)if(l.run.f===f)obstacles.push([l.run.u,.167]);
      obstacles.sort((a,b)=>(a[0]-a[1])-(b[0]-b[1]));
      const end=Math.min(z,f.W/2-.19);
      let start=Math.max(a,-f.W/2+.19);
      function span(to){
        const w=to-start;
        if(w>.675)open.push({f,w,u:start+w*.5});
      }
      for(const [u,r] of obstacles){
        span(Math.min(u-r,end));
        start=Math.max(start,u+r);
      }
      span(end);
    }
    return open.sort((l,r)=>r.w-l.w);
  }

  // Shopkeepers' lithographs. One paper atlas, four 384 × 512 prints per row.
  function tradePrints(g,w,h){
    const r=rng32(9837),paper="#f3dfa9";
    const text=(s,y,size,c,face="bold serif")=>{
      g.font=face.replace(" ", " "+size+"px ");g.textAlign="center";
      g.fillStyle=c;g.fillText(s,192,y,312);
    };
    function oval(x,y,a,b,t,c){
      g.fillStyle=c;g.beginPath();g.ellipse(x,y,a,b,t,0,tau);g.fill();
    }
    const labels=[
      ["VIGNETI","Riserva","COLLI DI VELLARA"],
      ["PANIFICIO","Pane caldo","OGNI MATTINA"],
      ["AGRUMI","Arance","DALL’AGRUMETO"],
      ["SORGENTE","Acqua pura","FONTE DI VELLARA"],
      ["REGATA","La Marina","CIRCOLO VELICO"],
      ["PORTICO","Pesce fresco","DEL GOLFO"],
      ["SARTORIA","Su misura","DAL 1896"],
      ["PIAZZA","Festa","DELLE CAMPANE"]
    ];
    g.save();g.scale(w/1536,h/1024);
    for(const [i,[name,main,foot]] of labels.entries()){
      const [,,,ink,sun]=VELLARA_PRINTS[i];
      g.save();g.translate(384*(i%4),512*(i>>2));
      g.fillStyle=paper;g.fillRect(0,0,384,512);
      g.strokeStyle=ink;g.lineWidth=5;g.strokeRect(17,17,350,478);
      g.lineWidth=1.5;g.strokeRect(24,24,336,464);
      text(name,90,54,ink);text("•   V E L L A R A   •",121,17,ink);
      g.save();g.beginPath();g.rect(34,138,316,219);g.clip();
      g.fillStyle=ink;g.fillRect(34,138,316,219);
      oval(245,233,81,81,0,sun);
      // Layered hillside silhouettes, campanile and cypress trees.
      for(let j=0;j<3;j++){
        g.fillStyle=[paper,sun,"#273e36"][j];
        g.beginPath();g.moveTo(32,361);
        for(let x=32;x<=352;x+=4)g.lineTo(x,255+27*j+21*Math.sin(x*.012+j*3));
        g.lineTo(352,361);g.fill();
      }
      g.fillStyle="#58372e";g.fillRect(262,202,19,61);g.fillRect(273,231,32,27);
      g.beginPath();g.moveTo(259,203);g.lineTo(272,180);g.lineTo(284,203);g.fill();
      g.fillStyle=paper;g.fillRect(269,207,5,9);
      for(const x of [221,236,315])oval(x,235,5,16+r()*15,0,"#273e36");
      for(let k=0;k<10;k++){
        g.beginPath();g.moveTo(260+k*5,308);g.lineTo(139+k*35,360);
        g.strokeStyle="#dbc782";g.lineWidth=2;g.stroke();
      }
      if(i===0){
        // Two-tone grape cluster with individual chalk highlights.
        for(let k=0;k<6;k++)oval(145,190,62,16,k*.5,"#7d994f");
        for(let j=0;j<5;j++)for(let n=0;n<5-j;n++){
          const x=83+n*31+j*16+r()*6,y=201+j*28+r()*9;
          oval(x,y,18,19,0,"#3a1b2e");
          oval(x-2,y-3,15,14,0,n%2?"#ae4850":"#944453");
          oval(x-7,y-8,5,3,-.38,"#f4bd8a");
        }
      }else if(i===1){
        for(let k=-1;k<2;k++){
          const x=135+k*41;
          oval(x,247,30,84,.43,"#794621");oval(x-3,241,27,79,.43,sun);
          for(let j=-1;j<2;j++)oval(x-j*13,242+j*30,19,4,-.26,paper);
        }
      }else if(i===2){
        for(let j=0;j<3;j++){
          const x=[105,163,136][j],y=[236,215,289][j];
          oval(x+15,y-44,36,11,-.58,"#719752");
          oval(x,y,47,47,0,"#b95424");oval(x-4,y-5,44,43,0,"#fba832");
          oval(x-22,y-26,12,5,-.62,paper);
        }
      }else if(i===3){
        oval(132,269,54,62,0,"#326b85");
        oval(132,269,45,57,0,paper);
        g.fillStyle=paper;g.fillRect(104,184,56,81);
        oval(132,184,36,7,0,"#79b0b8");
        for(let n=0;n<3;n++)oval(132,254+15*n,46,5,0,ink);
      }else if(i===5){
        for(let j=0;j<3;j++){
          const cy=194+j*54;
          oval(146,cy,73,21,0,paper);oval(136,cy-7,56,12,0,"#6999a0");
          oval(95,cy-2,6,6,0,ink);
          g.fillStyle=paper;g.beginPath();g.moveTo(196,cy);
          g.lineTo(246,cy-19);g.lineTo(246,cy+19);g.fill();
        }
      }else{
        g.fillStyle=paper;g.beginPath();g.moveTo(142,166);g.lineTo(72,286);g.lineTo(142,286);g.fill();
        g.beginPath();g.moveTo(151,182);g.lineTo(200,286);g.lineTo(151,286);g.fill();
        oval(140,300,78,10,0,sun);
      }
      g.restore();
      text(main,423,61,ink,"italic serif");text(foot,467,21,ink);
      g.restore();
    }
    g.restore();
    for(let i=0;i<24000;i++){
      g.fillStyle=i%3?"#85583123":"#fff1ce49";g.fillRect(w*r(),h*r(),.7+r()*2,1+r());
    }
  }

  // A shallow, framed local print on the closed side of a straight stair.
  // Slice the paper and rails at the same planes as the destructible steps.
  function stairReturn(room,trade){
    if(!room.edge||room.routes[0]?.length!==2)return;
    const side=(room.edge[0]==="+"?"-":"+")+room.edge[1];
    const steps=room.parts.filter(p=>p.role==="step"&&p.y0===0&&p.h>=1.81)
      .map(p=>({p,f:facesOf(p).find(f=>f.id===side)}));
    if(!steps.length)return;
    const center=f=>f.cx*f.tx+f.cz*f.tz;
    const lo=Math.min(...steps.map(({f})=>center(f)-f.W/2));
    const hi=Math.max(...steps.map(({f})=>center(f)+f.W/2));
    // In the cellars the space behind this wall stores wine. A recessed
    // pair of boarded access doors occupies the tall end of the return.
    // Other trades keep their framed lithograph or leave the stone exposed.
    const cellar=trade===0||trade===1||trade===3;
    const width=Math.min(cellar?1.27:.939,hi-lo-.106);
    if(width<.68||!cellar&&room.id%2===0)return;
    const height=cellar?1.262:width*4/3,mid=(lo+hi)/2,y=cellar?.818:.89;
    if(cellar)vellaraOak();
    else oasisWaterSkin("vellaraTrades",2048,1368,tradePrints,.85,0);
    for(const {p,f} of steps)FerroOwners.withId(p.i+1,()=>{
      const u=mid-center(f),a=Math.max(-width/2,-f.W/2-u),b=Math.min(width/2,f.W/2-u);
      if(b-a<.0001)return;
      const span=b-a,x=u+(a+b)/2;
      if(cellar){
        const casing=trade===0?"#e2b198":trade===3?"#c1d0c7":"#efc897";
        const timber="vellaraOak",metal="metal",scale="#493e35",rub="#96816a";
        const strip=(mat,cx,cy,w,h,out,d,c)=>{
          const left=Math.max(a,cx-w*.5),right=Math.min(b,cx+w*.5);
          if(right-left<.0001)return;
          const middle=(left+right)*.5;
          if(mat!==timber){
            fbox(mat,f,u+middle,y+cy,out,right-left,h,d,c,{tu:.64,tv:1.47});
            return;
          }
          // Ease the edges of the board, never the internal riser cut.
          // Take the grain from the full plank in either orientation.
          const g=new THREE.BoxGeometry(right-left,h,d,3,3,1);
          const {position:p,uv,normal}=g.attributes,shade=g.userData.roomRadiance=[];
          const seed=hash3(cx,cy,room.id,33),vertical=h>w;
          const ease=(v,size)=>Math.abs(v)<size*.4?Math.sign(v)*(size*.5-Math.min(.004,size*.25)):v;
          for(let i=0;i<p.count;i++){
            const px=ease(p.getX(i),right-left),py=ease(p.getY(i),h),z=p.getZ(i);
            const cross=middle+px-cx;
            const edge=w*.5-Math.abs(cross)<.00001||h*.5-Math.abs(py)<.00001;
            p.setXYZ(i,px,py,edge&&z>0?z-.002:z);
            const vx=normal.getX(i)?z:cross,vy=normal.getY(i)?z:py;
            uv.setXY(i,seed+(vertical?vy:vx)/2.6,seed*3+(vertical?vx:vy)/2.4);
            const light=z<0?.41:edge?.99:.89+.14*py;
            shade.push(light,light*.98,light*.94);
          }
          g.computeVertexNormals();
          fput(mat,g,f,u+middle,y+cy,out,c);
        };
        const owns=cx=>cx>=a&&cx<b;
        const fit=(g,cx,cy,d,c,o)=>fput(metal,g,f,u+cx,y+cy,d,c,o);
        const rivet=(cx,cy,d)=>fit(new THREE.SphereGeometry(.007,8,3,0,2*Math.PI,0,Math.PI/2),
          cx,cy,d-.0006,rub,{rx:Math.PI/2,sy:.61});
        strip("wood",0,0,width,height,.008,.013,"#38261b");
        const lane=width*.5-.104;
        for(const sign of [-1,1]){
          const jamb=sign*(width*.5-.04);
          strip("vellaraStone",jamb,0,.08,height,.022,.039,ivory);
          strip(timber,sign*.023,0,.042,height-.087,.022,.025,"#dca983");
          for(let j=0;j<4;j++){
            const t=hash3(room.id,j,sign,42);
            strip(timber,sign*(.044+lane*(j+.5)/4),0,lane*.25-.006,height-.131,
              .017,.018,mixHex(casing,"#fff3d9",t*.74));
          }
          for(const sy of [-1,1]){
            if(sign<0)strip(timber,0,sy*(height*.5-.041),width-.136,.082,.027,.026,casing);
            // Wrought straps cross the cut. The knuckles and spear ends
            // each sit entirely on one of the two adjoining risers.
            const hinge=sign*(width*.5-.086),h=sy*.412,tip=hinge-sign*.251;
            strip(metal,hinge-sign*.123,h,.246,.031,.030,.009,scale);
            strip(metal,hinge-sign*.123,h+.013,.243,.002,.035,.002,rub);
            if(owns(hinge)){
              strip(metal,hinge-sign*.021,h,.054,.048,.031,.011,scale);
              fit(new THREE.CylinderGeometry(.006,.006,.105,10),hinge,h,.044,rub);
              for(const j of [-1,0,1]){
                fit(new THREE.CylinderGeometry(.011,.011,j?.023:.042,12),
                  hinge,h+j*.034,.044,j?"#65503e":scale);
                if(j){
                  strip(metal,hinge+sign*.014,h+j*.034,.032,.022,.045,.008,scale);
                  rivet(hinge+sign*.021,h+j*.034,.049);
                }
              }
              rivet(hinge-sign*.031,h,.037);
            }
            const stud=hinge-sign*.132;
            if(owns(stud))rivet(stud,h,.035);
            if(owns(tip)){
              fit(new THREE.BoxGeometry(.037,.037,.011),tip,h,.031,scale,{rz:Math.PI/4});
              rivet(tip,h,.037);
            }
          }
          // A forged staple over the ring. The hand-polished bottom of
          // the drop stands a little proud of the stamped backplate.
          const cx=sign*(width===1.27?.104:.108);
          if(owns(cx)){
            const outline=[[.003,.049],[.015,.038],[.015,.03],[.029,.016],
              [.029,-.014],[.013,-.029],[.013,-.038],[.003,-.049]];
            const plate=new THREE.BoxGeometry(1,1,.007,3,7,1),v=plate.attributes.position;
            for(let i=0;i<v.count;i++){
              const [w,h]=outline[Math.round(7*(.5-v.getY(i)))],x=v.getX(i),z=v.getZ(i);
              const edge=Math.abs(x)>.4;
              v.setXYZ(i,Math.sign(x)*(edge?w:w-.002),h,edge&&z>0?z-.0015:z);
            }
            plate.computeVertexNormals();
            fit(plate,cx,0,.0295,scale);
            for(const s of [-1,1])rivet(cx,s*.035,.033);
            function bend(points,closed){
              const curve=new THREE.CatmullRomCurve3(points.map(p=>new THREE.Vector3(...p)),closed);
              return new THREE.TubeGeometry(curve,closed?24:10,.0055,7,closed);
            }
            fit(bend([[0,.023,.03],[0,.019,.049],[0,.006,.05],[0,-.001,.03]],false),cx,0,0,rub);
            const ring=bend([[0,.011,.04],[.023,.005,.042],[.034,-.027,.045],[.026,-.053,.047],
              [0,-.064,.047],[-.026,-.053,.047],[-.034,-.027,.045],[-.023,.005,.042]],true);
            const p=ring.attributes.position,gain=ring.userData.hearthLight=[];
            for(let i=0;i<p.count;i++)gain.push(.74+11*Math.max(0,-p.getY(i)));
            fit(ring,cx,0,0,"#bb8746");
          }
        }
        return;
      }
      const panel=new THREE.PlaneGeometry(span,height);
      const uv=panel.attributes.uv;
      for(let i=0;i<uv.count;i++){
        const s=.5+(a+uv.getX(i)*span)/width,t=uv.getY(i);
        uv.setXY(i,(trade%4+.008+.984*s)/4,(1-(trade>>2)+.008+.984*t)/2);
      }
      fput("vellaraTrades",panel,f,x,y,.008,"#fffae9");
      for(const sign of [-1,1]){
        fbox("valeTimber",f,x,y+sign*(height/2-.021),.014,span,.042,.027,walnut);
        fbox("metal",f,x,y+sign*(height/2-.042),.022,span,.007,.015,brass);
        if(sign<0?a>-width/2:b<width/2)continue;
        const end=u+sign*(width/2-.021);
        fbox("valeTimber",f,end,y,.014,.042,height-.084,.027,walnut);
        fbox("metal",f,end-sign*.021,y,.022,.007,height-.09,.015,brass);
      }
    });
  }

  // Align the beams with the stair opening. Each length is split at an
  // actual slab boundary, so a broken floor cannot leave the joist in place.
  function rafters(room,storey,tint){
    const plan=vellaraRafterPlan(room,storey);
    if(!plan)return;
    const {b,top,alongX,f,depth,center,clear,rows,slabs,beamH,pendant}=plan;
    // The world-space plank overlay on the stock wood would cut across
    // the grain. Use the same continuous oak as the shop counters.
    vellaraOak();
    const stain=mixHex(tint,"#fff6ea",.89);
    function joist(row,u,z,w){
      const g=new THREE.BufferGeometry(),pos=[],uv=[],ids=[],rgb=g.userData.roomRadiance=[];
      const h=beamH+.018,seed=room.id*37+storey.level*17+row*3;
      const n=Math.ceil(w/.57),start=u-w*.5;
      const shade=[1.06,.92,1.54,1.35,1.54,.92,1.06,.49];
      const s=beamH+.022;
      const around=[0,beamH,beamH+.008,s,s+.098,s+.112,s+.12,2*s+.098,2*s+.222];
      let previous=0;
      // Unroll the profile, with a separate normal at each arris. The
      // material repeats twice, so divide both coordinates by two. Keep
      // the grain and its relief continuous through the slab cuts.
      for(let k=0;k<=n;k++){
        const a=start+w*k/n,[x,v]=fpoint(f,a,z);
        let sky=0;
        for(const {f:wall,bays} of storey.sides){
          const dx=x-wall.cx,dz=v-wall.cz,t=dx*wall.nx+dz*wall.nz;
          for(const bay of bays){
            const side=dx*wall.tx+dz*wall.tz-bay.u;
            const area=bay.width*(bay.top-bay.bottom)*(bay.door?1:.76);
            sky+=area/(2+side*side*1.6+t*t);
          }
        }
        // Light returned by the floor spreads broadly along the underside.
        // Occlude at the plaster and the bearing. The change of cut at
        // each shoulder exposes a narrow strip of lighter fibres.
        const spill=Math.min(1.35,sky),end=clear*.5-Math.abs(a-center);
        const grain=1+.055*Math.sin(a*3+seed)+.038*Math.sin(a*7-seed);
        const gain=grain*(1-.39*Math.exp(-end*6));
        const cut=.049+.003*Math.sin(a*5+seed);
        const section=[[0,.062],[-beamH,.062],[-h+.011,.0585],[-h,cut],
          [-h,-cut],[-h+.011,-.0585],[-beamH,-.062],[0,-.062]];
        const ring=pos.length/3;
        for(let j=0;j<8;j++){
          const first=ring+2*j,prior=previous+2*j;
          for(let l=0;l<2;l++){
            const [y,d]=section[(j+l)%8];
            const ao=gain*shade[j]*(y===0?.54:1);
            pos.push(a-u,y,d);
            uv.push(a/3.36+(seed*.217)%1,(seed*.138)%1-around[j+l]/2.4);
            rgb.push(ao*(1+.35*spill),ao*(1+.48*spill),ao*(1+.64*spill));
          }
          if(k)ids.push(prior,prior+1,first,first,prior+1,first+1);
        }
        previous=ring;
        if(k!==0&&k!==n)continue;
        // Cap even the internal cuts, as either neighbour can disappear.
        const first=pos.length/3;
        for(const [y,d] of section){
          pos.push(a-u,y,d);
          uv.push(d/2.72,.49+y/3.1);
          rgb.push(.61,.51,.42);
        }
        for(let j=1;j<7;j++)ids.push(first,first+j+(k?0:1),first+j+(k?1:0));
      }
      g.setAttribute("position",new THREE.Float32BufferAttribute(pos,3));
      g.setAttribute("uv",new THREE.Float32BufferAttribute(uv,2));
      g.setIndex(ids);g.computeVertexNormals();
      fput("vellaraOak",g,f,u,top,z,stain);
    }
    for(let i=0;i<rows;i++){
      const z=depth*((i+.5)/rows-.5);
      const lo=center-clear/2,hi=center+clear/2;
      const [x0,z0]=fpoint(f,0,z);
      const seams=[lo,hi];
      for(const p of slabs||[]){
        if(!(alongX?(z0>=p.z0&&z0<=p.z1):(x0>=p.x0&&x0<=p.x1)))continue;
        for(const a of alongX?[p.x0-b.cx,p.x1-b.cx]:[b.cz-p.z1,b.cz-p.z0]){
          if(a>lo+.003&&a<hi-.003)seams.push(a);
        }
      }
      seams.sort((a,b)=>a-b);
      for(let j=1;j<seams.length;j++){
        const w=seams[j]-seams[j-1];
        if(w<.002)continue;
        const u=seams[j]-.5*w;
        const [x,v]=fpoint(f,u,z);
        FerroOwners.withId(FerroOwners.at(x,top+.009,v),()=>{
          joist(i,u,z,w);
          if(w>.814)for(const s of [-1,1]){
            fbox("metal",f,u+s*(w/2-.152),top-beamH*.5-.014,z,.067,beamH+.028,.131,"#544631");
          }
        });
      }
      if(room.id===8&&storey.level===0&&i===1)
        vellaraCellar.marketBundles(plan,z);
      if(i!==pendant?.row)continue;
      const {x,z:v,mount:y,drop}=pendant;
      FerroOwners.withId(FerroOwners.at(x,top+.009,v),()=>{
        const mount=(mat,g,h,c,o)=>fput(mat,g,f,center,y-h,z,c,o);
        mount("metal",stock.cylinder,.034,bronze,{sx:.062,sy:.068,sz:.062});
        mount("metal",stock.cylinder,drop*.5,iron,{sx:.009,sy:drop,sz:.009});
        mount("metal",stock.cylinder,drop,brass,{sx:.047,sy:.081,sz:.047});
        mount("metal",new THREE.CylinderGeometry(.052,.195,.108,16),drop+.08,ivory);
        mount("metal",stock.wheel,drop+.134,bronze,{sx:.193,sy:.193,sz:.193,rx:tau/4});
        mount("lamp",stock.oval,drop+.139,"#ffe3ab",{sx:.161,sy:.042,sz:.161});
      });
    }
  }

  return function vellaraFurnishings(room,S,layout,tables,items,onShelf,merchant=null){
    if(MAPID!==0||!layout)return;
    stock??=kit();
    const trade=VELLARA_PRINTS.findIndex(([key])=>room.name.includes(key));
    if(trade>=0)stairReturn(room,trade);
    const ground=["wine","bakery","market","water","books","market","thread","clock"][trade]||"books";
    const tint=mixHex(S.door,"#795438",.75);
    for(const storey of layout){
      const {sides,level,floor,top}=storey;
      vellaraPatterns(room,storey);
      const rand=rng32(8507*room.id+11331*level);
      const bed=level&&room.parts.find(p=>p.role==="bed"&&p.y0===floor);
      const work=bed?"books":ground==="clock"||!level?ground:
        (ground==="thread"||ground==="market"||ground==="bakery"&&room.id%2?"thread":"books");
      const p=room.parts.find(p=>p.role==="cabinet"&&Math.abs(p.y0-floor)<.001);
      if(p&&!tables?.has(p)){
        const {f,bays}=sides.find(s=>s.f.id===p.face);
        const u=((p.x0+p.x1)*.5-f.cx)*f.tx+((p.z0+p.z1)*.5-f.cz)*f.tz;
        if(!bays.some(d=>Math.abs(u-d.u)<d.width*.5+.91)){
          const slab=work==="market"||work==="bakery"||work==="water";
          FerroOwners.withId(p.i+1,()=>bed?vellaraDresser(f,u,p.h,room.id):
            fittings(f,u,p.h+(slab?.018:0),rand).counter(work,room.id,level));
        }
      }
      const bays=wallSpace(storey);
      if(room.id===15&&!level)vellaraBookseller.display(room,storey,bays,fittings);
      const ok=(p&&bays.find(b=>b.f.id===p.face&&b.w>1.05&&
        Math.abs(b.u-((p.x0+p.x1)*.5-b.f.cx)*b.f.tx-((p.z0+p.z1)*.5-b.f.cz)*b.f.tz)<1.25));
      const primary=ok||bays[0];
      const secondary=bays.find(b=>b!==primary&&b.f!==primary.f&&b.w>1.36);
      const shelves=[];
      function place(slot,accent){
        if(!slot)return;
        const {f,u,w}=slot,[x,z]=fpoint(f,u,-.016);
        FerroOwners.withId(FerroOwners.at(x,floor+1.61,z),()=>{
          if(work==="clock"){
            const width=Math.min(w,1.74);
            fittings(f,u,floor+1.01,rand).clock(width,level,top-floor,room.id===25);
            return;
          }
          const mode=bed?"books":accent?(ground==="wine"?"jar":"books"):
            work==="bakery"?"jar":work==="thread"||work==="books"?work:
            work==="water"||work==="wine"||room.id%2?"bottle":"jar";
          const height=top-floor,above=p&&p.face===f.id;
          const bottom=bed?1.48:above?(work==="thread"?1.68:1.433):mode==="thread"?1.409:1.027;
          const step=shelfHeight[mode];
          const n=Math.min(accent?1:!level&&ground==="wine"?3:2,Math.floor((height-bottom-.224)/step));
          if(n<1)return;
          const width=Math.min(w,accent?1.024:ground==="wine"?2.08:1.52);
          shelves.push({f,u,w:width});
          const bakeware=work==="bakery"&&room.id===11&&!level&&accent&&f.id==="+z"&&
            width>=1.01&&bottom+step*n+.72<=height;
          const wine=work==="wine";
          const finishedTop=!level&&accent&&width===1.024&&
            onShelf?.(room.id,f,u,floor+bottom+step*n+(wine?.124:.047));
          fittings(f,u,floor+bottom,rand).shelves(width,mode,n,bakeware,finishedTop&&!wine,level?null:merchant);
          if(above&&!tables?.has(p)&&!level&&(work==="market"||work==="bakery"||work==="water"))
            vellaraBench.underShelf(f,u,width,bottom,p,work);
          if(wine)vellaraCellar.casework(f,u,floor+bottom,width,mode,step,n,finishedTop,merchant);
          if(merchant&&!level&&!accent&&mode==="bottle"&&(wine||work==="water"))
            vellaraBench.showcase(f,u,floor+bottom,width,step,n,wine);
        });
      }
      place(primary,false);
      if(!bed&&work!=="clock"&&room.box.w*room.box.d>=36)place(secondary,true);
      if(!level&&work==="thread"&&p&&!tables?.has(p))
        vellaraPatternWall(room,storey,p,bays,shelves);
      // East Bakers’ Row only. Require the reserved bay above the flour,
      // clear of the shop shelves, jamb, stair approach and any wall split.
      if(room.id===11&&!level&&work==="bakery"&&items){
        const sacks=items.find(p=>!p.level&&p.type==="flour");
        const width=.68;
        const slot=sacks&&bays.find(b=>{
          if(b.f.id!==sacks.f.id||b===primary||b===secondary||b.w<width+.04)return false;
          const span=b.f.nx?sacks.z1-sacks.z0:sacks.x1-sacks.x0;
          return Math.abs(b.u-sacks.u)+width/2<=span/2;
        });
        if(slot){
          const {f,u}=slot,y=floor+1.405;
          vellaraWallStrip(room,f,y,u-width/2,u+width/2,(a,b)=>{
            if(b-a>=width-.00001)fittings(f,u,y,rand).shelves(width,"bread",1);
          });
        }
      }
      if(work==="wine"){
        vellaraCellar.dress(room,storey,bays,primary,secondary,p);
        if(merchant&&!level)vellaraCantina(room,storey,merchant);
      }
      const used=shelves.slice();
      if(level===1&&items){
        const site=vellaraRailSite(room,storey,bays,shelves,items);
        if(site)used.push({f:site.f,u:site.u,w:1.18});
        if(site)FerroOwners.withId(site.wall.i+1,()=>
          vellaraCoatRail(site.f,site.u,floor,room.id*1609));
      }
      if(bed){
        const covered=vellaraWallpaper(room,storey,used);
        const mark=vellaraLimewash.pictureMark(room,storey,covered,used);
        vellaraLandingArt(room,storey,covered,used,mark);
      }
      rafters(room,storey,tint);
    }
  };
})();
