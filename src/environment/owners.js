// Fallback for structural accessories authored in world/face coordinates.
// Explicit part ownership in the caller takes priority. Resolve at batch
// construction, never re-parent trim to a neighbour after a collapse.
const FerroOwners = (() => {
  const cache = new WeakMap();
  let current = null,permanent = false;

  function prepare(room) {
    const box=room.box, floor=box.y0, top=room.ceiling;
    const roof=room.roof?.i ?? room.id;
    const bands=Array.from({length:Math.ceil(top-floor)+1},()=>[]);
    // Bucket once by height. Include a metre on either side for cove
    // lights, hanging rails, clocks and the edges of window openings.
    const parts=room.parts.slice().sort((a,b)=>a.i-b.i);
    for (const p of parts) {
      const first=Math.max(0,Math.floor(p.y0-floor)-1);
      const last=Math.min(bands.length-1,Math.floor(p.h-floor)+1);
      for (let i=first;i<=last;i++) bands[i].push(p);
    }
    return {box,floor,top,roof:roof+1,tiles:room.roofs,parts,bands,skin:(room.thickness??.18)+.057};
  }

  function begin(room) {
    current=null;
    if (!room) return;
    current=cache.get(room);
    if (!current) {
      current=prepare(room);
      cache.set(room,current);
    }
  }

  // Fraction of the fitting beyond a candidate's bounds. Pad by a millimetre
  // so coplanar lettering and zero-thickness planes count as surface contact.
  function miss(a,b,l,r) {
    return Math.min(1,(Math.max(l-a-.001,0)+Math.max(b-r-.001,0))/Math.max(.001,b-a));
  }

  function owner(geo,matrix) {
    if (!current || permanent) return 0;
    const pos=geo.attributes.position,m=matrix.elements;
    // A geometry can be modelled in local space or already in world space.
    // Compute its actual transformed bounds (including rotations and scale)
    // without allocating boxes, vectors or a transformed geometry per draw.
    let x0=Infinity,y0=Infinity,z0=Infinity,x1=-Infinity,h=-Infinity,z1=-Infinity;
    for (let i=0;i<pos.count;i++) {
      const a=pos.getX(i),b=pos.getY(i),c=pos.getZ(i);
      const x=m[0]*a+m[4]*b+m[8]*c+m[12];
      const y=m[1]*a+m[5]*b+m[9]*c+m[13];
      const z=m[2]*a+m[6]*b+m[10]*c+m[14];
      x0=Math.min(x0,x);y0=Math.min(y0,y);z0=Math.min(z0,z);
      x1=Math.max(x1,x);h=Math.max(h,y);z1=Math.max(z1,z);
    }
    return resolve(x0,y0,z0,x1,h,z1);
  }

  function resolve(x0,y0,z0,x1,h,z1) {
    const {box,floor,top,bands,skin}=current;
    // Permanent ground finish and unrelated scenery have no part state.
    // Allow roof overhangs and small projecting facade fixtures.
    if (h<=floor+.026 || x0>box.x1+1 || x1<box.x0-1 ||
        z0>box.z1+1 || z1<box.z0-1) return 0;
    // Roof dressing follows the actual quadrant under its pivot. Exact
    // centre-line seams consistently use the positive half.
    const tile=(x0+x1>=box.x0+box.x1?1:0)+(z0+z1>=box.z0+box.z1?2:0);
    const roof=current.tiles?.[tile]?current.tiles[tile].i+1:current.roof;
    if (y0>=top-.012) return roof;

    const y=(y0+h)*.5, k=Math.min(bands.length-1,Math.max(0,Math.floor(y-floor)));
    const candidates=(h-y0>1.95)?current.parts:bands[k];
    const skinX=Math.min(x0-box.x0,box.x1-x1)<=skin;
    const skinZ=Math.min(z0-box.z0,box.z1-z1)<=skin;
    const ceilingGap=Math.max(0,top-h);
    let score=ceilingGap**2+.026, id=roof;
    for (let i=0;i<candidates.length;i++) {
      const p=candidates[i];
      // Desktop objects, including the raised lamp head, share the worktop
      // footprint. A nearby wall may be closer than the desk surface itself.
      if (p.role==="dispatch" && y0>=p.h-.002 && h<=p.h+.525 &&
          x0>=p.x0 && x1<=p.x1 && z0>=p.z0 && z1<=p.z1) return p.i+1;
      const dx=Math.max(p.x0-x1,x0-p.x1,0);
      const dy=Math.max(p.y0-h,y0-p.h,0);
      const dz=Math.max(p.z0-z1,z0-p.z1,0);
      const gap=dx*dx+dy*dy+dz*dz;
      if (gap>score) continue;
      // Touching faces at a sill or jamb can have identical distances.
      // Prefer the one supporting the largest share of this fitting.
      let cost=gap+.021*(miss(x0,x1,p.x0,p.x1)+miss(y0,h,p.y0,p.h)+miss(z0,z1,p.z0,p.z1));
      if (p.role==='wall') {
        const acrossX=p.face==='+x'||p.face==='-x';
        if ((acrossX && !skinX)||(!acrossX && !skinZ)) cost+=.035;
        // Keep long face trim on its parallel wall at building corners.
        if (acrossX?x1-x0>z1-z0+.1:z1-z0>x1-x0+.1) cost+=.006;
      }
      if (cost<score) { score=cost;id=p.i+1; }
    }
    return score<=1.05?id:0;
  }
  function at(x,y,z) {
    return current ? resolve(x,y,z,x,y,z) : 0;
  }

  // Recursive detail builders inherit the same handle until their scope
  // ends. Accept zero to restore geometric assignment for wall furniture.
  function withId(bid,build) {
    if (!current || !Number.isSafeInteger(bid)) return build();
    const saved=CUR_BID;
    CUR_BID=bid;
    try { return build(); }
    finally { CUR_BID=saved; }
  }

  function grounded(build){
    // Keep point lookups live for the wall lamps shading a permanent rug.
    const active=permanent;
    try { permanent=true;return withId(0,build); }
    finally { permanent=active; }
  }
  return {begin,end(){current=null;},owner,at,withId,grounded};
})();

// Legacy layouts and off-map silhouettes have no removable parts. A
// failed build cannot leak a room's IDs into the next building or street.
function ferroAssembly(room,build) {
  if (!room?.roof) return build();
  const firstLamp=LAMPS.length;
  FerroOwners.begin(room);
  try {
    return FerroOwners.withId(0,()=>{
      build();
      for (let i=firstLamp;i<LAMPS.length;i++) {
        const l=LAMPS[i], bid=FerroOwners.at(l[0],l[1],l[2]);
        if (bid) l[4]=bid-1;
      }
    });
  } finally { FerroOwners.end(); }
}
