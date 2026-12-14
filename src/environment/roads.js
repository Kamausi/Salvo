// Keep the existing dirt texture, AO, origin and routes. The strip's narrow
// axis carries two compressed wheel tracks and a feathered grass margin.
function rivieraDirtLane(group,aoAt,x0,x1,z0,z1,mat,tile,tint,y) {
  const alongX=x1-x0>z1-z0, length=alongX?x1-x0:z1-z0, half=(alongX?z1-z0:x1-x0)*.5;
  const start=alongX?x0:z0,center=alongX?(z0+z1)*.5:(x0+x1)*.5;
  const steps=Math.ceil(length/.62), columns=16, seed=x0*1.43+z0*.7;
  const p=[],uv=[],c=[],idx=[],base=lin(tint);
  if(MAPID===4)tile*=.64;
  const gauge=Math.min(.79,half*.47);
  for(let row=0;row<=steps;row++){
    const d=row*length/steps, u=start+d;
    const drift=.17*Math.sin(u*.31+seed)+.065*Math.sin(u*.85+seed);
    const shade=.94+.058*Math.sin(u*.65+seed)+.036*Math.sin(u*2);
    for(let j=0;j<=columns;j++){
      const q=j/columns*2-1;
      const edge=Math.abs(q), side=Math.sign(q);
      const chip=hash3(row,j,3,seed)-.5;
      // Share an edge displacement across each half-row. Independent jitter
      // at adjacent vertices can fold triangles on the narrower towpath.
      const ripple=.18*Math.sin(u*1.42+2*side)+.31*(hash3(row,side,2,seed)-.5)+.10*Math.sin(.41*u+side);
      const dist=q*(half+.11+edge*ripple)+drift*(1-edge);
      const x=alongX?u:center+dist,z=alongX?center+dist:u;
      const a=(Math.abs(dist-drift)-gauge)/.225;
      const rut=Math.exp(-a*a);
      const k=aoAt(x,z)*shade*(.99+.08*chip-.28*rut+.05*Math.cos(7*q));
      const fade=smooth(Math.min(1,Math.max(0,(1-edge)*3.45+chip*.55)));
      const i=p.length/3;
      p.push(x,y,z);uv.push(x/tile,-z/tile);
      c.push(base.r*k,base.g*k*(1-.045*rut),base.b*k*(1-.055*rut),edge===1?0:fade);
      if(row&&j){
        const a=i-columns-2;
        if(alongX)idx.push(a,a+1,i,a,i,i-1);
        else idx.push(a,i,a+1,a,i-1,i);
      }
    }
  }
  if(MAPID===4){
    const paths=parishThresholds.get(SOLIDS)||[];
    // A small splayed path from every actual gate to the lane, sharing its
    // world UVs. No extra terrain, ramps or collision under the avatar.
    if(alongX)for(const [x,z] of paths){
      const r=rng32(Math.round(x*78427+z*47743));
      const distance=Math.abs(z)-half+.89, width=.631+.145*r();
      if(distance<.71)continue;
      const sections=Math.ceil(distance/.31),sign=Math.sign(z), offset=r()-.5;
      for(let row=0;row<=sections;row++){
        const v=row/sections,centerX=x+offset*v+.084*Math.sin(v*6);
        const pointZ=z-v*distance*sign;
        for(let j=0;j<=6;j++){
          const u=(j-3)/3,pointX=centerX-u*sign*(width+.36*v*v+r()*.17);
          const k=aoAt(pointX,pointZ)*(.78+.15*r()),i=p.length/3;
          p.push(pointX,y-.003,pointZ);uv.push(pointX/tile,-pointZ/tile);
          c.push(k,k*.949,k*.882,.96*(1-u*u)*Math.min(1,(1-v)*6));
          if(row&&j)idx.push(i-8,i-1,i,i-8,i,i-7);
        }
      }
    }
    if(qLevel>1)parishMargins(group,aoAt,alongX,start,length,center,half,paths);
  }
  const g=new THREE.BufferGeometry();
  g.setAttribute("position",new THREE.Float32BufferAttribute(p,3));
  g.setAttribute("uv",new THREE.Float32BufferAttribute(uv,2));
  g.setAttribute("color",new THREE.Float32BufferAttribute(c,4));
  g.setIndex(idx);g.computeVertexNormals();
  mat.transparent=true;mat.depthWrite=false;mat.alphaTest=.02;
  const lane=new THREE.Mesh(g,mat);lane.name="rural-cart-track";
  lane.receiveShadow=true;group.add(lane);
}

