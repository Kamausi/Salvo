// Harra Wells and Qarat Basin. The CC0 photographs and their matching
// OpenGL normal maps are local. Decode on the first desert visit only.
const OASIS_DATA = {
  "cliff_side_diff": "@@SALVO_ASSET:assets/environment/oasis/cliff_side_diff.webp@@",
  "cliff_side_nor_gl": "@@SALVO_ASSET:assets/environment/oasis/cliff_side_nor_gl.webp@@",
  "dense_sand_diff": "@@SALVO_ASSET:assets/environment/oasis/dense_sand_diff.webp@@",
  "dense_sand_nor_gl": "@@SALVO_ASSET:assets/environment/oasis/dense_sand_nor_gl.webp@@",
  "red_sandstone_tiles_diff": "@@SALVO_ASSET:assets/environment/oasis/red_sandstone_tiles_diff.webp@@",
  "red_sandstone_tiles_nor_gl": "@@SALVO_ASSET:assets/environment/oasis/red_sandstone_tiles_nor_gl.webp@@",
  "rough_plaster_broken_diff": "@@SALVO_ASSET:assets/environment/oasis/rough_plaster_broken_diff.webp@@",
  "rough_plaster_broken_nor_gl": "@@SALVO_ASSET:assets/environment/oasis/rough_plaster_broken_nor_gl.webp@@",
  "plaster_stone_wall_02_diff": "@@SALVO_ASSET:assets/environment/oasis/plaster_stone_wall_02_diff.webp@@",
  "plaster_stone_wall_02_nor_gl": "@@SALVO_ASSET:assets/environment/oasis/plaster_stone_wall_02_nor_gl.webp@@",
  "gravelly_sand_diff": "@@SALVO_ASSET:assets/environment/oasis/gravelly_sand_diff.webp@@",
  "gravelly_sand_nor_gl": "@@SALVO_ASSET:assets/environment/oasis/gravelly_sand_nor_gl.webp@@"
};
function oasisSurfaces(){
  function add(key,source,gain,bump){
    if(MAT[key])return;
    const map=loadSurfaceTexture(OASIS_DATA[source+'_diff']);
    const normalMap=loadSurfaceTexture(OASIS_DATA[source+'_nor_gl'],true);
    oasisMaterial(key,map,{normalMap,normalScale:new THREE.Vector2(bump,bump),roughness:.9});
    MAT[key].color.setRGB(...gain);
  }
  add("oasisStone","cliff_side",[1.61,2.03,2.78],.7);
  add("oasisSand","dense_sand",[1.62,1.56,1.55],.47);
  add("oasisShingle","gravelly_sand",[1.96,2.33,2.88],.82);
  add("oasisCore","plaster_stone_wall_02",[1.95,1.89,2.09],.82);
  add("oasisFloor","red_sandstone_tiles",[6.8,5.7,4.9],.72);
}

// Derive the height field's control points from the original dune layout.
// Keep the same order of draws (5/6 per dune, 7/6 per mesa in Harra/Qarat)
// so the palm grove and every downstream map detail keep their placements.
function oasisBackdrop(basin){
  const dunes=[],mesas=[];
  for(let i=0;i<(basin?64:70);i++){
    const a=basin?i*Math.PI/32+RND()*.05:RND()*Math.PI*2;
    const r=HALF+(basin?10+RND()*22:14+RND()*70);
    const w=(basin?14:6)+RND()*14,aspect=RND(),strength=RND();
    const yaw=basin?a+.4*(RND()-.5):strength*3;
    dunes.push({x:Math.cos(a)*r,z:Math.sin(a)*r,c:Math.cos(yaw),s:Math.sin(yaw),
      rx:1/(w*(1.3+aspect)),rz:1/w,h:.75+strength*1.8});
  }
  if(!basin)for(let i=0;i<40;i++){
    const a=RND()*Math.PI*2,r=HALF+9+RND()*30;
    const x=Math.cos(a)*r,z=Math.sin(a)*r;
    const base=Math.max(0,oasisDune(x,z,basin,dunes)-.18);
    palm(x,z,.9+RND()*.4,RND()*6.28,base);
  }
  const count=basin?14:16;
  for(let i=0;i<count;i++){
    const a=i*Math.PI*2/count+RND()*(basin?.2:.25);
    const d=(basin?207:105)*(1+.47*RND()),w=RND(),h=RND();
    const aspect=.86+.35*RND(),tone=.87+.18*RND();
    mesas.push({a,d,aspect,tone,tilt:basin?0:(RND()-.5)*.27,
      width:d*(basin?.124+.062*w:.072+.087*w),height:d*(basin?.064+.046*h:.126+.188*h)});
  }
  return {basin,dunes,mesas};
}

function oasisSandSurface(aoAt){
  const g=groundPlane(2*HALF,2*HALF,0,120,120,MAPID===3?3.7:4.65,0,aoAt,MAPID===3?"#f2d8bd":"#e6c7b1");
  const p=g.attributes.position, c=g.attributes.color;
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),z=p.getZ(i);
    const t=.95+.044*Math.sin(.82*x+.4*Math.sin(z*.27))+.055*Math.cos(.24*x-.33*z);
    c.setXYZ(i,c.getX(i)*t,c.getY(i)*t,c.getZ(i)*t);
  }
  return new THREE.Mesh(g,MAPID===3?MAT.oasisSand:MAT.oasisShingle);
}
// Patch boundaries share world coordinates. The first row is flush with the
// outermost walkable ground. Nothing beyond the rim is part of the collision.
function oasisDune(x,z,basin,dunes){
  const gap=Math.max(Math.abs(x),Math.abs(z))-HALF;
  const u=x+.33*z, v=z-.33*x;
  // A longer windward slope meets a steeper, rounded lee face.
  const wave=(a,b)=>.5+.5*Math.cos(2*a+.34*Math.sin(b)+.39*Math.sin(2*a-.9));
  const a=wave(u*.051+Math.sin(.053*v)*.58+Math.cos(.019*v)*1.12,.029*v);
  const b=wave(u*.044-v*.015+.54*Math.sin(.051*v),.056*u);
  const h=2.7+1.7*Math.sin(.053*v+.041*u)+5.7*a+3.25*b;
  // The old individual mounds become compact, smoothly fading lobes.
  let drift=0;
  for(const dune of dunes){
    const dx=x-dune.x,dz=z-dune.z;
    const across=(dx*dune.c+dz*dune.s)*dune.rx;
    const along=(dz*dune.c-dx*dune.s)*dune.rz;
    const lobe=1-across*across-along*along;
    if(lobe>0)drift+=dune.h*lobe*lobe;
  }
  return Math.max(0,h+drift)*(basin?.105:.76)*smooth(Math.max(0,Math.min(1,gap/(basin?23:15))));
}
function oasisOutskirts(group,{basin,dunes,mesas},ground){
  // Copy the entire perimeter of the painted sand, including its AO and UVs.
  // One fan of three triangles joins each pair of floor edges to a wider dune
  // quad. Use a closed ring so all four diagonal ridges share their normals.
  const {position,uv:floorUV,color}=ground.attributes;
  const width=ground.parameters.widthSegments, stride=width+1;
  const inner=width*4, outer=inner/2, rows=37;
  const p=[],uv=[],colors=[],tri=[];
  for(let i=0;i<inner;i++){
    const side=Math.floor(i/width),q=i%width;
    const v=side===0?q:side===1?width+stride*q:side===2?position.count-1-q:stride*(width-q);
    p.push(position.getX(v),0,position.getZ(v));
    uv.push(floorUV.getX(v),floorUV.getY(v));
    colors.push(color.getX(v),color.getY(v),color.getZ(v));
  }
  for(let j=1;j<=rows;j++){
    const gap=(basin?3.9:2.45)*j*(1+9*j/(rows*rows));
    const scale=(HALF+gap)/HALF, fade=smooth(Math.min(1,gap/11));
    const start=inner+(j-1)*outer;
    for(let i=0;i<outer;i++){
      const x=scale*p[6*i],z=scale*p[6*i+2];
      const y=oasisDune(x,z,basin,dunes), k=.83+.014*y+.07*hash3(x,0,z,277);
      p.push(x,y,z);uv.push(scale*uv[4*i],scale*uv[4*i+1]);
      colors.push(colors[6*i]*(1-fade)+k*fade,colors[6*i+1]*(1-fade)+k*.89*fade,
                  colors[6*i+2]*(1-fade)+k*.76*fade);
      const next=(i+1)%outer,a=start+i,b=start+next;
      if(j===1){
        const v=2*i;
        tri.push(v,v+1,a,v+1,b,a,v+1,2*next,b);
      }else tri.push(a-outer,b-outer,a,b-outer,b,a);
    }
  }
  const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));
  g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
  g.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
  g.setIndex(tri);g.computeVertexNormals();
  for(let i=0;i<inner;i++)g.attributes.normal.setXYZ(i,0,1,0);
  const sand=new THREE.Mesh(g,MAPID===3?MAT.oasisSand:MAT.oasisShingle);sand.name='oasis-drift-belt';sand.receiveShadow=true;group.add(sand);
  // Render a band of eroded caprock in each quadrant. The warm faces are
  // texture mapped at fixed world scale, while ledges receive baked shading.
  for(let sector=0;sector<4;sector++){
    const rng=rng32(sector*17891+(basin?41807:61883));
    const pos=[],tex=[],clr=[],idx=[];
    const ring=[[0,1.5,.63],[.19,1.12,.93],[.3,1.04,.92],[.32,.88,.57],[.56,.82,.83],
      [.6,.74,.6],[.67,.7,.91],[.92,.65,.91],[.94,.676,.69],[.988,.675,1],[1,.59,1.08]];
    function mesa(x,z,rx,rz,height,yaw,rock,n){
      const offset=pos.length/3,c=Math.cos(yaw),s=Math.sin(yaw),phase=rng()*6.28;
      const hue=.68+.33*rng();
      const cut=v=>Math.sign(v)*Math.pow(Math.abs(v),.62);
      const rim=[];
      for(let i=0;i<n;i++){
        const a=i*Math.PI*2/n;
        rim.push([.9+.16*rng()+.12*Math.cos(5*a+phase),rng()*.105,.033*rng()+.04*Math.cos(a*3+phase)]);
      }
      for(let j=0;j<ring.length;j++){
        const [h,w,shade]=ring[j];
        for(let i=0;i<=n;i++){
          const a=i/n*Math.PI*2,[ridge,cleft,top]=rim[i%n];
          const k=(w+cleft*(j===0?2:.82)+.023*Math.sin(a*7+3*h+phase))*ridge;
          const dx=cut(Math.cos(a))*rx*k,dz=cut(Math.sin(a))*rz*k;
          const y=height*(h*(1+top)+.012*Math.sin(2*a+phase)) - 1.4;
          pos.push(x+dx*c-dz*s,y,z+dx*s+dz*c);
          tex.push(i/n*Math.round((rx+rz)*.31),y*.091);
          const l=shade*(.8+2*cleft)*hue;
          clr.push(l*rock,l*.9,l*.81);
          const a0=offset+j*(n+1)+i;
          if(i<n&&j<ring.length-1)idx.push(a0,a0+n+1,a0+1,a0+1,a0+n+1,a0+n+2);
        }
      }
      const cap=pos.length/3-(n+1);
      for(let i=1;i<n-1;i++)idx.push(cap,cap+i+1,cap+i);
    }
    for(const {a,d,width,height:h,aspect,tone,tilt} of mesas){
      if(Math.floor(2*a/Math.PI)!==sector)continue;
      const x=d*Math.cos(a),z=d*Math.sin(a);
      mesa(x,z,width*.68,width*1.44*aspect,h,a+tilt,tone,28);
      for(let k=0;k<3;k++){
        const along=(k-1)*.89*width,near=width*(.5+.28*rng());
        mesa(x-near*Math.cos(a)-along*Math.sin(a),z-near*Math.sin(a)+along*Math.cos(a),
          width*(.23+.24*rng()),width*(.16+.34*rng()),h*(.39+.56*rng()),a+rng()*.46,.96,14);
      }
    }
    const rock=new THREE.BufferGeometry();
    rock.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
    rock.setAttribute('uv',new THREE.Float32BufferAttribute(tex,2));
    rock.setAttribute('color',new THREE.Float32BufferAttribute(clr,3));
    rock.setIndex(idx);rock.computeVertexNormals();
    const wall=new THREE.Mesh(rock,MAT.oasisStone);
    wall.name='oasis-caprock-'+sector;group.add(wall);
  }
}
// Keep each rock on its original footprint even when it is elongated.
function oasisBoulder(b){
  const p0=hash3(b.cx,0,b.cz,701)*Math.PI*2;
  const g=new THREE.IcosahedronGeometry(1,4),{position:p,uv}=g.attributes;
  const squash=v=>Math.sign(v)*Math.pow(Math.abs(v),.62);
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),y=p.getY(i),z=p.getZ(i);
    const k=.951+.052*Math.cos(7*z+p0+2*x)*Math.sin(6*y-x)+.023*Math.sin(12*y+p0);
    p.setXYZ(i,squash(x)*k,squash(y)*k+.09*Math.sin(p0)*x,squash(z)*k);
    uv.setXY(i,uv.getX(i)*Math.round(b.w*1.33),uv.getY(i)*b.h*.71);
  }
  // Normalise the deformed mesh to its own native footprint. Bury its base
  // so the silhouette meets the sand across the full exposed width.
  g.computeVertexNormals();g.computeBoundingBox();g.center();
  const span=g.boundingBox.getSize(new THREE.Vector3());
  put("oasisStone",g,b.cx,b.h*.4,b.cz,"#fff5e9",{sx:b.w/span.x,sy:b.h*1.2/span.y,sz:b.d/span.z,ao:true});
  g.dispose();
}
function oasisDrum(b){
  oasisSurface("oasisEnamel",256,.33,(g,w,h)=>{
    const r=rng32(884);
    g.fillStyle="#e4e1d4";g.fillRect(0,0,w,h);
    for(const y of [12,86,171,248]){
      const dust=g.createLinearGradient(0,y-9,0,y+9);
      dust.addColorStop(0,"#58403500");dust.addColorStop(.49,"#4a2919a4");dust.addColorStop(1,"#73483200");
      g.fillStyle=dust;g.fillRect(0,y-9,w,18);
      for(let j=0;j<90;j++){
        g.fillStyle=j%2?"#684a315b":"#fffbef74";g.fillRect(w*r(),y+r()*6-3,2+r()*6,1+r()*6);
      }
    }
    g.fillStyle="#4e4b45";g.fillRect(92,110,74,38);
    g.fillStyle="#d9d9c3";g.fillRect(93,111,72,36);
    for(let i=0;i<12;i++){
      g.fillStyle="#473a26";g.fillRect(99+i*5,117,1+2*r(),18);
    }
    for(let j=0;j<1700;j++){
      g.fillStyle=j%2?"#77432925":"#eaddcc3b";g.fillRect(r()*w,r()*h,r()*3,.4+r()*2.2);
    }
  });
  const col=pick(["#586f7a","#b05638","#dba64b","#567667","#788287"]);
  const x=b.cx,z=b.cz,rot=hash3(x,7,z,56)*Math.PI*2;
  const cyl=(r,h,y,mat,c)=>put(mat,new THREE.CylinderGeometry(r,r,h,20),x,y,z,c,{ry:rot,ao:true});
  cyl(.29,.936,.478,"oasisEnamel",col);
  for(const y of [.026,.32,.64,.936])cyl(.302,.026,y,"metal",mixHex(col,"#483428",.53));
  cyl(.288,.014,.944,"metal",mixHex(col,"#a59883",.35));
  put("metal",new THREE.TorusGeometry(.264,.008,4,20),x,.952,z,"#6e5746",{rx:Math.PI/2});
  put("metal",new THREE.CylinderGeometry(.039,.049,.012,8),x+.19*Math.cos(rot),.957,z+.19*Math.sin(rot),"#5e5044");
}

