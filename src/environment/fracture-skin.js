// Carry actual siding, tiled floors, window frames and worn paint into a
// collapse. Static meshes stay batched. Index contiguous runs by structural
// ID once, then cut only triangles belonging to a released panel.
const SalvoFractureSkin=(()=>{
  function split(vertices,plane){
    const [axis,tangent,slope,offset,sign]=plane;
    const distance=v=>(v[axis]+v[tangent]*slope-offset)*sign;
    let a=vertices[vertices.length-1],da=distance(a);
    const out=[];
    for(const b of vertices){
      const db=distance(b);
      if((da<0)!==(db<0)){
        const u=da/(da-db),v=[];
        for(let i=0;i<a.length;i++)v.push(a[i]+(b[i]-a[i])*u);
        out.push(v);
      }
      if(db>=0)out.push(b);
      a=b;da=db;
    }
    return out;
  }

  // Sheet siding starts as two large triangles. Split into strips only on
  // release. Neighbouring faces share every cut, including the diagonal kink.
  function slice(polys,axis,tangent,slope,offset){
    const n=polys.length;
    for(let i=0;i<n;i++){
      const poly=polys[i];
      let lo=Infinity,hi=-Infinity;
      for(const v of poly){
        const d=v[axis]+slope*v[tangent]-offset;
        lo=Math.min(lo,d);hi=Math.max(hi,d);
      }
      if(lo>=-1e-6||hi<=1e-6)continue;
      polys[i]=split(poly,[axis,tangent,slope,offset,-1]);
      polys.push(split(poly,[axis,tangent,slope,offset,1]));
    }
  }

  function foldedSheet(p,b,origin,seed,planes){
    const depth=p.face?.endsWith("x")?0:p.face?.endsWith("z")?2:
      (p.x1-p.x0<p.z1-p.z0?0:2);
    const side=2-depth,w=side===0?b.x1-b.x0:b.z1-b.z0,h=b.h-b.y0;
    if(w<.25||h<.24)return null;
    const phase=(seed%1019)*.00617;
    const tilt=(seed&256?-1:1)*(.38+.42*((seed>>>8)%113)/113);
    const offset=h*.13*Math.sin(phase*3);
    const sign=(p.face?.[0]==="-"?-1:1)*(seed&4?-1:1);
    const span=Math.min(w,h,1.35);
    const lines=[],rims=[];
    for(const [axis,length] of [[side,w],[1,h]]){
      const n=Math.min(14,Math.ceil(length/.141));
      for(let i=1;i<n;i++)lines.push([axis,axis,0,origin[axis]+length*(i/n-.5)]);
      // Keep the thin scuffed strip parallel to the actual cut, even where
      // it is several centimetres away from the original collision grid.
      for(const inward of [1,-1]){
        const [,t,k,d]=planes.find(line=>line[0]===axis&&line[4]===inward)||
          [axis,axis,0,origin[axis]-inward*length/2];
        lines.push([axis,t,k,d+inward*.014]);
        rims.push((a,i)=>inward*(a[i+axis]+k*a[i+t]+origin[axis]+k*origin[t]-d));
      }
    }
    // Flat facets meet at a single diagonal crease with a narrow bevel.
    for(const bend of [-.015,.015])
      lines.push([1,side,tilt,origin[1]+tilt*origin[side]+offset+bend]);
    function tessellate(poly){
      const polys=[poly];
      for(const [axis,tangent,slope,d] of lines)slice(polys,axis,tangent,slope,d);
      return polys;
    }

    function bake(g,ranges){
      const {position,normal,color}=g.attributes;
      const rest=position.array.slice(),bent=rest.slice();
      const smooth=normal.array.slice(),folded=smooth.slice();
      const paint=color.array.slice(),scrape=paint.slice();
      // Compute plastic deformation once. UVs stay fixed in sheet space.
      // The main fold pulls material inward. The free edges curl back in
      // the opposite direction, exposing strips of bare galvanised metal.
      for(const [start,end] of ranges)for(let i=start;i<end;i+=3){
        const u=rest[i+side],v=rest[i+1],n=rest[i+depth];
        const dx=Math.min(rims[0](rest,i),rims[1](rest,i));
        const dy=Math.min(rims[2](rest,i),rims[3](rest,i));
        const rimX=Math.max(0,1-Math.abs(dx)/(.155*span));
        const rimY=Math.max(0,1-Math.abs(dy)/(.155*span));
        const wave=Math.sin(phase*5+u*17-v*11)*Math.cos(u*9+v*19);
        const tear=.5+.5*Math.sin(phase+u*8+v*4);
        const kink=v+u*tilt-offset,edge=Math.max(rimX,rimY);
        const fold=Math.min(.66,Math.abs(kink)/span);
        const lip=span*edge*(.008+.024*tear+.015*wave);
        const bend=span*(.094-.32*fold)-lip;
        const takeUp=span*Math.sign(kink)*Math.max(0,fold-.016)*.058;
        bent[i+side]-=takeUp*tilt+Math.sign(u)*rimX*span*(.008+.032*tear+.011*wave);
        bent[i+1]-=takeUp+Math.sign(v)*rimY*span*(.007+.044*(1-tear)+.02*wave);
        bent[i+depth]+=sign*bend-n*.61;
        const raw=Math.abs(dx)<.011||Math.abs(dy)<.011;
        const wear=raw ? .24+.47*tear+.16*wave : Math.abs(kink)<.017 ? .05*tear : 0;
        for(let c=0;c<3;c++)scrape[i+c]+=(.77-.07*c-paint[i+c])*wear;
      }
      // Hard folds catch a narrow light. Keep the original normals on
      // degenerate fragments produced by coincident trim and cut lines.
      const a=new THREE.Vector3(),b=new THREE.Vector3(),c=new THREE.Vector3();
      for(const [start,end] of ranges)for(let i=start;i<end;i+=9){
        a.fromArray(bent,i);
        b.fromArray(bent,i+3).sub(a);c.fromArray(bent,i+6).sub(a);
        b.cross(c);
        if(b.lengthSq()<1e-16)continue;
        b.normalize();
        if(b.dot(a.fromArray(smooth,i))<0)b.negate();
        for(let j=0;j<9;j+=3)b.toArray(folded,i+j);
      }
      g.computeBoundingSphere();
      g.boundingSphere.radius+=.45;
      for(const attr of [position,normal,color])attr.setUsage(THREE.DynamicDrawUsage);
      let last=0;
      return age=>{
        const t=Math.min(1,age/(18+seed%9));
        if(t===last)return;
        last=t;
        const f=t*t*(3-2*t);
        const pos=position.array,norm=normal.array,tint=color.array;
        for(const [start,end] of ranges)for(let i=start;i<end;i++){
          pos[i]=rest[i]+f*(bent[i]-rest[i]);
          norm[i]=smooth[i]+f*(folded[i]-smooth[i]);
          tint[i]=paint[i]+f*(scrape[i]-paint[i]);
        }
        position.needsUpdate=normal.needsUpdate=color.needsUpdate=true;
      };
    }
    return {tessellate,bake};
  }

  // The native roof is a single contact plane. Its finish can project
  // past the walls and overlap a lit soffit or several stepped cornices.
  // Measure paired, full rectangular faces once per released roof. Neither
  // a chimney nor a lone pitched tile plane should generate a solid cap.
  function roofPlates(p,runs){
    const faces=[];
    for(const {g,material,start,end} of runs){
      const {position:v,normal:n}=g.attributes,idx=g.index?.array;
      for(let i=start;i<end;i+=3){
        const a=idx?idx[i]:i,b=idx?idx[i+1]:i+1,c=idx?idx[i+2]:i+2;
        const up=n.getY(a),y=v.getY(a);
        if(Math.abs(up)<.999||v.getY(b)!==y||v.getY(c)!==y)continue;
        let f=faces.find(t=>t.y===y&&t.up===up&&t.material===material);
        if(!f){
          f={y,up,material,x0:Infinity,x1:-Infinity,z0:Infinity,z1:-Infinity,area:0};
          faces.push(f);
        }
        const x=v.getX(a),z=v.getZ(a),u=v.getX(b),w=v.getZ(b),r=v.getX(c),t=v.getZ(c);
        f.x0=Math.min(f.x0,x,u,r);f.x1=Math.max(f.x1,x,u,r);
        f.z0=Math.min(f.z0,z,w,t);f.z1=Math.max(f.z1,z,w,t);
        f.area+=Math.abs((u-x)*(t-z)-(r-x)*(w-z))*.5;
      }
    }
    const broad=faces.filter(f=>f.x1-f.x0>=(p.x1-p.x0)*.9&&f.z1-f.z0>=(p.z1-p.z0)*.9&&
      Math.abs(f.x0+f.x1-p.x0-p.x1)<.0001&&Math.abs(f.z0+f.z1-p.z0-p.z1)<.0001&&
      Math.abs(f.area-(f.x1-f.x0)*(f.z1-f.z0))<.0001*f.area).sort((a,b)=>a.y-b.y);
    const slabs=[];
    for(const a of broad){
      if(a.up>0)continue;
      const b=broad.find(f=>f.up>0&&f.y>a.y&&f.y-a.y<.5&&
        Math.abs(f.x0-a.x0)+Math.abs(f.x1-a.x1)+Math.abs(f.z0-a.z0)+Math.abs(f.z1-a.z1)<.0001);
      if(b)slabs.push({...a,h:b.y,material:b.material});
    }
    if(!slabs.some(a=>a.y<p.h&&a.h>p.y0))return null;

    // The horizontal plates are nested in plan. Cap their union in height
    // bands, avoiding duplicate faces through the thickness of the soffit.
    const levels=[...new Set(slabs.flatMap(a=>[a.y,a.h]))].sort((a,b)=>a-b);
    const bands=[];
    slabs.sort((a,b)=>b.area-a.area);
    for(let i=1;i<levels.length;i++){
      const y=levels[i-1],h=levels[i];
      const layer=slabs.find(a=>a.y<=y&&a.h>=h);
      if(!layer)continue;
      const last=bands[bands.length-1];
      if(last?.layer===layer&&last.h===y)last.h=h;
      else bands.push({layer,y,h});
    }
    return {bands,extent:slabs[0]};
  }

  // A break in lime plaster crosses the stone courses in short, angular
  // runs. Both cells must derive exactly the same path, even though their
  // individual debris seeds differ. Never use a fragment's RNG for this.
  function masonry(p,b,planes,roof){
    const depth=roof?1:p.face?.endsWith("x")?0:p.face?.endsWith("z")?2:
      (p.x1-p.x0<p.z1-p.z0?0:2);
    const e=roof?roof.extent:p;
    const low=[e.x0,p.y0,e.z0],high=[e.x1,p.h,e.z1];
    const seams=[],start=[b.x0,b.y0,b.z0],end=[b.x1,b.h,b.z1];
    for(const [axis,,,,sign] of planes){
      if(axis===depth)return null;
      const tangent=3-depth-axis;
      const at=Math.round((sign>0?start:end)[axis]*1e6)/1e6;
      const length=high[tangent]-low[tangent];
      const n=Math.min(64,Math.max(4,Math.ceil(length/.145))),step=length/n;
      const reach=Math.min(.185,(at-low[axis])*.32,(high[axis]-at)*.32);
      let seed=Math.imul(p.i+1,1597334677)^Math.round(at*1e5)^Math.imul(axis+1,3812015801);
      function rand(){
        seed^=seed<<13;seed^=seed>>>17;seed^=seed<<5;
        return (seed>>>0)/4294967296;
      }
      const points=[],cuts=[];
      let coarse=0,bend=0;
      for(let j=0;j<=n;j++){
        if(j%3===0)coarse=(rand()-.5)*1.17;
        const target=reach*(coarse+(rand()-.5)*.82);
        // A slope below one keeps intersecting courses single-valued.
        const next=j?bend+Math.max(-.94*step,Math.min(.94*step,target-bend)):target;
        if(j){
          const slope=(bend-next)/step;
          cuts.push([axis,tangent,slope,at+next+slope*(low[tangent]+j*step),sign]);
        }
        points.push(at+next);
        bend=next;
      }
      // Keep the end displacement constant through projecting trim.
      cuts.unshift([axis,tangent,0,points[0],sign]);
      cuts.push([axis,tangent,0,points[n],sign]);
      seams.push({axis,tangent,sign,points,cuts,step,n,
        min:Math.min(...points),max:Math.max(...points)});
    }

    // Most of a shelf's fine detail belongs to one or two cells. Build a
    // coarse range index only the first time that particular wall breaks.
    function candidates(runs){
      const selected=[],stride=768;
      for(const run of runs){
        if(run.end-run.start<=stride){selected.push(run);continue;}
        if(!run.blocks){
          run.blocks=[];
          const src=run.g.attributes.position.array,index=run.g.index?.array;
          for(let i=run.start;i<run.end;i+=stride){
            const end=Math.min(run.end,i+stride);
            const lo=[Infinity,Infinity,Infinity],hi=[-Infinity,-Infinity,-Infinity];
            for(let j=i;j<end;j++){
              const k=3*(index?index[j]:j);
              for(let a=0;a<3;a++){
                lo[a]=Math.min(lo[a],src[k+a]);
                hi[a]=Math.max(hi[a],src[k+a]);
              }
            }
            run.blocks.push({start:i,end,g:run.g,material:run.material,lo,hi});
          }
        }
        for(const block of run.blocks){
          if(seams.some(s=>s.sign>0?block.hi[s.axis]<s.min:block.lo[s.axis]>s.max))continue;
          selected.push(block);
        }
      }
      return selected;
    }

    // Never unpack shelf contents or trim into clipping polygons unless
    // they actually cross a cut. Classify compact triangles against just
    // their local segment of the crack where possible.
    function classify(pos,i,j,k){
      let result=1;
      for(let l=0;l<seams.length;l++){
        const {axis,tangent,sign,min,max,cuts,n,step}=seams[l];
        const a=pos[i+axis],b=pos[j+axis],c=pos[k+axis];
        const lower=Math.min(a,b,c),upper=Math.max(a,b,c);
        if(sign>0?upper<min:lower>max)return -1;
        if(sign>0?lower>=max:upper<=min)continue;
        const u=pos[i+tangent],v=pos[j+tangent],w=pos[k+tangent];
        const at=Math.floor((Math.min(u,v,w)-low[tangent])/step);
        if(at>=0&&at<n&&Math.max(u,v,w)<=low[tangent]+(at+1)*step){
          const plane=cuts[at+1],slope=plane[2],offset=plane[3];
          const x=(a+u*slope-offset)*sign,y=(b+v*slope-offset)*sign,z=(c+w*slope-offset)*sign;
          if(Math.max(x,y,z)<0)return -1;
          if(Math.min(x,y,z)>=0)continue;
        }
        result=0;
      }
      return result;
    }

    // Split only triangles reaching the narrow fracture band. Each
    // clipped strip is convex, so all interpolated UVs and paint survive.
    function clip(poly,skip){
      let parts=[poly];
      for(const seam of seams){
        if(skip===seam)continue;
        const {axis,tangent,sign,min,max,cuts,n,step}=seam;
        const out=[];
        for(const part of parts){
          let a=Infinity,b=-Infinity,u=Infinity,v=-Infinity;
          for(const pt of part){
            a=Math.min(a,pt[axis]);b=Math.max(b,pt[axis]);
            u=Math.min(u,pt[tangent]);v=Math.max(v,pt[tangent]);
          }
          if(sign>0?b<min:a>max)continue;
          if(sign>0?a>=max:b<=min){out.push(part);continue;}
          const start=low[tangent];
          const first=Math.min(n,Math.max(-1,Math.floor((u-start)/step)));
          const last=Math.min(n,Math.max(-1,Math.floor((v-start)/step)));
          for(let j=first;j<=last;j++){
            let strip=part;
            if(j>first)strip=split(strip,[tangent,axis,0,start+j*step,1]);
            if(j<last&&strip.length>=3)strip=split(strip,[tangent,axis,0,start+(j+1)*step,-1]);
            if(strip.length<3)continue;
            strip=split(strip,cuts[j+1]);
            if(strip.length>=3)out.push(strip);
          }
        }
        parts=out;
        if(!parts.length)break;
      }
      return parts;
    }
    // Close freshly exposed stone from exterior to interior. Use the same
    // polylines at both faces and clip the returns at crossing fractures.
    function close(emit,band){
      for(const seam of seams){
        const {axis,tangent,sign,points,step,n,cuts}=seam;
        // Exterior cells include the overhang. Clamp stepped courses to
        // their own footprint while retaining the same crack underneath.
        const min=band?(tangent===0?band.layer.x0:band.layer.z0):low[tangent];
        const max=band?(tangent===0?band.layer.x1:band.layer.z1):high[tangent];
        const edgeLo=band&&start[tangent]<=(tangent===0?p.x0:p.z0)+1e-5;
        const edgeHi=band&&end[tangent]>=(tangent===0?p.x1:p.z1)-1e-5;
        const first=edgeLo?0:Math.max(0,Math.floor((start[tangent]-.19-low[tangent])/step));
        const last=edgeHi?n:Math.min(n,Math.ceil((end[tangent]+.19-low[tangent])/step));
        for(let j=first;j<last;j++){
          if(band&&(low[tangent]+(j+1)*step<=min||low[tangent]+j*step>=max))continue;
          const slope=cuts[j+1][2],dir=-sign/Math.hypot(1,slope);
          const tone=.68+.24*Math.sin(points[j]*47+j*3.714);
          function corner(i,d){
            const knot=low[tangent]+i*step,t=band?Math.min(max,Math.max(min,knot)):knot;
            const v=[0,0,0,0,0,0,t*1.24,d*1.24,.64*tone,.5*tone,.35*tone,t*1.24,d*1.24];
            v[axis]=band?cuts[j+1][3]-t*slope:points[i];v[tangent]=t;v[depth]=d;
            v[axis+3]=dir;v[tangent+3]=dir*slope;
            return v;
          }
          const a=band?band.y:low[depth],b=band?band.h:high[depth];
          const quad=[corner(j,a),corner(j+1,a),corner(j+1,b),corner(j,b)];
          if(((tangent+1)%3===depth)===(sign>0))quad.reverse();
          for(const part of clip(quad,seam))emit(part);
        }
      }
    }
    return {candidates,clip,classify,close,depth,low:low[depth],high:high[depth]};
  }

  function create(group,mapId){
    const owners=new Map(),roofs=new Map();
    // Batch coordinates are world metres. Loose sprites and pinned cloth
    // have separate owners and are never copied into a breaking slab.
    group.traverse(m=>{
      const g=m.geometry,bid=g?.attributes.bid;
      if(!bid||!m.isMesh||m.isInstancedMesh||Array.isArray(m.material))return;
      const list=g.index?.array,n=list?.length??bid.count;
      for(let i=0;i<n;){
        const tag=bid.getX(list?list[i]:i),start=i;
        do{i+=3;}while(i<n&&bid.getX(list?list[i]:i)===tag);
        if(tag===0)continue;
        if(!owners.has(tag-1))owners.set(tag-1,[]);
        owners.get(tag-1).push({g,material:m.material,start,end:i});
      }
    });

    return function cut(p,b,seed=p.i){
      const runs=owners.get(p.i);
      if(!runs)return null;
      const origin=[(b.x0+b.x1)/2,(b.y0+b.h)/2,(b.z0+b.z1)/2];
      const metal=p.role==="wall"&&p.material==="metal";
      const planes=[];
      // Only cut internal seams. Preserve projecting fittings, including
      // gutters and light shades. Adjacent cells use exactly the same plane.
      const extents=[p.x1-p.x0,p.h-p.y0,p.z1-p.z0];
      const middle=[(p.x0+p.x1)/2,(p.y0+p.h)/2,(p.z0+p.z1)/2];
      for(const [axis,lo,hi] of [[0,"x0","x1"],[1,"y0","h"],[2,"z0","z1"]]){
        const a=(axis+1)%3,c=(axis+2)%3,tangent=extents[a]>extents[c]?a:c;
        const slope=((p.i+axis)%2?1:-1)*(metal ? .31 : .135)/Math.max(1,extents[tangent]);
        const bias=middle[tangent]*slope;
        if(b[lo]>p[lo]+.00001)planes.push([axis,tangent,slope,b[lo]+bias,1]);
        if(b[hi]<p[hi]-.00001)planes.push([axis,tangent,slope,b[hi]+bias,-1]);
      }
      const sheet=metal&&foldedSheet(p,b,origin,seed,planes),ranges=[];
      const town=mapId===0&&!metal&&planes.length;
      const overhead=town&&p.role==="roof";
      if(overhead&&!roofs.has(p.i))roofs.set(p.i,roofPlates(p,runs));
      const roof=overhead&&roofs.get(p.i);
      const stone=town&&(p.role==="wall"||roof)&&masonry(p,b,planes,roof);
      let outside=null,inside=null;
      const g=new THREE.BufferGeometry(),mats=[],xyz=[],normal=[],uv=[],uv2=[],color=[];
      function push(v){
        xyz.push(v[0]-origin[0],v[1]-origin[1],v[2]-origin[2]);
        normal.push(v[3],v[4],v[5]);
        uv.push(v[6],v[7]);color.push(v[8],v[9],v[10]);
        uv2.push(v[11],v[12]);
      }
      function emit(part){
        for(let j=2;j<part.length;j++){
          const a=part[0],b=part[j-1],c=part[j];
          if(stone){
            // A clipping knot can coincide with an original wall vertex.
            const x=b[0]-a[0],y=b[1]-a[1],z=b[2]-a[2];
            const u=c[0]-a[0],v=c[1]-a[1],w=c[2]-a[2];
            if((y*w-z*v)**2+(z*u-x*w)**2+(x*v-y*u)**2<1e-20)continue;
          }
          push(a);push(b);push(c);
        }
      }
      for(const run of stone?stone.candidates(runs):runs){
        // Signs, trim and rigid light fittings inherit the body transform,
        // but are never subdivided or curled with the sheet behind them.
        const flex=sheet&&run.material.userData.ferroSkin===true;
        const {position:t,normal:n,uv:u,color:c}=run.g.attributes,idx=run.g.index?.array;
        const light=run.g.attributes.uv2||u;
        const read=k=>{
          const j=idx?idx[k]:k;
          return [t.getX(j),t.getY(j),t.getZ(j),n.getX(j),n.getY(j),n.getZ(j),
            u.getX(j),u.getY(j),c.getX(j),c.getY(j),c.getZ(j),light.getX(j),light.getY(j)];
        };
        const start=xyz.length/3;
        for(let i=run.start;i<run.end;i+=3){
          if(stone){
            // A partial trim mesh has no physical core to close. Look
            // for both broad faces of the actual supporting wall.
            const d=stone.depth,j=idx?idx[i]:i;
            if(!inside&&n.array[j*3+d]<-.999&&Math.abs(t.array[j*3+d]-stone.low)<1e-5)
              inside=run.material;
            if(!outside&&n.array[j*3+d]>.999&&Math.abs(t.array[j*3+d]-stone.high)<1e-5)
              outside=run.material;
            const keep=stone.classify(t.array,j*3,(idx?idx[i+1]:i+1)*3,(idx?idx[i+2]:i+2)*3);
            if(keep>0){
              for(let k=i;k<i+3;k++){
                const q=idx?idx[k]:k;
                xyz.push(t.getX(q)-origin[0],t.getY(q)-origin[1],t.getZ(q)-origin[2]);
                normal.push(n.getX(q),n.getY(q),n.getZ(q));
                uv.push(u.getX(q),u.getY(q));uv2.push(light.getX(q),light.getY(q));
                color.push(c.getX(q),c.getY(q),c.getZ(q));
              }
            }else if(!keep){
              for(const part of stone.clip([read(i),read(i+1),read(i+2)]))emit(part);
            }
            continue;
          }
          let poly=[read(i),read(i+1),read(i+2)];
          for(const plane of planes){
            poly=split(poly,plane);
            if(poly.length<3)break;
          }
          if(poly.length<3)continue;
          for(const part of flex?sheet.tessellate(poly):[poly])emit(part);
        }
        const count=xyz.length/3-start;
        if(count>0){
          if(flex)ranges.push([start*3,xyz.length]);
          const previous=g.groups[g.groups.length-1];
          if(previous&&mats[previous.materialIndex]===run.material)previous.count+=count;
          else g.addGroup(start,count,mats.push(run.material)-1);
        }
      }
      if(!xyz.length)return null;
      const closed=!!(stone&&(roof||inside&&outside));
      if(closed)for(const band of roof?roof.bands:[null]){
        const start=xyz.length/3;
        stone.close(emit,band);
        const count=xyz.length/3-start;
        if(count)g.addGroup(start,count,mats.push(band?band.layer.material:outside)-1);
      }
      g.setAttribute("position",new THREE.Float32BufferAttribute(xyz,3));
      g.setAttribute("normal",new THREE.Float32BufferAttribute(normal,3));
      g.setAttribute("color",new THREE.Float32BufferAttribute(color,3));
      g.setAttribute("uv",new THREE.Float32BufferAttribute(uv,2));
      g.setAttribute("uv2",new THREE.Float32BufferAttribute(uv2,2));
      g.setAttribute("bid",new THREE.BufferAttribute(new Float32Array(xyz.length/3),1));
      const mesh=new THREE.Mesh(g,mats);
      mesh.name="Detached cladding "+p.i;
      mesh.receiveShadow=true;
      mesh.castShadow=false;
      mesh.position.fromArray(origin);
      if(roof&&closed)mesh.userData.roofPlate=p.i;
      if(ranges.length)mesh.userData.peel=sheet.bake(g,ranges);
      else if(stone)mesh.userData.stoneCore=closed;
      // A single-cell bed already has a frame, underside and four legs.
      // Keep it at full scale. Its box is for physics only.
      else if(p.role==="bed"&&!planes.length)mesh.userData.completeSkin=true;
      else mesh.scale.setScalar(.99);
      return mesh;
    };
  }
  return {create};
})();
