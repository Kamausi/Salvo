// Ferro Yard. The raised roll curtain ends at the structural lintel.
// Wide openings retain side guides and gathered weather curtains.
function ferroShedOpenings(room,f,S){
  const p=TERMINAL,doors=room.doors.filter(d=>d.face===f.id);
  const strip=(a,b)=>{
    if(b<=a)return;
    fbox("precast",f,(a+b)/2,.449,.015,b-a,.894,.064,"#b4aca1",{tu:2.85});
    fbox("metal",f,(a+b)/2,.906,.024,b-a,.058,.063,S.trim);
  };
  const a=f.W/2+.023;
  if(!doors.length)strip(-a,a);
  for(const d of doors){
    const r=d.width/2, bay=d.width>2;
    strip(-a,d.u-r);strip(d.u+r,a);
    const height=d.height;
    for(const s of [-1,1]){
      const jamb=bay?.427:.112;
      fbox("metal",f,d.u+s*(r+jamb/2),height/2,.028,jamb,height,.074,p.edge);
      fbox("metal",f,d.u+s*(r+.045),height/2,.031,.086,height,.184,p.zinc);
      for(let i=0;i<4;i++)fput("metal",new THREE.CylinderGeometry(.015,.015,.028,6),
        f,d.u+s*(r+.045),.21+i*(height-.4)/3,.126,p.edge,{rx:Math.PI/2});
      if(!bay)continue;
      fbox("metal",f,d.u+s*(r+.214),height-.026,.199,.469,.05,.041,p.zinc);
      for(let i=0;i<4;i++)fput("metal",new THREE.TorusGeometry(.032,.007,5,10),f,
        d.u+s*(r+.032+.116*i),height-.05,.2,p.brass,{ry:Math.PI/2});
      const at=u=>{
        const [x,z]=fpoint(f,d.u+s*(r+u),.183);
        return [x,height-.073,z];
      };
      const hook=at(.19),bid=FerroOwners.at(hook[0],hook[1],hook[2]);
      SalvoCloth.panel({a:at(-.021),b:at(.401),material:ferroOilcloth(),partId:bid?bid-1:undefined,
        length:height-.173,seed:room.id*271+12*f.nx+18*f.nz+s,wind:.42,
        floor:.055,pleat:.054,sag:.023,cols:10,rows:15});
    }
    if(!bay){
      fbox("metal",f,d.u,height+.061,.081,d.width+.235,.122,.163,p.edge);
      fbox("metal",f,d.u,height+.204,.254,d.width+.448,.096,.62,p.zinc);
      yardLamp(f,d.u,height+.519);
      terminalCallBox(f,d.u+r+.375,2.241);
    }
  }
  for(const d of room.windows){
    if(d.face!==f.id)continue;
    const {u,width:w,bottom,top}=d,y=(top+bottom)*.5,h=top-bottom;
    const n=Math.round(w/.817);
    for(let j=0;j<n;j++){
      FerroOwners.withId(d.i+1,()=>ferroCasement(f,u+w*((j+.5)/n-.5),y,w/n-.023,h,-.083));
      if(j)fbox("ferroMullion",f,u+w*(j/n-.5),y,-.076,.049,h,.141,p.edge);
    }
    for(const s of [-1,1]){
      fbox("metal",f,u+s*w*.5,y,-.064,.077,h+.125,.215,p.edge);
      fbox("metal",f,u,y+s*h/2,-.061,w+.155,.089,.237,p.edge);
    }
    fbox("metal",f,u,bottom-.081,.059,w+.235,.048,.23,p.zinc,{rx:.09});
  }
}

