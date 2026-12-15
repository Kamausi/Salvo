// Dryopteris and Festuca from tools/studio/rootcause.cjs. These are
// ordinary townHerb batches, with the same wind and matching depth pass.
const vellaraFronds=(()=>{
  const keys=["fern","tussock"];
  function read(bytes){
    const parts=readTintedProps(bytes,keys.length*3);
    let j=0;
    for(const species of keys)for(let i=0;i<3;i++){
      const g=parts[j++],vertices=g.attributes.position.count;
      const wind=g.userData.bladeWeight=new Float32Array(vertices);
      for(let j=0;j<vertices;j++)wind[j]=g.attributes.uv.getY(j)*(species==="fern"?.008:.013);
      propSources.set("rootcause_"+species+i,g);
    }
  }
  return function grow(species,x,y,z,yaw=0,scale=1,seed=0){
    if(MAPID!==0)return;
    if(!keys.includes(species)||!Number.isInteger(seed)||!(scale>0&&Number.isFinite(scale)))
      throw Error("Invalid Old Town frond variant");
    const key="rootcause_"+species+((seed>>>0)%3);
    if(!propSources.has(key))
      read(new Uint8Array(assetBytes("@@SALVO_ASSET:assets/props/vellara/rootcause/fronds.bin@@")));
    townVerge.prepare();
    const g=propSources.get(key),weight=g.userData.bladeWeight;
    // Batch.add copies UVs immediately. Derive displacement from the original
    // weights each time, so a small clump never inherits a large one's gust.
    for(let i=0;i<weight.length;i++)g.attributes.uv.setY(i,scale*weight[i]);
    put("townHerb",g,x,y,z,"#ffffff",{ry:yaw,sx:scale,sy:scale,sz:scale});
  };
})();