// Harra's paired cart lanes run around the two well mouths and the low walls.
// The smaller cross-street stops at the houses, with a sandy transition before
// each stoop. Width changes only at the shoulders: both wheel ruts stay aligned.
const HARRA_STREETS=[
  [[-30,0],[-26,.25],[-21,1.04],[-17,1.35],[-14,1.35],[-10,.31],[-6,.06],[-2.4,0]],
  [[0,-22],[-.44,-18],[-.23,-14],[.37,-10],[.1,-6],[0,-2.4]]
];

function oasisWindWash(geometry) {
  // Broad deposits break up the repeating sand grain without another overlay.
  const {position:p,color:c}=geometry.attributes;
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),z=p.getZ(i);
    const drift=Math.sin(.29*x+.73*Math.sin(.63*z+x*.41))+.71*Math.sin(.31*z+.19*x);
    const k=.967+.057*drift;
    c.setXYZ(i,c.getX(i)*k,c.getY(i)*(1.16*k-.16),c.getZ(i)*(1.45*k-.45));
  }
}

// Work in a periodic 512px tile. The joints and wheel marks repeat in V,
// while the widths, sand encroachment and colour vary along the street.
function harraRoadTile(g,w,h){
  const rand=rng32(0x89bac);
  g.fillStyle="#a18360";g.fillRect(0,0,w,h);
  for(let i=0;i<95;i++){
    const x=rand()*w,y=rand()*h,r=10+rand()*78;
    for(const v of [y-h,y,y+h]){
      const spot=g.createRadialGradient(x,v,0,x,v,r);
      spot.addColorStop(0,i%2?"#62442955":"#e3c4935c");spot.addColorStop(1,"#c0905700");
      g.fillStyle=spot;g.fillRect(x-r,v-r,2*r,2*r);
    }
  }
  // Discontinuous limestone courses reappear where the loose dust wears off.
  for(let row=0;row<32;row++){
    const y=row*16;
    for(let x=22+rand()*20;x<480;){
      const width=18+rand()*25, shade=rand()*35;
      const extent=Math.abs(x+width*.5-256);
      if(rand()<.32+extent*.0023){
        g.save();g.translate(x,y);g.globalAlpha=.32+rand()*.62;
        g.beginPath();g.moveTo(1,3);g.lineTo(4,1);g.lineTo(width-5,rand()*2);
        g.lineTo(width-1,4);g.lineTo(width-2,13);g.lineTo(width-6,15);g.lineTo(2,14);g.closePath();
        g.fillStyle=rgba(147+shade,125+shade,99+shade);g.fill();
        g.lineWidth=1.15;g.strokeStyle="#604227ab";g.stroke();
        g.fillStyle="#ffe9b992";g.fillRect(4,1.8,width-10,1.3);
        g.fillStyle="#f4dfa62c";g.fillRect(4,3,width*.45,9);
        if(rand()<.21){
          g.beginPath();g.moveTo(width*.36,1);g.lineTo(width*.25,7);g.lineTo(width*.36,10);
          g.lineTo(width*.28,15);g.strokeStyle="#6541277c";g.stroke();
        }
        g.restore();
      }
      x+=width;
    }
  }
  // Paired depressions, a narrow contact line and sand pushed to either side.
  for(const side of [-1,1]){
    const x=256+side*75;
    const rut=g.createLinearGradient(x-22,0,x+22,0);
    for(const [t,c] of [[0,"#f9dab100"],[.15,"#ffe6bc56"],[.27,"#59392228"],[.47,"#49311f67"],[.66,"#61402b40"],[.84,"#fae8b048"],[1,"#fae8b000"]])
      rut.addColorStop(t,c);
    g.fillStyle=rut;g.fillRect(x-22,0,44,h);
    for(let i=0;i<39;i++){
      g.fillStyle=i%2?"#38281833":"#ffe4bc25";
      g.fillRect(x-10+rand()*20,rand()*h,1.3,10+rand()*54);
    }
  }
  // Slivers of shale accumulate outside the wheel tracks.
  for(let n=0;n<950;n++){
    const x=256+(n%2?1:-1)*(62+rand()*176),y=rand()*h;
    const r=.8+rand()**4*4.8;
    g.fillStyle="#3e281666";g.fillRect(x-r-.8,y+.8,2*r,r*.91);
    g.beginPath();g.moveTo(x-r,y+.5);g.lineTo(x-r*.45,y-r*.62);g.lineTo(x+r*.89,y-r*.32);
    g.lineTo(x+r*.63,y+r*.67);g.closePath();g.fillStyle=n%3?"#b49572":"#856345";g.fill();
    g.fillStyle="#ffecb49a";g.fillRect(x-r*.22,y-r*.54,r,.91);
  }
  const pixels=g.getImageData(0,0,w,h),data=pixels.data;
  for(let y=0;y<h;y++){
    const angle=2*Math.PI*y/h;
    const left=76+18*Math.sin(angle*3)+9*Math.sin(angle*12);
    const right=84+17*Math.sin(angle*2)+9*Math.sin(angle*15);
    for(let x=0;x<w;x++){
      const k=(y*w+x)*4,delta=(rand()-.5)*31;
      data[k]+=delta;data[k+1]+=delta;data[k+2]+=delta;
      const edge=Math.min(x-left,w-x-right)+delta*.9;
      data[k+3]=(190+rand()*53)*smooth(Math.max(0,Math.min(1,.5+edge/106)));
    }
  }
  g.putImageData(pixels,0,0);
}

function harraFountainTile(g,w,h) {
  const rand=rng32(0x525e);
  g.translate(w*.5,h*.5);
  // Radiating voussoirs with two narrow bands of oxidised turquoise ceramic.
  for(let j=0,r=0;r<248;j++){
    const width=j===5||j===9?10:Math.min(19+rand()*6,249-r);
    const tile=j===5||j===9, count=Math.max(4,Math.round(2*Math.PI*(r+width*.5)/(tile?15:31)));
    const start=rand()*Math.PI*2;
    for(let k=0;k<count;k++){
      const angle=start+2*Math.PI*k/count, end=angle+2*Math.PI/count;
      const shade=rand()*37, worn=rand();
      if(r>220&&worn<.13)continue;
      const out=r+width-(r>221?rand()*7:0);
      g.beginPath();g.arc(0,0,out,angle,end);g.arc(0,0,r,end,angle,true);g.closePath();
      g.fillStyle=tile&&worn>.09?rgba(67+shade,110+shade,103+shade):
          rgba(157+shade,129+shade,95+shade);
      g.fill();g.lineWidth=1.6;g.strokeStyle="#755336";g.stroke();
      g.beginPath();g.arc(0,0,out-1.4,angle+.004,end-.004);
      g.lineWidth=1.3;g.strokeStyle="#fff2b78c";g.stroke();
    }
    r+=width;
  }
  for(let i=0;i<32;i++){
    const a=rand()*Math.PI*2,r=175+rand()*68;
    const x=r*Math.cos(a),y=r*Math.sin(a),s=8+rand()*55;
    const grad=g.createRadialGradient(x,y,0,x,y,s);
    grad.addColorStop(0,"#c2a377eb");grad.addColorStop(1,"#c2a37700");
    g.fillStyle=grad;g.fillRect(x-s,y-s,2*s,2*s);
  }
  const pixels=g.getImageData(0,0,w,h),data=pixels.data;
  for(let k=0;k<data.length;k+=4){
    const delta=(rand()-.5)*29;
    data[k]+=delta;data[k+1]+=delta;data[k+2]+=delta;
  }
  g.putImageData(pixels,0,0);
}

// Half the route is authored. Rotate it through the centre for the other
// team. The side road forks off before the oasis, inside the scrub keep-out.
const QARAT_STREETS=[
  [[-70,0],[-61,-.18],[-43,.11],[-28,-.12],[-21,.04],[-12,-.22],[-6,-.14],[-2.2,0]],
  [[-25,-36],[-24.89,-30],[-25.17,-18],[-25.12,-8],[-25,-3.8],[-24.82,-.25]]
];

// Keep the unpaved continuations distinct from the dressed stone streets.
// These run through the gates and curve between the existing grove trunks,
// with the same access on the opposite side of the map.
const QARAT_SPURS = [
  [[-68,0],[-75,-.36],[-81,-.58],[-87,-.11],[-91,2],[-96,7],[-98,11]],
  [[-72,0],[-81,-2],[-87,-8],[-89,-19],[-90,-36],[-86,-51],[-81,-57]],
  [[-60.15,-25.65],[-51,-27],[-42,-31],[-35,-33],[-29,-34.5],[-24.7,-34.4],[-22,-33.4]],
  [[-16,-19.4],[-15,-28],[-15.3,-31],[-16,-34.4],[-18.9,-39],[-20.8,-44],
    [-21.5,-49],[-20.8,-54],[-22.2,-59],[-27,-64],[-31,-73],[-31,-82],[-37,-89]]
];
const HARRA_SPURS = [
  [[-28.6,0],[-26.4,-2.6],[-26,-8],[-26.4,-12],[-26,-16],[-24.5,-19],[-24.8,-24],[-26,-28]],
  [[-26,.4],[-24.1,3],[-19,4.8],[-15,5.9],[-12.4,4.8],[-8.9,4.55],[-6.5,3.8]]
];

// Periodic tread, with a rolled lip of sand along each rut. Wear is computed
// in metres, so bends in the road don't change tyre width or track spacing.
function oasisTrackTile(g,w,h){
  const r=rng32(0x34fb2), pixels=g.createImageData(w,h), data=pixels.data;
  for(let y=0;y<h;y++){
    const v=y/h, phase=v*Math.PI*2;
    const drift=.009*Math.sin(phase*2)+.007*Math.sin(phase*7);
    const wash=.78+.14*Math.sin(phase*3)+.08*Math.sin(phase*11);
    for(let x=0;x<w;x++){
      const u=(x/w-.5)*4.2, grit=r()-.5;
      const d=Math.abs(u+drift)-.81+.022*grit;
      const line=Math.abs(d), track=smooth(Math.max(0,Math.min(1,(.124-line)*22)));
      const bank=Math.max(0,1-Math.abs(line-.146)*21);
      const cleat=Math.sin((v*46-line*5.2)*Math.PI*2);
      const groove=Math.cos(d*78);
      const gritBand=.5+.5*Math.sin(u*10+Math.sin(phase*4)+.28*Math.cos(phase*13));
      const light=grit*67+gritBand*15+bank*66-track*(17+31*groove+29*cleat);
      const fade=smooth(Math.max(0,Math.min(1,(1.86-Math.abs(u)+.28*grit+.14*gritBand)*1.46)));
      const k=4*(y*w+x);
      data[k]=158+light;data[k+1]=124+light*.86;data[k+2]=94+light*.69;
      data[k+3]=(39+23*gritBand+wash*(track*113+bank*75))*fade;
    }
  }
  g.putImageData(pixels,0,0);
}

// Sample the same splines for the tyre marks and for the plants and scree
// they displace to either side. No collider edits or simulation RNG draws.
function oasisTracks(basin,aoAt,add){
  const p=[],uv=[],c=[],indices=[],shoulders=[],lanes=[];
  for(const side of [-1,1])for(const points of basin?QARAT_SPURS:HARRA_SPURS){
    const path=new THREE.CatmullRomCurve3(points.map(([x,z])=>new THREE.Vector3(x*side,0,z*side)));
    const length=path.getLength(),rows=Math.ceil(length/.54);
    for(let row=0;row<=rows;row++){
      const f=row/rows,a=path.getPointAt(f),v=path.getTangentAt(f);
      const d=length*f;
      const weight=smooth(Math.min(1,d/4,(length-d)/5))*(.75+.17*Math.sin(d*.84)+.08*Math.sin(d*2.16));
      // Cover exclusion is local to the map build. groundCover adds .5m
      // padding, whereas the smaller shoulder clumps use the tighter bounds.
      if(row%3===0){
        const strip={x0:a.x-1,z0:a.z-1,x1:a.x+1,z1:a.z+1};
        lanes.push(strip);
        if(basin)COVER_AVOID.push(strip);
        shoulders.push([a.x,a.z,-v.z,v.x]);
      }
      for(let col=0;col<=4;col++){
        const offset=1.05*(col-2);
        const x=a.x-v.z*offset,z=a.z+v.x*offset;
        const light=aoAt(x,z)*(basin?.64:.89);
        const k=p.length/3;
        p.push(x,.006,z);uv.push(col*.25,d/5.45);c.push(light,light,light,weight);
        if(row&&col)indices.push(k-6,k-5,k,k-6,k,k-1);
      }
    }
  }
  const geo=new THREE.BufferGeometry();
  geo.setAttribute('position',new THREE.Float32BufferAttribute(p,3));
  geo.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
  geo.setAttribute('color',new THREE.Float32BufferAttribute(c,4));
  geo.setIndex(indices);geo.computeVertexNormals();
  add('oasis-sand-tracks',geo,oasisTrackTile,true);
  return {lanes,shoulders};
}

