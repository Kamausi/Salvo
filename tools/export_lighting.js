// Runs in the offline Classic harness after the real level has been built.
// Sample the static opaque batches in world space, preserving tint and skylight.
// The diffuse solution includes the intact structural shell. Moving objects,
// foliage cutouts and loose barricades only contribute live shadows.
() => {
  const theme=THEMES[MAPID], size=128, probes=32, spacing=2*HALF/probes;
  const color=(css,gain)=>lin(css).toArray().map(c=>gain*c);
  const sun=color(theme.sunCol,theme.sunI);
  const sky=color(theme.hemiSky,.65*theme.hemiI);
  const horizon=color(theme.fog,.8*theme.hemiI);
  // The previous second plane at 3 m fell inside Wine Street's 2.94–3.10 m
  // deck. Place two layers below the lowest deck and two in the upper rooms.
  const env=[[probes,4,probes],[-HALF+.5*spacing,.5,-HALF+.5*spacing],
    [spacing,MAPID===0?1.7:2.5,spacing],theme.sun,sun,horizon,sky];
  // Sidecar indices use the native owners, so the same rows can be
  // traced with the roof missing or with the upper decks missing too.
  // Keep the original scene and its byte hash independent of this index.
  const rows=[],supports={roof:[],deck:[]},layers=new Map(),upperCabinets=new Set();
  if(MAPID===0)for(const r of floorplan.rooms.values()){
    for(const p of r.roofs||[])layers.set(p.i+1,supports.roof);
    const slabs=r.parts.filter(p=>p.role==='floor'||p.role==='landing');
    for(const p of slabs)layers.set(p.i+1,supports.deck);
    // A desk lamp belongs to the cabinet batch. Only an upper cabinet
    // standing on a removable slab loses its light in the open variant.
    for(const p of r.parts)if(p.role==='cabinet'){
      const x=(p.x0+p.x1)/2,z=(p.z0+p.z1)/2;
      if(slabs.some(s=>s.h===p.y0&&s.x0<=x&&x<=s.x1&&s.z0<=z&&z<=s.z1))
        upperCabinets.add(p.i+1);
    }
  }
  const fmt=values=>values
    .map(v=>Number(v.toFixed(5))).join(' ');
  const vertex=(u,v)=>[HALF*(2*u-1),0,HALF*(2*v-1),u,v];
  const ground=color(theme.hemiGround,.59);
  // Project a horizontal receiver onto the native floor. Skip the individual
  // coplanar weathering layers in the scene to prevent coincident ray hits.
  rows.push(fmt([...vertex(0,0),...vertex(0,1),...vertex(1,0),...ground,0,0,0,1]));
  rows.push(fmt([...vertex(1,0),...vertex(0,1),...vertex(1,1),...ground,0,0,0,1]));
  // The opal wall fittings are tessellated into pieces below the exporter
  // area threshold. Represent their light with a diffuse patch over the
  // opal and its shallow reflector. Use the very same placement as the mesh.
  if (MAPID===0)for(const room of floorplan.rooms.values()){
    for(const storey of vellaraRoomLayout(room)){
      const installation=vellaraRafterPlan(room,storey);
      const pendant=installation?.pendant;
      if(pendant){
        const {x,y,z}=pendant;
        const slab=installation.slabs?.find(p=>x>=p.x0&&x<=p.x1&&z>=p.z0&&z<=p.z1);
        if(slab)layers.get(slab.i+1)?.push(rows.length,rows.length+1);
        const corners=[[-1,-1],[1,-1],[1,1],[-1,1]].map(([a,b])=>[x+a*.127,y-.025,z+b*.127,-1,-1]);
        for(const [a,b,c] of [[0,1,2],[0,2,3]])
          rows.push(fmt([...corners[a],...corners[b],...corners[c],.73,.64,.48,11.5,7.65,3.68,0]));
      }
      for(const {y,run:{f,u},rosette} of storey.lamps){
        if(rosette){
          // Diffuse equivalent of the opal behind the bronze. Use a round
          // emitter just clear of the spindle with the same total flux as
          // the tube fixture. Perforations are resolved by the game mesh.
          const r=.108,n=12,area=.5*n*r*r*Math.sin(2*Math.PI/n);
          const flux=.152*.324/area;
          const point=(dx,dy)=>{
            const [x,z]=fpoint(f,u+dx,.061);
            return [x,y+dy,z,-1,-1];
          };
          const edge=i=>point(r*Math.cos(2*Math.PI*i/n),r*Math.sin(2*Math.PI*i/n));
          for(let i=0;i<n;i++)
            rows.push(fmt([...point(0,0),...edge(i),...edge(i+1),.68,.64,.58,
              10*flux,6.82*flux,3.55*flux,0]));
          continue;
        }
        const corners=[[-1,-1],[1,-1],[1,1],[-1,1]].map(([a,b])=>{
          const [x,z]=fpoint(f,u+a*.076,.061);
          return [x,y+b*.162,z,-1,-1];
        });
        for(const [a,b,c] of [[0,1,2],[0,2,3]])
          rows.push(fmt([...corners[a],...corners[b],...corners[c],.68,.64,.58,10,6.82,3.55,0]));
      }
    }
  }
  // The small opal strips use an unlit runtime material. Export the
  // downward face of each diffuser with the same length and placement.
  if(MAPID===0)for(const {f,u,y,out,half} of vellaraBench.emitters(worldGroup)){
    const corners=[[-1,-1],[1,-1],[1,1],[-1,1]].map(([a,b])=>{
      const [x,z]=fpoint(f,u+a*half,out+b*.017);
      return [x,y-.017,z,-1,-1];
    });
    for(const [a,b,c] of [[0,1,2],[0,2,3]])
      rows.push(fmt([...corners[a],...corners[b],...corners[c],.8,.7,.49,8.8,5.24,2.24,0]));
  }
  if(MAPID===1)for(const room of floorplan.rooms.values()){
    for(const {x,y,z,w,d} of ferroRoomLights(room)){
      const corners=[[-1,-1],[1,-1],[1,1],[-1,1]].map(([a,b])=>[x+a*w*.5,y,z+b*d*.5,-1,-1]);
      for(const [a,b,c] of [[0,1,2],[0,2,3]])
        rows.push(fmt([...corners[a],...corners[b],...corners[c],.62,.61,.58,7.4,5.45,3.36,0]));
    }
  }
  const patch=document.createElement('canvas');
  patch.width=patch.height=12;
  const ctx=patch.getContext('2d',{willReadFrequently:true});
  const colors=new Map();
  function pigment(m){
    if(m===MAT.vellaraPavers&&!colors.has(m))colors.set(m,vellaraSurfaces.pavingMean());
    if(colors.has(m))return colors.get(m);
    const result=m.color.toArray();
    const tex=m.map;
    if(tex && !tex.isDataTexture && tex.image?.width){
      ctx.clearRect(0,0,12,12);
      ctx.drawImage(tex.image,0,0,12,12);
      const rgba=ctx.getImageData(0,0,12,12).data;
      for(let k=0;k<3;k++){
        let sum=0;
        for(let i=k;i<rgba.length;i+=4){
          const c=rgba[i]/255;
          sum+=tex.colorSpace===THREE.SRGBColorSpace?Math.pow(c,2.2):c;
        }
        result[k]*=sum/144;
      }
    }
    colors.set(m,result);
    return result;
  }
  const a=new THREE.Vector3(),b=a.clone(),c=a.clone(),e=a.clone(),f=a.clone();
  const decks=new Set();
  if(MAPID===0)for(const r of floorplan.rooms.values()){
    for(const p of r.parts)if(p.role==='floor'||p.role==='landing')decks.add(p.i+1);
    for(const p of r.roofs||[r.box])decks.add(p.i+1);
  }
  const movable=tag=>tag>0&&!floorplan.shellIds.has(tag-1)&&!floorplan.rooms.has(tag-1);
  // Match vellaraAccounts' warm transfer at the tracer's radiance ceiling.
  const taskLight=[12,12*.654,12*.316],dark=[0,0,0];
  worldGroup.updateMatrixWorld(true);
  worldGroup.traverseVisible(obj=>{
    const m=obj.material,g=obj.geometry;
    if(obj.userData.salvoCloth||obj.userData.salvoInsect||!obj.isMesh||obj.isInstancedMesh||!g||g.isInstancedBufferGeometry||
       !m?.isMeshStandardMaterial||m.transparent||m.alphaTest||m.userData.blades||m===MAT.vellaraLinen)return;
    const {position,bid,color,deckTint}=g.attributes;
    // Room spill and ambient occlusion are lighting, not reflectance.
    // Alpha is reserved for live contact. Zero means ordinary vertex colour.
    function reflectance(i,ch){
      return deckTint?.array[i*4+3]?deckTint.array[4*i+ch]/255:color.array[3*i+ch];
    }
    const albedo=pigment(m),emission=m.emissive.toArray().map(v=>v*m.emissiveIntensity);
    const opal=MAPID===0&&m===MAT.vellaraLedgerOpal;
    // The top and underside grids have small triangles by design. Keep
    // both, using known slab IDs to exclude small props in the same batch.
    const grid=MAPID===0&&(m===MAT.vellaraBoards||m===MAT.vellaraPavers||m===MAT.valeStone||m===MAT.valeLime);
    const idx=g.index?.array;
    const count=idx?.length??position.count;
    for(let t=0;t<count;t+=3){
      const i=idx?idx[t]:t,j=idx?idx[t+1]:t+1,k=idx?idx[t+2]:t+2;
      if(bid && (movable(bid.getX(i))||movable(bid.getX(j))||movable(bid.getX(k))))continue;
      a.fromBufferAttribute(position,i).applyMatrix4(obj.matrixWorld);
      b.fromBufferAttribute(position,j).applyMatrix4(obj.matrixWorld);
      c.fromBufferAttribute(position,k).applyMatrix4(obj.matrixWorld);
      if(Math.max(a.y,b.y,c.y)<.038 || Math.min(a.y,b.y,c.y)>32)continue;
      const edge=HALF+10;
      if(Math.min(a.x,b.x,c.x)>edge||Math.max(a.x,b.x,c.x)<-edge||
         Math.min(a.z,b.z,c.z)>edge||Math.max(a.z,b.z,c.z)<-edge)continue;
      // Omit sub-decimetre detail. Its shadows belong to the live renderer.
      const area=e.subVectors(b,a).cross(f.subVectors(c,a)).lengthSq();
      let le=emission;
      if(opal){
        // The tilted diffuser is smaller than the usual export threshold.
        // Only its downward cap emits. Keep the back and bevel opaque since
        // the tracer samples emission from either side of each triangle.
        if(area<1e-18)continue;
        le=e.y<0&&e.y*e.y>.81*area?taskLight:dark;
      }else if(area<.007&&!(grid&&bid&&decks.has(bid.getX(i))&&e.y*e.y>.999*area&&area>.000001))continue;
      const kd=albedo.map((v,ch)=>{
        const tint=color && m.vertexColors ?
          (reflectance(i,ch)+reflectance(j,ch)+reflectance(k,ch))/3 : 1;
        return Math.max(.008,Math.min(.86,v*tint*(1-.75*m.metalness)));
      });
      const support=bid?(opal&&upperCabinets.has(bid.getX(i))?supports.deck:layers.get(bid.getX(i))):null;
      if(support) support.push(rows.length);
      rows.push(fmt([a.x,a.y,a.z,-1,-1,b.x,b.y,b.z,-1,-1,c.x,c.y,c.z,-1,-1,...kd,...le,0]));
    }
  });
  if(rows.length<128)throw Error('Missing opaque geometry in lighting export');
  return {supports,scene:[size+' '+rows.length,...rows].join('\n')+'\n',env:env.map(fmt).join('\n')+'\n'};
}