// A 16-point civic wind rose. The fountain occupies the central 3.8 m;
// the long points and ring of tesserae remain visible at walking height.
function vellaraRose(g,w,h){
  const random=rng32(2491),tau=2*Math.PI;
  const teal="#315b5c", tile="#93513c", ivory="#e2d1ae", ink="#47423c";
  g.translate(w*.5,h*.5);g.scale(w/1024,h/1024);
  function ring(r,color,width){
    g.beginPath();g.arc(0,0,r,0,tau);g.lineWidth=width;g.strokeStyle=color;g.stroke();
  }
  function stone(path,fill,width=1.6,stroke=ink){
    g.fillStyle=fill;g.fill(path);g.lineWidth=width;g.strokeStyle=stroke;g.stroke(path);
  }
  g.beginPath();g.arc(0,0,508,0,tau);g.fillStyle="#ac977b";g.fill();
  // Cut inner paving in concentric courses, staggered to avoid long seams.
  for(let i=0;i<10;i++){
    const radius=166+27*i, count=Math.round(radius*.115);
    const seam=random()*tau/count;
    for(let j=0;j<count;j++){
      const a=seam+tau*j/count,b=a+tau/count, shade=random()*24;
      const p=new Path2D();p.arc(0,0,radius+27,a,b);p.arc(0,0,radius,b,a,true);p.closePath();
      stone(p,rgba(176+shade,158+shade,128+shade),1.35,"#847561");
    }
  }
  ring(188,ink,22);ring(188,ivory,15);ring(196,tile,6);
  for(let i=0;i<16;i++){
    g.save();g.rotate(i*tau/16);
    const long=i%2===0, tip=long?431:361, shoulder=long?57:36;
    const left=new Path2D(),right=new Path2D();
    for(const s of [-1,1]){
      const p=s<0?left:right;
      p.moveTo(0,-193);p.lineTo(s*shoulder,-275);p.lineTo(0,-tip);p.closePath();
    }
    stone(left,long?teal:tile,2);stone(right,long?ivory:"#ca9b61",2);
    g.beginPath();g.moveTo(0,-214);g.lineTo(0,-tip+12);g.strokeStyle="#b9965d";g.lineWidth=2.3;g.stroke();
    if(!long){
      g.beginPath();g.arc(0,-392,12,0,tau);g.fillStyle=teal;g.fill();g.strokeStyle=ink;g.stroke();
      g.beginPath();g.arc(0,-392,5,0,tau);g.fillStyle=ivory;g.fill();
    }
    g.restore();
  }
  ring(435,ink,8);ring(435,ivory,4);ring(461,teal,43);
  for(let i=0;i<64;i++){
    g.save();g.rotate((i+.5)*tau/64);
    const diamond=new Path2D("M -20 -461 L 0 -477 L 20 -461 L 0 -445Z");
    stone(diamond,i%2?"#c59a63":ivory,1.6);
    g.fillStyle=i%2?tile:teal;g.fillRect(-4,-465,8,8);
    g.restore();
  }
  ring(484,ink,6);ring(488,ivory,4);
  for(let i=0;i<92;i++){
    g.beginPath();g.arc(0,0,499,tau*i/92,tau*(i+.965)/92);
    g.lineWidth=16;g.strokeStyle=i%2?"#7c4936":"#b38461";g.stroke();
  }
  // Negative world Z is north. Text follows the paving, facing the street.
  for(const [i,heading] of ["N","E","S","W"].entries()){
    g.save();g.rotate(Math.PI+i*tau/4);
    const disk=new Path2D();disk.arc(0,459,31,0,tau);
    stone(disk,ivory,4,ink);g.fillStyle=teal;g.textAlign="center";
    g.font="bold 39px Georgia,serif";g.fillText(heading,0,473);
    g.restore();
  }
  // Hairline fractures, pale mineral veins, fine aggregate and chipped edges.
  g.save();g.beginPath();g.arc(0,0,507,0,tau);g.clip();
  for(let i=0;i<105;i++){
    g.save();g.rotate(random()*tau);g.translate(random()*680-340,180+random()*290);
    g.beginPath();g.moveTo(0,0);
    let x=0;
    for(let j=1;j<=10;j++){x+=random()*13-6;g.lineTo(x,j*5);}
    g.lineWidth=.7+random()*1.7;g.strokeStyle=i%4?"#fff1d63b":"#352c258c";g.stroke();g.restore();
  }
  g.restore();
  const image=g.getImageData(0,0,w,h), pixels=image.data;
  for(let i=0;i<pixels.length;i+=4){
    const f=(random()-.5)*31+(random()<.018?-39:0);
    pixels[i]+=f;pixels[i+1]+=f;pixels[i+2]+=f;
  }
  g.putImageData(image,0,0);
}

