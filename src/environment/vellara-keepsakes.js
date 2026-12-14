// A print belongs to one wall. If the backing panel disappears, so must
// the moulding, glass and paper, even on a seam between two wall sections.
function vellaraBacking(room,f,u,y,w,h){
  const [x,z]=fpoint(f,u,0),half=w*.5;
  return room.parts.find(p=>p.role==="wall"&&p.face===f.id&&
    y-h*.5>=p.y0&&y+h*.5<=p.h&&
    (f.nx?z-half>=p.z0&&z+half<=p.z1:x-half>=p.x0&&x+half<=p.x1));
}

function vellaraPrintBatch(album){
  const key=album?"vellaraAlbum":"vellaraLoan";
  if(!MAT[key]){
    const map=loadSurfaceTexture(album?"@@SALVO_ASSET:assets/props/vellara/album.webp@@":
      "@@SALVO_ASSET:assets/props/vellara/loans.webp@@");
    const m=MAT[key]=std({map,roughness:album?.29:.93},{roomLight:album});
    if(!album)vellaraOldPaper(m);
    SHARED_MATS.add(m);
  }
  if(!BK[key])BK[key]=new Batch();
  return key;
}

// Faded ink and dried paste follow the paper, including its torn outline.
// Reuse the sky noise bound by atmosphereSurface. There is no screen-space
// grain or additional paper plane between the print and its backing.
function vellaraOldPaper(m){
  const prior=m.onBeforeCompile,key=m.customProgramCacheKey;
  m.customProgramCacheKey=()=>key.call(m)+"|vellara-paper";
  m.onBeforeCompile=function(sh,renderer){
    prior.call(this,sh,renderer);
    sh.fragmentShader=sh.fragmentShader.replace("#include <map_fragment>",`#include <map_fragment>
      {
        vec2 coord=vMapUv*vec2(2112.,1400.);
        vec2 sheet=coord.x<1056.? (coord-vec2(8.,19.))/vec2(1040.,1362.):
                                 (coord-vec2(1099.,10.))/vec2(970.,1380.);
        vec2 d=min(sheet,1.-sheet);
        vec3 wash=texture2D(uSkyField,coord*.00081).rgb;
        float pulp=texture2D(uSkyField,coord*.011).r;
        float stain=1.-smoothstep(.012,.11,min(d.x,d.y)+.091*(wash.r-.45));
        vec2 fold=abs(sheet-.5+.006*(wash.gb-.5));
        float crease=1.-smoothstep(.0006,.004,min(fold.x,fold.y));
        float scuff=smoothstep(.76,.89,.54*pulp+.46*wash.b+.19*stain);
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.58,.415,.23),
          .038+.4*scuff+.078*crease);
        diffuseColor.rgb*=1.-stain*vec3(.16,.22,.28)+.17*(pulp-.5);
      }`);
  };
}

// Original Vellara album. The recessed glass, cut mount and mitred walnut
// frame have different specular responses and remain legible from the stairs.
function vellaraAlbum(room,storey,run,mid,maxHeight){
  const photos={4:2,5:0,8:1,9:3,10:0,11:1,12:3,13:2,14:2,15:0,18:3,19:2};
  const tile=photos[room.id]??(room.parts.some(p=>p.role==="bed")?room.id%4:undefined);
  if(storey.level!==1||tile===undefined)return false;
  const {f,u}=run;
  const w=Math.min(.92,run.w-.16,maxHeight*1.36),h=w/1.36;
  const panel=vellaraBacking(room,f,u,mid,w+.008,h+.008);
  if(!panel)return false;
  FerroOwners.withId(panel.i+1,()=>{
    const timber=["#875336","#704534","#77503a","#553a2c"][tile];
    fbox("wood",f,u,mid,.011,w,h,.021,timber);
    // One continuous rectangular moulding profile, with separate normals
    // at the mitres. The gilt bead stands slightly proud of the inner lip.
    function rim(inset,depth,inside,lip,mat,color){
      const pos=[],index=[],uv=[];
      for(let i=0;i<4;i++){
        const k=i*4;
        for(const [insetAt,z] of [[inset,depth],[inside,lip]]){
          for(const side of [i,(i+1)%4]){
            const x=side===0||side===3?-1:1,y=side<2?-1:1;
            pos.push((w*.5-insetAt)*x,(h*.5-insetAt)*y,z);
            uv.push((i%2?h:w)*(side===i?0:1),insetAt+.08*i);
          }
        }
        index.push(k,k+1,k+2,k+2,k+1,k+3);
      }
      const g=new THREE.BufferGeometry();
      g.setAttribute("position",new THREE.Float32BufferAttribute(pos,3));
      g.setAttribute("uv",new THREE.Float32BufferAttribute(uv,2));
      g.setIndex(index);g.computeVertexNormals();
      fput(mat,g,f,u,mid,0,color);
    }
    rim(0,.0215,.006,.041,"valeTimber",timber);
    rim(.006,.041,.034,.044,"valeTimber",timber);
    rim(.034,.044,.049,.032,"wood","#8f6341");
    rim(.049,.032,.055,.034,"metal","#e5bd73");
    rim(.055,.034,.06,.024,"metal","#977047");
    fbox("plain",f,u,mid,.022,w-.116,h-.116,.004,"#d9c7a3");
    const width=w-.203,photo=new THREE.PlaneGeometry(width,width/1.5,8,6);
    const {uv}=photo.attributes;
    const light=photo.userData.hearthLight=[];
    for(let i=0;i<uv.count;i++){
      const x=uv.getX(i),v=uv.getY(i);
      uv.setXY(i,(tile%2)*.5+.006+x*.488,(tile<2?.5:0)+.007+v*.486);
      light.push(.97-.22*Math.pow(v,12)-.09*Math.pow(Math.abs(2*x-1),6));
    }
    fput(vellaraPrintBatch(true),photo,f,u,mid+.005,.025,"#fffcf5");
  });
  storey.dressing.push({f,u,w,album:tile});
  return true;
}

