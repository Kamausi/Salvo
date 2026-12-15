// Shared Pier 07 environment with Classic's player, actors, match and camera.
const SalvoPier=(()=>{
  let code,boxes,pendingWorld;
  function modules(THREE){
    /*@@SALVO_PIER_MODULES@@*/
  }
  function bytes(text){
    if(Uint8Array.fromBase64)return Uint8Array.fromBase64(text);
    const data=atob(text),out=new Uint8Array(data.length);
    for(let i=0;i<data.length;i++)out[i]=data.charCodeAt(i);
    return out;
  }
  function authored(T,build){
    // Pier authors sRGB colors through THREE.Color. Classic's preconverted
    // palette disables that conversion globally. Limit it to synchronous work.
    const previous=T.ColorManagement.enabled;
    try{
      T.ColorManagement.enabled=true;
      return build(code??=modules(T));
    }finally{T.ColorManagement.enabled=previous;}
  }
  function colliders(){
    // Simulation requests the layout before buildWorld mounts the scenery.
    // Keep this generation through synchronous setup, then only retain the
    // small set of bounds for restarts and replay loads.
    if(!boxes){
      pendingWorld=authored(THREE,p=>p.world.world());
      boxes=pendingWorld.colliders;
      Promise.resolve().then(()=>{pendingWorld=null;});
    }
    return boxes.map(({min,max})=>({min:min.slice(),max:max.slice()}));
  }

  function mount({THREE:T,renderer,scene,camera,group,layers,low=false}){
    const root=new T.Group(),size=renderer.getDrawingBufferSize(new T.Vector2());
    root.name='Vellara / Pier 07';
    let w=size.x,h=size.y,disposed=false,loaded=false,error;
    const pictures={value:null},profiles={value:null};
    const {pass,colliders,baked,grid}=authored(T,p=>{
      const data=pendingWorld??p.world.world();
      pendingWorld=null;
      boxes=data.colliders;
      const faces=p.scatter.scatterFaces(p['debris-worker'].debris(data.colliders));
      for(const f of faces)data.tris.push(f);
      const {baked,grid}=p.surfaces.radiance(bytes(p.lightmap).buffer,bytes(p.probes).buffer);
      const sun=new T.Vector3(.58,.62,-.53).normalize();
      const pass=p.engine.waterfront({renderer,scene,camera,group:root,sun,w,h,low,data,
        surfaces:{pictures,profiles,baked,grid}});
      return {pass,colliders:data.colliders,baked,grid};
    });
    group.add(root);
    // These two texture arrays are shared with Old Town and survive map changes.
    Promise.resolve(layers).then(shared=>{
      if(disposed)return;
      pictures.value=shared.pictures.value;
      profiles.value=shared.profiles.value;
      loaded=true;
    }).catch(e=>{error=e;});
    function ready(){
      if(error)throw error;
      return loaded&&!disposed;
    }
    function render(dt){
      if(!ready())return;
      renderer.getDrawingBufferSize(size);
      if(size.x<1||size.y<1)return;
      if(w!==size.x||h!==size.y){
        w=size.x;h=size.y;pass.resize(w,h);
      }
      const auto=renderer.autoClear,tone=renderer.toneMapping,shadows=renderer.shadowMap.enabled;
      try{
        renderer.autoClear=true;
        renderer.toneMapping=T.NoToneMapping;
        // The waterfront depth pass supplies its own filtered sunlight.
        renderer.shadowMap.enabled=false;
        pass.render(dt);
      }finally{
        renderer.autoClear=auto;
        renderer.toneMapping=tone;
        renderer.shadowMap.enabled=shadows;
      }
    }
    function dispose(){
      if(disposed)return;
      disposed=true;
      group.remove(root);
      pass.dispose();
      baked.value.dispose();grid.value.dispose();
      const materials=new Set();
      root.traverse(o=>{
        if(o.geometry)o.geometry.dispose();
        if(o.material)materials.add(o.material);
      });
      for(const material of materials){
        material.uniforms?.paint?.value.dispose();
        material.dispose();
      }
      root.clear();
    }
    return {render,ready,dispose,reset:pass.reset,stats:pass.stats,colliders};
  }
  return {mount,colliders};
})();
