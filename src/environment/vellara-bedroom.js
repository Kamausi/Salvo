// One repeat per metre. The twill alternates direction across narrow ribs.
// Warp and weft irregularities survive mip filtering under raking daylight.
function vellaraBedspread(g,w,h){
  const r=rng32(80531),cloth=g.createImageData(w,h),d=cloth.data;
  const thread=n=>Float32Array.from({length:n},()=>r()*9-4.5);
  const warp=thread(w),weft=thread(h);
  for(let y=0,k=0;y<h;y++)for(let x=0;x<w;x++){
    const chevron=Math.abs((x%32)-16);
    const twill=Math.cos((chevron+y)*Math.PI*.5);
    const yarn=(x&1?5:-5)+(y&1?-3:3);
    const tone=226+warp[x]+weft[y]+8*twill+yarn+22*(r()-.5);
    d[k++]=tone+3;d[k++]=tone;d[k++]=tone-5;d[k++]=255;
  }
  g.putImageData(cloth,0,0);
}

function vellaraBedroom(room,part){
  freightMaterial("vellaraDuck",512,256,vellaraDuck,.31,0,.91);
  freightMaterial("vellaraBedspread",512,512,vellaraBedspread,.45,0,.94);
  const {x0,x1,z0,z1,y0:floor,width,length}=part;
  const wall=facesOf(room.box).find(f=>f.id===part.face);
  // Head rail and footboard project 8 and 6 cm beyond the ticking.
  const start=length*.5-.01,nx=-wall.nx,nz=-wall.nz;
  const f=face(wall.id,(x0+x1)*.5-start*nx,(z0+z1)*.5-start*nz,nx,nz,width);
  const seed=room.id*1609+(room.id>>1)*313;
  vellaraBedstead(f,0,floor,width,length,seed);
  // Bake diffuse spill into the folds, using the actual openings and
  // fittings. Sharp sunlight and occlusion come from the world shadow pass.
  const storey=vellaraRoomLayout(room)[1];
  const windows=storey.sides.flatMap(({f,bays})=>bays.map(bay=>{
    const [x,z]=fpoint(f,bay.u,0);
    return {x,z,y:(bay.bottom+bay.top)*.5,area:bay.width*(bay.top-bay.bottom)};
  }));
  const lamps=storey.lamps.slice();
  const pendant=vellaraRafterPlan(room,storey)?.pendant;
  if(pendant)lamps.push(pendant);
  function bounce(g){
    const {position:p,normal:n}=g.attributes;
    const gain=g.userData.hearthLight,rgb=g.userData.roomRadiance=new Float32Array(p.count*3);
    for(let i=0;i<p.count;i++){
      const x=f.cx+f.tx*p.getX(i)+f.nx*p.getZ(i),z=f.cz+f.tz*p.getX(i)+f.nz*p.getZ(i);
      const y=floor+p.getY(i),nx=f.tx*n.getX(i)+f.nx*n.getZ(i),nz=f.tz*n.getX(i)+f.nz*n.getZ(i);
      let sky=0,warm=0;
      for(const w of windows){
        const dx=w.x-x,dy=w.y-y,dz=w.z-z,r2=dx*dx+dy*dy+1;
        const incident=(dx*nx+dy*n.getY(i)+dz*nz)/Math.sqrt(r2);
        sky+=w.area*(.52+Math.max(0,incident))/r2;
      }
      for(const l of lamps)warm+=1/(1+.25*((l.x-x)**2+(l.y-y)**2+(l.z-z)**2));
      const k=(gain?.[i]??1)*(.88+.12*Math.max(0,n.getY(i)));
      sky=Math.min(1.55,sky);
      rgb[i*3]  =k*(1.38+1.7*warm+.85*sky);
      rgb[i*3+1]=k*(1.14+.94*warm+1.01*sky);
      rgb[i*3+2]=k*(.89+.33*warm+1.18*sky);
    }
  }
  vellaraBedLinen(f,0,floor,width,length,seed,bounce);
}
