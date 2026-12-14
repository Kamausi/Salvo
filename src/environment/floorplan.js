// Classic. One solid description drives movement, cut walls, baking and minimaps.
// u runs along the facade tangent (facesOf). +x looks towards -z, +z towards +x.
// [permanent box, building name, floor heights above ground, stair wall, reverse, door bays]
// Surveyed ground entrances from the original SALVO Open Doors plans.
const SalvoRooms = (() => {
  const revision = "storeys-1";
  const maps = {
    0: [
      [4, "West Wine Street house", [3.1], "+z", false, [["-z", 0, 2.2, 2.38], ["-x", 0.5, 2.2, 2.38], ["+x", -1.5, 2.2, 2.38]]],
      [5, "East Wine Street house", [3.1], "-z", true, [["+z", 0, 2.2, 2.38], ["+x", 0.5, 2.2, 2.38], ["-x", -1.5, 2.2, 2.38]]],
      [6, "West Wine Street annex", [], "", false, [["+x", 0.5, 2.2, 2.38], ["-x", -0.5, 2.2, 2.38]]],
      [7, "East Wine Street annex", [], "", false, [["-x", 0.5, 2.2, 2.38], ["+x", -0.5, 2.2, 2.38]]],
      [8, "West Market Street house", [2.65], "+x", true, [["-x", 0.5, 2.2, 2.38], ["+z", -0.5, 2.2, 2.38]]],
      [9, "East Market Street house", [2.65], "-x", false, [["+x", 0.5, 2.2, 2.38], ["-z", -0.5, 2.2, 2.38]]],
      [10, "West Bakers’ Row house", [3.1], "+x", true, [["-x", 0, 1.5, 2.38], ["+z", 0, 1.5, 2.38]]],
      [11, "East Bakers’ Row house", [3.1], "-x", false, [["+x", 0, 1.5, 2.38], ["-z", 0, 1.5, 2.38]]],
      [12, "West Well Street house", [2.72], "+x", true, [["+z", 0, 1.5, 2.38], ["-x", 0, 1.5, 2.38]]],
      [13, "East Well Street house", [2.72], "-x", false, [["-z", 0, 1.5, 2.38], ["+x", 0, 1.5, 2.38]]],
      [14, "West Little Square house", [3.1], "-x", false, [["+x", 0.5, 2.2, 2.38], ["-z", 0, 2.2, 2.38]]],
      [15, "East Little Square house", [3.1], "+x", true, [["-x", 0.5, 2.2, 2.38], ["+z", 0, 2.2, 2.38]]],
      [16, "West Market Street shop", [2.9], "-x", false, [["+x", 0, 1.5, 2.38], ["-z", 0, 1.5, 2.38]]],
      [17, "East Market Street shop", [2.9], "+x", true, [["-x", 0, 1.5, 2.38], ["+z", 0, 1.5, 2.38]]],
      [18, "West Arcade shop", [2.62], "+x", true, [["-z", 0.5, 2.2, 2.38], ["+z", 0.5, 2.2, 2.38]]],
      [19, "East Arcade shop", [2.62], "-x", false, [["+z", 0.5, 2.2, 2.38], ["-z", 0.5, 2.2, 2.38]]],
      [20, "West Bakers’ Row shop", [3.0], "-x", false, [["+z", 0, 1.5, 2.38], ["-z", 0, 1.5, 2.38]]],
      [21, "East Bakers’ Row shop", [3.0], "+x", true, [["-z", 0, 1.5, 2.38], ["+z", 0, 1.5, 2.38]]],
      [22, "West Tanners’ Lane house", [3.1], "-z", true, [["+x", 0, 1.5, 2.38]]],
      [23, "East Tanners’ Lane house", [3.1], "+z", false, [["-x", 0, 1.5, 2.38]]],
      [24, "West Bell Tower", [3.2, 6.4], "+x", false, [["-z", 0.5, 2.2, 2.38]]],
      [25, "East Bell Tower", [3.2, 6.4], "-x", true, [["+z", 0.5, 2.2, 2.38]]],
    ],
    1: [
      [4, "West North Shed", [4.2], "+x", false, [["-z", 0, 2.75, 2.95], ["-x", 0, 2.75, 2.95]]],
      [5, "East North Shed", [4.2], "-x", true, [["+z", 0, 2.75, 2.95], ["+x", 0, 2.75, 2.95]]],
      [6, "West Transfer Shed", [3.85], "-x", true, [["+z", 0, 2.75, 2.95], ["-z", 0, 2.75, 2.95]]],
      [7, "East Transfer Shed", [3.85], "+x", false, [["-z", 0, 2.75, 2.95], ["+z", 0, 2.75, 2.95]]],
      [8, "West Office Block", [3, 6], "-x", false, [["+x", 0, 1.8, 2.38], ["-z", -1.397, 1.8, 2.38]]],
      [9, "East Office Block", [3, 6], "+x", true, [["-x", 0, 1.8, 2.38], ["+z", -1.397, 1.8, 2.38]]],
      [10, "West Loading Dock workshop", [], "", false, [["-x", 0, 1.8, 2.38], ["+x", 0, 1.8, 2.38]]],
      [11, "East Loading Dock workshop", [], "", false, [["+x", 0, 1.8, 2.38], ["-x", 0, 1.8, 2.38]]],
    ]
  };
  const supports = id => Number.isInteger(id) && Object.hasOwn(maps,id);
  // Replay geometry is immutable for each (map, fracture, bedrooms) tuple.
  const fractureVersion = map => map===0 ? 3 : map===1 ? 1 : undefined;
  const hasFracture = (map,v) => v!==undefined && (v===fractureVersion(map) || (map===0&&v===2));
  // Preserve the first staged dynamics on older recordings, including
  // the original layout. Only the current Old Town survey tags all sides.
  const hasCascade = (map,fracture,v) => hasFracture(map,fracture) &&
    (v===1 || (v===2 && map===0 && fracture===3));
  const cascadeVersion = (map,fracture) => hasCascade(map,fracture,2) ? 2 :
    hasCascade(map,fracture,1) ? 1 : undefined;
  // These street-facing bays have clear access from both sides. The pair on
  // each block uses the same tangent coordinate under a half-turn of the map.
  const shopWindows = new Map([
    [10,["-x",3]], [11,["+x",3]],
    [12,["+z",-3]], [13,["-z",-3]],
    [16,["+z",1.5]], [17,["-z",1.5]]
  ]);
  const capacity = 700, nativeBase = 180448 / 4;

  function addStraight(room,edge,reverse,maxRise=.222) {
    const {box:b, thickness:t, levels, parts, routes}=room;
    const onX=edge.endsWith("x"), dir=reverse?-1:1, inward=edge[0]==="+"?-1:1;
    const length=(onX?b.d:b.w)-2*t, width=(onX?b.w:b.d)-2*t;
    const span=1.19, top=levels[1], rise=top-levels[0], n=Math.ceil(rise/maxRise);
    // Keep the original landings and total horizontal run while allowing
    // a slightly taller step in the denser Old Town collision table.
    const run=Math.min(.284*(Math.ceil(rise/.222)-1), length-2.14), going=run/(n-1);
    if(going<.215 || width<span+1.1 || levels.length!==2) return false;
    function point(u,v,y) {
      const a=dir*u, c=inward*(v-width/2);
      return {x:b.cx+(onX?c:a),z:b.cz+(onX?a:c),y};
    }
    function rect(u0,v0,u1,v1) {
      const a=point(u0,v0),c=point(u1,v1);
      return {x0:Math.min(a.x,c.x), x1:Math.max(a.x,c.x),
              z0:Math.min(a.z,c.z), z1:Math.max(a.z,c.z)};
    }
    // The open well includes every tread. The last rise is the deck itself.
    // Leave the foot pad open above, including the arc of a sprint descent.
    room.stairZone=rect(-length/2,0,run/2,span);
    for(let i=1;i<n;i++){
      const u=-run/2+(i-1)*going, h=levels[0]+rise*i/n;
      parts.push({role:"step",...rect(u,0,u+going,span),y0:levels[0],h});
    }
    for(const bounds of [rect(-length/2,span,length/2,width),
      rect(run/2,0,length/2,span)])
      parts.push({role:"floor",...bounds,y0:top-.16,h:top});
    routes.push([point(-run/2-.56,span/2,levels[0]),point(run/2+.56,span/2,top)]);
    return true;
  }

  // Local u runs toward the half landing. v increases inward from the named wall.
  function addReturnStairs(room, edge, reverse, innerFirst = false) {
    const { box: b, thickness: t, levels, parts, routes } = room;
    const onX = edge.endsWith('x'), positive = edge[0] === '+';
    const length = (onX ? b.d : b.w) - 2*t, width = (onX ? b.w : b.d) - 2*t;
    const divider = .12, span = width < 2.33 ? width : 2.22, lane = (span - divider)/2;
    if (levels.length < 2 || length < 3.49 - 1e-6 || width < 2.22 - 1e-6) return false;

    // A 4 m tower leaves 3.64 m inside. Spend the spare run on head clearance
    // during descent. The landing edge itself supplies the last rise.
    const low = levels.some((h,i) => i > 0 && h - levels[i-1] < 2.95);
    const [n, going] = low && length >= 4.5 ? [9,.30] : length >= 4.18 ? [9,.26] :
      length >= 3.92 ? [8,.26] : [7,Math.min(.27,(length - 2.02)/6)];
    const run = (n-1)*going, turn = Math.min(1.05,length - run - 1.02);
    const entry = length - run - turn;
    const outer = (onX ? b.cx : b.cz) + (positive ? 1 : -1)*width/2;
    const foot = (onX ? b.cz : b.cx) + (reverse ? -1 : 1)*(entry - length/2);
    function point(u,v,y) {
      const along = foot + (reverse ? -u : u), cross = outer + (positive ? -v : v);
      return onX ? {x:cross,z:along,y} : {x:along,z:cross,y};
    }
    function rect(u0,v0,u1,v1) {
      const a = point(u0,v0), c = point(u1,v1);
      return {x0:Math.min(a.x,c.x), x1:Math.max(a.x,c.x),
              z0:Math.min(a.z,c.z), z1:Math.max(a.z,c.z)};
    }
    function slab(role,u0,v0,u1,v1,h,depth) {
      parts.push({role,...rect(u0,v0,u1,v1),y0:h-depth,h});
    }
    const first = innerFirst ? lane + divider : 0, second = lane + divider - first;
    room.stairZone = rect(0,0,run+turn,span);
    parts.push({role:'divider',...rect(0,lane,run,lane+divider),y0:levels[0],h:b.h});
    for (let j=1; j<levels.length; j++) {
      const base = levels[j-1], top = levels[j], half = (base + top)/2;
      const rise = (half - base)/n;
      slab('landing',run,0,run+turn,span,half,.04);
      slab('floor',-entry,0,0,width,top,.04);
      if (width > span + 1e-6) slab('floor',0,span,run+turn,width,top,.04);
      for (let i=1; i<n; i++) {
        slab('step',(i-1)*going,first,i*going,first+lane,base+i*rise,.10);
        slab('step',run-i*going,second,run-(i-1)*going,second+lane,half+i*rise,.10);
      }
      const a = first + lane/2, c = second + lane/2, end = run + turn/2;
      routes.push([point(-entry/2,a,base),point(end,a,half),
                   point(end,c,half),point(-entry/2,c,top)]);
    }
    return true;
  }

  // Align window jambs with the door below. Cutting one column at a time
  // leaves continuous piers and saves native collider slots.
  function addWalls(room) {
    const {box:b,doors,windows,thickness:t,ceiling}=room;
    for(const face of ["+x","-x","+z","-z"]) {
      const onX=face.endsWith("x"), positive=face[0]==="+";
      const sign=(onX?-1:1)*(positive?1:-1), mid=onX?b.cz:b.cx;
      const end=onX?b.z1:b.x1-t;
      let cursor=onX?b.z0:b.x0+t;
      const holes=[...doors,...windows].filter(d=>d.face===face).map(d=>{
        const at=mid+sign*d.u;
        return {a:at-d.width/2,b:at+d.width/2,lo:d.bottom??b.y0,hi:d.top??b.y0+d.height};
      }).sort((a,b)=>a.a-b.a || a.lo-b.lo);
      function wall(a,c,y0,h) {
        if(c-a<.00001 || h-y0<.00001)return;
        const x=positive?b.x1-t:b.x0, z=positive?b.z1-t:b.z0;
        room.parts.push({role:"wall",face,y0,h,...(onX?
          {x0:x,x1:x+t,z0:a,z1:c}:{x0:a,x1:c,z0:z,z1:z+t})});
      }
      if(room.map===1) {
        const ys=[...new Set([b.y0,ceiling,...holes.flatMap(p=>[p.lo,p.hi])])].sort((a,b)=>a-b);
        for(let k=1;k<ys.length;k++) {
          let at=cursor;
          for(const p of holes){
            if(p.lo>=ys[k]||p.hi<=ys[k-1])continue;
            if(p.a<at-.00001 || p.b>end+.00001)throw Error("Overlapping bays in "+room.name);
            wall(at,p.a,ys[k-1],ys[k]);
            at=p.b;
          }
          wall(at,end,ys[k-1],ys[k]);
        }
        continue;
      }
      for(let i=0;i<holes.length;) {
        const {a,b:right}=holes[i];
        if(a<cursor-.00001 || right>end+.00001)throw Error("Opening outside "+room.name);
        wall(cursor,a,b.y0,ceiling);
        let y=b.y0;
        do {
          const hole=holes[i++];
          if(hole.lo<y || hole.hi>ceiling || hole.hi<=hole.lo)
            throw Error("Opening height in "+room.name);
          wall(a,right,y,hole.lo); y=hole.hi;
        } while(i<holes.length && holes[i].a===a && holes[i].b===right);
        wall(a,right,y,ceiling);
        cursor=right;
      }
      wall(cursor,end,b.y0,ceiling);
    }
  }

  // Low, solid parapets protect the open side of the well. A narrow gap
  // at the top step lets the player turn onto the landing without snagging.
  function fitGallery(room) {
    const {edge,stairZone:s,levels,parts,box:b,thickness:t}=room;
    const onX=edge.endsWith("x"),sign=edge[0]==="+"?1:-1;
    const loc=sign>0?(onX?s.x0:s.z0):(onX?s.x1:s.z1);
    const off=loc-sign*.123;
    const lo=Math.min(loc,off),hi=Math.max(loc,off);
    if(room.routes[0].length===2) for(const top of levels.slice(1)){
      const bounds=onX?{x0:lo,x1:hi,z0:s.z0+.09,z1:s.z1-.09}:
                       {z0:lo,z1:hi,x0:s.x0+.09,x1:s.x1-.09};
      parts.push({role:"rail",...bounds,y0:top,h:top+.86});
    }
    if(room.map!==0 || Math.min(b.w,b.d)<4.9)return;
    // Place the sideboard on the opposite wall, away from the entry lanes,
    // at least a metre off the returns. Never narrow the well or a door.
    const wall=(sign>0?"-":"+")+edge[1];
    const span=(onX?b.d:b.w)-2*t, width=(onX?b.w:b.d)-2*t;
    const outer=(onX?b.cx:b.cz)-sign*width/2, inner=outer+sign*.4;
    for(let k=0;k<levels.length;k++) {
      const openings=(k?room.windows:room.doors).filter(d=>d.face===wall);
      const side=(room.reverse?-1:1), max=(span-2.1)/2;
      const slot=[0,side*max,-side*max].find(u=>openings.every(d=>
        Math.abs((onX?sign:-sign)*d.u-u)>d.width/2+1.23));
      if(slot===undefined)continue;
      const center=(onX?b.cz:b.cx)+slot;
      const a=Math.min(outer,inner),z=Math.max(outer,inner);
      const bounds=onX?{x0:a,x1:z,z0:center-.91,z1:center+.91}:
                       {z0:a,z1:z,x0:center-.91,x1:center+.91};
      parts.push({role:"cabinet",...bounds,face:wall,y0:levels[k],h:levels[k]+.91});
    }
  }

  // Full window strips and the personnel doors share the same masonry.
  // Only subtract openings in horizontal bands where their spans overlap.
  function yardWindows(room) {
    const {box:b,doors,levels}=room;
    const bay=(face,l,r,y0,h)=>room.windows.push({face,u:(l+r)/2,width:r-l,bottom:y0,top:h});
    if(levels.length===3) {
      for(const base of levels){
        const lo=base+1.019,hi=base+2.397;
        bay(doors[1].face,base?-1.085:.151,2.535,lo,hi);
        for(const face of ["+x","-x"]){
          // The return landing crosses the stair-side elevation halfway up
          // the storey. End the ribbon on the clear side of that landing.
          if(face===room.edge&&base!==levels.at(-1))bay(face,-2.99,1.01,lo,hi);
          else if(base || face!==doors[0].face)bay(face,-2.99,3.035,lo,hi);
          else{
            bay(face,-2.99,-1.11,lo,hi);
            bay(face,1.11,3.035,lo,hi);
          }
        }
      }
    }else for(const face of ["+x","-x","+z","-z"]){
      if((face==="+z" && b.z1>=30)||(face==="-z" && b.z0<=-30))continue;
      const n=face.endsWith("x")?b.d:b.w;
      if(levels.length===1){
        if(face.endsWith("z"))bay(face,-1.46,1.46,1.14,2.544);
      }else{
        const pitch=n/Math.floor(n/3.2);
        const lo=levels[1]+1.04;
        for(let j=0;j<Math.floor(n/3.2);j++)
          bay(face,-n/2+j*pitch+.413,-n/2+(j+1)*pitch-.413,lo,lo+1.34);
      }
    }
  }
  // Signed coordinates are relative to the west member of each paired lot.
  // The east plan rotates the lot and all furnishings by 180 degrees.
  function yardEquipment(room) {
    const {id,box:b,parts,levels}=room;
    const sign=id%2?-1:1;
    function place(role,x,z,w,d,level,h,front) {
      x=b.cx+x*sign;z=b.cz+z*sign;
      const y0=levels[level];
      parts.push({role,x0:x-w/2,x1:x+w/2,z0:z-d/2,z1:z+d/2,y0,h:y0+h,
        face:sign===1?front:(front[0]==="+"?"-":"+")+front[1],level});
    }
    if(id===8||id===9){
      for(let k=0;k<3;k++){
        place("dispatch",2.24,2.17,.88,1.95,k,.796,"-x");
        place("records",.63,2.977,1.48,.57,k,1.94,"-z");
        if(k)place("dispatch",-1.158,-2.714,2.31,.865,k,.796,"+z");
      }
    }else if(id>=10){
      place("dispatch",.31,-2.785,2.94,.869,0,.92,"+z");
      place("records",-1.19,2.703,1.62,.68,0,1.92,"-z");
      place("pallet",.77,2.562,1.45,1.073,0,.94,"-z");
    }else{
      const side=(id<6?-1:1),x=side*(b.w/2-1.061),z=b.d/2-1.04;
      // Recess the line-service station along the blind wall. The fast
      // line between the paired portals and the stair approach stay open.
      if(id<6){
        place("service",.22,5.43,3.86,.76,0,2.29,"-z");
        place("switchgear",3.13,5.596,.92,.432,0,1.12033,"-z");
      }else{
        place("service",3.93,-.62,.76,3.86,0,2.29,"-x");
        place("switchgear",4.094,-3.052,.432,.92,0,1.12033,"-x");
      }
      for(let k=0;k<2;k++){
        place("rack",x-side*1.52*k,z-1.16-2.14*k,1.274,3.42,k,2.613,side>0?"-x":"+x");
        place("pallet",x-side*.36*k,-z+.164,1.564,1.481,k,1.228,"+z");
        if(k)place("pallet",x-side*1.758,z-.143,1.58,1.568,k,1.483,"-z");
        else place("cart",x-side*1.758,z-.143,1.60335,1.10275,k,1.37738,"-z");
        if(k)place("dispatch",0,-z,2.39,.847,k,.86,"+z");
      }
    }
  }

  function build(map,b,[id,name,heights,edge,reverse,bays],fracture) {
    const doors=bays.map(([face,u,width,height])=>({face,u,width,height}));
    const levels=[b.y0,...heights.map(h=>b.y0+h)];
    const room={id,map,name,box:b,doors,levels,edge,reverse,thickness:.18,ceiling:b.h-.16,
      parts:[],routes:[],windows:[],stairZone:null};
    if(levels.length>1) {
      // Six more openings require 18 extra native wall pieces. In v3 use
      // fewer risers on straight flights while retaining their end points.
      // Tanners’ Lane and the towers keep their turning stair geometry.
      const maxRise = map!==0 || !fracture ? .222 : fracture===3 && id<22 ? .259 : .239;
      if(!addStraight(room,edge,reverse,maxRise) && !addReturnStairs(room,edge,reverse))
        throw Error("No stair fits "+name);
      // Keep the original sideboard order for earlier replays.
      if(map===1 || !fracture)fitGallery(room);
    }
    if(map===1){
      yardWindows(room);
      yardEquipment(room);
    }else if(levels.length>1){
      const {face,u,width}=doors[0];
      // Keep the tower clock above its principal entrance. The lookout
      // is on the wall opposite the stair core.
      const bay=levels.length===3 ? {face:edge==="+x"?"-x":"+x",u:0,width:1.14} : {face,u,width};
      for(let k=1;k<levels.length;k++){
        const bottom=levels[k]+.89, top=Math.min((levels[k+1]??b.h)-.47,bottom+1.41);
        room.windows.push({...bay,bottom,top});
      }
      if(fracture)fitGallery(room);
    }
    if(map===0&&fracture===3&&shopWindows.has(id)){
      const [face,u]=shopWindows.get(id);
      room.windows.push({face,u,width:1.4,bottom:1,top:2.24});
    }
    addWalls(room);
    return room;
  }

  // Breakable matches need separate collision IDs for each load-bearing
  // segment. Keep the same floor outline and never quarter a stair landing.
  function quarter(span) {
    const x=(span.x0+span.x1)/2, z=(span.z0+span.z1)/2;
    return [0,1,2,3].map(quadrant=>({...span,span,quadrant,
      x0:quadrant&1?x:span.x0, x1:quadrant&1?span.x1:x,
      z0:quadrant&2?z:span.z0, z1:quadrant&2?span.z1:z}));
  }
  function fractureRoom(room,nextPane) {
    const {id,box:b,ceiling,thickness}=room;
    room.roof={i:id,role:"roof",x0:b.x0,x1:b.x1,z0:b.z0,z1:b.z1,y0:ceiling,h:b.h};
    // One load-bearing roof per compact town lot leaves 26+ slots for
    // transient collision. Its falling sections still fracture independently.
    room.roofs=room.map===0 ? [room.roof] : quarter(room.roof);
    if(room.map===1)room.parts=room.parts.flatMap(p=>p.role==="floor"&&p.x1-p.x0>4&&p.z1-p.z0>4?quarter(p):[p]);
    if(room.map===1&&room.levels.length!==3)
      for(const p of room.parts)if(p.role==="wall")p.material="metal";
    // Glass has a query-only slot outside the WASM collider range.
    for (const w of room.windows) {
      const nx=w.face==="+x"?1:w.face==="-x"?-1:0,nz=w.face==="+z"?1:w.face==="-z"?-1:0;
      const x=b.cx+nx*(b.w-thickness)*.5+nz*w.u,z=b.cz+nz*(b.d-thickness)*.5-nx*w.u;
      const hx=nx?.014:w.width/2,hz=nz?.014:w.width/2;
      Object.assign(w,{i:nextPane++,role:"glass",x0:x-hx,x1:x+hx,z0:z-hz,z1:z+hz,y0:w.bottom,h:w.top});
    }
    return nextPane;
  }
  // Old Town upper rooms. The east side of each street is a half-turn of the
  // west side. Keep each pair's walking space identical, including the return
  // beside the narrow single at Tanners' Lane.
  //
  // [head wall, centre offset along world Z (X walls) or X (Z walls),
  //  mattress width, mattress length]. Offsets are relative to the room centre.
  function vellaraBedPlan(room) {
    if(room.map!==0 || room.levels.length!==2)return;
    const plan={
       4:["-x",-2.45,1.44,2.04], // Wine Street
       8:["+z",-.63,1.28,2.00],  // Market Street house
      10:["-x",2.86,1.40,2.02],  // Bakers' Row house
      12:["+z",-2.58,1.44,2.04], // Well Street
      14:["-z",1.00,1.36,2.02],  // Little Square
      16:["-z",.98,1.12,1.97],   // Market Street shop
      18:["-x",1.96,1.06,1.97],  // Arcade
      20:["-z",1.20,1.22,2.00],  // Bakers' Row shop
      22:["+z",-1.67,.92,1.95]   // Tanners' Lane
    }[room.id&~1];
    if(!plan)return;
    const [wall,offset,width,length]=plan, b=room.box, y0=room.levels[1];
    const turn=room.id%2?-1:1, sign=(wall[0]==="+"?1:-1)*turn;
    const face=(sign>0?"+":"-")+wall[1], onX=wall[1]==="x";
    const centre=(onX?b.cz:b.cx)+turn*offset, half=width/2+.07;
    const head=b[wall[1]+(sign>0?"1":"0")]-sign*(room.thickness+.10);
    const foot=head-sign*(length+.08+.06), lo=Math.min(head,foot), hi=Math.max(head,foot);
    return {role:"bed",face,width,length,y0,h:y0+.57,...(onX?
      {x0:lo,x1:hi,z0:centre-half,z1:centre+half}:
      {x0:centre-half,x1:centre+half,z0:lo,z1:hi})};
  }

  const durability={bed:95,cabinet:95,roof:240,floor:220,landing:165,wall:170,divider:175,step:90,rail:60,
    dispatch:70,records:95,pallet:65,service:110,switchgear:85,cart:75,rack:115};

  function install(X,h) {
    const rooms=new Map(),shellIds=new Set(), layout={rooms,shellIds,revision:null};
    // Replays without a revision and servers without the same collision
    // contract keep their original sealed buildings and their original art.
    if(!h.floorplan || h.remoteAppearance)return layout;
    if(h.floorplan!==revision || !supports(h.map) || X.sim_map_id()!==h.map)
      throw Error("Unsupported building layout");
    if(h.bedrooms!==undefined&&(h.map!==0||h.bedrooms!==1||h.fracture!==3))
      throw Error("Unsupported bedroom layout");
    const beds=[];
    const count=X.sim_box_count(), base=X.sim_boxes()>>>2;
    const f=new Float32Array(X.memory.buffer), kinds=new Int32Array(f.buffer);
    const destructible=h.fracture!==undefined;
    if(h.cascade!==undefined&&!hasCascade(h.map,h.fracture,h.cascade))throw Error("Unknown structural dynamics");
    if(destructible && !hasFracture(h.map,h.fracture))throw Error("Unknown structural layout");
    let required=count,nextPane=capacity;
    // Physics stores six floats and an int, while sim_boxes exposes seven
    // floats. Guard the pinned sim ABI and preflight every room before writes.
    for(const record of maps[h.map]) {
      const i=record[0], row=base+7*i, body=nativeBase+7*i, kind=f[row+6];
      if(i<0 || i>=count || rooms.has(i) || ![2,24].includes(kind) ||
          kinds[body+6]!==kind || X.sim_box_hp(i)>0)throw Error("Building mismatch "+i);
      for(let j=0;j<6;j++)if(f[row+j]!==f[body+j])throw Error("Building bounds mismatch "+i);
      const [x0,y0,z0,x1,top,z1]=f.subarray(row,row+6);
      const box={i,kind,x0,y0,z0,x1,h:top,z1,cx:(x0+x1)/2,cz:(z0+z1)/2,w:x1-x0,d:z1-z0};
      const room=build(h.map,box,record,h.fracture);
      if(box.w>40 || box.d>40 || room.levels.some((y,k)=>(room.levels[k+1]??top)-.16-y<1.9))
        throw Error("Insufficient headroom "+room.name);
      for(const p of room.parts) {
        const w=p.x1-p.x0,d=p.z1-p.z0;
        if(!(w>.1 && w<=40 && d>.1 && d<=40 && p.h>p.y0))throw Error("Invalid "+p.role+" in "+room.name);
      }
      if(destructible)nextPane=fractureRoom(room,nextPane);
      if(h.bedrooms){
        const bed=vellaraBedPlan(room);
        if(bed)beds.push({room,bed});
      }
      required+=room.parts.length+(room.roofs?.length||0);
      rooms.set(i,room);
    }
    required+=beds.length;
    if(required>capacity)throw Error("Building layout requires "+required+" native slots");
    if(nextPane>1023)throw Error("Too many window panes");
    for(const {id,box:b,parts,ceiling,roofs} of rooms.values()) {
      // Preserve the permanent ID, height and any existing roof ladders.
      // Refresh the whole footprint through the native nav update path.
      // On a segmented roof, retire the old full-footprint collider just
      // as the sim does for a lost panel. Keep its ID for the original art.
      f[nativeBase+7*id+1]=f[base+7*id+1]=roofs?-60:ceiling;
      if(roofs)f[nativeBase+7*id+4]=f[base+7*id+4]=-59;
      const temp=X.sim_sc_box_add(b.cx,b.cz,b.w/2,b.d/2,ceiling,b.h,0);
      if(temp<0)throw Error("Roof refresh failed");
      X.sim_sc_box_remove(temp);
      for(const p of roofs?[...parts,...roofs]:parts) {
        const index=X.sim_sc_box_add((p.x0+p.x1)/2,(p.z0+p.z1)/2,
          (p.x1-p.x0)/2,(p.z1-p.z0)/2,p.y0,p.h,destructible?durability[p.role]:0);
        if(index<0)throw Error("Native collider allocation failed");
        p.i=index;
        shellIds.add(index);
      }
    }
    // Allocate last. Existing roofs, stairs and breakable panels keep their
    // native IDs. Older recordings omit bedrooms and preserve the old count.
    for(const {bed:p,room} of beds){
      p.i=X.sim_sc_box_add((p.x0+p.x1)/2,(p.z0+p.z1)/2,
        (p.x1-p.x0)/2,(p.z1-p.z0)/2,p.y0,p.h,durability.bed);
      if(p.i<0)throw Error("Native bed allocation failed");
      shellIds.add(p.i);
      room.parts.push(p);
    }
    layout.destructible=destructible;
    if(h.cascade!==undefined)layout.cascade=h.cascade;
    layout.revision=destructible?revision+"-fracture"+h.fracture:revision;
    if(beds.length)layout.revision+="-bedrooms1";
    return layout;
  }
  function locate(layout,x,y,z) {
    for(const {box:b,name,levels,ceiling} of layout.rooms.values()) {
      if(x<b.x0 || x>b.x1 || z<b.z0 || z>b.z1 || y>ceiling || y<b.y0-.2)continue;
      const id=name.replace(/ house$| Block$/,"");
      if(levels.length===1)return id;
      let level=0;
      while(level+1<levels.length && y>=(levels[level+1]+levels[level])*.5)level++;
      return id+" · L"+level;
    }
    return "";
  }
  return {revision,supports,fractureVersion,hasFracture,cascadeVersion,hasCascade,install,locate};
})();