function ferroOilcloth(){
  if(MAT.ferroCanvas)return MAT.ferroCanvas;
  const map=canvasTex(256,512,(g,w,h)=>{
    const r=rng32(515),im=g.createImageData(w,h);
    for(let i=0;i<w*h;i++){
      const x=i%w,y=i/w|0;
      const wear=12*Math.cos(x*.104+.5*Math.sin(.043*y))+8*Math.sin(x*.164);
      const hem=(x<8||x>w-9||y<11||y>h-22);
      const thread=(x===6||x===249||y===8||y===h-19)&&((x+y)%4!==0);
      const f=wear+12*(r()-.5)-.097*Math.max(0,y-340)+(x&1?1:-1)*(y&1?4:2)
        +(thread?56:hem?-14:0);
      im.data.set([52+f,72+f,92+f,255],i*4);
    }
    g.putImageData(im,0,0);
    g.fillStyle="#e3dabe66";
    g.font="bold 17px monospace";g.fillText("FY  03",171,h-39);
  });
  const m=std({map,roughness:.56,metalness:.042,side:THREE.DoubleSide});
  SHARED_MATS.add(m);SHARED_TEX.add(map);
  return MAT.ferroCanvas=m;
}

// Assemble the raking rail from the actual walking checkpoints. Return
// stairs share the centre spine and leave the entire turn unobstructed.
function ferroHandrails(room){
  const {routes}=room,paint="#da9c3e";
  for(const path of routes){
    for(let i=1;i<path.length;i++){
      const a=path[i-1],b=path[i];
      if(a.y===b.y)continue;
      const alongX=Math.abs(b.x-a.x)>.1;
      const start=a.y,end=b.y;
      const treads=room.parts.filter(p=>p.role==="step"&&p.h>start&&p.h<end);
      if(!treads.length)continue;
      const bottom=treads[0],top=treads.at(-1);
      const axis=alongX?"x":"z",cross=alongX?"z":"x";
      const sign=Math.sign(b[axis]-a[axis]);
      const v=bottom[cross+"0"]+.049;
      const edges=path.length===2?[v,bottom[cross+"1"]-.049]:
        [(room.edge[0]==="+")!==(i===1)?bottom[cross+"1"]-.049:v];
      const A=bottom[axis+(sign>0?"0":"1")],B=top[axis+(sign>0?"1":"0")];
      const n=room.roof?treads.length:1;
      // The return stair has open risers. Tie each step into two sloping
      // steel channels instead of leaving the individual treads floating.
      if(path.length>2){
        const length=Math.hypot(B-A,end-bottom.h);
        const angle=Math.atan2(-(end-bottom.h)*sign,Math.abs(B-A));
        for(let j=0;j<n;j++)FerroOwners.withId(treads[j].i+1,()=>{
          const t=(j+.5)/n;
          for(const side of [bottom.x0+.078,bottom.x1-.078]){
            box("metal",.071,.133,length/n+(n===1?.064:0),side,bottom.h+(end-bottom.h)*t-.184,
              A+(B-A)*t,"#545652",{rx:angle});
          }
        });
      }
      for(const rail of edges){
        const at=(t,off)=>{
          const u=A+(B-A)*t,y=bottom.h+(end-bottom.h)*t+off;
          return new THREE.Vector3(alongX?u:rail,y,alongX?rail:u);
        };
        for(let j=0;j<n;j++)FerroOwners.withId(treads[j].i+1,()=>{
          for(const h of [.482,.948])seg("metal",at(j/n,h),at((j+1)/n,h),h>.5?.047:.03,paint);
        });
        const count=Math.ceil(Math.abs(B-A)/1.05);
        for(let j=0;j<=count;j++){
          const t=j/count,m=at(t,.376);
          FerroOwners.withId(treads[Math.min(n-1,Math.floor(t*n))].i+1,()=>{
            box("metal",.044,1.16,.044,m.x,m.y,m.z,paint);
            box("metal",.079,.11,.079,m.x,m.y-.374,m.z,"#3e3f3c");
          });
        }
      }
    }
  }
}

