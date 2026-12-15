// Old Town. Local, diffuse contact light behind wall furniture. Rasterise
// the original triangles in receiver space only when the room batches are
// built. Two soft visibility lobes stand in for broad room and ceiling light.
// No projected sunlight, lamp state, aliases between neighbours or moving
// props in this term. The receiver and all casters share one destruction ID.
const vellaraMountLight=(()=>{
  const bindings=new WeakMap(),side=3072,pad=4;

  function layout(receiver,size){
    const {position,normal,bid}=receiver.attributes,panels=[];
    for(let i=0;i<position.count;i++){
      const id=bid.getX(i);
      if(!id)continue;
      const nx=normal.getX(i),nz=normal.getZ(i);
      const j=Math.abs(nx)>.99?0:2;
      const a=position.array[3*i+2-j],h=position.getY(i);
      const p=panels[id]??={id,j,sign:j===0?nx:nz,plane:position.array[3*i+j],l:a,r:a,b:h,t:h};
      p.l=Math.min(p.l,a);p.r=Math.max(p.r,a);
      p.b=Math.min(p.b,h);p.t=Math.max(p.t,h);
    }
    const rows=panels.filter(Boolean).sort((a,b)=>(b.t-b.b)-(a.t-a.b)||a.id-b.id);
    // Keep adjacent storeys on a single surface. Uniform density protects
    // the physical filter radius on shallow lintels and double-height piers.
    for(let scale=64;scale>=4;scale-=2){
      let x=0,y=0,step=0;
      for(const p of rows){
        p.w=1+Math.ceil((p.r-p.l)*scale);p.h=1+Math.ceil((p.t-p.b)*scale);
        const w=p.w+pad*2,h=p.h+pad*2;
        if(x+w>size){x=0;y+=step;step=0;}
        if(w>size){y=size+1;break;}
        p.x=x+pad;p.y=y+pad;
        x+=w;step=Math.max(step,h);
      }
      if(y+step<=size)return {scale,panels,rows};
    }
    throw Error("Old Town wall contacts exceed texture limit");
  }

  function triangle(p,buf,x,y,u,v,a,b,val){
    const l=Math.max(0,Math.ceil(Math.min(x,u,a))),r=Math.min(p.w-1,Math.floor(Math.max(x,u,a)));
    const low=Math.max(0,Math.ceil(Math.min(y,v,b))),high=Math.min(p.h-1,Math.floor(Math.max(y,v,b)));
    if(r<l||high<low)return;
    const det=(u-x)*(b-y)-(v-y)*(a-x);
    if(Math.abs(det)<1e-7)return;
    const s=det>0?1:-1,dx=s*(v-y),dy=s*(u-x),ex=s*(b-y),ey=s*(a-x);
    for(let j=low;j<=high;j++){
      let index=p.w*j+l;
      let k=(l-x)*ex-(j-y)*ey,m=(j-y)*dy-(l-x)*dx;
      for(let i=l;i<=r;i++,index++,k+=ex,m-=dx)
        if(k>=0&&m>=0&&k+m<=Math.abs(det)&&val>buf[index])buf[index]=val;
    }
  }

  function project(mesh,panels,scale){
    const g=mesh.geometry,{position,bid}=g.attributes;
    if(!bid||!g.index||mesh.material?.transparent)return;
    const vertex=position.array,order=g.index.array,owner=bid.array;
    for(let i=0;i<order.length;i+=3){
      const first=order[i],id=owner[first],p=panels[id];
      if(!p||owner[order[i+1]]!==id||owner[order[i+2]]!==id)continue;
      const j=p.j,k=2-j,l=3*first,m=3*order[i+1],n=3*order[i+2];
      const d=(vertex[l+j]-p.plane)*p.sign,e=(vertex[m+j]-p.plane)*p.sign,
            f=(vertex[n+j]-p.plane)*p.sign;
      // Skip the back of the wall, appliquéd paper, hairlines, distant
      // objects and anything which crosses the masonry from outside.
      const depth=Math.max(d,e,f);
      if(depth<.007||depth>.28||Math.min(d,e,f)<-.002)continue;
      const x=(vertex[l+k]-p.l)*scale,u=(vertex[m+k]-p.l)*scale,a=(vertex[n+k]-p.l)*scale;
      const y=(vertex[l+1]-p.b)*scale,v=(vertex[m+1]-p.b)*scale,b=(vertex[n+1]-p.b)*scale;
      if(Math.max(x,u,a)<0||Math.min(x,u,a)>p.w||Math.max(y,v,b)<0||Math.min(y,v,b)>p.h+.26*scale)continue;
      if(!p.room){
        p.room=new Uint8Array(p.w*p.h);
        p.sky=new Uint8Array(p.w*p.h);
      }
      const near=Math.min(1,depth*31),fall=1/(1+depth*3.6);
      triangle(p,p.room,x,y,u,v,a,b,255*near*fall);
      const rise=.9*scale;
      triangle(p,p.sky,x,y-d*rise,u,v-e*rise,a,b-f*rise,255*near);
    }
  }

  // Separable sliding box filters. Zero outside each chart, including the
  // padding, so a cut in one wall cannot darken a different house.
  function blur(src,dest,w,h,r,vertical){
    const step=vertical?w:1,outer=vertical?w:h,inner=vertical?h:w;
    for(let i=0;i<outer;i++){
      let at=vertical?i:i*w,sum=0;
      for(let j=0;j<r&&j<inner;j++)sum+=src[at+j*step];
      for(let j=0;j<inner;j++,at+=step){
        if(j+r<inner)sum+=src[at+r*step];
        if(j>r)sum-=src[at-(r+1)*step];
        dest[at]=Math.round(sum/(2*r+1));
      }
    }
  }

  function bake(receiver,objects,size=side){
    const {panels,rows,scale}=layout(receiver,size);
    for(const m of objects)if(m.isMesh&&m.geometry!==receiver)project(m,panels,scale);
    const data=new Uint8Array(size*size);
    let count=0;
    for(const p of rows){
      if(!p.room)continue;
      const {w,h,room,sky}=p,temp=new Uint8Array(w*h);
      for(const layer of [room,sky]){
        const r=Math.max(1,Math.round(scale*(layer===room?.021:.044)));
        for(let pass=0;pass<2;pass++){
          blur(layer,temp,w,h,r,false);blur(temp,layer,w,h,r,true);
        }
      }
      for(let y=0,i=0;y<h;y++){
        let at=(p.y+y)*size+p.x;
        for(let x=0;x<w;x++,i++,at++)data[at]=Math.round(.54*room[i]+.41*sky[i]);
      }
      count++;
      p.room=p.sky=null;
    }
    return {data,uv:coordinates(receiver,panels,size,scale),scale,count,panels:rows.length,charts:panels};
  }

  // The wallpaper sits 6.5 mm in front of the plaster. Share the same
  // chart, but let a torn edge lose contact as it curls into the room.
  function coordinates(g,charts,size,scale,paper=false){
    const {position,bid}=g.attributes,step=paper?3:2,uv=new Float32Array(position.count*step);
    for(let i=0;i<position.count;i++){
      const p=charts[bid.getX(i)];
      if(!p)continue;
      const x=scale*(position.array[3*i+2-p.j]-p.l),y=scale*(position.getY(i)-p.b);
      uv[i*step]=(p.x+.5+Math.max(0,Math.min(p.w-1,x)))/size;
      uv[i*step+1]=(p.y+.5+Math.max(0,Math.min(p.h-1,y)))/size;
      if(paper){
        const d=(position.array[3*i+p.j]-p.plane)*p.sign;
        uv[i*step+2]=.84*Math.max(0,1-Math.max(0,d-.007)/.023);
      }
    }
    return uv;
  }

  function connect(material,field,paper){
    if(bindings.get(material)===field)return;
    bindings.set(material,field);
    const previous=material.onBeforeCompile,key=material.customProgramCacheKey;
    const type=paper?'vec3':'vec2',coord=paper?'vMountUV.xy':'vMountUV';
    material.customProgramCacheKey=()=>key.call(material)+'|mount-light-'+type;
    material.onBeforeCompile=function(shader,renderer){
      previous.call(this,shader,renderer);
      shader.uniforms.uMountContact={value:field};
      shader.vertexShader=`attribute ${type} mountUV; varying ${type} vMountUV;\n`+
        shader.vertexShader.replace('#include <uv_vertex>','#include <uv_vertex>\n vMountUV=mountUV;');
      shader.fragmentShader=`uniform sampler2D uMountContact; varying ${type} vMountUV;\n`+
        shader.fragmentShader.replace('#include <aomap_fragment>',`#include <aomap_fragment>
          reflectedLight.indirectDiffuse*=1.-texture2D(uMountContact,${coord}).r${paper?'*vMountUV.z':''};
        `);
    };
    material.needsUpdate=true;
  }

  function finish(group,material,size=side,lining=null){
    const mesh=group.children.find(m=>m.material===material);
    if(!mesh||!mesh.geometry.attributes.bid||mesh.geometry.attributes.mountUV)return;
    const {data,uv,scale,count,panels,charts}=bake(mesh.geometry,group.children,size);
    mesh.geometry.setAttribute('mountUV',new THREE.BufferAttribute(uv,2));
    let field=bindings.get(material);
    if(!field){
      field=new THREE.DataTexture(data,size,size,THREE.RedFormat);
      field.name="Vellara wall contact";
      field.magFilter=field.minFilter=THREE.LinearFilter;
      SHARED_TEX.add(field);
      connect(material,field,false);
    }else field.image.data=data;
    field.userData.coverage={scale,count,panels};
    field.needsUpdate=true;
    const paper=lining&&group.children.find(m=>m.material===lining)?.geometry;
    if(paper?.attributes.bid){
      paper.setAttribute('mountUV',new THREE.BufferAttribute(coordinates(paper,charts,size,scale,true),3));
      connect(lining,field,true);
    }
  }
  return {finish,bake};
})();
