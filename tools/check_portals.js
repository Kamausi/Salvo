// Run in the actual Three.js world after batching. A gap in the collider
// alone does not prove the window, shutter, counter or shop sign was cut.
() => {
  if(THREE.REVISION!=='187'||THREE.ColorManagement.enabled)
    throw Error('Unexpected Classic Three.js revision or colour pipeline');
  const volumes=[], problems=new Set();
  for (const r of floorplan.rooms.values()) {
    for (const d of r.doors.concat(r.windows)) {
      const f=facesOf(r.box).find(face=>face.id===d.face);
      const bottom=d.bottom??r.box.y0, top=d.top??bottom+d.height;
      const [x,z]=fpoint(f,d.u,.08);
      const w=d.width*.5-.15;
      const dx=f.nx?.38:w, dz=f.nz?.38:w;
      const bounds=new THREE.Box3(new THREE.Vector3(x-dx,bottom+.08,z-dz),
        new THREE.Vector3(x+dx,top-.095,z+dz));
      volumes.push({bounds,window:!!d.top,owner:d.i+1,triangles:0,label:r.id+d.face+' @ '+bottom});
    }
  }
  const tri=new THREE.Triangle(), aabb=new THREE.Box3();
  worldGroup.updateMatrixWorld(true);
  worldGroup.traverseVisible(o=>{
    if(!o.isMesh || o.isInstancedMesh || o.geometry.isInstancedBufferGeometry)return;
    const g=o.geometry, p=g.attributes.position, idx=g.index?.array;
    const mat=Object.keys(MAT).find(k=>MAT[k]===o.material) || o.name || o.material.type;
    if(MAPID===0 && ['vellaraGlass','rivieraGlass'].includes(mat))
      throw Error('Scenery atlas rendered in Old Town');
    const pane=mat==='ferroCasement';
    if(pane && (!o.material.transparent || o.material.opacity>.32 || o.material.opacity<=0 ||
        o.material.side!==THREE.DoubleSide || o.material.depthWrite))throw Error('Incorrect pane material');
    if(!g.boundingBox)g.computeBoundingBox();
    aabb.copy(g.boundingBox).applyMatrix4(o.matrixWorld);
    const local=volumes.filter(v=>aabb.intersectsBox(v.bounds));
    if(!local.length)return;
    const read=(v,i)=>v.fromBufferAttribute(p,idx?idx[i]:i).applyMatrix4(o.matrixWorld);
    for(let i=0, n=idx?idx.length:p.count; i<n; i+=3){
      read(tri.a,i);read(tri.b,i+1);read(tri.c,i+2);
      aabb.makeEmpty().expandByPoint(tri.a).expandByPoint(tri.b).expandByPoint(tri.c);
      let matched=false;
      for(const v of local){
        if(!v.bounds.intersectsBox(aabb)||!v.bounds.intersectsTriangle(tri))continue;
        if(v.window && pane){
          v.triangles++;
          matched=true;
          if(MAPID===0&&floorplan.destructible){
            for(let k=i;k<i+3;k++)
              if(g.attributes.bid?.getX(idx?idx[k]:k)!==v.owner)
                problems.add('Mismatched glass owner '+v.label);
          }
        }else if(!v.window||mat!=="ferroMullion")problems.add(v.label+' '+mat);
      }
      if(MAPID===0 && pane && !matched)problems.add('Unregistered glazing');
    }
  });
  if(MAPID===1||floorplan.destructible)for(const v of volumes){
    if(!v.window)continue;
    if(!v.triangles)problems.add('Missing glass '+v.label);
    if(MAPID===0&&v.triangles!==2)problems.add('Expected one sheet '+v.label);
  }
  // Read the packed model's final world positions, not its input transform.
  // The matched Well Street counters must carry both vessels with them.
  if(MAPID===0&&floorplan.destructible){
    const jug=worldGroup.children.find(m=>m.material===MAT.vellaraEwer);
    if(!jug?.geometry.attributes.bid||!jug.material.normalMap||!jug.material.roughnessMap||
        jug.material.aoMap?.channel!==2||!jug.geometry.attributes.uv2||
        jug.material.map?.colorSpace!==THREE.SRGBColorSpace||
        jug.material.aoMap.colorSpace!==THREE.NoColorSpace||
        jug.geometry.attributes.uv2===jug.geometry.attributes.uv||
        !jug.material.envMap?.isPMREMTexture||!jug.material.envMap.isCubeTexture)
      throw Error("Missing Well Street glaze or structural owner");
    for(const mat of [MAT.balance_weight,MAT.balance_pan]){
      const brass=worldGroup.children.find(m=>m.material===mat);
      if(!brass?.geometry.attributes.bid||!mat.map||!mat.normalMap||!mat.aoMap||
          mat.roughnessMap!==mat.metalnessMap||mat.aoMap!==mat.metalnessMap||
          mat.aoMap.channel!==0||mat.aoMap.colorSpace!==THREE.NoColorSpace||
          mat.map.colorSpace!==THREE.SRGBColorSpace||mat.normalMap.colorSpace!==THREE.NoColorSpace||
          mat.envMap!==jug.material.envMap||!mat.map.flipY)
        throw Error("Missing brass balance material, probe or owner");
    }
    const {position:p,bid}=jug.geometry.attributes,visits=new Map();
    for(const id of [12,13]){
      const room=floorplan.rooms.get(id);
      const q=room.parts.find(p=>p.role==="cabinet"&&p.y0===room.box.y0);
      visits.set(q.i+1,{q,y0:Infinity,top:-Infinity,n:0});
    }
    for(let i=0;i<p.count;i++){
      const group=visits.get(bid.getX(i)),x=p.getX(i),y=p.getY(i),z=p.getZ(i);
      if(!group)throw Error("Pitcher assigned to the wrong surface");
      const {q}=group;
      if(x<q.x0||x>q.x1||z<q.z0||z>q.z1)throw Error("Pitcher overhang");
      group.y0=Math.min(group.y0,y);group.top=Math.max(group.top,y);group.n++;
    }
    for(const {n,y0,top,q} of visits.values()){
      if(!n||Math.abs(y0-q.h-.018)>.0001||Math.abs(top-y0-.278)>.0001)
        throw Error("Pitcher scale or contact failed on "+q.i);
    }
  }
  if(problems.size)throw Error('Occluded apertures '+Array.from(problems).join(', '));
  return volumes.length;
}