// Rounded strips of light from the suspended fluorescents. Use the same
// falloff at build time and when disconnecting a ceiling panel.
function ferroLampPool(x,z,office,lights){
  let light=0;
  for(const l of lights){
    const rx=Math.max(0,Math.abs(x-l.x)-.46),rz=z-l.z;
    const q=(rx*rx+rz*rz)*(office?.77:.46);
    light+=1.34/((1+q)*(1+q*.32));
  }
  return light;
}
function ferroDeckGain(channel,light){
  return channel===0?1.44+light*1.42:channel===1?1.37+light:1.26+light*.52;
}

// The slab batch survives match restarts and replay seeks. Index contiguous
// storeys once per geometry, including the half-landings between floors.
// Keep the original contact shading and the contributions of surviving lamps.
const ferroDeckLighting=(()=>{
  const batches=new WeakMap();
  return function(group,rooms){
    const deck=group.children.find(m=>m.material===MAT.ferroDeck);
    if(!deck)return ()=>{};
    const {position:p,color}=deck.geometry.attributes;
    let runs=batches.get(color);
    if(!runs){
      deck.geometry.setAttribute("deckDust",new THREE.BufferAttribute(new Uint8Array(p.count),1,true));
      runs=[];
      for(const room of rooms.values()){
        const {x0,x1,z0,z1}=room.box,fixtures=ferroRoomLights(room);
        const inside=i=>p.getX(i)>=x0&&p.getX(i)<=x1&&p.getZ(i)>=z0&&p.getZ(i)<=z1;
        for(let i=0;i<p.count;){
          if(!inside(i)){i++;continue;}
          const start=i,h=p.getY(i);
          do{i++;}while(i<p.count&&p.getY(i)===h&&inside(i));
          const lights=fixtures.filter(l=>l.y>h+1&&l.y<h+4.45);
          if(lights.length)runs.push({start,end:i,lights,office:room.levels.length===3,off:0});
        }
      }
      batches.set(color,runs);
    }
    const dust=deck.geometry.attributes.deckDust;
    function update(removed){
      let dirty=false;
      for(const run of runs){
        const {lights,start,end,office}=run;
        // Loss is monotonic until the next fresh simulation.
        let off=0;
        if(removed)for(const l of lights)if(removed.has(l.owner))off++;
        if(off===run.off)continue;
        run.off=off;
        dirty=true;
        const a=color.array;
        if(!off){a.set(run.intact,3*start);dust.array.fill(0,start,end);continue;}
        const intact=run.intact??=a.slice(3*start,3*end);
        const live=lights.filter(l=>!removed.has(l.owner));
        for(let i=start;i<end;i++){
          const x=p.getX(i),z=p.getZ(i),j=3*i,k=3*(i-start);
          const old=ferroLampPool(x,z,office,lights),now=ferroLampPool(x,z,office,live);
          for(let c=0;c<3;c++)a[j+c]=intact[k+c]*ferroDeckGain(c,now)/ferroDeckGain(c,old);
          // The falling fixture bays dust the sealant below them. Blend
          // overlapping footprints so adjoining intact bays keep their gloss.
          dust.array[i]=Math.round(255*(1-now/old));
        }
      }
      if(dirty)color.needsUpdate=dust.needsUpdate=true;
    }
    update();
    return update;
  };
})();

