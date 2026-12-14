// Old damage, independent of live destruction. Pick a real wall panel once
// for each patch. The chips at its foot belong to the floor independently.
function vellaraWearSites(room,{f,bays},{floor,top,level,rail}){
  const sites=[];
  if(!room.edge||room.id>=24||f.W<3.24)return sites;
  const k=hash3(f.cx,level,f.cz,room.id),r=rng32(Math.floor(k*0x7fffffff));
  function patch(u,y,w,h,tile){
    if(Math.abs(u)+w/2>f.W/2||y-h/2<floor+rail+.045||y+h/2>top-.132)return;
    if(bays.some(d=>Math.abs(d.u-u)<(w+d.width)*.5+.17&&
        y+h/2>d.bottom-.12&&y-h/2<d.top+.22))return;
    const [x,z]=fpoint(f,u,0);
    const wall=room.parts.find(p=>p.role==="wall"&&p.face===f.id&&
      y-h/2>=p.y0&&y+h/2<=p.h&&(f.nx?z-w/2>=p.z0&&z+w/2<=p.z1:x-w/2>=p.x0&&x+w/2<=p.x1));
    if(wall)sites.push({f,u,y,w,h,tile,wall,level,seed:Math.floor(r()*0x7fffffff)});
  }
  const stair=f.id===room.edge&&!level;
  if(stair||k>.33){
    const climb=(room.reverse?-1:1)*(f.nx?f.tz:f.tx);
    const side=stair?-climb:(k>.58?1:-1),u=side*(f.W/2-.65-.31*r());
    const tile=Math.floor(3*r()),w=.66+.44*r(),h=tile===0?w*.81:.57+.34*r();
    const y=floor+1.48+.25*r();
    patch(u,y,w,h,tile);
    if(tile!==2&&r()>.46)patch(u-side*.46,y+.44,.46,.39,2);
  }
  return sites;
}

function vellaraSpall(tile,w,h,seed){
  if(!MAT.vellaraSpall){
    const map=loadSurfaceTexture("@@SALVO_ASSET:assets/props/vellara/spall.webp@@");
    MAT.vellaraSpall=std({map,roughness:.97,bumpMap:map,bumpScale:.002,alphaTest:.4,
      polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1});
    SHARED_MATS.add(MAT.vellaraSpall);
  }
  if(!BK.vellaraSpall)BK.vellaraSpall=new Batch();
  const r=rng32(seed),g=new THREE.PlaneGeometry(w,h,10,8);
  const {position:p,uv}=g.attributes,shade=g.userData.hearthLight=[];
  for(let i=0;i<p.count;i++){
    const u=uv.getX(i),v=uv.getY(i),edge=Math.min(u,v,1-u,1-v);
    const s=seed&1?u:1-u;
    // Distort the margins without bending the brick courses.
    const ripple=Math.min(.04,edge*.3);
    uv.setXY(i,(tile%2)*.5+.006+.488*(s+ripple*(r()-.5)),
      (tile<2?.5:0)+.006+.488*(v+(tile===0?0:ripple*(r()-.5))));
    const grit=r();
    if(tile!==3)p.setZ(i,.001+grit*.003);
    shade.push(tile===3?.52+.33*grit:.81+.24*grit);
  }
  g.computeVertexNormals();
  return g;
}

// Follow the stress out from the chipped edge. Stop at the chair rail,
// cornice and the first seam of the actual wall panel, including windows.
function vellaraHairlines({f,u,y,w,h,seed,wall},storey){
  const r=rng32(seed+761);
  const axis=f.nx?"z":"x",dir=f.nx?f.tz:f.tx;
  const left=(wall[axis+"0"]-f["c"+axis])*dir-u,right=(wall[axis+"1"]-f["c"+axis])*dir-u;
  const x0=Math.min(left,right)+.04,x1=Math.max(left,right)-.04;
  const y0=Math.max(wall.y0,storey.floor+storey.rail+.042)-y;
  const y1=Math.min(wall.h,storey.top-.128)-y;
  const pos=[],index=[],light=[];
  function trace(x,z,a,n,radius){
    const dx=Math.cos(a),dy=Math.sin(a);
    for(let i=0;i<=n;i++){
      const t=i/n,b=radius*(1.1-t)*(.65+r()*.55);
      if(x<x0+b||x>x1-b||z<y0+b||z>y1-b)break;
      const j=pos.length/3;
      pos.push(x+dy*b,z-dx*b,0,x-dy*b,z+dx*b,0);
      light.push(.52+.6*t,1.03+.49*t);
      if(i)index.push(j-2,j,j-1,j-1,j,j+1);
      if(n>7&&i===4)trace(x,z,a+(r()>.5?1:-1)*(.5+.65*r()),5,radius*.61);
      const step=.018+.037*r(),split=(r()-.5)*step*1.49;
      x+=dx*step+dy*split;
      z+=dy*step-dx*split;
    }
  }
  const rays=2+seed%3;
  for(let i=0;i<rays;i++){
    const a=(i+r()*.72)*Math.PI*2/rays;
    trace(Math.cos(a)*w*.207,Math.sin(a)*h*.22,a,9+Math.floor(9*r()),.002+r()*.0018);
  }
  if(!index.length)return;
  const g=new THREE.BufferGeometry();
  g.setAttribute("position",new THREE.Float32BufferAttribute(pos,3));
  g.setIndex(index);
  g.userData.hearthLight=light;
  g.computeVertexNormals();
  fput("plain",g,f,u,y,.002,"#685042");
}

