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

  function create(group){
    const owners=new Map();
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
      const g=new THREE.BufferGeometry(),mats=[],xyz=[],normal=[],uv=[],uv2=[],color=[];
      function push(v){
        xyz.push(v[0]-origin[0],v[1]-origin[1],v[2]-origin[2]);
        normal.push(v[3],v[4],v[5]);
        uv.push(v[6],v[7]);color.push(v[8],v[9],v[10]);
        uv2.push(v[11],v[12]);
      }
      for(const run of runs){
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
          let poly=[read(i),read(i+1),read(i+2)];
          for(const plane of planes){
            poly=split(poly,plane);
            if(poly.length<3)break;
          }
          if(poly.length<3)continue;
          for(const part of flex?sheet.tessellate(poly):[poly]){
            for(let j=2;j<part.length;j++){push(part[0]);push(part[j-1]);push(part[j]);}
          }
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
      if(ranges.length)mesh.userData.peel=sheet.bake(g,ranges);
      else mesh.scale.setScalar(.99);
      return mesh;
    };
  }
  return {create};
})();
