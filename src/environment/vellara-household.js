// Rugs follow the actual deck, never the stair opening. Ground clutter is
// kept in recessed corners. Room-local streams keep other districts unchanged.
function vellaraHousehold(room){
  const {box:b,thickness:t,stairZone:stair}=room;
  const items=[],tables=new Set();
  if(!room.edge)return {items,tables}; // The two 1.14 m wide through-passages.
  const limits={x0:b.x0+t,x1:b.x1-t,z0:b.z0+t,z1:b.z1-t};
  const overlap=(a,b,pad=0)=>a.x0<b.x1+pad&&a.x1>b.x0-pad&&a.z0<b.z1+pad&&a.z1>b.z0-pad;
  function footprint(f,u,w,d,out){
    const [x,z]=fpoint(f,u,out+d*.5);
    const hx=(f.nx?d:w)*.5,hz=(f.nx?w:d)*.5;
    return {x0:x-hx,x1:x+hx,z0:z-hz,z1:z+hz};
  }
  const tower=room.levels.length>2;
  for(const storey of vellaraRoomLayout(room)){
    const {level,floor,sides}=storey;
    const seed=484391+room.id*31991+level*853;
    const r=rng32(seed),base=floor+(level?0:.017);
    const parts=room.parts.filter(p=>p.y0<floor+.78&&p.h>floor+.013);
    const cabinet=parts.find(p=>p.role==="cabinet");
    if(cabinet && !parts.some(p=>p.role==="bed") && (level?[9,12,15,18,21]:[14,19]).includes(room.id))tables.add(cabinet);
    const decks=level?room.parts.filter(p=>p.role==="floor"&&Math.abs(p.h-floor)<.001):[limits];
    const deckAt=a=>decks.find(p=>a.x0>=p.x0&&a.x1<=p.x1&&a.z0>=p.z0&&a.z1<=p.z1);
    const clutter=[];
    const reserve=sides.flatMap(({f,bays})=>bays.map(p=>footprint(f,p.u,p.width+.58,p.door?1.38:1.04,0)));
    function free(a,gap,runner=false){
      return deckAt(a)&&(!stair||!overlap(a,stair,gap))&&
        !parts.some(p=>p.role!=="wall"&&!(runner&&p.role==="bed")&&overlap(a,p,gap))&&!clutter.some(p=>overlap(a,p,gap));
    }
    // The top turn can extend past the final riser and beyond stairZone.
    const turns=room.routes.flat().filter(p=>Math.abs(p.y-floor)<.025);
    function stairTurn(a){
      return turns.some(p=>Math.hypot(Math.max(a.x0-p.x,0,p.x-a.x1),
        Math.max(a.z0-p.z,0,p.z-a.z1))<.6);
    }
    function corner(type,w,d,preferred){
      const opts=[];
      function tryAt(f,u,priority){
        const a=footprint(f,u,w,d,.09);
        if(!free(a,priority?.15:.24)||reserve.some(o=>overlap(o,a)))return;
        if(stairTurn(a))return;
        const wall=face(f.id,f.cx+.09*f.nx,f.cz+.09*f.nz,f.nx,f.nz,f.W);
        if(priority)opts.length=0;
        opts.push({...a,type,u,f:wall,seed:seed+clutter.length*181,base,deck:deckAt(a),level});
      }
      for(const {f} of sides)for(const s of [-1,1])
        tryAt(f,s*(f.W/2-w/2-.14-.24*r()),false);
      // The bakery delivery sits under the wall tools. The water seller
      // sets the day's earthenware beside the cistern at the stair end.
      if(preferred)tryAt(sides.find(o=>o.f.id===preferred[0]).f,preferred[1],true);
      if(!opts.length)return;
      const obj=opts[Math.floor(r()*opts.length)];
      // Darken the tile joints and timber beneath luggage as well as the mesh.
      obj.i=obj.deck.i??-1;
      clutter.push(obj);
      items.push(obj);
    }
    // A single low table in the wall strip, on the same unbroken deck as
    // the mattress. Prefer the side facing the landing. Leave the full
    // aisle, stair turn and the open window bays clear on narrow plans.
    const bed=parts.find(p=>p.role==="bed");
    if(bed){
      const {f}=sides.find(s=>s.f.id===bed.face);
      const axis=(x,z)=>(x-f.cx)*f.tx+(z-f.cz)*f.tz;
      const center=axis((bed.x0+bed.x1)*.5,(bed.z0+bed.z1)*.5);
      const entry=turns.at(-1),sign=axis(entry.x,entry.z)>center?1:-1;
      for(const side of [sign,-sign]){
        const u=center+side*(bed.width*.5+.396),a=footprint(f,u,.465,.352,.054);
        if(!free(a,.045)||deckAt(a)!==deckAt(bed)||stairTurn(a)||
           reserve.some(o=>overlap(o,a))||Math.abs(u)+.29>f.W/2)continue;
        const deck=deckAt(a);
        const night={...a,f,u,level,base,deck,i:deck.i,seed:room.id,type:"bedside"};
        clutter.push(night);
        items.push(night);
        break;
      }
    }
    if(!tower){
      const west=room.id%2===0,exit=west?"+z":"-z";
      if(!level&&[10,11,20,21].includes(room.id)){
        corner("flour",.86,.52,[exit,room.id<20?-1.51:1.7]);
      }
      if(!level&&[12,13].includes(room.id))corner("urn",.96,.53,[exit,-1.85]);
      if(!level&&[4,5,8,9,12,13,16,17,20,21].includes(room.id))corner("barrel",.58,.58);
      if(level||!clutter.length||[5,13,16].includes(room.id))
        corner(bed&&room.id%3!==1?"case":"bag",.76,.38);
    }
    // Fit a long runner in the biggest unbroken footprint. The binding
    // and knotted fringe fit in the same reserved rectangle as the pile.
    const deck=decks.slice().sort((p,q)=>(q.x1-q.x0)*(q.z1-q.z0)-(p.x1-p.x0)*(p.z1-p.z0))[0];
    if(!deck)continue;
    const area={...deck};
    if(stair&&overlap(area,stair)){
      if(room.edge==="+x")area.x1=stair.x0;
      if(room.edge==="-x")area.x0=stair.x1;
      if(room.edge==="+z")area.z1=stair.z0;
      if(room.edge==="-z")area.z0=stair.z1;
    }
    const sizeX=area.x1-area.x0,sizeZ=area.z1-area.z0;
    const cross=sizeX>sizeZ;
    const full=level||room.id%4<2;
    const length=Math.min(Math.max(sizeX,sizeZ)*.64,level?4.47:3.85)*(
      full?.81+.23*r():.56+.19*r());
    const jitterX=(r()-.5)*.42,jitterZ=(r()-.5)*.42;
    for(let i=0;i<10;i++){
      const l=length*(1-.066*i),w=Math.min(l*(.48+.06*r()),Math.min(sizeX,sizeZ)*.67);
      const x=(area.x0+area.x1)*.5+jitterX/(1+i),z=(area.z0+area.z1)*.5+jitterZ/(1+i);
      const hx=(cross?l:w)*.5,hz=(cross?w:l)*.5;
      const a={x0:x-hx,x1:x+hx,z0:z-hz,z1:z+hz};
      if(!free(a,.12,true)||w<.47)continue;
      const rug={...a,x,z,w,l,cross,level,base,deck:deckAt(a),seed,type:"rug",tile:(room.id+level)%2};
      clutter.push(rug);
      items.push(rug);
      break;
    }
    // Reserve only clear space under a damaged panel. Avoid shifting any
    // existing furniture to fit decoration, including on the upper floor.
    for(const side of sides)for(const site of vellaraWearSites(room,side,storey)){
      const {f,u,seed,tile}=site;
      if(site.w<.5)continue;
      for(const scale of [1,.69]){
        const w=site.w*.94*scale,d=(tile===2?.34:.49)*scale;
        const a=footprint(f,u,w,d,.041);
        if(!free(a,.024)||stairTurn(a)||reserve.some(o=>overlap(o,a)))continue;
        const wall=face(f.id,f.cx+.041*f.nx,f.cz+.041*f.nz,f.nx,f.nz,f.W);
        const deck=deckAt(a);
        const chips={...a,f:wall,u,w,d,level,base,deck,i:deck.i??-1,seed,tile,type:"chips"};
        items.push(chips);
        clutter.push(chips);
        break;
      }
    }
    // Clothes lie on the floor in front of the case or beside the foot
    // of a bed. No new colliders and never drape across a slab seam.
    if(bed){
      const bag=clutter.find(p=>p.type==="case"||p.type==="bag");
      const rnd=rng32(seed+113);
      const pick=room.id%3;
      const kind=["shirt","trousers","scarf"];
      const active=bag?.type==="case";
      for(let n=0;n<(active?2+(rnd()>.55):1);n++){
        const index=(pick+n)%3;
        const [w,d]=[[.69,.72],[.52,.83],[.42,.78]][index];
        let best;
        for(const origin of [bag,bed]){
          if(!origin)continue;
          const cx=(origin.x0+origin.x1)*.5,cz=(origin.z0+origin.z1)*.5;
          for(let i=0;i<96;i++){
            const yaw=rnd()*Math.PI*2,dx=Math.sin(yaw),dz=Math.cos(yaw);
            const ex=.5*(w*Math.abs(dz)+d*Math.abs(dx));
            const ez=.5*(d*Math.abs(dz)+w*Math.abs(dx));
            const a=rnd()*Math.PI*2;
            const radius=(origin===bed?.85:.54)+.93*rnd();
            const x=cx+radius*Math.cos(a),z=cz+radius*Math.sin(a);
            const rect={x0:x-ex,x1:x+ex,z0:z-ez,z1:z+ez};
            if(!free(rect,.014)||stairTurn(rect)||reserve.some(o=>overlap(o,rect)))continue;
            const score=radius+(origin===bag?.02:.26)+.27*rnd();
            if(!best||score<best.score){
              const support=deckAt(rect);
              best={...rect,score,f:face("cloth",x,z,dx,dz,w),base,level,deck:support,i:support.i,
                seed:seed+41*n,type:"garment",style:kind[index]};
            }
          }
        }
        if(best){items.push(best);clutter.push(best);}
      }
      // People left small things against the wall on their way down.
      // Look near the landing, away from the bed, and keep a full pace
      // clear of the last turn. A single arrangement must fit one slab.
      const type=({
        4:"boots",5:"remnant",8:"boots",9:"fern",10:"fern",11:"boots",
        12:"remnant",13:"boots",14:"boots",15:"fern",16:"remnant",17:"boots",
        18:"boots",19:"boots",20:"fern",21:"boots",22:"fern"
      })[room.id];
      if(type){
        const entry=turns.at(-1),w=type==="remnant"?1.16:type==="fern"?.548:.5;
        let best;
        for(const {f,a,z} of storey.runs){
          if(f.id===bed.face)continue;
          const span=z-a-w-.27;
          if(span<0)continue;
          const count=Math.ceil(span/.12)||1;
          for(let j=0;j<=count;j++){
            const u=a+.135+w/2+span*j/count;
            const rect=footprint(f,u,w,.389,.016);
            if(!free(rect,.052)||stairTurn(rect)||reserve.some(o=>overlap(o,rect,.06)))continue;
            const [x,z0]=fpoint(f,u,.21);
            const dx=entry.x-x,dz=entry.z-z0;
            const distance=Math.hypot(dx,dz);
            if(distance<1.05)continue;
            const outside=1-Math.abs(2*j/count-1);
            const score=Math.abs(distance-1.87)+.34*outside+.07*Math.abs(u);
            if(!best||score<best.score){
              const deck=deckAt(rect);
              best={...rect,f,u,level,base,deck,i:deck.i,seed:seed+397,type,score,
                top:base+(type==="boots"?.34:.76)};
            }
          }
        }
        if(best){
          // Only the saucer, foot of the frame and soles touch the floor.
          // Using the reserved area would cast a dark rectangle between them.
          const {f,u,i}=best;
          const foot=(x,w,d,center)=>({...footprint(f,u+x,w,d,center-d*.5),i});
          if(type==="boots"){
            best.contacts=[-1,1].map(sign=>foot(.102*sign,.099,.257,.215));
          }else{
            best.side=rng32(best.seed)()<.5?-1:1;
            best.contacts=[foot(type==="fern"?0:.303*best.side,.148,.148,.203)];
            if(type==="remnant")best.contacts.push(foot(-.273*best.side,.479,.04,.184));
          }
          items.push(best);
        }
      }
    }
  }
  return {items,tables};
}