// Street-side limestone kerbs with a recessed gutter, paired iron grates,
// service bolts and green staining at the drain lips. Tile in the long axis.
function vellaraGutter(g,width,height){
  // The placement grid is in old stone courses. Rasterize the paths and
  // their weathering at native resolution, keeping the ironwork on the slots.
  const w=128,h=512;
  g.save();g.scale(width/w,height/h);
  const rand=rng32(9584);
  g.fillStyle="#5c5448";g.fillRect(0,0,w,h);
  for(let i=0;i<16;i++){
    const y=i*32, v=rand()*24;
    g.fillStyle=rgba(163+v,148+v,126+v);g.fillRect(1,y+1,33,30);
    g.fillStyle="#e4d6bc";g.fillRect(2,y+2,30,1.5);
    g.fillStyle=i%2?"#664b38":"#495758";g.fillRect(36,y+1,13,30);
    g.fillStyle=rgba(142+v,129+v,105+v);g.fillRect(102,y+1,25,30);
  }
  const trough=g.createLinearGradient(49,0,102,0);
  for(const [s,c] of [[0,"#c6b696"],[.12,"#6a6252"],[.55,"#575347"],[.91,"#8e835f"],[1,"#b8a181"]])
    trough.addColorStop(s,c);
  g.fillStyle=trough;g.fillRect(49,0,53,h);
  for(let i=0;i<1300;i++){
    g.fillStyle=i%3?"#493c2b40":"#f6dfa745";g.fillRect(rand()*w,rand()*h,rand()*3,rand()*5);
  }
  for(const y of [181,257]){
    g.fillStyle="#302e29";g.fillRect(48,y,55,74);
    g.fillStyle="#65635a";g.fillRect(50,y+2,51,70);
    g.fillStyle="#252623";g.fillRect(53,y+6,45,62);
    for(let j=0;j<8;j++){
      g.fillStyle="#777369";g.fillRect(52,y+8+j*8,47,3);
      g.fillStyle="#afac9b";g.fillRect(52,y+8+j*8,47,1);
    }
    for(const x of [51,74,98]){
      g.fillStyle="#515348";g.fillRect(x,y+3,3,68);
      g.fillStyle="#242825";g.fillRect(x,y+3,3,3);g.fillRect(x,y+68,3,3);
      for(const dy of [4.5,69.5]){
        g.beginPath();g.arc(x+1.5,y+dy,1.13,0,Math.PI*2);
        g.fillStyle="#807a66";g.fill();
        g.fillStyle="#403d35";g.fillRect(x+.7,y+dy-.27,1.6,.54);
      }
    }
  }
  g.restore();
  for(let i=0;i<46500;i++){
    const x=rand()*width,y=rand()*height;
    g.fillStyle=i%3?'#33291d4a':'#fff1c345';
    g.fillRect(x,y,.55+1.4*rand(),.74+1.31*rand());
  }
}