// Interior slabs share the apron scan but have their own dry, sealed finish.
// Vertex lighting supplies the short-range falloff around feet, furniture,
// thresholds and lamp pools that the much wider probe grid cannot resolve.
function ferroInteriorSlab(room,base){
  if(!MAT.ferroDeck){
    const {map,normalMap}=MAT.workingApron;
    const m=std({map,normalMap,roughness:.61,normalScale:new THREE.Vector2(.39,.39)});
    m.color.setRGB(1.12,1.37,1.57);
    m.userData.paving=true; // sheltered from the outdoor water film
    // A dust-covered slab no longer reflects a bright patch of sunset.
    // Loose fracture skins and legacy decks have no accumulation channel.
    m.defaultAttributeValues={deckDust:[0]};
    const compile=m.onBeforeCompile,key=m.customProgramCacheKey;
    m.customProgramCacheKey=()=>key.call(m)+"|ferro-deck";
    m.onBeforeCompile=(sh,r)=>{
      compile.call(m,sh,r);
      sh.vertexShader="attribute float deckDust;\nvarying float vDeckDust;\n"+
        sh.vertexShader.replace("#include <color_vertex>","#include <color_vertex>\n vDeckDust=deckDust;");
      sh.fragmentShader="varying float vDeckDust;\n"+sh.fragmentShader.replace(
        "#include <roughnessmap_fragment>",
        "#include <roughnessmap_fragment>\n roughnessFactor=mix(roughnessFactor,1.,vDeckDust);");
    };
    SHARED_MATS.add(m);
    MAT.ferroDeck=m;
  }
  if(!BK.ferroDeck)BK.ferroDeck=new Batch();
  const b=room.box,t=room.thickness;
  const {x0,x1,z0,z1,h}=base??{x0:b.x0+t,x1:b.x1-t,z0:b.z0+t,z1:b.z1-t,h:.016};
  const W=x1-x0,D=z1-z0,dx=(x1+x0)/2,dz=(z1+z0)/2;
  const g=new THREE.PlaneGeometry(W,D,Math.ceil(W/.142),Math.ceil(D/.142)).rotateX(-Math.PI/2);
  const {position:p,uv}=g.attributes;
  const color=g.userData.roomRadiance=new Float32Array(p.count*3);
  const lights=ferroRoomLights(room).filter(l=>l.y>h+1&&l.y<h+4.45);
  const occluders=room.parts.filter(piece=>piece.y0<h+.022 && piece.h>h+.09);
  const office=room.levels.length===3;
  for(let i=0;i<p.count;i++){
    const x=p.getX(i)+dx,z=p.getZ(i)+dz;
    uv.setXY(i,x/3.28,-z/3.28);
    let d=1;
    for(const o of occluders){
      const sx=Math.max(o.x0-x,x-o.x1,0),sz=Math.max(o.z0-z,z-o.z1,0);
      d=Math.min(d,sx*sx+sz*sz);
    }
    const light=ferroLampPool(x,z,office,lights);
    const shade=(1-.42*Math.exp(-d*8)-.36*Math.exp(-d*125));
    for(let c=0;c<3;c++)color[3*i+c]=shade*ferroDeckGain(c,light);
  }
  put("ferroDeck",g,dx,h,dz,"#f4e9d5");
  if(office||base)return;
  // Worn fork-truck lanes enter at the existing loading bay and stop
  // before the cross aisle. Mark only the slab, never the breakable cargo.
  freightMaterial("ferroSafety",128,512,(ctx,w,h)=>{
    const rand=rng32(348);
    ctx.fillStyle="#daa44e";ctx.fillRect(0,0,w,h);
    for(let i=0;i<4200;i++){
      const x=rand()*w,y=rand()*h;
      const edge=x<13||x>w-13;
      ctx.fillStyle=rand()<.83?"#4d4b44a8":"#ece0b79b";
      ctx.fillRect(x,y,rand()*(edge?9:4),rand()*(edge?17:7));
    }
  },.13,.09,.68);
  for(const door of room.doors){
    if(door.width<2.5)continue;
    const f=facesOf(b).find(f=>f.id===door.face);
    for(const side of [-1,1]){
      const len=(f.nx?W:D)*.358;
      const [x,z]=fpoint(f,door.u+side*(door.width*.5-.206),-t-len/2);
      const line=new THREE.PlaneGeometry(f.nx?len:.08,f.nx?.08:len).rotateX(-Math.PI/2);
      const u=line.attributes.uv;
      for(let i=0;i<u.count;i++)u.setXY(i,f.nx?u.getY(i):u.getX(i),(f.nx?u.getX(i):u.getY(i))*7);
      put("ferroSafety",line,x,h+.003,z,"#eadcbe");
    }
  }
}