function oasisPaving(group,boxes,aoAt){
  // Exposed courses of red sandstone under the stalls and around the well
  // heads. The eroded edge retreats under the sand instead of floating on it.
  const paving=new Batch();
  for(const b of boxes){
    if(b.kind!==6&&b.kind!==7)continue;
    const well=b.kind===7, apron=well?1.81:1.36;
    const width=b.w+apron,depth=b.d+apron;
    const geo=new THREE.PlaneGeometry(width,depth,16,16);
    geo.rotateX(-Math.PI/2);
    const {position,uv}=geo.attributes;
    const start=paving.count;
    for(let i=0;i<position.count;i++){
      const x=b.cx+position.getX(i),z=b.cz+position.getZ(i);
      const a=Math.abs(uv.getX(i)*2-1),c=Math.abs(uv.getY(i)*2-1);
      const edge=(well?Math.hypot(a,c):Math.max(a,c))+.14*hash3(x,0,z,477);
      const y=.014-.039*smooth(Math.max(0,Math.min(1,(edge-.83)*4.1)));
      position.setXYZ(i,x,y,z);
      uv.setXY(i,x/1.81,-z/1.81);
    }
    geo.computeVertexNormals();
    paving.add(geo,IDENT,'#ffffff',false);
    for(let i=0;i<position.count;i++){
      const shade=aoAt(position.getX(i),position.getZ(i))*(MAPID===3?1.17:1.04);
      paving.data.color.fill(shade,(start+i)*3,(start+i)*3+3);
    }
  }
  const mesh=paving.mesh(MAT.oasisFloor,false);
  if(mesh){mesh.name='oasis-trading-courts';group.add(mesh);}
}

// Both roads share the same periodic wheel ruts. Their shoulders narrow,
// wash under drifting sand at the ends and receive baked contact shading.
function oasisRoads(group,aoAt,basin){
  function add(name,geometry,draw,transparent){
    if(!MAT[name]){
      const map=canvasTex(512,512,draw);
      map.wrapS=THREE.ClampToEdgeWrapping;
      if(!transparent)map.wrapT=THREE.ClampToEdgeWrapping;
      const relief=reliefMaps(map,transparent?.19:.44);
      const material=std({map,normalMap:relief.n,roughnessMap:relief.r,roughness:.95,
        transparent,depthWrite:!transparent,alphaTest:transparent?.012:.43});
      MAT[name]=material;SHARED_MATS.add(material);
      for(const tex of [map,relief.n,relief.r])SHARED_TEX.add(tex);
    }
    const mesh=new THREE.Mesh(geometry,MAT[name]);
    mesh.name=name;mesh.receiveShadow=true;group.add(mesh);
  }
  const pos=[],uv=[],colors=[],index=[];
  for(const side of [-1,1])for(const [axis,points] of (basin?QARAT_STREETS:HARRA_STREETS).entries()){
    const center=new THREE.CatmullRomCurve3(points.map(([x,z])=>new THREE.Vector3(side*x,0,side*z)));
    const length=center.getLength(),rows=Math.ceil(length/(basin?.55:.23)),cols=22;
    for(let row=0;row<=rows;row++){
      const f=row/rows,p=center.getPointAt(f),v=center.getTangentAt(f);
      const d=length*f;
      const start=!basin&&!axis?1:smooth(Math.min(1,d/2.6));
      const end=basin?smooth(Math.min(1,(length-d)/2.6)):1;
      for(let col=0;col<=cols;col++){
        const q=2*col/cols-1;
        const ripple=.34*Math.sin(1.4*d+side*q)+.24*Math.sin(.71*d+q)+.11*Math.sin(3.8*d);
        const offset=q*((axis?2.22:(basin?3.1:2.85))+ripple*q*q);
        const x=p.x-v.z*offset,z=p.z+v.x*offset;
        const light=aoAt(x,z)*((basin?.58:.84)+.08*Math.sin(.96*d+.61*x-.82*z)+.06*hash3(row,0,col,13));
        const k=pos.length/3;
        // Fade the two ends into the ground using r128's vertex alpha.
        // Keep the receiver at a fixed clearance to avoid depth fighting.
        pos.push(x,.008,z);colors.push(light,light*.96,light*.91,(basin?.72:.7)*start*end);uv.push(col/cols,d/7.46);
        if(row&&col)index.push(k-cols-2,k-cols-1,k,k-cols-2,k,k-1);
      }
    }
  }
  const geo=new THREE.BufferGeometry();
  geo.setAttribute("position",new THREE.Float32BufferAttribute(pos,3));
  geo.setAttribute("uv",new THREE.Float32BufferAttribute(uv,2));
  geo.setAttribute("color",new THREE.Float32BufferAttribute(colors,4));
  geo.setIndex(index);geo.computeVertexNormals();
  add("oasis-cart-lanes",geo,harraRoadTile,true);
  const tracks=oasisTracks(basin,aoAt,add);
  if(basin)return tracks;

  const size=10.2, court=groundPlane(size,size,0,24,24,size,.018,aoAt,"#ffffff");
  const {position:p,uv:tc}=court.attributes;
  for(let i=0;i<p.count;i++)tc.setXY(i,.5+p.getX(i)/size,.5-p.getZ(i)/size);
  add("harra-tower-court",court,harraFountainTile,false);
  return tracks;
}

// Two cutouts in one atlas: wind-combed straw and a woody, sun-bleached
// desert broom. Fine awns catch the sun above the darker thatch.
function oasisStrawAtlas(g,w,h){
  const r=rng32(0x58f9a);
  function stem(x,y,X,Y,bow,width,color){
    g.lineWidth=width;g.strokeStyle=color;g.beginPath();
    g.moveTo(x,y);g.quadraticCurveTo(x+(X-x)*.3+bow,Y+(y-Y)*.29,X,Y);g.stroke();
  }
  g.lineCap='round';
  for(const broom of [false,true]){
    const root=broom?384:128;
    const bark=['#4c411f','#695623','#88733c','#69582e'];
    const straw=broom?['#716442','#897b48','#9c995e','#988755','#c2a56a']:
      ['#886f32','#a78c48','#b59d54','#ceb975','#dfcb8c'];
    for(let i=0;i<(broom?39:95);i++){
      const a=2*r()-1,x=root+a*19+15*(r()-.5);
      const y=h-(broom?193:181)*(.26+.72*r())*(1-.58*a*a);
      const X=root+(broom?94:117)*a;
      const bow=10*(r()-.66);
      stem(x,h,X,y,bow,2+r()*2,bark[i%4]);
      if(broom){
        for(let j=0;j<9;j++){
          const t=.34+.62*r(),q=1-t;
          const sx=x+t*(X-x)*(.6+.4*t)+2*t*q*bow,sy=y+(h-y)*q*(q+.58*t);
          const ex=sx+((j%2?1:-1)+a)*(4+8*r()),ey=sy-(7+18*r());
          stem(sx,sy,ex,ey,r()*4,2.7,bark[j%4]);
          for(let k=0;k<6;k++){
            const bx=ex+12*(r()-.5),by=ey+9*(r()-.5);
            stem(bx,by,bx+14*(r()-.5),by-6-r()*10,1,2+2*r(),straw[k%5]);
          }
        }
      }else{
        stem(x,h,X+1,y,bow,1.3+r()*1.6,straw[i%5]);
        for(let j=0;j<3;j++){
          const reach=8+r()*62;
          stem(x,h-12,x+(j%2?1:-1)*reach,h-12-reach*r(),-9,2+r()*1.7,straw[j]);
        }
        if(i%6===0){
          const top=y-31-15*r();
          for(let k=0;k<8;k++){
            const t=k/8,sx=X+11*t*a,sy=y+t*(top-y);
            stem(sx,sy,sx+4*a+7*(r()-.5),sy-13,1,2.4,k%2?'#dbc584':'#f1d9a1');
          }
        }
      }
    }
  }
  // Store edge colour even in near-clear texels for the coarse mip levels.
  g.globalCompositeOperation='destination-over';g.fillStyle='rgba(158,125,77,0.012)';
  g.fillRect(0,0,w,h);
}

