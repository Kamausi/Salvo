// Permanent deliveries sit on the ground tiles. The step is a lookup key
// for this room's lighting run only, never a parent of the delivery.
function vellaraDeliveryPlots(room,layout,items){
  const ground=layout?.[0],stair=room.stairZone;
  if(room.map!==0||ground?.level!==0||ground.floor!==room.levels[0]||
     !stair||!room.edge||room.routes[0]?.length!==2)return [];
  // Kind, tangent from the interior wall centre, full width and depth,
  // gap behind. Tangent stays the same on the opposite half of the map.
  const sites={
    4:[["bench",-2.54,1.22,.30,.09],["empties",.44,1.284,.32,.08]],
    8:[["fruit",.10,1.15,.31,.09]],
    10:[["trough",.30,1.22,.305,.09]],
    12:[["well",.26,1.25,.32,.09]],
    16:[["rush",.22,.98,.32,.09]]
  }[room.id&~1];
  if(!sites)return [];
  const {floor,sides}=ground,east=room.box.cx>0,base=floor+.017;
  const steps=room.parts.filter(p=>p.role==="step"&&p.y0===floor&&Number.isInteger(p.i)&&p.i>=0);
  if(!steps.length)return [];
  const plots=[],occupied=items.filter(p=>!p.level);
  for(const [kind,u,w,d,gap] of sites){
    const bench=kind==="bench",id=bench?(east?"+x":"-x"):room.edge;
    const wall=sides.find(s=>s.f.id===id)?.f;
    if(!wall||Math.abs(u)+w/2>wall.W/2)continue;
    // Use the tread itself for the setback. The stairwell bounds also
    // include the empty ground approach where only the bench belongs.
    const [cx,cz]=fpoint(wall,u,0);
    const riser=bench?steps.reduce((p,q)=>p.h<q.h?p:q):steps.find(p=>
      wall.nx?cz>=p.z0&&cz<=p.z1:cx>=p.x0&&cx<=p.x1);
    if(!riser)continue;
    const back=bench?0:wall.nx>0?riser.x1-cx:wall.nx<0?cx-riser.x0:
      wall.nz>0?riser.z1-cz:cz-riser.z0;
    const [x,z]=fpoint(wall,u,back+gap+d/2);
    const hx=(wall.nx?d:w)/2,hz=(wall.nx?w:d)/2;
    const a={x0:x-hx,x1:x+hx,z0:z-hz,z1:z+hz};
    const overlaps=p=>p.x1>a.x0&&p.x0<a.x1&&p.z1>a.z0&&p.z0<a.z1;
    if(overlaps(stair)||occupied.some(overlaps)||
       room.parts.some(p=>p.h>base&&p.y0<base+(bench?1.20:.65)&&overlaps(p)))continue;
    const distance=p=>Math.hypot(Math.max(a.x0-p.x,0,p.x-a.x1),Math.max(a.z0-p.z,0,p.z-a.z1));
    if(room.routes.flat().some(p=>Math.abs(p.y-floor)<.025&&distance(p)<.60))continue;
    // Keep full door approaches and sightlines into the shop open.
    if(sides.some(({f,bays})=>{
      const dx=x-f.cx,dz=z-f.cz,along=dx*f.tx+dz*f.tz;
      const front=dx*f.nx+dz*f.nz-(f.nx?hx:hz);
      return front<0||bays.some(b=>front<(b.door?1.38:1.04)&&
        Math.abs(along-b.u)<b.width/2+.29+(f.nx?hz:hx));
    }))continue;
    plots.push({kind,f:face(id,x,z,wall.nx,wall.nz,w),base,riser,east});
    occupied.push(a);
  }
  return plots;
}