function buildFerroRoom(room,S){
  const {box:b,thickness:t,ceiling,levels,id}=room;
  terminalCasementMaterials();
  packingMaterials();
  const office=levels.length===3;
  for(const tile of room.roofs??[{...b,y0:ceiling}]) {
    const {x0,x1,z0,z1,h,y0}=tile;
    FerroOwners.withId(tile.i+1,()=>box("precast",x1-x0,h-y0,z1-z0,
      (x0+x1)/2,(y0+h)/2,(z0+z1)/2,"#c0b9ad",{tu:2.66}));
  }
  ferroInteriorSlab(room);
  for(const p of room.parts)FerroOwners.withId(p.i+1,()=>{
    const {role,y0,h,x0,x1,z0,z1}=p;
    const w=x1-x0,d=z1-z0,H=h-y0,x=(x1+x0)/2,z=(z1+z0)/2,y=(h+y0)*.5;
    if(role==="wall"){
      if(!office)box("ferroSkin",w,H,d,x,y,z,S.wall,{tu:2,segH:Math.ceil(H/.75)});
    }else if(role==="step"){
      const height=.052;
      box(office?"precast":"metal",w,H-height,d,x,y-height/2,z,office?"#ccc7bc":"#565450",{tu:1.78});
      box("metal",w,height,d,x,h-height/2,z,"#686a68");
      const lower=levels[levels.findIndex(e=>e>h)-1];
      const reverse=room.reverse!== (office && h>lower+1.5);
      box("metal",w,.039,.043,x,h-.018,z+(reverse?1:-1)*(d/2-.018),"#dfad4b");
    }else if(role==="divider"){
      box("precast",w,H,d,x,y,z,TERMINAL.concrete,{tu:2.1});
    }else if(role==="landing"||role==="floor"){
      box("precast",w,H-.015,d,x,y-.0075,z,"#c8bcac",{tu:3.23});
      ferroInteriorSlab(room,p);
    }else if(role==="rail"){
      box("ferroSkin",w,H,d,x,y,z,"#6e756d",{tu:1.35});
      for(const y of [h-.06,y0+.06])box("metal",w+.026,.115,d,x,y,z,"#dd9d37");
    }else if(role==="dispatch")ferroDispatchDesk(room,p);
    else if(role==="records")ferroRecordsCabinet(room,p);
    else if(role==="service")ferroLineStation(room,p);
    else if(role==="cart"||role==="switchgear")ferroFixture(p);
    else if(role==="rack"||role==="pallet")ferroStores(room,p);
  });
  ferroHandrails(room);
  ferroRoomFinish(room);
}