// A shared atlas for two pieces of worn wool. The bound edges roll down,
// and repeated knots interrupt the silhouette along the two short edges.
function vellaraRunner(room,item,feet) {
  if(!MAT.vellaraWeave){
    const map=loadSurfaceTexture("@@SALVO_ASSET:assets/props/vellara/weave.webp@@");
    const m=MAT.vellaraWeave=std({map,roughness:.95,polygonOffset:true,
      polygonOffsetFactor:-2,polygonOffsetUnits:-2});
    SHARED_MATS.add(m);
  }
  if(!BK.vellaraWeave)BK.vellaraWeave=new Batch();
  const {w,l,x,z,base,cross,seed,tile}=item;
  const rand=rng32(seed+191),phase=rand()*6.28;
  const rollX=rand()<.5?0:1,rollZ=rand()<.5?0:1,lift=.004+rand()*.011;
  // Follow traffic from this storey's doors and stair landings towards
  // the middle of the runner. Use world coordinates for replay relighting.
  const paths=[];
  function approach(px,pz){
    const dx=px-x,dz=pz-z,d=Math.hypot(dx,dz);
    if(d>.1)paths.push({nx:dx/d,nz:dz/d});
  }
  for(const {f,bays} of vellaraRoomLayout(room)[item.level].sides)
    for(const b of bays)if(b.door)approach(...fpoint(f,b.u,0));
  for(const p of room.routes.flat())
    if(Math.abs(p.y-room.levels[item.level])<.025)approach(p.x,p.z);
  // Capture only the approach vectors, never the staging buffers.
  const wearAt=traffic(paths,x,z,phase);
  function traffic(paths,x,z,phase){
    return (px,pz)=>{
      const dx=px-x,dz=pz-z;
      let d2=1;
      for(const {nx,nz} of paths){
        const along=dx*nx+dz*nz;
        const off=dx*nz-dz*nx+.047*Math.sin(phase+along*4);
        d2=Math.min(d2,off*off+Math.min(0,along)**2);
      }
      return Math.exp(-d2*8)*(.8+.12*Math.sin(11*dx+phase)*Math.cos(15*dz)+.08*Math.sin(29*dz+21*dx));
    };
  }
  const nx=Math.ceil(w/.085),nz=Math.ceil(l/.085);
  const g=new THREE.PlaneGeometry(w-.04,l-.12,nx,nz).rotateX(-Math.PI/2);
  const {position:p,uv}=g.attributes;
  // The ornament stretches with the cut. Knots keep their physical size
  // and follow the roll, even on runners laid across the landing.
  const knots=uv.clone();
  g.setAttribute("uv2",knots);
  for(let i=0;i<p.count;i++){
    const s=uv.getX(i),t=uv.getY(i);
    knots.setXY(i,p.getX(i)*2,-p.getZ(i)*2);
    const hem=Math.min(s,1-s,t,1-t)===0;
    const roll=Math.max(0,1-Math.hypot((s-rollX)*w,(t-rollZ)*l)/.21);
    const wave=.0011*Math.cos(23*s+11*t+phase)+.00085*Math.sin(49*t+5*s);
    const dx=p.getX(i)+.008*Math.sin(t*9)+.004*rand(),dz=p.getZ(i)+.004*Math.sin(s*14);
    const wear=wearAt(x+(cross?dz:dx),z+(cross?-dx:dz));
    p.setXYZ(i,dx,(hem?.004:.009)+wave*.77+roll*roll*lift-(hem?.001:.0035)*wear,dz);
    uv.setXY(i,.5*tile+.006+s*.488,.005+t*.99);
  }
  g.computeVertexNormals();
  const n=Math.ceil(w/.021);
  const trim=new THREE.BufferGeometry(),pts=[],indices=[],uvs=[];
  // Drop a bound selvage to the deck, including at the curled corner.
  // Trace clockwise from above so the side normals point outwards.
  function bind(start,step,count){
    const b=pts.length/3;
    for(let i=0;i<=count;i++){
      const j=start+i*step,a=p.getX(j),c=p.getZ(j);
      pts.push(a,p.getY(j),c,a,.0002,c);
      uvs.push(0,1,0,0);
      const k=b+i*2;
      if(i)indices.push(k-2,k,k-1,k-1,k,k+1);
    }
  }
  bind(0,1,nx);
  bind(nx,nx+1,nz);
  bind(p.count-1,-1,nx);
  bind(nz*(nx+1),-nx-1,nz);
  for(const end of [0,1])for(let k=0;k<n;k++){
    const j=(end?nz:0)*(nx+1);
    const a=(nx*(k+.5))/n,i=j+Math.floor(a),m=a%1;
    const s=p.getX(i)*(1-m)+p.getX(i+1)*m;
    const y=p.getY(i)*(1-m)+p.getY(i+1)*m;
    const t=p.getZ(i)*(1-m)+p.getZ(i+1)*m;
    const wear=wearAt(x+(cross?t:s),z+(cross?-s:t));
    if(rand()<.025+.16*wear)continue;
    const d=(end?1:-1)*(.024+rand()*.028)*(1-.48*wear);
    const off=(rand()-.5)*.018,b=pts.length/3;
    pts.push(s-.007,y,t,s+.007,y,t,s+off-.005,.001,t+d,s+off+.005,.001,t+d);
    uvs.push(0,0,1,0,0,1,1,1);
    if(end)indices.push(b,b+2,b+1,b+2,b+3,b+1);
    else indices.push(b,b+1,b+2,b+2,b+1,b+3);
  }
  trim.setAttribute("position",new THREE.Float32BufferAttribute(pts,3));
  trim.setAttribute("uv",new THREE.Float32BufferAttribute(uvs,2));
  trim.setIndex(indices);trim.computeVertexNormals();
  if(cross){g.rotateY(Math.PI/2);trim.rotateY(Math.PI/2);}
  put("plain",trim,x,base,z,tile?"#b59773":"#976c49");
  vellaraLitRunner(room,g,x,base,z,feet,wearAt);
}

