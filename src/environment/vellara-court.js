// A film of moisture lingers under the low limestone wall in the east
// court. Size each run from the actual plinths. These two static spans
// have no structural events, so their contact field survives a match.
function vellaraCortile(boxes){
  const cobble=MAT.rivieraCobble;
  const cross=boxes.find(b=>b.kind===3&&b.x0===19&&b.x1===23&&Math.abs(b.z0-.7)<.001);
  const leg=boxes.find(b=>b.kind===3&&Math.abs(b.x0-19.1)<.001&&b.z0===-2.5);
  const old=cobble.userData.court;
  if(!cross||!leg||cross.z0!==leg.z1||cross.y0!==0||leg.y0!==0){
    if(old){
      old.uLeafMask.value.dispose();
      delete cobble.userData.court;
      cobble.needsUpdate=true;
    }
    return;
  }
  if(!BK.piazzaVine)piazzaTreeSurfaces();
  const groups=[],occupied=[],colors=["#9a5e34","#815834","#b38a4e","#a4482c","#816631","#736336"];
  function leaves(x,z,along,count,seed){
    const r=rng32(seed),cluster=[];
    const distance=(a,b,item)=>Math.hypot(Math.max(0,item.x0-a,a-item.x1),
      Math.max(0,item.z0-b,b-item.z1));
    for(let attempt=0;attempt<120&&cluster.length<count;attempt++){
      const length=.071+.084*r(),radius=.75*length;
      const u=.7*(r()-.5),v=.033+radius+.27*r()**2;
      const a=x+(along?u:v),b=z+(along?v:u);
      if(Math.min(distance(a,b,cross),distance(a,b,leg))<radius||
         occupied.some(p=>Math.hypot(a-p.x,b-p.z)<radius+p.radius))continue;
      const g=vellaraFallenLeaf(length,r);
      g.computeBoundingBox();
      g.translate(0,-g.boundingBox.min.y,0);
      g.computeVertexNormals();
      const ry=r()*2*Math.PI;
      put("piazzaVine",g,a,.0015,b,colors[Math.floor(r()*colors.length)],{ry});
      const item={x:a,z:b,ry,g,radius};
      occupied.push(item);cluster.push(item);
    }
    if(cluster.length)groups.push(cluster);
  }
  FerroOwners.grounded(()=>{
    leaves(cross.x1-.35,cross.z1,true,7,2407);
    leaves(cross.x0+.29,cross.z1,true,5,7315);
    leaves(leg.x1,leg.z1-.37,false,9,1285);
    leaves(leg.x1,leg.z0+.48,false,4,217);
  });
  // Reuse the immutable field on restarts. Each room has its own mask,
  // so covering a threshold never removes the shadow in the court.
  if(old)return;
  const shade=vellaraWindfall(groups);
  shade.map.name="East court leaf contact and sunlight";
  const bounds=b=>new THREE.Vector4(b.cx,b.cz,.5*b.w,.5*b.d);
  cobble.userData.court={
    uCourtCross:{value:bounds(cross)},uCourtLeg:{value:bounds(leg)},
    uLeafMask:{value:shade.map},uLeafCentres:{value:shade.centres}
  };
  cobble.needsUpdate=true;
}
