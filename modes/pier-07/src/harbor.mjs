// Vellara • Pier 07. All distances in metres. The coast is an actual bowl
// of triangles around the walkable quay. No camera-facing scenery.
import {shoreline} from './shoreline.mjs';

export function harbor({ box, beam, tube, tri, sign, rng }) {
  const { sin, cos, PI } = Math;
  const range=(lo,hi)=>lo+rng()*(hi-lo);
  const color=c=>({color:c});
  const tint=(c,amount)=>'#'+c.map(v=>Math.round(Math.min(255,v*amount)).toString(16).padStart(2,'0')).join('');
  const quad=(m,a,b,c,d,o)=>{tri(m,a,b,c,o);tri(m,c,d,a,o);};
  const metal='#435052', soot='#282e2d', ivory='#eee4cf', oxide='#a6502e';
  const chord=(a,b,w,c=metal)=>beam('plain',a,b,w,color(c));
  const block=(p,v,c,opts={})=>box('plain',p,v,{color:c,...opts});
  const rod=(a,b,r,c,sides=8)=>tube('plain',a,b,r,{color:c,sides});
  function curve(a,b,w,sag,c,n=8){
    let last=a;
    for(let i=1;i<=n;i++){
      const t=i/n, p=a.map((v,j)=>v+(b[j]-v)*t);
      p[1]-=4*sag*t*(1-t);
      chord(last,p,w,c);
      last=p;
    }
  }

  // Keep the original shoreline stream boundary so dressing the distant
  // hills cannot reshuffle the individually tinted stones on the playable quay.
  let state=Math.floor(rng()*4294967296);
  for(let i=1;i<20472;i++)rng();
  const detail=()=>((state=(Math.imul(state,1664525)+1013904223)>>>0)/4294967296);
  shoreline({tri,box,beam,rng:detail});

  // Articulated dock derrick. The small A-frame behind the cab and the
  // two traveling cables share the actual lattice endpoints.
  const cx=2.85,cz=-17.35;
  const at=(u,v,l)=>[cx+u,v,cz+l];
  box('stone',at(0,.128,0),[2.62,.256,2.55],{solid:true});
  for(const sx of [-1,1])for(const sz of [-1,1]){
    const foot=at(sx,.29,sz),head=at(sx*.6,2.33,sz*.55);
    block(foot,[.41,.11,.41],soot);
    box('rust',at(sx,.46,sz),[.27,.54,.27],{solid:true});
    beam('rust',foot,head,.205);
    chord(foot,at(-sx*.6,2.27,sz*.55),.065);
    chord(foot,at(sx*.6,2.27,-sz*.55),.065);
    chord(at(sx*.81,1.26,sz*.81),at(-sx*.81,1.26,sz*.81),.08);
    block(at(sx*.34,.32+sz*.03,sz*1.13),[.36,.105,.06],'#ffae3b');
  }
  block(at(0,2.34,0),[1.91,.2,1.72],soot);
  rod(at(0,2.38,0),at(0,2.68,0),.75,oxide,14);
  block(at(0,2.68,0),[2.5,.14,1.92],metal);
  for(const z of [-.85,.85]){
    for(const x of [-1.19,0,1.19])chord(at(x,2.72,z),at(x,3.19,z),.029);
    for(const h of [2.97,3.19])chord(at(-1.19,h,z),at(1.19,h,z),.026);
  }
  box('rust',at(.78,3.07,-.05),[.85,.72,1.33]);
  for(let i=0;i<4;i++)block(at(.82,2.93+i*.104,.63),[.49,.045,.04],soot);
  block(at(-.09,3.26,.35),[.96,1.09,.92],'#a5683d');
  for(let i=0;i<3;i++)box('glass',at(-.39+.303*i,3.46,.814),[.268,.515,.018]);
  box('glass',at(-.577,3.46,.35),[.018,.515,.72]);
  box('metal',at(-.09,3.84,.35),[1.19,.091,1.09]);
  for(const z of [-.76,.2]){
    chord(at(.89,2.81,z),at(.57,4.37,z),.094);
    chord(at(-.65,2.81,z),at(.57,4.37,z),.066);
  }
  rod(at(.57,4.37,-.83),at(.57,4.37,.24),.093,soot);
  const boom=(f,edge,side)=>{
    const r=(.18+.16*sin(PI*f))*(1-.57*f);
    return at(-.68-f*2.52+edge*r*.76,2.92+3.21*f+edge*r*.59,-.26-f*.54+side*r);
  };
  for(const s of [-1,1]){
    for(const e of [-1,1])chord(boom(0,e,s),boom(.5,e,s),.048,oxide);
    for(const e of [-1,1])chord(boom(.5,e,s),boom(1,e,s),.042,oxide);
    for(let i=0;i<10;i++){
      const e=i%2?-1:1;
      chord(boom(i/10,e,s),boom((i+1)/10,-e,s),.03,metal);
      chord(boom(i/10,s,e),boom((i+1)/10,s,-e),.027,metal);
    }
    chord(at(.57,4.37,-.26+s*.47),boom(1,1,s),.017,soot);
  }
  const end=boom(1,0,0);
  const pt=(dx,dy,dz=0)=>[end[0]+dx,end[1]+dy,end[2]+dz];
  rod(pt(0,0,-.22),pt(0,0,.22),.145,oxide);
  for(const e of [-1,1])chord(pt(.12*e,0),pt(.04*e,-2.34),.016,soot);
  block(pt(0,-2.34),[.17,.27,.13],'#e89732');
  for(let i=0;i<7;i++){
    const hook=k=>pt(.08*cos(2.27+k*.68),-.08*sin(2.27+k*.68)-2.59);
    chord(hook(i),hook(i+1),.037,soot);
  }
  // A shared loft gives the fishing boats and yachts a curved sheer, topside
  // flare and a continuous set of hull UVs. Deck hardware is measured from
  // the same stations as the cap rail, so ropes stay attached at each end.
  function craft(x,z,yaw,scale,paint,sail=false,bare=false,moored=false){
    const p=(u,v,w=0)=>[x+scale*(u*cos(yaw)+w*sin(yaw)),v*scale-.62,z+scale*(w*cos(yaw)-u*sin(yaw))];
    const sizes=d=>d.map(v=>scale*v);
    const part=(m,u,v,w,d,c)=>box(m,p(u,v,w),sizes(d),{color:c,rot:[0,yaw,0]});
    const b=(...args)=>part('plain',...args);
    const rail=(a,b,r,c=metal)=>tube('plain',p(...a),p(...b),r*scale,{color:c,sides:6});
    const stations=moored?20:10;
    function edge(t,s,f=1,out=0){
      const u=t*6.42-3;
      const w=.019+.99*(1-t**3.7)-.105*(1-t)**5;
      const h=.642+.12*(1-t)**4+.388*t**3.6;
      return p(u*(.93+.07*f),-.22+f*(.22+h),s*(w*(.74+.26*f)+out));
    }
    const bands=moored?[
      [0,.29,'red','#cda991'],[.29,.316,'plain','#5a3022'],[.316,.344,'plain','#d7ad73'],
      [.344,.898,'teal','#b0d0d9'],[.898,.939,'plain','#2d2921'],[.939,.982,'plaster','#edd8b8'],
      [.982,1,'wood','#d7bfa3']
    ]:[[0,.33,'plain',oxide],[.33,.88,'plain',paint],[.88,1,'plain',ivory]];
    for(let i=0;i<stations;i++){
      const t=i/stations,n=(i+1)/stations;
      for(const s of [1,-1]){
        const a=s>0?t:n,j=s>0?n:t;
        for(const [lo,hi,m,c] of bands){
          const face=(t,f)=>edge(t,s,f);
          const uv=(u,h)=>[h*.79,u*3.45];
          const v=[uv(a,lo),uv(j,lo),uv(j,hi),uv(a,hi)];
          tri(m,face(a,lo),face(j,lo),face(j,hi),{color:c,uv:[v[0],v[1],v[2]]});
          tri(m,face(j,hi),face(a,hi),face(a,lo),{color:c,uv:[v[2],v[3],v[0]]});
        }
        if(moored){
          // Projecting black rub strake, narrow copper pin line, board seams.
          for(const [f,w,c] of [[.92,.031,'#2b261e'],[.852,.009,'#cbaa77'],[.58,.006,'#20302a']])
            chord(edge(a,s,f,.006),edge(j,s,f,.006),w,c);
        }
      }
      quad('wood',edge(t,1),edge(n,1),edge(n,-1),edge(t,-1),color('#c6b09a'));
    }
    for(const t of [0,1]){
      const s=t?-1:1;
      quad('plain',edge(t,-s,0),edge(t,s,0),edge(t,s),edge(t,-s),color(paint));
    }
    if(sail){
      b(-.18,.85,0,[2.8,.52,1.44],ivory);
      const m=p(.41,7.74);
      chord(p(.41,1),m,.075*scale,metal);
      chord(m,p(3.25,.93),.018*scale,metal);
      chord(m,p(-2.96,.71),.017*scale,metal);
      chord(p(.41,1.62),p(-2.94,1.91),.064*scale,ivory);
      if(!bare){
        for(const [u,v,c] of [[-2.87,1.97,'#f5edd7'],[2.96,1.16,'#ffe4c2']]){
          const foot=u>0?.6:.29,base=u>0?1.23:1.69;
          const h=(r,t)=>p(foot+(u-foot)*r*(1-t),base+(v-base)*r*(1-t)+5.74*t,
            sin(r*PI)*(.61+.17*sin(5*t))*(1-t));
          for(let i=0;i<7;i++)for(let j=0;j<7;j++){
            const a=h(i/7,j/7),b=h((i+1)/7,j/7),d=h(i/7,(j+1)/7),e=h((i+1)/7,(j+1)/7);
            const cloth=color(j===1&&u<0?'#d78857':c);
            tri('plain',a,b,d,cloth);
            if(j<6)tri('plain',b,e,d,cloth);
          }
          for(let j=1;j<7;j++)for(let i=0;i<7;i++)
            chord(h(i/7,j/7),h((i+1)/7,j/7),.012*scale,'#aca595');
        }
      }
      for(const s of [-1,1]){
        for(let i=0;i<3;i++)b(-1+i*.68,.91,s*.73,[.52,.19,.04],soot);
        chord(m,p(.44,.7,s*.93),.012*scale,metal);
        chord(p(.41,5),p(.41,5,s*.62),.022*scale,ivory);
        for(let k=0;k<4;k++){
          const a=edge(.02+k*.3,s),b=edge(.32+k*.3,s);
          const up=v=>[v[0],v[1]+.34*scale,v[2]];
          chord(a,up(a),.021*scale,metal);
          chord(up(a),up(b),.013*scale,metal);
        }
      }
      tri('plain',m,p(.41,7.42),p(-.61,7.56),color(oxide));
      return;
    }

    // Planked launch, wrapped steel coaming and wheelhouse. Three windows
    // per side have deep gaskets, small sills and external top drip strips.
    part('plaster',.19,.789,0,[2.19,.394,1.44],'#fff2d6');
    part('plaster',.25,1.414,0,[1.82,.866,1.36],'#f6e6c9');
    b(.25,1.86,0,[2.096,.088,1.62],soot);
    part('teal',.25,1.939,0,[2.15,.101,1.68],'#cee8d8');
    for(const s of [-1,1]){
      b(.25,1.192,s*.703,[1.85,.049,.071],paint);
      for(let i=0;i<3;i++){
        const a=-.338+i*.587;
        b(a,1.483,s*.686,[.516,.48,.04],soot);
        part('glass',a,1.48,s*.712,[.469,.439,.02],'#dce1df');
        if(moored){
          b(a,1.699,s*.729,[.519,.023,.022],metal);
          b(a,1.252,s*.729,[.519,.029,.022],'#d7cdb0');
        }
      }
      for(let j=0;j<2;j++){
        b(.25+s*.923,1.488,j*.637-.319,[.04,.48,.57],soot);
        part('glass',.25+s*.948,1.488,j*.637-.319,[.013,.424,.52],ivory);
      }
      b(.19,1.008,s*.691,[2.08,.04,.08],metal);
    }
    // Radio mast, antennae, running lights and the forward guard rails.
    rail([.19,1.949],[.19,3.26],.032);
    rail([.19,2.08],[.19,2.92],.044,ivory);
    rail([.19,2.73,-.59],[.19,2.73,.59],.027);
    rail([.19,3.21],[.16,3.78],.009);
    rail([-.56,1.932],[-.88,3.06],.013);
    b(.19,3.213,0,[.146,.103,.14],'#f4cf89');
    for(const s of [-1,1]){
      chord(p(.19,2.72,s*.58),p(.19,2.23),.025*scale,metal);
      b(.19,2.81,s*.567,[.088,.132,.075],s>0?'#006648':'#bf3221');
      for(const side of [[.021,.107,.195,.295],[.697,.795,.892,.976]]){
        let prev=null;
        for(const t of side){
          const foot=edge(t,s),top=[foot[0],foot[1]+.28*scale,foot[2]];
          chord(foot,top,.023*scale,metal);
          if(prev)chord(prev,top,.024*scale,metal);
          prev=top;
        }
      }
    }
    if(!moored){
      for(let i=0;i<3;i++)b(-2.42+i*.46,.86,.14,[.431,.4,.69],i%2?'#d88742':'#367e84');
      return;
    }
    // Salt-stained aft deck. Nested fish trays with molded ridges and slots.
    for(const [u,w,layers,c] of [[-2.38,.23,2,'#a45124'],[-1.89,.22,1,'#b67a31'],[-2.19,-.52,3,'#276367']]){
      for(let j=0;j<layers;j++){
        const h=.78+.193*j;
        b(u,h,w,[.439,.18,.62],c);
        for(let k=0;k<3;k++)b(u,h+.069-k*.065,w,[.461,.022,.647],c);
        for(let k=0;k<5;k++)b(u-.155+k*.078,h+.033,w+.314,[.056,.023,.009],soot);
        b(u,h+.091,w,[.397,.012,.564],'#4d3928');
      }
    }
    // Coiled deck lines wind inwards to a small standing bight.
    for(const side of [-1,1]){
      const coil=t=>p(-1.448+(.198-.111*t)*cos(t*6*PI),.674+.025*t,.566*side+(.22-.101*t)*sin(t*6*PI));
      for(let i=0;i<42;i++)chord(coil(i/42),coil((i+1)/42),.028,'#c69e69');
    }
    // Slim shutters, metal grab bars and handrails.
    for(let i=0;i<4;i++)b(1.012,1.042+i*.037,.737,[.148,.017,.023],metal);
    for(const u of [-.632,1.13]){
      rail([u,.864,.814],[u,1.77,.814],.014,'#827b67');
      for(const h of [.864,1.77])rail([u,h,.688],[u,h,.814],.018);
    }
    for(const w of [-.33,.33])rail([1.218,1.24,w-.15],[1.22,1.573,w+.081],.014,soot);
    for(const s of [-1,1]){
      b(.247,1.95,s*.856,[2.154,.034,.019],ivory);
      b(.23,2.029,s*.578,[1.75,.044,.039],metal);
      for(const u of [-.47,.97])b(u,1.987,s*.578,[.032,.092,.041],soot);
    }
    part('metal',-.86,.913,-.533,[.19,.593,.177],'#9e856a');
    rail([-.86,.872,-.533],[-.86,2.227,-.533],.069,soot);
    rail([-.86,2.227,-.533],[-1.071,2.243,-.533],.071,metal);
    part('wood',1.783,.829,0,[.61,.189,.51],ivory);
    b(1.783,.921,0,[.657,.056,.538],'#46362e');
    // Life ring with stitched canvas sectors, rope loops and bracket.
    for(const u of [-.494,.018])rail([u,1.115,.675],[u,1.115,.875],.024);
    const ring=(a)=>p(-.238+.269*cos(a),1.121+.269*sin(a),.828);
    for(let i=0;i<32;i++)
      rod(ring(i*PI/16),ring((i+1)*PI/16),.054,i%8<2?'#ffe6bb':'#db4517',7);
    for(const t of [.16,.34,.68,.8]){
      const [u,v,w]=edge(t,1),x=u+.024,z=w+.159;
      const top=[x,v-.031,z],end=[x+.032,v-.339,z];
      chord(edge(t,1),top,.022,'#756b50');
      rod(top,end,.084,t<.2?'#ac5d31':'#d3c9aa');
      for(const q of [top,end]){
        const [x,y,z]=q;
        rod([x,y-.031,z],[x,y+.033,z],.087,'#405354');
      }
    }
    // Fairleads sit on the rail. Tie the two hawser ends to the same
    // positions as their cast bases rather than to world-space estimates.
    for(const [u,h,w,post] of [[-2.724,.773,.794,-12.36],[2.683,.981,.342,-5.25]]){
      b(u,h,w,[.253,.109,.084],metal);
      rail([u-.194,h+.068,w],[u+.194,h+.068,w],.025,soot);
      curve([post,.349,-18.46],p(u,h+.062,w),.044,.238,'#9c8055',15);
    }
    sign('VEL  •  207',p(.599,1.083,.748),[.601,.134],yaw,{bg:'#21514d',fg:'#f9e2b5'});
  }
  craft(-8.4,-41,-.23,.96,'#43667d',true);
  craft(11.9,-39,.42,1.52,'#2b5262');
  craft(-26,-61,-.47,.72,oxide,true);
  craft(4,-67,-.08,.68,'#215774',true,true);
  craft(29,-54,.44,.8,ivory,true);
  craft(-8.91,-21.7,.094,.97,'#1e6269',false,false,true);

  // Quay retaining walls, cast bollards and mooring lines.
  box('stone',[0,-.61,-18.94],[26,1.12,.43]);
  for(let i=-6;i<=6;i++){
    box('stone',[i*2,-.088,-19.08],[1.976,.163,.43],{color:tint([211,202,178],range(.92,1.04))});
  }
  const bollards=[-12.36,-8.63,-5.25,-1.63,1.02,4.76,8.2,11.91];
  for(const x of bollards){
    const z=-18.46;
    box('rust',[x,.045,z],[.48,.09,.44],{solid:true});
    rod([x,.074,z],[x,.566,z],.154,soot,12);
    rod([x,.48,z],[x,.529,z],.156,'#e6bb66',12);
    rod([x,.536,z],[x,.641,z],.211,'#27302f',12);
    for(const d of [-1,1])for(const e of [-1,1])
      rod([x+d*.18,.09,z+e*.16],[x+d*.18,.13,z+e*.16],.025,metal,6);
    if(x< -4){
      for(let i=0;i<3;i++)rod([x,.26+.042*i,z],[x,.299+.042*i,z],.173,'#97815d',12);
    }
  }
  for(let i=4;i<7;i++)curve([bollards[i],.38,-18.46],[bollards[i+1],.38,-18.46],.038,.29,'#716044');

  // Paired channel markers and two breakwaters. Handrail cables pass
  // behind the working edge and terminate before each lamp gallery.
  for(const s of [-1,1]){
    const center=s*22;
    box('stone',[center,-.19,-37.5],[3.7,1.26,39]);
    box('stone',[center-s*5.19,-.19,-18.72],[7,1.26,1.44]);
    let last=null;
    for(let i=0;i<13;i++){
      const z=-19.5-i*2.74,x=center+s*1.54;
      const cap=[x,1.46,z];
      rod([x,.44,z],cap,.055,metal);
      if(last)curve(last,cap,.024,.17,'#363936',4);
      last=cap;
      // Rusted dock irons, timber fenders and intermittent mooring posts.
      box('wood',[center-s*1.87,-.19,z],[.208,1.584,.309],{color:'#998d7e'});
      block([center-s*1.87,.362,z],[.236,.095,.328],soot);
      if(i%2===0){
        const q=v=>[center-s*1.39,v,z+.2];
        rod(q(.41),q(.83),.149,soot);
        rod(q(.771),q(.859),.194,'#b68448');
      }
      if(i===1||i===10){
        const stem=[x,4.1,z],tip=[x-.69*s,4.244,z];
        chord([x,.44,z],stem,.082);
        chord(stem,tip,.074);
        rod(tip,[tip[0],4.097,z],.19,soot);
        rod([tip[0],4.091,z],[tip[0],4.12,z],.181,ivory);
      }
      if((s<0?[4,5,6,9]:[2,3,7]).includes(i)){
        const count=i%4===0?2:1;
        for(let l=0;l<count;l++){
          const y=.945+l*1.02;
          box('wood',[center,y,z],[1.42,1.02,1.89],{color:'#cfc2a2'});
          for(const d of [-1,1]){
            box('wood',[center-s*.727,y+d*.397,z],[.064,.117,1.879]);
            box('metal',[center-s*.762,y,z+d*.706],[.029,1.013,.071]);
          }
        }
      }
    }
    const light=s===1?'#489380':'#c74335';
    const axis=h=>[center,h,-55];
    const rim=(i,h,r)=>[center+r*cos(i*PI/6),h,-55+r*sin(i*PI/6)];
    rod(axis(.36),axis(.82),1.409,metal,12);
    for(let j=0;j<6;j++){
      const bottom=.82+j*.795,mat=j%2?'plaster':s<0?'red':'teal';
      const base=1.16-j*.052;
      for(let i=0;i<12;i++)quad(mat,rim(i,bottom,base),rim(i,bottom+.795,base-.052),
          rim(i+1,bottom+.795,base-.052),rim(i+1,bottom,base),{color:ivory});
    }
    block([center,1.55,-53.89],[.59,1.54,.115],soot);
    block([center,2.355,-53.83],[.79,.082,.309],metal);
    block([center,4.112,-54.02],[.349,.669,.087],metal);
    rod(axis(5.55),axis(5.78),1.336,metal,12);
    tube('glass',axis(5.78),axis(6.88),.621,{emit:[.37,.23,.1],sides:12});
    for(let i=0;i<12;i++){
      chord(rim(i,5.78,.624),rim(i,6.88,.624),.053,soot);
      chord(rim(i,5.78,1.24),rim(i,6.33,1.24),.041,soot);
      chord(rim(i,6.33,1.24),rim(i+1,6.33,1.24),.046,soot);
      tri('plain',rim(i,6.88,.827),axis(7.49),rim(i+1,6.88,.827),color(light));
    }
    chord(axis(7.02),axis(8.145),.055);
    for(let j=0;j<5;j++){
      const x=s*(13.39+.38*sin(j+.5)),z=-26-5.6*j+.37*s;
      if(j===2&&s>0)continue;
      rod([x,-.91,z],[x,-.41,z],.34,light,10);
      rod([x,-.45,z],[x,-.349,z],.298,soot,10);
      rod([x,-.349,z],[x,.147,z],.088,ivory);
      rod([x,.147,z],[x,.294,z],.119,light);
    }
  }
}
