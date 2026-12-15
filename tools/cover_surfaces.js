// Test-only Old Town coverage after every requested PNG has been saved.
// Three compiles a material on its first visible draw. A close view of one
// shop can otherwise leave the other shops' unpaged source images in the
// inventory instead of the texture arrays that their shaders actually use.
() => {
  const names=new Map(Object.entries(MAT).map(([key,m])=>[m,key]));
  const pending=new Map(), turns=[];
  function current(m){
    const p=renderer.properties.has(m)&&renderer.properties.get(m);
    return p?.currentProgram && p.__version===m.version;
  }
  worldGroup.traverseVisible(o=>{
    if(!o.isMesh||o.isSkinnedMesh)return;
    // Match inspect_surfaces.js. A material array can include spare
    // slots or groups outside the active draw range. Neither will draw.
    const g=o.geometry, p=g.attributes.position;
    if(!p)return;
    const start=g.drawRange.start, end=Math.min(start+g.drawRange.count,g.index?.count??p.count);
    if(start>=end)return;
    const add=m=>{
      if(m?.visible&&!current(m)&&!pending.has(m))pending.set(m,o);
    };
    if(!Array.isArray(o.material))return add(o.material);
    for(const group of g.groups){
      if(Math.max(start,group.start)<Math.min(end,group.start+group.count))
        add(o.material[group.materialIndex]);
    }
  });
  const label=m=>names.get(m)||m.name||pending.get(m).name||m.type;
  const initial=Array.from(pending.keys(),label);
  if(!pending.size)return {initial,turns};

  // Turn in place from the last native eye. Aim through the bounds of
  // the remaining batches, greedily covering the most materials per turn.
  // Preserve frustum culling, normal program selection and the game camera.
  const view=camera.clone(false), clip=new THREE.Frustum(), matrix=new THREE.Matrix4();
  view.fov=74;
  view.updateProjectionMatrix();
  function aim(at){
    view.lookAt(at);
    view.updateMatrixWorld(true);
    clip.setFromProjectionMatrix(matrix.multiplyMatrices(view.projectionMatrix,view.matrixWorldInverse));
  }
  const gl=renderer.getContext(), post=POST.on();
  try{
    if(post)POST.begin();
    while(pending.size){
      let best=0, aimPoint;
      for(const mesh of pending.values()){
        // Match r187 Frustum.intersectsObject, including late-created
        // ordinary meshes and instanced meshes with their own bounds.
        const bounds=mesh.boundingSphere===undefined?mesh.geometry:mesh;
        if(bounds.boundingSphere===null)bounds.computeBoundingSphere();
        const point=bounds.boundingSphere.center.clone().applyMatrix4(mesh.matrixWorld);
        aim(point);
        let count=0;
        for(const o of pending.values())if(!o.frustumCulled||clip.intersectsObject(o))count++;
        if(count>best){best=count;aimPoint=point;}
      }
      if(!aimPoint)break;
      aim(aimPoint);
      renderer.clear();
      renderer.render(scene,view);
      const error=gl.getError();
      if(error||gl.isContextLost())throw Error('Surface coverage WebGL failure '+error);
      const drawn=[];
      for(const m of pending.keys())if(current(m)){
        drawn.push(label(m));
        pending.delete(m);
      }
      if(!drawn.length)break;
      turns.push({eye:view.position.toArray(),target:aimPoint.toArray(),fov:view.fov,drawn});
    }
  }finally{if(post)POST.restore();}
  if(pending.size)throw Error('Undrawn Old Town materials: '+Array.from(pending.keys(),label).join(', '));
  return {initial,turns};
}
