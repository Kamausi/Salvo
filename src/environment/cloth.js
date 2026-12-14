// Cosmetic cloth. Positions live in metres in world space. Neither the
// player nor the simulation receives impulses from a render-only surface.
const SalvoCloth = (() => {
  const panels = [], step = 1/120, drag = Math.exp(-2.35*step);
  let ticks = 0, carry = 0;

  function panel({a,b,length,material,seed=1,sag=.025,pleat=.036,wind=1,
                  rows=14,cols=14,floor=.02,partId}) {
    if (![...a,...b,length,seed,sag,pleat,wind,floor].every(Number.isFinite) ||
        a.length!==3 || b.length!==3 || length<=0 || !material ||
        ![rows,cols].every(n=>Number.isInteger(n) && n>=2 && n<=64))
      throw new Error("Invalid cloth panel");
    const dx=b[0]-a[0],dz=b[2]-a[2],width=Math.hypot(dx,dz);
    if (width<.01 || Math.min(a[1],b[1])-Math.abs(sag)<=floor)
      throw new Error("Invalid cloth support");
    const nx=-dz/width,nz=dx/width;
    const stride=cols+1, count=stride*(rows+1), pin=stride*3;
    const pos=new Float32Array(count*3), uv=new Float32Array(count*2);
    const normal=new Float32Array(count*3), color=new Float32Array(count*3);
    const index=[], pairs=[], rests=[], weights=[];
    const phase=((Math.imul(seed|0,2654435761)>>>0)/4294967296)*Math.PI*2;
    const pleats=Math.min(cols/4,Math.max(1,Math.round(width/.225)));
    const depth=Math.min(Math.abs(pleat),width/(4*pleats));
    function link(i,j,stiffness) {
      if (i<pin && j<pin)return;
      pairs.push(i,j);
      rests.push(Math.hypot(pos[i]-pos[j],pos[i+1]-pos[j+1],pos[i+2]-pos[j+2]));
      weights.push(stiffness/(i<pin || j<pin ? 1 : 2));
    }
    for(let y=0;y<=rows;y++)for(let x=0;x<=cols;x++){
      const u=x/cols, v=y/rows, k=y*stride+x, i=3*k;
      const wave=Math.sin(2*Math.PI*pleats*u+phase+.41*v+.28*Math.cos(u*9+phase));
      const fold=depth*wave*(1-Math.exp(-11*v));
      pos[i]=a[0]+dx*u+nx*fold;
      pos[i+1]=a[1]+(b[1]-a[1])*u-4*sag*u*(1-u)-length*v;
      pos[i+2]=a[2]+dz*u+nz*fold;
      uv[2*k]=u;uv[2*k+1]=1-v;
      const tint=(x===0 || x===cols || y===rows)?.85:.97+.045*wave;
      color.fill(tint,i,i+3);
      // Structural, shear and second-neighbour bending constraints. The
      // lengths come from the gathered pattern, so folds contain real slack.
      if(y)link(i,i-3*stride,1);
      if(x)link(i,i-3,1);
      if(y&&x){
        index.push(k-stride-1,k-1,k,k-stride-1,k,k-stride);
        link(i,i-3*stride-3,.48);
        link(i-3,i-3*stride,.48);
      }
      if(y>1)link(i,i-6*stride,.17);
      if(x>1)link(i,i-6,.13);
    }
    const geometry=new THREE.BufferGeometry();
    geometry.setIndex(index);
    geometry.setAttribute("position",new THREE.BufferAttribute(pos,3).setUsage(THREE.DynamicDrawUsage));
    geometry.setAttribute("normal",new THREE.BufferAttribute(normal,3).setUsage(THREE.DynamicDrawUsage));
    geometry.setAttribute("uv",new THREE.BufferAttribute(uv,2));
    geometry.setAttribute("color",new THREE.BufferAttribute(color,3));
    const centre=new THREE.Vector3((a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2);
    geometry.boundingSphere=new THREE.Sphere(centre,.5*Math.hypot(width,b[1]-a[1])+length+Math.abs(sag)+.55);
    const mesh=new THREE.Mesh(geometry,material);
    mesh.castShadow=mesh.receiveShadow=true;
    mesh.userData.salvoCloth=true;
    if(Number.isSafeInteger(partId))mesh.userData.partId=partId;
    mesh.matrixAutoUpdate=false;
    for(let i=pin;i<pos.length;i+=3)pos[i+1]=Math.max(floor,pos[i+1]);
    const sheet={mesh,pos,rest:pos.slice(),old:pos.slice(),normal,nx,nz,floor,wind,phase,pin,
      links:Uint16Array.from(pairs),restLengths:Float32Array.from(rests),
      stiffness:Float32Array.from(weights)};
    normals(sheet);
    panels.push(sheet);
    WORLD_EXTRA.push(mesh);
    return mesh;
  }

  function normals({mesh,pos,normal}) {
    const g=mesh.geometry, idx=g.index.array;
    normal.fill(0);
    for(let t=0;t<idx.length;t+=3){
      const i=idx[t]*3,j=idx[t+1]*3,k=idx[t+2]*3;
      const ax=pos[j]-pos[i],ay=pos[j+1]-pos[i+1],az=pos[j+2]-pos[i+2];
      const bx=pos[k]-pos[i],by=pos[k+1]-pos[i+1],bz=pos[k+2]-pos[i+2];
      const x=ay*bz-az*by,y=az*bx-ax*bz,z=ax*by-ay*bx;
      for(let a=t;a<t+3;a++){
        const p=idx[a]*3;
        normal[p]+=x;normal[p+1]+=y;normal[p+2]+=z;
      }
    }
    for(let i=0;i<normal.length;i+=3){
      const x=normal[i],y=normal[i+1],z=normal[i+2];
      const inverse=1/Math.sqrt(x*x+y*y+z*z+1e-22);
      normal[i]*=inverse; normal[i+1]*=inverse; normal[i+2]*=inverse;
    }
    g.attributes.position.needsUpdate=g.attributes.normal.needsUpdate=true;
  }

  function integrate(s,t,player) {
    const {pos:p,old,rest,nx,nz,floor,wind,phase,pin,links,restLengths,stiffness}=s;
    const gust=wind*(1.03*Math.sin(t*1.86+phase)+.76*Math.cos(t*.92+phase)+.49);
    for(let i=pin;i<p.length;i+=3){
      const x=p[i],y=p[i+1],z=p[i+2];
      const ripple=gust+.52*wind*Math.sin(4.6*t+phase+2.3*y+.73*(z-x));
      // Damping and a weak return towards the seam's hanging shape limit
      // energy after contact. Gravity, distance constraints and wind dominate.
      const vx=(x-old[i])*drag,vy=(y-old[i+1])*drag,vz=(z-old[i+2])*drag;
      const q=vx*vx+vy*vy+vz*vz,lim=q>.0025?.05/Math.sqrt(q):1;
      old[i]=x;old[i+1]=y;old[i+2]=z;
      p[i]=x+vx*lim+(nx*ripple+1.65*(rest[i]-x))*step*step;
      p[i+1]=y+vy*lim-9.81*step*step;
      p[i+2]=z+vz*lim+(nz*ripple+1.65*(rest[i+2]-z))*step*step;
    }
    for(let pass=0;pass<3;pass++){
      for(let k=0;k<restLengths.length;k++){
        const i=links[2*k],j=links[2*k+1];
        const x=p[j]-p[i],y=p[j+1]-p[i+1],z=p[j+2]-p[i+2];
        const q=x*x+y*y+z*z;
        if(q<1e-16)continue;
        const amount=(1-restLengths[k]/Math.sqrt(q))*stiffness[k];
        if(i>=pin){p[i]+=x*amount;p[i+1]+=y*amount;p[i+2]+=z*amount;}
        if(j>=pin){p[j]-=x*amount;p[j+1]-=y*amount;p[j+2]-=z*amount;}
      }
      for(let i=pin;i<p.length;i+=3){
        if(player){
          const dx=p[i]-player.x,dz=p[i+2]-player.z;
          const h=p[i+1]-player.y;
          const dy=h-Math.max(.36,Math.min(h,1.44));
          const q=dx*dx+dy*dy+dz*dz;
          if(q<.36*.36){
            if(q<1e-14){p[i]+=.36*nx;p[i+2]+=.36*nz;}
            else {
              const amount=.36/Math.sqrt(q)-1;
              p[i]+=dx*amount;p[i+1]+=dy*amount;p[i+2]+=dz*amount;
            }
          }
        }
        if(p[i+1]<floor){p[i+1]=floor;old[i+1]=floor;}
      }
    }
  }

  function update(dt,player) {
    if(!(dt>0) || !Number.isFinite(dt) || !panels.length)return;
    // A suspended tab cannot bank a backlog of physical work.
    carry+=Math.min(dt,.1);
    const n=Math.floor((carry+1e-10)/step);
    if(!n)return;
    carry-=n*step;
    for(let i=0;i<panels.length;i++){
      const s=panels[i], bounds=s.mesh.geometry.boundingSphere;
      if(!s.mesh.visible)continue;
      const contact=player && bounds.center.distanceToSquared(player)<(bounds.radius+1.8)**2 ? player : null;
      for(let j=1;j<=n;j++)integrate(s,(ticks+j)*step,contact);
      normals(s);
    }
    ticks+=n;
  }

  // Starting a new match on the same layout reuses the assembled scene.
  // Rewind Verlet history too, otherwise the previous impulse reappears.
  function rewind() {
    carry=ticks=0;
    for(const s of panels){
      s.pos.set(s.rest);
      s.old.set(s.rest);
      normals(s);
    }
  }

  function reset() {
    for(const {mesh} of panels){
      // disposeTree owns attached meshes and their materials. A reset before
      // insertion can also happen while constructing or testing a level.
      if(!mesh.parent)mesh.geometry.dispose();
      const at=WORLD_EXTRA.indexOf(mesh);
      if(at>=0)WORLD_EXTRA.splice(at,1);
    }
    panels.length=0;
    carry=ticks=0;
  }
  return {panel,update,rewind,reset};
})();
