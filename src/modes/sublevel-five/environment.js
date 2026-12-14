'use strict';
/* Sublevel Five. Built once from the gameplay floor plan. Decoration never writes
   to grid, prop or the run clock. Inputs are the existing map batching helpers.
   The CC0 plates come from assets/environment/{common,riviera}. See their
   CREDITS.txt and materials.json for authors, source files and checksums. */
function makeSublevelEnvironment({MAT,MT,windows,doors,roomLights,machines,boardMat,
  ROOM_RECTS,ZONE_NAMES,PROPS,glowTex,canvasTex,frameAt,lbox,lput,box,put,V3,rng32,isDisposed}) {
  const PI=Math.PI;
  const random=rng32(0x057ABE);
  const plane=(w,h,n=1,m=1)=>new THREE.PlaneGeometry(w,h,n,m);
  // The relief uses raw pigment density. Keep the same image but let the
  // material sample it independently of the sRGB albedo transfer function.
  function heightFromPaint(texture){
    const height=texture.clone();
    height.colorSpace=THREE.NoColorSpace;
    return height;
  }

  // Keep the original generated diffuse maps usable immediately, even when a
  // browser cannot decode WebP. Decode directly from this offline document.
  function decode(bytes){
    const img=new Image();
    img.src='data:image/webp;base64,'+bytes;
    return img.decode().then(()=>img);
  }
  function surface(diff,nor,average,targets){
    return Promise.all([decode(diff),decode(nor)]).then(([photo,relief])=>{
      if(isDisposed())return false;
      const normal=new THREE.Texture(relief);
      normal.wrapS=normal.wrapT=THREE.RepeatWrapping;
      normal.anisotropy=2;normal.needsUpdate=true;
      const c=document.createElement('canvas');c.width=c.height=512;
      const g=c.getContext('2d');g.drawImage(photo,0,0,512,512);
      const src=g.getImageData(0,0,512,512).data;
      for(const [id,strength,mix,center,roughness] of targets){
        const material=MAT[id],t=MT[id],ctx=t.image.getContext('2d');
        const {width:w,height:h}=t.image,base=ctx.getImageData(0,0,w,h);
        // Preserve authored joints and local paint values. Modulate with the
        // scanned surface relative to its exposure, in the legacy palette.
        for(let y=0;y<h;y++)for(let x=0;x<w;x++){
          const o=(x+y*w)*4,p=(Math.floor(x*512/w)+Math.floor(y*512/h)*512)*4;
          for(let i=0;i<3;i++){
            base.data[o+i]=base.data[o+i]*(1-mix)+center*mix+(src[p+i]-average)*(id==='block'?.55:1.32);
          }
        }
        ctx.putImageData(base,0,0);t.needsUpdate=true;
        const tiles=id==='block'?12:id==='terrazzo'?8:0;
        if(tiles){
          material.normalMap=glazedNormal(relief,tiles,strength);
          material.bumpMap=null;
        }else{
          material.normalMap=normal;material.normalScale.setScalar(strength);
        }
        material.roughness=roughness;material.needsUpdate=true;
        if(id==='wood'){
          const timber=boardMat.map.image;
          timber.getContext('2d').drawImage(t.image,0,0,w,h/8,0,0,timber.width,timber.height);
          boardMat.map.needsUpdate=true;
        }
      }
      return true;
    }).catch(()=>false);
  }
  // Glazed ceramic courses, patinated enamel and the frosted safety panes are
  // drawn in material space at buildMap time. A bevel height map gives the
  // grout rounded shoulders without cutting the wall into thousands of tiles.
  function ceramic(id,n,base){
    const t=MT[id],{width:w,height:h}=t.image,g=t.image.getContext('2d');
    const size=w/n;
    g.fillStyle='#716c5e';g.fillRect(0,0,w,h);
    for(let y=0;y<h;y+=size)for(let x=0;x<w;x+=size){
      const c=base-18*random();
      g.fillStyle='rgb('+c+','+(c-.5)+','+(c-6)+')';g.fillRect(x+.8,y+.8,size-1.6,size-1.6);
      g.fillStyle='rgba(255,250,245,.28)';g.fillRect(x+2,y+2,size-4,1.5);
      g.fillStyle='rgba(23,13,7,.15)';g.fillRect(x+1.5,y+size-2.5,size-3,1.25);
    }
    for(let j=0;j<2200;j++){
      const x=random()*w,y=random()*h;
      g.fillStyle='rgba(39,29,17,.11)';g.fillRect(x,y,.9+random()*2,random()*6);
    }
    // Hairline fractures start at the grout. Small flakes expose the darker
    // body of the tile and a pale glazed rim, especially at floor level.
    const chip=rng32(id==='block'?177:821);
    for(let i=0;i<n*1.7;i++){
      const u=Math.floor(n*chip()),v=Math.floor(n*chip());
      const x=size*u,y=size*v;
      g.save();g.beginPath();g.rect(x+1,y+1,size-2,size-2);g.clip();
      g.translate(x+size*.5,y+size*.5);g.rotate(Math.floor(4*chip())*PI/2);
      let a=size*(.67*chip()-.5),b=-size*.5;
      g.beginPath();g.moveTo(a,b);
      for(let k=0;k<9;k++){
        a+=size*(chip()-.41)*.2;b+=size*(.02+chip()*.094);g.lineTo(a,b);
      }
      g.strokeStyle='rgba(69,41,24,.47)';g.lineWidth=.76;g.stroke();
      if(i%3===1){
        g.beginPath();g.moveTo(-size*.5,-size*.5);
        for(let k=0;k<=6;k++)g.lineTo(size*(-.5+.032*k),size*(-.385-.018*k+.05*chip()));
        g.lineTo(-.32*size,-.5*size);g.closePath();
        g.fillStyle='#897662';g.fill();g.strokeStyle='#f0e3c8';g.stroke();
      }
      g.restore();
    }
    const height=canvasTex(w,h,(ctx)=>{
      ctx.fillStyle='#191919';ctx.fillRect(0,0,w,h);
      for(let y=0;y<h;y+=size)for(let x=0;x<w;x+=size){
        for(let j=1;j<4;j++){
          const c=[0,137,200,228][j];
          ctx.fillStyle='rgb('+c+','+c+','+c+')';
          ctx.fillRect(x+j,y+j,size-2*j,size-2*j);
        }
      }
    },true,THREE.NoColorSpace);
    MAT[id].bumpMap=height;MAT[id].bumpScale=id==='block'?.008:.0037;
    t.needsUpdate=true;
  }
  ceramic('block',12,211);
  ceramic('terrazzo',8,169);
  // The painted door wear concentrates on the edges and kick zone. Coating
  // cracks and corrosion follow connected patches instead of uniform noise.
  function patina(g,w,h,random){
    const grid=Array.from({length:8192},()=>random());
    const field=(x,y,n)=>{
      const u=x/n,v=y/n,i=Math.floor(u)+67*Math.floor(v),a=u%1,b=v%1;
      const get=k=>grid[k%grid.length];
      return ((1-a)*get(i)+a*get(i+1))*(1-b)+((1-a)*get(i+67)+a*get(i+68))*b;
    };
    const image=g.createImageData(w,h),data=image.data;
    for(let y=0;y<h;y++)for(let x=0;x<w;x++){
      const p=(x+w*y)*4,edge=Math.min(x,y,w-1-x,h-1-y);
      const clouds=field(x,y,24)*.6+field(x,y,8)*.29+field(x,y,3)*.11;
      const wear=clouds+.262*Math.exp(-edge*.046)+.252*Math.pow(y/h,4)+.114*random();
      const v=wear>.996?68:wear>.90?92:162;
      const value=v+(random()-.5)*18+(clouds-.48)*51;
      data[p]=value+(wear>.76?18:-7);
      data[p+1]=value+(wear>.76?-12:1);
      data[p+2]=value+(wear>.76?-23:-7);
      data[p+3]=255;
    }
    g.putImageData(image,0,0);
    for(let j=0;j<160;j++){
      const x=random()*w,y=random()*h;
      g.fillStyle='rgba(55,28,16,.17)';g.fillRect(x,y,.6+random()*1.35,4+random()*51);
    }
  }
  // Distinct left and right wear. Keep the second plate on its own seed
  // so adding detail never changes the rest of the map dressing.
  const enamel=canvasTex(512,512,(ctx,w,h)=>{
    const plate=document.createElement('canvas');
    plate.width=w/2;plate.height=h;
    const g=plate.getContext('2d');
    for(let i=0;i<2;i++){
      patina(g,w/2,h,i===0?random:rng32(319));
      ctx.drawImage(plate,i*w/2,0);
    }
  },true);
  function enamelPanel(F,u,y,z,width,height,tint){
    const g=new THREE.BoxGeometry(width,height,.02),uv=g.attributes.uv;
    for(let i=0;i<uv.count;i++){
      uv.setX(i,(u>0?.504:.004)+.492*uv.getX(i));
    }
    lput('hatch',g,F,u,y,z,tint);
  }
  MAT.hatch=new THREE.MeshStandardMaterial({map:enamel,roughness:.64,metalness:.12,vertexColors:true,
    bumpMap:heightFromPaint(enamel),bumpScale:.0023,emissiveMap:enamel,emissive:0x25251f});
  const wired=canvasTex(256,256,(g,w,h)=>{
    const grad=g.createLinearGradient(0,0,w,h);
    grad.addColorStop(0,'#686962');grad.addColorStop(.5,'#b2ac94');grad.addColorStop(1,'#746f5f');
    g.fillStyle=grad;g.fillRect(0,0,w,h);
    g.lineWidth=2;g.strokeStyle='#49483d';
    for(let x=-w;x<2*w;x+=22){
      g.beginPath();g.moveTo(x,0);g.lineTo(x+h,h);g.moveTo(x,0);g.lineTo(x-h,h);g.stroke();
    }
    for(let j=0;j<14500;j++){
      g.fillStyle=random()>.52?'rgba(15,15,13,.1)':'rgba(203,204,202,.2)';
      g.fillRect(random()*w,random()*h,1+random()*2,1+random()*2);
    }
  });
  MAT.wired=new THREE.MeshStandardMaterial({map:wired,roughness:.37,metalness:.18,
    vertexColors:true,emissiveMap:wired,emissive:0x767564});

  // One rigid two-panel unit on the existing vertical lift. The opaque
  // reinforced glass sits on the original door plane and keeps it sealed.
  function gate(len,height){
    box('metal',len,height,.15,0,height/2,0,'#242927');
    for(const s of [-1,1]){
      const F=frameAt(0,0,s===1?0:PI);
      for(const side of [-1,1]){
        const u=side*len/4,w=len/2-.08;
        enamelPanel(F,u,height/2,.081,w,height-.09,'#b6b5a6');
        lbox('metal',F,u,1.565,.107,w*.674,.811,.032,'#303432');
        lbox('metal',F,u,1.545,.116,w*.637,.763,.026,'#949684');
        lput('wired',plane(w*.592,.716),F,u,1.543,.134,'#d8d8ca');
        lbox('metal',F,u-.028*side,1.012,.103,w*.89,.063,.037,'#a0a295');
        lbox('metal',F,side*.156,1.114,.112,.122,.437,.031,'#909080');
        lput('metal',new THREE.CylinderGeometry(.022,.022,.28,8),F,side*.156,1.114,.189,'#dacbb8');
        for(const y of [.978,1.247])lbox('metal',F,side*.156,y,.152,.04,.035,.094,'#929188');
        lbox('metal',F,side*(len/2-.027),height/2,.096,.053,height,.062,'#424642');
        for(const y of [.244,1.92])lbox('metal',F,side*(len/2-.064),y,.146,.105,.206,.044,'#666862');
      }
    }
  }

  function bentTube(F,points,r,color,steps=14){
    const curve=new THREE.CatmullRomCurve3(points.map(p=>V3(...p)));
    lput('metal',new THREE.TubeGeometry(curve,steps,r,6,false),F,0,0,0,color);
  }
  // Intake's old bench footprint is a two-cell transfer trolley. Casters,
  // tubular guards and mattress all fit within the same blocked volume.
  function trolley(p){
    const F=frameAt(p.x,p.z,p.ry+PI/2);
    const steel='#9d9b84';
    for(const e of [-1,1])for(const s of [-1,1]){
      const x=e*.74,z=s*.266;
      lput('plain',new THREE.TorusGeometry(.057,.019,6,14),F,x,.078,z,'#272822');
      lput('metal',new THREE.CylinderGeometry(.041,.041,.035,10),F,x,.078,z,steel,{rx:PI/2});
      for(const side of [-1,1])lbox('metal',F,x,.133,z+.026*side,.036,.112,.014,steel);
      lput('metal',new THREE.CylinderGeometry(.016,.016,.089,6),F,x,.078,z,'#696357',{rx:PI/2});
      lput('metal',new THREE.CylinderGeometry(.023,.023,.534,8),F,x,.446,z,steel);
      lput('metal',new THREE.CylinderGeometry(.033,.033,.066,8),F,x,.222,z,'#54574e');
    }
    for(const s of [-1,1]){
      for(const y of [.305,.663,.752]){
        lput('metal',new THREE.CylinderGeometry(.018,.018,1.78,8),F,0,y,s*.279,steel,{rz:PI/2});
      }
      const u=.927*s;
      bentTube(F,[[u,.681,-.265],[u,.883,-.265],[u,.946,-.243],[u,.962,-.194],
        [u,.962,.194],[u,.946,.243],[u,.883,.265],[u,.681,.265]],.016,steel);
      // Side brake lever, stretcher pivots and chipped socket sleeves.
      for(const x of [-.731,.731]){
        lput('metal',new THREE.CylinderGeometry(.047,.047,.041,8),F,x,.689,s*.299,'#535149',{rx:PI/2});
        lbox('metal',F,x,.666,s*.326,.186,.02,.026,steel,{rz:-.3});
      }
      lbox('metal',F,.319*s,.488,s*.254,.018,.754,.028,'#837d6f',{rz:s*1.053});
    }
    for(const x of [-.71,.71])lbox('metal',F,x,.307,0,.031,.033,.567,steel);
    lbox('metal',F,0,.704,0,1.85,.046,.59,'#6e726b');
    const outline=new THREE.Shape();
    outline.moveTo(-.827,-.26);outline.lineTo(.827,-.26);
    outline.quadraticCurveTo(.879,-.26,.879,-.208);outline.lineTo(.879,.208);
    outline.quadraticCurveTo(.879,.26,.827,.26);outline.lineTo(-.827,.26);
    outline.quadraticCurveTo(-.879,.26,-.879,.208);outline.lineTo(-.879,-.208);
    outline.quadraticCurveTo(-.879,-.26,-.827,-.26);
    const cushion=new THREE.ExtrudeGeometry(outline,{depth:.068,curveSegments:2,bevelThickness:.022,bevelSize:.022,bevelSegments:2});
    lput('plain',cushion,F,0,.75,0,'#baab8c',{rx:-PI/2});
    for(const s of [-1,1])lput('metal',new THREE.CylinderGeometry(.012,.012,1.784,8),F,0,.798,s*.286,steel,{rz:PI/2});
    lput('metal',new THREE.CylinderGeometry(.014,.014,.536,8),F,0,.304,0,steel,{rx:PI/2});
    for(const x of [-.46,.31]){
      lbox('plain',F,x,.798,0,.047,.094,.577,'#645b46');
      lbox('metal',F,x,.847,.196,.064,.014,.055,'#999681');
    }
    // A folded linen sheet hangs over one side of the trolley. Pleats are
    // generated once in mattress space, keeping the free hem off the floor.
    const sheet=plane(.504,.82,13,12),pos=sheet.attributes.position;
    for(let j=0;j<pos.count;j++){
      const u=pos.getX(j),v=pos.getY(j)-.164;
      const fold=.009*Math.sin(u*35+v*4)+.006*Math.cos(u*74-v*3);
      const spill=Math.max(0,-v-.322);
      pos.setXYZ(j,u+.014*Math.sin(v*6),v+spill*.81-fold,.024+fold-.946*spill);
    }
    sheet.computeVertexNormals();
    lput('plain',sheet,F,.44,.846,0,'#97a69a',{rx:-PI/2});
    lput('form',paper(.146,.217,0),F,-.933,.826,0,'#ffffff',{ry:-PI/2,rz:-.058});
    lbox('metal',F,-.937,.942,0,.027,.036,.073,'#70664c');
  }
  // Fold normal detail from the worn substrate into the tiled bevels. Standard
  // material shading otherwise discards bumpMap whenever a normalMap is present.
  function glazedNormal(image,tiles,strength){
    return canvasTex(512,512,(ctx,w,h)=>{
      ctx.drawImage(image,0,0,w,h);
      const pixels=ctx.getImageData(0,0,w,h),data=pixels.data;
      const d=w/tiles,slope=new Float32Array(w);
      for(let i=0;i<w;i++){
        const fraction=(i+.5)%d;
        slope[i]=.24*(Math.exp(-fraction*.65)-Math.exp((fraction-d)*.65));
      }
      for(let y=0;y<h;y++)for(let x=0;x<w;x++){
        const p=(x+y*w)*4;
        data[p]=128+(data[p]-128)*strength-127*slope[x];
        data[p+1]=128+(data[p+1]-128)*strength+127*slope[y];
        data[p+2]=255;
      }
      ctx.putImageData(pixels,0,0);
    },true,THREE.NoColorSpace);
  }
  // Sheet water bridges the smooth tile faces, with brittle, dry grout seams.
  const damp=canvasTex(256,256,(g,w,h)=>{
    const grid=Float32Array.from({length:256},()=>random());
    const layer=(x,y,scale)=>{
      const u=x/w*scale,v=y/h*scale,i=u|0,j=v|0;
      const a=.5-.5*Math.cos((u-i)*PI),b=.5-.5*Math.cos((v-j)*PI);
      const sample=(s,t)=>grid[(s%scale)+16*(t%scale)];
      return ((1-a)*sample(i,j)+a*sample(i+1,j))*(1-b)+((1-a)*sample(i,j+1)+a*sample(i+1,j+1))*b;
    };
    const data=g.createImageData(w,h);
    for(let y=0;y<h;y++)for(let x=0;x<w;x++){
      const p=(x+w*y)*4;
      const wet=layer(x,y,3)*.53+layer(x,y,7)*.3+layer(x,y,16)*.17;
      data.data[p+1]=x%32===0||y%32===0?247:Math.max(112,Math.min(248,422-wet*469+random()*24));
      data.data[p+3]=255;
    }
    g.putImageData(data,0,0);
  },true,THREE.NoColorSpace);
  MAT.terrazzo.roughnessMap=damp;MAT.checker.roughnessMap=damp;
  const ready=Promise.all([
    surface('@@SALVO_ASSET:assets/environment/common/concrete_floor_worn_02_diff.webp@@',
            '@@SALVO_ASSET:assets/environment/common/concrete_floor_worn_02_nor_gl.webp@@',106,
            [['terrazzo',.19,.1,150,.56],['checker',.28,.42,130,.63],['slab',.68,.6,184,.57]]),
    surface('@@SALVO_ASSET:assets/environment/common/concrete_slab_wall_diff.webp@@',
            '@@SALVO_ASSET:assets/environment/common/concrete_slab_wall_nor_gl.webp@@',162,
            [['block',.31,.085,198,.36],['concrete',.9,.7,194,.72],['acoustic',.32,.12,207,.8]]),
    surface('@@SALVO_ASSET:assets/environment/common/weathered_brown_planks_diff.webp@@',
            '@@SALVO_ASSET:assets/environment/common/weathered_brown_planks_nor_gl.webp@@',76,
            [['wood',.65,.5,168,.69]]),
    surface('@@SALVO_ASSET:assets/environment/riviera/monastery_stone_floor_diff.webp@@',
            '@@SALVO_ASSET:assets/environment/riviera/monastery_stone_floor_nor_gl.webp@@',86,
            [['flag',.83,1,173,.62],['stone',.57,.8,185,.77]])
  ]);
  // The tile and brick mortar is part of the authored bitmap. Use the
  // corresponding height field, rather than a second unrelated pattern.
  for(const id of ['brick','tile']){
    MAT[id].bumpMap=heightFromPaint(MT[id]);
    MAT[id].bumpScale=id==='brick'?.007:.003;
  }

  // One lighting recipe per room. The same tube locations drive ceiling
  // geometry and the static vertex bake. Eight existing caged lamps remain
  // real lights for moving objects. Shorter reach limits adjacent-room leaks.
  const recipes=[
    {tint:[.67,.73,.72],off:0xffb56f,on:0xffdbad,reach:9.4,
      lamps:[[7.5,13.57],[7.5,15.8],[7.5,18.6],[7.5,21.4],[7.5,24.2]]},
    {tint:[.36,.48,.55],off:0xc0e7e1,on:0xe0f4ff,reach:9.15,
      lamps:[[17.5,22.5],[20.5,17.5],[23.5,22.5],[26.5,17.5],[29.5,22.5],[32.5,17.5]]},
    {tint:[.94,.79,.55],off:0xff8f48,on:0xffcf91,reach:11.5,
      lamps:[[19,11.2],[25,6.35],[31,11.2]]},
    {tint:[1.1,.71,.35],off:0xff9148,on:0xffb364,reach:10.2,
      lamps:[[5.5,4.5],[9.5,4.5]]}
  ];
  // Forward lighting evaluates every point light, even through a room's
  // solid dividing wall. Restrict direct lighting on the four floor materials
  // to their room. Blend over the doorway so moving lights never hard cut.
  // The local hook leaves Three's shared chunks and all actors untouched.
  const pointCall='getPointLightInfo( pointLight, geometryPosition, directLight );';
  const mask=THREE.ShaderChunk.lights_fragment_begin;
  if(THREE.REVISION==='187'&&mask.includes(pointCall)){
    const masked=mask.replace(pointCall,pointCall+`
      directLight.color *= floorVisibility(pointLight.position);
    `);
    ['terrazzo','checker','slab','flag'].forEach((id,zone)=>{
      const [x0,z0,x1,z1]=ROOM_RECTS[zone],recipe=recipes[zone];
      const bounds=new THREE.Vector4((x0+x1)/2,(z0+z1)/2,(x1-x0)/2,(z1-z0)/2);
      const lamps=recipe.lamps.map(([x,z])=>new THREE.Vector2(x,z));
      const tint=new THREE.Color(...recipe.tint);
      const halfSize=zone===0?'.68,.13':zone===3?'.13,.13':'.13,.68';
      const gain=zone===0?'4.25':'1.';
      MAT[id].customProgramCacheKey=()=>'sublevel-floor-'+zone;
      MAT[id].onBeforeCompile=shader=>{
        const begin='#include <lights_fragment_begin>',end='#include <lights_fragment_end>';
        if(!shader.fragmentShader.includes(begin)||!shader.fragmentShader.includes(end))
          throw Error('Sublevel Five floor lighting hooks are unavailable');
        shader.uniforms.floorRect={value:bounds};
        shader.uniforms.ceilingLocations={value:lamps};
        shader.uniforms.ceilingTint={value:tint};
        shader.fragmentShader=`
          uniform vec4 floorRect;
          uniform vec2 ceilingLocations[${lamps.length}];
          uniform vec3 ceilingTint;
          float floorVisibility(vec3 viewLight) {
            vec2 pos=cameraPosition.xz + (viewLight*mat3(viewMatrix)).xz;
            vec2 d=abs(pos-floorRect.xy)-floorRect.zw;
            return 1.-smoothstep(.08,1.55,max(d.x,d.y));
          }
        `+shader.fragmentShader.replace(begin,masked).replace(end,end+`
          // Intersect the reflected, normal-mapped camera ray with the bank
          // of actual fixtures. A broad lobe models damp, scuffed flooring.
          vec3 floorPoint=cameraPosition-vViewPosition*mat3(viewMatrix);
          vec3 ray=reflect(-normalize(vViewPosition),normal)*mat3(viewMatrix);
          vec2 p=floorPoint.xz+ray.xz*(${[2.898,3.029,2.675,1.49][zone]}-floorPoint.y)/max(.09,ray.y);
          float lobe=0.;
          for(int j=0;j<${lamps.length};j++){
            vec2 d=max(abs(p-ceilingLocations[j])-vec2(${halfSize}),vec2(0.));
            ${zone===0?'d *= 1.0-.64*ray.xz*ray.xz;':''}
            float k=1./(1.+dot(d,d)*mix(7.,.9,roughnessFactor));
            lobe+=k*k;
          }
          float gloss=1.-clamp(roughnessFactor,0.,1.);
          // Box projected horizon. Darker low walls meet brighter glazed
          // courses, with a soft transition as the surface gets rougher.
          vec2 extent=floorRect.zw-(floorPoint.xz-floorRect.xy)*sign(ray.xz);
          vec2 timeToWall=extent/max(abs(ray.xz),vec2(.0001));
          float wallY=floorPoint.y+min(timeToWall.x,timeToWall.y)*ray.y;
          float window=smoothstep(.46,1.78,wallY)*(1.-smoothstep(2.32,3.67,wallY));
          float fresnel=pow(clamp(1.-ray.y,0.,1.),4.);
          reflectedLight.indirectSpecular+=ceilingTint*gloss*(.008+fresnel*.22)*window;
          reflectedLight.indirectSpecular+=ceilingTint*(lobe*gloss*(.3+gloss*.38)*${gain}*smoothstep(.08,.32,ray.y));
        `);
      };
    });
  }else throw Error('Sublevel Five needs the audited r187 point-light shader');
  const roomAt=(x,z)=>ROOM_RECTS.findIndex(([x0,z0,x1,z1])=>x>=x0&&z>=z0&&x<=x1&&z<=z1);
  function power(on){
    for(const L of roomLights){
      const style=recipes[roomAt(L.x+L.nx*.35,L.z+L.nz*.35)];
      L.l.distance=style.reach;
      L.l.position.set(L.x+L.nx*.65,2.23,L.z+L.nz*.65);
      L.l.color.setHex(on?style.on:style.off);
      // A unit decay exponent models the long fluorescent cage. Match
      // the original illumination at three metres, including Lambert falloff.
      L.base=on?8.46:6.84;
      L.fx.material.color.copy(L.l.color).multiplyScalar(on?.78:.51);
    }
  }
  power(false);
  const lit=new THREE.Color();
  function tint(x,y,z,nx,ny,nz,color){
    const zone=roomAt(x+nx*.15,z+nz*.15);
    if(zone<0)return color;
    const recipe=recipes[zone],rgb=recipe.tint;
    let direct=0,cold=0;
    for(const [px,pz] of recipe.lamps){
      const dx=px-x,dz=pz-z,dy=(zone===3?1.52:2.8)-y;
      const d2=dx*dx+dz*dz+dy*dy,cos=(dx*nx+dy*ny+dz*nz)/Math.sqrt(d2+.03);
      // Finite source radius. Add broad bounce and a localized ceiling wash.
      direct+=ny<0&&zone!==3?1.95/(1+dx*dx*2+dz*dz)+.18/(1+d2):
        (zone===3?5:10.2)*(.32+.94*Math.max(0,cos))/(3.5+d2);
    }
    for(const w of windows){
      if(w.zone!==zone)continue;
      const dx=w.cx+w.inx*.55-x,dz=w.cz+w.inz*.55-z;
      cold+=3/(1.65+dx*dx+dz*dz+(1.55-y)**2);
    }
    const ambient=zone===3?.88:zone===1?.51:.80;
    if(zone===0&&nz>0){
      const bounce=1.7/(.75+(x-5.26)**2+(y-2.2)**2);
      return lit.setRGB(color.r*(ambient+.58*direct+bounce),color.g*(ambient+.62*direct+bounce*.68),
        color.b*(ambient+.58*direct+bounce*.38));
    }
    if(zone===0&&ny>0){
      direct*=.57;
      cold*=.78;
    }
    return lit.setRGB(color.r*(ambient+direct*rgb[0]+cold*.34),
      color.g*(ambient+direct*rgb[1]+cold*.78),
      color.b*(ambient*1.14+direct*rgb[2]+cold*1.55));
  }

  // One direction board atlas. Both sides read the destination from the door
  // graph. Permanent signs stay in place after the price and gate disappear.
  const colors=['#41765c','#26798b','#ba6729','#81576a'];
  const direction=canvasTex(1024,1024,(g,w,h)=>{
    ZONE_NAMES.forEach((name,index)=>{
      const top=index*h/4;
      g.fillStyle='#101718';g.fillRect(0,top,w,h/4);
      g.fillStyle=colors[index];g.fillRect(12,top+19,196,218);
      g.fillStyle='#e4e1cf';g.fillRect(215,top+19,w-227,218);
      g.font='900 150px sans-serif';g.fillText('0'+(index+1),23,top+182,174);
      g.fillStyle='#12171a';g.font='bold 39px monospace';
      g.fillText('SUBLEVEL  05     /     ACCESS',244,top+82);
      g.font='900 108px sans-serif';g.fillText(name.toUpperCase(),237,top+196,742);
      for(const u of [24,999])for(const v of [37,218]){
        g.beginPath();g.arc(u,top+v,6,0,PI*2);g.fill();
      }
    });
    for(let i=0;i<2200;i++){
      g.fillStyle='rgba(43,30,14,.25)';g.fillRect(random()*w,random()*h,1+random()*3,1+random()*8);
    }
  });
  MAT.direction=new THREE.MeshBasicMaterial({map:direction,vertexColors:true});
  function portals(){
    for(const d of doors)for(const side of [-1,1]){
      const v=d.mesh.userData.vert,nx=v?side:0,nz=v?0:side;
      const F=frameAt(d.cx+nx*.5,d.cz+nz*.5,Math.atan2(nx,nz));
      const next=roomAt(d.cx-nx,d.cz-nz),w=2.08;
      lbox('metal',F,0,2.567,.117,w+.06,.35,.075,'#393e40');
      const g=plane(w,.318),uv=g.attributes.uv;
      for(let i=0;i<uv.count;i++)uv.setY(i,(3-next+.04+uv.getY(i)*.92)/4);
      lput('direction',g,F,0,2.567,.156,'#c1c6c6');
      for(const s of [-1,1]){
        lbox('metal',F,s*.83,2.72,.106,.038,.196,.045,'#374143');
        lbox('metal',F,1.584*s,1.32,.105,.045,2.62,.044,'#838686');
        lbox('metal',F,1.57*s,.25,.094,.205,.5,.035,'#353c3e');
        lbox('metal',F,s*1.15,2.635,.096,.1,.065,.085,'#3a4144');
        lbox('lamp',F,s*1.15,2.636,.143,.066,.03,.01,'#fcac62');
      }
    }
  }

  MAT.spill=new THREE.MeshBasicMaterial({map:glowTex,vertexColors:true,transparent:true,
    depthWrite:false,opacity:.47,side:THREE.DoubleSide,blending:THREE.AdditiveBlending});
  function caged(F,zone){
    const steel='#454844';
    lbox('metal',F,0,2.201,.068,.204,.376,.12,steel);
    lput('lamp',new THREE.CylinderGeometry(.076,.076,.257,10),F,0,2.2,.149,
      zone===1?'#ceffff':'#ffe8b8');
    for(const s of [-1,1])lput('metal',new THREE.CylinderGeometry(.098,.094,.059,10),
      F,0,2.2+s*.15,.148,steel);
    for(const s of [-1,0,1])lput('metal',new THREE.TorusGeometry(.095,.009,4,12),
      F,0,2.2+s*.086,.148,'#2c2f2c',{rx:PI/2});
    for(let j=0;j<4;j++){
      const a=(j-1.5)*PI/3;
      lbox('metal',F,Math.sin(a)*.095,2.2,.149+Math.cos(a)*.095,.012,.298,.012,'#2c2f2c');
    }
    lbox('metal',F,0,2.6,.042,.038,.45,.041,steel);
    lput('spill',plane(.865,.864),F,0,2.2,.262,zone===1?'#668a82':'#bc7441');
  }

  // Carved plinth relics and votives are part of the static art batch.
  const verdigris=canvasTex(256,128,(g,w,h)=>{
    const patina=rng32(577);
    const gradient=g.createLinearGradient(0,0,0,h);
    gradient.addColorStop(0,'#c4efe0');gradient.addColorStop(.43,'#419484');
    gradient.addColorStop(.7,'#28483f');gradient.addColorStop(1,'#182921');
    g.fillStyle=gradient;g.fillRect(0,0,w,h);
    for(let i=0;i<2700;i++){
      g.fillStyle=patina()<.7?'rgba(33,61,42,.24)':'rgba(158,199,172,.32)';
      g.fillRect(patina()*w,patina()*h,1+patina()*5,.5+patina()*2);
    }
  });
  MAT.orb=new THREE.MeshStandardMaterial({map:verdigris,roughness:.245,metalness:.17,
    emissiveMap:verdigris,emissive:0x224d4e,bumpMap:heightFromPaint(verdigris),bumpScale:.0025});
  function relic(p){
    put('orb',new THREE.SphereGeometry(.17,16,14),p.x,1.325,p.z,'#ffffff');
    for(const y of [1.139,1.18])put('metal',new THREE.CylinderGeometry(.125,.139,.042,12),p.x,y,p.z,'#967339');
    for(const a of [-.78,.58])put('metal',new THREE.TorusGeometry(.191,.009,4,24),
      p.x,1.329,p.z,'#b28c53',{rx:a,ry:.61});
    put('metal',new THREE.CylinderGeometry(.02,.02,.044,8),p.x,1.518,p.z,'#b4a15c');
  }
  const flame=canvasTex(128,128,(g,w,h)=>{
    const peaks=rng32(1009);
    for(let i=0;i<87;i++){
      const x=18+peaks()*(w-36),y=105+peaks()*15;
      const dx=peaks()*28-14,dy=(20+peaks()*88)*(1-Math.abs(x-64)/89);
      const gr=g.createLinearGradient(x,y,x+dx,y-dy);
      gr.addColorStop(0,'rgba(255,227,118,.7)');gr.addColorStop(.45,'rgba(255,114,28,.25)');
      gr.addColorStop(1,'rgba(222,61,21,0)');
      g.fillStyle=gr;g.beginPath();g.moveTo(x-11,y);
      g.quadraticCurveTo(x-12,y-dy*.62,x+dx,y-dy);
      g.quadraticCurveTo(x+8,y-dy*.53,x+10,y);g.fill();
    }
  });
  MAT.votive=new THREE.MeshBasicMaterial({map:flame,side:THREE.DoubleSide,
    transparent:true,depthWrite:false,blending:THREE.AdditiveBlending});
  function votive(x,z){
    for(const ry of [0,PI/2]){
      put('votive',plane(.696,.57),x,1.534,z,'#ffffff',{ry});
      put('spill',plane(1.93,1.86),x,1.508,z,'#de6619',{ry});
    }
    for(const y of [1.206,1.322])put('metal',new THREE.TorusGeometry(y===1.206?.247:.289,.017,5,16),
      x,y,z,'#a98451',{rx:PI/2});
  }
  function fixture(x,z,zone){
    const F=frameAt(x,z,zone===0?0:PI/2),y=zone===1?3.094:zone===0?2.963:2.74;
    for(const s of [-1,1]){
      if(zone!==1)lbox('metal',F,s*.64,(y+3.2)*.5,0,.024,3.2-y,.024,'#3c4040');
      lbox('metal',F,s*.766,y-.05,0,.035,.142,.395,'#555b5b');
      lbox('metal',F,0,y-.04,s*.181,1.55,.113,.021,'#747d78',{rx:s*.34});
      lput('lamp',new THREE.CylinderGeometry(.026,.026,1.48,8),F,0,y-.065,s*.083,
        zone===2?'#ffd48e':zone===0?'#fffcf4':'#dafffa',{rz:PI/2});
    }
    if(zone===0)for(const e of [-1,1]){
      // Folded reflector and service clips along the edge of the diffuser.
      lbox('metal',F,0,y-.098,e*.198,1.535,.018,.023,'#879389');
      for(const u of [-.541,.541])lbox('metal',F,u,y-.046,e*.196,.026,.102,.034,'#494f4d',{rx:e*.34});
      lput('spill',plane(3.34,1.21),F,0,y-.093,e*.224,'#b2aca0');
    }
    lput('spill',plane(2.82,1.3),F,0,y-.115,0,zone===2?'#be5f1a':'#70aba8',{rx:PI/2});
    lbox('metal',F,0,y,0,1.55,.048,.33,'#99a09d');
    lbox('lamp',F,0,y-.028,0,1.5,.006,.32,zone===2?'#b16d38':zone===0?'#cbc7b3':'#829fa1');
  }
  function services(zone,offset,span,height){
    const [x0,z0,x1,z1]=ROOM_RECTS[zone];
    const F=zone===0?frameAt(offset,(z0+z1)/2,PI/2):frameAt((x0+x1)/2,offset,0);
    for(const e of [-1,1]){
      const r=e<0?.092:.057;
      // Repeat the aged enamel by actual pipe length. One half of the shared
      // atlas per pipe keeps the axial seam away from the viewing side.
      const pipe=new THREE.CylinderGeometry(r,r,span,12),uv=pipe.attributes.uv;
      for(let j=0;j<uv.count;j++)uv.setXY(j,.255+e*.25+.48*uv.getX(j),uv.getY(j)*span*.71);
      lput('hatch',pipe,F,0,height,e*.115,e<0?'#86908a':'#b45534',{rz:PI/2});
      for(let u=-span/2+.73;u<span/2;u+=2.62){
        lput('metal',new THREE.CylinderGeometry(r+.012,r+.012,.065,10),F,u,height,e*.115,'#393f41',{rz:PI/2});
        if(e>0)continue;
        lbox('metal',F,u,height-.109,0,.048,.034,.54,'#454746');
        for(const side of [-1,1])lbox('metal',F,u,(height+3.09)/2,side*.23,.018,3.31-height,.018,'#474746');
      }
      // Paired flanges, compressed gasket and through-bolts at pipe joins.
      if(e>0)continue;
      const flange=new THREE.CylinderGeometry(r*1.35,r*1.35,.031,10);
      for(let u=-span/2+1.06;u<span/2;u+=5.24){
        for(const s of [-1,1])lput('metal',flange,F,u+s*.023,height,e*.115,'#797361',{rz:PI/2});
        for(let j=0;j<4;j++){
          const a=j*PI/2+PI/4;
          lbox('metal',F,u,height+Math.cos(a)*r*1.17,e*.115+Math.sin(a)*r*1.17,.104,.017,.017,'#9c8b72');
        }
      }
    }
    // Each cable span rests on the same steel crossbars as the pipes.
    const pts=[],point=(u,drop)=>V3(F.x+u*F.c+.194*F.s,height-.077-drop,F.z-u*F.s+.194*F.c);
    let prev=-span/2;
    pts.push(point(prev,0));
    while(prev<span/2){
      const end=Math.min(prev+(prev===-span/2?.73:2.62),span/2);
      const sag=(end-prev)*(.038+.026*Math.cos(end));
      pts.push(point((prev+end)/2,sag),point(end,0));
      prev=end;
    }
    put('plain',new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts),span*3,.016,5,false),0,0,0,'#16181b');
  }
  function cabinets(){
    for(const m of machines){
      const p=m.g.position,F=frameAt(p.x,p.z,m.g.rotation.y);
      lbox('metal',F,0,.072,0,.932,.14,.733,'#232525');
      lbox('metal',F,0,2.077,0,.931,.083,.734,'#626365');
      for(const side of [-1,1]){
        lbox('metal',F,side*.413,1.07,.352,.048,1.97,.049,'#848584');
        lbox('metal',F,side*.388,1.35,.368,.035,.974,.042,'#263034');
      }
      for(const y of [.88,1.82])lbox('metal',F,0,y,.368,.784,.034,.042,'#394045');
      lbox('plain',F,0,.536,.358,.612,.311,.019,'#15181b');
      for(let j=0;j<6;j++)lbox('metal',F,0,.41+.046*j,.376,.576,.02,.024,'#414445',{rx:.45});
      lbox('metal',F,.245,.776,.37,.136,.126,.057,'#707372');
      lbox('plain',F,.245,.782,.402,.068,.017,.012,'#15171b');
      lbox('metal',F,-.162,.792,.365,.298,.067,.034,'#202325');
      lbox('lamp',F,-.162,.796,.385,.247,.017,.007,m.p.color);
    }
  }
  // Narrow longitudinal vaults between the existing crypt ribs, entirely
  // overhead. Keep their profile above the door lintels and gameplay space.
  function aboveGate(x,z){
    return doors.some(d=>!d.mesh.userData.vert&&Math.abs(d.cz-z)<.8&&
      Math.abs(d.cx-x)<d.cells.length*.5);
  }
  function vaults(){
    for(let bay=0;bay<4;bay++){
      const x0=2.4+2.8*bay;
      for(let j=0;j<12;j++){
        const a0=j/12*PI,a1=(j+1)/12*PI;
        const x=x0+1.4*(1-Math.cos(a0)),y=2.8+Math.sin(a0)*.365;
        const dx=1.4*(Math.cos(a0)-Math.cos(a1)),dy=.365*(Math.sin(a1)-Math.sin(a0));
        box('stone',Math.hypot(dx,dy)+.007,.115,11,x+dx/2,y+dy/2,6.5,
          j===0||j===11?'#92866f':'#837969',{rz:Math.atan2(dy,dx),tu:1.8});
      }
    }
    // Keep the dropped rib and end bracket clear of the intake sign.
    for(const x of [2.4,5.2,8,10.8,13.6]){
      const recessed=aboveGate(x,12);
      box('stone',.26,.166,recessed?10.29:11,x,2.788,recessed?6.145:6.5,'#736655',{tu:1.45});
      for(const z of recessed?[1.3]:[1.3,11.7])box('stone',.6,.144,.58,x,2.533,z,'#a49a85',{tu:1.4});
    }
    for(const x of [5.5,9.5])votive(x,4.5);
  }

  // Painted routes, worn concrete edges, drains and contact shadows. Bake on
  // one world-space sheet per run of the map builder, never per frame.
  const groundSheet=canvasTex(1024,1024,(g,w,h)=>{
    const S=w/36;
    g.scale(S,S);
    function pool(x,z,rx,rz,color,strength){
      g.save();g.translate(x,z);g.scale(rx,rz);g.globalAlpha=strength;
      const gr=g.createRadialGradient(0,0,0,0,0,1);
      gr.addColorStop(0,color);gr.addColorStop(1,'transparent');
      g.fillStyle=gr;g.fillRect(-1,-1,2,2);g.restore();
    }
    for(const d of doors){
      g.save();g.translate(d.cx,d.cz);if(d.mesh.userData.vert)g.rotate(PI/2);
      for(const side of [-1,1]){
        const towardX=d.mesh.userData.vert?-side:0,towardZ=d.mesh.userData.vert?0:side;
        const zone=roomAt(d.cx+towardX,d.cz+towardZ);
        if(zone===3)continue;
        g.save();g.scale(1,side);
        const edge=zone===1?'#e7eadf':'#e2af49';
        g.globalAlpha=.69;g.fillStyle=edge;
        g.fillRect(-1.48,.73,2.96,.066);
        for(const e of [-1,1])g.fillRect(1.37*e,1.03,.055,2.22);
        g.fillStyle='#251e13';g.fillRect(-1.47,.855,2.94,.195);
        g.fillStyle=edge;
        for(let i=0;i<12;i++){
          g.save();g.translate(-1.3+i*.238,.855);g.transform(1,0,-.73,1,0,0);
          g.fillRect(0,0,.114,.195);g.restore();
        }
        g.restore();
      }
      g.restore();
    }
    g.globalAlpha=.54;
    g.lineWidth=.073;g.strokeStyle='#ddbd6e';
    g.strokeRect(17.7,2.42,14.85,10.22);
    g.strokeStyle='#9a734d';
    for(const r of [1.73,1.88,2.92]){
      g.beginPath();g.arc(7.5,6.58,r,0,2*PI);g.stroke();
    }
    g.fillStyle='#ad8859';
    for(let j=0;j<48;j++){
      g.save();g.translate(7.5,6.58);g.rotate(j*PI/24);
      g.fillRect(-.03,2.72,.06,j%4?.09:.42);g.restore();
    }
    g.globalCompositeOperation='destination-out';g.fillStyle='#000';
    for(let j=0;j<6800;j++){
      g.globalAlpha=random()*.87;g.fillRect(35*random(),28*random(),random()*.32,random()*.24);
    }
    g.globalCompositeOperation='source-over';g.globalAlpha=1;
    for(const [x0,z0,x1,z1] of ROOM_RECTS){
      for(let i=0;i<64;i++){
        const x=x0+random()*(x1-x0),z=z0+random()*(z1-z0);
        pool(x,z,.41+random()*1.7,.75+random()*1.6,'#111415',.085+random()*.15);
      }
      for(let j=0;j<145;j++){
        const u=random(),x=j%2?x0+u*(x1-x0):j%4?x0:x1,z=j%2?j%4===1?z0:z1:z0+u*(z1-z0);
        pool(x,z,.2+random()*.81,.23+random()*.91,'#130f09',.27);
      }
    }
    for(const p of PROPS){
      const bench=p.k==='bench';
      pool(p.x,p.z,bench?.66:.85,bench?1.6:.9,'#0e0a05',.74);
      if(!bench)continue;
      // Rubber from a stopped cart in the bay. Both broken tracks return
      // to the actual caster coordinates and stay outside the gate marks.
      for(const e of [-1,1]){
        pool(p.x,p.z+e*.8,.48,.32,'#0a0705',.87);
        for(const s of [-1,1])pool(p.x+s*.266,p.z+e*.74,.109,.129,'#080603',.98);
        g.save();g.strokeStyle='#241e17';g.lineWidth=.044;g.globalAlpha=.36;
        g.setLineDash([.52,.018,.21,.08,.072,.031]);
        g.beginPath();g.moveTo(p.x+e*.266,p.z+.74);
        g.bezierCurveTo(p.x+e*.266,p.z+1.57,p.x+.54+e*.266,p.z+2.05,p.x+1.82,p.z+2.54-e*.266);
        g.stroke();g.restore();
      }
    }
    // The condensation line follows the risers to a drain near the wall.
    for(const [x,z] of [[9.88,13.69],[5.07,13.51],[11.54,13.11]]){
      pool(x,z,.49,.87,'#1c1810',.29);
      pool(x+.08,z+.42,.28,.49,'#29210f',.29);
    }
    for(const m of machines)pool(m.g.position.x,m.g.position.z,.91,.9,'#080e10',.94);
  });
  MAT.ground=new THREE.MeshBasicMaterial({map:groundSheet,transparent:true,depthWrite:false});
  function ground(){
    put('ground',plane(36,36),18,.0018,18,'#ffffff',{rx:-PI/2});
  }
  // Enamel plates and factory markings. High contrast is concentrated at the
  // two operational controls, leaving the walls around interactables quiet.
  MAT.plates=new THREE.MeshStandardMaterial({roughness:.64,emissive:0x202326,map:canvasTex(1024,1024,(g,w,h)=>{
    const panels=[
      ['#26504c','01','INTAKE','REGISTRATION    /    NIGHT SHIFT'],
      ['#1a424e','02','BIOHAZARD','NEGATIVE PRESSURE    /    ISOLATION'],
      ['#953d25','03','DANGER','HIGH VOLTAGE    /    ISOLATOR  05'],
      ['#4a473e','05','QUARANTINE','OUTER PERIMETER    /    KEEP CLEAR']
    ];
    for(let i=0;i<panels.length;i++){
      const [color,id,label,note]=panels[i];g.save();g.translate(0,i*256);
      g.fillStyle='#252925';g.fillRect(0,0,w,256);g.fillStyle='#c7c4af';g.fillRect(10,10,w-20,236);
      g.fillStyle=color;g.fillRect(20,20,212,216);g.font='900 106px sans-serif';g.fillText(label,250,137,733);
      g.fillRect(251,153,734,5);g.font='bold 40px monospace';g.fillText(note,252,212,725);
      g.fillStyle='#d2d2c4';g.font='900 155px sans-serif';g.fillText(id,34,185,178);
      for(let j=0;j<1300;j++){
        g.fillStyle=random()>.25?'rgba(19,17,14,.28)':'rgba(172,124,82,.53)';
        g.fillRect(random()*1024,random()*256,random()*8+.5,random()*3+.6);
      }
      g.restore();
    }
  })});
  function plate(F,u,y,w,width,index){
    const g=plane(width,width*.272),uv=g.attributes.uv;
    for(let i=0;i<4;i++)uv.setY(i,(3-index+.012+uv.getY(i)*.976)*.25);
    lbox('metal',F,u,y,w-.02,width+.03,width*.272+.035,.036,'#353a3b');
    lput('plates',g,F,u,y,w,'#ffffff');
  }
  function intake(){
    // Recessed staff hatch and roller shutter. The ledge is shallower than
    // the collision radius so the queue and the gate stay fully walkable.
    const F=frameAt(15,23.64,-PI/2);
    lbox('plain',F,0,1.63,.061,2.33,1.08,.085,'#181a19');
    for(const s of [-1,1]){
      lbox('metal',F,1.163*s,1.625,.076,.116,1.23,.114,'#505853');
      lbox('metal',F,s*.87,1.004,.08,.065,.23,.082,'#2d3431');
    }
    for(let i=0;i<16;i++){
      lbox('metal',F,0,2.09-.051*i,.118,2.245,.047,.03,i%4?'#bcc3b7':'#899487',{rx:.086});
    }
    lbox('metal',F,0,1.284,.13,2.23,.052,.04,'#363a35');
    lbox('wood',F,0,1.113,.122,2.49,.082,.245,'#6f4e35');
    lbox('metal',F,0,1.122,.246,2.5,.028,.007,'#785c3f');
    plate(F,0,2.424,.156,1.91,0);
    lbox('lamp',F,0,1.252,.14,2.02,.016,.009,'#ce915c');
    lput('spill',plane(2.36,.36),F,0,1.217,.159,'#da6731');
    lbox('metal',F,0,2.122,.153,2.37,.068,.08,'#859081');
    lbox('lamp',F,0,2.087,.163,1.76,.009,.047,'#bbe5e7');
    lput('spill',plane(2.65,1),F,0,2.03,.189,'#628b93');
    for(let i=0;i<6;i++){
      lbox('plain',F,-.68+random()*.14,1.158+i*.004,.151,.198,.003,.14,'#c6bd98',{ry:.4*(random()-.5)});
    }
    caged(frameAt(5.19,13,0),0);
    for(const x of [1.97,5.15]){
      const bank=frameAt(x,13,0);
      for(const u of [-.236,.236]){
        lbox('metal',bank,u,.964,.092,.475,1.928,.181,'#232d2c');
        enamelPanel(bank,u,.997,.185,.454,1.805,'#667b68');
        for(let j=0;j<4;j++)lbox('plain',bank,u,1.733-j*.052,.199,.27,.022,.008,'#212824');
        lbox('metal',bank,u-.156,1.047,.214,.042,.163,.042,'#a8a489');
        lbox('plain',bank,u,1.517,.201,.148,.069,.007,'#a6a190');
      }
    }
    // The shift that sealed the bank left a copy of the isolation order.
    lput('form',paper(.283,.367,1),frameAt(1.97,13,0),.194,1.269,.221,'#ffffff',{rz:-.071});
    lbox('plain',frameAt(1.97,13,0),.201,1.444,.226,.119,.042,.005,'#ae9567',{rz:.047});
    fireStation();
    // A heel-proof drain, flush with the tile and under the supply line.
    const drain=frameAt(9.88,13.69,0);
    lbox('metal',drain,0,.001,0,.425,.008,.291,'#757565');
    lbox('plain',drain,0,.005,0,.377,.003,.244,'#171810');
    for(let i=-5;i<=5;i++)lbox('metal',drain,i*.034,.006,0,.018,.005,.245,'#796d56');
    plate(frameAt(1,25.49,PI/2),0,1.84,.06,1.62,3);
  }
  function fireStation(){
    // The seeded intake module has one existing bottle at the right of the
    // transfer doors. Mount its bracket, hose, tag and gauge on the same face.
    const F=frameAt(11.5,13,0);
    lbox('concrete',F,0,.997,.027,.375,1.054,.043,'#a19279',{tu:.76});
    lbox('metal',F,0,.586,.126,.202,.028,.179,'#544f44');
    lbox('metal',F,0,1.156,.089,.099,.051,.148,'#54514a');
    lput('metal',new THREE.CylinderGeometry(.024,.079,.039,12),F,0,1.112,.13,'#ae3622');
    bentTube(F,[[-.01,1.154,.135],[-.123,1.15,.146],[-.141,1.009,.163],[-.11,.907,.158],[-.112,.798,.142]],.014,'#262720');
    lput('metal',new THREE.CylinderGeometry(.016,.029,.09,8),F,-.114,.764,.142,'#383c37');
    lput('metal',new THREE.CylinderGeometry(.032,.032,.046,10),F,0,1.13,.179,'#917d5a',{rx:PI/2});
    lput('plain',new THREE.CircleGeometry(.026,12),F,0,1.13,.205,'#e0d2ab');
    lbox('plain',F,0,1.134,.207,.003,.03,.003,'#692c21',{rz:-.76});
    lput('form',paper(.087,.133,3),F,0,.861,.212,'#ffffff');
    lbox('plain',F,0,1.36,.057,.165,.211,.017,'#953620');
    lbox('plain',F,0,1.367,.069,.023,.131,.008,'#e5d9ba');
    for(const s of [-1,1])lbox('plain',F,s*.023,1.325,.069,.024,.077,.008,'#e5d9ba',{rz:-s*.79});
    const pier=frameAt(12.5,13,0);
    lbox('metal',pier,0,.112,.086,.533,.224,.17,'#545149',{ao:true});
    lput('flake',plane(.48,.932),pier,0,.65,.142,'#ffffff');
    lput('runoff',plane(.48,1.25),pier,0,2.307,.142,'#ffffff');
  }

  function wards(){
    // Wall-mounted sterilizers, card holders and recessed inspection ports.
    // Banks alternate widths near the doors. Nothing crosses a barricade.
    for(const [x,z,n,ry] of [[24.59,15,2,0],[29.45,15,1,0],[22.72,25,2,PI],[34,16.29,1,-PI/2]]){
      const F=frameAt(x,z,ry);
      for(let i=0;i<n;i++){
        const u=(i-(n-1)/2)*.96;
        lbox('metal',F,u,1.26,.056,.963,1.894,.103,'#323d3b');
        for(let j=0;j<3;j++){
          const y=.64+j*.616;
          lbox('metal',F,u,y,.122,.912,.57,.036,'#9ba6a1');
          lbox('metal',F,u+.313,y,.153,.064,.356,.036,'#48575a');
          lbox('metal',F,u+.313,y,.184,.037,.238,.037,'#b3b9ad');
          lbox('plain',F,u-.203,y+.132,.151,.274,.104,.018,'#293235');
          lbox('plain',F,u-.203,y+.132,.162,.21,.075,.004,random()<.2?'#8b3929':'#babad0');
          lbox('lamp',F,u-.354,y-.145,.163,.032,.013,.006,j===1?'#f59349':'#56bfb0');
          for(const s of [-1,1])lbox('metal',F,u-.444,y+s*.17,.13,.052,.116,.047,'#515d60');
        }
      }
      if(n===2)plate(F,0,2.432,.108,1.456,1);
    }
    // Intake and exhaust registers occupy the previously blank light panels.
    for(let i=0;i<6;i++){
      const F=frameAt(17.5+3*i,i%2?22.5:17.5,PI/2);
      lbox('plain',F,0,3.122,0,1.14,.011,.343,'#222c2c');
      for(let j=0;j<10;j++)lbox('metal',F,j*.113-.51,3.1,0,.062,.026,.354,'#7d8a89',{rz:.34});
    }
  }
  function exhaust(F,r){
    const y=1.48;
    lbox('metal',F,0,y,.068,r*2.14,r*2.14,.119,'#5f6764');
    lput('plain',new THREE.CircleGeometry(r,28),F,0,y,.13,'#101313');
    lput('metal',new THREE.TorusGeometry(r,.035,5,32),F,0,y,.14,'#7b827f');
    for(let i=0;i<8;i++){
      const a=i*PI/4;
      lbox('metal',F,.54*r*Math.cos(a),y+.54*r*Math.sin(a),.147,.66*r,.265*r,.023,
        i%3?'#555b57':'#625d4e',{rz:a-.48});
    }
    lput('metal',new THREE.CylinderGeometry(.13,.13,.043,14),F,0,y,.16,'#7f8782',{rx:PI/2});
    for(let j=1;j<=4;j++)lput('metal',new THREE.TorusGeometry(j*r/5,.011,3,28),F,0,y,.19,'#31393a');
    for(let j=0;j<4;j++)lbox('metal',F,0,y,.198,2*r,.022,.014,'#303436',{rz:PI*j/4});
    for(const a of [-1,1])for(const b of [-1,1])
      lput('metal',new THREE.CylinderGeometry(.033,.033,.032,6),F,a*r*.927,y+b*r*.927,.139,'#343839',{rx:PI/2});
  }
  function plant(){
    exhaust(frameAt(16,2.68,PI/2),.69);exhaust(frameAt(24.54,14,PI),.87);
    exhaust(frameAt(34,4.23,-PI/2),.737);
    const F=frameAt(16,4.5,PI/2);
    plate(F,0,2.392,.176,1.41,2);
    for(const u of [-.46,.46]){
      lput('metal',new THREE.CylinderGeometry(.045,.045,2.64,7),F,u,1.32,.108,'#72746c');
      for(const y of [.37,1.27,2.22])lbox('metal',F,u,y,.109,.148,.048,.119,'#363730');
    }
    lbox('metal',F,0,.739,.106,.748,.256,.143,'#343b39');
    for(let i=0;i<6;i++){
      const u=-.3+i*.12;
      lbox('plain',F,u,.737,.184,.078,.197,.028,'#212528');
      lbox('lamp',F,u,.799,.203,.046,.018,.006,i%3?'#e18d35':'#b23e17');
    }
    // Bundled electrical feeds continue into the service chase.
    for(const x of [18,28]){
      const bank=frameAt(x,14,PI);
      for(let i=0;i<4;i++){
        const u=(i-1.5)*.253;
        lbox('metal',bank,u,1.717,.102,.23,.86,.157,'#69706b');
        for(const y of [.627,2.47])lput('metal',new THREE.CylinderGeometry(.036,.036,y<1?1.33:.68,8),
          bank,u,y,.07,'#67645a');
        lbox('plain',bank,u,1.824,.191,.138,.215,.021,'#222928');
        lbox('lamp',bank,u,1.91,.208,.09,.026,.016,i===1?'#ac4424':'#d3963b');
      }
    }
  }
  // Grime runs down from the sill and accumulates in the bottom corners.
  // A short, non-repeating gradient prevents rectangular decal outlines.
  const runoff=canvasTex(512,256,(g,w,h)=>{
    const rust=rng32(370);
    for(let i=0;i<69;i++){
      const x=rust()*w,length=h*(.074+rust()**3*.882),r=5+39*rust();
      g.save();g.translate(x,0);g.scale(r,length);
      const fall=g.createRadialGradient(0,0,0,0,0,1);
      fall.addColorStop(0,'rgba(71,40,17,.41)');fall.addColorStop(1,'transparent');
      g.fillStyle=fall;g.fillRect(-1,0,2,1);g.restore();
    }
    for(let i=0;i<650;i++){
      const x=random()*w,len=(.16+.84*random())*h;
      const gradient=g.createLinearGradient(0,0,0,len);
      gradient.addColorStop(0,'rgba(20,16,10,.25)');gradient.addColorStop(1,'transparent');
      g.fillStyle=gradient;g.fillRect(x,0,random()*(i%3?1.9:18),len);
    }
  });
  MAT.runoff=new THREE.MeshBasicMaterial({map:runoff,transparent:true,depthWrite:false,opacity:.43});
  function decay(){
    // Keep the original drum facets and paint. The rust begins at the
    // rolled bottom lip, with drips from the two compression rings.
    const base=new THREE.CylinderGeometry(.362,.362,.354,16,1,true);
    const stripe=new THREE.CylinderGeometry(.363,.363,.024,16,1,true);
    for(const p of PROPS){
      if(p.k!=='barrel_big'||roomAt(p.x,p.z)===3)continue;
      const turn={ry:p.ry};
      put('flake',base,p.x,.198,p.z,'#ffffff',turn);
      put('runoff',base,p.x,.563,p.z,'#ffffff',turn);
      put('runoff',base,p.x,.902,p.z,'#ffffff',turn);
      put('hatch',stripe,p.x,.796,p.z,'#b8a274',turn);
    }
    for(const w of windows){
      const F=frameAt(w.cx+w.inx*.5,w.cz+w.inz*.5,Math.atan2(w.inx,w.inz));
      lput('runoff',plane(2.19,.748+random()*.115),F,0,.522,.007,'#ffffff');
      for(const s of [-1,1]){
        lbox('metal',F,1.073*s,1.605,.098,.104,1.28,.059,'#47413b');
        for(let i=0;i<4;i++){
          lput('metal',new THREE.CylinderGeometry(.022,.022,.024,6),F,1.072*s,1.119+i*.319,.133,'#949083',{rx:PI/2});
        }
      }
    }
    for(const L of roomLights){
      const F=frameAt(L.x,L.z,Math.atan2(L.nx,L.nz));
      lput('runoff',plane(.294,.741),F,0,1.746,.007,'#ffffff');
    }
    // Local leaks below the ceiling service penetrations, broken up at the
    // mortar line. Keep precipitation inside the bays beside the door.
    for(const z of [13,27])for(const x of [5.19,9.85]){
      const F=frameAt(x,z,z===13?0:PI);
      // The rear wall opens to barricades. Stop at the lintel on that side.
      const length=z===13?1.79:.484;
      lput('runoff',plane(.74,length),F,0,2.817-length/2,.006,'#ffffff');
      if(z===13)lput('runoff',plane(.29,.841),F,-.109,2.421,.009,'#ffffff');
    }
  }
  // Tide marks above the skirting. A broad moisture field sinks from each
  // bay's corners. Only the broken evaporation front carries light minerals.
  const flake=canvasTex(512,256,(g,w,h)=>{
    const stain=rng32(981),field=Float32Array.from({length:130*66},stain);
    const layer=(x,y)=>{
      const i=(x|0)+(y|0)*130,u=x%1,v=y%1;
      return ((1-u)*field[i]+u*field[i+1])*(1-v)+((1-u)*field[i+130]+u*field[i+131])*v;
    };
    const img=g.createImageData(w,h),data=img.data;
    for(let x=0;x<w;x++){
      const rise=.24*layer(x/83,0)+.23*layer(x/27,27)+.1*layer(x/7,46);
      for(let y=0;y<h;y++){
        const i=(x+y*w)*4,pore=layer(x/4,y/4),grain=stain();
        const wet=.58*layer(x/52,y/41)+.26*layer(x/17,y/9)+.16*pore;
        const edge=rise+wet*.69+.096*grain+.85*y/h-1.1;
        const mineral=(edge>0&&edge<.057&&wet>.49)||(pore>.75&&wet>.62);
        data[i]=mineral?154:33;data[i+1]=mineral?133:26;data[i+2]=mineral?94:17;
        data[i+3]=Math.min(1,x/31,(w-x-1)/31,y/32)*(mineral?Math.min(133,edge*3400):Math.min(184,edge*420))*(.64+.36*grain);
      }
    }
    g.putImageData(img,0,0);
    for(let i=0;i<124;i++){
      const x=14+stain()*(w-30),y=h*.94-stain()**2*94;
      g.fillStyle=i%5?'rgba(98,74,45,.28)':'rgba(167,145,112,.4)';
      g.fillRect(x,y,stain()*3+.6,stain()*2+1);
      g.fillStyle='rgba(15,12,8,.21)';g.fillRect(x,y+3,stain()*1.8,h-y);
    }
  });
  MAT.flake=new THREE.MeshBasicMaterial({map:flake,transparent:true,opacity:.71,depthWrite:false});
  function skirting(){
    for(const [x0,z0,x1,z1] of ROOM_RECTS){
      for(const side of [-1,1]){
        for(let axis=0;axis<2;axis++){
          const F=axis===0?frameAt(side===1?x0:x1,(z0+z1)/2,side*PI/2):
            frameAt((x0+x1)/2,side===1?z0:z1,side===1?0:PI);
          const n=axis===0?z1-z0:x1-x0;
          for(let i=0;i<n;i+=2){
            const u=i-n/2+1;
            const x=F.x+F.c*u,z=F.z-F.s*u;
            if(doors.some(d=>Math.abs(x-d.cx)<(d.mesh.userData.vert?.72:2.51)&&
              Math.abs(z-d.cz)<(d.mesh.userData.vert?2.51:.72)))continue;
            const h=.61+.68*random(),patch=plane(2,h),uv=patch.attributes.uv;
            if((i+side)%4===1)for(let k=0;k<uv.count;k++)uv.setX(k,1-uv.getX(k));
            lput('flake',patch,F,u,.103+h/2,.005,'#ffffff');
          }
        }
      }
    }
  }
  // One batch for all printed stock. A missing patient on the transfer
  // slips, a matching quarantine notice on the lockers, and the last
  // inspection of the extinguisher. There are no new interactive surfaces.
  MAT.form=new THREE.MeshStandardMaterial({map:canvasTex(512,512,(g,w,h)=>{
    const rand=rng32(7402);
    for(let i=0;i<4;i++){
      g.save();g.translate((i%2)*256,(i>>1)*256);
      g.fillStyle=['#b3ac97','#c9ba9a','#afab95','#c9b793'][i];g.fillRect(0,0,256,256);
      g.fillStyle=['#354847','#883c24','#40524f','#a22e19'][i];g.fillRect(10,11,236,36);
      g.textAlign='left';g.fillStyle='#ded4b8';g.font='bold 22px sans-serif';
      g.fillText(['TRANSFER    /    05','ISOLATION   04','INTAKE   /   PM','INSPECTED'][i],17,36,216);
      g.font='bold 13px monospace';g.fillStyle='#382e20';
      g.fillText(['V-170    /    NIGHT SHIFT','ACCESS SUSPENDED','PATIENT RECORD','FIRE SERVICE'][i],12,68,228);
      for(let j=0;j<11;j++){
        const y=83+14*j;
        g.fillStyle='rgba(57,42,25,.5)';g.fillRect(12,y,232,1.5);
        g.fillRect(12,y+4,21+rand()*33,4);
        if(rand()<.71)g.fillRect(73,y+4,24+rand()*86,3);
      }
      g.fillRect(66,82,1.9,154);
      if(i===1){
        g.fillStyle='#cdbb97';g.fillRect(17,86,222,91);
        g.fillStyle='#83341e';g.font='900 56px sans-serif';g.fillText('SEALED',18,148,215);
      }
      if(i<2){
        g.translate(169,197);g.rotate(-.157);
        g.lineWidth=4;g.strokeStyle=g.fillStyle='#883e25';g.strokeRect(-57,-13,114,27);
        g.font='bold 17px monospace';g.fillText(i?'NIGHT 04':'MISSING',-45,6);
      }
      g.restore();
    }
    for(let j=0;j<4900;j++){
      g.fillStyle=j%2?'rgba(67,41,13,.17)':'rgba(220,208,181,.14)';
      g.fillRect(rand()*w,rand()*h,1+3*rand(),1+3*rand());
    }
    for(const x of [128,384]){
      g.fillStyle='rgba(60,39,14,.1)';g.fillRect(x-124,0,122,h);
      g.fillStyle='rgba(232,211,171,.25)';g.fillRect(x,0,3,h);
    }
  }),roughness:.88,side:THREE.DoubleSide});
  function paper(width,height,index,loose=false){
    const g=plane(width,height,loose?2:1,loose?2:1),{uv,position}=g.attributes;
    const curl=loose?.016+.016*random():0,ridge=loose?.003+.007*random():0;
    for(let j=0;j<uv.count;j++){
      const u=uv.getX(j),v=uv.getY(j);
      uv.setXY(j,(index%2+.006+u*.988)*.5,(1-(index>>1)+.006+v*.988)*.5);
      if(loose)position.setZ(j,ridge*(1-Math.abs(2*u-1))+curl*Math.pow(Math.abs(v-u),6));
    }
    if(loose)g.computeVertexNormals();
    return g;
  }
  function debris(){
    const forms=[paper(.208,.284,0,true),paper(.184,.244,2,true)];
    const rock=new THREE.IcosahedronGeometry(.04,0);
    for(const [x,z] of [[4.8,17.2],[10.4,13.6],[7.4,17.29],[14.2,23.6],[16.7,4.5],[23.5,15.77],[32.6,19]]){
      for(let i=0;i<6;i++)put('form',forms[i%2],x+(random()-.5)*1.64,.006+i*.001,z+random()*.86,'#ffffff',{rx:-PI/2,ry:random()*6});
      for(let i=0;i<25;i++)put('concrete',rock,x+(random()-.5)*2,.007,z+random()*.73,'#9b9384',
        {sx:random()+.12,sy:.2+random()*.4,sz:random()+.22,ry:random()*6});
    }
  }
  function puddle(w,h,x,z,angle){
    // Irregular shoreline. Keep the actual floor grid
    // and blood decals beneath the water instead of a rectangular dark patch.
    const pts=[];
    for(let j=0;j<22;j++){
      const a=j*PI/11,k=.31+random()*.21;
      pts.push(new THREE.Vector2(w*k*Math.cos(a),h*k*Math.sin(a)));
    }
    const g=new THREE.ShapeGeometry(new THREE.Shape(pts));
    put('glass',g,x,.004,z,'#424f59',{rx:-PI/2,ry:angle});
  }
  function dress(){
    portals();cabinets();vaults();ground();intake();wards();plant();decay();skirting();debris();
    for(let zone=0;zone<3;zone++)for(const [x,z] of recipes[zone].lamps)fixture(x,z,zone);
    services(0,5.19,14,2.786);services(0,9.85,14,2.786);services(2,8.38,18,2.74);services(2,4.71,18,2.71);
  }
  return {tint,power,dress,puddle,ready,gate,trolley,caged,relic,aboveGate};
}