// A mortar bed follows the curves of the compass. The drains use their
// own iron and limestone profiles. Keep the same height signal in the
// visible pigment, the tangent-space slopes and the water-retention mask.
function vellaraRelief(map,rose){
  const {width:w,height:h}=map.image,ctx=map.image.getContext('2d');
  const image=ctx.getImageData(0,0,w,h),pixels=image.data;
  const height=new Float32Array(w*h),normal=new Uint8Array(4*w*h);
  const random=rng32(rose?314072:426915);
  const tau=2*Math.PI,innerRadius=431;
  const joints=new Float32Array(128);
  for(let i=0;i<joints.length;i++)joints[i]=random();
  const frac=x=>x-Math.floor(x);
  const edge=q=>Math.abs(frac(q)-.5)*-2+1;
  const soft=x=>smooth(Math.max(0,Math.min(1,x)));
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    const p=y*w+x,i=p*4;
    if(!pixels[i+3])continue;
    let lip=1,pigment=1,depth=0;
    const grit=random()-.5;
    if(rose){
      const dx=x-w/2+.5,dy=y-h/2+.5;
      const r=Math.sqrt(dx*dx+dy*dy);
      // The annulus follows staggered curved courses of hand-cut tesserae.
      // Keep the four cardinal plaques and the stars free of radial stripes.
      const angle=Math.atan2(dy,dx)/tau;
      const field=r<innerRadius;
      const course=field?6.75:5.35;
      const v=(r-166+.32*grit)/course;
      const row=Math.floor(v),shift=joints[row&127];
      const n=Math.max(1,Math.round(tau*(166+(row+.5)*course)/(course*1.22)));
      const u=angle*n+shift+.044*grit;
      const plaque=Math.hypot(Math.min(Math.abs(dx),Math.abs(dy)),Math.max(Math.abs(dx),Math.abs(dy))-459)<31;
      const gap=Math.min(edge(u)*1.18,edge(v));
      const chip=joints[(Math.floor(u)*31+row*17)&127];
      const nick=chip<.028?.42:.24;
      lip=plaque?.97:soft((gap-.012)/nick);
      pigment=plaque?1:.89+.2*chip;
      depth=.31*(chip-.5)+.55*(lip-1);
      if(r>496){
        const worn=soft((r-496)/12);
        pigment*=1-.14*worn;
        depth-=.25*worn;
      }
    }else{
      const u=(x+.5)*128/w,v=(y+.5)*512/h;
      const channel=u>=49&&u<102;
      const drain=v>=181&&v<255?v-181:v>=257&&v<331?v-257:-1;
      if(channel&&drain>=0){
        const slot=u>=53&&u<98&&drain>=6&&drain<68;
        const bar=[51,74,98].some(left=>u>=left&&u<left+3);
        lip=slot&&!bar&&drain%8>=3?0:1;
        depth=lip*.99;
      }else if(channel){
        const radial=(u-75.5)/26.5;
        lip=radial*radial;
        depth=lip*1.98;
      }else{
        lip=soft(Math.min(edge(v/32)*6,Math.abs(u-34),Math.abs(u-102),Math.abs(u-49)));
        depth=.92*lip;
        pigment=.92+.13*joints[Math.floor(v/32)];
      }
    }
    height[p]=depth*(rose?1:2.35)+.057*grit;
    const gain=pigment*(.74+.26*lip);
    for(let j=0;j<3;j++)pixels[i+j]=Math.min(255,pixels[i+j]*gain);
    normal[i+3]=Math.round(255*(1-lip));
  }
  ctx.putImageData(image,0,0);
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    const i=y*w+x, offset=4*i;
    const above=y?i-w:rose?i:i+(h-1)*w;
    const below=y<h-1?i+w:rose?i:i-(h-1)*w;
    // Texture upload flips the canvas rows. The vertical gradient follows V.
    const nx=(height[x?i-1:i]-height[x<w-1?i+1:i])*.5;
    const ny=(height[below]-height[above])*.5;
    const scale=127/Math.sqrt(1+nx*nx+ny*ny);
    normal[offset]=128+Math.round(nx*scale);
    normal[offset+1]=128+Math.round(ny*scale);
    normal[offset+2]=128+Math.round(scale);
  }
  const relief=new THREE.DataTexture(normal,w,h,THREE.RGBAFormat);
  relief.flipY=true;relief.generateMipmaps=true;
  relief.minFilter=THREE.LinearMipmapLinearFilter;relief.magFilter=THREE.LinearFilter;
  relief.wrapS=map.wrapS;relief.wrapT=map.wrapT;
  relief.anisotropy=ANISO;relief.needsUpdate=true;
  return relief;
}