// Timber skids, stamped packing slips and folded cartons. These fill the
// rack and pallet colliders defined in yardEquipment. Keep all strapping
// inside their bounds so a turn down the aisle stays predictable.
function ferroStores(room,p){
  const rack=p.role==="rack",w=p.x1-p.x0,d=p.z1-p.z0,H=p.h-p.y0;
  const x=(p.x0+p.x1)*.5,z=(p.z0+p.z1)*.5;
  const r=rng32(p.i*3087+room.id*19);
  const oak="#d1b489",paint="#985733",iron=TERMINAL.edge;
  const block=(m,a,h,b,W,t,D,c)=>box(m,W,t,D,x+a,p.y0+h,z+b,c,{tu:1.15});
  function parcel(a,y,b,W,t,D){
    const c=["#c9a373","#b59a78","#dcbb8a","#bf9972","#b19b80"][r()*5|0];
    const belt=r()<.42?"#42515a":"#b19976";
    block("ply",a,y+t*.5,b,W,t-.017,D,c);
    block("ply",a,y+t-.047,b,W+.008,.074,D+.008,c);
    for(const shift of [-.294,.294]){
      block("plain",a+W*shift,y+t*.5,b,.026,t-.008,D+.012,belt);
      block("plain",a,y+t-.005,b+D*shift,W+.012,.008,.03,belt);
    }
    const nx=p.face.endsWith("x")?1:0,sign=p.face[0]==="+"?1:-1;
    const sf=face("label",x+a+nx*sign*(W/2+.008),z+b+(1-nx)*sign*(D/2+.008),nx*sign,(1-nx)*sign,W);
    fput("docket",new THREE.PlaneGeometry(.178,.089),sf,0,p.y0+y+t*.58,0,"#e1dcca",{rz:(r()-.5)*.22});
  }
  if(!rack){
    for(const j of [-1,0,1])for(const k of [-1,0,1])
      block("ply",j*(w/2-.103),.06,k*(d/2-.111),.19,.12,.19,oak);
    for(let i=0;i<8;i++)
      block("planks",0,.134,d*((i+.5)/8-.5),w,.045,d/8-.013,oak);
    const n=H>1.3?3:2,step=(H-.164)/n;
    for(let k=0;k<n;k++)for(const s of [-1,1])for(const j of [-1,1])
      parcel(s*w*.25,.164+k*step,j*d*.25,w*.5-.05,step,d*.5-.041);
    return;
  }
  for(let j=-1;j<=1;j++)for(const side of [-1,1]){
    const ax=side*(w/2-.071),az=j*(d/2-.065);
    block("metal",ax,H*.5,az,.087,H,.104,iron);
    block("metal",ax,.083,az,.137,.166,.13,"#be8739");
    if(j)for(const s of [-1,1])
      seg("metal",new THREE.Vector3(x-w*.47,p.y0+1.3+s*1.14,z+az),
        new THREE.Vector3(x+w*.47,p.y0+1.3-s*1.14,z+az),.031,iron);
  }
  for(let k=0;k<4;k++){
    const y=.13+k*.627;
    block("planks",0,y,0,w-.114,.053,d-.146,oak);
    for(const side of [-1,1])block("metal",side*(w/2-.078),y,0,.104,.115,d-.036,paint);
    for(let j=0;j<6;j++){
      if(k===3&&r()<.32)continue;
      const t=.332+.156*r();
      parcel(0,y+.038,(j-2.5)*.534,w-.307,t,.474);
    }
  }
}

