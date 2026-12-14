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
    ]
  };
  const supports = id => Number.isInteger(id) && Object.hasOwn(maps,id);
  const capacity = 700, nativeBase = 180448 / 4;

  function addStraight(room,edge,reverse) {
    const {box:b, thickness:t, levels, parts, routes}=room;
    const onX=edge.endsWith("x"), dir=reverse?-1:1, inward=edge[0]==="+"?-1:1;
    const length=(onX?b.d:b.w)-2*t, width=(onX?b.w:b.d)-2*t;
    const span=1.19, top=levels[1], rise=top-levels[0], n=Math.ceil(rise/.222);
    const run=Math.min(.284*(n-1), length-2.14), going=run/(n-1);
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
    if(Math.min(b.w,b.d)<4.9)return;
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

  function build(map,b,[id,name,heights,edge,reverse,bays]) {
    const doors=bays.map(([face,u,width,height])=>({face,u,width,height}));
    const levels=[b.y0,...heights.map(h=>b.y0+h)];
    const room={id,map,name,box:b,doors,levels,edge,reverse,thickness:.18,ceiling:b.h-.16,
      parts:[],routes:[],windows:[],stairZone:null};
    if(levels.length>1) {
      if(!addStraight(room,edge,reverse) && !addReturnStairs(room,edge,reverse))
        throw Error("No stair fits "+name);
      const {face,u,width}=doors[0];
      // Keep the tower's clock above its principal entrance. Look out of
      // the side gallery instead, on the wall opposite the stair core.
      const bay=levels.length===3 ? {face:edge==="+x"?"-x":"+x",u:0,width:1.14} : {face,u,width};
      for(let k=1;k<levels.length;k++) {
        const bottom=levels[k]+.89,top=Math.min((levels[k+1]??b.h)-.47,bottom+1.41);
        room.windows.push({...bay,bottom,top});
      }
      if(map===0)fitGallery(room);
    }
    addWalls(room);
    return room;
  }

  function install(X,h) {
    const rooms=new Map(),shellIds=new Set(), layout={rooms,shellIds,revision:null};
    // Replays without a revision and servers without the same collision
    // contract keep their original sealed buildings and their original art.
    if(!h.floorplan || h.remoteAppearance)return layout;
    if(h.floorplan!==revision || !supports(h.map) || X.sim_map_id()!==h.map)
      throw Error("Unsupported building layout");
    const count=X.sim_box_count(), base=X.sim_boxes()>>>2;
    const f=new Float32Array(X.memory.buffer), kinds=new Int32Array(f.buffer);
    let required=count;
    // Physics stores six floats and an int, while sim_boxes exposes seven
    // floats. Guard the pinned sim ABI and preflight every room before writes.
    for(const record of maps[h.map]) {
      const i=record[0], row=base+7*i, body=nativeBase+7*i, kind=f[row+6];
      if(i<0 || i>=count || rooms.has(i) || ![2,24].includes(kind) ||
          kinds[body+6]!==kind || X.sim_box_hp(i)>0)throw Error("Building mismatch "+i);
      for(let j=0;j<6;j++)if(f[row+j]!==f[body+j])throw Error("Building bounds mismatch "+i);
      const [x0,y0,z0,x1,top,z1]=f.subarray(row,row+6);
      const box={i,kind,x0,y0,z0,x1,h:top,z1,cx:(x0+x1)/2,cz:(z0+z1)/2,w:x1-x0,d:z1-z0};
      const room=build(h.map,box,record);
      if(box.w>40 || box.d>40 || room.levels.some((y,k)=>(room.levels[k+1]??top)-.16-y<1.9))
        throw Error("Insufficient headroom "+room.name);
      for(const p of room.parts) {
        const w=p.x1-p.x0,d=p.z1-p.z0;
        if(!(w>.1 && w<=40 && d>.1 && d<=40 && p.h>p.y0))throw Error("Invalid "+p.role+" in "+room.name);
      }
      required+=room.parts.length;
      rooms.set(i,room);
    }
    if(required>capacity)throw Error("Building layout requires "+required+" native slots");
    for(const {id,box:b,parts,ceiling} of rooms.values()) {
      // Preserve the permanent ID, height and any existing roof ladders.
      // Refresh the whole footprint through the native nav update path.
      f[nativeBase+7*id+1]=f[base+7*id+1]=ceiling;
      const temp=X.sim_sc_box_add(b.cx,b.cz,b.w/2,b.d/2,ceiling,b.h,0);
      if(temp<0)throw Error("Roof refresh failed");
      X.sim_sc_box_remove(temp);
      for(const p of parts) {
        const index=X.sim_sc_box_add((p.x0+p.x1)/2,(p.z0+p.z1)/2,
          (p.x1-p.x0)/2,(p.z1-p.z0)/2,p.y0,p.h,0);
        if(index<0)throw Error("Native collider allocation failed");
        p.i=index;
        shellIds.add(index);
      }
    }
    layout.revision=revision;
    return layout;
  }
  return {revision,supports,install};
})();
