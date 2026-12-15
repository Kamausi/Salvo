// Old Town floor bounce. Reuse the material batches and the authored shop
// openings. Direct sun and moving shadows still come from the shadow map.
const {vellaraSlab,vellaraSoffit,vellaraDeckLighting,vellaraLitRunner}=(()=>{
  const layouts=new WeakMap(), ranges=new WeakMap();

  function layoutOf(room){
    let layout=layouts.get(room);
    if(!layout){
      layout=vellaraRoomLayout(room);
      layouts.set(room,layout);
    }
    return layout;
  }
  function lighting(storey,pendant,h){
    const lamps=storey.lamps.filter(l=>l.y>h+.38).map(l=>({
      x:l.x,z:l.z,owner:FerroOwners.at(l.x,l.y,l.z)-1,
      invRadius:1/Math.max(1.05,(l.y-h)*.72)**2
    }));
    if(pendant){
      const {x,y,z}=pendant;
      lamps.push({x,z,owner:FerroOwners.at(x,storey.top+.009,z)-1,
        invRadius:1/Math.max(1.08,(y-h)*.58)**2,power:1.72});
    }
    return lamps;
  }
  function sources(room,h,items){
    // Half-landings see the upper portions of the downstairs openings.
    const layout=layoutOf(room);
    let storey=layout[0];
    for(const s of layout)if(s.floor<=h+.01)storey=s;
    const lamps=lighting(storey,vellaraRafterPlan(room,storey)?.pendant,h);
    const holes=[];
    for(const {f,bays} of storey.sides){
      const facing=-(f.nx*SUN.x+f.nz*SUN.z);
      const slope=facing>.06?1/facing:0,drift=(f.tx*SUN.x+f.tz*SUN.z)*slope;
      // Clip a shaft through both faces of the reveal, including the
      // narrowing of its clear width at grazing incidence.
      for(const d of bays)if(d.top>h){
        const half=d.width*.5;
        holes.push({f,u:d.u,half,door:d.door,sill:Math.max(0,d.bottom-h),sky:d.door?1:.76,
          rise:SUN.y*slope,drift,shift:drift*room.thickness*.5,
          clear:half-Math.abs(drift)*room.thickness*.5,
          head:d.top-h-room.thickness*SUN.y*slope});
      }
    }
    // Keep the hot distance loop independent of the different native
    // shapes for treads, walls, rails and furniture.
    const feet=room.parts.filter(o=>o.y0<h+.025&&o.h>h+.06)
      .map(({x0,x1,z0,z1,i})=>({x0,x1,z0,z1,i}));
    if(items)for(const p of items)if(p.type!=="rug"&&Math.abs(p.base-h)<.025){
      if(p.contacts)feet.push(...p.contacts);
      else feet.push(p);
    }
    return {lamps,holes,feet};
  }

  function penumbra(v){
    const x=Math.max(0,Math.min(1,.5+v*1.92));
    return x*x*(3-2*x);
  }
  function shade(run,positions,colors,indexed,feet,lamps,contact,pigment,foot){
    const {holes,tint}=run;
    const start=indexed?run.vertex:run.index,end=start+(indexed?run.vertices:run.indices);
    const sunlight=run.rain ? .08 : 1;
    if(foot)foot.fill(0,start*4,end*4);
    for(let i=start;i<end;i++){
      const j=i*3,x=positions[j],z=positions[j+2];
      let dist2=1,warm=0,sky=0,sun=0;
      for(let k=0;k<feet.length;k++){
        const o=feet[k];
        const dx=Math.max(o.x0-x,0,x-o.x1),dz=Math.max(o.z0-z,0,z-o.z1);
        if(foot&&o.trestle){
          // Fold about the long axis here. The middle of the trough is
          // several cells clear of either pair of legs. Fold across the
          // narrow gap in the shader so a single triangle can span it.
          const {f,along,across,w,d}=o.trestle,a=x-f.cx,b=z-f.cz;
          const u=a*f.nx+b*f.nz,v=Math.abs(a*f.tx+b*f.tz)-along;
          if(Math.abs(v)<.29&&Math.abs(u)<across+.29){
            // Six units per half-width. Negative W marks square feet.
            foot[i*4]=Math.round(u*12/d);
            foot[i*4+1]=Math.round(v*12/w);
            foot[i*4+2]=Math.round(across*12/d);
            foot[i*4+3]=-127;
          }
        }
        if(o.foot){
          if(dx>1||dz>1)continue;
          const f=o.foot,a=x-f.x,b=z-f.z;
          const u=f.ux*a+f.uz*b,v=f.vx*a+f.vz*b;
          const r2=(Math.abs(u)-f.span)**2+v*v;
          dist2=Math.min(dist2,(Math.max(0,Math.sqrt(r2)-1)*f.radius)**2);
          // The 14 cm floor grid is coarser than the foot of a water jar.
          // Interpolate signed coordinates instead of a sampled silhouette.
          // Four radii include a guard cell beyond the last visible shadow.
          // At 20 units/radius even the far jar edge fits in a signed byte.
          if(foot&&r2<16){
            foot[i*4]=Math.round(u*20);
            foot[i*4+1]=Math.round(v*20);
            foot[i*4+2]=Math.round(f.span*20);
            foot[i*4+3]=127;
          }
          continue;
        }
        // Loose chips cast a shallow, elliptical contact shadow within
        // the reserved envelope. Only solid furniture darkens the full box.
        if(o.type==="chips"||o.type==="garment"){
          const u=(2*x-o.x0-o.x1)/(o.x1-o.x0),v=(2*z-o.z0-o.z1)/(o.z1-o.z0);
          dist2=Math.min(dist2,.012+.081*(u*u+v*v));
        }else dist2=Math.min(dist2,dx*dx+dz*dz);
      }
      // Broad bounce occlusion, then a much closer shadow at the plinth.
      const pile=run.wearAt?1-.18*run.wearAt(x,z):1;
      const ao=pile*(1-.38*Math.exp(-dist2*6.8)-.42*Math.exp(-dist2*98));
      if(contact)contact[i]=Math.round((1-ao)*255);
      if(pigment){
        pigment[4*i]=Math.round(255*tint.r);
        pigment[4*i+1]=Math.round(255*tint.g);
        pigment[4*i+2]=Math.round(255*tint.b);
        pigment[4*i+3]=Math.round(255*ao);
      }
      for(let k=0;k<lamps.length;k++){
        const l=lamps[k];
        const dx=x-l.x,dz=z-l.z;
        const r2=(dx*dx+dz*dz)*l.invRadius;
        warm+=(l.power||1)/((1+r2)*(1+.34*r2));
      }
      for(const a of holes){
        const {f}=a,dx=x-f.cx,dz=z-f.cz;
        const t=dx*f.nx+dz*f.nz,u=dx*f.tx+dz*f.tz-a.u;
        if(t<0)continue;
        // Sky visible from the floor grows away from a high sill. Door
        // spill reaches all the way to the street at ground level.
        const side=Math.max(0,Math.abs(u)-a.half*.6);
        const depth=t-a.sill*.86;
        const q=depth*depth*.44+side*side*1.39;
        sky+=a.sky/((1+q)*(1+.23*q));
        if(a.rise>0&&a.clear>0){
          const height=t*a.rise;
          const edge=a.clear-Math.abs(u+t*a.drift+a.shift);
          sun=Math.max(sun,penumbra(Math.min(edge,height-a.sill,a.head-height)));
        }
      }
      sun*=sunlight;
      sky=Math.min(1.5,sky);
      colors[j]  =tint.r*ao*(.84+1.71*warm+1.28*sky+1.09*sun);
      colors[j+1]=tint.g*ao*(.85+1.01*warm+1.51*sky+.82*sun);
      colors[j+2]=tint.b*ao*(.87+.43*warm+1.87*sky+.48*sun);
    }
  }

  // Keep the old slab's underside and exposed edges, including their UVs.
  // Only the upward face needs a grid. Both draws inherit the same part ID.
  // Wet tracks start at a street-facing threshold. Reserve the entire
  // print strip on the ground deck, including its slight sideways drift.
  // Skip occupied entrances rather than printing over stairs or carpets.
  const trackedDoors={4:"-z",9:"-z",10:"-x",12:"+z",14:"-z",16:"-z",
    17:"+z",18:"+z",19:"-z"};
  function threshold(room,feet,items){
    const side=layoutOf(room)[0].sides.find(s=>s.f.id===trackedDoors[room.id]);
    const door=side?.bays.find(d=>d.door);
    if(!door)return;
    const {f}=side,b=room.box,t=room.thickness,r=rng32(8319*room.id+39);
    const sign=r()<.5?-1:1,lean=(r()-.5)*.16,length=1.51+.18*r();
    const obstacles=feet.concat((items||[]).filter(p=>!p.level&&p.type==="rug"));
    if(room.stairZone)obstacles.push(room.stairZone);
    for(const offset of [0,.29*sign,-.29*sign]){
      const half=.21+Math.abs(lean*length)*.5;
      const u=door.u+offset;
      if(Math.abs(offset)+half>door.width*.5-.035)continue;
      const [cx,cz]=fpoint(f,u,.04+length*.5);
      const hx=f.nx?length*.5:half,hz=f.nz?length*.5:half;
      if(cx-hx<b.x0+t||cx+hx>b.x1-t||cz-hz<b.z0+t||cz+hz>b.z1-t)continue;
      if(obstacles.some(p=>cx-hx<p.x1&&cx+hx>p.x0&&cz-hz<p.z1&&cz+hz>p.z0))continue;
      const [x,z]=fpoint(f,u-lean*length*.5,.04);
      return {x,z,f,lean,length,sign};
    }
  }

  function vellaraSlab(room,mat,w,h,d,x,y,z,col,tile,items){
    if(MAPID!==0)return box(mat,w,h,d,x,y,z,col,{tu:tile});
    const shell=new THREE.BoxGeometry(w,h,d);
    const {position:p,normal:n,uv}=shell.attributes;
    shell.setIndex(Array.from(shell.index.array).filter(i=>n.getY(i)<.5));
    for(let i=0;i<p.count;i++){
      const px=x+p.getX(i),py=y+p.getY(i),pz=z+p.getZ(i);
      if(n.getY(i))uv.setXY(i,px/tile,pz/tile);
      else if(n.getX(i))uv.setXY(i,-n.getX(i)*pz/tile,py/tile);
      else uv.setXY(i,n.getZ(i)*px/tile,py/tile);
    }
    put(mat,shell,x,y,z,col);
    const top=new THREE.PlaneGeometry(w,d,Math.ceil(w/.14),Math.ceil(d/.14)).rotateX(-Math.PI/2);
    const a=top.attributes;
    for(let i=0;i<a.position.count;i++)
      a.uv.setXY(i,(x+a.position.getX(i))/tile,(z+a.position.getZ(i))/tile);
    const light=sources(room,y+h*.5,items);
    if(mat==="entryTiles")light.trail=threshold(room,light.feet,items);
    if(mat==="valeStone")mat=vellaraSurfaces.floor();
    litFace(mat,top,x,y+h*.5,z,col,light,shade);
  }

  function vellaraLitRunner(room,geo,x,y,z,items,wearAt){
    litFace("vellaraWeave",geo,x,y,z,"#fffaf2",{...sources(room,y,items),wearAt},shade);
  }

  function litFace(mat,geo,x,y,z,col,sources,paint){
    const batch=BK[mat],vertex=batch.count,index=batch.used;
    put(mat,geo,x,y,z,col);
    if(vertex===batch.count)return;
    const {feet,lamps}=sources;
    const ids=Array.from(new Set(feet.map(o=>o.i).concat(lamps.map(l=>l.owner))));
    const run={...sources,paint,tint:lin(col),vertex,index,ids,
      missing:new Uint8Array(ids.length),rain:WEATHER,
      vertices:batch.count-vertex,indices:batch.used-index};
    paint(run,batch.data.position,batch.data.color,true,feet,lamps);
    // Each rebuild creates new batches. Retain only ranges, never a second
    // copy of the geometry. Shared stone trim outside these ranges is inert.
    if(!batch.vellaraRanges){
      batch.vellaraRanges=[];
      ranges.set(MAT[mat],batch.vellaraRanges);
    }
    batch.vellaraRanges.push(run);
  }

  // The colour stream includes window spill and lamp bounce. Feeding that
  // through direct lighting as well made a white tile reflect more than
  // twice the incoming sunlight. Keep the original tint for both the sun
  // and the offline tracer. Only indirect diffuse sees the room gain.
  function separateBounce(m){
    if(!m.isMeshStandardMaterial||m.userData.deckBounce)return;
    m.userData.deckBounce=true;
    m.defaultAttributeValues={...m.defaultAttributeValues,deckTint:[0,0,0,0]};
    const base=m.onBeforeCompile,key=m.customProgramCacheKey;
    m.customProgramCacheKey=()=>key.call(m)+'|deck-bounce';
    m.onBeforeCompile=function(sh,r){
      base.call(this,sh,r);
      sh.vertexShader=`
        attribute vec4 deckTint;
        varying vec3 vDeckBounce;
      `+sh.vertexShader.replace('#include <color_vertex>',`
        #include <color_vertex>
        vDeckBounce=vec3(1.);
        // Zero alpha identifies the unchanged sides of the slab.
        if(deckTint.a>0.){
          vec3 pigment=deckTint.rgb*deckTint.a;
          vDeckBounce=vColor.rgb/max(pigment,vec3(.0001));
          vColor.rgb=pigment;
        }
      `);
      sh.fragmentShader='varying vec3 vDeckBounce;\n'+sh.fragmentShader
        .replace('#include <lights_fragment_end>',`
          #include <lights_fragment_end>
          reflectedLight.indirectDiffuse*=vDeckBounce;
        `);
    };
    m.needsUpdate=true;
  }

  // Shoes carry grit in through the actual openings. Polish is strongest
  // on the route in, even when an adjacent wall has since fallen away.
  // It is a historical trace, unlike the live furniture contact mask.
  function traffic(g,runs){
    const p=g.attributes.position,film=new Uint8Array(p.count);
    for(const run of runs){
      const start=g.index?run.vertex:run.index;
      const end=start+(g.index?run.vertices:run.indices);
      for(const {door,f,u,half} of run.holes){
        if(!door)continue;
        for(let i=start;i<end;i++){
          const dx=p.getX(i)-f.cx,dz=p.getZ(i)-f.cz;
          const t=dx*f.nx+dz*f.nz;
          if(t<-.1||t>2.7)continue;
          const lateral=Math.abs(dx*f.tx+dz*f.tz-u);
          const edge=lateral/(half*.88+.13*t);
          if(edge>1.45)continue;
          const weight=Math.exp(-.67*t*t-1.7*edge**4);
          film[i]=Math.max(film[i],Math.round(weight*255));
        }
      }
    }
    g.setAttribute("tileTraffic",new THREE.BufferAttribute(film,1,true));
  }

  // The same paths that flatten the hem also press the pile. Keep this
  // history separate from furniture shadows and lamp changes during replays.
  function wornPile(g,runs){
    const p=g.attributes.position,wear=new Uint8Array(p.count);
    for(const run of runs){
      if(!run.wearAt)continue;
      const start=g.index?run.vertex:run.index;
      const end=start+(g.index?run.vertices:run.indices);
      for(let i=start;i<end;i++)
        wear[i]=Math.round(255*run.wearAt(p.getX(i),p.getZ(i)));
    }
    g.setAttribute("woolWear",new THREE.BufferAttribute(wear,1,true));
  }

  function vellaraDeckLighting(group){
    const decks=[];
    for(const m of group.children){
      const runs=ranges.get(m.material);
      if(!runs)continue;
      const g=m.geometry;
      const first=!g.attributes.deckTint&&runs.some(run=>run.paint===shade);
      if(first){
        separateBounce(m.material);
        g.setAttribute("deckTint",new THREE.BufferAttribute(new Uint8Array(g.attributes.position.count*4),4,true));
      }
      if(m.material===MAT.vellaraWeave&&!g.attributes.woolWear)wornPile(g,runs);
      if(m.material===MAT.entryTiles&&!g.attributes.tileContact){
        m.material.userData.bindWindfall?.(runs.find(run=>run.windfall)?.windfall);
        g.setAttribute("tileContact",new THREE.BufferAttribute(new Uint8Array(g.attributes.position.count),1,true));
        g.setAttribute("tileFoot",new THREE.BufferAttribute(new Int8Array(g.attributes.position.count*4),4,true));
        traffic(g,runs);
      }
      // Use the owner's actual top-face vertices. The shell and all other
      // decks sample the empty corner, even after expanding the index.
      if(WEATHER===1&&m.material===MAT.entryTiles&&!g.attributes.tileTrack){
        m.material.userData.prepareTrack?.();
        const pos=g.attributes.position;
        const uv=new THREE.BufferAttribute(new Float32Array(pos.count*2),2);
        for(const run of runs){
          if(!run.trail)continue;
          const {x,z,f,lean,length,sign}=run.trail;
          const start=g.index?run.vertex:run.index,end=start+(g.index?run.vertices:run.indices);
          for(let i=start;i<end;i++){
            const dx=pos.getX(i)-x,dz=pos.getZ(i)-z,v=dx*f.nx+dz*f.nz;
            uv.setXY(i,.5+sign*(dx*f.tx+dz*f.tz-v*lean)/.42,v/length);
          }
        }
        g.setAttribute("tileTrack",uv);
      }
      decks.push({runs,geometry:g,first});
    }
    function update(removed){
      for(const deck of decks){
        const {runs,geometry}=deck;
        const {position,color,tileContact,tileFoot,deckTint}=geometry.attributes;
        let dirty=false;
        for(const run of runs){
          let changed=deck.first||run.rain!==WEATHER;
          run.rain=WEATHER;
          for(let i=0;i<run.ids.length;i++){
            const missing=removed?.has(run.ids[i])?1:0;
            if(missing!==run.missing[i])changed=true;
            run.missing[i]=missing;
          }
          if(!changed)continue;
          // Re-evaluate from the original tint, even for non-monotonic
          // replay seeks and for both indexed and expanded geometry.
          const feet=removed?run.feet.filter(p=>!removed.has(p.i)):run.feet;
          const lamps=removed?run.lamps.filter(l=>!removed.has(l.owner)):run.lamps;
          run.paint(run,position.array,color.array,!!geometry.index,feet,lamps,
            tileContact?.array,deckTint?.array,tileFoot?.array);
          dirty=true;
        }
        deck.first=false;
        if(dirty){
          color.needsUpdate=true;
          if(deckTint)deckTint.needsUpdate=true;
          if(tileContact)tileContact.needsUpdate=true;
          if(tileFoot)tileFoot.needsUpdate=true;
        }
      }
    }
    update();
    return update;
  }

  // Resolve both shoulders of each 124 mm joist with a short penumbra
  // sample beyond the timber. Keep the coarser spacing between joists.
  const shoulder=.062;
  function gridAxis(origin,size,center,plan){
    const a=origin-size*.5,b=origin+size*.5;
    const knots=[a,b];
    if(plan){
      for(let i=0;i<plan.rows;i++){
        const row=center+plan.depth*((i+.5)/plan.rows-.5);
        for(const offset of [-.126,-shoulder,shoulder,.126]){
          const pos=row+offset;
          if(pos>a+.008&&pos<b-.008)knots.push(pos);
        }
      }
      knots.sort((p,q)=>p-q);
    }
    const points=[a-origin];
    for(let i=1;i<knots.length;i++){
      const start=knots[i-1],width=knots[i]-start,count=Math.ceil(width/.18);
      for(let k=1;k<=count;k++)points.push(start-origin+width*k/count);
    }
    return points;
  }

  // Ceiling returns and hanging fittings share the live light owner list
  // with the floor. A severed joist only shades its own slab.
  function shadeVault(run,positions,colors,indexed,walls,lamps){
    const {sides,plan,tint}=run;
    const start=indexed?run.vertex:run.index,end=start+(indexed?run.vertices:run.indices);
    for(let i=start;i<end;i++){
      const j=3*i,x=positions[j],z=positions[j+2];
      let sky=0,warm=0,edge2=4;
      for(const {f,bays} of sides){
        const dx=x-f.cx,dz=z-f.cz;
        for(const bay of bays){
          const u=dx*f.tx+dz*f.tz-bay.u,v=dx*f.nx+dz*f.nz;
          sky+=1/(1+2.4*u*u+v*v);
        }
      }
      for(const o of walls){
        const dx=Math.max(o.x0-x,0,x-o.x1),dz=Math.max(o.z0-z,0,z-o.z1);
        edge2=Math.min(edge2,dx*dx+dz*dz);
      }
      let ao=1-.48*Math.exp(-5*Math.sqrt(edge2));
      if(plan){
        const {alongX,rows,depth,center,clear,b}=plan;
        const u=alongX?x-b.cx:b.cz-z,across=alongX?z-b.cz:x-b.cx;
        const bay=depth/rows,index=across/bay+rows*.5;
        const side=Math.max(0,bay*Math.abs(index-Math.floor(index)-.5)-shoulder);
        const endGap=Math.max(0,Math.abs(u-center)-clear*.5);
        ao*=1-.58*Math.exp(-12*Math.sqrt(side*side+endGap*endGap));
      }
      for(const l of lamps){
        const d2=(x-l.x)**2+(z-l.z)**2;
        warm+=l.power?.92/(1+2.7*d2):.64/(1+2.8*d2);
      }
      colors[j]=tint.r*ao*(.95+sky*.53+warm*1.29);
      colors[j+1]=tint.g*ao*(.92+sky*.64+warm*.64);
      colors[j+2]=tint.b*ao*(.9+sky*.79+warm*.22);
    }
  }

  // The original structural volume stays a single part. Grid only its
  // underside to pick up doorway spill, pendant bounce and beam shadows.
  function vellaraSoffit(room,w,h,d,x,y,z,col){
    const top=y-h*.5,b=room.box;
    const storey=layoutOf(room).find(s=>Math.abs(s.top-top)<.003);
    if(!storey)return box("plaster",w,h,d,x,y,z,col,{tu:2.15});
    const plan=vellaraRafterPlan(room,storey);
    const g=new THREE.BoxGeometry(w,h,d),n=g.attributes.normal;
    g.setIndex(Array.from(g.index.array).filter(i=>n.getY(i)>-.5));
    put("valeLime",g,x,y,z,col);
    const xs=gridAxis(x,w,b.cx,!plan?.alongX&&plan);
    const zs=gridAxis(z,d,b.cz,plan?.alongX&&plan);
    const vault=new THREE.PlaneGeometry(w,d,xs.length-1,zs.length-1).rotateX(Math.PI/2);
    const {position:p,uv}=vault.attributes;
    for(let i=0;i<p.count;i++){
      const px=xs[i%xs.length],pz=zs[zs.length-1-Math.floor(i/xs.length)];
      p.setXYZ(i,px,0,pz);
      // Four metres per 2K limewash scan, continuous with the wall scale.
      uv.setXY(i,(x+px)*.25,(z+pz)*.25);
    }
    const lamps=lighting(storey,plan?.pendant,storey.floor);
    const feet=room.parts.filter(o=>o.role==="wall"&&o.y0<top&&o.h>=top-.025);
    litFace("valeLime",vault,x,top,z,"#eddab9",{sides:storey.sides,feet,lamps,plan},shadeVault);
  }

  return {vellaraSlab,vellaraSoffit,vellaraDeckLighting,vellaraLitRunner};
})();
