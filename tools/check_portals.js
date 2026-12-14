// Run in the actual Three.js world after batching. A gap in the collider
// alone does not prove the window, shutter, counter or shop sign was cut.
() => {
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
      volumes.push({bounds,window:!!d.top,glazed:false,label:r.id+d.face+' @ '+bottom});
    }
  }
  const tri=new THREE.Triangle(), aabb=new THREE.Box3();
  worldGroup.updateMatrixWorld(true);
  worldGroup.traverseVisible(o=>{
    if(!o.isMesh || o.isInstancedMesh || o.geometry.isInstancedBufferGeometry)return;
    const g=o.geometry, p=g.attributes.position, idx=g.index?.array;
    const mat=Object.keys(MAT).find(k=>MAT[k]===o.material) || o.name || o.material.type;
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
      for(const v of local){
        if(v.bounds.intersectsBox(aabb) && v.bounds.intersectsTriangle(tri))
          if(v.window && pane)v.glazed=true;
          else if(!v.window||mat!=="ferroMullion")problems.add(v.label+' '+mat);
      }
    }
  });
  if(MAPID===1)for(const v of volumes)if(v.window&&!v.glazed)problems.add('Missing glass '+v.label);
  if(problems.size)throw Error('Occluded apertures '+Array.from(problems).join(', '));
  return volumes.length;
}