function oasisShrubMaterial(){
  if(!MAT.oasisStraw){
    const map=canvasTex(512,256,oasisStrawAtlas);
    map.wrapS=map.wrapT=THREE.ClampToEdgeWrapping;
    const mat=new THREE.MeshStandardMaterial({map,side:THREE.DoubleSide,vertexColors:true,roughness:1,alphaTest:.31});
    mat.onBeforeCompile=sh=>{
      sh.uniforms.uT=GRASS_T;
      sh.vertexShader='uniform float uT;\n'+sh.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
        float gust = sin(uT * 1.67 + transformed.x * 0.73 + transformed.z * 0.47);
        transformed.x += (gust + .36 * sin(3.1*uT + transformed.z)) * transformed.y * .071;
      `);
      // Preserve the sky-facing normal on the reverse of each cutout.
      sh.fragmentShader=sh.fragmentShader.replace('#include <normal_fragment_begin>',
        '#include <normal_fragment_begin>\nnormal=normalize(vNormal); geometryNormal=normal;');
    };
    SHARED_MATS.add(mat);SHARED_TEX.add(map);MAT.oasisStraw=mat;
  }
  return MAT.oasisStraw;
}

// Fine deflation gravel, loose chips and fallen palm fibres use the same
// contact batch as the raised rubble. Rotate and stretch each small patch.
function oasisScreeAtlas(g){
  const r=rng32(0x6be9), shade=g.createRadialGradient(128,128,0,128,128,120);
  shade.addColorStop(0,'#311809ff');shade.addColorStop(.45,'#38200dc9');
  shade.addColorStop(1,'#44231600');g.fillStyle=shade;g.fillRect(0,0,256,256);
  g.save();g.translate(384,128);g.lineCap='round';
  const dust=g.createRadialGradient(0,0,0,0,0,110);
  dust.addColorStop(0,'#51301161');dust.addColorStop(1,'#51301100');
  g.fillStyle=dust;g.fillRect(-110,-110,220,220);
  for(let i=0;i<560;i++){
    const a=r()*6.28,d=109*r()**.73;
    const x=Math.cos(a)*d,y=Math.sin(a)*d;
    const s=(.59+4.4*r()**4)*(1.3-d*.0072);
    g.fillStyle='#2e160ae1';g.beginPath();
    g.ellipse(x-s*.4,y+s*.29,s*1.5,s*.91,.21,0,6.29);g.fill();
    g.fillStyle=['#8c6a43','#b18a62','#674a32','#d6b792'][i%4];
    g.beginPath();g.moveTo(x-s,y-s*.25);g.lineTo(x+s*.22,y-s*.88);
    g.lineTo(x+s*1.15,y-s*.18);g.lineTo(x+s*.75,y+s*.73);
    g.lineTo(x-s*.69,y+s*.43);g.closePath();g.fill();
    g.fillStyle='#ffe2b3b9';g.fillRect(x,y-s*.69,s*.9,s*.42);
  }
  for(let i=0;i<32;i++){
    const x=r()*138-69,y=r()*146-73,dx=(r()-.3)*31,dy=(r()-.6)*22;
    g.lineWidth=.6+r()*1.3;g.strokeStyle=i%3?'#d4ad72ca':'#432418ed';
    g.beginPath();g.moveTo(x,y);g.quadraticCurveTo(x+.61*dx,y+.69*dy+3,x+dx,y+dy);g.stroke();
  }
  g.restore();
}


// One optional sun-aligned contact batch for the small rubble and brush,
// which are too small for resolved shadows in the large maps' sun atlas.
function oasisContacts(group){
  const p=[],uv=[],indices=[],c=[];
  const [sx,sy,sz]=THEMES[MAPID].sun, length=Math.hypot(sx,sz);
  const dx=-sx/length,dz=-sz/length;
  function contact(x,z,radius,height,opacity,grit=false,level=.011){
    if(qLevel<2||radius<.036)return;
    const drift=height*length/sy*.36;
    const along=radius*1.54+drift, across=radius*1.51, k=p.length/3;
    const angle=grit?6.28*hash3(x,0,z,51):0;
    const tx=grit?Math.cos(angle):dx,tz=grit?Math.sin(angle):dz;
    const gain=grit?(MAPID===5?.69:.87):1;
    for(const [u,v] of [[-1,-1],[-1,1],[1,1],[1,-1]]){
      const d=u*along+drift,perp=v*across*(grit?.55+.27*Math.sin(angle):1);
      p.push(x+tx*d-tz*perp,level,z+tz*d+tx*perp);
      uv.push((grit?.75:.25)+.247*u,.5+.49*v);
      c.push(gain,gain,gain,opacity);
    }
    indices.push(k,k+1,k+2,k,k+2,k+3);
  }
  function base(b){
    if(qLevel<2)return;
    // The coarse ground AO cannot resolve stall feet or a thin ring around
    // a stone well. Seat these details on the paving with the same atlas.
    if(b.kind===7||b.kind===19||b.kind===4){
      contact(b.cx,b.cz,b.w*.72,0,b.kind===7?.55:.63);
      return;
    }
    if(b.kind===1&&MAPID===3&&b.y0<.1)contact(b.cx,b.cz,Math.max(b.w,b.d)*.66,0,.56);
    if(b.kind===6){
      const along=b.w>=b.d;
      for(const t of [-.4,-.2,0,.2,.4]){
        contact(b.cx+(along?t*b.w:0),b.cz+(along?0:t*b.d),Math.min(b.w,b.d)*.61,0,.59,false,.019);
      }
    }
  }
  function finish(){
    if(!indices.length)return;
    if(!MAT.oasisContact){
      const map=canvasTex(512,256,oasisScreeAtlas);
      map.wrapS=map.wrapT=THREE.ClampToEdgeWrapping;
      const mat=new THREE.MeshStandardMaterial({map,roughness:1,vertexColors:true,alphaTest:.02,transparent:true,depthWrite:false});
      SHARED_TEX.add(map);SHARED_MATS.add(mat);MAT.oasisContact=mat;
    }
    const geo=new THREE.BufferGeometry();
    geo.setAttribute('position',new THREE.Float32BufferAttribute(p,3));
    geo.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
    geo.setAttribute('color',new THREE.Float32BufferAttribute(c,4));
    geo.setIndex(indices);geo.computeVertexNormals();
    const mesh=new THREE.Mesh(geo,MAT.oasisContact);mesh.receiveShadow=true;
    mesh.renderOrder=1;mesh.name='oasis-contact';group.add(mesh);
  }
  return {contact,base,finish};
}

function oasisVerge(group,boxes,aoAt,tracks,cluster,contact){
  const r=rng32(0x349a+MAPID), basin=MAPID===5;
  const p=[],normals=[],uv=[],c=[],indices=[];
  const density=qLevel===1?.22:qLevel===2?.67:1;
  function open(x,z){
    if(Math.abs(x)>HALF-.65||Math.abs(z)>HALF-.65)return false;
    if(basin){
      if(Math.abs(z)<2.41&&Math.abs(x)<71)return false;
      if(Math.abs(Math.abs(x)-25)<1.92&&x*z>0&&Math.abs(z)<36)return false;
    }else{
      if(Math.max(Math.abs(x),Math.abs(z))<5.2||Math.abs(x)<1.94)return false;
      if(Math.abs(z)<2.6)return false;
    }
    for(const b of boxes){
      const pad=b.kind===2?.58:b.kind===6||b.kind===7?1.05:.24;
      if(x>b.x0-pad&&x<b.x1+pad&&z>b.z0-pad&&z<b.z1+pad)return false;
    }
    for(const b of tracks.lanes)
      if(x>b.x0-.3&&x<b.x1+.3&&z>b.z0-.3&&z<b.z1+.3)return false;
    return true;
  }
  function grass(x,z,h,broom){
    const span=h*(broom?1.04:.76), phase=r()*Math.PI;
    const shade=aoAt(x,z)*(.95+.58*r());
    const cards=h>.26?3:2;
    for(let i=0;i<cards;i++){
      const angle=phase+Math.PI*i/cards;
      const dx=Math.cos(angle)*span,dz=Math.sin(angle)*span;
      const flip=r()<.5?1:-1, height=h*(.79+.21*r());
      const k=p.length/3;
      for(const [s,t] of [[-1,0],[1,0],[1,1],[-1,1]]){
        const a=s*(.83+.17*t);
        p.push(x+a*dx+.14*height*t,height*t-.004,z+a*dz+.07*height*t);
        normals.push(s*.31*Math.cos(angle),.95,s*.31*Math.sin(angle));
        uv.push((broom?.75:.25)+flip*s*.243,t);
        const light=shade*(t?1.21:.32);
        c.push(light*.96,light*1.09,light*.82);
      }
      indices.push(k,k+1,k+2,k,k+2,k+3);
    }
    contact(x,z,h*(broom?.64:.43),h*.62,.55);
  }
  function deposit(x,z,scale){
    if(r()>density||!open(x,z))return;
    contact(x,z,scale*(.52+.44*hash3(x,1,z,17)),0,.71,true);
    if(r()<.78)cluster(x,z,(.081+.142*r())*scale,2+Math.floor(3*r()));
    if(r()<.21)return;
    const count=1+Math.floor(4*r());
    for(let i=0;i<count;i++){
      const a=2.4*i+r()*1.91,d=i===0?.14:(.22+r()*.73)*scale;
      const px=x+Math.cos(a)*d,pz=z+Math.sin(a)*d*.71;
      if(open(px,pz))grass(px,pz,Math.min(.49,scale*(.29+.24*r())*(i===0?1:.77)),i===0&&r()<.58);
    }
  }
  for(const [x,z,nx,nz] of tracks.shoulders){
    for(const sign of [-1,1]){
      if(r()<.63)continue;
      const d=sign*(1.54+1.13*r());
      deposit(x+nx*d,z+nz*d,.72+.51*r());
    }
  }
  for(const b of boxes){
    if(b.kind===19||b.kind===16){
      if(b.kind===19)contact(b.cx,b.cz,1.35,0,.8,true);
      for(let i=0;i<(basin?7:4);i++){
        const a=i*2.4+r(),d=.42+1.46*r();
        deposit(b.cx+Math.cos(a)*(b.w/2+d),b.cz+Math.sin(a)*(b.d/2+d),.84+.4*r());
      }
    }else if(b.kind===2||b.kind===3||b.kind===23){
      // Stay on the sun-baked corners. Never run grass across a doorstep.
      for(const s of [-1,1])deposit(b.cx+s*(b.w/2+.71),b.cz+(r()<.5?-1:1)*(b.d/2+.67),.64+.39*r());
    }
  }
  for(let i=0;i<(basin?116:34);i++)deposit(HALF*(2*r()-1),HALF*(2*r()-1),.51+.56*r());
  if(!indices.length)return;
  const geo=new THREE.BufferGeometry();
  geo.setAttribute('position',new THREE.Float32BufferAttribute(p,3));
  geo.setAttribute('normal',new THREE.Float32BufferAttribute(normals,3));
  geo.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
  geo.setAttribute('color',new THREE.Float32BufferAttribute(c,3));
  geo.setIndex(indices);
  const mesh=new THREE.Mesh(geo,oasisShrubMaterial());
  mesh.name='oasis-verges';mesh.receiveShadow=true;group.add(mesh);
}

// Pebbles gather beside foundations and on the sheltered sides of trunks.
// Keep the top below ankle height. A single indexed mesh, colored at the
// base, avoids a separate object and shadow caster for each small stone.
function oasisGrit(group,boxes,aoAt,tracks){
  const shadows=oasisContacts(group);
  for(const b of boxes)shadows.base(b);
  const r=rng32(3909+MAPID);
  const p=[],uv=[],c=[],index=[];
  function stone(x,z,size){
    if(Math.max(Math.abs(x),Math.abs(z))>HALF-.04)return;
    const y=.007,h=Math.min(.11,size*(.39+.47*r())),phase=r()*6.28;
    const u=r(),v=r(),shade=aoAt(x,z)*(.32+r()*.54);
    shadows.contact(x,z,size,h,.56);
    const skew=.48+.57*hash3(x,size,z,19);
    const first=p.length/3;
    for(let i=0;i<5;i++){
      const a=phase+1.256637*i,R=size*(.65+r()*.46);
      const X=Math.cos(a)*R,Z=Math.sin(a)*R*skew;
      p.push(x+X,y-.014,z+Z,x+.64*X+size*.14,y+h*(.51+.54*r()),z+.59*Z);
      uv.push(u+X*.53,v+Z*.53,u+X*.36,v+Z*.36);
      c.push(shade*.24,shade*.18,shade*.13,shade,shade*.82,shade*.63);
      const k=first+i*2,j=first+(i+1)%5*2;
      index.push(k,k+1,j,k+1,j+1,j);
    }
    for(let i=1;i<4;i++)index.push(first+1,first+i*2+3,first+i*2+1);
  }
  function cluster(x,z,radius,n){
    // Break the circular footprint into a wind-stretched fan.
    const phase=6.28*hash3(x,n,z,9);
    for(let i=0;i<n;i++){
      const a=phase+i*2.41+r(),reach=(i+.5)/n;
      const s=radius*(.3+.84*r())*(1-.72*reach);
      stone(x+Math.cos(a)*reach*.81,z+Math.sin(a)*reach*.46,s);
    }
  }
  for(const b of boxes){
    if(b.kind===2){
      for(const f of facesOf(b)){
        const x=f.cx+f.nx*.22,z=f.cz+f.nz*.22;
        const shift=f.W*.43*(r()<.5?-1:1);
        cluster(x+shift*f.tx,z+shift*f.tz,.139,7);
        for(let i=0;i<6;i++){
          const u=(r()-.5)*f.W,d=r()*.62;
          stone(x+u*f.tx+f.nx*d,z+u*f.tz+f.nz*d,.022+.055*r());
        }
      }
    }else if(b.kind===7||b.kind===19){
      const radius=b.kind===7?b.w*.5:.26;
      for(let i=0;i<3;i++){
        const a=i*2.09+r();
        cluster(b.cx+Math.cos(a)*(radius+.36),b.cz+Math.sin(a)*(radius+.36),.14,8);
      }
    }
  }
  const count=MAPID===3?95:247;
  for(let i=0;i<count;i++){
    const x=(2*r()-1)*HALF,z=(2*r()-1)*HALF;
    if(Math.abs(z)<1.27)continue;
    cluster(x,z,.035+.055*r(),4);
  }
  oasisVerge(group,boxes,aoAt,tracks,cluster,shadows.contact);
  shadows.finish();
  const geo=new THREE.BufferGeometry();
  geo.setAttribute("position",new THREE.Float32BufferAttribute(p,3));
  geo.setAttribute("uv",new THREE.Float32BufferAttribute(uv,2));
  geo.setAttribute("color",new THREE.Float32BufferAttribute(c,3));
  geo.setIndex(index);geo.computeVertexNormals();
  const stones=new THREE.Mesh(geo,MAT.oasisCore);
  stones.name="oasis-stone-scatter";stones.receiveShadow=true;
  group.add(stones);
}

function oasisGround(group,aoAt,boxes,backdrop){
  const sand=oasisSandSurface(aoAt);
  oasisWindWash(sand.geometry);
  sand.receiveShadow=true;
  group.add(sand);
  oasisPaving(group,boxes,aoAt);
  const tracks=oasisRoads(group,aoAt,backdrop.basin);
  oasisGrit(group,boxes,aoAt,tracks);
  oasisOutskirts(group,backdrop,sand.geometry);
}

// Wind-shaped saltbush. Interleave broad leaves and dry panicles so the
// crossing cards still read as one clump after several levels of mipmapping.
function qaratSaltbush(g,r){
  g.save(); g.lineCap="round";
  const leaf=(x,y,angle,len,w,tint)=>{
    g.fillStyle=tint;g.beginPath();
    g.ellipse(x+Math.sin(angle)*len*.7,y-Math.cos(angle)*len*.7,w,len,angle,0,Math.PI*2);
    g.fill();
  };
  const shadow=["#675532","#75613d","#66613e","#887245"];
  const mids=["#908455","#9a935f","#a99768","#8c854d"];
  const tips=["#acac79","#bfaf6b","#ccad67","#b6995d"];
  // Keep the original 92-pixel maximum height of the scrub card.
  const stem=(x0,h,fan,tier)=>{
    const x1=x0+fan*.35+r()*13-6,y1=128-h*.67;
    const x2=x0+fan,y2=128-h;
    g.strokeStyle=tier?"#78532e":"#53432e";g.lineWidth=tier?2.1:3.1;
    g.beginPath();g.moveTo(x0,129);g.quadraticCurveTo(x1,y1,x2,y2);g.stroke();
    for(let j=0;j<8;j++){
      const t=.14+j*.11,u=1-t;
      const x=x0*u*u+2*x1*t*u+x2*t*t,y=128*u*u+2*y1*t*u+y2*t*t;
      const dir=Math.atan2((x1-x0)*u+(x2-x1)*t,(128-y1)*u+(y1-y2)*t);
      const tint=j<3?shadow:j<6?mids:tips;
      const angle=dir+(j%2?-1:1)*(.48+.7*r());
      leaf(x,y,angle,3+4*r(),1.3+1.25*r(),tint[(r()*4)|0]);
      if(j>4&&r()<.31)leaf(x,y,dir,3+r(),1.6,"#dec782");
    }
  };
  for(const [base,w,h,tier] of [[117,82,79,0],[91,54,55,0],[162,63,45,0],[126,58,56,1]]){
    for(let i=0;i<17;i++){
      const a=(i+r())/8.5-1;
      stem(base+11*a,h*(.61+.39*r())*(1-.61*a*a),a*w,tier);
    }
  }
  // Seed heads stand proud of the leafy mass. Let the outermost branches
  // spread from shared roots, avoiding an obvious cross at grazing angles.
  for(let j=0;j<32;j++){
    const a=r()*2-1,x=128+63*a,y=121-r()*14;
    const X=x+42*a,Y=128-(62+28*r())*(1-.61*a*a);
    g.beginPath();g.lineWidth=.85+r()*.87;g.strokeStyle='#ae8e4c';
    g.moveTo(x,y);g.quadraticCurveTo(x+7*a,Y+9,X,Y);g.stroke();
    leaf(X,Y,a,2.2,1.34,j%2?'#dcc48b':'#bfaa6c');
  }
  g.restore();
}

// A bowed coping strip with hand-worked returns. The whole roof perimeter
// samples the same height function, so two adjacent runs meet at the corner.
function oasisCoping(w,d,x,z,h,wall){
  const xLong=w>d, count=Math.max(3,Math.ceil(Math.max(w,d)*1.83));
  const g=new THREE.BoxGeometry(w,.42,d,xLong?count:1,2,xLong?1:count);
  const {position:p,normal:n,uv}=g.attributes;
  for(let i=0;i<p.count;i++){
    const a=p.getX(i)+x,b=p.getZ(i)+z,t=p.getY(i)/.42+.5;
    const v=.034*Math.sin(a*4.88+b*1.9)+.025*Math.cos(a*1.28+b*3.8);
    const inset=t>.93?.025:0;
    const height=t<.94?.42*t:.42+v;
    p.setXYZ(i,p.getX(i)-(!xLong?Math.sign(p.getX(i))*inset:0),height,
      p.getZ(i)-(xLong?Math.sign(p.getZ(i))*inset:0));
    uv.setXY(i,(n.getX(i)?b:a)/2.51,(n.getY(i)?b:h+height)/2.51);
  }
  g.computeVertexNormals();
  put("oasisLimewash",g,x,h,z,wall);
}
// Rain splash and foundation settlement reveal rubble at the foot of an
// earthen wall. Vary the broken edge relative to each length of masonry.
function oasisScour(f,u,width,depth,paint,scale=1){
  if(width<.16)return;
  const phases=hash3(f.cx,2,f.cz,279)*6.28;
  const n=Math.ceil(width*4.8),g=new THREE.PlaneGeometry(width,1,n,2);
  const {position:p,uv}=g.attributes;
  const light=new Float32Array(p.count);
  for(let i=0;i<p.count;i++){
    const x=uv.getX(i),t=uv.getY(i),a=u+p.getX(i);
    const y=scale*(.27+.11*Math.sin(a*2.4+phases)+.133*Math.sin(a*4.57-phases)+
      .22*hash3(f.cx,a,f.cz,241)+.21*Math.pow(2*x-1,8));
    p.setZ(i,.015*hash3(f.cz,a,f.cx,109)*(1-t));
    p.setY(i,.003+t*y);
    uv.setXY(i,(a+f.cx+f.cz)/2.7,(y*t+phases)/2.7);
    light[i]=.43+.37*t+.17*Math.sin(a*2+phases);
  }
  g.userData.hearthLight=light;g.computeVertexNormals();
  fput("oasisCore",g,f,u,0,depth,paint);
}
// The slats sample a longitudinal strip of the shared, weathered timber
// sheet. Teal underpaint survives in the grooves and the frame returns.
function oasisBoard(f,u,y,z,w,h,d,paint){
  const g=new THREE.BoxGeometry(w,h,d,1,h>1.5?2:1,1);
  const {position:p,normal:n,uv}=g.attributes;
  const phase=hash3(u,f.cx,f.cz,522),id=Math.floor(phase*13);
  for(let i=0;i<p.count;i++){
    const s=n.getX(i)?p.getZ(i)/d:p.getX(i)/w;
    uv.setXY(i,p.getY(i)/2.7+phase,(id+.54+s*.81)/13);
  }
  fput("planks",g,f,u,y,z,paint,{ao:true});
}
function oasisCedar(f,u,y,w,h,paint){
  const count=Math.ceil(w/.192);
  for(let j=0;j<count;j++){
    const x=u+w*((j+.5)/count-.5);
    oasisBoard(f,x,y,.081,w/count-.006,h,.052,mixHex(paint,"#d9ceae",.23*hash3(f.cx,x,y,198)));
  }
  for(const s of [-1,1]){
    fbox("planks",f,u,y+s*(h*.5-.12),.123,w,.095,.036,paint,{tu:1.94});
    for(const side of [-1,1])
      fput("metal",new THREE.CylinderGeometry(.017,.023,.017,7),f,u+side*(w*.5-.056),y+s*(h*.5-.12),.149,"#4c4940",{rx:Math.PI*.5});
  }
}

// The zellige friezes and cedar screens share a local atlas. Its private
// seed keeps the layout stream independent of surface weathering.
function oasisFacadeMaterials(){
  if(MAT.oasisLimewash)return;
  const random=rng32(120497);
  function grit(g,w,h,intensity){
    const a=g.getImageData(0,0,w,h),p=a.data;
    for(let i=0;i<p.length;i+=4){
      const v=(random()+random()-1)*intensity;
      p[i]+=v;p[i+1]+=v;p[i+2]+=v;
    }
    g.putImageData(a,0,0);
  }
  // The exposed brown undercoat takes a warm top dressing of dry lime.
  const lime=loadSurfaceTexture(OASIS_DATA.rough_plaster_broken_diff);
  const normalMap=loadSurfaceTexture(OASIS_DATA.rough_plaster_broken_nor_gl,true);
  packingMaterials();
  oasisMaterial("oasisLimewash",lime,{normalMap,normalScale:new THREE.Vector2(.60,.60),roughness:.94});
  MAT.oasisLimewash.color.setRGB(1.78,2.33,4.05);
  const atlas=canvasTex(1024,512,(g,w,h)=>{
    function rect(x,y,a,b,c){g.fillStyle=c;g.fillRect(x,y,a,b);}
    function star(x,y,r,fill,line){
      g.beginPath();
      for(let k=0;k<16;k++){
        const m=k*Math.PI*.125,s=k%2?.56*r:r;
        g.lineTo(x+Math.cos(m)*s,y+Math.sin(m)*s);
      }
      g.closePath();g.fillStyle=fill;g.fill();g.strokeStyle=line;g.lineWidth=1.5;g.stroke();
    }
    // Four inset window types, with deep painted reveals and either pierced
    // woodwork, turned spindles, operable louvres or sunlit woven blinds.
    for(let i=0;i<4;i++){
      g.save();g.translate(i*256,0);g.beginPath();g.rect(0,0,256,256);g.clip();
      rect(0,0,256,256,"#4d3826");rect(5,5,246,246,"#966440");rect(14,14,228,228,"#342317");
      const glass=g.createLinearGradient(0,0,0,255);
      glass.addColorStop(0,"#171516");glass.addColorStop(.35,"#283039");glass.addColorStop(1,"#504439");
      rect(20,20,216,216,glass);
      if(i===2||i===3){
        const color=i===2?"#a4885b":"#645441", base=i===2?157:223;
        for(let k=18;k<base;k+=6){
          rect(18,k,220,4,color);rect(18,k,220,1,"#c8b68e");
        }
        for(let k=28;k<236;k+=24)rect(k,18,2,base-16,"#2f1e197a");
      }
      g.save();g.beginPath();g.rect(19,19,218,218);g.clip();
      if(!i){
        for(let x=16;x<274;x+=43)for(let y=18;y<274;y+=43){
          star(x,y,25,"#83552f","#aa8051");
          star(x,y,17,"#211c19","#4c3224");
        }
      }else if(i===1||i===3){
        for(let x=30;x<237;x+=24){
          rect(x,14,6,225,"#6e4829");rect(x,20,2,213,"#a0724e");
          for(let y=30;y<220;y+=47){
            rect(x-4,y,14,12,"#7d5434");rect(x-2,y+2,10,2,"#b78756");
          }
        }
        for(let y=48;y<229;y+=47)rect(12,y,223,7,"#5d3d26");
      }
      g.restore();
      const shade=g.createLinearGradient(0,8,0,108);
      shade.addColorStop(0,"#160f09e8");shade.addColorStop(1,"#24171100");
      rect(12,14,232,117,shade);
      for(const x of [17,122,228]){rect(x,13,11,225,"#5e3e26");rect(x,15,2,220,"#ac7f51");}
      rect(11,235,234,4,"#bd9564");
      g.restore();
    }
    // Glazed eight-point tiles. One row per pigment family. Inset the UVs
    // into the rows to keep the other clay colours out of distant mip levels.
    const glazes=[["#265d64","#dfad53"],["#264769","#48a6a2"],["#8d432b","#48736c"],["#3f573b","#c6853e"]];
    for(let i=0;i<4;i++){
      const [deep,mid]=glazes[i],y=256+32*i;
      rect(0,y,w,32,deep);rect(0,y+4,w,24,"#e8d9b8");
      for(let j=0;j<32;j++){
        const x=j*32;
        star(x+16,y+16,13.8,deep,"#c39c68");
        rect(x+14,y+14,4,4,mid);
        g.beginPath();g.moveTo(x,y+7);g.lineTo(x+6,y+16);g.lineTo(x,y+25);g.lineTo(x-6,y+16);
        g.closePath();g.fillStyle=mid;g.fill();
      }
      for(let x=0;x<w;x+=64)rect(x,y+1,1,30,"#604e4455");
    }
    // Chalking, streaks and exposed clay on the lower lime-washed course.
    rect(0,384,w,128,"#f7f6f4");
    for(let k=0;k<1100;k++){
      const x=random()*w, y=506-120*random()**2;
      rect(x,y,.4+random()*6,3+random()**2*26,"#70502a24");
    }
    for(let j=0;j<55;j++){
      const x=random()*w,y=492-random()*99;
      for(let k=0;k<65;k++){
        const a=random()*Math.PI*2,d=random();
        rect(x+Math.cos(a)*22*d,y+Math.sin(a)*8*d,.7+4*random(),.7+3*random(),"#7c5f3e59");
      }
    }
    const gritBand=g.createLinearGradient(0,440,0,512);
    gritBand.addColorStop(0,"#6c513700");gritBand.addColorStop(1,"#5c3a1fd8");rect(0,440,w,72,gritBand);
    grit(g,w,h,21);
  });
  atlas.wrapT=THREE.ClampToEdgeWrapping;
  oasisMaterial("oasisCraft",atlas,{roughness:.78},.23);
}
function oasisPanel(fa,u,y,out,w,h,ink,left,top,width,height){
  const p=new THREE.PlaneGeometry(w,h),uv=p.attributes.uv;
  for(let k=0;k<4;k++)uv.setXY(k,(left+uv.getX(k)*width)/1024,1-(top+(1-uv.getY(k))*height)/512);
  fput("oasisCraft",p,fa,u,y,out,ink);
}
function oasisFrieze(fa,u,y,out,w,h,id){
  const count=Math.max(1,Math.round(w/(h*1.15)));
  oasisPanel(fa,u,y,out,w,h,"#ffffff",0,258+32*id,32*count,28);
}
function oasisDoor(f,door,h,style){
  const u=door.u,W=door.width,y=door.height,half=W/2,wood="#765030";
  const extent=Math.min(.34,f.W/2-Math.abs(u)-half-.025);
  if(extent<.12)return;
  const timber=style.lunette?"#a5eff1":"#d0eaea";
  if(style.tile!==2){
    for(const s of [-1,1])oasisBoard(f,u+s*(half+.034),y*.5,.049,.104,y,.139,"#eddbbb");
    fbox("planks",f,u,y+.085,.068,W+.43,.194,.205,"#efdbb0",{tu:2.75});
    oasisCedar(f,u,y*.5,1.008,y-.058,timber);
    fput("metal",new THREE.TorusGeometry(.064,.013,5,12),f,u+.297,y*.516,.166,"#635642");
    return;
  }
  // Jamb returns begin outside the clear opening. Stone corbels, transom
  // and solar shade sit above the authored lintel, including at full tilt.
  const width=W+2*extent;
  for(const s of [-1,1]){
    const x=u+s*(half+.136);
    fbox("oasisLimewash",f,x,y/2,.051,.255,y,.102,style.frame,{tu:1.7});
    fbox("wood",f,u+s*(half+.047),y/2,.083,.084,y,.118,wood,{tu:1.1});
    for(const v of [.135,y-.157])fbox("stone",f,x,v,.083,.258,.265,.16,"#d4b685",{tu:.9});
    fbox("oasisLimewash",f,u+s*(half+.21),y/2,.112,.06,y-.54,.026,style.ink,{tu:1.2});
  }
  fbox("wood",f,u,y+.081,.114,width-.06,.155,.231,wood,{tu:1.5});
  fbox("oasisLimewash",f,u,y+.31,.069,width-.14,.314,.144,style.frame,{tu:1.5});
  oasisFrieze(f,u,y+.304,.15,width-.19,.202,style.tile);
  // Exposed hardware gives the entrance scale even when viewed obliquely.
  for(const side of [-1,1]){
    fbox("metal",f,u+side*.39,.27,.073,.17,.052,.016,"#644936");
    fbox("metal",f,u+side*.39,1.84,.073,.17,.052,.016,"#644936");
  }
  fput("metal",new THREE.TorusGeometry(.058,.009,5,14),f,u+.32,1.01,.093,"#d3a45f");
  fbox("metal",f,u+.32,1.08,.074,.039,.05,.045,"#b1895b");
  const ornate=h>4.5 && style.lunette;
  if(ornate){
    const center=y+.495,rad=Math.min(.76,half-.037);
    fput("wood",new THREE.CircleGeometry(rad,20,0,Math.PI),f,u,center,.061,"#523824");
    fput("oasisLimewash",new THREE.RingGeometry(rad-.03,rad+.127,24,1,0,Math.PI),f,u,center,.093,style.frame);
    for(let i=1;i<8;i++){
      const a=i*Math.PI/8;
      fbox("wood",f,u+Math.cos(a)*rad*.5,center+Math.sin(a)*rad*.5,.092,rad,.032,.051,"#d7b87e",{rz:a});
    }
    fput("metal",new THREE.CircleGeometry(.146,10,0,Math.PI),f,u,center,.122,"#b38648");
    fbox("wood",f,u,y+.485,.103,width,.102,.225,wood,{tu:.9});
  }else{
    const depth=style.canopy?.71:.32;
    for(const s of [-1,1]) fbox("wood",f,u+s*(half+.096),y+.462,depth*.52,.104,.12,depth,wood,{rx:.14});
    fbox("wood",f,u,y+.564,depth*.48,width,.083,depth,"#714721",{rx:.12,tu:1.5});
    fbox("oasisLimewash",f,u,y+.532,depth*.96,width,.088,.079,style.canopy||style.ink,{tu:.84});
  }
  // One aged brass lantern, seated over a jamb rather than in the doorway.
  if(style.lamp){
    const x=u+(u>0?-1:1)*(half+.14),y0=y-.53;
    fbox("metal",f,x,y0+.165,.186,.095,.053,.214,"#46372b");
    fput("lamp",new THREE.CylinderGeometry(.078,.078,.185,6),f,x,y0,.218,"#ffcf86");
    for(const s of [-1,1])fput("metal",new THREE.CylinderGeometry(.053,.109,.09,6),f,x,y0+.128*s,.218,"#76512d",{rz:s<0?Math.PI:0});
  }
}
function oasisStyle(cx,cz,paint,wall){
  const r=hash3(cx,MAPID,cz,67),tile=MAPID===3?Math.floor(4*r):[1,2,1,0][Math.floor(4*r)];
  const ink=["#397171","#345a7a","#a4553d","#536543"][tile];
  return {tile,ink,frame:mixHex(wall,"#fff4de",.57),paint:mixHex(paint,"#527774",.77),
    lunette:r<.52};
}
function oasisStreet(f,portal,h,style){
  const r=hash3(f.cx,2,f.cz,80);
  // Split the damp-stained plinth around the actual painted door.
  let begin=-f.W/2;
  function run(end){
    const w=end-begin,u=(end+begin)*.5;
    if(w<.034)return;
    oasisScour(f,u,w,.008,style.frame,style.tile===2?1.26:.81);
  }
  if(portal){
    run(portal.u-portal.width/2);
    begin=portal.u+portal.width/2;
  }
  run(f.W/2);
  if(h>5.1&&style.tile===2)fbox("oasisLimewash",f,0,h-.129,.036,f.W,.108,.08,style.frame,{tu:1.38});
  // Deep, cedar-lined slots sit above the occupied floors, just under
  // the parapet. Keep them off the corners where adjacent fronts meet.
  const clear=h-(h>5.9?5.6:2.8);
  if(clear>1.14&&r<.63){
    const centre=style.lunette?0:(r<.32?-1:1)*f.W*.23;
    for(const x of [-.292,0,.292]){
      fbox("oasisLimewash",f,centre+x,h-.8,.026,.244,.37,.056,style.frame);
      fbox("wood",f,centre+x,h-.8,.058,.13,.24,.037,"#39281b");
      fbox("wood",f,centre+x,h-.653,.087,.244,.034,.094,"#77543a");
    }
  }
  // Recessed string courses mark the upper floor; short clay spouts cap
  // the corners and throw small shadows down the limewash.
  if(h>5.9){
    fbox("oasisLimewash",f,0,3.61,.023,f.W,.098,.082,style.frame,{tu:1.3});
    if(r>.64)oasisFrieze(f,0,3.465,.016,f.W,.152,style.tile);
  }
  if(f.W>4.2 && r<.83){
    const x=(f.W/2-.44)*(r>.33?1:-1);
    fbox("oasisLimewash",f,x,h+.112,.031,.272,.238,.081,style.frame);
    fput("wood",new THREE.CylinderGeometry(.086,.077,.365,8,1,true),f,x,h+.08,.21,"#975e37",{rx:1.69});
    fput("plain",new THREE.CircleGeometry(.083,8),f,x,h+.062,.37,"#39251b",{rx:.12});
  }
}
function oasisWindow(f,u,y,style,variant){
  const w=.823,h=1.082,cy=y+h/2;
  fbox("oasisLimewash",f,u,cy,.031,w+.183,h+.18,.086,style.frame,{tu:1.4});
  if(variant<.54){
    fbox("wood",f,u,cy,.06,w+.015,h,.055,"#392e23");
    oasisCedar(f,u,cy,w,h-.014,variant<.42?"#99e3ef":"#d4e3c3");
    fbox("planks",f,u,y+h+.082,.102,w+.25,.157,.211,"#e5cca8",{tu:2.1});
    return;
  }
  const panel=variant<.55?2:variant<.78?1:3;
  oasisPanel(f,u,cy,.084,w,h,"#ffffff",256*panel+3,3,250,250);
  fbox("wood",f,u,y+h+.098,.096,w+.4,.112,.193,"#695035",{tu:1});
  fbox("oasisLimewash",f,u,y-.082,.083,w+.264,.101,.207,style.frame,{tu:1.32});
  if(variant<.8){
    const a=.08+variant*.67;
    for(const s of [-1,1]){
      const ox=u+s*(w/2+.232);
      fbox("slats",f,ox,cy,.098,.371,h,.056,style.paint,{stretch:true,ry:-s*a});
      for(const t of [-.38,.38])
        fbox("wood",f,ox,cy+t,.137,.375,.066,.037,style.ink,{ry:-s*a});
    }
  }else if(variant<.925){
    for(const v of [-.339,0,.339])fbox("metal",f,u+v,cy,.107,.024,h,.035,"#43352e");
    fbox("metal",f,u,y+.238,.118,w,.038,.042,"#464038");
  }
}
function oasisTank(x,h,z){
  for(const y of [.18,.84])put("metal",new THREE.CylinderGeometry(.434,.434,.056,14),x,h+y,z,"#646461");
  put("metal",new THREE.CylinderGeometry(.178,.19,.096,10),x,h+1.095,z,"#454846");
  box("metal",.048,.76,.048,x+.466,h+.418,z,"#7c6f60");
  box("metal",.153,.05,.052,x+.418,h+.795,z,"#7c6f60");
}

// Keep the collision footprint intact. Pin the four wall faces to one
// bevelled arris so the texture returns around the corner without gaps.
function oasisShell(x,z,w,h,d,paint){
  const nx=Math.ceil(w/1.67)+2,ny=Math.max(5,Math.ceil(h/.82)),nz=Math.ceil(d/1.67)+2;
  const shell=new THREE.BoxGeometry(w,h,d,nx,ny,nz);
  const {position:p,uv,normal}=shell.attributes;
  const tile=3.98+hash3(x,h,z,889)*.88;
  const light=shell.userData.hearthLight=new Float32Array(p.count);
  function edge(v,size,count){
    const j=Math.round((v/size+.5)*count);
    if(j===0||j===count)return Math.sign(v)*size*.5;
    return ((j-1)/(count-2)-.5)*(size-.226);
  }
  for(let i=0;i<p.count;i++){
    let X=edge(p.getX(i),w,nx),Z=edge(p.getZ(i),d,nz);
    const y=p.getY(i)+h/2,nx0=normal.getX(i),nz0=normal.getZ(i);
    const seed=hash3(X+x,y,Z+z,273);
    const corner=Math.abs(X)>w/2-.001&&Math.abs(Z)>d/2-.001;
    if(corner){
      const inset=.028+.017*seed+.012*Math.sin(8.71*y+x);
      X-=Math.sign(X)*inset;Z-=Math.sign(Z)*inset;
    }
    p.setXYZ(i,X,y,Z);
    const u=nx0?-nx0*(Z+z):(nz0||1)*(X+x);
    uv.setXY(i,u/tile,(normal.getY(i)?Z+z:y)/tile);
    const base=.56*Math.exp(-y*1.44),edgeShade=.17*Math.exp((y-h)*2.9);
    light[i]=(.99-base-edgeShade+.122*(seed-.5))*(.992+.047*Math.sin(y*.73+u*.94));
  }
  shell.computeVertexNormals();
  put('oasisLimewash',shell,x,0,z,paint);
}

// Wind erosion exposes broken stones in the earth wall. Shallow returns
// stay inside the original masonry trim and clear of the player capsule.
function oasisFooting(f,side,hue,portal){
  const r=rng32(1+Math.floor(hash3(f.cx,side,f.cz,51)*4294967295));
  for(let row=0;row<3;row++){
    const n=3-row;
    for(let j=0;j<n;j++){
      if(j>0&&r()>.79)continue;
      const u=side*(f.W*.5-.214-.304*j-.108*(row%2));
      if(portal&&Math.abs(u-portal.u)<portal.width*.5+.27)continue;
      const stone=new THREE.SphereGeometry(1,5,3,0,Math.PI);
      const {position:p,uv}=stone.attributes;
      const light=stone.userData.hearthLight=new Float32Array(p.count);
      const w=.156+.09*r(),h=.114+.046*r(),depth=.046+.063*r();
      const phase=r();
      for(let i=0;i<p.count;i++){
        const a=p.getX(i),b=p.getY(i),v=p.getZ(i);
        p.setXYZ(i,a*w+b*.021,b*h,v*depth);
        light[i]=(.73+.22*b+.08*v)*(row?.97:.78);
        uv.setXY(i,phase+a*w*.55,phase+b*h*.6);
      }
      stone.computeVertexNormals();
      fput('oasisCore',stone,f,u,.066+row*.161+.031*r(),.004,hue);
    }
  }
}

// Slip-painted water jars tucked against the stonework. Their small
// handles run parallel to the wall and never project into a doorway.
function oasisEwer(f,u,scale,tint){
  const profile=[[.08,.01],[.108,.036],[.149,.208],[.14,.31],[.091,.37],[.06,.409],
    [.065,.477],[.09,.487],[.086,.51],[.067,.515],[.053,.435]];
  const geo=new THREE.LatheGeometry(profile.map(([x,y])=>new THREE.Vector2(x,y)),14);
  const {position:p,uv}=geo.attributes,shade=geo.userData.hearthLight=new Float32Array(p.count);
  for(let i=0;i<p.count;i++){
    const y=p.getY(i),a=uv.getX(i)*Math.PI*2;
    shade[i]=(.57+.49*Math.min(y*5,1))*(.88+.18*Math.cos(a));
    p.setXYZ(i,(p.getX(i)+y*.014)*scale,y*scale,p.getZ(i)*scale);
    uv.setXY(i,uv.getX(i),y*.93);
  }
  const out=.15*scale;
  fput('oasisCore',geo,f,u,.004,out,tint);
  fput('plain',new THREE.CircleGeometry(.055*scale,14),f,u,.451*scale,out,'#312117',{rx:-Math.PI/2});
  for(const side of [-1,1]){
    fput('oasisCore',new THREE.TorusGeometry(.068*scale,.014*scale,4,10,Math.PI),f,
      u+.112*scale*side,.365*scale,out,tint,{rz:-side*1.25});
  }
  for(const y of [.252,.281]){
    const radius=(.149-(y-.208)*.09)*scale;
    fput('wood',new THREE.CylinderGeometry(radius,radius+.002,.014*scale,14,1,true),
      f,u+.004,y*scale,out,'#674528');
  }
}

// Short solar shade with splayed braces over an exposed entrance.
function oasisPorch(f,door,style){
  const u=door.u,y=door.height+.51;
  const timber='#c9a87c',dark='#846042';
  function point(x,v,out){
    const [X,Z]=fpoint(f,u+x,out);
    return new THREE.Vector3(X,y+v,Z);
  }
  for(const side of [-1,1]){
    const x=side*.715;
    fbox('planks',f,u+x,y-.069,.416,.08,.113,.865,timber,{rx:.16,tu:1.9});
    fbox('planks',f,u+x,y-.212,.07,.117,.499,.128,timber,{tu:1.7});
    seg('planks',point(x,-.415,.072),point(x,-.147,.59),.056,dark);
    for(let i=0;i<3;i++)fbox('plain',f,u+x,y-.13,.74+i*.02,.094,.148,.012,'#b79f7b');
  }
  fbox('planks',f,u,y-.15,.781,1.985,.084,.076,timber,{tu:2.2});
  for(let i=0;i<12;i++){
    const z=.05+i*.069;
    fbox('planks',f,u,y+.028-z*.161,z,1.94+.069*Math.sin(i*1.73),.041,.067,
      i%3?'#e0c58d':'#c39861',{rx:.162,tu:1.9});
  }
  fbox('oasisLimewash',f,u,y-.128,.841,1.99,.113,.054,style.frame,{tu:1.32});
  oasisFrieze(f,u,y-.131,.873,1.925,.084,style.tile);
  const x=u+(u>0?-1:1)*.947;
  fbox('metal',f,x,y-.43,.131,.056,.048,.266,'#644230');
  fput('metal',new THREE.CylinderGeometry(.019,.025,.116,6),f,x,y-.5,.239,'#503425');
  fput('lamp',new THREE.CylinderGeometry(.071,.059,.15,6),f,x,y-.68,.239,'#ffd89d');
  for(const s of [-1,1])fput('metal',new THREE.CylinderGeometry(.041,.09,.092,6),f,x,y-.68+s*.111,.239,'#88512b',{rz:s<0?Math.PI:0});
}

function adobeHouse(b, onlyFace) {
  const w = b.x1 - b.x0, d = b.z1 - b.z0, cx = (b.x0 + b.x1) / 2, cz = (b.z0 + b.z1) / 2, h = b.h, wall = mixHex(pick(ADOBE),MAPID===3?"#fff5e6":"#deb486",.52), paint = pick(DOOR_PAINT);
  oasisFacadeMaterials();
  const style=oasisStyle(cx,cz,paint,wall);
  if(onlyFace)box('oasisLimewash',w,h,d,cx,h/2,cz,wall,{tu:4.3,ao:true,segH:Math.ceil(h/.6)});
  else oasisShell(cx,cz,w,h,d,wall);
  // parapet round a flat roof, with rain spouts
  const pt=.24,pc=mixHex(wall,"#ffffff",.10);
  for(const s of [-1,1]){
    oasisCoping(w,pt,cx,cz+s*(d-pt)/2,h,pc);
    oasisCoping(pt,d-2*pt,cx+s*(w-pt)/2,cz,h,pc);
  }
  box("oasisLimewash", w - 0.1, 0.04, d - 0.1, cx, h + 0.02, cz, mixHex(wall, "#8a6a4a", 0.25), { tu: 3 }); // roof deck
  // roof clutter: water tanks, a dish, a clothesline
  if (RND() < 0.8) { const tx = b.x0 + 0.9 + RND() * (w - 1.8), tz = b.z0 + 0.9 + RND() * (d - 1.8); put("metal", new THREE.CylinderGeometry(0.42, 0.42, 1.0, 14), tx, h + 0.55, tz, pick(["#e6e4dc", "#2f4f6a", "#c9c2b0"])); box("metal", 0.9, 0.08, 0.9, tx, h + 0.05, tz, "#555"); oasisTank(tx,h,tz); }
  if (RND() < 0.45) { const dx = b.x0 + 0.7 + RND() * (w - 1.4), dz = b.z0 + 0.7; put("metal", new THREE.SphereGeometry(0.42, 12, 6, 0, Math.PI * 2, 0, 0.9), dx, h + 0.75, dz, "#e9e6de", { rx: 1.1 }); put("metal", new THREE.CylinderGeometry(0.03, 0.03, 0.7, 5), dx, h + 0.35, dz, "#444"); }
  if (RND() < 0.5 && w > 4 && d > 4) laundry(new THREE.Vector3(b.x0 + 0.6, h + 1.5, b.z0 + 1.2 + RND() * (d - 2.4)), new THREE.Vector3(b.x1 - 0.6, h + 1.5, b.z0 + 1.2 + RND() * (d - 2.4)));
  const floors = h > 5.9 ? 2 : 1;
  for (const fa of facesOf(b)) {
    if (onlyFace && fa.id !== onlyFace) continue;
    let portal=null;
    const [px, pz] = fpoint(fa, 0, 0.7);
    // projecting roof beams on the long faces
    if (fa.W >= d && fa.W >= w - 0.01) for (let u = -fa.W / 2 + 0.5; u < fa.W / 2 - 0.3; u += 0.85) { const [vx, vz] = fpoint(fa, u, 0.7); if (exposed(vx, vz)) viga(fa, u, h - 0.35); }
    if (fa.W < 3) continue;
    const n = Math.max(1, Math.floor(fa.W / 2.8)), sp = fa.W / n, toCentre = fa.nx * -fa.cx + fa.nz * -fa.cz > 0;
    for (let f = 0; f < floors; f++) for (let i = 0; i < n; i++) {
      const u = -fa.W / 2 + sp * (i + 0.5), [qx, qz] = fpoint(fa, u, 0.7);
      if (!exposed(qx, qz)) continue;
      if (f === 0 && i === Math.floor(n / 2) && exposed(px, pz) && (toCentre || RND() < 0.5)) { // painted door, timber lintel, cloth awning
        fbox("plain", fa, u, 1.1, 0.0, 1.14, 2.2, 0.04, "#2a2018");
        fbox("door", fa, u, 1.08, 0.03, 1.0, 2.12, 0.05, paint, { stretch: true });
        // Draw the awning palette and lamp in the same order as the source
        // layout. The tapers, glazed trim and hardware have no shared draws.
        const canopy=RND()<.6?pick(AWNINGS):null,lamp=RND()<.5;
        portal={u,width:1.14,height:2.2};
        oasisDoor(fa,portal,h,{...style,canopy,lamp});
        continue;
      }
      oasisWindow(fa,u,f===0?1.25:4.15,style,RND());
    }
    if(exposed(px,pz)){
      oasisStreet(fa,portal,h,style);
      if(!onlyFace){
        const grove=MAPID===5&&w<=5.1&&d<=6.1;
        const hand=hash3(fa.cx,0,fa.cz,29)<.5?-1:1;
        oasisFooting(fa,hand,mixHex(wall,'#eccea3',.36),portal);
        if(grove)oasisFooting(fa,-hand,style.frame,portal);
        if(portal&&style.tile!==2&&(grove?fa.W>=d:hash3(fa.cx,h,fa.cz,29)<.28)){
          oasisPorch(fa,portal,style);
          fbox('oasisCore',fa,portal.u,.033,.095,1.29,.068,.229,'#c6af8d',{tu:1.56});
        }
        if(portal&&MAPID===3&&toCentre&&fa.W>=4.9){
          const side=portal.u>0?-1:1;
          oasisEwer(fa,side*(fa.W/2-.51),1.13,'#c98a5e');
        }
        if(portal&&grove&&n===1){
          const side=Math.sign(fa.cx)||1;
          oasisWindow(fa,side*1.59,1.187,style,.28);
          oasisEwer(fa,-side*1.55,1.22,'#bb7141');
          oasisEwer(fa,-side*1.91,.85,'#d6ad79');
          const x=-side*(fa.W/2-.26);
          fput('wood',new THREE.CylinderGeometry(.04,.05,h-.32,9),fa,x,h*.5+.04,.093,'#7b4b32');
          for(let i=0;i<3;i++)fbox('metal',fa,x,.41+i*(h-.91)/2,.081,.148,.048,.137,'#654d34');
        }
      }
    }
    if(toCentre&&fa.W>5&&RND()<.35){
      const color=pick(SIGNS);
      if(!portal){
        fbox("oasisLimewash",fa,0,2.96,.034,2.52,.295,.077,color,{tu:2});
        oasisFrieze(fa,0,2.96,.079,2.448,.223,style.tile);
      }
    }
  }
}

// Coursed coping, with a narrow bevel that catches the sky. Keep every part
// in the normal Batch path so Qarat's destructible walls disappear together.
function oasisWall(b,wall) {
  const {w,d,cx,cz,h}=b, alongX=w>d;
  const length=Math.max(w,d)+.06,depth=Math.min(w,d)+.06;
  const blocks=Math.max(1,Math.round(length/.84)),step=length/blocks;
  box("oasisLimewash",w,h-.10,d,cx,(h-.10)/2,cz,wall,{tu:2.75,ao:true,segH:3});
  box("oasisLimewash",w+.016,.101,d+.016,cx,h-.061,cz,"#977251",{tu:1.4});
  const curb=mixHex(wall,"#fff4dd",.45);
  for(let j=0;j<blocks;j++){
    const s=(j+.5)*step-length*.5, x=alongX?cx+s:cx,z=alongX?cz:cz+s;
    const c=hash3(x,h,z,83),height=.113-.007*c;
    const geo=new THREE.BoxGeometry(alongX?step-.009:depth,height,alongX?depth:step-.009,1,3,1);
    const {position:p,normal:n,uv}=geo.attributes;
    for(let k=0;k<p.count;k++){
      const edge=Math.abs(p.getY(k))>height*.33, bevel=edge?.012:0;
      const X=p.getX(k)-Math.sign(p.getX(k))*bevel,Z=p.getZ(k)-Math.sign(p.getZ(k))*bevel;
      const Y=Math.sign(p.getY(k))*(height*.5-(edge?0:.012));
      p.setXYZ(k,X,Y,Z);
      uv.setXY(k,(Math.abs(n.getX(k))>.5?z+Z:x+X)*.85,(n.getY(k)?z+Z:h+Y)*.85+c);
    }
    geo.computeVertexNormals();
    put("oasisLimewash",geo,x,h-height*.5-c*.004,z,mixHex(curb,"#ae8661",c*.23));
  }
  for(const f of facesOf(b)){
    const dado=Math.min(.38,h*.24);
    oasisScour(f,0,f.W,.006,wall,dado*1.59);
    if(h<1.65 || f.W<5)continue;
    const bays=Math.ceil(f.W/5.65);
    for(let k=0;k<bays;k++){
      const u=(k+.5)*f.W/bays-f.W*.5;
      fbox("oasisLimewash",f,u,(h-.1)/2,.014,.288,h-.10,.042,wall,{tu:1.61,ao:true});
      fbox("oasisLimewash",f,u,h-.24,.021,.328,.104,.061,curb);
    }
  }
}
function harraPost(b){
  const f=face("support",b.cx,b.cz,0,1,b.w);
  oasisBoard(f,0,b.h*.5,0,b.w-.023,b.h,b.d-.023,"#e4d7b8");
  for(const y of [.116,b.h-.26]){
    box("metal",b.w,.062,b.d,b.cx,y,b.cz,"#564a3d");
    for(const side of [-1,1]) fput("metal",new THREE.CylinderGeometry(.021,.018,.016,7),
      f,0,y,side*(b.d*.5+.004),"#907348",{rx:Math.PI*.5});
  }
}
function lowAdobeWall(b) {
  oasisWall(b,pick(ADOBE));
}

// Use one strip of the plank sheet down the length of a single timber.
// Rotating the UVs keeps the grain vertical without slicing upright posts.
function oasisUpright(f,u,y,out,w,h,d,paint){
  const g=new THREE.BoxGeometry(w,h,d,1,3,1);
  const {position:p,normal:n,uv}=g.attributes;
  const plank=Math.floor(hash3(f.cx+u,y,f.cz,146)*8);
  for(let i=0;i<p.count;i++){
    const X=p.getX(i),Y=p.getY(i),Z=p.getZ(i);
    if(Math.abs(n.getY(i))>.5)uv.setXY(i,X,plank/8+.063+.101*Z/d);
    else uv.setXY(i,Y/2+plank*.178,plank/8+.067+.104*(n.getX(i)?Z/d:X/w));
  }
  fput("wood",g,f,u,y,out,paint,{ao:true});
}

// A real closed gate on the native map boundary. The slatted transom keeps
// the silhouettes of the mesas and palm grove visible from the street.
function harraGate(sign,segments){
  const wall="#d9b48a",cap="#f1d7b2",wood="#653e28",iron="#49453d",brass="#ad8345";
  const x=sign*(HALF+.66), f=face("gate",x,0,-sign,0,8.4);
  const side=sign<0?"W":"E";
  for(const s of [-1,1]){
    // Span the exact irregular gap left by the generated house backs.
    let end=HALF;
    for(const part of segments){
      if(part.side!==side)continue;
      const edge=s>0?part.b.z0:-part.b.z1;
      if(edge>0)end=Math.min(end,edge);
    }
    if(end>4.21){
      const z=s*(end+4.16)*.5;
      oasisWall({cx:sign*(HALF+.36),cz:z,w:.54,d:end-4.16,h:2.61,
        x0:sign*(HALF+.36)-.27,x1:sign*(HALF+.36)+.27,z0:z-(end-4.16)/2,z1:z+(end-4.16)/2},wall);
    }
    const u=3.6*s;
    fbox("oasisLimewash",f,u,2.6,0,1.2,5.2,1.2,wall,{tu:2.55,ao:true,segH:5});
    fbox("oasisLimewash",f,u,.386,0,1.28,.772,1.28,"#bb956e",{tu:1.7,ao:true});
    for(const h of [.79,3.94,4.38]) fbox("oasisLimewash",f,u,h,0,1.31,.096,1.31,cap);
    oasisFrieze(f,u,4.16,.609,1.202,.328,1);
    fbox("wood",f,u,2.98,.807,.11,.11,.511,wood);
    fbox("metal",f,u,2.871,.988,.03,.18,.03,iron);
    fput("lamp",new THREE.CylinderGeometry(.108,.108,.26,6),f,u,2.65,.988,"#ffd691");
    for(const t of [-1,1])
      fput("metal",new THREE.CylinderGeometry(.07,.155,.13,6),f,u,2.65+t*.19,.988,brass,{rz:t<0?Math.PI:0});
    const base=s*1.5;
    fbox("wood",f,base,1.507,-.11,3.03,3.034,.041,"#312216");
    for(let j=0;j<15;j++){
      const q=base+(j-7)*.2;
      oasisUpright(f,q,1.506,-.038,.197,3,.141,mixHex(wood,"#be8757",hash3(q,3,x,71)*.47));
      oasisUpright(f,q,3.739,-.012,.052,1.42,.094,wood);
      fbox("wood",f,q,3.72,-.01,.09,.255,.124,wood);
    }
    for(const dz of [-1.409,1.409]) oasisUpright(f,base+dz,2.212,.061,.168,4.41,.171,wood);
    for(const h of [.29,1.61,2.78]){
      fbox("metal",f,base,h,.071,2.704,.105,.068,iron);
      for(const z of [-1.17,-.77,.77,1.17])
        fput("metal",new THREE.CylinderGeometry(.024,.028,.026,8),f,base+z,h,.115,brass,{rx:Math.PI/2});
    }
    fbox("metal",f,.282*s,1.329,.1,.165,.269,.054,iron);
    fput("metal",new THREE.TorusGeometry(.092,.018,5,14),f,.282*s,1.265,.153,brass);
  }
  fbox("wood",f,0,3.053,.061,6,.131,.177,wood);
  fbox("wood",f,0,4.5,0,7.6,.2,.3,wood);
  fbox("oasisLimewash",f,0,5,0,8.4,.9,1.2,wall,{tu:2.66});
  fbox("oasisLimewash",f,0,5.421,0,8.65,.119,1.41,cap);
  oasisFrieze(f,0,4.823,.611,8.36,.209,0);
  for(let j=-5;j<=5;j++)fbox("wood",f,j*.757,5.129,.718,.138,.168,.303,wood);
}

function harraEmblem(g,w,h){
  const rand=rng32(71127), deep="#17494c", gold="#ddb469", ivory="#e8ddb8";
  const rect=(x,y,a,b,c)=>{g.fillStyle=c;g.fillRect(x,y,a,b);};
  rect(0,0,w,h,"#306461");
  // Hand-painted ivory band with a water drop cut by two wave troughs.
  rect(0,79,w,324,deep);rect(0,85,w,311,gold);rect(0,98,w,285,ivory);
  g.beginPath();g.arc(256,240,109,0,Math.PI*2);g.fillStyle=deep;g.fill();
  g.strokeStyle=gold;g.lineWidth=6;g.stroke();
  g.beginPath();g.moveTo(256,151);
  g.bezierCurveTo(247,184,201,222,201,257);
  g.bezierCurveTo(201,326,311,326,311,257);g.bezierCurveTo(311,222,265,184,256,151);
  g.fillStyle=ivory;g.fill();
  for(const y of [252,273]){
    g.beginPath();g.moveTo(185,y);g.bezierCurveTo(245,y-46,255,y+45,327,y-3);
    g.lineWidth=11;g.strokeStyle=deep;g.stroke();
  }
  g.fillStyle=deep;g.font="900 146px sans-serif";g.fillText("HARRA",396,277,492);
  rect(402,301,108,5,deep);rect(768,301,108,5,deep);
  g.font="700 29px sans-serif";g.fillText("W A T E R   •   0 3",531,314,211);
  // Sun fading, lap joints, rivet heads, oxidation from failed bolt seals.
  for(let i=0;i<140;i++)rect(w*rand(),0,1+rand()*21,h,"#ffe8c008");
  for(const x of [86,937]){rect(x,0,8,h,"#241b1670");rect(x+6,0,3,h,"#ffe5b16c");}
  for(let j=0;j<2;j++)for(let i=0;i<29;i++){
    const x=i*36+8,y=j?440:50;
    for(let s=0;s<3;s++){
      const len=rand()**3*295+18,drip=g.createLinearGradient(0,y,0,y+len);
      drip.addColorStop(0,"#82370d90");drip.addColorStop(1,"#85411100");
      rect(x-7+rand()*8,y,rand()*10+1,len,drip);
    }
    g.beginPath();g.arc(x,y+2,5.5,0,Math.PI*2);g.fillStyle="#2717099c";g.fill();
    g.beginPath();g.arc(x,y,4,0,Math.PI*2);g.fillStyle="#ad9873";g.fill();
  }
  for(let i=0;i<5500;i++){
    const x=rand()*w,y=rand()<.5?rand()*h:(rand()<.5?80:395)+(rand()-.5)*42;
    rect(x,y,rand()**4*10+1,rand()*3,rand()<.5?"#642d1579":"#e4d7af78");
  }
  const shade=g.createLinearGradient(0,0,0,h);
  for(const [stop,c] of [[0,"#22190fd4"],[.12,"#3215080e"],[.65,"#5a511a05"],[1,"#30190aaf"]])shade.addColorStop(stop,c);
  rect(0,0,w,h,shade);
}
// Sweep the rounded corners of the square tank. All four sides retain the
// native width. The small corner returns are formed from one continuous shell.
function harraTankProfile(span,h,topScale,closed=false){
  const r=span/2, corners=6, n=corners*4, bend=.445;
  const geo=new THREE.CylinderGeometry(1,1,h,n,1,!closed);
  const {position:p,uv}=geo.attributes;
  for(let i=0;i<p.count;i++){
    const cap=i>=2*(n+1);
    if(cap && Math.hypot(p.getX(i),p.getZ(i))<.1)continue;
    const j=cap?(i-2*(n+1))%(2*n+1)-n:i%(n+1);
    const k=j%corners,phi=Math.floor(j/corners)*Math.PI/2;
    const sign=k<3?-1:1,u=(k<3?2-k:k-3)*Math.PI/8;
    const x=sign*(r-bend+bend*Math.sin(u)),z=r-bend+bend*Math.cos(u);
    const scale=p.getY(i)>0?topScale:1;
    p.setX(i,(x*Math.cos(phi)+z*Math.sin(phi))*scale);
    p.setZ(i,(z*Math.cos(phi)-x*Math.sin(phi))*scale);
    if(!cap)uv.setX(i,j/corners-k/corners+[0,.027,.064,.936,.973,1][k]);
  }
  geo.computeVertexNormals();
  return geo;
}
function waterTower(legs,tank) {
  oasisWaterSkin("harraEnamel",1024,512,harraEmblem,.68,.12);
  const t=tank, x=t.cx,z=t.cz,w=t.w,h=t.h-t.y0;
  const rust="#83513b", oxide="#563c31", steel="#425051", trim="#946248";
  const V=(x,y,z)=>new THREE.Vector3(x,y,z);
  const shell=(mat,width,height,cy,color,scale=1,closed=false)=>
    put(mat,harraTankProfile(width,height,scale,closed),x,cy,z,color);
  for(const b of legs){
    box("conc",.83,.35,.83,b.cx,.175,b.cz,"#b7a78d",{ao:true});
    box("metal",.58,.063,.58,b.cx,.377,b.cz,steel);
    box("metal",.355,b.h-.4,.355,b.cx,(b.h+.4)/2,b.cz,rust);
    for(const s of [-1,1]){
      box("metal",.386,b.h-.4,.038,b.cx,(b.h+.4)/2,b.cz+s*.18,trim);
      for(const sign of [-1,1])
        box("metal",.055,.056,.055,b.cx+s*.23,.425,b.cz+sign*.23,oxide);
    }
    for(const y of [.55,2.4,b.h-.31])box("metal",.404,.188,.425,b.cx,y,b.cz,oxide);
  }
  const corners=legs.slice().sort((a,b)=>Math.atan2(a.cz-z,a.cx-x)-Math.atan2(b.cz-z,b.cx-x));
  for(let i=0;i<corners.length;i++){
    const a=corners[i],b=corners[(i+1)%corners.length];
    const A=y=>V(a.cx,y,a.cz),B=y=>V(b.cx,y,b.cz);
    // The ladder-free space beneath the tank remains open. Slender turnbuckle
    // rods follow the original brace lines and meet at gusset plates.
    for(const [lo,hi] of [[.46,2.4],[2.4,t.y0-.25]]){
      seg("metal",A(lo),B(hi),.038,steel);seg("metal",B(lo),A(hi),.038,steel);
      box("metal",.18,.16,.18,(a.cx+b.cx)/2,(lo+hi)/2,(a.cz+b.cz)/2,rust);
    }
    seg("metal",A(2.4),B(2.4),.085,oxide);
    seg("metal",A(t.y0-.26),B(t.y0-.26),.189,oxide);
  }
  shell("metal",w+.19,.15,t.y0-.083,oxide,1,true);
  shell("harraEnamel",w,h,t.y0+h/2,"#ffffff");
  for(const y of [t.y0+.055,t.y0+.32,t.h-.077])shell("metal",w+.047,.065,y,oxide);
  // Shallow folded sheet roof with inspection hatch and rain hood.
  shell("metal",w+.23,.1,t.h,trim,1,true);
  shell("metal",w+.17,.43,t.h+.253,"#727b74",.19,true);
  for(const [rt,rb,H,dy,color] of [[.46,.46,.13,.52,steel],[.21,.21,.35,.74,oxide],[.07,.4,.16,.954,"#537674"]])
    put("metal",new THREE.CylinderGeometry(rt,rb,H,14),x,t.h+dy,z,color);
  for(const f of facesOf(t)){
    const local=(u,depth,y)=>V(x+u*f.tx+depth*f.nx,y,z+u*f.tz+depth*f.nz);
    for(const s of [-1,1]){
      seg("metal",local(s*.31,.50,t.h+.48),local(s*1.63,w/2+.08,t.h+.056),.039,"#979f92");
    }
    for(const u of [-1.97,-.98,0,.98,1.97])fbox("metal",f,u,t.h+.25,.055,.037,.49,.037,steel);
    fbox("metal",f,0,t.h+.49,.055,4.01,.042,.042,steel);
  }
  const px=x-.6,pz=z+.6;
  // Outlet flange, pressure bands and the stone trough already at the mast.
  put("metal",new THREE.CylinderGeometry(.12,.12,t.y0-.52,12),px,(t.y0+.52)/2,pz,"#537675");
  for(const y of [.65,1.17,3.45,t.y0-.26])
    put("metal",new THREE.CylinderGeometry(.164,.164,.093,12),px,y,pz,steel);
  box("oasisLimewash",2.2,.43,.7,px,.215,pz,"#bf9e76",{tu:1.65});
  for(const s of [-1,1]){
    box("stone",2.2,.123,.096,px,.49,pz+s*.302,"#e4d5b4");
    box("stone",.098,.123,.512,px+s*1.05,.49,pz,"#e4d5b4");
  }
  box("plain",2,.027,.5,px,.453,pz,"#178e87");
  box("water",2,.018,.5,px,.499,pz,"#509d9b");
}

function oasisZellige() {
  oasisWaterSkin("oasisCeramic",512,128,(g,w,h)=>{
    const r=rng32(3053);
    g.fillStyle="#324540";g.fillRect(0,0,w,h);
    g.fillStyle="#e8c88d";g.fillRect(0,6,w,4);g.fillRect(0,h-10,w,4);
    const tiles=["#256364","#346b64","#398681","#25716c","#2a776f"];
    for(let i=0;i<32;i++)for(let j=0;j<7;j++){
      g.fillStyle=tiles[Math.floor(r()*tiles.length)];g.fillRect(i*16+.7,12+j*15,14.8,14);
    }
    for(let i=0;i<4;i++){
      g.save();g.translate(64+i*128,64);
      for(const size of [67,52,26]){
        g.fillStyle=size===67?"#efe2b6":size===52?"#103942":"#deb260";
        for(let k=0;k<2;k++){g.fillRect(-size/2,-size/2,size,size);g.rotate(Math.PI/4);}
      }
      g.restore();
    }
    for(let j=0;j<1300;j++){
      g.fillStyle=j%3?"#4d302439":"#f8ecb855";g.fillRect(r()*w,r()*h,1+r()*2,1+r());
    }
  },.31,.018);
  oasisWaterSkin("oasisRipples",256,256,(g,w,h)=>{
    const r=rng32(4914);
    g.fillStyle="#267b7e";g.fillRect(0,0,w,h);
    for(let j=-1;j<11;j++){
      for(let k=-1;k<11;k++){
        const x=k*26+r()*5,y=j*26+r()*7;
        g.fillStyle=r()>.5?"#91dbbc50":"#00526266";
        g.fillRect(x,y,24,24);
      }
    }
    for(let i=0;i<180;i++){
      const x=r()*w,y=r()*h;
      g.beginPath();g.moveTo(x,y);g.bezierCurveTo(x+13,y+7,x+19,y-6,x+36,y+2);
      g.lineWidth=.4+r()*1.3;g.strokeStyle="#fff2bb7a";g.stroke();
    }
    // Droplet ripples beneath the pail and deepening underneath the coping.
    for(let n=0;n<7;n++){
      g.lineWidth=.7+1.4*r();g.beginPath();
      g.arc(128,114,8+5.7*n,n*1.6,n*1.6+4.2);
      g.strokeStyle=n%2?"#d5fffd92":"#15494c95";g.stroke();
    }
    const shade=g.createRadialGradient(128,128,58,128,128,127);
    shade.addColorStop(0,"#b6ffe12a");shade.addColorStop(1,"#112e31d9");g.fillStyle=shade;g.fillRect(0,0,w,h);
  },.25,.03);
}
function well(b) {
  oasisZellige();
  const x=b.cx,z=b.cz,y=b.h,h=y-b.y0,r=b.w/2,inner=r*.73;
  const metal="#495453",oak="#ba8f63",rope="#a8845a";
  const cyl=(mat,top,bottom,H,cy,col,n=24,open=false)=>{
    const geo=new THREE.CylinderGeometry(top,bottom,H,n,1,open);
    if(mat==="oasisCeramic"){
      const uv=geo.attributes.uv;
      for(let i=0;i<uv.count;i++)uv.setX(i,uv.getX(i)*6);
    }
    put(mat,geo,x,cy,z,col);
  };
  // Three staggered courses and a chamfered crown. The stonework follows
  // the radius of the original well and leaves the shaft open to the sky.
  const shaft=inner-.005;
  cyl("oasisLimewash",r-.016,r+.006,h-.025,b.y0+(h-.025)/2,"#8b664c",48,true);
  if(MAPID!==3)cyl("oasisCeramic",r,r,.212,y-.248,"#ffffff",48,true);
  const wall=new THREE.CylinderGeometry(shaft,shaft,.225,48,1,true);
  wall.scale(-1,1,1);wall.computeVertexNormals();
  put("oasisLimewash",wall,x,y-.128,z,"#806148");
  put("oasisLimewash",new THREE.RingGeometry(shaft,r+.011,48),x,y-.025,z,"#896647",{rx:-Math.PI/2});
  const top=MAPID===3?.151:.356, courseHeight=(h-top)/3;
  for(let j=0;j<4;j++){
    const cap=j===3,reach=cap?r+.033:r+(j===0?.024:.009);
    const high=cap?0:-(top+(2-j)*courseHeight),low=high-(cap?.151:courseHeight);
    const profile=cap?[
      [r-.01,low],[reach,low+.011],[reach,-.017],[reach-.016,0],[inner+.014,0],[inner,-.017],[inner,-.028]
    ]:[[reach-.012,low],[reach,low+.012],[reach-.003,high-.012],[reach-.012,high]];
    for(let i=0;i<12;i++){
      const start=Math.PI/6*(i+(j%2)*.5),offset=hash3(i+x,21+j,z,133);
      const p=[],uv=[],index=[];
      let v=offset;
      for(let k=0;k<profile.length-1;k++){
        const [r0,y0]=profile[k],[r1,y1]=profile[k+1];
        const end=v+Math.hypot(r1-r0,y1-y0);
        for(let q=0;q<=4;q++){
          const u=q*.25,angle=start+.009+u*(Math.PI/6-.018);
          const X=Math.sin(angle),Z=Math.cos(angle),base=p.length/3;
          const bruise=.004*Math.cos(7*angle+x)+.012*Math.sin(14*angle+z+j);
          const slope=(.013*Math.sin(angle*15+j+z)+.006*Math.sin(11*angle))*(cap?.56:1);
          const inner0=cap&&r0<r-.1,inner1=cap&&r1<r-.1;
          const a=inner0?r0:r0+bruise,b=inner1?r1:r1+bruise;
          p.push(a*X,y0+slope,a*Z,b*X,y1+slope,b*Z);
          uv.push(angle*.74+offset,v,angle*.74+offset,end);
          if(q<4)index.push(base,base+2,base+1,base+1,base+2,base+3);
        }
        v=end;
      }
      const g=new THREE.BufferGeometry();
      g.setAttribute("position",new THREE.Float32BufferAttribute(p,3));
      g.setAttribute("uv",new THREE.Float32BufferAttribute(uv,2));
      g.setIndex(index);g.computeVertexNormals();
      const paint=mixHex("#f6e6cf","#b4a082",offset*.53);
      const light=g.userData.hearthLight=new Float32Array(p.length/3);
      for(let n=0;n<light.length;n++){
        const course=(n%2)+Math.floor(n/10);
        const end=Math.floor(n/2)%5;
        light[n]=(.61+.43*(j/3))*(end===0||end===4?.77:1)*(course===0?.61:1);
      }
      put("oasisLimewash",g,x,y,z,paint);
    }
  }
  // Lower the surface slightly below the lip. Reflections use the shared sky
  // and retain the contact-darkened, glazed lining on high-angle views.
  const ripple=MAT.oasisRipples;
  ripple.envMap=MAT.water.envMap;
  ripple.envMapIntensity=.47;
  put("oasisRipples",new THREE.CircleGeometry(shaft,48),x,y-.186,z,"#acd2c8",{rx:-Math.PI/2});
  const pole=r*.85, axis=y+1.159, front=face("well",x,z,0,1,b.w);
  for(const s of [-1,1]){
    oasisBoard(front,s*pole,y+.62,0,.148,1.373,.164,"#f0dfc5");
    for(const cy of [y+.115,axis]){
      box("metal",.156,.093,.169,x+s*pole,cy,z,metal);
      for(const v of [-1,1])put('metal',new THREE.CylinderGeometry(.023,.026,.023,6),
        x+s*pole,cy,z+.09*v,'#a79673',{rx:Math.PI*.5});
    }

  }

  put("planks",new THREE.CylinderGeometry(.078,.082,2*pole+.39,12),x,axis,z,"#d2b893",{rz:Math.PI/2});
  for(let i=-3;i<=3;i++)put("plain",new THREE.TorusGeometry(.091,.016,5,14),x+.037*i,axis,z,rope,{ry:Math.PI/2});
  box("metal",.051,.263,.06,x+pole+.116,axis-.1,z,metal);
  box("wood",.134,.061,.057,x+pole+.168,axis-.204,z,oak);
  // A dipped pail with iron hoops and a bale suspended from the actual rope.
  const bucketZ=z+.092;
  seg("plain",new THREE.Vector3(x,axis,bucketZ),new THREE.Vector3(x,y+.656,bucketZ),.025,rope);
  put("metal",new THREE.CylinderGeometry(.157,.126,.28,16,1,true),x,y+.405,bucketZ,"#4d4740");
  for(let j=0;j<12;j++){
    const a=j*Math.PI/6;
    const wood=new THREE.CylinderGeometry(.164,.131,.279,2,1,true,a+.018,Math.PI/6-.036);
    const uv=wood.attributes.uv;
    for(let i=0;i<uv.count;i++)uv.setXY(i,uv.getY(i)*.44,(j+uv.getX(i)*.85)/13);
    put('planks',wood,x,y+.409,bucketZ,j%3?'#c1a377':'#ab916f');
  }
  put("plain",new THREE.CircleGeometry(.137,12),x,y+.518,bucketZ,"#302c26",{rx:-Math.PI/2});
  for(const [cy,radius] of [[.312,.143],[.504,.165]])
    put("metal",new THREE.CylinderGeometry(radius,radius,.035,12),x,y+cy,bucketZ,metal);
  put("metal",new THREE.TorusGeometry(.166,.011,4,12,Math.PI),x,y+.497,bucketZ,metal);
}
