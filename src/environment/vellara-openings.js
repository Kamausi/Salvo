// Ground-floor daylight from the shop's real doors, glazing and breaches.
// A room owns one small scratch buffer. Evaluate all normals for a point
// together so the six incident rays per opening are traced only once.
const vellaraOpenings=(()=>{
  const eps=1e-5;
  function build(room,layout,items,removed){
    const {floor,top,sides}=layout[0],ports=[],solids=[];
    const gone=p=>p.i>=0&&removed?.has(p.i);
    function solid(p,y0,h){
      if(h>floor&&y0<top&&h>y0)
        solids.push(p.x0,p.x1,p.z0,p.z1,y0,h);
    }
    for(const p of room.parts){
      if(p.role!=='wall'&&p.role!=='glass'&&!gone(p))solid(p,p.y0,p.h);
    }
    // Household footprints are floor reservations. Only the tall opaque
    // contents get an approximate core, never rugs, chips or spilled cloth.
    const heights={barrel:.82,urn:.49,flour:.50,bag:.26};
    for(const p of items||[]){
      if(p.level||gone(p))continue;
      const base=p.base??p.y0;
      if(p.h>base)solid(p,base,p.h);
      else if(heights[p.type]){
        const dx=.15*(p.x1-p.x0),dz=.15*(p.z1-p.z0);
        solid({x0:p.x0+dx,x1:p.x1-dx,z0:p.z0+dz,z1:p.z1-dz},base,base+heights[p.type]);
      }
    }
    for(const {f,bays} of sides){
      const start=ports.length;
      function add(a,b,lo,hi,tau){
        a=Math.max(a,-f.W/2); b=Math.min(b,f.W/2);
        lo=Math.max(lo,floor); hi=Math.min(hi,top);
        if(b-a<eps||hi-lo<eps)return;
        // A missing sill or pier can turn two holes into one clear span.
        // Remove the phantom reveal only across a whole shared edge.
        for(let j=start;j<ports.length;j++){
          const q=ports[j];
          if(q.tau!==tau)continue;
          if(Math.abs(q.a-a)<eps&&Math.abs(q.b-b)<eps&&lo<=q.hi+eps&&hi>=q.lo-eps){
            lo=Math.min(lo,q.lo); hi=Math.max(hi,q.hi);
          }else if(Math.abs(q.lo-lo)<eps&&Math.abs(q.hi-hi)<eps&&a<=q.b+eps&&b>=q.a-eps){
            a=Math.min(a,q.a); b=Math.max(b,q.b);
          }else continue;
          ports.splice(j,1);
          j=start-1;
        }
        ports.push({cx:f.cx,cz:f.cz,nx:f.nx,nz:f.nz,tx:f.tx,tz:f.tz,a,b,lo,hi,tau});
      }
      for(const p of bays)
        add(p.u-p.width/2,p.u+p.width/2,p.bottom,p.top,p.door||gone(p)?1:.76);
      if(removed?.size)for(const p of room.parts){
        if(p.role!=='wall'||p.face!==f.id||!gone(p))continue;
        const u=(.5*(p.x0+p.x1)-f.cx)*f.tx+(.5*(p.z0+p.z1)-f.cz)*f.tz;
        const r=.5*(f.nx?p.z1-p.z0:p.x1-p.x0);
        add(u-r,u+r,p.y0,p.h,1);
      }
    }
    return {floor,top,ports,t:room.thickness,boxes:new Float64Array(solids),
      rays:new Float64Array(ports.length*6*6),used:0,x:NaN,y:NaN,z:NaN};
  }

  // Intersect only the open segment between the receiver and the outside
  // of the reveal. Axis-parallel rays need finite reciprocals at slab edges.
  function blocked(boxes,x,y,z,dx,dy,dz){
    const ix=1/(dx||1e-12),iy=1/(dy||1e-12),iz=1/(dz||1e-12);
    for(let j=0;j<boxes.length;j+=6){
      const a=(boxes[j]-x)*ix,b=(boxes[j+1]-x)*ix;
      if(Math.max(a,b)<=eps||Math.min(a,b)>=1)continue;
      const c=(boxes[j+2]-z)*iz,d=(boxes[j+3]-z)*iz;
      const near=Math.max(eps,Math.min(a,b),Math.min(c,d));
      const far=Math.min(1,Math.max(a,b),Math.max(c,d));
      if(far<=near)continue;
      const e=(boxes[j+4]-y)*iy,f=(boxes[j+5]-y)*iy;
      if(Math.max(near,Math.min(e,f))<Math.min(far,Math.max(e,f)))return true;
    }
    return false;
  }

  // Integrate in azimuth and sine of elevation. Their product is solid
  // angle, including the emitter cosine and inverse square falloff. Unlike
  // point lights this stays finite even against a large, open doorway.
  function trace(field,x,y,z){
    field.x=x; field.y=y; field.z=z; field.used=0;
    if(y<field.floor-eps||y>field.top+eps)return;
    const {rays,t,boxes}=field;
    for(const q of field.ports){
      const px=x-q.cx,pz=z-q.cz;
      const depth=px*q.nx+pz*q.nz;
      if(depth<=eps)continue;
      const u=px*q.tx+pz*q.tz,D=depth+t,k=D/depth;
      // Project the inner opening to the outside plane and intersect the
      // two rectangles. The two lips of a deep sill both limit visibility.
      const a=q.a-u,b=q.b-u,lo=q.lo-y,hi=q.hi-y;
      const left=Math.max(a,a*k),right=Math.min(b,b*k);
      const low=Math.max(lo,lo*k),high=Math.min(hi,hi*k);
      if(right<=left||high<=low)continue;
      const l=Math.atan2(left,D),r=Math.atan2(right,D);
      const mid=(l+r)*.5,half=(r-l)*.5;
      // Three by two Gauss-Legendre directions. Store world directions
      // and the cosine-independent part of E / pi in linear RGB.
      for(let i=-1;i<=1;i++){
        const du=D*Math.tan(mid+i*.7745966692414834*half);
        const dx=q.tx*du-q.nx*D,dz=q.tz*du-q.nz*D;
        const h2=D*D+du*du,h=Math.sqrt(h2);
        const s0=low/Math.sqrt(h2+low*low),s1=high/Math.sqrt(h2+high*high);
        const sc=(s0+s1)*.5,span=(s1-s0)*.5;
        const weight=q.tau*half*(i?5:8)/(9*Math.PI);
        for(let j=-1;j<=1;j+=2){
          const sy=sc+j*span*.5773502691896258;
          const scale=Math.sqrt(1-sy*sy)/h;
          if(blocked(boxes,x,y,z,dx,sy/scale,dz))continue;
          // Mean CIE overcast luminance (1 + 2 sin elevation) / 3 above
          // the horizon, weaker warm paving below. Integrate a crossing
          // continuously so a trim crossing eye level cannot switch hue.
          const bottom=j<0?s0:sc,upper=j<0?sc:s1;
          const open=Math.max(0,upper)-Math.max(0,bottom);
          const sky=open*(1+upper+Math.max(0,bottom))/3;
          const ground=Math.max(0,span-open);
          let n=field.used;
          rays[n++]=dx*scale; rays[n++]=sy; rays[n++]=dz*scale;
          rays[n++]=weight*(.80*sky+.27*ground);
          rays[n++]=weight*(.91*sky+.21*ground);
          rays[n++]=weight*(sky+.155*ground);
          field.used=n;
        }
      }
    }
  }
  function sample(field,x,y,z,nx,ny,nz,out){
    if(x!==field.x||y!==field.y||z!==field.z)trace(field,x,y,z);
    const {rays,used}=field;
    let r=0,g=0,b=0;
    for(let i=0;i<used;i+=6){
      const c=nx*rays[i]+ny*rays[i+1]+nz*rays[i+2];
      if(c<=0)continue;
      r+=c*rays[i+3]; g+=c*rays[i+4]; b+=c*rays[i+5];
    }
    out[0]=r; out[1]=g; out[2]=b;
    return out;
  }
  // The broad indirect field cannot resolve an individual patch of lit
  // tile between the water jars and the door. Integrate one diffuse return
  // from the visible ground floor. Keep this separate from the direct term
  // so a window cannot increase its own apparent solid angle.
  function tiles(field,room,items){
    if(!room.box||!field.ports.length)return null;
    const b=room.box,t=field.t;
    const width=b.x1-b.x0-2*t,depth=b.z1-b.z0-2*t;
    const nx=Math.ceil(width/.39),nz=Math.ceil(depth/.39);
    const w=width/nx,d=depth/nz;
    const y=field.floor+.023,patches=[],rgb=[0,0,0];
    const rugs=items?.filter(p=>!p.level&&p.type==="rug")||[];
    for(let i=0;i<nx;i++)for(let j=0;j<nz;j++){
      const x=b.x0+t+(i+.5)*w,z=b.z0+t+(j+.5)*d;
      sample(field,x,y,z,0,1,0,rgb);
      if(rgb[1]<=1.e-6)continue;
      const rug=rugs.some(p=>x>=p.x0&&x<=p.x1&&z>=p.z0&&z<=p.z1);
      // Diffuse tile body and the much darker pile. The specular window
      // already exists in the floor shader and casts no extra diffuse light.
      patches.push(x,z,rgb[0]*(rug?.207:.532),rgb[1]*(rug?.103:.433),rgb[2]*(rug?.074:.321));
    }
    return {patches:new Float32Array(patches),y,r2:w*d/Math.PI,boxes:field.boxes};
  }

  // Six clamped-cosine lobes at the existing daylight lattice sites.
  // Replace the inverse square singularity near a patch by the projected
  // area of its equal-area disk. Both end points lie on the open segment.
  function returnLight(source,x,y,z,lobes){
    const {patches:p,y:floor,r2,boxes}=source,dy=y-floor;
    if(dy<=0)return;
    for(let k=0;k<p.length;k+=5){
      const dx=p[k]-x,dz=p[k+1]-z,sq=dx*dx+dy*dy+dz*dz+r2;
      const weight=r2*dy/(sq*sq);
      if(weight*sq<1.e-6||blocked(boxes,x,y,z,dx,-dy,dz))continue;
      const ix=dx>0?0:3,iz=dz>0?12:15;
      for(let c=0;c<3;c++){
        const energy=weight*p[k+2+c];
        lobes[ix+c]+=Math.abs(dx)*energy;
        lobes[9+c]+=dy*energy;
        lobes[iz+c]+=Math.abs(dz)*energy;
      }
    }
  }
  return {build,sample,tiles,returnLight};
})();
