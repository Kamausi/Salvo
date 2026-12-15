// Kogus CC0 vessels at their authored scale. The shelf fitter supplies the
// real crown height and wall owner. Keep the jug handles parallel to the
// ledge so they clear the plaster and remain legible against the wall.
const vellaraCrockery=(()=>{
  const jug=[
    "@@SALVO_ASSET:assets/props/vellara/kogus/jug.bin@@",
    "@@SALVO_ASSET:assets/props/vellara/kogus/jug_diff.webp@@",
    "@@SALVO_ASSET:assets/props/vellara/kogus/jug_nor_gl.webp@@",
    "@@SALVO_ASSET:assets/props/vellara/kogus/jug_arm.webp@@"
  ],bowl=[
    "@@SALVO_ASSET:assets/props/vellara/kogus/bowl.bin@@",
    "@@SALVO_ASSET:assets/props/vellara/kogus/bowl_diff.webp@@",
    "@@SALVO_ASSET:assets/props/vellara/kogus/bowl_nor_gl.webp@@",
    "@@SALVO_ASSET:assets/props/vellara/kogus/bowl_arm.webp@@"
  ];
  const places=new Map([
    [4,[[jug,-.185,Math.PI],[bowl,.12,1.8]]],
    [5,[[jug,.146,0]]],
    [12,[[jug,.212,Math.PI]]],
    [13,[[jug,-.108,0],[bowl,.19,-.8]]],
    [20,[[bowl,-.257,2.3],[bowl,.08,.2,"#f3e8d5"]]],
    [21,[[bowl,.072,-1.5]]]
  ]);
  // The top plank replaces the stock block with identical bounds. Give
  // the tracer enough samples across its top to resolve a 34 mm foot.
  function shelf(id,emit){
    const wine=id===4||id===5,h=wine?.018:.046,d=wine?.15:.131;
    const g=new THREE.BoxGeometry(1.024,h,d,108,1,16);
    const {position:p,normal:n,uv}=g.attributes;
    for(let i=0;i<p.count;i++){
      const x=p.getX(i),y=p.getY(i),z=p.getZ(i);
      const along=Math.abs(n.getX(i))>.5?z:x;
      const across=Math.abs(n.getY(i))>.5?z:y;
      uv.setXY(i,.211*id+along/2.4,.14*id+across/2.4);
    }
    emit("vellaraOak",g,0,-.5*h,wine?.09:.085,wine?"#bc9063":"#e7be94");
    for(const [kit,du,ry,tint="#ffffff"] of places.get(id)){
      // The broad jug heel clears the raised back of the Well shelves.
      const out=kit===jug&&(id===12||id===13)?.10:.096;
      const key=kit===jug?"vellaraJug":"vellaraBowl";
      emit(key,propGeometry(key,kit[0]),du,0,out,tint,{ry},kit);
    }
  }
  const ids=[...places.keys()];
  let data;
  function fit(id,f,u,top){
    const slot=ids.indexOf(id);
    if(slot<0)return false;
    vellaraOak();
    data??=new Uint8Array(assetBytes("@@SALVO_ASSET:assets/props/vellara/kogus/shelves.rgb@@"));
    const offsets=new DataView(data.buffer,data.byteOffset,data.byteLength);
    let at=offsets.getUint32(4*slot,true);
    shelf(id,(key,g,x,y,z,tint,o,kit)=>{
      const rgb=g.userData.roomRadiance=new Float32Array(3*g.attributes.position.count);
      for(let k=0;k<rgb.length;k++)rgb[k]=.16+.84*data[at++]/255;
      try{
        if(kit)placeProp(key,kit,f,u+x,top+y,z,false,1,{vessel:true,ry:o.ry,tint});
        else fput(key,g,f,u+x,top+y,z,tint);
      }finally{
        // Vessel geometry is reused on another shelf with different light.
        delete g.userData.roomRadiance;
      }
    });
    if(at!==offsets.getUint32(4*(slot+1),true)||at>data.length)
      throw Error("Rebake crockery shelf "+id);
    return true;
  }
  return Object.assign(fit,{shelf,ids});
})();