// Upper belongings inherit the supporting slab. A demolished outer wall
// must not take the rug and luggage on the ground floor along with it.
function vellaraDressFloors(room,items){
  for(const p of items){
    const place=()=>{
      if(p.type==="rug")vellaraRunner(room,p,items);
      else if(p.type==="bedside")vellaraBedside(p.f,p.u,p.base,p.seed);
      else if(p.type==="chips")vellaraChips(p);
      else if(p.type==="case")vellaraOpenCase(p.f,p.u,p.base,p.seed);
      else if(p.type==="garment")vellaraGarment(p.f,p.base,p.style,p.seed);
      else if(p.type==="boots")vellaraBoots(p.f,p.u,p.base,p.seed);
      else if(p.type==="fern")vellaraFern(p.f,p.u,p.base,p.seed);
      else if(p.type==="remnant")vellaraLostFrame(p.f,p.u,p.base,p.seed,p.side);
      else if(p.type==="bag"){
        // The bolt basket uses only the reserved 76 × 38 cm floor bay
        // opposite the entrance. Leave landing bags and other maps alone.
        const tailor=room.map===0&&!p.level&&
          (room.id===22&&p.f.id==="-x"||room.id===23&&p.f.id==="+x")&&
          p.z1-p.z0>=.759&&p.x1-p.x0>=.379;
        if(tailor)vellaraClothHamper(p.f,p.u,p.base,p.seed);
        else vellaraBaggage(p.f,p.u,p.base,p.seed);
      }
      else if(p.type==="flour")vellaraMillDelivery(p.f,p.u,p.base,p.seed);
      else if(p.type==="urn")vellaraWaterJars(p.f,p.u,p.base,p.seed);
      else vellaraBarrel(p.f,p.u,p.base,p.seed,[8,16,17].includes(room.id));
    };
    if(p.level)FerroOwners.withId(p.deck.i+1,place);
    else FerroOwners.grounded(place);
  }
}

