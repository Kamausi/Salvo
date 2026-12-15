// Four two-metre loom samples, each with a border outside the cut.
// The bare twill takes its dye from the bed. Printed quarters keep
// their cream ground. The atlas is shared between all 18 rooms.
const VELLARA_COVERLET_SIZE=2304;
function vellaraBedspread(g,w,h){
  const r=rng32(80531),cloth=g.createImageData(w,h),d=cloth.data;
  const thread=n=>Float32Array.from({length:n},()=>r()*14-7);
  const warp=thread(w),weft=thread(h);
  const width=w/2,height=h/2;
  // The dyes follow the original 1024-unit pattern per cut. Weave
  // the individual threads and knots at the full canvas density.
  const du=1024/width,dv=1024/height;
  // Count threads, including the slight wander of thick yarns. Each
  // set of rules is mirrored around a coloured central warp band.
  const ticking=Array.from({length:112},(_,i)=>{
    const a=Math.abs(i-56);
    if(a<9||a>=12&&a<15)return [81,103,120];
    if(a===10||a===17||a===22||a===46)return [134,145,144];
    if(a===31||a===32)return [155,92,69];
    if(a>41&&a<45)return [105,128,138];
    return [226,216,190];
  });
  const tartan=Array.from({length:128},(_,i)=>{
    const a=Math.abs(i-64);
    return a<12||a>15&&a<18?[122,57,40]:a===22||a===24?[192,142,89]:
      a>42&&a<48||a===50?[71,71,64]:[220,194,160];
  });
  const diamond=[[89,105,111],[138,146,132],
    [209,201,174],[79,94,100],[176,153,115],[94,115,123]];
  const wool=[227,224,217];
  for(let y=0,k=0;y<h;y++){
    const row=y*dv,drift=1.07*Math.sin(row*.025)+.7*Math.sin(row*.047);
    const b=Math.floor((y%height)*dv)+128;
    for(let x=0;x<w;x++){
      const a=Math.floor((x%width)*du+drift+128*112);
      let base=wool,second=wool;
      if(y<height){
        if(x>=width)base=second=ticking[a%112];
      }else if(x<width){
        base=tartan[a%128];
        second=tartan[b%128];
      }else{
        const line=Math.abs(a%56-28)+Math.abs(b%56-28);
        const gap=Math.abs(line-28);
        base=second=diamond[gap<2?2:gap<4?1:gap<6?3:gap>23?4:line>28?5:0];
      }
      const twill=((Math.abs((x%32)-16)+y)&3);
      const cross=twill>1?.74:.26;
      const knot=r()>.997?25:0;
      const grain=warp[x]+weft[y]+(twill===0?9:twill===2?-12:0)+
        (x&1?4:-4)+(y&1?-3:3)+29*(r()-.5)-knot;
      for(let c=0;c<3;c++)d[k++]=base[c]+cross*(second[c]-base[c])+grain;
      d[k++]=255;
    }
  }
  g.putImageData(cloth,0,0);
}

function vellaraBedroom(room,part){
  freightMaterial("vellaraDuck",1024,512,vellaraDuck,.31,0,.91);
  freightMaterial("vellaraBedspread",VELLARA_COVERLET_SIZE,VELLARA_COVERLET_SIZE,vellaraBedspread,.19,0,.94);
  // Standing at the footboard, the far hem is seen from underneath.
  MAT.vellaraBedspread.side=THREE.DoubleSide;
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