function vellaraWallWear(room,side,storey){
  for(const site of vellaraWearSites(room,side,storey)){
    const {f,u,y,w,h,tile,wall,seed}=site;
    FerroOwners.withId(wall.i+1,()=>{
      if(w>.6)vellaraHairlines(site,storey);
      fput("vellaraSpall",vellaraSpall(tile,w,h,seed),f,u,y,.002,"#e9d6c1");
      // A second, offset fracture on the street face. Keep it on the
      // same solid pier and away from the sill and masonry corner trim.
      if(!storey.level&&seed%3===0){
        const outer=face(f.id,f.cx-room.thickness*f.nx,f.cz-room.thickness*f.nz,-f.nx,-f.nz,f.W);
        fput("vellaraSpall",vellaraSpall(tile===2?1:2,w*.92,h*.9,seed+61),
          outer,-u,y,.003,"#e1ccb4");
      }
    });
  }
}

// The exposed brick course drops fired clay, unlike the shallower lime
// scars. Both DetailKit shapes share the existing tiled mineral material.
function vellaraBrickFall({f,u,base,w,d,seed}){
  const cluster=d>.4 && (seed&8)!==0;
  const key=cluster?"brickChips":"brokenBrick";
  if(!propSources.has(key)){
    const source=cluster?"@@SALVO_ASSET:assets/props/vellara/brick-chips.bin@@":
      "@@SALVO_ASSET:assets/props/vellara/broken-brick.bin@@";
    const g=readPropGeometry(new Uint8Array(assetBytes(source)));
    const p=g.attributes.position,n=g.attributes.normal;
    const gain=g.userData.hearthLight=new Float32Array(p.count);
    for(let i=0;i<p.count;i++){
      // The chipped end is lighter inside. Darken the bed where it meets dust.
      const fresh=Math.max(0,n.getX(i))*.23;
      gain[i]=(.58+.42*Math.min(1,p.getY(i)*30))*(1+fresh);
    }
    g.computeBoundingBox();
    propSources.set(key,g);
  }
  const g=propSources.get(key),r=rng32(seed+189);
  const ry=(r()-.5)*1.04+(r()<.5?Math.PI:0);
  const c=Math.cos(ry),s=Math.sin(ry),scale=.84+.19*r();
  const hx=g.boundingBox.max.x*scale,hz=g.boundingBox.max.z*scale;
  const span=Math.abs(c)*hx+Math.abs(s)*hz,depth=Math.abs(s)*hx+Math.abs(c)*hz;
  const x=(r()-.5)*(w-2*span)*.56,z=depth+(.18+.32*r())*(d-2*depth);
  fput("valeLime",g,f,u+x,base,z,r()<.5?"#ca7955":"#b6684a",{ry,sx:scale,sy:scale,sz:scale});
  return (px,pz,size)=>{
    const dx=px-x,dz=pz-z;
    return Math.abs(c*dx-s*dz)<hx+size && Math.abs(s*dx+c*dz)<hz+size;
  };
}

// Build broken flakes in two courses. Larger pieces sink into the dust
// nearest the baseboard, with a thin scatter of fragments at the toe.
function vellaraChips(site){
  const {f,u,base,seed,w,d,tile}=site;
  const r=rng32(seed+45);
  const dust=vellaraSpall(3,w,d,seed).rotateX(-Math.PI/2);
  const edge=dust.attributes.position;
  for(let i=0;i<edge.count;i++){
    const s=edge.getX(i)/w+.5,t=edge.getZ(i)/d+.5;
    const drift=.68+.32*Math.sin((s+seed%7)*3.1)**2;
    edge.setZ(i,(t*drift-.5)*d);
  }
  dust.computeVertexNormals();
  fput("vellaraSpall",dust,f,u,base+.001,d*.5,"#c8ad91");
  const overlapsBrick=tile===0?vellaraBrickFall(site):null;
  const positions=[],uv=[],shades=[];
  function triangle(a,b,c,k){
    for(const v of [a,b,c]){
      positions.push(...v);uv.push(v[0]*2.3+v[1]*.23,v[2]*2+v[1]);
      shades.push(k*(.47+.53*Math.min(1,v[1]*62)));
    }
  }
  for(let i=0;i<52;i++){
    const size=Math.min(d*.38,i<7?.045+r()*.053:.007+r()**3*.043);
    const depth=(i<7?.57:.97)*r()**1.46;
    const x=(r()-.5)*(w-size*2.4)*(i<7?.74:1);
    const z=size*1.07+depth*(d-2.18*size);
    if(overlapsBrick?.(x,z,size))continue;
    const height=size*(.23+.73*r()),az=r()*Math.PI*2;
    const top=[x+size*(r()-.5)*.39,height,z+size*(r()-.5)*.34],edges=[],n=4+Math.floor(3*r());
    for(let j=0;j<n;j++){
      const a=az+2*Math.PI*(j+r()*.37)/n,l=size*(.58+.42*r());
      const dx=Math.cos(a)*l,dz=Math.sin(a)*l;
      const k=.54+.41*r();
      edges.push([[x+dx,0,z+dz],[x+k*dx,height*(.53+.38*r()),z+k*dz]]);
    }
    const tone=(tile===0&&i%3===0?.65:.79+r()*.47)*(.8+.4*depth);
    for(let j=0;j<n;j++){
      const [lo,hi]=edges[j],[next,rim]=edges[(j+1)%n];
      triangle(top,rim,hi,tone*(.9+.19*r()));
      triangle(lo,hi,next,tone*.73);triangle(next,hi,rim,tone*.78);
    }
  }
  const g=new THREE.BufferGeometry();
  g.setAttribute("position",new THREE.Float32BufferAttribute(positions,3));
  g.setAttribute("uv",new THREE.Float32BufferAttribute(uv,2));
  g.userData.hearthLight=shades;
  g.computeVertexNormals();
  fput("valeLime",g,f,u,base,0,tile===0?"#d59775":"#ddc6ab");
}
