// Two print runs share a single sheet. One drop spans two floral diamonds
// or four ticking stripes. The unprinted right margin supplies the reverse.
function vellaraWallPaperStock(g,w,h){
  const rand=rng32(192618),tau=Math.PI*2;
  g.save();g.scale(w/2048,h/1024);
  g.fillStyle="#f8ebce";g.fillRect(0,0,2048,1024);
  g.save();g.beginPath();g.rect(0,0,832,1024);g.clip();
  g.fillStyle="#ede4cf";g.fillRect(0,0,832,1024);
  function oval(x,y,a,b,angle,ink){
    g.beginPath();g.ellipse(x,y,a,b,angle,0,tau);
    g.fillStyle=ink;g.fill();
  }
  function sprig(){
    const leaf="#aba88d",vein="#d7cfb0",stem="#928f72";
    g.strokeStyle=leaf;g.lineWidth=5;
    g.beginPath();g.moveTo(0,163);g.bezierCurveTo(15,63,154,61,148,-4);
    g.bezierCurveTo(143,-64,39,-76,27,-153);g.stroke();
    g.lineWidth=2;g.beginPath();g.moveTo(8,162);
    g.bezierCurveTo(35,59,224,38,145,-44);g.stroke();
    // Each cut leaf has a darker foot and a fine split down the vein.
    for(const [x,y,a,s] of [[5,142,.54,.86],[41,85,1.27,.71],[62,78,.39,1],
      [95,54,1.41,.76],[114,34,.61,.63],[128,-38,-.12,.71],
      [93,-61,.15,1],[69,-80,1,.82],[49,-105,-.2,.74],[21,29,.63,.91]]){
      g.save();g.translate(x,y);g.rotate(a);g.scale(s,s);
      g.fillStyle=leaf;g.beginPath();g.moveTo(0,0);
      g.bezierCurveTo(-6,-19,16,-37,9,-62);
      g.bezierCurveTo(36,-36,30,-18,0,0);g.fill();
      g.strokeStyle=vein;g.beginPath();g.moveTo(0,0);g.quadraticCurveTo(20,-24,14,-47);g.stroke();
      oval(4,-6,3,12,.56,stem);g.restore();
    }
    for(let i=0;i<9;i++)oval(17+15*i,153-100*(i/8)**.62,2,3,.65,stem);
    for(let i=0;i<3;i++)oval(18+11*i,-112-i*14,5,6,0,"#af8766");
  }
  for(let j=0;j<=4;j++)for(let i=-1;i<3;i++){
    g.save();g.translate((i+.5*(j%2))*400+16,j*256);
    sprig();g.scale(-1,1);sprig();
    for(let a=0;a<8;a++){
      g.rotate(tau/8);
      oval(0,-23,9,21,.14,"#b89070");oval(0,-24,3,16,.07,"#d9c29d");
    }
    oval(0,0,13,13,0,"#978162");oval(0,0,7,7,0,"#dbba78");g.restore();
  }
  g.fillStyle="#eae1cc38";g.fillRect(0,0,832,1024);
  g.restore();

  // The quieter stock has a pair of narrow rules around a broad chalk
  // stripe. Small olive sprigs alternate with a rust-coloured seed head.
  g.save();g.translate(864,0);
  g.fillStyle="#efe8d5";g.fillRect(0,0,832,1024);
  for(let k=0;k<4;k++){
    const x=116+200*k;
    g.fillStyle="#d1d0ba";g.fillRect(x-43,0,86,1024);
    for(const s of [-1,1]){
      for(const [d,size,ink] of [[41,3,"#b4b397"],[46,4,"#eee1c9"],[52,2,"#b79e7f"],[63,6,"#c9c9b4"]]){
        g.fillStyle=ink;g.fillRect(x+s*d-size*.5,0,size,1024);
      }
      // Occasional breaks where wet paste lifted the thin ruling.
      for(let i=0;i<17;i++){
        g.fillStyle="#fff2d360";g.fillRect(x+51*s-3,rand()*1024,6,rand()**2*61);
      }
    }
    for(let y=64;y<1024;y+=128){
      const s=(y-64)%256?1:-1;
      g.strokeStyle="#a9ac94";g.lineWidth=2;
      g.beginPath();g.moveTo(x-8*s,y+42);
      g.quadraticCurveTo(x+16*s,y+8,x+4*s,y-26);g.stroke();
      for(let i=0;i<3;i++){
        const side=i%2?s:-s;
        oval(x+side*11,y+17-15*i,5,16,side*.82,"#a5aa90");
        oval(x+side*10,y+17-15*i,1,14,side*.82,"#d7d3b6");
      }
      oval(x+4*s,y-29,6,11,.17*s,"#bb9476");
      oval(x+3*s,y-31,2,8,.08*s,"#dfc5a1");
    }
  }
  g.restore();
  // Soft paper foxing, wrapped over the vertical repeat. The larger
  // ceiling stains are independent of the printed design on each wall.
  for(let i=0;i<2320;i++){
    const x=rand()*2048,y=rand()*1024,r=1+rand()**5*62;
    for(const cy of [y,y-h,y+h]){
      if(cy+r<0||cy-r>h)continue;
      const spot=g.createRadialGradient(x,cy,0,x,cy,r);
      spot.addColorStop(0,i%3?"#774c2914":"#fff6e133");
      spot.addColorStop(.61,i%3?"#8b62390a":"#fffbe915");
      spot.addColorStop(1,"#8b623900");
      g.fillStyle=spot;g.fillRect(x-r,cy-r,2*r,2*r);
    }
  }
  // The lap edge and the hairline highlight read even in oblique light.
  for(const [x,ink] of [[16,"#76543d77"],[19,"#fff8dcab"],[813,"#75432948"]]){
    g.fillStyle=ink;g.fillRect(x,0,3,1024);g.fillRect(x+864,0,3,1024);
  }
  for(let i=0;i<3400;i++){
    g.fillStyle=i%3?"#59371711":"#fffbe333";
    g.fillRect(rand()*2048,rand()*1024,1+rand()**6*5,2+rand()**7*52);
  }
  // Short pulp fibres and traces of the old ochre paste on the unprinted side.
  for(let i=0;i<6700;i++){
    const x=1728+rand()*316,y=rand()*1024;
    g.strokeStyle=i%3?"#7d55292d":"#ffffefb6";
    g.lineWidth=.6+rand()**3*2;
    g.beginPath();g.moveTo(x,y);
    g.lineTo(x+(rand()-.5)*9,y+1+rand()**4*16);g.stroke();
  }
  g.restore();
  const data=g.getImageData(0,0,w,h),p=data.data;
  for(let i=0;i<p.length;i+=4){
    const grain=(rand()-.5)*22-(rand()>.996?61:0);
    p[i]+=grain;p[i+1]+=grain;p[i+2]+=grain;
  }
  g.putImageData(data,0,0);
}