// Build the two fixed-size maps once per client. Their shaders use the
// current map's GI and reflection uniforms even after leaving and returning.
const vellaraStoneMats=new Map();
function vellaraPaving(rose){
  if(vellaraStoneMats.has(rose))return vellaraStoneMats.get(rose);
  const map=rose?canvasTex(1024,1024,vellaraRose):canvasTex(512,2048,vellaraGutter);
  map.wrapS=THREE.ClampToEdgeWrapping;
  if(rose)map.wrapT=THREE.ClampToEdgeWrapping;
  const relief=vellaraRelief(map,rose);
  const material=new THREE.MeshStandardMaterial({map,normalMap:relief,
    normalScale:new THREE.Vector2(.92,.92),roughness:.84,vertexColors:true,
    alphaTest:rose?.5:0,polygonOffset:true,polygonOffsetUnits:-4,polygonOffsetFactor:-3});
  material.userData.civic=true;
  material.onBeforeCompile=atmosphereSurface;
  material.customProgramCacheKey=()=>'vellara-paving';
  markPaving(material);
  SHARED_TEX.add(map);SHARED_TEX.add(relief);SHARED_MATS.add(material);
  vellaraStoneMats.set(rose,material);
  return material;
}

// Pale stone turns across the market loading bays. The grating lies
// parallel to the door, just before the cases, on the original ground.
// Reuse the street batch so the run stays behind if the house collapses.
function vellaraMarketAprons(rooms,aoAt,points,index,colors,coords){
  for(const id of [8,9]){
    const room=rooms.get(id);
    if(!room)continue;
    const door=room.doors.find(d=>d.face.endsWith("z"));
    if(!door)continue;
    const f=facesOf(room.box).find(f=>f.id===door.face);
    function course(left,right,inner,outer,s,t){
      const n=Math.ceil((right-left)*5);
      for(let j=0;j<=n;j++){
        const u=left+(right-left)*j/n;
        for(let k=0;k<=3;k++){
          const out=inner+(outer-inner)*k/3,[x,z]=fpoint(f,u,out);
          const wear=Math.max(0,1-Math.abs(u-door.u)/door.width);
          const light=aoAt(x,z)*(.95+.34*wear);
          points.push(x,.014,z);
          colors.push(light,light,.96*light);
          coords.push(s+(t-s)*k/3,(u-door.u)/3.95+.5);
          const i=points.length/3-1;
          if(j&&k)index.push(i-5,i-4,i,i-5,i,i-1);
        }
      }
    }
    // The lobby tile ends at half wall thickness. Keep the threshold
    // underneath its last centimetre, and run the gutter clear of the jambs.
    course(door.u-door.width/2,door.u+door.width/2,-room.thickness/2-.01,.207,.006,.258);
    course(-f.W/2,f.W/2,.207,.987,0,1);
  }
}

function vellaraStonework(group,aoAt){
  function receiver(name,geometry,rose){
    const m=new THREE.Mesh(geometry,vellaraPaving(rose));
    m.name=name;m.receiveShadow=true;group.add(m);
  }
  const d=8.93, g=groundPlane(d,d,0,24,24,d,.011,aoAt,"#e6e5e1");
  const {position:p,uv}=g.attributes;
  for(let i=0;i<p.count;i++)uv.setXY(i,.5+p.getX(i)/d,.5-p.getZ(i)/d);
  receiver("vellara-rosa-dei-venti",g,true);
  const points=[],index=[],colors=[],coords=[];
  const steps=Math.ceil(4*HALF);
  // The access streets drain along the perimeter facades. Reverse the
  // dressed edge there, with the iron intake under the downpipe outlets.
  for(const sign of [-1,1])for(const outer of [false,true])for(let row=0;row<=steps;row++){
    const z=sign*(-HALF+row*2*HALF/steps);
    for(let col=0;col<=3;col++){
      const x=sign*(outer?HALF-.78+col*.26:5.21+col*.26),k=aoAt(x,z);
      points.push(x,.009,z);
      coords.push(outer?1-col/3:col/3,z/3.95+(outer?sign*.29:0));
      colors.push(.81*k,.81*k,.81*k);
      const i=points.length/3-1;
      if(col&&row)index.push(i-5,i-1,i,i-5,i,i-4);
    }
  }
  vellaraMarketAprons(floorplan.rooms,aoAt,points,index,colors,coords);
  const trim=new THREE.BufferGeometry();
  trim.setAttribute("position",new THREE.Float32BufferAttribute(points,3));
  trim.setAttribute("color",new THREE.Float32BufferAttribute(colors,3));
  trim.setAttribute("uv",new THREE.Float32BufferAttribute(coords,2));
  trim.setIndex(index);trim.computeVertexNormals();
  receiver("vellara-gutters",trim,false);
}
