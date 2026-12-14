// Dressing for the old town. All dimensions are in wall coordinates in metres.
// Keep the walkable centres and the reveals completely free. The only deep
// pieces are the existing, physically solid sideboards.
const vellaraFurnishings=(()=>{
  const brass="#d2a25a",bronze="#956338",iron="#2a3030",oak="#925f3e",
    walnut="#5b3929",ivory="#e5d4b1",linen="#d9c29d",ink="#233731";
  const spines=["#933e2c","#4b5940","#9e673a","#294453","#693a47","#472f24"];
  const bobbins=["#edd8ac","#98412b","#32484a","#376a6a","#a46740","#582932"];
  const shelfHeight={bottle:.364,thread:.193,books:.302,jar:.244};
  const tau=2*Math.PI;
  let stock;
  // Reuse these profiles as source geometry. The existing world batches
  // transform and combine their vertices, including any structural tag.
  function kit(){
    const turned=(points,n=9)=>new THREE.LatheGeometry(points.map(p=>new THREE.Vector2(...p)),n);
    return {
      cylinder:new THREE.CylinderGeometry(1,1,1,8),
      oval:new THREE.SphereGeometry(1,8,5),
      ring:new THREE.TorusGeometry(1,.107,5,15),
      wheel:new THREE.TorusGeometry(1,.048,6,40),
      bowl:turned([[.001,0],[.053,0],[.091,.019],[.128,.047],[.124,.051],
        [.088,.025],[.039,.012],[0,.012]],16),
    };
  }

  function fittings(f,u,base,rand){
    const add=(mat,g,x,y,z,c,o)=>fput(mat,g,f,u+x,base+y,z,c,o);
    function block(x,y,z,w,h,d,c=oak,mat="valeTimber",rz=0){
      fbox(mat,f,u+x,base+y,z,w,h,d,c,{tu:.56,tv:1.23,rz});
    }
    function post(x,y,z,r,h,c=brass,axis="y",mat="metal"){
      add(mat,stock.cylinder,x,y,z,c,{sx:r,sy:h,sz:r,rx:axis==="z"?tau/4:0,rz:axis==="x"?tau/4:0});
    }
    function hoop(x,y,z,r,c,shape="ring",mat="metal"){
      add(mat,stock[shape],x,y,z,c,{sx:r,sy:r,sz:r});
    }
    function ball(x,y,z,w,h,d,c,mat="plain"){
      add(mat,stock.oval,x,y,z,c,{sx:w,sy:h,sz:d});
    }
    function diagonal(ax,ay,bx,by,z,size,color,mat="metal"){
      block((ax+bx)/2,(ay+by)/2,z,Math.hypot(bx-ax,by-ay),size,size,color,mat,Math.atan2(by-ay,bx-ax));
    }
    const choose=colors=>colors[rand()*colors.length|0];
    function vessel(x,y,z,type,col){
      vellaraStock(add,x,y,z,type,col,rand);
    }
    function spool(x,y,z,col){
      vellaraBobbin(f,u+x,base+y,z,col);
    }
    function books(x,y,z,num){
      for(let i=0;i<num;i++){
        const w=.034+.034*rand(),h=.154+.1*rand();
        x+=w*.5;
        block(x,y+h/2,z,w,h,.121,choose(spines),"fabric");
        block(x,y+h-.002,z,w*.78,.004,.106,ivory,"plain");
        block(x,y+h-.043,z+.061,w*.98,.006,.002,brass,"metal");
        x+=w*.5+.004;
      }
    }

    // V-grooved backboards, projecting shelf noses and brass key pegs.
    // Maximum depth is 15 cm, even on the short returns of the wine annex.
    function shelves(width,mode,rows){
      const cell=shelfHeight[mode];
      const h=cell*rows+.069,edge=width/2-.023;
      block(0,h/2,.022,width-.016,h,.033,"#d1a574");
      for(let i=1;i<Math.ceil(width/.218);i++){
        block(width*(i/Math.ceil(width/.218)-.5),h/2,.04,.009,h,.005,"#3c281d","plain");
      }
      for(const x of [-edge,edge]){
        block(x,h/2,.082,.046,h,.129,"#e3b686");
        post(x,h-.079,.148,.011,.005,brass,"z");
        post(x,.075,.148,.011,.005,brass,"z");
      }
      for(let j=0;j<=rows;j++){
        const y=.024+j*cell;
        block(0,y,.085,width,j===rows?.046:.034,.131,"#ebc295");
        block(0,y-.013,.143,width,.012,.014,"#bb8751","plain");
        if(j===rows)break;
        const low=y+.017;
        if(mode==="books"){
          const sets=Math.max(1,Math.floor(width/.52)),span=(width-.1)/sets;
          for(let i=0;i<sets;i++)books(-edge+.032+span*i,low,.095,Math.floor(span/.075));
          continue;
        }
        const n=Math.floor((width-.112)/(mode==="jar"?.124:.113));
        const shade=choose([ink,"#693224","#676b3b","#46411f"]);
        for(let i=0;i<n;i++){
          if(i>2&&i<n-1&&rand()<.13)continue;
          const x=(i-(n-1)/2)*(width-.102)/n,z=.091+rand()*.006;
          if(mode==="thread")spool(x,low,z,bobbins[(i+j*2)%bobbins.length]);
          else vessel(x,low,z,mode,i%4?shade:choose(["#a55227",ink,"#7b3926"]));
        }
      }
      if(mode==="thread"){
        for(let i=-2;i<=2;i++)post(i*width*.17,-.038,.064,.013,.113,bronze,"z");
        vellaraSwatches(f,u,base,width);
        // Open shears on a brass hook.
        for(const s of [-1,1]){
          hoop(s*.032,-.091,.101,.035,iron);
          diagonal(s*.029,-.118,-s*.028,-.29,.102+s*.005,.014,"#918a79");
        }
        post(0,-.201,.115,.012,.009,brass,"z");
      }
    }

    function measure(){
      vellaraTailor(f,u,base,rand);
    }

    function food(x,bread){
      // Keep the original one choice per fruit tray, none for the bakery.
      const [cx,cz]=fpoint(f,u+x,.23),seed=hash3(cx,base,cz,461)*4294967296>>>0;
      MarketProduce.counter(cx,base,cz,seed,bread?null:choose(["citrus","lemon","apple"]));
      if(!bread)return;

      if(!MAT.vellaraCrust){
        const r=rng32(9371);
        const crust=canvasTex(256,256,(g,w,h)=>{
          g.fillStyle="#e4a25e";g.fillRect(0,0,w,h);
          // Mottled flour patches, toasted blisters and the smaller pores.
          for(let i=0;i<135;i++){
            const a=w*r(),b=h*r(),size=3+23*r();
            const patch=g.createRadialGradient(a,b,0,a,b,size);
            patch.addColorStop(0,i%3?"#ffecbf6d":"#7f351666");
            patch.addColorStop(1,"#f5d9a400");g.fillStyle=patch;
            g.fillRect(a-size,b-size,size*2,size*2);
          }
          for(let i=0;i<5400;i++){
            g.fillStyle=i%4?"#fff5d36b":"#5a230f70";
            g.fillRect(w*r(),h*r(),.55+r(),.7+1.15*r());
          }
        });
        const relief=reliefMaps(crust,.78,.65,.97);
        MAT.vellaraCrust=std({map:crust,normalMap:relief.n,roughnessMap:relief.r});
        SHARED_MATS.add(MAT.vellaraCrust);
        for(const tex of [crust,relief.n,relief.r])SHARED_TEX.add(tex);
        BK.vellaraCrust=new Batch();
      }
      if(!stock.baking){
        // A folded tea towel follows the inner taper, with two woven stripes.
        const towel=new THREE.PlaneGeometry(1,1,48,24);
        const P=towel.attributes.position,dye=new Float32Array(3*P.count);
        for(let i=0;i<P.count;i++){
          const a=P.getX(i)*2,b=P.getY(i)*2,d=Math.max(Math.abs(a),Math.abs(b));
          const crease=.004*Math.sin(a*14+b*3)+.003*Math.cos(23*b-2*a);
          const lift=d**8*(.049+.012*Math.cos(9*a-4*b));
          P.setXYZ(i,.138*a*Math.sqrt(1-b*b*.5),.078+crease+lift,-.138*b*Math.sqrt(1-a*a*.5));
          const gain=.59+.41*d;
          const edge=Math.abs(a)>.78&&Math.abs(a)<.87;
          dye.set([gain,gain*(edge?.22:1),gain*(edge?.16:1)],i*3);
        }
        towel.computeVertexNormals();
        // Cut three angled vents into each domed crust. Raised toasted lips
        // cast shadows across the pale crumb exposed inside each cut.
        function roll(j){
          const g=new THREE.PlaneGeometry(1,1,28,48);
          const {position:p,uv}=g.attributes,light=g.userData.roomRadiance=new Float32Array(p.count*3);
          for(let i=0;i<p.count;i++){
            const angle=p.getX(i)*tau,t=p.getY(i)*2,s=Math.sin(angle),c=Math.cos(angle);
            const dome=(1.000001-Math.abs(t)**2.8)**.56;
            const cut=t+.199*s+.033*Math.sin(4*angle+j);
            const gap=Math.abs(cut-.512*Math.max(-1,Math.min(1,Math.round(cut/.512))));
            const opening=Math.max(0,(c-.48)/.52);
            const crumb=opening*Math.exp(-((gap/.079)**2));
            const lip=opening*Math.exp(-(((gap-.108)/.051)**2));
            const radius=dome*(1+.028*Math.sin(5*angle+.76*j+2*t)+.105*lip-.19*crumb);
            p.setXYZ(i,-.034*s*radius,Math.max(-.031,.043*c*radius),t*(j?.105:.129));
            uv.setXY(i,uv.getX(i)+.1*j,uv.getY(i)+.17*j);
            const k=(.61+.88*Math.max(0,c))*(.78+.22*dome)*(1-.4*lip);
            light.set([k+.54*crumb,k+1.32*crumb,k+2.52*crumb],i*3);
          }
          g.computeVertexNormals();
          return g;
        }
        // A rosetta stamp presses a central button and six petals into
        // the risen dough. Pale splits follow the edges of each segment.
        const bun=new THREE.SphereGeometry(1,48,22);
        const p=bun.attributes.position,light=bun.userData.roomRadiance=new Float32Array(p.count*3);
        for(let i=0;i<p.count;i++){
          const a=p.getX(i),b=p.getZ(i),c=p.getY(i),t=Math.atan2(b,a);
          const radius=Math.hypot(a,b);
          const rim=Math.exp(-(((radius-.29)/.105)**2));
          const groove=radius>.29?Math.cos(t*3+.33*radius)**10:0;
          const split=Math.max(rim,groove)*Math.max(0,c);
          const scale=.056*(1-.12*groove+.021*Math.sin(5*t));
          p.setXYZ(i,a*scale,Math.max(-.028,.049*c-.011*split),b*scale);
          const k=(.65+.96*Math.max(0,c))*(1-.28*groove);
          light.set([k+.42*split,k+1.08*split,k+2.53*split],i*3);
        }
        bun.computeVertexNormals();
        stock.baking={towel,dye,bun,rolls:[roll(-1),roll(0),roll(1)]};
      }
      const {towel,dye,bun,rolls}=stock.baking;
      const P=towel.attributes.position,shade=towel.userData.roomRadiance=dye.slice();
      // The cloth darkens directly beneath this basket's individual rolls.
      // Compute before batching so each layout gets its own contact shadows.
      function contact(cx,cz,sx,sz){
        for(let k=0;k<P.count;k++){
          const dx=(P.getX(k)-cx)/sx,dz=(P.getZ(k)-cz)/sz;
          const gain=1-.94*Math.exp(-.88*(dx*dx+dz*dz));
          shade[3*k]*=gain;shade[3*k+1]*=gain;shade[3*k+2]*=gain;
        }
      }
      const r=rng32(seed),phase=r()*tau;
      for(let i=0;i<3;i++){
        if(x<0){
          const a=phase+tau*i/3,dx=.063*Math.cos(a),dz=.063*Math.sin(a);
          contact(dx,dz,.052,.052);
          add("vellaraCrust",bun,x+dx,.102,.23+dz,
            r()<.5?"#fff8e2":"#ffe8bf",{ry:r()*tau,rz:(r()-.5)*.14});
        }else{
          const dx=(i-1)*.069,dz=.008*r()-.004;
          contact(dx,dz,.034,i===1?.124:.101);
          add("vellaraCrust",rolls[i],x+dx,.108,.23+dz,
            r()<.5?"#fff0db":"#ffdab2",{ry:(r()-.5)*.054,rz:(r()-.5)*.17});
        }
      }
      add("fabric",towel,x,0,.23,ivory);
    }

    function account(){
      books(-.809,0,.175,6);
      for(let j=0;j<4;j++){
        const x=.574+rand()*.044,h=j*.036;
        block(x,h+.018,.202,.368,.036,.264,choose(spines),"fabric");
        block(x,h+.018,.337,.35,.022,.007,ivory,"plain");
      }
      // Open ledger, inkstand, pen and an adjustable library lamp.
      for(const s of [-1,1]){
        block(s*.101,.016,.256,.196,.031,.238,ivory,"plain",s*.027);
        for(let i=0;i<6;i++)block(s*.111,.034,.19+.026*i,.137,.002,.003,"#937c68","plain",s*.027);
      }
      post(.302,.028,.211,.047,.055,ink);
      diagonal(.302,.043,.36,.225,.211,.008,bronze);
      post(-.311,.022,.176,.079,.044,bronze);
      post(-.311,.209,.176,.011,.371,brass);
      diagonal(-.311,.374,-.136,.412,.176,.013,brass);
      post(-.136,.393,.176,.014,.048,brass);
      ball(-.136,.358,.176,.119,.073,.084,"#426252","metal");
      ball(-.136,.323,.176,.101,.046,.074,"#efce93");
    }

    function counter(work,tint){
      // Tall contents stay forward of the 46 mm picture-frame reveal.
      if(work==="thread")measure();
      else if(work==="books")account();
      else{
        vellaraCounter(f,u,base,work==="water");
        // Contact plane for the scale and produce is the new polished slab.
        vellaraBalance(f,u,base);
        food(-.605,work==="bakery");
        if(work==="market"||work==="bakery")food(.611,work==="bakery");
        else if(work==="water"){
          vellaraEwer(f,u+.583,base,.233);
          vessel(.79,0,.195,"bottle",ink);
        }else for(let i=0;i<4;i++)vessel(.445+i*.109,0,.187,
          "jar",choose([ink,"#572f1e","#9b5925"]));
      }
    }

    function clock(size,level){
      const s=size/1.43, axis=.61, high=level===2;
      const steel="#333431",oil="#211f1b",edge="#b69668",verdigris="#536253",cast="#745338";
      const strut=(x,y,z,w,h,d,c,m="metal",a=0)=>block(x*s,y*s,z,w*s,h*s,d,c,m,a);
      const bolt=(x,y,z,r,c=steel)=>post(x*s,y*s,z,r*s,.009,c,"z");
      // Cache turned profiles in wall coordinates. The wall can contract
      // in width and height but the available depth is fixed at 180 mm.
      function lathe(key,x,y,z,profile,c,segments=20){
        const g=stock[key]??=new THREE.LatheGeometry(profile.map(p=>new THREE.Vector2(...p)),segments);
        add("metal",g,x*s,y*s,z,c,{sx:s,sy:1,sz:s,rx:tau/4});
      }
      const bush=(x,y,z,r,c)=>post(x*s,y*s,z,r*s,.014,c,"z");
      for(const k of [-1,1]){
        strut(k*.608,.63,.033,.083,1.25,.063,"#936843","valeTimber");
        strut(0,.63+k*.539,.057,1.41,.097,.106,"#a97a50","valeTimber");
        strut(0,.63+k*.486,.064,1.37,.011,.102,steel);
        for(const t of [-1,1]){
          const x=k*.608,y=.63+t*.539;
          strut(x,y,.114,.054,.147,.008,"#49453c");
          bush(x,y,.122,.023,oil);
          bolt(x,y,.132,.015,edge);
          strut(x,y,.137,.021,.003,.002,oil,"metal",k*t*.72);
        }
      }
      // Sample involute flanks from the base circle through the pitch
      // point to the tip. Leave backlash and a deeper root for the mate.
      const modulePitch=.0165;
      function rim(n){
        const key="clockRim"+n;
        if(stock[key])return stock[key];
        const pitch=n*modulePitch/2,step=tau/n,pressure=tau/18;
        const root=pitch-1.23*modulePitch,tip=pitch+modulePitch;
        const base=pitch*Math.cos(pressure),inner=root-(n>30?.035:.022);
        const involute=a=>Math.tan(a)-a;
        const half=r=>.235*step+involute(pressure)-involute(Math.acos(Math.min(1,base/r)));
        const foot=Math.max(base,root+.003),flank=[
          [half(foot)+.053*step,root],[half(foot),foot],
          [half(pitch),pitch],[half(tip),tip]
        ];
        const profile=flank.map(([a,r])=>[-a,r]).concat(flank.reverse());
        const pos=[],rgb=[],indices=[],count=n*profile.length;
        // Separate normal seams at the chamfers. Oil collects on the
        // inner lip and at the roots, with polish on working tooth tips.
        const sections=[
          [inner,-.018,.38],[0,-.018,.48],[0,.014,.71],
          [-.002,.017,1.27],[inner+.005,.017,.82],
          [inner+.002,.016,.43],[inner,.013,.98],[inner,-.018,.35]
        ];
        for(let band=0;band<sections.length-1;band++){
          const start=pos.length/3;
          for(let i=0;i<count;i++){
            const [da,r]=profile[i%profile.length],a=da+Math.floor(i/profile.length)*step;
            const wear=(r-root)/(tip-root),ca=Math.cos(a),sa=Math.sin(a);
            const patina=Math.max(0,.55*Math.sin(9*a)+.37*Math.cos(21*a)+.25*Math.sin(83*a));
            for(const k of [band,band+1]){
              const [radius,z,light]=sections[k],outer=radius<=0;
              const rho=outer?r+radius:radius;
              const age=patina*(outer?.53*(1-wear):.82);
              const v=light*(outer?.64+.64*wear:1)*(.91+.09*Math.sin(197*a));
              pos.push(rho*ca,rho*sa,z);
              rgb.push(v*(1-.76*age),v*(1-.24*age),v*(1+.66*age));
            }
            const p=start+i*2,q=start+((i+1)%count)*2;
            indices.push(p,q,q+1,p,q+1,p+1);
          }
        }
        const g=new THREE.BufferGeometry();
        g.setAttribute("position",new THREE.Float32BufferAttribute(pos,3));
        g.setIndex(indices);
        g.computeVertexNormals();
        g.userData.roomRadiance=new Float32Array(rgb);
        return stock[key]=g;
      }
      const main=high?40:44,pinion=high?24:20;
      const left=-.214,right=left+(main+pinion)*modulePitch/2;
      function wheel(x,n,phase,tint,large){
        const r=n*modulePitch/2,reach=r-(large?.054:.041);
        const z=.12;
        strut(x,.63,.037,.081,1.04,.058,steel);
        strut(x,axis,.073,.166,.165,.037,"#45443e");
        for(const k of [-1,1]){
          strut(x,axis+k*.438,.068,.131,.095,.042,cast);
          bolt(x,axis+k*.438,.092,.018,steel);
        }
        // Only the main arbor carries a deep, cable-wound drum.
        if(large){
          lathe("clockDrum",x,axis,.065,[[.064,-.031],[.177,-.031],[.18,-.026],
            [.18,-.021],[.157,-.018],[.157,.016],[.18,.019],[.18,.025],[.176,.028],[.061,.028]],cast,36);
          for(let i=0;i<6;i++)
            lathe("clockWinding",x,axis,.048+i*.006,[[.157,-.003],[.163,-.002],[.163,.001],[.157,.003]],i%2?oil:"#41392f",36);
        }
        add("metal",rim(n),x*s,axis*s,z,tint,{sx:s,sy:s,sz:1,rz:phase*tau/n});
        const arms=large?high?8:6:5;
        for(let i=0;i<arms;i++){
          const a=(i+.18+phase)*tau/arms,dx=Math.cos(a),dy=Math.sin(a);
          const rib=(p,w,h,d,depth,col)=>strut(x+dx*p,axis+dy*p,depth,w,h,d,col,"metal",a);
          rib(reach/2,reach+.005,large?.033:.025,.023,z,tint);
          rib(reach/2,reach-.01,.009,.006,z+.013,edge);
          rib(reach-.008,.021,large?.056:.036,.028,z,cast);
          bolt(x+dx*(reach-.009),axis+dy*(reach-.009),z+.016,large?.009:.006,steel);
        }
        post(x*s,axis*s,.107,.038*s,.11,oil,"z");
        lathe("clockBearing",x,axis,.114,[[.032,-.018],[.06,-.018],[.069,-.011],
          [.069,.021],[.065,.026],[.057,.026],[.055,.03],[.042,.03],[.042,.02],[.032,.02]],tint,28);
        bush(x,axis,.14,.041,oil);
        bush(x,axis,.151,.029,edge);
        bush(x,axis,.163,.021,steel);
        bolt(x,axis,.173,.012,cast);
        for(let i=0;i<6;i++){
          const a=i*tau/6;
          bolt(x+.05*Math.cos(a),axis+.05*Math.sin(a),.146,.006,oil);
        }
      }
      wheel(left,main,0,high?"#b28a53":"#a0764a",true);
      wheel(right,pinion,.5,high?"#805f42":"#b58e58",false);
      // Braced front bearing and a short winding crank on the pinion.
      strut(left,.366,.155,.04,.485,.02,steel);
      strut(left,.163,.141,.128,.047,.05,verdigris);
      for(const k of [-1,1])bolt(left+.046*k,.163,.17,.012,cast);
      strut(right+.043,axis-.074,.164,.175,.018,.012,"#644d38","metal",-tau/6);
      bolt(right+.086,axis-.148,.174,.017,oil);
      // The return line leaves the sheave tangentially and terminates
      // at the weight eye. Collars break up the mass of the turned weight.
      const px=.491,py=.978,cx=px+.081,cy=high?.421:.286;
      strut(px,1.045,.064,.048,.214,.039,steel);
      post(px*s,py*s,.099,.025*s,.103,oil,"z");
      lathe("clockSheave",px,py,.119,[[.018,-.015],[.08,-.015],[.086,-.012],[.086,-.006],
        [.076,-.003],[.076,.003],[.086,.006],[.086,.012],[.08,.015],[.018,.015]],cast,24);
      bolt(px,py,.152,.014,edge);
      const cable=(x,lo)=>post(x*s,(lo+py)*s/2,.119,.004,(py-lo)*s,"#413324");
      cable(cx,cy+.132);
      cable(px-.081,axis+(pinion*modulePitch/2-.029));
      hoop(cx*s,(cy+.118)*s,.119,.018*s,steel);
      const weight=stock.clockWeight??=new THREE.LatheGeometry([
        [0,-.104],[.038,-.104],[.047,-.095],[.047,-.082],[.043,-.077],[.043,.074],
        [.048,.08],[.048,.094],[.027,.102],[.01,.108],[0,.108]
      ].map(p=>new THREE.Vector2(...p)),20);
      add("metal",weight,cx*s,cy*s,.119,"#846443",{sx:s,sy:s,sz:s});
      for(const k of [-1,1]){
        post(cx*s,(cy+k*.077)*s,.119,.047*s,.008*s,edge);
        post(cx*s,(cy+k*.064)*s,.119,.044*s,.005*s,oil);
      }
      post(cx*s,cy*s,.119,.044*s,.032*s,verdigris);
    }
    return {shelves,counter,clock};
  }

  // Reserve the exact mounted prints, signs and sconces. Keep wall racks
  // clear of the return walls and any adjacent cabinet at a corner.
  function wallSpace(storey){
    const {runs,dressing,lamps}=storey,open=[];
    for(const {f,a,z} of runs){
      const obstacles=dressing.filter(p=>p.f===f).map(p=>[p.u,p.w*.5+.103]);
      for(const l of lamps)if(l.run.f===f)obstacles.push([l.run.u,.167]);
      obstacles.sort((a,b)=>(a[0]-a[1])-(b[0]-b[1]));
      const end=Math.min(z,f.W/2-.19);
      let start=Math.max(a,-f.W/2+.19);
      function span(to){
        const w=to-start;
        if(w>.675)open.push({f,w,u:start+w*.5});
      }
      for(const [u,r] of obstacles){
        span(Math.min(u-r,end));
        start=Math.max(start,u+r);
      }
      span(end);
    }
    return open.sort((l,r)=>r.w-l.w);
  }

  // Shopkeepers' lithographs. One paper atlas, four 384 × 512 prints per row.
  function tradePrints(g,w,h){
    const r=rng32(9837),paper="#f3dfa9";
    const text=(s,y,size,c,face="bold serif")=>{
      g.font=face.replace(" ", " "+size+"px ");g.textAlign="center";
      g.fillStyle=c;g.fillText(s,192,y,312);
    };
    function oval(x,y,a,b,t,c){
      g.fillStyle=c;g.beginPath();g.ellipse(x,y,a,b,t,0,tau);g.fill();
    }
    const labels=[
      ["VIGNETI","Riserva","COLLI DI VELLARA"],
      ["PANIFICIO","Pane caldo","OGNI MATTINA"],
      ["AGRUMI","Arance","DALL’AGRUMETO"],
      ["SORGENTE","Acqua pura","FONTE DI VELLARA"],
      ["REGATA","La Marina","CIRCOLO VELICO"],
      ["PORTICO","Pesce fresco","DEL GOLFO"],
      ["SARTORIA","Su misura","DAL 1896"],
      ["PIAZZA","Festa","DELLE CAMPANE"]
    ];
    g.save();g.scale(w/1536,h/1024);
    for(const [i,[name,main,foot]] of labels.entries()){
      const [,,,ink,sun]=VELLARA_PRINTS[i];
      g.save();g.translate(384*(i%4),512*(i>>2));
      g.fillStyle=paper;g.fillRect(0,0,384,512);
      g.strokeStyle=ink;g.lineWidth=5;g.strokeRect(17,17,350,478);
      g.lineWidth=1.5;g.strokeRect(24,24,336,464);
      text(name,90,54,ink);text("•   V E L L A R A   •",121,17,ink);
      g.save();g.beginPath();g.rect(34,138,316,219);g.clip();
      g.fillStyle=ink;g.fillRect(34,138,316,219);
      oval(245,233,81,81,0,sun);
      // Layered hillside silhouettes, campanile and cypress trees.
      for(let j=0;j<3;j++){
        g.fillStyle=[paper,sun,"#273e36"][j];
        g.beginPath();g.moveTo(32,361);
        for(let x=32;x<=352;x+=4)g.lineTo(x,255+27*j+21*Math.sin(x*.012+j*3));
        g.lineTo(352,361);g.fill();
      }
      g.fillStyle="#58372e";g.fillRect(262,202,19,61);g.fillRect(273,231,32,27);
      g.beginPath();g.moveTo(259,203);g.lineTo(272,180);g.lineTo(284,203);g.fill();
      g.fillStyle=paper;g.fillRect(269,207,5,9);
      for(const x of [221,236,315])oval(x,235,5,16+r()*15,0,"#273e36");
      for(let k=0;k<10;k++){
        g.beginPath();g.moveTo(260+k*5,308);g.lineTo(139+k*35,360);
        g.strokeStyle="#dbc782";g.lineWidth=2;g.stroke();
      }
      if(i===0){
        // Two-tone grape cluster with individual chalk highlights.
        for(let k=0;k<6;k++)oval(145,190,62,16,k*.5,"#7d994f");
        for(let j=0;j<5;j++)for(let n=0;n<5-j;n++){
          const x=83+n*31+j*16+r()*6,y=201+j*28+r()*9;
          oval(x,y,18,19,0,"#3a1b2e");
          oval(x-2,y-3,15,14,0,n%2?"#ae4850":"#944453");
          oval(x-7,y-8,5,3,-.38,"#f4bd8a");
        }
      }else if(i===1){
        for(let k=-1;k<2;k++){
          const x=135+k*41;
          oval(x,247,30,84,.43,"#794621");oval(x-3,241,27,79,.43,sun);
          for(let j=-1;j<2;j++)oval(x-j*13,242+j*30,19,4,-.26,paper);
        }
      }else if(i===2){
        for(let j=0;j<3;j++){
          const x=[105,163,136][j],y=[236,215,289][j];
          oval(x+15,y-44,36,11,-.58,"#719752");
          oval(x,y,47,47,0,"#b95424");oval(x-4,y-5,44,43,0,"#fba832");
          oval(x-22,y-26,12,5,-.62,paper);
        }
      }else if(i===3){
        oval(132,269,54,62,0,"#326b85");
        oval(132,269,45,57,0,paper);
        g.fillStyle=paper;g.fillRect(104,184,56,81);
        oval(132,184,36,7,0,"#79b0b8");
        for(let n=0;n<3;n++)oval(132,254+15*n,46,5,0,ink);
      }else if(i===5){
        for(let j=0;j<3;j++){
          const cy=194+j*54;
          oval(146,cy,73,21,0,paper);oval(136,cy-7,56,12,0,"#6999a0");
          oval(95,cy-2,6,6,0,ink);
          g.fillStyle=paper;g.beginPath();g.moveTo(196,cy);
          g.lineTo(246,cy-19);g.lineTo(246,cy+19);g.fill();
        }
      }else{
        g.fillStyle=paper;g.beginPath();g.moveTo(142,166);g.lineTo(72,286);g.lineTo(142,286);g.fill();
        g.beginPath();g.moveTo(151,182);g.lineTo(200,286);g.lineTo(151,286);g.fill();
        oval(140,300,78,10,0,sun);
      }
      g.restore();
      text(main,423,61,ink,"italic serif");text(foot,467,21,ink);
      g.restore();
    }
    g.restore();
    for(let i=0;i<24000;i++){
      g.fillStyle=i%3?"#85583123":"#fff1ce49";g.fillRect(w*r(),h*r(),.7+r()*2,1+r());
    }
  }

  // A shallow, framed local print on the closed side of a straight stair.
  // Slice the paper and rails at the same planes as the destructible steps.
  function stairReturn(room,trade){
    if(!room.edge||room.routes[0]?.length!==2)return;
    const side=(room.edge[0]==="+"?"-":"+")+room.edge[1];
    const flight=room.parts.filter(p=>p.role==="step"&&p.y0===0)
      .map(p=>({p,f:facesOf(p).find(f=>f.id===side)}));
    const steps=flight.filter(({p})=>p.h>=1.7);
    if(!steps.length)return;
    const center=f=>f.cx*f.tx+f.cz*f.tz;
    const lo=Math.min(...steps.map(({f})=>center(f)-f.W/2));
    const hi=Math.max(...steps.map(({f})=>center(f)+f.W/2));
    const width=Math.min(.99,hi-lo-.118);
    if(width<.69)return;
    const height=width*4/3,mid=(lo+hi)/2,y=.91;
    oasisWaterSkin("vellaraTrades",2048,1024,tradePrints,.85,0);
    for(const {p,f} of flight)FerroOwners.withId(p.i+1,()=>{
      // Stop the skirting at each masonry joint and cap the exposed noses.
      fbox("valeTimber",f,0,.072,.009,f.W-.001,.112,.019,walnut,{tu:.45});
      fbox("metal",f,0,.13,.013,f.W-.001,.009,.015,bronze);
      fbox("valeTimber",f,0,p.h-.032,.006,f.W-.003,.057,.013,oak,{tu:.6});
      fbox("metal",f,0,p.h-.062,.008,f.W-.004,.007,.011,brass);
    });
    for(const {p,f} of steps)FerroOwners.withId(p.i+1,()=>{
      const u=mid-center(f),a=Math.max(-width/2,-f.W/2-u),b=Math.min(width/2,f.W/2-u);
      if(b-a<.0001)return;
      const span=b-a,x=u+(a+b)/2;
      const panel=new THREE.PlaneGeometry(span,height);
      const uv=panel.attributes.uv;
      for(let i=0;i<uv.count;i++){
        const s=.5+(a+uv.getX(i)*span)/width,t=uv.getY(i);
        uv.setXY(i,(trade%4+.008+.984*s)/4,(1-(trade>>2)+.008+.984*t)/2);
      }
      fput("vellaraTrades",panel,f,x,y,.008,"#fffae9");
      for(const sign of [-1,1]){
        fbox("valeTimber",f,x,y+sign*(height/2-.021),.014,span,.042,.027,walnut);
        fbox("metal",f,x,y+sign*(height/2-.042),.022,span,.007,.015,brass);
        if(sign<0?a>-width/2:b<width/2)continue;
        const end=u+sign*(width/2-.021);
        fbox("valeTimber",f,end,y,.014,.042,height-.084,.027,walnut);
        fbox("metal",f,end-sign*.021,y,.022,.007,height-.09,.015,brass);
      }
    });
  }

  // Align the beams with the stair opening. Each length is split at an
  // actual slab boundary, so a broken floor cannot leave the joist in place.
  function rafters(room,storey,tint){
    const b=room.box,t=room.thickness,{floor,level,top}=storey;
    if(top-floor<2.43||Math.min(b.w,b.d)<2.1)return;
    const alongX=room.edge.endsWith("x"),sign=room.edge[0]==="+"?1:-1;
    const f=face("lintel",b.cx,b.cz,alongX?0:1,alongX?1:0,alongX?b.w:b.d);
    const width=f.W-2*t,depth=(alongX?b.d:b.w)-2*t;
    const span=room.stairZone;
    const clear=!span?width:width-(alongX?span.x1-span.x0:span.z1-span.z0);
    const center=(alongX?-sign:sign)*(width-clear)/2;
    const rows=Math.max(2,Math.round(depth/1.79));
    const slabs=level===room.levels.length-1?room.roofs:room.parts.filter(p=>p.role==="floor"&&Math.abs(p.y0-top)<.002);
    const beamH=Math.min(.144,top-floor-2.416);
    if(beamH<.044)return;
    for(let i=0;i<rows;i++){
      const z=depth*((i+.5)/rows-.5);
      const lo=center-clear/2,hi=center+clear/2;
      const [x0,z0]=fpoint(f,0,z);
      const seams=[lo,hi];
      for(const p of slabs||[]){
        if(!(alongX?(z0>=p.z0&&z0<=p.z1):(x0>=p.x0&&x0<=p.x1)))continue;
        for(const a of alongX?[p.x0-b.cx,p.x1-b.cx]:[b.cz-p.z1,b.cz-p.z0]){
          if(a>lo+.003&&a<hi-.003)seams.push(a);
        }
      }
      seams.sort((a,b)=>a-b);
      for(let j=1;j<seams.length;j++){
        const w=seams[j]-seams[j-1];
        if(w<.002)continue;
        const u=seams[j]-.5*w;
        const [x,v]=fpoint(f,u,z);
        FerroOwners.withId(FerroOwners.at(x,top+.009,v),()=>{
          fbox("valeTimber",f,u,top-beamH*.5,z,w,beamH,.124,tint,{tu:1.2});
          fbox("wood",f,u,top-beamH-.009,z,w,.018,.117,"#855c3b",{tu:.76});
          if(w>.814)for(const s of [-1,1]){
            fbox("metal",f,u+s*(w/2-.152),top-beamH*.5-.014,z,.067,beamH+.028,.131,"#544631");
          }
        });
      }
      if(i!==Math.floor(rows/2)||top-floor<2.85||clear<2.58)continue;
      const [x,v]=fpoint(f,center,z);
      const y=top-beamH-.018,drop=Math.min(.81,y-floor-2.39);
      if(drop<.15)continue;
      FerroOwners.withId(FerroOwners.at(x,top+.009,v),()=>{
        const mount=(mat,g,h,c,o)=>fput(mat,g,f,center,y-h,z,c,o);
        mount("metal",stock.cylinder,.034,bronze,{sx:.062,sy:.068,sz:.062});
        mount("metal",stock.cylinder,drop*.5,iron,{sx:.009,sy:drop,sz:.009});
        mount("metal",stock.cylinder,drop,brass,{sx:.047,sy:.081,sz:.047});
        mount("metal",new THREE.CylinderGeometry(.052,.195,.108,16),drop+.08,ivory);
        mount("metal",stock.wheel,drop+.134,bronze,{sx:.193,sy:.193,sz:.193,rx:tau/4});
        mount("lamp",stock.oval,drop+.139,"#ffe3ab",{sx:.161,sy:.042,sz:.161});
      });
    }
  }

  return function vellaraFurnishings(room,S,layout){
    if(MAPID!==0||!layout)return;
    stock??=kit();
    const trade=VELLARA_PRINTS.findIndex(([key])=>room.name.includes(key));
    if(trade>=0)stairReturn(room,trade);
    const ground=["wine","bakery","market","water","books","market","thread","clock"][trade]||"books";
    const tint=mixHex(S.door,"#795438",.75);
    for(const storey of layout){
      const {sides,level,floor,top}=storey;
      const rand=rng32(8507*room.id+11331*level);
      const work=ground==="clock"||!level?ground:
        (ground==="thread"||ground==="market"||ground==="bakery"&&room.id%2?"thread":"books");
      const p=room.parts.find(p=>p.role==="cabinet"&&Math.abs(p.y0-floor)<.001);
      if(p){
        const {f,bays}=sides.find(s=>s.f.id===p.face);
        const u=((p.x0+p.x1)*.5-f.cx)*f.tx+((p.z0+p.z1)*.5-f.cz)*f.tz;
        if(!bays.some(d=>Math.abs(u-d.u)<d.width*.5+.91)){
          const slab=work==="market"||work==="bakery"||work==="water";
          FerroOwners.withId(p.i+1,()=>fittings(f,u,p.h+(slab?.018:0),rand).counter(work,S.stone));
        }
      }
      const bays=wallSpace(storey);
      const ok=(p&&bays.find(b=>b.f.id===p.face&&b.w>1.05&&
        Math.abs(b.u-((p.x0+p.x1)*.5-b.f.cx)*b.f.tx-((p.z0+p.z1)*.5-b.f.cz)*b.f.tz)<1.25));
      const primary=ok||bays[0];
      const secondary=bays.find(b=>b!==primary&&b.f!==primary.f&&b.w>1.36);
      function place(slot,accent){
        if(!slot)return;
        const {f,u,w}=slot,[x,z]=fpoint(f,u,-.016);
        FerroOwners.withId(FerroOwners.at(x,floor+1.61,z),()=>{
          if(work==="clock"){
            const width=Math.min(w,1.74);
            fittings(f,u,floor+1.01,rand).clock(width,level);
            return;
          }
          const mode=accent?(ground==="wine"?"jar":"books"):
            work==="bakery"?"jar":work==="thread"||work==="books"?work:
            work==="water"||work==="wine"||room.id%2?"bottle":"jar";
          const height=top-floor,above=p&&p.face===f.id;
          const bottom=above?(work==="thread"?1.68:1.433):mode==="thread"?1.409:1.027;
          const step=shelfHeight[mode];
          const n=Math.min(accent?1:!level&&ground==="wine"?3:2,Math.floor((height-bottom-.224)/step));
          if(n<1)return;
          const width=Math.min(w,accent?1.024:ground==="wine"?2.08:1.52);
          fittings(f,u,floor+bottom,rand).shelves(width,mode,n);
          if(work==="wine")vellaraCellar.casework(f,u,floor+bottom,width,mode,step,n);
        });
      }
      place(primary,false);
      if(work!=="clock"&&room.box.w*room.box.d>=36)place(secondary,true);
      if(work==="wine")vellaraCellar.dress(room,storey,bays,primary,secondary,p);
      rafters(room,storey,tint);
    }
  };
})();