function vellaraWallpaper(room,storey,fittings=[]){
  if(storey.level!==1||room.map!==0)return;
  const bed=room.parts.find(p=>p.role==="bed");
  if(!bed)return;
  const {floor,top,rail,lamps,dressing=[]}=storey;
  const {f,bays}=storey.sides.find(s=>s.f.id===bed.face);
  const along=p=>((p.x0+p.x1)*.5-f.cx)*f.tx+((p.z0+p.z1)*.5-f.cz)*f.tz;
  const start=floor+rail+.023,end=top-.114,half=f.W*.5;
  const rand=rng32(29881+room.id*1063),pitch=.52,origin=-half-rand()*pitch;
  const colors=["#e7ceb6","#bdc6b4","#dbbda9","#c5beb0","#e2caa0","#c6c7b7"];
  const tint=colors[room.id%colors.length],drops=[],pivot=along(bed);
  // The paper register is independent of the wall cuts. Restrict every
  // polygon to its own pier, sill or lintel before assigning the owner.
  for(const p of room.parts){
    if(p.role!=="wall"||p.face!==f.id)continue;
    const u=along(p),w=(f.nx?p.z1-p.z0:p.x1-p.x0)*.5;
    const lo=Math.max(start,p.y0),hi=Math.min(end,p.h);
    const left=Math.max(-half,u-w),right=Math.min(half,u+w);
    if(hi-lo<.002)continue;
    for(let i=Math.floor((left-origin)/pitch);;i++){
      const seam=origin+i*pitch;
      if(seam>=right)break;
      const a=Math.max(left,seam),b=Math.min(right,seam+pitch);
      if(b-a>.001)drops.push({p,a,b,lo,hi,seam,i});
    }
  }
  if(!drops.length)return;
  freightMaterial("vellaraWallPaperStock",2048,1024,vellaraWallPaperStock,.095,0,.97);
  const plate=[5,9,10,16,19,20].includes(room.id)?880:16;

  // Moisture opens a seam beside the bed or at the window return.
  // Sheets can run behind cabinets. Only let them peel on uncovered drops.
  const fixed=fittings.filter(p=>p.f===f),candidates=[];
  // Allow for both brass stops and the moving hem. The widest panel
  // starts 63 mm past the opening and can sway another 23 mm sideways.
  for(const bay of bays)if(!bay.door)fixed.push({u:bay.u,w:bay.width+1});
  for(const d of drops){
    if(d.b-d.a<.36||d.hi-d.lo<.87)continue;
    for(const sign of [-1,1]){
      const edge=sign<0?d.a:d.b,mid=edge-.13*sign;
      if(Math.abs(mid-pivot)<bed.width*.5+.09)continue;
      if(dressing.some(p=>p.f===f&&Math.abs(p.u-mid)<p.w*.5+.19)||
          lamps.some(p=>p.run.f===f&&Math.abs(p.run.u-mid)<.29))continue;
      const reveal=Math.min(1,...bays.map(b=>Math.abs(Math.abs(mid-b.u)-b.width*.5-.39)));
      const score=Math.abs(Math.abs(mid-pivot)-1.26)+.67*reveal+rand()*.34;
      if(!fixed.some(p=>p.u+p.w*.5>d.a-.01&&p.u-p.w*.5<d.b+.01))
        candidates.push({d,sign,edge,score});
    }
  }
  candidates.sort((a,b)=>a.score-b.score);
  const first=candidates[0];
  if(first){
    first.d.rip=first.sign;
    const other=candidates.find(p=>Math.abs(p.edge-first.edge)>1.85);
    if(other)other.d.rip=other.sign*.52;
  }
  const phase=rand()*6.28;
  for(const {p,a,b,lo,hi,seam,i,rip=0} of drops){
    const w=b-a,h=hi-lo,amp=Math.abs(rip),sign=rip<0?-1:1;
    const radius=Math.min(.39+.24*rand(),h*.46)*Math.sqrt(amp);
    const mid=lo+radius+(h-2*radius)*(.15+.54*rand());
    // Put the fine rows at the split. Independent drop seeds keep a
    // relocated tear from moving all the other damp patches in a room.
    const chips=rng32(781*room.id+137*i),bias=chips()*.6-.3;
    const above=Math.ceil((hi-mid-radius)/.12),below=Math.ceil((mid-radius-lo)/.12);
    const cuts=Math.ceil(radius*2/.009);
    const nx=rip?29:4,ny=rip?above+cuts+below:Math.ceil(h/.145);
    const pulp=rip?new THREE.PlaneGeometry(1,1,2,cuts):null;
    if(pulp)pulp.userData.roomRadiance=new Float32Array(9*(cuts+1));
    const g=new THREE.PlaneGeometry(1,1,nx,ny);
    const {position:v,uv}=g.attributes;
    const rgb=g.userData.roomRadiance=new Float32Array(v.count*3);
    const register=.982+.023*Math.cos(i*3.6+phase);
    for(let j=0;j<=ny;j++){
      let y=hi-h*j/ny;
      if(rip){
        if(j<above)y=hi-(hi-mid-radius)*j/above;
        else if(j>above+cuts)y=lo+(mid-radius-lo)*(ny-j)/below;
        else y=mid+radius*(1-2*(j-above)/cuts);
      }
      const t=rip?(y-mid)/radius:2;
      const curve=Math.sqrt(Math.max(0,1-t*t));
      const grain=.013*Math.sin(31*t+i)+.006*Math.sin(61*t+phase)+.009*(chips()-.5);
      const chew=curve*amp*(.094+.028*Math.cos(t*5+phase)+.025*Math.sin(t*12+i)+grain);
      const curl=curve*amp*(.115+.017*Math.cos(t*6-phase)+.004*chips());
      // Bits of backing stayed in the paste on the other side of the seam.
      // Keep the torn edge inside the cut and the paper on its own wall.
      if(pulp&&j>=above&&j<=above+cuts){
        const width=Math.min(chew*.8,.002+curve*(.009+.006*Math.sin(t*19)+.024*chips()**4));
        for(let k=0;k<3;k++){
          const at=3*(j-above)+k,v=sign>0?1-k*.5:k*.5;
          const x=(sign>0?b:a)-sign*v*width;
          const shade=(.44+.47*v)*(.82+.25*chips());
          pulp.attributes.position.setXYZ(at,x,y,.0064);
          pulp.attributes.uv.setXY(at,.912+(x-seam)*.094,(y-start)/.65);
          pulp.userData.roomRadiance.set([shade,shade*.89,shade*.73],at*3);
        }
      }
      // The split opens into a roll, then a ragged, nearly flat return.
      // Give the long end a heavier sag without stretching the motif.
      const tongue=Math.exp(-(((t+.27-bias)*4.8)**2));
      const flap=Math.min((w-chew-curl-.018)*.48,curve*amp*(.029+.011*Math.sin(t*11)+.061*tongue+.012*(chips()-.5)));
      const angle=3.17+.115*Math.sin(t*4+phase),r=curl/angle;
      for(let k=0;k<=nx;k++){
        const index=j*(nx+1)+k,s=sign>0?k/nx:1-k/nx;
        const x=(sign>0?a:b)+sign*s*(w-chew);
        // Preserve arc length through a rolled edge. Remove the torn
        // wedge entirely, exposing the original lime finish underneath.
        const reach=(1-s)*(w-chew),lift=Math.max(0,curl+flap-reach);
        const free=Math.max(0,flap-reach),theta=r?(lift-free)/r:0;
        const u=x+sign*(r*Math.sin(theta)-lift+Math.cos(angle)*free);
        const z=r*(1-Math.cos(theta))+free*Math.sin(angle);
        v.setXYZ(index,u,y-free*(.13+.29*tongue),z+.0065);
        uv.setXY(index,(plate+800*(x-seam)/pitch)/2048,(y-start)/.65);
        const fade=.96+.044*Math.sin(u*6.7+phase)*Math.sin(y*4.1+u*1.3);
        const streak=.32+.23*Math.cos(u*7+phase)+.15*Math.sin(24*u+.4*y)+.12*Math.sin(u*39);
        const damp=(.32+.4*streak)*Math.exp(-(end-y)*(5-3*streak));
        const shadow=damp+.21*Math.exp(-15*(y-start))+.24*Math.exp(-8*(half-Math.abs(u)))+
          curve*.32*Math.exp(-19*Math.abs(reach-curl-flap));
        const grime=curve*Math.exp(-reach*86)*(.29+4*grain);
        const gain=register*Math.max(.22,fade-shadow-grime);
        let glow=0;
        for(const lamp of lamps){
          const dist=(lamp.x-f.cx-u*f.tx)**2+(lamp.z-f.cz-u*f.tz)**2+(lamp.y-y)**2;
          glow+=.19/(.19+dist)*Math.max(0,1-dist/5);
        }
        rgb.set([gain+glow,gain+.68*glow-.064*damp,gain+.34*glow-.17*damp],index*3);
      }
    }
    g.computeVertexNormals();
    FerroOwners.withId(p.i+1,()=>{
      fput("vellaraWallPaperStock",g,f,0,0,0,tint);
      if(!rip)return;
      fput("vellaraWallPaperStock",pulp,f,0,0,0,"#e2c9a1");
      // Only the lifted triangles need backs. Reverse their winding and
      // sample the unprinted stock so the motif cannot show in reverse.
      const back=g.clone(),indices=[],faces=g.index.array;
      for(let k=0;k<faces.length;k+=3){
        const l=faces[k],m=faces[k+1],n=faces[k+2];
        if(Math.max(v.getZ(l),v.getZ(m),v.getZ(n))>.00651)indices.push(n,m,l);
      }
      back.setIndex(indices);
      const {normal,uv:paper}=back.attributes;
      for(let k=0;k<v.count;k++){
        paper.setX(k,.86+(uv.getX(k)-plate/2048)*.32);
        normal.setXYZ(k,-normal.getX(k),-normal.getY(k),-normal.getZ(k));
      }
      fput("vellaraWallPaperStock",back,f,0,0,0,"#fff5df");
    });
  }
  return f.id;
}
