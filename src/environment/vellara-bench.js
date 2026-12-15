// Vellara shop joinery. The shelf carries the fitting and the backsplash.
// The movable counter receives its light but can break away separately.
const vellaraBench=(()=>{
  const active=new WeakMap();
  let mounts=[];
  function begin(){mounts=[];}

  // Satin paint brushed onto oak. Thin scratches expose the undercoat.
  // Keep the grain independent of the geometry's rubbed edges so wear
  // follows the moulding even on mirrored and differently coloured doors.
  function paint(g,w,h){
    const rand=rng32(5197),im=g.createImageData(w,h);
    const grain=Float32Array.from({length:w},()=>rand()*26-13);
    for(let y=0,k=0;y<h;y++)for(let x=0;x<w;x++,k+=4){
      const a=x+Math.sin(y*.023+x*.04)*1.6+Math.sin(y*.05-x*.029)*.88;
      const brush=grain[Math.floor(a)&511];
      const t=196+brush+8*Math.sin(a*.59)+6*Math.cos(.111*a)+23*(rand()-.5);
      im.data[k]=t+9;
      im.data[k+1]=t+4;
      im.data[k+2]=t;
      im.data[k+3]=255;
    }
    g.putImageData(im,0,0);
    for(let i=0;i<4300;i++){
      g.fillStyle=i%4?"#25221b31":"#ffebbb86";
      g.fillRect(w*rand(),h*rand(),.45+rand(),1+rand()**5*22);
    }
  }
  function door(room,f,x,base){
    vellaraCounterMaterials();
    freightMaterial("vellaraJoinery",512,512,paint,.062,.02,.69);
    const rand=rng32(room.id*173+Math.round((x+1)*1203));
    const hue=room.name.includes("Bakers")?"#9a6946":room.name.includes("Well")?"#4b8388":
      room.name.includes("Market")?"#40765b":room.name.includes("Tanners")?"#875049":"#537276";
    const col=mixHex(hue,"#c9b289",.07+rand()*.16);
    const y=base+.483,side=x>0?-1:1;
    const pos=[],uv=[],index=[],color=[],du=rand(),dv=rand();
    // Mitred rails and the recessed floating panel. Each arris has its
    // own normals and catches a narrow highlight under the counter lip.
    const shape=[[0,.369,.44],[.004,.382,1.23],[.051,.382,1],[.053,.384,1.35],
      [.056,.384,1.04],[.064,.371,.58],[.068,.371,.52],[.071,.375,.96]];
    for(let band=0;band<shape.length-1;band++){
      for(let i=0;i<4;i++){
        const start=pos.length/3;
        for(const [corner,edge] of [[i,band],[i+1,band],[i+1,band+1],[i,band+1]]){
          const [inset,z,k]=shape[edge],j=corner%4;
          const a=(j===1||j===2?1:-1)*(.285-inset);
          const b=(j<2?-1:1)*(.321-inset);
          pos.push(a,b,z);
          uv.push(du+(i%2?a:b)*1.5,dv+(i%2?b:a)*1.5);
          const ambient=(.74+.26*(b>0))*(edge===1||edge===3?1.15:1);
          color.push(k*ambient*(edge===3?1.35:1),k*ambient,k*ambient*(edge===3?.64:1));
        }
        index.push(start,start+1,start+2,start,start+2,start+3);
      }
    }
    const frame=new THREE.BufferGeometry();
    frame.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
    frame.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
    frame.setIndex(index);frame.computeVertexNormals();frame.userData.roomRadiance=color;
    fput("vellaraJoinery",frame,f,x,y,0,col);
    const panel=new THREE.PlaneGeometry(.428,.5,12,16);
    const {position:p,uv:t}=panel.attributes;
    const gain=panel.userData.hearthLight=new Float32Array(p.count);
    for(let i=0;i<p.count;i++){
      const u=p.getX(i),v=p.getY(i);
      const edge=Math.min(.214-Math.abs(u),.25-Math.abs(v));
      gain[i]=(.88+.34*v)*(1-.56*Math.exp(-41*edge));
      t.setXY(i,du+u*1.33,dv+v*1.33);
    }
    fput("vellaraJoinery",panel,f,x,y,.375,col);
    const bronze="ewerBrass";
    const turned=(u,v,shape,tint)=>{
      const g=new THREE.LatheGeometry(shape.map(([r,h])=>new THREE.Vector2(r,h)),14);
      fput(bronze,g,f,x+u,y+v,.382,tint,{rx:Math.PI/2});
    };
    const center=.257*side;
    turned(center,.136,[[.021,0],[.021,.002],[.018,.004],[.011,.005],[.007,.007],
      [.006,.013],[.014,.016],[.016,.021],[.016,.024],[.013,.028],[.008,.03],[0,.031]],"#f4daa1");
    for(const z of [-1,1]){
      const vx=-side*.263,vy=z*.204;
      fbox("metal",f,x+vx,y+vy,.384,.036,.047,.004,"#473b29");
      fput(bronze,new THREE.CylinderGeometry(.006,.006,.055,8),
        f,x-side*.282,y+vy,.386,"#bc965f");
      for(const s of [-1,1])
        turned(vx+side*.006,vy+s*.014,[[.0038,.004],[.003,.0055],[0,.006]],"#eac98b");
    }
  }

  // A finite opal tube. Integrate a cosine-weighted line along its length
  // with a soft end cap, shielding the upper shelf and the back of the wall.
  function irradiance(l,u,y,v,nu,ny,nv){
    const dy=l.y-y,dz=l.out-v;
    if(dy<=0||v<-.001||v>.47)return 0;
    const a=l.u-l.half-u,b=l.u+l.half-u;
    const r2=dy*dy+dz*dz+.0225;
    const ia=1/Math.sqrt(a*a+r2),ib=1/Math.sqrt(b*b+r2);
    const e=(b*ib-a*ia)/r2;
    const cos=Math.max(0,nu*(ia-ib)+(ny*dy+nv*dz)*e);
    return Math.min(3.7,(cos+.24*dy*e)*.57)*Math.min(1,dy*22);
  }

  function backsplash(l,center,width,base,top,work){
    const {f}=l,wood=work==="bakery",rand=rng32(15392+l.support);
    const stain=wood?"#ad774b":work==="water"?"#77a59d":"#d9cead";
    const mat=wood?"valeTimber":"ewerMarble";
    const tileH=(top-base)/4;
    const cols=wood?11:8,span=width/cols;
    fbox("plain",f,center,(base+top)/2,.005,width,top-base,.009,wood?"#38251c":"#76634a");
    // The normal rolls off at each edge and a dark bevel exposes the grout.
    // The wooden backing uses the same profile with unbroken vertical runs.
    const rows=wood?1:4;
    for(let j=0;j<rows;j++){
      const shift=!wood&&(j%2) ? .5:0;
      const h=(top-base)/rows-.003,y=base+(j+.5)*(top-base)/rows;
      for(let i=0;i<cols+shift;i++){
        const a=Math.max(0,i-shift),b=Math.min(cols,i+1-shift);
        const x=center+span*(a+b-cols)*.5,w=(b-a)*span-.0034;
        const g=new THREE.PlaneGeometry(w,h,5,wood?11:5);
        const {position:p,uv}=g.attributes;
        const light=g.userData.roomRadiance=new Float32Array(p.count*3);
        const variation=.87+rand()*.2,du=rand(),dv=rand();
        const skew=rand()*.002-.001;
        for(let k=0;k<p.count;k++){
          const ax=p.getX(k)/w,ay=p.getY(k)/h;
          const edge=Math.max(Math.abs(ax),Math.abs(ay))>.499;
          const px=Math.abs(ax)>.499?ax*w:ax*(w-.006)*5/3;
          const py=Math.abs(ay)>.499?ay*h:ay*(h-.006)*(wood?11/9:5/3);
          const lift=(edge?0:.003)+skew*ax;
          p.setXYZ(k,px,py,lift);
          uv.setXY(k,du+px*.86,dv+py*.73);
          const fall=Math.min(1,(y+py-base)*19);
          const dim=variation*(edge?.74:1)*(.35+.65*fall);
          const energy=irradiance(l,x+px,y+py,.012+lift,0,0,1);
          light.set([dim*(1+energy),dim*(1+.59*energy),dim*(1+.25*energy)],3*k);
        }
        g.computeVertexNormals();
        fput(mat,g,f,x,y,.012,stain);
      }
    }
    if(!wood)for(const sign of [-1,1]){
      fbox("metal",f,center,base+tileH+sign*.006,.016,width,.006,.004,
        work==="water"?"#2c545b":"#94452b");
    }
    for(const side of [-1,1])
      fbox("valeTimber",f,center+side*width*.5,(base+top)/2,.012,.017,top-base,.018,"#ae895f");
  }

  function underShelf(f,u,width,bottom,cabinet,work){
    if(!CUR_BID||Batch.omit)return;
    const pivot=((cabinet.x0+cabinet.x1)*.5-f.cx)*f.tx+
                ((cabinet.z0+cabinet.z1)*.5-f.cz)*f.tz;
    // All parts stay in the overlap between worktop and shelf, including
    // the off-centre shelving at the end of the bakery.
    const left=Math.max(u-width*.5+.022,pivot-.86);
    const right=Math.min(u+width*.5-.022,pivot+.86);
    const w=right-left,center=(left+right)*.5;
    if(w<.71)return;
    const l={f,u:center,y:bottom-.041,out:.113,half:Math.min(.542,w*.5-.084),
             support:CUR_BID-1,counter:cabinet.i,base:cabinet.h};
    mounts.push(l);
    backsplash(l,center,w,cabinet.h+.019,bottom+.004,work);
    const enamel=work==="water"?"#315565":work==="market"?"#254335":"#744431";
    const length=2*l.half;
    const xbar=(mat,h,v,w,a,d,c)=>fbox(mat,f,center,h,v,w,a,d,c,{tu:.63});
    xbar("metal",bottom-.006,.101,length+.112,.026,.091,enamel);
    xbar("metal",bottom-.021,.074,length+.063,.023,.012,"#9f743d");
    xbar("metal",bottom-.017,.146,length+.106,.012,.006,"#c8a564");
    const tube=new THREE.CylinderGeometry(.017,.017,length,12);
    fput("lamp",tube,f,center,l.y,l.out,"#ffdf9c",{rz:Math.PI/2});
    for(const s of [-1,1]){
      const x=center+s*(l.half+.018);
      fbox("metal",f,x,l.y+.014,l.out,.036,.046,.054,enamel);
      fput("metal",new THREE.CylinderGeometry(.023,.023,.009,12),
           f,x-s*.015,l.y,l.out,"#c4985b",{rz:Math.PI/2});
      fput("metal",new THREE.CylinderGeometry(.004,.004,.003,8),
           f,x,l.y+.011,.141,"#f4d38e",{rx:Math.PI/2});
    }
  }

  // Inside a tool cabinet the ledge, diffuser and receiving boards all
  // belong to the same wall. The two side stiles cut off the strip.
  function toolLight(f,u,y,bottom,wall){
    if(!CUR_BID||Batch.omit)return;
    const half=.417,out=.121;
    mounts.push({f,u,y,out,half,support:wall.i,counter:wall.i,base:bottom,stile:.567});
    fbox("metal",f,u,y+.026,out,.925,.028,.082,"#443025");
    fbox("metal",f,u,y+.009,out+.036,.908,.012,.008,"#c8a564");
    const tube=new THREE.CylinderGeometry(.017,.017,2*half,16);
    fput("lamp",tube,f,u,y,out,"#ffe6b1",{rz:Math.PI/2});
    for(const d of [-1,1]){
      fbox("metal",f,u+d*(half+.02),y+.002,out,.04,.045,.061,"#624532");
      fput("metal",new THREE.CylinderGeometry(.023,.023,.008,14),
        f,u+d*(half+.004),y,out,"#d7a362",{rz:Math.PI/2});
    }
  }

  // A rolled brass reflector on two arms attached to the cornice. The
  // glass hangs forward of the shelf noses so it can light the paper on
  // the lower bottles. The whole fitting leaves with the case's wall.
  function showcase(f,u,base,width,step,rows,wine){
    if(!CUR_BID||Batch.omit)return;
    const top=base+.024+rows*step,half=width*.348;
    const y=top+(wine?.032:.012),out=wine?.314:.283;
    mounts.push({f,u,y,out,half,support:CUR_BID-1,counter:CUR_BID-1,
      base,stile:width*.5,top,step});
    const brass=wine?"#b47d43":"#aa9261",lip="#e9c18b";
    const shade=wine?"#633829":"#355555";
    const spun=(x,h,v,r0,r1,len,col,axis="x",mat="metal")=>{
      const g=new THREE.CylinderGeometry(r0,r1,len,16);
      fput(mat,g,f,u+x,h,v,col,axis==="x"?{rz:Math.PI/2}:{rx:Math.PI/2});
    };
    for(const sign of [-1,1]){
      const x=sign*half*.78,foot=wine?.158:.15,reach=out-foot;
      // Drilled escutcheons sit on the board, never on the stonework.
      spun(x,y,foot+.003,.022,.022,.008,brass,"z");
      spun(x,y,foot+.011,.012,.017,.009,lip,"z");
      spun(x,y,foot+reach/2,.008,.009,reach,brass,"z");
      for(const side of [-1,1])
        spun(x+.014*side,y,foot+.008,.0021,.0021,.003,"#654627","z");
      spun(x,y,out-.056,.012,.009,.021,lip,"z");
      spun(sign*(half+.014),y,out,.044,.044,.012,brass);
      spun(sign*(half+.021),y,out,.023,.023,.004,lip);
      spun(sign*(half+.029),y,out,.009,.009,.013,brass);
    }
    // The open sector is centred on -Y after the quarter turn. A small
    // inside wall and two wired edges give the enamel a visible thickness.
    for(const [r,side] of [[.043,false],[.04,true]]){
      const shell=new THREE.CylinderGeometry(r,r,2*half+.022,24,1,true,-.55,Math.PI+1.1);
      if(side){
        const a=shell.index.array;
        for(let i=0;i<a.length;i+=3)[a[i],a[i+2]]=[a[i+2],a[i]];
        shell.computeVertexNormals();
      }
      fput("metal",shell,f,u,y,out,side?"#ffe5ab":shade,{rz:Math.PI/2});
    }
    for(const d of [-1,1])spun(0,y-.022,out+.036*d,.003,.003,2*half+.022,lip);
    spun(0,y,out,.017,.017,2*half,"#ffe5ba","x","lamp");
  }

  // Project the ray to the underside of the nearest shelf above a
  // receiver. The brass nose cuts a shadow into the recess. The 34 mm
  // width of the opal tube softens its edge towards the backing.
  function shelfTransmission(l,y,v){
    if(v>.177)return 0;
    const dy=l.y-y;
    const shelf=l.top-l.step*Math.max(0,Math.floor((l.top-y-.016)/l.step))-.016;
    if(shelf>=l.top-.017)return 1;
    const t=Math.max(0,Math.min(1,(shelf-y)/dy));
    const gap=v+(l.out-v)*t-.153;
    const q=Math.min(1,Math.max(0,.5+gap/(.009+.034*t)));
    return .12+.88*q*q*(3-2*q);
  }

  // The shaded guide sits entirely on the side of one stone tread.
  // Only its support drives the on/off state. The bottles stay grounded.
  function guide(room,layout,items){
    if(room.map!==0||![12,13].includes(room.id)||Batch.omit)return;
    const plot=vellaraDeliveryPlots(room,layout,items).find(p=>p.kind==="well");
    if(!plot)return;
    // Move up one tread. The sloping stringer dips by the full rise
    // before it reaches the low corner of each panel.
    const {riser,base}=plot;
    const p=room.parts.find(q=>q.role==="step"&&q.y0===riser.y0&&q.h>riser.h&&
      (Math.abs(q.z0-riser.z1)<.001||Math.abs(q.z1-riser.z0)<.001));
    if(!p)return;
    const f=facesOf(p).find(f=>f.nx===plot.f.nx&&f.nz===plot.f.nz);
    const y=Math.min(base+.942,riser.h-.278),half=.103,out=.089;
    if(!f||f.W<.306||y<base+.801)return;
    FerroOwners.withId(p.i+1,()=>{
      if(!CUR_BID)return;
      mounts.push({f,u:0,y,out,half,base,support:p.i,counter:p.i,guide:room});
      // Pressed bronze backplate, rolled visor and two slotted screws.
      const bar=(x,h,z,w,b,d,col)=>fbox("metal",f,x,y+h,z,w,b,d,col);
      bar(0,0,.008,.286,.154,.016,"#463024");
      bar(0,0,.016,.277,.129,.008,"#7a4c26");
      bar(0,.029,.073,.257,.023,.117,"#38291f");
      bar(0,.012,.131,.268,.019,.012,"#986739");
      bar(0,.02,.137,.27,.006,.006,"#e6ad5e");
      for(const s of [-1,1]){
        bar(s*.117,.001,.07,.027,.058,.099,"#774426");
        fput("metal",new THREE.CylinderGeometry(.021,.021,.008,16),
          f,s*.106,y,out,"#d9a669",{rz:Math.PI/2});
        for(const h of [-.045,.047]){
          fput("metal",new THREE.SphereGeometry(.006,10,6),
            f,s*.129,y+h,.021,"#f6c581",{sz:.49});
          bar(s*.129,h,.024,.008,.0018,.001,"#493224");
        }
      }
      fput("lamp",new THREE.CylinderGeometry(.017,.017,2*half,20),
        f,0,y,out,"#ffe0a0",{rz:Math.PI/2});
      // The riser is already in the slab's contact list. This adds a
      // small pool on the tiles and uses that same invalidation key.
      const run=BK.entryTiles?.vellaraRanges?.find(r=>r.feet.some(o=>o.i===p.i));
      if(run){
        const [x,z]=fpoint(f,0,out);
        run.lamps.push({x,z,owner:p.i,invRadius:3.23,power:.72});
      }
    });
  }

  // Compute this once per map build, after any index expansion. Resetting a
  // replay must restore the exact Float32 values, without repeated scaling.
  function finish(group,receivers){
    const runs=[],byId=[];
    for(const l of mounts){
      byId[l.counter+1]=l;
      // A single patch of light can span several breakable tread faces.
      // The fitting's support controls them together. The light cone
      // falls to zero before it reaches the next flight or the floor.
      if(l.guide)for(const p of l.guide.parts){
        if(p.role==="step"&&p.i>=0&&p.y0<l.base&&p.h<2.48)byId[p.i+1]=l;
      }
    }
    function shade(m,guide,first,last){
      const {position,normal,color,bid}=m.geometry.attributes;
      if(!color||!normal||(!guide&&!bid))return;
      const records=new Map();
      for(let i=first;i<last;i++){
        const l=guide||byId[bid.getX(i)];
        if(!l)continue;
        const y=position.getY(i);
        if(y<l.base-.013||y>=l.y)continue;
        const f=l.f,dx=position.getX(i)-f.cx,dz=position.getZ(i)-f.cz;
        const nx=normal.getX(i),nz=normal.getZ(i);
        const u=dx*f.tx+dz*f.tz;
        if(l.stile&&Math.abs(u-l.u)>l.stile)continue;
        const v=dx*f.nx+dz*f.nz;
        let power=irradiance(l,u,y,v,
          nx*f.tx+nz*f.tz,normal.getY(i),nx*f.nx+nz*f.nz);
        if(guide){
          // The short reflector throws a narrow cone along the face of
          // the flight. Include a little soft fill from the tiled floor.
          const radius=1.18*Math.max(.19,l.y-y);
          const cone=1/(1+(u*u+(v-l.out)**2)/(radius*radius));
          power=Math.min(4.1,7.34*power*cone);
        }
        if(!guide&&l.guide){
          const cross=Math.abs(u)/(.18+.67*(l.y-y));
          const q=Math.max(0,(Math.abs(u)-.68)/.39);
          power*=2.05*Math.max(0,1-q*q)/(1+cross*cross);
          power=Math.min(4.7,power);
        }
        if(l.step)power*=shelfTransmission(l,y,v);
        if(power<.01)continue;
        let r=records.get(l);
        if(!r)records.set(l,r={at:[],values:[]});
        const j=i*3,a=color.array;
        r.at.push(j);
        r.values.push(a[j],a[j+1],a[j+2],a[j]*(1+power),a[j+1]*(1+.59*power),a[j+2]*(1+.25*power));
      }
      for(const [l,r] of records)runs.push({color,support:l.support,on:false,
        at:Uint32Array.from(r.at),values:Float32Array.from(r.values)});
    }
    for(const m of group.children)shade(m,null,0,m.geometry.attributes.position.count);
    // As with the window term, select only this delivery's recorded
    // spans. A batch can also contain bottles in unrelated shops.
    for(const l of mounts)if(l.guide){
      for(const {mesh,span} of receivers.goods(group,l.guide)){
        const indexed=!!mesh.geometry.index;
        shade(mesh,l,indexed?span.vertex:span.index,indexed?span.end:span.stop);
      }
    }
    function update(removed){
      for(const r of runs){
        const on=!removed?.has(r.support);
        if(r.on===on)continue;
        const {at,values,color}=r,a=color.array;
        for(let i=0,j=on?3:0;i<at.length;i++,j+=6){
          const k=at[i];
          a[k]=values[j];a[k+1]=values[j+1];a[k+2]=values[j+2];
        }
        color.needsUpdate=true;
        r.on=on;
      }
    }
    update();
    active.set(group,{mounts,update});
  }
  function lighting(group){
    const update=active.get(group)?.update;
    update?.();
    return update;
  }
  return {begin,door,underShelf,toolLight,showcase,guide,finish,lighting,emitters:group=>active.get(group)?.mounts||[]};
})();
