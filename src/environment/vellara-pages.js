// Keep the original design coordinates for posters, textile patterns, packed
// channels and the offline tracer. Upload each rectangular design as square
// WebGL2 layers, with neighbouring texels through each internal edge.
const vellaraPages=(()=>{
  const border=16,cache=new WeakMap(),states=new WeakMap(),treads=new WeakMap();
  const slots=['map','normalMap','roughnessMap','aoMap','metalnessMap','emissiveMap'];
  const active=new Set();
  function layout(w,h){
    // 512-wide strips split at native resolution. Odd-sized print sheets
    // get the smallest square covering a cell of their original layout.
    const across=Math.max(1,Math.round(w/Math.min(w,h,1024)));
    const down=Math.max(1,Math.round(h/Math.min(w,h,1024)));
    const tile=Math.max(Math.ceil(w/across),Math.ceil(h/down));
    return {w,h,tile,cols:Math.ceil(w/tile),rows:Math.ceil(h/tile),border,side:tile+2*border};
  }
  function address(i,n,wrap){
    if(wrap===THREE.RepeatWrapping)return ((i%n)+n)%n;
    if(wrap===THREE.MirroredRepeatWrapping){
      const j=((i%(2*n))+2*n)%(2*n);
      return Math.min(j,2*n-1-j);
    }
    return Math.max(0,Math.min(n-1,i));
  }
  function pixels(image){
    if(image.data)return image.data;
    if(image.getContext)return image.getContext('2d').getImageData(0,0,image.width,image.height).data;
    const canvas=document.createElement('canvas');
    canvas.width=image.width;canvas.height=image.height;
    const ctx=canvas.getContext('2d',{willReadFrequently:true});
    ctx.drawImage(image,0,0);
    const data=ctx.getImageData(0,0,canvas.width,canvas.height).data;
    canvas.width=canvas.height=0;
    return data;
  }
  function bake(source){
    const image=source.image;
    const {width:w,height:h}=image;
    const old=cache.get(source);
    if(old&&old.image===image&&old.version===source.version)return old.texture;
    if(old)old.texture.dispose();
    const shape=layout(w,h),{tile,cols,rows,side}=shape;
    const raw=pixels(image);
    if(raw.byteLength!==w*h*4||raw.BYTES_PER_ELEMENT!==1)throw Error('Expected RGBA8 Old Town artwork');
    // Copy complete pixels without colour conversion or interpolation.
    const src=new Uint32Array(raw.buffer,raw.byteOffset,raw.length/4);
    const out=new Uint32Array(side*side*cols*rows),column=new Uint32Array(side);
    let p=0;
    for(let row=0;row<rows;row++)for(let col=0;col<cols;col++){
      for(let x=0;x<side;x++)column[x]=address(col*tile+x-border,w,source.wrapS);
      for(let y=0;y<side;y++){
        const v=address(row*tile+y-border,h,source.wrapT);
        const offset=(source.flipY?h-1-v:v)*w;
        for(let x=0;x<side;x++)out[p++]=src[offset+column[x]];
      }
    }
    const texture=new THREE.DataArrayTexture(new Uint8Array(out.buffer),side,side,cols*rows);
    texture.name=source.name||'Old Town '+w+'×'+h;
    texture.userData.page=shape;
    for(const k of ['colorSpace','channel','minFilter','magFilter','generateMipmaps','anisotropy'])
      texture[k]=source[k];
    texture.needsUpdate=true;
    if(!old)source.addEventListener('dispose',()=>{
      cache.get(source)?.texture.dispose();
      cache.delete(source);
    });
    cache.set(source,{texture,image,version:source.version});
    return texture;
  }
  function wrapUV(c,mode){
    if(mode===THREE.RepeatWrapping)return 'fract('+c+')';
    if(mode===THREE.MirroredRepeatWrapping)return '1.-abs(mod('+c+',2.)-1.)';
    return 'clamp('+c+',0.,1.)';
  }
  function sampler(key,source,shape){
    const {w,h,cols,rows,tile,side}=shape;
    // Some drivers still derive anisotropy from neighbouring fragments'
    // page coordinates even with explicit gradients. A quad straddling
    // a page boundary then samples a distant mip in a dotted line.
    // Only those footprints need explicit LOD. Keep normal filtering in
    // the interior and use the copied neighbours in the 16 px border.
    const edges=[];
    for(const [axis,count,wrap] of [['x',cols,source.wrapS],['y',rows,source.wrapT]]){
      if(count===1&&wrap!==THREE.RepeatWrapping)continue;
      edges.push(`min(local.${axis},min(${tile}. - local.${axis},extent.${axis} - pos.${axis})) <= span.${axis}`);
    }
    // Derivatives come from the continuous original UVs. Differentiating
    // fract() or the layer selection would blur a line across every seam.
    return `
      uniform highp sampler2DArray town_${key};
      vec4 read_${key}(vec2 uv,vec2 dx,vec2 dy){
        const vec2 extent=vec2(${w}.,${h}.);
        vec2 pos=extent*vec2(${wrapUV('uv.x',source.wrapS)},${wrapUV('uv.y',source.wrapT)});
        vec2 cell=min(floor(pos/${tile}.),vec2(${cols-1}.,${rows-1}.));
        vec2 local=pos-cell*${tile}.;
        vec3 at=vec3((local+${border}.)/${side}.,cell.x+cell.y*${cols}.);
        vec2 sx=dx*extent,sy=dy*extent;
        vec2 span=abs(sx)+abs(sy);
        if(${edges.join(' || ')||'false'}){
          float xx=dot(sx,sx),yy=dot(sy,sy);
          float major=max(xx,yy),minor=min(xx,yy);
          if(major>4.*max(1.,minor)){
            vec2 tap=(xx>yy?sx:sy)*(.25/${side}.);
            float lod=.5*log2(.25*major);
            return .5*(textureLod(town_${key},at+vec3(tap,0.),lod)
                     + textureLod(town_${key},at-vec3(tap,0.),lod));
          }
          return textureLod(town_${key},at,.5*log2(max(1.,major)));
        }
        return textureGrad(town_${key},at,sx/${side}.,sy/${side}.);
      }
      vec4 read_${key}(vec2 uv){
        return read_${key}(uv,dFdx(uv),dFdy(uv));
      }
    `;
  }
  function compile(shader,sets){
    // Expand only the r187 sample sites. Retain all existing weather,
    // collapse, lighting and paper patches, including custom relief reads.
    let code=shader.fragmentShader.replace(
      /#include <(map_fragment|normal_fragment_maps|roughnessmap_fragment|metalnessmap_fragment|aomap_fragment|emissivemap_fragment)>/g,
      (_,id)=>THREE.ShaderChunk[id]);
    for(const [key,source,texture] of sets){
      if(key==='uDampPrint'&&!shader.uniforms[key])continue;
      const read=new RegExp('\\btexture(?:2D|Grad)?\\(\\s*'+key+'\\s*,','g');
      if(!read.test(code))continue;
      code=sampler(key,source,texture.userData.page)+code.replace(read,'read_'+key+'(');
    }
    shader.fragmentShader=code;
  }
  function refresh(m){
    const pairs=slots.map(key=>[key,m[key]]);
    if(treads.has(m))pairs.push(['uDampPrint',treads.get(m)]);
    const sets=[];
    for(const [key,t] of pairs){
      if(!t?.isTexture||t.isRenderTargetTexture||t.isDataArrayTexture)continue;
      const image=t.image;
      if(!image?.width||image.width===image.height)continue;
      sets.push([key,t,bake(t)]);
    }
    let state=states.get(m);
    if(!sets.length&&!state)return;
    if(!state){
      const prior=m.onBeforeCompile,program=m.customProgramCacheKey;
      // r187 caches several programs per material, but reuses the last
      // uniform table. Keep the handles on every variant, including
      // variants without any array samplers. Only active uniforms upload.
      const bindings={};
      for(const key of [...slots,'uDampPrint'])bindings['town_'+key]={value:null};
      state={sets:[],tag:'',bindings};
      states.set(m,state);
      m.customProgramCacheKey=function(){return program.call(this)+state.tag;};
      m.onBeforeCompile=function(sh,r){
        prior.call(this,sh,r);
        Object.assign(sh.uniforms,state.bindings);
        if(state.tag)compile(sh,state.sets);
      };
    }
    for(const uniform of Object.values(state.bindings))uniform.value=null;
    for(const [key,,texture] of sets)state.bindings['town_'+key].value=texture;
    state.sets=sets;
    state.tag=!sets.length?'':'|town-pages:'+sets.map(([key,t,p])=>{
      const {w,h}=p.userData.page;
      return [key,w,h,t.wrapS,t.wrapT].join('/');
    }).join(',');
    m.needsUpdate=true;
  }
  function decoded(t){
    for(const m of active)if(treads.get(m)===t||slots.some(k=>m[k]===t))refresh(m);
  }
  function bind(group,map){
    for(const m of active){
      const state=states.get(m);
      if(state){
        for(const uniform of Object.values(state.bindings))uniform.value=null;
        state.tag='';state.sets=[];m.needsUpdate=true;
      }
    }
    active.clear();
    if(map!==0)return;
    group.traverse(obj=>{
      if(!obj.isMesh)return;
      for(const m of Array.isArray(obj.material)?obj.material:[obj.material]){
        if(!m?.isMeshStandardMaterial||active.has(m))continue;
        active.add(m);
        refresh(m);
      }
    });
  }
  function track(m,t){
    treads.set(m,t);
    if(active.has(m))refresh(m);
  }
  return {bind,decoded,track,bake,layout};
})();
