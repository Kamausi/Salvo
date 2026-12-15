// Two local citrus growers and the spring houses share one sheet of printed
// and fired colour. The lower two rows are cut on actual mortar joints.
function vellaraProvisionsSheet(g,w,h){
  const rand=rng32(51093),pi=Math.PI;
  function ellipse(x,y,a,b,t,c){
    g.fillStyle=c;g.beginPath();g.ellipse(x,y,a,b,t,0,pi*2);g.fill();
  }
  function stroke(x,y,a,b,d,c){
    g.strokeStyle=c;g.lineWidth=d;g.beginPath();g.moveTo(x,y);g.lineTo(a,b);g.stroke();
  }
  function words(s,x,y,size,c,font="bold",width=640){
    g.textAlign="center";g.font=font+" "+size+"px serif";g.fillStyle=c;g.fillText(s,x,y,width);
  }
  function leaf(x,y,a,l,d,c,vein){
    g.save();g.translate(x,y);g.rotate(a);
    g.fillStyle=c;g.beginPath();g.moveTo(0,0);
    g.bezierCurveTo(l*.25,-d,l*.6,-d*.93,l,0);
    g.bezierCurveTo(l*.7,d*.72,l*.24,d,0,0);g.fill();
    if(vein){
      stroke(0,0,l*.88,-.8,2.6,vein);
      for(let i=1;i<5;i++)stroke(i*l/6,0,(i+.8)*l/6,(i%2?1:-1)*d*.38,1.8,vein);
    }
    g.restore();
  }
  for(const east of [false,true]){
    g.save();g.translate(east?768:0,0);
    const cream="#ffe8ae",dark=east?"#1a4844":"#143951",sky=east?"#439c9a":"#4295a7";
    const vivid=east?"#bd3530":"#d74b18",light=east?"#ffe240":"#ff9a13";
    // Salt-faded letterpress. A branch reaches out over the coastline, past
    // the key line. Carry the original grain through the solid inks below.
    g.fillStyle=cream;g.fillRect(0,0,768,960);
    for(const gap of [25,41]){
      g.strokeStyle=gap===25?dark:vivid;g.lineWidth=gap===25?11:4;
      g.strokeRect(gap,gap,768-2*gap,960-2*gap);
    }
    g.fillStyle=dark;g.fillRect(52,52,664,172);g.fillRect(52,751,664,157);
    const name=east?"LIMONI":"ARANCE";
    words(name,388,189,140,vivid);words(name,384,183,140,cream);
    words(east?"Costa d’Oro":"Conca d’Oro",384,834,76,cream,"bold italic");
    words("V E L L A R A",384,887,41,light);
    for(const x of [149,619]){
      stroke(x-52,874,x+52,874,4,cream);ellipse(x,874,11,11,0,light);
    }
    g.save();g.beginPath();g.rect(52,234,664,507);g.clip();
    g.fillStyle=sky;g.fillRect(52,234,664,507);
    ellipse(581,367,89,89,0,"#ffd45d");
    for(let i=0;i<9;i++)stroke(59,238+i*19,242+104*rand(),238+i*19,2,"#d3ffdf77");
    for(let j=0;j<2;j++){
      g.fillStyle=j?"#358073":"#d9be71";g.beginPath();g.moveTo(30,606);
      for(let i=0;i<68;i++)g.lineTo(34+i*11,458+j*78+23*Math.sin(.13*i+j)+6*rand());
      g.lineTo(758,620);g.fill();
    }
    for(let i=0;i<30;i++){
      const x=442+rand()*256,y=500+rand()*78;
      g.fillStyle=cream;g.fillRect(x,y,31,38);
      g.fillStyle=vivid;g.fillRect(x-2,y,35,5);
      g.fillStyle=dark;g.fillRect(x+14,y+9,6,12);
    }
    g.fillStyle=cream;g.fillRect(581,446,27,64);
    g.fillStyle=vivid;g.fillRect(577,445,35,9);ellipse(594,443,14,17,0,vivid);
    g.fillStyle=dark;g.fillRect(590,459,9,18);g.fillRect(0,589,768,160);
    for(let i=0;i<57;i++){
      const x=442+290*rand(),y=594+143*rand();
      stroke(x,y,x+23+rand()*61,y,2+rand()*5,i%4?sky:"#ecd9a1");
    }
    g.restore();
    stroke(71,264,441,404,16,"#613c25");
    for(const [x,y,a,l,d] of [[192,306,-.27,260,77],[210,312,1.03,202,88],
      [226,327,2.6,192,61],[370,375,-.34,184,56],[419,398,.82,213,62],[252,481,2.29,225,72]]){
      leaf(x+5,y+9,a,l,d,dark);leaf(x,y,a,l,d,"#336335","#d5c567");
    }
    for(const [x,y,r,a] of [[225,508,132,-.23],[413,530,157,.32]]){
      g.save();g.translate(x,y);g.rotate(a);
      if(east){
        g.scale(.87,1.1);
        ellipse(0,r*.98,28,24,0,"#d98a1a");ellipse(0,-r*.96,27,23,0,"#d98a1a");
      }
      ellipse(6,9,r+4,r+5,0,dark);
      ellipse(0,0,r,r,0,east?"#d98a1a":"#cc3510");
      ellipse(-13,-17,r-11,r-17,0,light);
      ellipse(-44,-51,r*.56,r*.48,-.56,east?"#fff3a7":"#ffca36");
      for(let i=0;i<173;i++){
        const t=rand()*pi*2,b=rand()*r*.95;
        ellipse(b*Math.cos(t),b*Math.sin(t),1.2+rand()*2.7,1,0,i%3?"#81341852":"#fff3a792");
      }
      for(let i=0;i<5;i++)leaf(-12,-r+14,.65*i,42,13,"#406038");
      g.restore();
    }
    for(const [x,y] of [[132,373],[503,382],[156,649]]){
      for(let i=0;i<5;i++)leaf(x,y,pi*.4*i,33,21,"#fff6d1");
      ellipse(x,y,9,9,0,"#e7a338");
    }

    // A separately glazed daisy border and transfer for the two local
    // bottlers. Each well has its own cobalt or malachite glaze.
    const ink=east?"#124479":"#114f50",pale=east?"#62b9c2":"#98b875";
    const ochre="#e9a236",white="#fff2d5";
    function flower(x,y,r){
      g.save();g.translate(x,y);g.scale(r,r);
      for(let j=0;j<8;j++){
        g.rotate(pi/4);
        leaf(5,0,0,55,23,ink);leaf(14,0,0,40,13,pale);leaf(19,0,0,27,6,white);
      }
      ellipse(0,0,16,16,0,ink);ellipse(0,0,12,12,0,ochre);ellipse(-2,-3,6,6,0,white);
      g.restore();
    }
    g.fillStyle=white;g.fillRect(0,960,768,576);
    for(let i=0;i<4;i++){
      const x=96+i*192;
      flower(x,1056,.88+.17*rand());
      for(const s of [-1,1]){
        leaf(x+s*92,1056,s===1?pi:0,31,16,ochre);
        for(const v of [-1,1]){
          leaf(x+88*s,1056+59*v,Math.atan2(-v,-s),46,23,ink);
          ellipse(x+49*s,1056+41*v,6,6,0,ochre);
        }
      }
    }
    for(const y of [977,1135,1171,1517]){
      stroke(0,y,768,y,19,ink);stroke(0,y,768,y,3,pale);
      const b=y<1056||y>1152&&y<1344?y+15:y-15;
      stroke(0,b,768,b,5,ochre);
    }
    for(const x of [19,749])stroke(x,1161,x,1527,19,ink);
    flower(384,1231,.52);
    for(const d of [-1,1]){
      for(const y of [1231,1440]){
        stroke(384+d*46,y,384+d*277,y,4,ochre);
        leaf(384+d*269,y,Math.atan2(.47,-d),68,21,pale);
        leaf(384+d*243,y,Math.atan2(-.47,-d),66,21,ink);
      }
      flower(384+d*298,1337,.83);
    }
    words("ACQUA",384,1329,98,ink,"bold",467);
    words(east?"della Fonte":"del Pozzo",384,1420,62,ink,"bold italic",422);
    ellipse(384,1452,12,12,0,ochre);
    g.restore();
  }
  const im=g.getImageData(0,0,w,h),p=im.data;
  for(let y=0,i=0;y<h;y++){
    const stroke=rand()-.5;
    for(let x=0;x<w;x++,i+=4){
      const ink=y<960;
      const dust=(rand()-rand())*(ink?33:19)+stroke*(ink?8:3);
      const fleck=rand()<(ink?.012:.003)?(rand()-.38)*137:0;
      for(let c=0;c<3;c++)p[i+c]+=dust+fleck;
    }
  }
  g.putImageData(im,0,0);
}

