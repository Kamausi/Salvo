// One immutable contact graph per room, in metres. Edges point from the
// supporting part to its load. The solver knows nothing about render batches,
// mutable native collider slots or the order in which parts were authored.
const SalvoSupport = (() => {
  const ground = .025, seam = .02;
  // Coordinates make a Float32 round-trip through the native box table.
  // Do not let that error turn a corner or a shared edge into a bearing face.
  const epsilon = .000004;
  const structure = new Set([
    "wall", "panel", "divider", "pier", "column", "post", "beam",
    "lintel", "floor", "landing", "slab", "roof", "step"
  ]);
  const spans = new Set([
    "wall", "panel", "beam", "lintel", "floor", "landing", "slab", "roof", "step"
  ]);

  function bears(a,b) {
    // A rail, cabinet or pallet can fall with a floor, but cannot prop it up.
    if (!structure.has(a.role)) return false;
    if (a.role === "step" && b.role !== "step" && structure.has(b.role)) return false;
    const x = Math.min(a.x1,b.x1) - Math.max(a.x0,b.x0);
    const z = Math.min(a.z1,b.z1) - Math.max(a.z0,b.z0);
    if (x < -seam-epsilon || z < -seam-epsilon) return false;

    // Any real patch of bearing counts, including a narrow window pier.
    if (x > epsilon && z > epsilon && a.y0 < b.y0 && a.h < b.h &&
        Math.abs(a.h-b.y0) <= seam+epsilon) return true;

    // A beam or plate joined to a pier can span sideways. Do not hang a
    // lower course from an upper one or bridge open space between treads.
    if (!spans.has(b.role) || a.y0 > b.y0+epsilon) return false;
    const y = Math.min(a.h,b.h) - Math.max(a.y0,b.y0);
    const alongX = Math.min(Math.abs(a.x1-b.x0),Math.abs(b.x1-a.x0));
    const alongZ = Math.min(Math.abs(a.z1-b.z0),Math.abs(b.z1-a.z0));
    return y > epsilon && ((x > epsilon && alongZ <= seam+epsilon) ||
                           (z > epsilon && alongX <= seam+epsilon));
  }

  function build(parts) {
    const nodes = [...parts].sort((a,b) => a.i-b.i);
    const index = new Map(), roots = [], edges = [];
    for (const [k,p] of nodes.entries()) {
      if (!Number.isSafeInteger(p.i) || index.has(p.i)) throw Error("Invalid support ID " + p.i);
      if (![p.x0,p.y0,p.z0,p.x1,p.h,p.z1].every(Number.isFinite) ||
          !(p.x1 > p.x0 && p.h > p.y0 && p.z1 > p.z0)) throw Error("Invalid support bounds " + p.i);
      index.set(p.i,k);
      if (p.y0 <= ground+epsilon) roots.push(k);
      edges.push([]);
      // Room-sized plans are small. Evaluate each pair just once on load.
      for (let j=0;j<k;j++) {
        if (bears(nodes[j],p)) edges[j].push(k);
        if (bears(p,nodes[j])) edges[k].push(j);
      }
    }

    const ids = nodes.map(p => p.i);
    const live = new Uint8Array(ids.length), seen = new Uint8Array(ids.length);
    const queue = new Uint32Array(ids.length);
    // Revisit roots after a whole removal batch. Neighbour counts alone
    // leave a disconnected ring of panels supporting itself indefinitely.
    function settle() {
      seen.fill(0);
      let n=0;
      for (const k of roots) if (live[k]) {
        seen[k]=1;
        queue[n++]=k;
      }
      for (let i=0;i<n;i++) {
        for (const k of edges[queue[i]]) if (live[k] && !seen[k]) {
          seen[k]=1;
          queue[n++]=k;
        }
      }
      const fallen=[];
      for (let k=0;k<ids.length;k++) if (live[k] && !seen[k]) {
        live[k]=0;
        fallen.push(ids[k]);
      }
      return fallen;
    }

    // An initially ungrounded component starts inactive. Reset reproduces
    // that same state. Unknown and previously removed IDs are no-ops.
    live.fill(1);
    settle();
    const initial=live.slice();
    return {
      active(id) { return live[index.get(id)] === 1; },
      reset() { live.set(initial); },
      remove(requested) {
        let changed=false;
        for (const id of requested) {
          const k=index.get(id);
          if (live[k]) { live[k]=0; changed=true; }
        }
        return changed ? settle() : [];
      }
    };
  }
  return {build};
})();
