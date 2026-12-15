// Vellara street writing. Eight sets of brush gestures and the remains
// of a painted bakery advertisement, all on the existing wall faces.
const vellaraGraffiti=(()=>{
  // Building, face, offset to the right as seen from the street, height,
  // span, rise, slope. Reachable stretches of the *outer* wall only.
  const sites=[
    [20,"+x", .01,1.52,1.48,.84,-.056], // produce stalls
    [25,"-x",-.15,1.49,2.26,1.12,.047], // tower flank
    [10,"+x",-1.50,1.46,1.46,.83,.068],
    [11,"-x",-1.52,1.38,1.03,.65,-.076],
    [21,"-x", .01,1.56,1.46,.87,.026],
    [ 8,"+x",1.39,1.21,1.15,.69,-.035],
    [ 9,"-x",-1.43,1.54,1.22,.72,.085],
    [24,"+x", .18,1.28,1.54,.80,-.04],
    [10,"-z",-1.21,4.77,3.77,.94,-.008] // west oven, above the string course
  ];

  // The sign painter ruled this panel directly on the plaster. Use opaque
  // pigments with distinct wear on the light undercoat and the red shadow.
  function oven(g){
    const rand=rng32(12047),chalk="#fff0bf",umber="#732518",blue="#213739";
    g.save();
    g.translate(1024,2304);
    g.textAlign="center";
    g.lineJoin="round";
    function rect(w,h,c,line){
      g.lineWidth=line;g.strokeStyle=c;
      g.strokeRect(-w/2,-h/2,w,h);
    }
    function line(x,y,x1,y1,w,c){
      g.lineWidth=w;g.strokeStyle=c;
      g.beginPath();g.moveTo(x,y);g.lineTo(x1,y1);g.stroke();
    }
    g.fillStyle="#f1d498";g.fillRect(-994,-228,1988,456);
    rect(1988,456,umber,17);
    rect(1930,406,blue,6);
    for(const s of [-1,1]){
      g.save();g.scale(s,1);
      // Three ears with overlapping grains and fine awns.
      for(const [x,y,a] of [[815,29,-.37],[862,-4,.32],[838,0,-.05]]){
        g.save();g.translate(x,y);g.rotate(a);
        line(0,165,0,-135,5,umber);
        for(let j=0;j<7;j++)for(const d of [-1,1]){
          const v=43-24*j+d*4;
          g.fillStyle=umber;g.beginPath();
          g.ellipse(14*d,v,9,22,.62*d,0,Math.PI*2);g.fill();
          line(24*d,v-14,34*d,v-48,3,umber);
        }
        g.restore();
      }
      line(792,116,896,109,11,blue);
      line(794,130,890,122,5,blue);
      line(675,120,399,120,7,umber);
      line(628,134,425,134,3,umber);
      for(const y of [-176,176]){
        g.fillStyle=blue;g.beginPath();g.arc(940,y,15,0,Math.PI*2);g.fill();
      }
      g.restore();
    }
    g.font="bold 264px serif";
    for(const [x,y,c] of [[9,54,umber],[-4,43,chalk],[-7,39,blue]]){
      g.fillStyle=c;g.fillText("PANIFICIO",x,y,1408);
    }
    g.fillStyle=umber;g.font="bold 87px serif";g.fillText("FORNO A LEGNA",0,153,749);
    g.restore();
    // Eroded patches cross the type as well as the border. Keep these
    // strokes within the last 512 rows, away from the original artwork.
    g.save();
    g.beginPath();g.rect(0,2048,2048,512);g.clip();
    g.globalCompositeOperation="destination-out";
    for(let j=0;j<14300;j++){
      const big=j<430;
      const x=rand()*2048,y=2048+rand()*512;
      const r=big?9+41*rand():.5+rand()**4*6;
      g.globalAlpha=big?.09+rand()*.32:.35+rand()*.58;
      for(let k=0;k<(big?8:1);k++){
        g.beginPath();g.ellipse(x+(rand()-.5)*r*2,y+(rand()-.5)*r*2,
          .5+r*.52,.4+r*.32,rand()*3,0,Math.PI*2);g.fill();
      }
    }
    g.restore();
  }

  function paint(ctx,w,h){
    const rand=rng32(301948);
    ctx.save();ctx.scale(w/500,h/500);
    // Drag a bundle of uneven bristles across each path. The irregular
    // ends and separate strands read as a brush, even right against the wall.
    function brush(ink,size,d){
      const path=new Path2D(d);
      ctx.strokeStyle=ink;
      ctx.lineCap="butt";
      ctx.lineJoin="round";
      ctx.globalAlpha=.63;
      ctx.lineWidth=size*.61;
      ctx.stroke(path);
      for(let i=0;i<23;i++){
        ctx.save();
        const a=rand()*6.283,r=rand()**.62*.52*size;
        ctx.translate(Math.cos(a)*r,Math.sin(a)*r);
        ctx.globalAlpha=.14+rand()*.38;
        ctx.lineWidth=size*(.06+rand()*.15);
        ctx.stroke(path);
        ctx.restore();
      }
    }
    function run(x,y,len){
      const slip=.4-rand();
      brush(ctx.strokeStyle,.76,`M${x} ${y}q${slip} 2 ${slip} ${len}`);
      ctx.beginPath();
      ctx.ellipse(x+slip,y+len,.65,1.28,0,0,Math.PI*2);
      ctx.fillStyle=ctx.strokeStyle;
      ctx.globalAlpha=.54;
      ctx.fill();
    }
    function tile(i){
      if(i)ctx.restore();
      ctx.save();
      ctx.translate((i%2)*200,(i>>1)*100);
    }
    const rust="#851f0f",coal="#262427",chalk="#fff0cd",indigo="#18384a";

    // PANE E PACE. The second line trails off as the brush dries.
    tile(0);
    brush(rust,5.3,"M33 45L35 13C70 8 63 29 36 29 M61 44L75 11 84 44 M65 33L84 31 M94 43L99 12 116 42 119 10 M151 11L133 12 129 40 152 39 M133 25L147 23");
    brush(rust,3.9,"M179 19L166 20 165 37 179 38 M165 29L176 28");
    brush(rust,5,"M46 86L49 53C82 43 74 68 49 70 M75 84L90 51 99 81 M81 72L99 71 M134 54C109 39 94 94 134 77 M166 49L145 51 142 79 163 76 M145 65L161 62");
    brush(rust,2.3,"M32 91Q96 85 178 84");
    run(32,42,13);run(112,40,6);run(47,82,10);

    // BASTA GUERRA! Broad oxide paint over an older charcoal cancellation.
    tile(1);
    brush(coal,2.1,"M25 72Q90 56 172 24 M30 33L133 75");
    brush(rust,6.1,"M32 44L36 14C74 5 58 26 39 28C67 19 59 47 30 42 M62 44L79 11 86 43 M68 32L87 31 M115 14C100 4 84 25 107 26C132 28 110 49 92 40 M118 14L149 11 M134 13L131 41 M145 42L162 9 169 39 M151 31L170 27");
    brush(rust,5.6,"M36 55C12 40 6 90 34 78L36 67 26 69 M46 49Q38 93 63 79L68 48 M96 49L78 51 75 81 95 80 M76 65L91 63 M102 82L107 49C143 40 120 66 106 65L123 82 M130 80L134 48C170 43 147 65 134 63L149 82 M153 81L167 46 176 80 M159 70L176 67 M185 68L189 40 M184 77L184 82");
    run(131,39,10);run(74,79,12);run(174,78,7);run(33,77,9);

    // W VELLARA. An elongated local hand and a double underline.
    tile(2);
    brush(coal,5.5,"M62 11L74 45 93 18 102 43 137 7 M16 52L23 81 43 48 M64 51L46 54 43 78 63 77 M45 65L60 62 M77 49L70 77 88 76 M100 50L94 76 111 74 M110 77L126 46 131 76 M114 66L131 65 M138 76L143 47C177 41 157 62 142 61L153 76 M158 75L178 43 182 74 M164 64L183 63");
    brush(coal,2.5,"M18 89Q105 79 188 79 M36 92L155 86");
    run(73,42,8);run(22,77,9);

    tile(3);
    brush("#78392e",2.7,"M95 85C51 69 23 15 66 13Q90 9 99 32C132 -4 169 18 138 51Q125 70 91 88 M78 34L74 55 86 54 M92 47L105 46 M99 39L98 54 M111 55L115 35 121 47 129 34 128 53");
    brush(coal,1.8,"M20 77L65 60 M134 36L173 21 165 31 M174 21L159 19 M30 74L18 71 M38 71L25 68 M33 73L25 82 M41 71L31 80");

    // A whitewashed dove, with charcoal underdrawing and an olive sprig.
    tile(4);
    const dove="M42 51Q55 33 69 46C86 61 110 53 136 24L126 42 151 33 138 47 180 35 152 59 168 64 127 63Q89 91 57 60L42 51 M77 51Q69 40 69 14L83 29 86 10 96 33 106 14 108 41 M72 61Q104 52 127 62 M49 49L32 52 50 55 M56 47L57 48";
    brush(coal,6,dove);
    brush(chalk,4.1,dove);
    brush("#384429",2.8,"M15 87Q22 54 42 39 M23 66Q7 55 21 49L25 63Q35 51 40 61L21 69 M32 48Q21 36 32 28L34 44Q35 31 47 32Z");

    tile(5);
    brush(indigo,2.8,"M30 63L165 56 147 73 61 77Z M88 61L95 14 90 60 M84 52L43 56 90 22Z M101 22Q145 28 149 49L100 53Z M94 14L121 12 95 22 M34 31Q43 29 46 37Q51 26 58 28 M149 20Q157 20 163 28Q166 19 177 18 M16 82Q31 88 52 80Q75 87 99 79Q129 86 148 76Q169 82 185 75");
    brush(indigo,1.6,"M30 89L65 88 M115 87L158 84 M112 46L131 43 M119 40L132 38 M71 65L119 63");

    tile(6);
    brush(coal,3.9,"M34 21L66 16 M50 19L44 46 M80 16C59 16 51 55 78 43Q96 21 78 16 M91 43L98 14C133 10 111 31 96 30L109 43 M119 44L125 15 141 42 147 12 M145 42L165 13 169 44 M151 33L171 30");
    brush(coal,4.3,"M23 84L30 54C67 39 49 68 27 69 M54 82L59 52C89 46 78 67 58 66L70 83 M107 49L89 53 83 80 103 78 M88 66L103 63 M133 52C119 41 100 64 121 64C145 67 125 85 107 78 M136 53L164 48 M150 50L145 80 M174 51C151 54 151 89 176 76Q196 55 174 51");
    run(93,40,7);run(67,80,9);

    // Waiting marks below the second tower. Five groups in different hands.
    tile(7);
    for(let i=0;i<5;i++){
      const x=18+i*34,y=28+rand()*10;
      for(let j=0;j<(i===4?2:4);j++){
        const a=x+j*6+rand()*2;
        brush(coal,1.8+rand(),`M${a} ${y+rand()*6}l${2-rand()*6} ${29+rand()*9}`);
      }
      if(i<4)brush(coal,2.6,`M${x-6} ${y+31}l31 -23`);
    }
    ctx.restore();ctx.restore();
    oven(ctx);
  }

  let atlas;
  const coated=new WeakSet();
  function enable(m,on){
    if(on&&!coated.has(m)){
      if(!atlas){
        atlas=canvasTex(2560,2560,paint);
        atlas.wrapS=atlas.wrapT=THREE.ClampToEdgeWrapping;
        SHARED_TEX.add(atlas);
      }
      const previous=m.onBeforeCompile,key=m.customProgramCacheKey;
      m.customProgramCacheKey=()=>key.call(m)+"|street-writing";
      m.onBeforeCompile=function(sh,renderer){
        previous.call(this,sh,renderer);
        // Keep the atlas reference for the cached Old Town shader on return.
        sh.uniforms.uWriting={value:atlas};
        if(!m.defines.VELLARA_INK)return;
        sh.vertexShader="attribute vec3 graffito; varying vec3 vWriting;\n"+
          sh.vertexShader.replace("#include <color_vertex>","#include <color_vertex>\n vWriting=graffito;");
        sh.fragmentShader="uniform sampler2D uWriting; varying vec3 vWriting;\n"+
          sh.fragmentShader.replace("#include <roughnessmap_fragment>",`#include <roughnessmap_fragment>
          {
            vec2 paper=vWriting.xy+0.5;
            bool signboard=vWriting.z>8.5;
            vec2 pixel=vec2(signboard?.8:.4,.2);
            vec2 dx=dFdx(paper)*pixel,dy=dFdy(paper)*pixel;
            vec2 ax=dFdx(vMapUv),ay=dFdy(vMapUv);
            if(vWriting.z>.5 && all(lessThan(abs(vWriting.xy),vec2(.5)))){
              // Round the interpolated id before taking the atlas column.
              float tile=floor(vWriting.z-.5);
              vec2 corner=signboard?vec2(0.):vec2(mod(tile,2.),4.-floor(tile*.5));
              vec3 grit=textureGrad(map,vMapUv,ax,ay).rgb;
              float flake=textureGrad(uSkyField,vMapUv*3.2,ax*3.2,ay*3.2).g;
              vec2 uv=paper+vec2(.003,.007)*(grit.rg-.3);
              vec4 ink=textureGrad(uWriting,(corner+uv)*pixel,dx,dy);
              // Pigment sinks into the mineral face. Leave deep mortar,
              // chips, the underlying normal detail and wet highlights intact.
              float tooth=smoothstep(.14,.44,grit.r+.48*flake);
              float density=ink.a*(.23+.7*tooth);
              vec3 pigment=mix(ink.rgb*.87,vec3(.05),.16);
              vec3 painted=min(diffuseColor.rgb*3.,diffuseColor.rgb*pigment+.29*pigment);
              #ifdef VELLARA_LIME
              if(signboard){
                // The oldest lettering has lost paint where the lime fell
                // away. Even the brightest remaining chalk carries wall grain.
                density*=mix(.37,.83,valeCover);
                painted=diffuseColor.rgb*(.14+pigment*1.74)+pigment*.37;
              }
              #endif
              diffuseColor.rgb=mix(diffuseColor.rgb,painted,density);
              roughnessFactor=mix(roughnessFactor,.97,density*.48);
            }
          }`);
      };
      coated.add(m);
    }
    if(!!m.defines?.VELLARA_INK===on)return;
    if(on)m.defines.VELLARA_INK=1;
    else delete m.defines.VELLARA_INK;
    m.needsUpdate=true;
  }

  function locations(rooms){
    const owners=[];
    for(const [index,[id,side,u,y,w,h,a]] of sites.entries()){
      const room=rooms.get(id);
      if(!room)continue;
      const f=facesOf(room.box).find(v=>v.id===side);
      const wall=vellaraBacking(room,f,u,y,w+h*Math.abs(a),h+w*Math.abs(a));
      if(!wall)continue;
      owners[wall.i+1]={f,u,y,w,h,c:Math.cos(a),s:Math.sin(a),tile:index+1};
    }
    return owners;
  }

  function finish(group,rooms){
    const owners=rooms?.size?locations(rooms):[];
    // The same material objects are reused when returning to other maps.
    for(const material of [MAT.valeLime,MAT.valeStone]){
      if(!material)continue;
      const g=group.children.find(m=>m.material===material)?.geometry;
      const {position:p,normal:n,bid}=g?.attributes||{};
      let marks;
      if(owners.length&&bid)for(let i=0;i<p.count;i++){
        const site=owners[bid.getX(i)];
        if(!site)continue;
        const {f,u,y,w,h,c,s,tile}=site;
        if(n.getX(i)*f.nx+n.getZ(i)*f.nz<.999)continue;
        const x=p.getX(i)-f.cx,z=p.getZ(i)-f.cz;
        if(Math.abs(x*f.nx+z*f.nz)>.001)continue;
        if(!marks)marks=new Float32Array(p.count*3);
        const du=x*f.tx+z*f.tz-u,dv=p.getY(i)-y;
        marks[3*i]=(du*c+dv*s)/w;
        marks[3*i+1]=(dv*c-du*s)/h;
        marks[3*i+2]=tile;
      }
      if(marks)g.setAttribute("graffito",new THREE.BufferAttribute(marks,3));
      enable(material,!!marks);
    }
  }
  return {finish,locations};
})();
