// Paper left after the curfew. One atlas shared by both opaque batches. Warp
// the silhouette in paper space so there is no alpha fringe or quad border.
function vellaraPaper(tile,w,h,seed,loose=false,crop=1){
  const rand=rng32(seed),g=new THREE.PlaneGeometry(w,h,12,16);
  const {position:p,uv}=g.attributes;
  const shade=g.userData.hearthLight=new Float32Array(p.count);
  const a=rand()*(1-crop),b=rand()*(1-crop);
  const tear=.22+.56*rand(),fold=.3+rand()*.37,side=rand()<.5;
  const bend=loose?.039:.008;
  for(let i=0;i<p.count;i++){
    const x=uv.getX(i),y=uv.getY(i);
    const edge=side?x:1-x;
    const rip=Math.max(0,1-Math.abs(y-tear)*8)*edge**12;
    const dx=(.5-x)*(.006+.021*rand()**2)*Math.abs(2*x-1)**8;
    const dy=(.5-y)*(.008+.033*rand()**2)*Math.abs(2*y-1)**8;
    const u=x+dx+(side?-1:1)*rip*.087,v=y+dy;
    const ridge=Math.max(0,1-Math.abs(y-.16*x-fold)*8);
    const corner=(1-y)**7*edge**5;
    const curl=bend*(.18*ridge+.72*corner+.07*rand());
    p.setXYZ(i,(u-.5)*w,(v-.5)*h,curl);
    shade[i]=.98-.12*ridge-.21*corner-.05*rand()-.15*rip;
    // Three's image origin is at the bottom. Keep the UVs inside each
    // half of the atlas, including the distant minification footprint.
    uv.setXY(i,(tile%2)*.5+.008+.484*(a+crop*u),
      (tile<2?.5:0)+.008+.484*(b+crop*v));
  }
  g.computeVertexNormals();
  return g;
}

function vellaraNotices(rooms){
  if(!rooms.size)return;
  if(!MAT.vellaraPrint){
    const m=MAT.vellaraPrint=std({
      map:loadSurfaceTexture("@@SALVO_ASSET:assets/props/vellara/prints.webp@@"),
      roughness:.9,side:THREE.DoubleSide
    });
    SHARED_MATS.add(m);BK.vellaraPrint=new Batch();
    // The flagstones and gutter pull forward by two and three slope units.
    // Loose paper must win that depth test even at a shallow viewing angle.
    // Keep the bias off the posters so a passing door still occludes them.
    const paper=MAT.vellaraLeaflet=std({map:m.map,side:THREE.DoubleSide,
      roughness:.94,polygonOffset:true,polygonOffsetFactor:-4,polygonOffsetUnits:-5});
    SHARED_MATS.add(paper);BK.vellaraLeaflet=new Batch();
  }
  // The holidays advertisement predates the curfew. Shelter arrows on
  // both Tanners’ Lane returns point along the open street to the square.
  // Each entry is room, wall, then [print, station, height, width, angle].
  const bills=[
    [24,"+z",[[2,-.55,1.55,.79,.027],[0,-.05,1.39,.65,-.072]]],
    [25,"-z",[[0,.39,1.65,.72,.038]]],
    [23,"-x",[[1,-1.827,1.58,.43,-.016]]],
    [22,"+x",[[1,-1.827,1.49,.43,.025]]],
    [14,"+x",[[3,-2.47,1.38,.58,-.058]]],
    [16,"-z",[[3,1.94,1.36,.48,-.025],[0,2.25,1.92,.43,.05]]]
  ];
  for(const [id,face,billsHere] of bills){
    const room=rooms.get(id);
    if(!room)continue;
    const f=facesOf(room.box).find(f=>f.id===face);
    ferroAssembly(room,()=>{
      for(const [layer,[tile,u,y,w,angle]] of billsHere.entries()){
        const h=w*1.22;
        // Reserve both tilted corners against the actual uncut masonry.
        const reach=w*.5+Math.abs(angle)*h*.5;
        const wall=room.parts.find(p=>{
          if(p.role!=="wall"||p.face!==face||p.y0>y-h*.56||p.h<y+h*.56)return false;
          const mid=((p.x0+p.x1)/2-f.cx)*f.tx+((p.z0+p.z1)/2-f.cz)*f.tz;
          return Math.abs(u-mid)+reach<.5*(f.nx?p.z1-p.z0:p.x1-p.x0);
        });
        if(!wall)continue;
        const paper=vellaraPaper(tile,w,h,3541*id+layer);
        FerroOwners.withId(wall.i+1,()=>fput("vellaraPrint",paper,f,u,y,.004+.009*layer,
          layer?"#ebddc3":"#dbcfb7",{rz:angle}));
      }
    });
  }

  // Streets use three physical surfaces here. Set the back of each sheet
  // just over the cobbles, flagstones or raised gutter at its own station.
  for(const [i,[x,z,angle,tile,w,crop]] of [
    [-.3,22.38,.17,2,.22,.58],[.46,22.72,1.09,0,.14,.39],
    [-.83,22.29,-.35,0,.11,.26],[1.56,23.09,.27,0,.32,.91],
    [5.65,25.81,-.78,1,.23,.77],[5.43,26.24,.11,1,.112,.34],
    [4.47,26.69,1.63,3,.21,.52],[7.74,22.42,-1.11,3,.22,.89],
    [8.33,22.57,.41,3,.131,.48],[7.13,22.71,.64,3,.09,.33],
    [-5.69,-26.38,.38,1,.27,.92],[-5.53,-26.69,-.82,1,.095,.51],
    [-1.44,-22.86,1.71,0,.23,.82],[.61,-22.49,-.36,0,.085,.26],
    [22.63,6.61,.35,0,.178,.69],[22.24,6.47,1.03,0,.086,.19]
  ].entries()){
    const height=Math.abs(x)>6?0:Math.abs(x)>5.21?.009:.004;
    put("vellaraLeaflet",vellaraPaper(tile,w,w*1.19,9411+i,true,crop),x,height+.002,z,
      i%3?"#ccbea7":"#bdaa91",{rx:-Math.PI/2,ry:angle});
  }
}
