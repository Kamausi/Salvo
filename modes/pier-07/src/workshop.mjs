// Vellara boatyard. The little boat, its chalk lofting plan, the tools
// and the hanging templates all belong to the same refit job.
export function boatyard({box,beam,tube,tri,sign,rng},lights){
  const {PI,sin,cos,pow,abs}=Math, tau=2*PI;
  const iron={color:'#82786d'}, soot={color:'#433f39'}, ash={color:'#ebdfbd'};
  const cream={color:'#c7bca3'}, terracotta={color:'#b74e27'}, teal={color:'#27504e'};
  const glow=i=>({emit:lights[i].slice(3,6).map(c=>c*3.6),color:'#ffe4b6'});
  const q=(m,a,b,c,d,o)=>{tri(m,a,b,c,o);tri(m,a,c,d,o)};
  const rod=(m,a,b,r,o={},sides=6)=>tube(m,a,b,r,{sides,...o});
  // The same carpentry is installed on three different wall normals.
  // u goes right along the wall, h is the floor height and v faces the viewer.
  function wall(x,z,nx,nz){
    const p=(u,h,v)=>[x+u*nz+nx*v,h,z-u*nx+nz*v];
    const block=(m,u,h,v,w,t,d,o)=>box(m,p(u,h,v),nx?[d,t,w]:[w,t,d],o);
    const line=(m,a,b,r,o)=>beam(m,p(...a),p(...b),r,o);
    const pipe=(m,a,b,r,o,n)=>rod(m,p(...a),p(...b),r,o,n);
    const face=(m,a,b,c,d,o)=>q(m,p(...a),p(...b),p(...c),p(...d),o);
    return {p,block,line,pipe,face};
  }
  function rail(W,w,m){
    const {block,face}=W;
    block(m,0,.36,.011,w,.71,.025,{color:'#b3af99'});
    block('wood',0,.726,.024,w,.055,.058);
    block('metal',0,.766,.021,w,.019,.049);
    block('stone',0,.07,.035,w,.132,.084,iron);
    block(m,0,.835,.008,w,.058,.018);
    for(let j=0;j<w*2.6;j++){
      const u=(rng()-.5)*(w-.22),h=rng()>.32?.84:.75*rng();
      const y=.004+rng()*.018,d=.026;
      face('plaster',[u-.014,h-y,d],[u,h-1.2*y,d],[u+.093*rng(),h+.009,d],[u+.021,h+.012,d],cream);
    }
  }
  function can(W,u,base,v,r,h,paint){
    // A single continuous profile keeps the paper sleeve off the steel.
    const p=(j,y,d)=>W.p(u+d*cos(j*tau/10),base+y,v+d*sin(j*tau/10));
    const c=W.p(u,base+h+.004,v);
    for(let j=0;j<10;j++){
      const band=(m,a,b,size,o)=>q(m,p(j,a,size),p(j,b,size),p(j+1,b,size),p(j+1,a,size),o);
      band('metal',0,.01,r,iron);
      band('plain',.01,h*.39,r,{color:paint});
      band('plain',h*.39,h*.73,r,cream);
      band('plain',h*.73,h-.013,r,{color:paint});
      band('metal',h-.013,h+.004,r);
      tri('metal',c,p(j+1,h+.004,r),p(j,h+.004,r));
    }
  }
  function cabinet(W,w,paint){
    const {block:b}=W;
    b('wood',0,.425,.439,w-.13,.792,.77,{solid:true,color:'#a39787'});
    b('metal',0,.057,.447,w-.182,.106,.709,soot);
    b('wood',0,.863,.465,w,.084,.852,{solid:true});
    b('metal',0,.828,.884,w,.018,.029,iron);
    // A recessed handle that bridges two feet throws a visible silhouette.
    const span=(w-.224)/3;
    for(const j of [-1,0,1]){
      const u=j*span;
      for(const s of [-1,1]){
        const y=.461+s*.172;
        b(j===1?paint:'wood',u,y,.839,span-.021,.332,.052);
        for(const k of [-1,1])b('metal',u+.086*k,y+.055,.886,.027,.034,.041);
        b('metal',u,y+.055,.911,.199,.025,.022);
        b('plain',u,y-.047,.869,.103,.039,.004,cream);
      }
    }
    for(const s of [-1,1]){
      b('metal',s*(w*.5-.047),1.034,.104,.055,2.051,.058,iron);
      b('wood',s*(w*.5-.044),.456,.835,.068,.725,.063);
    }
  }
  // Small service parts in labeled wood bins.
  function stores(W,u,h,v,w){
    const {block:b}=W;
    b('wood',u,h+.092,v,w,.184,.29);
    b('metal',u,h+.19,v,w+.01,.018,.31,iron);
    b('plain',u,h+.111,v+.15,.126,.05,.007,cream);
    b('plain',u,h+.11,v+.155,.067,.006,.002,soot);
    for(const s of [-1,1])b('metal',u+s*(w/2-.022),h+.093,v+.146,.018,.18,.011,iron);
  }
  function plane(W,u,v){
    const {block:b,line}=W;
    b('metal',u,.922,v,.31,.034,.082);
    b('teal',u,.95,v,.294,.033,.08);
    line('wood',[u-.103,.969,v],[u-.137,1.047,v],.036);
    line('metal',[u-.067,.945,v],[u+.017,1.057,v],.028);
    W.pipe('wood',[u+.11,.946,v],[u+.11,.994,v],.021);
    W.pipe('wood',[u+.11,.99,v],[u+.11,1.014,v],.031);
  }
  function vice(W,u){
    const {block:b,pipe}=W;
    pipe('metal',[u,.905,.667],[u,.948,.667],.129,iron,10);
    b('teal',u,.99,.661,.158,.109,.298);
    pipe('metal',[u,.997,.69],[u,.997,.875],.047,iron,9);
    pipe('metal',[u,.849,.86],[u,1.06,.86],.008);
    for(const h of [.849,1.06])pipe('rust',[u-.016,h,.86],[u+.016,h,.86],.016);
    for(const d of [.58,.741]){
      b('teal',u,1.075,d,.169,.083,.049);
      b('metal',u,1.12,d,.192,.025,.041);
    }
    b('wood',u+.106,1.116,.663,.649,.069,.113,ash);
  }
  function tools(W,w,kind){
    const {block:b,pipe,line,face}=W;
    b('wood',0,1.383,.061,w-.1,.891,.062,ash);
    for(const y of [1.047,1.666])b('metal',0,y,.104,w-.19,.028,.032);
    // Gouges, burnishers and a small square in a notched wall rack.
    const start=-w/2+.292;
    b('wood',start+.292,1.386,.149,.814,.064,.115);
    for(let j=0;j<7;j++){
      const u=start+j*.098, h=1.478+rng()*.12;
      pipe('plain',[u,1.398,.183],[u,h,.183],.022+j*.0012,j%3?terracotta:teal);
      pipe('metal',[u,1.388,.183],[u,1.424,.183],.023);
      b('metal',u,1.262+.008*j,.183,.017+j*.003,.195-.014*j,.009);
    }
    b('metal',start+.925,1.389,.152,.032,.483,.015);
    b('wood',start+1.022,1.602,.16,.218,.062,.043);
    const u=w/2-.5;
    for(let j=0;j<3;j++){
      const x=u-j*.168;
      line('wood',[x-.037,1.211,.176],[x,1.59,.176],.039);
      b(j===0?'wood':'metal',x,1.571,.173,.133,.058,.071);
      b('rust',x-.048,1.535,.135,.025,.029,.111);
    }
    if(kind===0){
      // Outline of a lofting template with a taper and a bound leather edge.
      const rim=k=>[.19+.31*cos(k*.34),1.416-.17*sin(k*.34),.172];
      for(let k=0;k<9;k++){
        const a=rim(k),c=rim(k+1);
        face('wood',a,c,[c[0],c[1]+.077,.172],[a[0],a[1]+.077,.172],ash);
        line('rust',a,c,.011);
      }
    }
  }
  function bench(i,w){
    const [x,y,z]=lights[i],s=x<0?1:-1;
    const W=wall(-s*10.64,z,s,0),{block:b,line}=W;
    const full=i<2;
    cabinet(W,w,i%2?'red':'teal');
    if(full)tools(W,w,i);
    const shelf=full?w:w*.94;
    for(const k of [-1,1]){
      const u=k*(shelf*.5-.135);
      line('metal',[u,1.446,.103],[u,1.827,.488],.031,iron);
      b('metal',u,1.828,.291,.044,.04,.447,iron);
    }
    b('wood',0,1.874,.29,shelf,.061,.498);
    b('metal',0,1.809,.53,.967,.069,.114,iron);
    box('plain',[x,y,z],[.072,.045,.893],glow(i));
    b('metal',0,1.804,.585,.946,.042,.017);
    const paint=['#387674','#92503c','#c78d3e','#dccead','#52595c'];
    const count=full?4:3;
    let u=-shelf/2+.147;
    for(let j=0;j<count;j++){
      const k=(j+i)%4;
      if(k%2){
        const size=.25+rng()*.16;
        stores(W,u+size*.5,1.905,.284,size);
        if(k===3)stores(W,u+size*.42,2.104,.251,size*.8);
        u+=size+.07;
      }else{
        const r=.069+rng()*.054;
        can(W,u+r,1.905,.272,r,.144+rng()*.155,paint[(i+j)%5]);
        u+=2*r+.065;
      }
    }
    stores(W,shelf*.5-.26,1.905,.296,.352);
    can(W,shelf*.5-.616,1.905,.286,.102,.19,paint[(i+3)%5]);
    if(full){
      vice(W,.956);plane(W,-.497,.672);
      for(let j=0;j<5;j++){
        b('wood',-1.19+rng()*.04,.929+j*.048,.406,.682,.047,.267,ash);
      }
    }else{
      stores(W,.733,.905,.366,.414);plane(W,.566,.716);
      b('wood',0,1.355,.071,1.87,.107,.087);
      for(let j=0;j<4;j++){
        b('metal',.64-j*.207,1.321,.141,.056,.161,.098);
        b('wood',.64-j*.207,1.13,.165,.038,.256,.043);
      }
    }
    for(const k of [-1,1]){
      b('metal',k*.446,1.764,.54,.042,.05,.084);
      b('metal',k*.469,1.797,.431,.031,.042,.173);
    }
    const k=i===0?-1:1;
    can(W,k*.164,.905,.355,.081,.178,paint[i%paint.length]);
    can(W,k*.392,.905,.328,.099,.216,paint[(i+1)%paint.length]);
    // A sketch with a red pencil across its top border.
    b('plain',.092,.909,.669,.503,.006,.329,cream);
    for(let j=0;j<5;j++)b('plain',-.068+.082*j,.913,.639,.003,.002,.198,iron);
    line('plain',[-.127,.917,.522],[.093,.917,.573],.012,terracotta);
    b('plain',.092,.913,.664,.393,.002,.005,teal);
    for(let j=0;j<8;j++)for(const s of [-1,1]){
      const a=j/8,b=(j+1)/8;
      const sketch=t=>[-.118+t*.417,.915,.653+.085*sin(PI*t)*s];
      line('plain',sketch(a),sketch(b),.003,teal);
    }
  }
  bench(0,3.34);bench(1,3.21);bench(4,2.38);bench(5,2.36);

  // The same offsets generate the board's two orthogonal elevations and
  // the actual planks. The transom is broader and lower than the stem.
  const breadth=(t,h)=>(.21+.562*Math.sqrt(h))*(1-pow(abs(t),2.35)*(.8-.162*t));
  const rise=(t,h)=>.439+.752*h+.281*t*t-.084*t;

  function loft(W){
    const {block:b,face,line,pipe}=W;
    const green={color:'#223b38'},rule={color:'#849581'},chalk={color:'#e1dcc4'};
    b('plain',0,1.574,.073,3.52,1.572,.059,green);
    for(const s of [-1,1]){
      b('wood',s*1.756,1.574,.1,.058,1.62,.107);
      b('wood',0,1.574+s*.785,.089,3.54,.06,.095);
    }
    b('wood',0,.814,.193,3.52,.041,.145);
    // Faint construction lines, registration ticks, elevation and waterlines.
    const mark=(x,y,u,v,w,o,d=.105)=>{
      const l=Math.hypot(u-x,v-y),dx=(v-y)*w/(1.13*l),dy=(x-u)*w/(1.13*l);
      face('plain',[x+dx,y+dy,d],[u+dx,v+dy,d],[u-dx,v-dy,d],[x-dx,y-dy,d],o);
    };
    for(let k=-6;k<=6;k++){
      const u=k*.218;
      mark(u,.927,u,2.227,.004,rule);
      mark(u,.91,u,.959,.008,chalk,.106);
    }
    for(let k=0;k<=7;k++)mark(-1.533,.955+k*.173,1.533,.955+k*.173,.004,rule);
    for(let k=0;k<=12;k++)mark(-1.43+k*.233,1.323,-1.29+k*.233,1.323,.006,chalk,.107);
    for(const s of [-1,1]){
      const section=(t,h)=>s===1?rise(t,h)*.433+1.562:1.323+h*breadth(t,1)*.433;
      for(const h of s===1?[0,.75,1]:[-1,1]){
        for(let j=0;j<24;j++){
          const a=j/12-1,c=(j+1)/12-1;
          mark(a*1.306,section(a,h),c*1.306,section(c,h),h===.75?.008:.012,h===.75?terracotta:chalk,.108);
        }
      }
      for(const t of [-1,1]){
        mark(t*1.306,section(t,s===1?0:-1),t*1.306,section(t,1),.012,chalk,.109);
      }
    }
    for(let j=0;j<4;j++)pipe('plain',[.228*j,.846,.21],[.228*j+.088,.846,.224],.009,j%2?cream:terracotta);
    // Fluorescent strip, wire and folded reflector over the lofting table.
    const [x,y,z]=lights[2];
    const v=12.64-z;
    for(const s of [-1,1]){
      line('metal',[s*.54,2.412,.077],[s*.54,2.459,v],.035);
      line('metal',[s*.54,2.686,.047],[s*.54,2.459,v-.073],.025);
    }
    b('teal',0,y+.086,v,1.433,.069,.194);
    box('plain',[x,y,z],[1.254,.036,.088],glow(2));
    b('metal',0,y+.054,v+.086,1.386,.076,.020,iron);
    b('wood',0,.508,.332,3.58,.151,.614,{solid:true});
    for(const s of [-1,1]){
      b('wood',s*1.516,.232,.393,.16,.459,.47,{solid:true});
      for(let j=0;j<3;j++)pipe('plain',[s*1.15,.641,.188+j*.105],[s*.58,.641,.188+j*.105],.051,cream,9);
    }
    b('metal',0,2.989,.044,1.817,.405,.096);
    sign('OFFICINA',[-7.3,2.989,12.541],[1.752,.34],PI,{bg:'#263b3a',fg:'#c6bd9d'});
  }
  function oars(W,u,h,n){
    const {pipe,block:b,face}=W;
    for(const k of [-1,1]){
      b('wood',u+k*.659,h,.041,.097,.306*n,.081);
      for(let j=0;j<n;j++)b('metal',u+k*.659,h+(j-n/2)*.306+.1,.119,.045,.044,.197);
    }
    for(let i=0;i<n;i++){
      const d=i%2?-1:1,y=h+.154+(i-n/2)*.306;
      pipe('wood',[u-.847*d,y,.144],[u+1.236*d,y,.144],.029,ash);
      pipe('rust',[u+.382*d,y,.144],[u+.68*d,y,.144],.039);
      pipe('wood',[u+1.172*d,y,.144],[u+1.308*d,y,.144],.041);
      const offsets=[[-.669,.026],[-.946,.105],[-1.18,.119],[-1.228,.119],[-1.345,.1]];
      const at=(j,s,v)=>[u+offsets[j][0]*d,y+offsets[j][1]*s,.144+v];
      for(let j=0;j<offsets.length-1;j++){
        const m=j===2?'red':i===1?'teal':'wood';
        for(const k of [-1,1]){
          face(m,at(j+1,-1,k*.016),at(j,-1,k*.016),at(j,1,k*.016),at(j+1,1,k*.016),ash);
          face(m,at(j,k,-.016),at(j+1,k,-.016),at(j+1,k,.016),at(j,k,.016),iron);
        }
      }
      face('wood',at(4,-1,-.016),at(4,-1,.016),at(4,1,.016),at(4,1,-.016));
    }
  }
  function buoy(W,u,y){
    const {face,line,block:b}=W;
    const at=(a,j)=>{
      const t=a*tau/28, v=j*tau/8,r=.308+.076*cos(v);
      return [u+r*sin(t),y+r*cos(t),.129+.076*sin(v)];
    };
    const rope=j=>{
      const a=j*tau/28,r=.356+.065*sin(a*2)**2;
      return [u+r*sin(a),y+r*cos(a),.147];
    };
    for(let j=0;j<28;j++){
      for(let k=0;k<8;k++)face('plain',at(j,k),at(j+1,k),at(j+1,k+1),at(j,k+1),j%7===0||j%7===6?cream:terracotta);
      line('cloth',rope(j),rope(j+1),.013,ash);
    }
    b('rust',u,y+.244,.084,.063,.213,.157);
    b('metal',u,y+.246,.177,.056,.076,.035);
  }
  function hoist(){
    // Travelling beam hung from two roof trusses. Trolleys and twin falls
    // keep the sling edges taut above the cradle and off the central path.
    const x=8.871,z=5.31;
    const yellow={color:'#e49d4c'};
    for(const y of [5.462,5.742])box('metal',[x,y,z],[.258,.04,6.728]);
    box('rust',[x,5.6,z],[.052,.245,6.703]);
    for(const a of [3.37,7.154]){
      box('metal',[x,6.194,a],[.158,.99,.141],iron);
      for(const s of [-1,1])beam('metal',[x,5.731,a],[x+.667*s,6.771,a],.081,iron);
    }
    for(const dz of [-1.53,1.53]){
      const c=z+dz;
      box('metal',[x,5.328,c],[.392,.172,.541],iron);
      for(const s of [-1,1]){
        const u=x+.164*s;
        box('plain',[u,5.424,c],[.052,.304,.512],yellow);
        for(const k of [-1,1])rod('metal',[x+s*.04,5.551,c+.151*k],[x+s*.222,5.551,c+.151*k],.069,iron,10);
        rod('metal',[x+s*.057,5.258,c],[x+s*.057,3.953,c],.013,soot);
        const point=(a,b,d=0)=>[x+s*a,b,c+d];
        const run=[[.811,.27],[.811,1.498],[.122,3.819]];
        for(let j=0;j<2;j++){
          const a=run[j],b=run[j+1];
          q('cloth',point(...a,-.061),point(...a,.061),point(...b,.061),point(...b,-.061),yellow);
          beam('cloth',point(...a,-.061),point(...b,-.061),.009,iron);
        }
        box('rust',point(.811,.361),[.086,.221,.195]);
      }
      rod('metal',[x,3.939,c-.06],[x,3.939,c+.06],.134,{color:'#caa953'},12);
      box('metal',[x,3.781,c],[.296,.097,.143]);
    }
    const [u,h,v]=lights[3];
    box('metal',[u,h+.139,v],[.292,.128,1.925],iron);
    box('plain',[u,h,v],[.182,.054,1.79],glow(3));
    for(const s of [-1,1]){
      rod('metal',[u,h+.196,v+s*.676],[u,6.736,s===1?7.154:3.37],.013);
      box('metal',[u+s*.137,h+.075,v],[.012,.182,1.896]);
    }
  }
  function launch(){
    const x=8.871,z=5.31;
    const point=(t,h,s,lip=0)=>[x+s*(breadth(t,h)+lip),rise(t,h),z+2.643*t];
    // Use a continuous, longitudinal grain on the boat. Each strip samples
    // a different part of the timber sheet but follows the same curved path.
    function plank(m,a,b,lo,hi,s,o,inside=false){
      const pointAt=(t,h)=>point(t,h,s,inside?-.026:h===hi?.004:.014);
      const pos=[pointAt(a,lo),pointAt(b,lo),pointAt(b,hi),pointAt(a,hi)];
      const u=lo*.75+(inside?.41:0),v=u+(hi-lo)*.49;
      const uv=[[u,a*1.48],[u,b*1.48],[v,b*1.48],[v,a*1.48]];
      for(const ids of [[0,1,2],[0,2,3]])tri(m,...ids.map(i=>pos[i]),{...o,uv:ids.map(i=>uv[i])});
    }
    const span=22,levels=[0,.14,.28,.43,.57,.73,.768,.897,1];
    for(let i=0;i<span;i++){
      const a=i*2/span-1,b=(i+1)*2/span-1;
      for(const s of [-1,1]){
        // Separate inside and outside skins, clipped plank lands and a
        // narrow cream boot stripe between the varnish and oxidized paint.
        for(let j=1;j<levels.length;j++){
          const lo=levels[j-1],hi=levels[j];
          const m=j===6?'plain':j>6?'teal':j<=2?'red':'wood';
          plank(m,a,b,lo,hi,s,j===6?cream:j%2?ash:undefined);
          q('wood',point(a,lo,s),point(b,lo,s),point(b,lo,s,.014),point(a,lo,s,.014),iron);
          plank('wood',a,b,lo,hi,s,j%2?ash:undefined,true);
        }
        beam('wood',point(a,1,s),point(b,1,s),.077,ash);
        if(i%2===1){
          const r=h=>point(a,h,s,-.04);
          beam('wood',r(0),r(.28),.046,ash);
          beam('wood',r(.28),r(1),.046,ash);
        }
      }
      q('wood',point(a,0,-1),point(b,0,-1),point(b,0,1),point(a,0,1));
      beam('wood',point(a,0,0),point(b,0,0),.123);
    }
    for(const s of [-1,1]){
      for(let j=1;j<levels.length;j++){
        const a=levels[j-1],b=levels[j];
        q(j===6?'plain':j>6?'teal':'wood',point(s,a,1,.016),point(s,a,-1,.016),point(s,b,-1,.016),point(s,b,1,.016),ash);
      }
      beam('wood',point(s,1,-1),point(s,1,1),.078,ash);
      beam('wood',point(s,0,0),point(s,1,0),.059);
    }
    for(const t of [-.519,0,.519]){
      const h=rise(t,.824),c=z+2.643*t;
      box('wood',[x,h,c],[breadth(t,.824)*1.942,.051,.264],ash);
      for(const s of [-1,1]){
        rod('rust',[x+s*.436,h+.023,c],[x+s*.436,h+.029,c],.017);
        beam('wood',[x+.278*s,.763,c],[x+s*(breadth(t,.824)-.119),h-.019,c],.045);
      }
    }
    for(const s of [-1,1])for(const t of [-.29,.29]){
      const [u,h,v]=point(t,1,s);
      rod('metal',[u,h,v],[u,h+.074,v],.021);
      rod('metal',[u,h+.074,v-.075],[u,h+.074,v+.075],.017);
    }
    box('wood',[x,.709,z],[.721,.066,3.36],{solid:true});
    for(let j=-2;j<=2;j++)box('wood',[x+.144*j,.748,z],[.133,.023,3.381],ash);
    // Three solid seat supports approximate the hull for collision. Their
    // breadth follows the taper. The fore and aft sections stay narrower.
    for(const t of [-.66,0,.66]){
      box('wood',[x,rise(t,.824)-.083,z+t*2.2],[t===0?1.137:.848,.107,.216],{solid:true,color:'#5e4932'});
    }
    box('wood',[x,.444,z],[.147,.092,2.464],{solid:true});
    for(const u of [-1.53,1.53]){
      const c=z+u;
      box('wood',[x,.134,c],[1.946,.242,.33],{solid:true});
      box('wood',[x,.373,c],[.787,.232,.214]);
      for(const s of [-1,1]){
        beam('wood',[x+s*.831,.221,c],[x+s*.473,.814,c],.135);
        rod('metal',[x+s*.837,.123,c-.18],[x+s*.837,.123,c+.18],.033);
      }
    }
  }


  function locker(W,u,hue){
    const {block:b,pipe}=W;
    b('metal',u,.959,.249,1.343,1.881,.498,{solid:true,color:'#777c78'});
    b('metal',u,1.916,.246,1.392,.047,.536,iron);
    b('metal',u,.057,.255,1.323,.08,.51,soot);
    for(let i=-1;i<2;i++){
      const v=u+i*.44;
      b(hue,v,.981,.502,.43,1.76,.042,i===1?cream:ash);
      b('metal',v,1.612,.532,.148,.076,.019);
      b('plain',v,1.612,.543,.124,.051,.01,cream);
      for(let j=0;j<3;j++){
        b('plain',v-.026+j*.025,1.612,.55,.011,.023,.002,soot);
        b('metal',v-.196,.26+j*.702,.521,.024,.101,.023);
      }
      for(const a of [.219,1.419])for(let k=0;k<5;k++){
        b('plain',v,a+k*.037,.525,.194,.012,.005,soot);
        b('metal',v,a+k*.037+.009,.532,.206,.013,.019,iron);
      }
      b('rust',v+.135,1.09,.529,.051,.212,.014);
      pipe('metal',[v+.135,1.054,.568],[v+.135,1.156,.568],.013);
      for(const y of [1.054,1.156])pipe('metal',[v+.135,y,.534],[v+.135,y,.568],.013);
    }
    stores(W,u-.246,1.94,.232,.495);
    stores(W,u+.162,1.94,.227,.291);
  }
  function slicker(W,u){
    // A salt-stiff raincoat on a hook. Irregular flutes emerge below the
    // shoulder line, with a separate collar, cuffs and a brass button strip.
    const {block:b,pipe,face}=W;
    b('wood',u,2.026,.047,.967,.098,.081);
    for(const s of [-1,0,1]){
      pipe('metal',[u+s*.4,2.026,.075],[u+s*.4,2.082,.194],.016);
    }
    const outer={color:'#ffcf48'},inner={color:'#6b5d42'},stripe={color:'#f9edcf'};
    const rows=[[.08,2.061],[.111,1.989],[.292,1.898],[.251,1.769],[.235,1.709],
      [.236,1.651],[.231,1.397],[.249,1.133],[.286,.837]];
    const point=(i,j,d=0)=>{
      const [w,h]=rows[j],r=i/6,a=PI*r;
      return [u+r*w+.019*sin(j*1.7),h+abs(r)*(.019*sin(i+j)-.01)-.041*r*r,
        .149+.101*(1-r*r)+.022*cos(7*a)+.017*sin(4*a-.4*j)+d];
    };
    for(let j=1;j<rows.length;j++){
      const m=j===5?stripe:outer;
      for(let i=-6;i<6;i++)face('cloth',point(i,j),point(i+1,j),point(i+1,j-1),point(i,j-1),m);
      for(const i of [-6,6])face('cloth',point(i,j,-.114),point(i,j),point(i,j-1),point(i,j-1,-.114),inner);
      W.line('cloth',point(0,j-1,.007),point(0,j,.007),.014,inner);
      if(j%2===0)pipe('rust',point(0,j,.004),point(0,j,.026),.013);
    }
    for(const s of [-1,1]){
      const p=(r,h,v)=>[u+s*r,h,v];
      const section=[[.148,1.965,.045],[.211,1.885,.101],[.286,1.653,.086],
        [.307,1.589,.096],[.302,1.537,.079],[.325,1.37,.085],
        [.334,1.314,.089],[.34,1.172,.084],[.343,1.16,.071]];
      const sleeve=(i,j)=>{
        const [a,h,r]=section[i],d=j*PI/4;
        return p(a+r*cos(d),h-.02*cos(d+1.2*i),.147+r*sin(d)+.014*sin(i*.94));
      };
      for(let i=0;i<section.length-1;i++)for(let j=0;j<8;j++){
        face('cloth',sleeve(i,j),sleeve(i+1,j),sleeve(i+1,j+1),sleeve(i,j+1),i===5?stripe:i===7?inner:outer);
      }
      face('cloth',p(.042,1.423,.302),p(.186,1.449,.286),p(.187,1.29,.277),p(.053,1.242,.298),outer);
      face('cloth',p(.046,1.428,.306),p(.189,1.45,.287),p(.186,1.431,.287),p(.049,1.403,.304),inner);
      face('cloth',p(.011,1.84,.29),p(.134,1.916,.273),p(.097,2.051,.243),p(0,2.025,.271),inner);
    }
  }
  function drum(W,u,v,y,paint){
    const {pipe}=W;
    pipe('plain',[u,y,v],[u,y+.805,v],.286,{...paint,solid:true},14);
    for(const h of [.014,.249,.537,.803])pipe('metal',[u,y+h-.013,v],[u,y+h+.011,v],.299,iron,14);
    pipe('metal',[u+.143,y+.809,v],[u+.143,y+.84,v],.045,iron,8);
    pipe('plain',[u,y+.365,v],[u,y+.449,v],.288,cream,14);
  }
  function shavings(W,u){
    // Sparse curls in the lee of the bench and a few on the work surface.
    // Keep strips out of both doorway approaches.
    for(let j=0;j<57;j++){
      const top=j<13;
      const x=u+(rng()-.5)*(top?.521:1.928),z=top?.663+.158*rng():.891+.628*pow(rng(),2);
      const a=(rng()-.5)*PI,r=.012+.064*rng();
      const at=(s,t)=>[x+s*cos(a)-t*sin(a),top?.909:.014,z+s*sin(a)+t*cos(a)];
      const A=at(0,-.004),B=at(0,.004),C=at(r,.007),D=at(1.11*r,-.004);
      C[1]+=r*.22;D[1]+=r*.142;
      W.face('wood',A,B,C,D,j%3?ash:cream);
      if(r>.042){
        const p=at(1.21*r,.003);p[1]+=.03;
        tri('wood',W.p(...C),W.p(...D),W.p(...p),ash);
      }
    }
  }
  function conduit(W,u,h,top,offset){
    const {block:b,pipe}=W;
    pipe('metal',[u,h+.23,.053],[u,top,.053],.022,iron);
    pipe('metal',[u,top,.053],[u,top,offset],.025,iron);
    for(let y=h+.39;y<top-.05;y+=.746)b('rust',u,y,.054,.091,.036,.072);
    b('metal',u,h,.096,.392,.532,.176);
    b('teal',u,h,.194,.354,.486,.051,ash);
    b('metal',u+.106,h,.233,.039,.153,.044);
    b('plain',u-.063,h+.111,.223,.133,.067,.014,cream);
    for(let j=-1;j<2;j++)b('rust',u-.047,h-.125+.036*j,.223,.147,.012,.028);
  }
  function roughStock(W,u){
    // Stock laminae sorted by thickness on pegs. A pair of battered
    // solvent drums tucked under the rack makes the footprint readable.
    for(const k of [-1,1]){
      W.block('metal',u+k*.917,1.625,.064,.06,1.677,.081,iron);
      for(const h of [1.151,1.633,2.11]){
        W.block('metal',u+k*.917,h,.206,.053,.048,.366);
        W.line('metal',[u+k*.917,h-.233,.095],[u+k*.917,h,.374],.027);
      }
    }
    for(let j=0;j<3;j++)for(let i=0;i<=2+j;i++){
      W.block(i===0?'teal':'wood',u+(rng()-.5)*.278,1.2+j*.479+.051*i,.221,
        3.09-.576*rng(),.049,.249,ash);
    }
    drum(W,u+.639,.465,.012,{color:'#416761'});
    drum(W,u-.038,.514,.012,{color:'#7c4b33'});
    W.block('wood',u+.381,.865,.475,1.466,.076,.473,{solid:true});
    can(W,u+.597,.902,.402,.121,.194,'#b39554');
  }
  locker(wall(-3.96,0,-1,0),.066,'teal');
  locker(wall(4.86,0,1,0),-8.967,'teal');
  slicker(wall(-3.96,0,-1,0),1.448);
  slicker(wall(4.86,0,1,0),-7.762);
  shavings(wall(-10.64,3.834,1,0),-.834);
  shavings(wall(10.64,9.764,-1,0),-.801);
  conduit(wall(-3.96,0,-1,0),5.783,1.472,3.48,.095);
  conduit(wall(4.86,0,1,0),-1.661,1.432,3.69,.117);
  roughStock(wall(4.86,0,1,0),-4.736);

  // Each room has a continuous dado split at the operable openings.
  for(const [x,a,b,n] of [[-3.96,-3.64,2.2,-1],[-3.96,5.2,12.64,-1],[-10.64,-3.64,12.64,1],
    [4.86,-8.64,-7.75,1],[4.86,-5.55,-1.95,1],[4.86,1.15,12.64,1],[10.64,-8.64,12.64,-1]]){
    rail(wall(x,(a+b)/2,n,0),b-a,x<0?'teal':'stone');
  }
  for(const [z,a,b,n] of [[12.64,-10.64,-3.96,-1],[-3.64,-10.64,-8.45,1],[-3.64,-6.05,-3.96,1],
    [12.64,4.86,10.64,-1],[-8.64,4.86,6.45,1],[-8.64,9.05,10.64,1]]){
    rail(wall((a+b)/2,z,0,n),b-a,a<0?'teal':'stone');
  }
  loft(wall(-7.3,12.64,0,-1));
  const near=wall(-3.96,0,-1,0),far=wall(4.86,0,1,0);
  oars(near,8.179,1.734,3);
  oars(wall(10.64,0,-1,0),4.762,2.166,3);
  oars(wall(7.75,12.64,0,-1),0,1.607,2);
  buoy(near,-1.471,1.736);buoy(far,3.784,1.742);
  buoy(wall(7.75,12.64,0,-1),-1.981,1.821);
  box('metal',[7.75,2.717,12.593],[2.274,.478,.105]);
  sign('VELA  •  08',[7.75,2.717,12.535],[2.201,.417],PI,{bg:'#68332b',fg:'#cdbf9f'});
  // The power run follows the head of each opening. The switch drops
  // stop at the junctions and the mounting straps line up with roof trusses.
  for(const [x,y,a,b,turns] of [[-4.055,3.48,-3.64,12.64,[-.55,2.06,5.34,8.41,11.88]],
    [4.977,3.69,-8.64,12.64,[-8.01,-4.14,-.4,3.37,7.154,11.11]]]){
    rod('metal',[x,y,a],[x,y,b],.025,iron);
    for(const c of turns)box('rust',[x,y,c],[.216,.082,.078]);
  }
  // The boatwright's high transom and small spare-parts cabinet face the
  // open lane. Neither intrudes into the quay exit or its head clearance.
  function quayStores(){
    const W=wall(-7.25,-3.64,0,1),{block:b,pipe,line,face}=W;
    b('wood',0,3.387,.039,2.445,.741,.091);
    // Frosted lights. Warped panes scatter the daylight differently,
    // especially the opening ones over the handles.
    for(let i=0;i<8;i++)for(let j=0;j<2;j++){
      const u=.29*(i-3.5),k=((i*7+j*13)%11)*.052;
      const intensity=.083+k*.174;
      b('glass',u,3.244+j*.294,.088,.284,.296,.015,
        {emit:[intensity,intensity*.88,intensity*.637],rot:[.038*k,0,0]});
    }
    for(const h of [3.086,3.387,3.695])b('metal',0,h,.113,2.384,.027,.045,soot);
    for(let j=0;j<=8;j++){
      b('metal',(j-4)*.29,3.391,.116,j%4 ? .021 : .045,.633,.046,soot);
    }
    for(const u of [-1.19,1.19])b('wood',u,3.4,.129,.071,.762,.107,ash);
    for(const u of [-.61,.61]){
      b('rust',u,3.072,.144,.099,.082,.052);
      pipe('metal',[u,3.097,.177],[u,3.003,.221],.011,iron);
    }
    // Only the central tray stands open. A gauge, two chisels, tins of
    // marine finish and a strip of spare oak all have their own supports.
    b('wood',2.224,1.66,.044,1.579,1.476,.092,ash);
    for(const u of [1.47,2.981])b('wood',u,1.655,.128,.073,1.539,.25);
    for(const h of [.911,1.437,1.919,2.401]){
      b('wood',2.224,h,.131,1.653,.05,.263);
      b('teal',2.224,h+.031,.247,1.597,.067,.039,cream);
    }
    // Strip light under the parts shelf, with a rolled front lip.
    b('metal',2.24,1.894,.227,.936,.04,.208,iron);
    b('metal',2.24,1.879,.33,.956,.066,.022,soot);
    box('plain',lights[6].slice(0,3),[.837,.027,.051],glow(6));
    for(const u of [1.684,2.764]){
      line('metal',[u,.717,.073],[u,.886,.226],.023,iron);
    }
    for(let i=0;i<3;i++){
      const u=1.156+i*.425;
      b('wood',u+.613,2.138,.147,.381,.316,.18,{color:i===1?'#a4957a':'#d1c4ad'});
      b('metal',u+.613,2.168,.248,.125,.062,.024);
      b('plain',u+.613,2.168,.263,.097,.039,.006,cream);
      b('rust',u+.613,2.076,.269,.088,.031,.037);
    }
    for(let i=0;i<4;i++){
      const u=1.583+.193*i;
      can(W,u,.944,.147,.084,.204+.047*(i%2),['#586f67','#b35e37','#928365','#c3c3af'][i]);
    }
    for(let i=0;i<4;i++)b('wood',2.606,.957+i*.046,.147,.559,.039,.154,ash);
    pipe('plain',[1.85,1.692,.094],[1.85,1.692,.101],.17,cream,18);
    pipe('rust',[1.85,1.692,.079],[1.85,1.692,.097],.187,iron,18);
    line('plain',[1.85,1.692,.109],[1.77,1.786,.109],.011,soot);
    for(let j=0;j<9;j++){
      const a=j*.534-.59;
      const tick=r=>[1.85+Math.cos(a)*r,1.692+Math.sin(a)*r,.11];
      line('plain',tick(.121),tick(.152),.008,soot);
    }
    const pegs=[2.143,2.396,2.688];
    for(const [i,u] of pegs.entries()){
      b('metal',u,1.699,.145,.066,.323,.054,iron);
      b('wood',u,1.77,.154,.083,.163,.079,i===2?ash:cream);
    }
    b('teal',2.427,1.654,.213,.727,.066,.042);
    // A bent hardwood template hangs over the drawer rack.
    const outline=(t,h)=>[1.413+1.623*t,2.581+h+.169*sin(PI*t),.047];
    for(let j=0;j<12;j++){
      const u=j/12,v=(j+1)/12;
      face('wood',outline(u,0),outline(v,0),outline(v,.057),outline(u,.057),ash);
    }
    for(const u of [1.663,2.789])b('rust',u,2.68,.048,.017,.022,.08);
  }
  quayStores();
  launch();hoist();
}