// Query the same footprints for local and remote footfalls. No extra
// collision boxes, occluders or new events in the replay stream.
function vellaraFooting(plan){
  const cells=new Map();
  const key=(x,z)=>Math.floor(x/8)+","+Math.floor(z/8);
  function cover(b,h,deck,type){
    const mark={...b,h,deck,type};
    for(let x=Math.floor(b.x0/8);x<=Math.floor(b.x1/8);x++)
      for(let z=Math.floor(b.z0/8);z<=Math.floor(b.z1/8);z++){
        const cell=key(x*8,z*8);
        if(!cells.has(cell))cells.set(cell,[]);
        cells.get(cell).push(mark);
      }
  }
  for(const room of plan.rooms.values()){
    for(const item of vellaraHousehold(room).items){
      if(item.type==="rug"||item.type==="chips")
        cover(item,room.levels[item.level],item.level?item.deck:null,item.type==="rug"?"carpet":"gravel");
    }
    if(room.levels.length<=2)for(const p of room.parts)
      if(p.role==="floor")cover(p,p.h,p,"wood");
  }
  return (pos,active)=>{
    const cell=cells.get(key(pos.x,pos.z));
    if(cell)for(const b of cell){
      if(Math.abs(pos.y-b.h)<.08&&pos.x>=b.x0&&pos.x<=b.x1&&pos.z>=b.z0&&pos.z<=b.z1&&
        (!b.deck||active(b.deck)))return b.type;
    }
    return null;
  };
}