// Each blind bay ends in a packing station. The cabinet, accessory racks
// and equipment stay within a single bank against the original rear wall.
function ferroLineStation(room,p){
  const {part,mesh,pull,page,top,w,d,h,r}=dispatchKit(p);
  const steel=TERMINAL.edge, zinc=TERMINAL.zinc,iron="#252828";
  const paint=room.id<6?"#326563":"#994e33";
  const coal="#333438", straw="#d3a464", hinge="#86857a";
  const plate=(...args)=>part("metal",...args);
  const end=w/2,front=d/2,back=-front;
  const cupboard=(x,index)=>{
    const v=.697,deep=front-.041;
    plate(x,h/2,-.027,v,h-.032,d-.068,steel);
    plate(x,.081,0,v-.043,.156,d-.091,iron);
    plate(x,h/2+.062,deep,v-.015,h-.155,.037,paint);
    for(const y of [.234,2.09]){
      for(let j=0;j<5;j++){
        plate(x,y-j*.027,deep+.019,.423,.014,.005,iron);
        plate(x,y+.007-j*.027,deep+.025,.432,.011,.014,hinge,{rx:.32});
      }
      plate(x-v*.49+.017,y-.05,deep+.029,.024,.101,.014,hinge);
    }
    plate(x+.249,1.22,deep+.024,.068,.177,.022,steel);
    plate(x+.243,1.234,deep+.034,.019,.131,.013,zinc);
    plate(x,1.79,deep+.023,.261,.082,.011,hinge);
    page(x,1.79,deep+.031,.226,.057,[512+256*(index%2),352+Math.floor(index/2)*60,256,60]);
  };
  for(let i=0;i<2;i++)cupboard(-end+.359+i*.704,room.id-4+i);
  const a=-end+1.426,W=end-a,x=a+W*.5;
  // Bench front and the overhanging worn worktop.
  plate(x,.449,-.018,W-.017,.866,d-.072,steel);
  for(let i=0;i<4;i++){
    const u=a+W*(i+.5)/4;
    for(let j=0;j<3;j++){
      plate(u,.221+.248*j,front-.069,W/4-.014,.236,.063,i%2?paint:"#596368");
      pull(u,.254+.248*j,front-.037,i*3+j);
    }
  }
  part("planks",x,.914,0,W,.072,d,"#b39372",{tu:.945});
  top(x,.951,0,W,d,"#bf9d72","planks",x+.218);
  plate(x,.916,front-.006,W,.016,.012,hinge);
  // Lipped shelf bins, two secured coils of line and a posted tally.
  plate(x,1.617,back+.044,W,1.334,.08,steel);
  part("ply",x,1.616,back+.09,W-.05,1.284,.024,"#bca47d",{tu:.762});
  for(let j=0;j<2;j++){
    const u=a+.484,z=back+.213,y=1.24+j*.418;
    plate(u,y-.023,z,.876,.046,.309,steel);
    for(let k=0;k<3;k++){
      const c= k===j?"#b86231":"#386577",v=u+.287*(k-1);
      plate(v,y+.116,z-.069,.266,.232,.137,c);
      plate(v,y+.054,z+.069,.268,.108,.14,c);
      for(const s of [-1,1])plate(v+s*.129,y+.125,z,.017,.25,.292,c);
      for(let i=0;i<5;i++)plate(v+(r()-.5)*.165,y+.107+r()*.044,z+.063,.04,.042,.052,iron,{rz:r()});
      page(v,y+.055,z+.14,.146,.038,[512+256*j,352+60*k,256,60]);
    }
  }
  for(let j=0;j<2;j++){
    const u=a+1.254+.569*j,y=1.66-.069*j;
    plate(u,y+.323,back+.182,.058,.066,.242,zinc);
    for(let k=0;k<6;k++){
      const g=new THREE.TorusGeometry(.202+.006*Math.cos(1.62*k),.015,6,26);
      g.scale(1,1.49,1);
      mesh(j?"planks":"plain",g,u+.005*Math.sin(k),y,back+.129+.027*k,j?"#c7b085":"#3a3631",{rz:.032*Math.cos(k)});
    }
    for(const s of [-1,1])plate(u+s*.2,y,back+.2,.045,.041,.198,"#c58741");
  }
  plate(a+2.203,1.528,back+.125,.35,.506,.037,"#514b3f");
  page(a+2.203,1.655,back+.146,.328,.181,[184,532,328,180]);
  page(a+2.203,1.402,back+.146,.319,.163,[512,819,512,205]);
  // Two wooden spools rest on their flanges.
  for(let k=0;k<2;k++){
    const z=front-.15,x=a+1.8+.32*k;
    for(const y of [.966,1.209])
      mesh("ply",new THREE.CylinderGeometry(.131,.131,.028,16),x,y,z,"#b5916c");
    for(let j=0;j<8;j++)
      mesh("plain",new THREE.TorusGeometry(.086,.014,6,20),x,.994+.0265*j,z,k?straw:coal,{rx:Math.PI/2});
    mesh("metal",new THREE.CylinderGeometry(.026,.026,.017,12),x,1.225,z,iron);
  }
  plate(x,h-.044,back+.184,W,.083,.365,paint);
  part("lamp",x,h-.091,back+.299,W-.146,.043,.054,"#ffe1a4");
  for(let i=0;i<=6;i++)plate(a+.079+(W-.158)*i/6,h-.092,back+.299,.022,.049,.059,iron);
}