// Two original Italian 1917 loan drives survive as old paper under the
// street eaves. Preserve the different aspect ratios and the typeset titles.
function vellaraLoanBills(rooms){
  for(const [id,side,u,mid,w,tile,angle] of [
    [17,"+z",-2.086,1.573,.762,0,-.024],
    [15,"-x",2.66,1.61,.734,1,.016]
  ]){
    const room=rooms.get(id);
    if(!room)continue;
    const f=facesOf(room.box).find(s=>s.id===side);
    const h=w*(tile?2939/2066:1488/1136);
    const panel=vellaraBacking(room,f,u,mid,w+h*Math.abs(angle),h+w*Math.abs(angle));
    if(!panel)continue;
    ferroAssembly(room,()=>FerroOwners.withId(panel.i+1,()=>{
      const sheet=vellaraPaper(0,w,h,47707+id),{uv}=sheet.attributes;
      // Sample just inside the scan. Use the same paper-space UVs for
      // the missing corner and the print so ink never wraps over a tear.
      const [left,bottom,width,height]=tile?[1099,10,970,1380]:[8,19,1040,1362];
      for(let i=0;i<uv.count;i++){
        let ex=(uv.getX(i)-.008)/.484,ey=(uv.getY(i)-.508)/.484;
        // The lost corner cuts through both silhouette and ink.
        const loss=Math.max(0,.045-(tile?ex:1-ex)-ey);
        ex+=(tile?1:-1)*loss*.53;
        ey+=loss*.47;
        sheet.attributes.position.setXY(i,(ex-.5)*w,(ey-.5)*h);
        uv.setXY(i,(left+3+(width-6)*ex)/2112,(bottom+3+(height-6)*ey)/1400);
        sheet.userData.hearthLight[i]*=.91+.07*ey;
      }
      sheet.computeVertexNormals();
      fput(vellaraPrintBatch(false),sheet,f,u,mid,.001,"#edddc4",{rz:angle});
    }));
  }
}

// An old house shares the door and window layout of its shop. Choose a
// bare wall near the light without narrowing a stair turn or hiding a sign.
// Coordinates are measured on the inner plaster face, in metres.
function vellaraRailSite(room,s,bays,shelves,items){
  if(s.level!==1||![4,5,8,10,12,14,15,18,19,21].includes(room.id))return;
  const bottom=s.floor+.46,top=s.floor+2.03;
  if(top+.15>s.top)return;
  const occupied=[...room.parts.filter(p=>p.role!=="wall"&&p.y0<top&&p.h>bottom),
    ...items.filter(p=>p.level===s.level&&p.type!=="rug")];
  const eye=room.routes[0].at(-1);
  let best;
  for(const bay of bays){
    const {f,w}=bay;
    if(w<1.18)continue;
    const wear=vellaraWearSites(room,s.sides.find(side=>side.f===f),s);
    const span=(w-1.18)*.5;
    for(const t of [0,-.68,.68,-1,1]){
      const u=bay.u+t*span;
      if(shelves.some(a=>a.f===f&&Math.abs(a.u-u)<a.w/2+.62))continue;
      if(wear.some(a=>Math.abs(a.u-u)<a.w/2+.6))continue;
      const wall=vellaraBacking(room,f,u,(top+bottom)*.5,1.1,top-bottom);
      if(!wall)continue;
      const [x,z]=fpoint(f,u,.118);
      const dx=f.nx?.118:.54,dz=f.nx?.54:.118;
      if(occupied.some(p=>p.x1>x-dx-.08&&p.x0<x+dx+.08&&p.z1>z-dz-.08&&p.z0<z+dz+.08))continue;
      if(Math.hypot(Math.max(0,Math.abs(eye.x-x)-dx),Math.max(0,Math.abs(eye.z-z)-dz))<.9)continue;
      const dist=Math.hypot(eye.x-x,eye.z-z);
      const facing=((eye.x-x)*f.nx+(eye.z-z)*f.nz)/dist;
      const score=3*facing-.17*Math.abs(dist-5)+.09*Math.min(w,3)-.08*Math.abs(t);
      if(!best||score>best.score)best={f,u,wall,score};
    }
  }
  return best;
}
