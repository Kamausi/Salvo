// A pasted bill keeps its own ink UVs. The second UV set is the point on
// the actual building under each vertex, even on a tilted or torn sheet.
// Loose leaflets and framed pictures deliberately bypass this finish.
const vellaraPaste=(()=>{
  const bound=new WeakSet();
  function coat(m){
    if(bound.has(m))return;
    bound.add(m);
    const prior=m.onBeforeCompile,key=m.customProgramCacheKey;
    m.customProgramCacheKey=()=>key.call(m)+"|pasted";
    m.onBeforeCompile=function(sh,renderer){
      prior.call(this,sh,renderer);
      const lime=MAT.valeLime,stone=MAT.valeStone;
      Object.assign(sh.uniforms,{
        uPaperRows:{value:m===MAT.vellaraLoan?1:2},
        uLimeBase:{get value(){return lime.map;}},uLimeGrain:{get value(){return lime.normalMap;}},
        uStoneBase:{get value(){return stone.map;}},uStoneGrain:{get value(){return stone.normalMap;}},
        uSurfacePaint:{get value(){return lime.userData.coating;}},
        uValeCoatRelief:{get value(){return lime.userData.coatRelief;}},
        uLimeRelief:{value:lime.normalScale},uStoneRelief:{value:stone.normalScale}
      });
      sh.vertexShader="attribute vec4 paste; varying vec4 vPaste;\n"+
        sh.vertexShader.replace("#include <color_vertex>","#include <color_vertex>\n vPaste=paste;");
      sh.fragmentShader='#define VELLARA_LIME\n'+VALE_FINISH_GLSL+`
        uniform sampler2D uLimeBase,uLimeGrain,uStoneBase,uStoneGrain,uSurfacePaint;
        uniform vec2 uLimeRelief,uStoneRelief;
        uniform float uPaperRows;
        varying vec4 vPaste;
      `+sh.fragmentShader.replace("#include <normal_fragment_maps>",`#include <normal_fragment_maps>
        {
          vec2 coord=vPaste.xy;
          vec4 plaster=valeSurface(uLimeBase,uSurfacePaint,coord);
          vec3 masonry=texture2D(uStoneBase,coord).rgb;
          vec3 wall=mix(plaster.rgb,masonry,vPaste.z);
          vec3 limeN=valeMineral(uLimeGrain,coord)*2.-1.;
          limeN.xy=uLimeRelief*valeRelief(coord,limeN.xy,plaster.a);
          vec3 rockN=texture2D(uStoneGrain,coord).xyz*2.-1.;
          rockN.xy*=uStoneRelief;
          // Thin paper smooths stone ridges. On worn lime the surface
          // normal is already softened by the existing finish mask.
          limeN.xy*=1.3;
          vec3 relief=mix(limeN,rockN,vPaste.z);
          // Photobleaching follows the print rather than the camera. Aged
          // loan bills have lost a little more pigment than curfew notices.
          // Use the face normal before applying relief. Keep dark ink legible.
          float top=fract(vMapUv.y*uPaperRows);
          float light=max(0.,dot(normal,mat3(viewMatrix)*normalize(uSkySun)));
          float mottling=texture2D(uSkyField,coord*1.9).r;
          float exposed=smoothstep(.54,.98,top+.14*(mottling-.5));
          float age=(.115+.085*exposed+.06*light+.09*(mottling-.5))*
            (uPaperRows<1.5?1.:.74);
          float value=dot(diffuseColor.rgb,vec3(.2126,.7152,.0722));
          vec3 faded=mix(diffuseColor.rgb,vec3(value),age);
          float fibre=age*(.055+.24*smoothstep(.006,.28,value));
          diffuseColor.rgb=mix(faded,vec3(.78,.64,.43),fibre);
          // The tangent follows the masonry courses, even if the print
          // is pasted at an angle. All backing walls here are vertical.
          vec3 along=normalize(cross(viewMatrix[1].xyz,normal));
          vec3 upward=cross(normal,along);
          vec3 pressed=normalize(mat3(along,upward,normal)*relief);
          float contact=vPaste.w;
          normal=normalize(mix(normal,pressed,contact*.88));
          // Keep the ink opaque. Creases settle into mortar, mineral
          // stains show through the paper and paste polishes high spots.
          float luminance=dot(wall,vec3(.299,.587,.114));
          // Sun-bleached lime has much less contrast than exposed stone.
          // Normalize around the measured midtones of the two scans.
          float mineral=valeMineral(uLimeBase,coord).r;
          float limeWash=(luminance-.262)*5.15+(mineral-.325)*.94;
          float ridge=clamp(mix(limeWash,(luminance-.30)*2.15,vPaste.z),-.69,.68);
          float crease=smoothstep(mix(.032,.08,vPaste.z),mix(.22,.46,vPaste.z),length(relief.xy));
          diffuseColor.rgb*=1.+contact*(.57*ridge-.19*crease);
          roughnessFactor=mix(roughnessFactor,clamp(.84-.12*ridge+.10*crease,.68,.99),contact);
        }`);
    };
  }

  function finish(group,rooms){
    if(!rooms.size||(!MAT.vellaraLoan&&!MAT.vellaraPrint))return;
    const walls=[];
    for(const room of rooms.values()){
      const skin=valeShells.get(room);
      if(!skin)continue;
      for(const f of facesOf(room.box)){
        const plane={f,skin};
        for(const p of room.parts)if(p.role==="wall"&&p.face===f.id)walls[p.i+1]=plane;
      }
    }
    const planes=[...new Set(walls.filter(Boolean))];
    for(const mesh of group.children){
      const m=mesh.material;
      if(m!==MAT.vellaraPrint&&m!==MAT.vellaraLoan)continue;
      const g=mesh.geometry,{position:p,normal:n,bid}=g.attributes;
      if(g.attributes.paste)continue;
      const uv=new THREE.BufferAttribute(new Float32Array(p.count*4),4);
      for(let i=0;i<p.count;i++){
        const x=p.getX(i),y=p.getY(i),z=p.getZ(i);
        // Static layouts do not carry native destruction IDs. Match the
        // front plane and tangent span so a parallel wall cannot be chosen.
        const surface=walls[bid?.getX(i)]||planes.find(({f})=>
          n.getX(i)*f.nx+n.getZ(i)*f.nz>.9&&
          Math.abs((x-f.cx)*f.nx+(z-f.cz)*f.nz)<.008&&
          Math.abs((x-f.cx)*f.tx+(z-f.cz)*f.tz)<f.W*.5);
        if(!surface)continue;
        const {f,skin}=surface;
        valeWallUV(uv,i,x,y,z,f.nx,f.nz,skin.x,skin.z,skin.repeat);
        const gap=(x-f.cx)*f.nx+(z-f.cz)*f.nz;
        const second=gap>.00385;
        const lift=Math.max(0,gap-(second?.004:.001));
        uv.setZ(i,skin.stone?1:0);
        uv.setW(i,(second?.86:1)*(1-THREE.MathUtils.smoothstep(lift,.00032,.0025)));
      }
      g.setAttribute("paste",uv);
      coat(m);
    }
  }
  return {finish};
})();