const vellaraProvisions=(()=>{
  const {PI,cos,sin,abs,exp,max,min}=Math;
  const wood="valeTimber",brass="ewerBrass",glaze="vellaraBottega",cotton="vellaraDuck";
  const dark="#56301e",oak="#a16535",lip="#d89c59",gold="#ffcf7f",bronze="#ba7436",copper="#db7c42";

  // The joints, wall lights and their receiving boards have one support.
  // Keep a clear margin at the jamb and at the gathered curtain edge.
  function mount(room,s,id,u,w,low,high,build){
    const side=s.sides.find(side=>side.f.id===id);
    if(!side||s.top<high+.12||side.bays.some(b=>
      abs(u-b.u)<.5*(w+b.width)+(b.door?.12:.46)))return;
    const {f}=side,wall=vellaraBacking(room,f,u,(low+high)/2,w,high-low);
    if(!wall)return;
    FerroOwners.withId(wall.i+1,()=>{
      function put(m,g,x,y,z,c,o){fput(m,g,f,u+x,y,z,c,o);}
      function bar(x,y,z,a,b,d,c,m=wood,o){
        fbox(m,f,u+x,y,z,a,b,d,c,o);
      }
      function pin(x,y,z,r,c=gold){
        put(brass,new THREE.CylinderGeometry(r,r,.006,12),x,y,z,c,{rx:PI/2});
      }
      function turn(x,y,z,profile,color,m=brass,n=24,o){
        const g=new THREE.LatheGeometry(profile.map(([r,h])=>new THREE.Vector2(r,h)),n);
        const gain=g.userData.hearthLight=[];
        for(let i=0;i<g.attributes.position.count;i++)gain.push(profile[i%profile.length][2]??1);
        put(m,g,x,y,z,color,o);
      }
      build({f,u,wall,put,bar,pin,turn,east:room.id%2===1});
    });
  }

  // The socket channel is screwed into a stepped pelmet, its two ends
  // supported by the trimmers. Carry the copper strip around the lip.
  function hood({f,u,wall,bar,pin},top,w,bottom,tint){
    bar(0,top+.054,.089,w-.02,.028,.178,dark);
    bar(0,top+.08,.094,w,.024,.188,tint);
    bar(0,top+.071,.189,w-.012,.005,.005,gold,brass);
    bar(0,top+.018,.038,w-.06,.047,.072,oak);
    for(const s of [-1,1]){
      const x=s*(w*.5-.038);
      bar(x,top+.015,.04,.037,.051,.08,dark);
      pin(x,top+.081,.189,.005);
    }
    vellaraBench.toolLight(f,u,top,bottom,wall);
  }

  // Cobalt trim, the larger counter panel, and the recessed cream wall
  // behind the linen. Tile edges roll down into the actual grout gaps.
  function tiles({put,bar,east},row,x,y,pitch,count,towels){
    const label=row==="label",field=row==="field",w=pitch*count;
    const high=label?2:1,cap=row==="trim"&&!towels?1:0;
    bar(x,y,.011,w,pitch*high,.018,"#766953","plain");
    for(let j=0;j<high;j++)for(let n=-cap;n<count+cap;n++){
      const i=max(0,min(count-1,n)),rim=n!==i,end=i===0?-cap:i===count-1?cap:0;
      const g=new THREE.PlaneGeometry(1,1,rim?2:5,5),{position:p,uv}=g.attributes;
      const lum=g.userData.hearthLight=[];
      const cx=x+(i-count*.5+.5)*pitch,cy=y+(j-.5*high+.5)*pitch;
      const rand=hash3(cx,cy,east?1:0,55);
      const side=pitch-.003;
      for(let k=0;k<p.count;k++){
        const a=uv.getX(k)-.5,b=uv.getY(k)-.5;
        let dx=a*(abs(a)>.49?side:(side-.006)*5/3);
        const dy=b*(abs(b)>.49?side:end&&abs(b)<.2?.42:(side-.006)*5/3);
        // On a free end turn the two painted lines round a mitre. Split
        // the last tile at the change of brush direction, sharing the edge.
        if(end){
          const cut=max(.042,abs(dy)-.001);
          if(rim)dx=end*(a*end<0?cut:a?side*.5:max(cut+.0005,side*.5-.003));
          else if(dx*end>.06)dx=end*(cut-(abs(a)<.49?.003:0));
        }
        const edge=max(abs(dx),abs(dy))>side*.5-.0001;
        p.setXYZ(k,dx,dy,edge?.0001:.0035+.0003*sin(151*dx+19*dy));
        if(rim)uv.setXY(k,(Number(east)*4+.5+dy/pitch)/8,(2.5+abs(dx)/pitch)/8);
        else if(!field){
          const tx=(label?i:i%4)+.5+dx/pitch;
          const ty=(label?j:2)+.5+dy/pitch;
          uv.setXY(k,(Number(east)*4+tx)/8,ty/8);
        }else uv.setXY(k,.41+rand+dx*.76,.17+dy);
        let contact=1;
        if(towels){
          // Shadow on the glazed wall belongs to the same support as the
          // cloth. Allow it to soften away from the centre of each fold.
          const X=cx+dx,Y=cy+dy;
          contact*=1-.46*exp(-max(0,1.766-Y)*18);
          if(abs(X)<.37)contact*=1-.32*exp(-abs(Y-1.616)*55);
          for(const [center,width,drop] of towels){
            const dx=max(0,abs(X-center)-width*.46);
            const dy=max(0,1.587-drop-Y,Y-1.615);
            contact*=1-.65*exp(-17*dx-24*dy);
          }
        }
        lum.push((.93+.16*rand)*(edge?.64:1)*contact);
      }
      g.computeVertexNormals();
      put(field?"ewerMarble":glaze,g,cx,cy,.02,field?(east?"#cee2dd":"#ebe1c0"):"#fffcf4");
    }
  }

  // A copper measure hangs by the eye in the end of its handle. The
  // rolled lip, inner face and outer foot keep separate colour values.
  function measures(site){
    const {put,pin,bar,turn,east}=site;
    tiles(site,"label",0,1.888,.176,4);
    for(const s of [-1,1]){
      bar(.359*s,1.888,.016,.014,.381,.032,dark);
      bar(0,1.888+.183*s,.016,.706,.014,.032,oak);
    }
    bar(0,1.62,.019,.704,.077,.038,dark);
    bar(0,1.653,.042,.704,.009,.009,lip);
    for(const side of [-1,1])pin(side*.332,1.614,.039,.007);
    for(let i=-1;i<=1;i++){
      const x=i*.228,t=(east?i:-i);
      const r=.088-.011*t,y=1.156+t*.055,b=y+r;
      put(brass,new THREE.CylinderGeometry(.008,.008,.061,12),x,1.618,.066,gold,{rx:PI/2});
      pin(x,1.618,.097,.014);
      const m=1.603;
      put(brass,new THREE.TorusGeometry(.015,.006,6,18),x,m+.005,.078,bronze);
      bar(x,(b+m)/2-.011,.078,.029,m-b+.006,.007,copper,brass);
      bar(x,(b+m)/2-.013,.083,.004,m-b-.024,.003,gold,brass);
      for(const v of [b+.007,m-.025]){
        bar(x,v,.079,.038,.019,.009,bronze,brass);
        pin(x,v,.085,.006);
      }
      const d=r*.69,near=.075-d;
      const shape=[[.001,near,.51],[.64*r,near,.72],[.74*r,near+.006],
        [.94*r,.064],[r,.074],[r,.08,1.24],[.95*r,.082,1.19],
        [.89*r,.066,.94],[.682*r,near+.014,.61],[.61*r,near+.01,.58],[.001,near+.01,.83]];
      // Offset the bowls forward from the handles so that the lip
      // of each spun cup meets its riveted mounting strap.
      turn(x,y,.056,shape,t===1?"#ffbd64":copper,brass,28,{rx:PI/2});
      bar(x,b-.014,.103,.025,.03,.052,bronze,brass);
      pin(x,b-.015,.136,.006);
      put(brass,new THREE.TorusGeometry(r*.981,.0034,6,28),x,y,.138,gold);
      for(let j=0;j<32;j++){
        const a=j*PI/16;
        pin(x+sin(a)*r*.598,y+cos(a)*r*.598,near+.065,.0028,bronze);
      }
    }
  }

  function drying({put},x,w,drop,c,reverse){
    // Follow the short rear hem, the bend around the rail, then the longer
    // front fall. Keep two extra weft colours for the selvedge.
    const cols=26,rows=[],rod=.013;
    for(let j=12;j>0;j--)rows.push([PI,j/12]);
    for(let j=0;j<=10;j++)rows.push([PI*(1-j/10),0]);
    for(let j=1;j<=16;j++)rows.push([0,j*.048]);
    for(const t of [.8,.826,.828,.844,.846,.86,.862,.908,.91,.924,.926,.938,.94,.953,.98,.991,1])
      rows.push([0,t]);
    const g=new THREE.PlaneGeometry(1,1,cols,rows.length-1),{position:p,uv}=g.attributes;
    const dye=g.userData.roomRadiance=[];
    for(let k=0;k<p.count;k++){
      const a=(k%(cols+1))/cols,[angle,t]=rows[Math.floor(k/(cols+1))],front=angle===0;
      const phase=19*a+2*reverse+.7*t;
      const wave=sin(phase)+.47*cos(33*a+2*t)+.27*cos(51*a+4*t);
      const slack=.012*wave+.015*sin(PI*a)+.005*cos(8*a*t);
      const y=1.636+rod*sin(angle)-t*(drop*(front?1:.82)+.006*wave+.013*a);
      const z=.107+cos(angle)*(rod+t*(.008+slack)+.004*sin(PI*t));
      p.setXYZ(k,x+w*(a-.5)*(1+.058*t)+t*.006*sin(9*a+t),y,z);
      uv.setXY(k,.22+.65*w*a,.76-.48*t+.012*sin(angle));
      const border=t>.827&&t<.845||t>.861&&t<.909||t>.925&&t<.939;
      const k1=(front?1.21:.74)*(.74+.42*t+.158*wave*t)*(t>.98||a===0||a===1?.69:1);
      const rgb=border?reverse?[1.19,1.09,.87]:c:reverse?c:[1.15,1.09,.93];
      dye.push(...rgb.map(n=>n*k1));
    }
    g.computeVertexNormals();
    put(cotton,g,0,0,0,"#fff9ec");
  }

  // Three pieces folded around a card. Run the cloth round the leading
  // edge in a continuous loop, including the two visible return folds.
  function stack({put,east},x){
    let y=1.794;
    for(let i=0;i<3;i++){
      const w=.324+.021*cos(i*3.5),h=.055-.005*i,d=.146-.004*i;
      const rows=16,g=new THREE.PlaneGeometry(w,1,24,rows);
      const {position:p,uv}=g.attributes,shade=g.userData.hearthLight=[];
      for(let k=0;k<p.count;k++){
        const a=uv.getX(k),t=1-uv.getY(k),theta=PI*(t-.5);
        const z=.047+d*.56*cos(theta)+d*.27;
        const wave=.0023*sin(31*a+3*i)+.0017*cos(53*a+4*t);
        p.setXYZ(k,(a-.5)*(w+.019*sin(PI*t))+wave,y+h*(.5-.5*sin(theta))+wave,z);
        uv.setXY(k,.11+.36*a,.36+.18*t);
        const end=min(a,1-a);
        shade.push((1-.42*exp(-end*70))*(1.21-.53*t+.03*sin(36*a))*
          (end>.045&&end<.125?.57:1));
      }
      g.computeVertexNormals();
      const color=i===1?(east?"#609491":"#985749"):"#fff5db";
      put(cotton,g,x+.014*sin(i),0,.02,color);
      // Closed folded ends and the flat top running back to the wall.
      const core=new THREE.BoxGeometry(w-.004,h-.004,.108,8,2,2);
      const map=core.attributes.uv;
      for(let k=0;k<map.count;k++)map.setXY(k,.19+.33*map.getX(k),.31+.16*map.getY(k));
      put(cotton,core,x+.014*sin(i),y+h*.5,.079,color);
      y+=h;
    }
  }

  function linen(site){
    const {bar,put,pin,turn,east}=site;
    const paint=east?"#295774":"#376858",metal="metal",s=east?1:-1;
    const towels=[
      [-s*.12,.308,east?.462:.409,east?[.14,.36,.62]:[.76,.12,.08],0],
      [s*.196,.173,east?.349:.388,east?[.23,.47,.48]:[.18,.33,.48],1]
    ];
    hood(site,2.135,.946,.932,paint);
    bar(0,1.937,.01,.814,.403,.02,dark);
    // Sample the short pool below the diffuser along each board. The
    // shelf contents occlude it locally, including between the two tins.
    for(let i=-3;i<=3;i++){
      const x=.115*i;
      const g=new THREE.PlaneGeometry(.113,.404,6,16),{position:p,uv}=g.attributes;
      const gain=g.userData.hearthLight=[];
      for(let k=0;k<p.count;k++){
        const a=p.getX(k),b=p.getY(k)+1.934,edge=abs(a)>.056;
        const t=s*(x+a);
        const gap=min(max(0,b-1.924,abs(t+.168)-.153),max(0,b-2.01,abs(t-.095)-.044),
          max(0,b-1.914,abs(t-.267)-.07));
        const lip=min(b-1.794,2.125-b);
        gain.push((edge?.64:1)*(1-.62*exp(-gap*30))*(1-.47*exp(-max(lip,0)*38)));
        uv.setXY(k,.62+x+a,.84+b*.97);
        p.setZ(k,edge?0:.004);
      }
      g.computeVertexNormals();
      put(wood,g,x,1.934,.021,i%2?"#bc854a":"#cc9654");
    }
    for(let j=0;j<6;j++)tiles(site,j===0||j===5?"trim":"field",0,1.014+.133*j,.133,6,towels);
    for(const dir of [-1,1]){
      const x=.421*dir;
      bar(x,1.544,.036,.044,1.226,.072,paint);
      bar(x,1.544,.073,.012,1.214,.006,lip);
      for(const h of [.98,2.088])pin(x,h,.078,.008);
      bar(x*.82,1.681,.055,.042,.173,.067,dark);
      bar(x*.82,1.698,.097,.036,.131,.065,oak);
      pin(x*.82,1.637,.134,.012);
      put(brass,new THREE.CylinderGeometry(.021,.021,.008,16),x*.82+dir*.02,1.636,.107,gold,{rz:PI/2});
    }
    bar(0,.932,.04,.89,.033,.079,paint);
    bar(0,.946,.071,.862,.007,.021,gold,brass);
    bar(0,1.777,.108,.814,.034,.196,oak);
    bar(0,1.779,.206,.813,.008,.006,lip);
    put(brass,new THREE.CylinderGeometry(.011,.011,.709,16),0,1.636,.107,gold,{rz:PI/2});
    for(const towel of towels)drying(site,...towel);
    stack(site,-s*.168);
    const pot=vellaraBottleMaterial();
    // An amber bottle with a ground stopper and two nested soap tins.
    turn(s*.095,1.794,.111,[[.001,0,.51],[.048,.001,.57],[.053,.011,.87],[.054,.154],
      [.048,.17],[.022,.183],[.02,.207],[.025,.211],[.024,.221],[.001,.222,.3]],
      east?"#995119":"#4a7257",pot);
    turn(s*.095,2.014,.111,[[.015,0,.34],[.016,.022],[.03,.029],[.025,.044],[.001,.045]],gold);
    // The hand-painted transfer repeats one flower from this spring's
    // border. Wrap it round the slight taper between heel and shoulder.
    const band=new THREE.CylinderGeometry(.0548,.0544,.083,16,4,true,-.935,1.87);
    const uv=band.attributes.uv;
    for(let k=0;k<uv.count;k++)
      uv.setXY(k,(Number(east)*4+.016+.968*uv.getX(k))/8,(2.016+.968*uv.getY(k))/8);
    put(glaze,band,s*.095,1.882,.111,"#ffe9c8");
    for(const [r,y] of [[.053,1.807],[.022,2.001]])
      put(brass,new THREE.TorusGeometry(r,.0025,5,24),s*.095,y,.111,gold,{rx:PI/2});
    for(const i of [0,1]){
      const r=.085-.012*i,y=1.794+i*.066;
      turn(s*.267,y,.112,[[.001,0,.43],[r-.006,0,.66],[r,.005],[r,.061],[r-.005,.066],[.001,.066]],
        i?"#f3e4c6":paint,pot);
      turn(s*.267,y,.112,[[r,.041],[r+.003,.043],[r+.003,.05],[r,.051]],gold);
      put(brass,new THREE.TorusGeometry(r,.002,5,24),s*.267,y+.009,.112,gold,{rx:PI/2});
    }
  }

  // A citrus crate end fastened to the merchant's scales. Use the same
  // worn print across all five boards, including the small lost strips.
  function crate({bar,put,pin,east},x){
    const y=1.578,w=.592,h=.746;
    for(const side of [-1,1]){
      bar(x+side*.257,y,.046,.056,h+.054,.031,oak);
      bar(x+side*.257,y,.063,.04,h+.043,.006,dark);
    }
    for(let i=0;i<5;i++){
      const shift=.002*cos(i*4.22);
      bar(x+shift,y+(i-2)*h/5,.076,w+.005,h/5-.003,.025,lip);
      const g=new THREE.PlaneGeometry(w,h/5-.006,24,8),{position:p,uv}=g.attributes;
      const shade=g.userData.hearthLight=[];
      for(let k=0;k<p.count;k++){
        const a=uv.getX(k),b=uv.getY(k),edge=min(a,1-a,b,1-b);
        p.setZ(k,.0006+.0005*sin(a*26+3*i)+.0019*sin(PI*b));
        uv.setXY(k,.5*Number(east)+.005+.49*a,1-5/8+.004+(i+b)*.1233);
        const at=.5-abs(a-.5);
        const burn=exp(-120*abs(at-.066)-19*abs(b-.51));
        shade.push((.87+.08*sin(2*i)+.09*sin(6*a+2*i))*(1-.29*exp(-edge*24)-.42*burn));
      }
      g.computeVertexNormals();
      put(glaze,g,x+shift,y+(i-2)*h/5,.089,"#ffead6");
      for(const sign of [-1,1])pin(x+sign*.257,y+(i-2)*h/5,.093,.006,bronze);
    }
  }

  function scales({put,bar,turn,pin,east,f,u},x){
    const green=east?"#714331":"#225545",d=.141,y=1.767;
    // A screwed iron strap curls out from the case. The upper loop bears
    // on the peg, with its rim through the neck of the spring housing.
    bar(x,2.015,.044,.059,.151,.035,green,"metal");
    bar(x,2.021,.097,.024,.023,.114,bronze,brass);
    pin(x,2.021,.156,.018);
    pin(x,2.062,.065,.009);
    put(brass,new THREE.TorusGeometry(.041,.007,8,24),x,1.991,d,gold);
    turn(x,y,d,[[.024,.174],[.027,.184],[.017,.196],[.017,.214],[.001,.214]],gold);
    const face={rx:PI/2};
    turn(x,y,d,[[.001,-.049,.45],[.154,-.049,.58],[.174,-.041],
      [.182,-.026],[.184,.022],[.179,.033,1.2],[.165,.035],[.159,.026],[.001,.025]],
      green,"metal",56,face);
    for(const [r,z,col] of [[.177,.035,bronze],[.185,.009,gold],[.159,.031,gold]])
      put(brass,new THREE.TorusGeometry(r,.005,6,48),x,y,d+z,col);
    put("ewerDial",new THREE.CircleGeometry(.158,48),x,y,d+.027,"#fff8e2");
    // Slim red pointer and brass boss. The tiny load sits just above zero.
    const angle=east?-.103:-.149;
    bar(x-.045*sin(angle),y+.045*cos(angle),d+.032,.008,.173,.003,"#901a13","metal",{rz:angle});
    pin(x,y,d+.038,.017);pin(x,y,d+.043,.008,bronze);
    turn(x,y,d,[[.01,-.208],[.021,-.199],[.013,-.195],[.026,-.183],[.024,-.168]],gold);
    put(brass,new THREE.TorusGeometry(.022,.005,6,18),x,1.544,d,gold);

    const base=1.057,r=.164;
    turn(x,base,d,[[.001,0,.48],[.09,0,.56],[.122,.016,.87],
      [.157,.051],[r,.054],[r,.061,1.22],[r-.007,.062],[.135,.041,.89],
      [.107,.02,.64],[.083,.008,.55],[.001,.008,.47]],copper,brass,42,{sz:.62});
    put(brass,new THREE.TorusGeometry(r,.004,5,42).rotateX(PI/2).scale(1,1,.62),x,base+.061,d,gold);
    // Three chains. The neighbouring links turn through 90 degrees. All
    // three terminate at the same hook and follow the rim of the oval pan.
    for(const t of [0,2*PI/3,4*PI/3]){
      const ax=.153*sin(t),az=.095*cos(t),by=base+.073;
      put(brass,new THREE.TorusGeometry(.012,.003,5,12),x+ax,by,d+az,bronze,{ry:t});
      const start=new THREE.Vector3(x+ax,by+.01,d+az);
      const end=new THREE.Vector3(x,1.523,d);
      const direction=end.clone().sub(start);
      const pitch=direction.length()/20;
      const q=new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,1,0),direction.normalize());
      for(let j=0;j<20;j++){
        const p=start.clone().lerp(end,(j+.5)/20);
        const link=new THREE.TorusGeometry(.007,.00185,4,10).scale(1,pitch*.617/.007,1)
          .rotateY(.42+t+j*PI/2).applyQuaternion(q);
        put(brass,link,p.x,p.y,p.z,gold);
      }
    }
    const fruit=[];
    for(const [a,b,height] of [[-.076,.005,.054],[0,.031,.046],[.074,.007,.054],
      [-.039,-.033,.049],[.037,-.036,.049],[.007,-.004,.11]]){
      const [cx,cz]=fpoint(f,u+x+a,d+b);
      fruit.push({u:cx,v:cz,y:base+height,s:east?.034:.038,seed:22721+fruit.length,lower:height<.1});
    }
    MarketProduce.tray(fruit,east?"lemon":"citrus");
  }

  function merchant(site){
    const {bar,pin,put,east}=site;
    const tint=east?"#844c35":"#295041";
    hood(site,2.115,1.233,1.002,tint);
    // Localised shade behind the clockwork, sign and bottom ledge. The
    // bracket and the folded board edges still catch the actual strip light.
    for(let i=-5;i<=5;i++){
      const x=i*.098;
      const g=new THREE.PlaneGeometry(.097,1.107,6,22),{position:p,uv}=g.attributes;
      const shade=g.userData.hearthLight=[];
      for(let k=0;k<p.count;k++){
        const a=p.getX(k)+x,b=p.getY(k)+1.568,edge=abs(p.getX(k))>.048;
        const scale=max(0,Math.hypot(a-.322,b-1.75)-.156);
        const sign=max(0,abs(a+.216)-.296)+max(0,abs(b-1.55)-.373);
        const rim=min(2.121-b,b-1.014,.54-abs(a));
        shade.push((edge?.54:1)*(1-.53*exp(-scale*21))*(1-.67*exp(-sign*23))*(1-.45*exp(-rim*32)));
        p.setZ(k,edge?0:.004);
        uv.setXY(k,.17+a*.87,.26+b*.76);
      }
      g.computeVertexNormals();
      put(wood,g,x,1.568,.018,i%2?"#b8854d":"#c99653");
    }
    bar(0,1.563,.009,1.078,1.113,.018,dark);
    for(const s of [-1,1]){
      const x=s*.562;
      bar(x,1.562,.034,.048,1.136,.068,tint);
      bar(x,1.566,.069,.009,1.098,.006,lip);
      for(const h of [1.052,2.074])pin(x,h,.073,.009);
    }
    bar(0,1.006,.054,1.189,.046,.108,tint);
    bar(0,1.021,.109,1.19,.009,.008,lip);
    crate(site,-.216);
    scales(site,.322);
  }

  // The wash houses stock the same hand-painted ware as their arched
  // basins. Deep back rails, turned pegs and a low brass rod retain the
  // plates. All the clay stands on the boards, clear of the corner cask.
  function crockery(site){
    const {bar,put,pin,east}=site,clay=vellaraWashMaterial();
    const finish=east?"#436562":"#714329",line=east?"#ac8b56":"#d5a464";
    const radius=.165,top=1.685,lower=1.243;
    const rand=rng32(east?4778:2879),hand=rng32(east?5214:6981);
    function beam(x,y,z,w,h,d,tint){
      bar(x,y,z,w,h,d,tint,wood,{tu:1.21,tv:.87});
    }
    for(const s of [-1,1]){
      const x=s*.923;
      beam(x,1.635,.021,.076,1.133,.042,finish);
      beam(x,1.67,.087,.048,.999,.099,finish);
      beam(x,1.67,.141,.03,.979,.01,oak);
      for(const y of [1.211,1.65,2.126]){
        beam(x,y-.033,.082,.066,.046,.163,oak);
        pin(x,y-.036,.166,.006);
      }
      // Pierced wooden braces taper below the lower shelf.
      const brace=new THREE.Shape();
      brace.moveTo(0,0);brace.lineTo(.136,0);brace.lineTo(.127,.019);
      brace.bezierCurveTo(.062,.029,.078,.108,.019,.132);
      brace.lineTo(0,.132);brace.closePath();
      const g=new THREE.ExtrudeGeometry(brace,{depth:.031,bevelThickness:.002,
        bevelSize:.002,bevelSegments:1,curveSegments:10});
      g.rotateX(PI);g.rotateY(-PI/2);
      put(wood,g,x-.0155,1.199,.042,finish);
    }
    for(const y of [top,lower]){
      beam(0,y-.022,.089,1.978,.044,.178,finish);
      beam(0,y-.007,.09,1.99,.012,.18,oak);
      bar(0,y-.026,.18,1.951,.005,.005,line,brass);
      beam(0,y+.032,.005,1.8,.069,.01,dark);
    }
    beam(0,2.14,.073,1.987,.081,.146,finish);
    beam(0,2.188,.082,2.01,.015,.164,oak);
    beam(0,2.205,.091,2.033,.019,.182,finish);
    bar(0,2.192,.165,2.013,.004,.004,line,brass);
    for(let i=-8;i<=8;i++){
      const x=i*.111;
      put(brass,new THREE.BoxGeometry(.024,.024,.005),x,2.139,.148,line,{rz:PI*.25});
      pin(x,2.139,.152,.005);
    }
    const rod=(x,y,z,w,r,axis=false)=>put(brass,new THREE.CylinderGeometry(r,r,w,12),
      x,y,z,gold,axis?{rx:PI/2}:{rz:PI/2});
    rod(0,top+.058,.146,1.854,.006);
    for(const s of [-1,1]){
      rod(s*.916,top+.058,.143,.04,.013,true);
      pin(s*.916,top+.058,.167,.008);
    }
    beam(0,top+.126,.032,1.812,.054,.064,oak);

    // Use the upper half of the rose on both sides of the bisector, away
    // from the tap socket below. Under the glaze the thrower's ribs and
    // blue band follow the clay all the way round the turned lip.
    const rose=[[0,.003],[.3,.003],[.35,0],[.43,0],[.45,.005],[.66,.011],
      [.82,.037],[.99,.05],[1,.056],[.993,.062],[.97,.065],[.91,.062],
      [.79,.055],[.68,.034],[.54,.024],[.27,.022],[0,.022]];
    function plate(x,r,j){
      const g=new THREE.LatheGeometry(rose.map(([a,b])=>new THREE.Vector2(a*r,b*r/radius)),48);
      const {position:p,uv}=g.attributes,shade=g.userData.hearthLight=[];
      // Rotate the rose by whole lathe sectors to keep its reflection
      // seam on a spoke. Let the lip wander in depth, leaving the foot flat.
      const angle=(east?[1,0,2,-2,-1]:[-1,1,0,-2,2])[j+2]*PI/24;
      const phase=2*PI*hand();
      for(let i=0;i<p.count;i++){
        const u=p.getX(i)/r,v=p.getZ(i)/r;
        const edge=i%rose.length;
        const t=2*PI*uv.getX(i);
        const ripple=.0015*sin(3*t+phase)+.0006*cos(7*t-phase);
        p.setY(i,p.getY(i)+ripple*max(0,(rose[edge][0]-.45)/.55));
        uv.setXY(i,.5+.293*(u*cos(angle)-v*sin(angle)),.625+.293*abs(u*sin(angle)+v*cos(angle)));
        const height=1-v;
        shade.push((edge<7?.72:1.11)*(.96+.08*cos(j))*
          (1-.6*exp(-11*height))*(1-.24*exp(-26*abs(height-.058/r))));
      }
      g.computeVertexNormals();
      put(clay,g,x,top+r,.064,j%2?(j<0?"#eddab0":"#efd8a5"):j===0?"#fffbf2":"#fff1d8",{rx:PI/2});
      // A smaller plate has its own two end stops in the groove.
      for(const s of [-1,1]){
        const d=r*.59;
        const h=r-Math.sqrt(r*r-d*d);
        beam(x+s*(d+.006),top+h*.5,.111,.012,h,.055,oak);
      }
    }
    for(let i=-2;i<=2;i++)plate(i*.352,radius-.012*abs(i)+.005*rand(),i);

    // Map a continuous trail of the small cobalt leaves around the belly.
    // The clear band above and below each trail is an unpainted glaze.
    function jug(x,sy,flip){
      const outline=[[0,.004],[.041,0],[.049,0],[.05,.008],[.049,.015],
        [.061,.038],[.07,.091],[.066,.137],[.05,.167],[.034,.192],[.033,.237],
        [.04,.254],[.041,.26],[.039,.263],[.034,.263],[.032,.255],[.027,.233],
        [.028,.191],[.047,.16],[.059,.131],[.065,.09],[.055,.042],[.043,.019],[0,.014]];
      const g=new THREE.LatheGeometry(outline.map(([a,b])=>new THREE.Vector2(a,b*sy)),30);
      const {position:p,uv}=g.attributes,shade=g.userData.roomRadiance=[];
      const angle={ry:(hand()-.5)*.54},tone=(hand()-.5)*.36;
      for(let i=0;i<p.count;i++){
        const s=uv.getX(i),j=i%outline.length,y=outline[j][1];
        const nose=max(0,flip*p.getX(i)/.041)**7*max(0,(y-.229)/.034);
        p.setXYZ(i,p.getX(i)+flip*.019*nose,p.getY(i)+.009*nose,p.getZ(i));
        // Thirteen repeats of the basin's 22 px stroke around the belly.
        const waviness=.007*sin(6*PI*s+angle.ry*11+8*y);
        uv.setXY(i,.117+.065*min(1,max(0,(y-.015)/.244)),.031+s*13*22/512+waviness);
        const k=(j>=14?.54:1.08)*(1-.63*exp(-47*y)),wash=j>4&&j<14?tone:0;
        shade.push(k*(1+wash),k,k*(1-wash));
      }
      g.computeVertexNormals();
      put(clay,g,x,lower,.106,"#fffffa",angle);
      const curve=new THREE.CatmullRomCurve3([
        [.029,.217],[.076,.221],[.094,.198],[.091,.163],[.067,.131],[.061,.092]
      ].map(([u,y])=>new THREE.Vector3(-flip*u,y*sy,0)));
      const grip=new THREE.TubeGeometry(curve,25,.0095,10,false);
      const t=grip.attributes.uv;
      for(let i=0;i<t.count;i++)t.setXY(i,.017+.076*t.getX(i),.19+.04*t.getY(i));
      put(clay,grip,x,lower,.106,east?"#88c1d6":"#ece0ac",angle);
    }
    function nested(x,n){
      const shape=[[.001,.004],[.051,0],[.055,0],[.06,.008],[.077,.055],[.079,.061],
        [.081,.064],[.078,.067],[.074,.064],[.071,.055],[.055,.012],[.001,.01]];
      for(let j=0;j<n;j++){
        const g=new THREE.LatheGeometry(shape.map(a=>new THREE.Vector2(...a)),24);
        const {uv}=g.attributes,shade=g.userData.hearthLight=[];
        for(let i=0;i<uv.count;i++){
          const k=i%shape.length;
          uv.setXY(i,(Number(east)*4+.016+uv.getX(i)*3.968)/8,(2.04+shape[k][1]*13.3)/8);
          shade.push((k>7?.79:1.08)*(1-.53*exp(-31*shape[k][1])));
        }
        put(glaze,g,x,lower+j*.026,.094,"#fff8e6",{ry:j*.704+.41*sin(25*x+9*j+east)});
      }
    }
    for(const s of [-1,1]){
      jug(s*.691,1.10+rand()*.11,-s);
      jug(s*.456,.914+rand()*.061,-s);
      nested(s*.206,east===(s===1)?4:3);
    }
    nested(0,2);
  }

  return function vellaraProvisions(room,s){
    if(room.map!==0||s.level!==0||![8,9,12,13].includes(room.id))return;
    vellaraCounterMaterials();
    freightMaterial(glaze,1536,1536,vellaraProvisionsSheet,.041,.03,.53,{roomLight:true});
    const east=room.id%2===1,side=east?"-z":"+z";
    if(room.id<10){
      mount(room,s,side,-1.57,1.24,.97,2.211,merchant);
      return;
    }
    freightMaterial(cotton,1024,512,vellaraDuck,.31,0,.91);
    mount(room,s,side,1.357,.95,.91,2.23,linen);
    mount(room,s,east?"+z":"-z",-3.57,.76,.956,2.09,measures);
    const back=east?"+z":"-z";
    mount(room,s,back,2.041,2.04,1.002,2.22,crockery);
    mount(room,s,back,0,6.432,.659,.802,site=>tiles(site,"trim",0,.731,.134,48));
    // Stop the glazed border at the door and the curtain. The sill and
    // the shelf beneath the window keep their separate destruction owner.
    for(const [u,n] of [[-2.559,25],[1.357,7]])
      mount(room,s,side,u,.134*n,.659,.802,site=>tiles(site,"trim",0,.731,.134,n));
  };
})();
