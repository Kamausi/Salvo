// Draw the original flat-roof sequence before fitting anything. The next
// house shares this stream, including on the scenery rows without IDs.
function vellaraRoofPlan(b,random){
  const w=b.x1-b.x0,d=b.z1-b.z0;
  const sample=inset=>({x:b.x0+inset+random()*(w-2*inset),z:b.z0+inset+random()*(d-2*inset)});
  const flues=[sample(.8),sample(.8)];
  const tank=random()<.6?sample(1):null,rod=random()<.5?sample(.6):null;

  // Reserve the cistern and its return first. Treat the flashing, pipe and
  // mast foot as square envelopes with 6 cm between them. The closest free
  // point is on an envelope edge, a deck edge or the original coordinate.
  const taken=[];
  function place(p,r){
    const edge=r+.125; // deck is inset 10 cm, leave a further 25 mm clear
    const x0=b.x0+edge,x1=b.x1-edge,z0=b.z0+edge,z1=b.z1-edge;
    const xs=[p.x,x0,x1],zs=[p.z,z0,z1];
    for(const q of taken){
      const gap=q.r+r+.06;
      xs.push(q.x-gap,q.x+gap);
      zs.push(q.z-gap,q.z+gap);
    }
    let best=null,dist=Infinity;
    for(const x of xs)for(const z of zs){
      if(x<x0||x>x1||z<z0||z>z1)continue;
      const dd=(x-p.x)**2+(z-p.z)**2;
      if(dd>=dist)continue;
      if(taken.some(q=>Math.max(Math.abs(x-q.x),Math.abs(z-q.z))<q.r+r+.06-1e-8))continue;
      best={x,z};dist=dd;
    }
    if(!best)throw Error("Vellara roof too small for its fittings");
    taken.push({...best,r});
    return best;
  }
  return {tank:tank&&place(tank,.62),flues:flues.map(p=>place(p,.42)),rod:rod&&place(rod,.095)};
}

// Fired terrace pavers. Two widths to each length, with a narrow joint
// and rough rolled edges. Sample four periodic noise bands so adjacent
// roofs share a physical module without sharing stains or exact colours.
function vellaraCotto(g,w,h){
  const rand=rng32(1917),image=g.createImageData(w,h),pixels=image.data;
  const salt=Float32Array.from({length:65536},()=>rand()-.5);
  function noise(u,v,size){
    const x=Math.floor(u),z=Math.floor(v),s=size-1;
    const a=u-x,b=v-z,f=a*a*(3-2*a),t=b*b*(3-2*b);
    const row=j=>salt[(j&s)*256+(x&s)]*(1-f)+salt[(j&s)*256+((x+1)&s)]*f;
    return row(z)*(1-t)+row(z+1)*t;
  }
  for(let j=0,i=0;j<h;j++)for(let k=0;k<w;k++){
    const u=k/w,v=j/h,grain=rand()-.5;
    const drift=noise(u*4,v*4,4),scale=noise(u*16,v*16,16);
    const grit=noise(128*u,128*v,128),sand=noise(256*u,256*v,256);
    const z=v*16+.024*grit+.016*scale,y=Math.floor(z);
    const x=u*8+(y&1)*.5+.011*sand+.01*drift;
    const t=(y&15)*256+(Math.floor(x)&7);
    const edge=Math.min(.5-Math.abs((z-y)-.5),1-2*Math.abs((x-Math.floor(x))-.5));
    const ridges=Math.min(1,edge*24);
    const joint=Math.max(0,1-edge*41+grain*.29);
    const fired=shade=>shade*(1-joint)+joint*145;
    const base=36*drift+21*scale+24*grit+31*sand+26*grain+22*ridges-(rand()<.02?42:0);
    pixels[i++]=fired(172+52*salt[t])+base;
    pixels[i++]=fired(120+47*salt[t]+25*salt[t+10])+base;
    pixels[i++]=fired(83+48*salt[t]+24*salt[t+10])+base;
    pixels[i++]=255;
  }
  g.putImageData(image,0,0);
}

function vellaraRoof(b,S,{flues,tank,rod}){
  if(Batch.omit)return;
  const y=b.h+.17,w=b.x1-b.x0,d=b.z1-b.z0;
  const rand=rng32(Math.floor(104729*b.x0+6203*b.z0));
  const detailed=qLevel>1&&Number.isInteger(b.i);
  const alloy=vellaraAlloy(),steel='#807865',iron='#443b34',lead='#625e5c';
  freightMaterial('vellaraCotto',512,512,vellaraCotto,.36,0,.84);
  // A 36 by 18 cm paver in world space. Dilute the red with chalk dust.
  box('vellaraCotto',w-.2,.02,d-.2,b.x0+w/2,y-.01,b.z0+d/2,
      ['#b7bac1','#d3c9bd','#c1c7c2'][rand()*3|0],{tu:2.88});

  function turned(site,profile,color,mat=alloy,segments=16){
    const g=new THREE.LatheGeometry(profile.map(([r,h])=>new THREE.Vector2(r,h)),segments);
    put(mat,g,site.x,y,site.z,color);
  }
  function band(site,r,at,h,color,mat=alloy){
    put(mat,new THREE.CylinderGeometry(r,r,h,detailed?24:12),site.x,y+at,site.z,color);
  }
  for(const site of flues){
    // Stepped flashing turns over the joint. A hollow red ceramic liner
    // sits above the stone cap, with a recessed black throat underneath.
    const ht=.60+.28*rand(),{x,z}=site;
    const dark=rand()<.55;
    box(alloy,.82,.041,.82,x,y+.02,z,lead);
    box('stone',.69,.125,.69,x,y+.086,z,'#756554',{tu:1.6});
    box('plaster',.56,ht-.125,.56,x,y+(ht+.125)/2,z,S.wall,{tu:1.49});
    box('stone',.62,.069,.62,x,y+ht-.024,z,'#8d7666',{tu:1.4});
    box('stone',.72,.085,.72,x,y+ht+.05,z,dark?'#b19e87':'#cbad89',{tu:1.42});
    const clay=dark?'#97593a':'#c37a51';
    turned(site,[[.198,ht+.089],[.197,ht+.124],[.153,ht+.157],[.139,ht+.394],
       [.166,ht+.417],[.166,ht+.455],[.145,ht+.463],[.118,ht+.454],[.114,ht+.336]],clay,'stone');
    band(site,.117,ht+.34,.012,'#231d19','plain');
    if(detailed)turned(site,[[.151,ht+.339],[.151,ht+.365],[.139,ht+.365]],'#633d2e','stone');
  }
  if(tank){
    const {x,z}=tank,az=rand()*Math.PI*2;
    const zinc=rand()<.52?'#7d8886':'#797a6d';
    const rim='#9a8e73';
    // Water cistern on stone sleepers, lock seam courses and a pitched
    // lid. The overflow passes the rolled rim and returns to the roof.
    for(const sign of [-1,1])
      box('stone',.88,.11,.15,x,y+.054,z+.25*sign,'#846e57',{tu:1.45});
    band(tank,.423,.521,.83,zinc);
    band(tank,.446,.122,.058,iron);
    band(tank,.448,.162,.029,steel);
    band(tank,.437,.562,.034,lead);
    band(tank,.431,.589,.011,rim);
    band(tank,.451,.937,.054,iron);
    turned(tank,[[.452,.917],[.46,.929],[.46,.963],[.05,1.064]],zinc,alloy,detailed?24:12);
    band(tank,.091,1.063,.044,steel);
    const at=(r,h,a)=>new THREE.Vector3(r*Math.sin(a),h,r*Math.cos(a));
    function pipe(pts,r,c,n=6){
      const curve=new THREE.CatmullRomCurve3(pts);
      put(alloy,new THREE.TubeGeometry(curve,n,r,6),x,y,z,c);
    }
    const verdigris='#4c6155';
    pipe([at(.39,.842,az),at(.506,.842,az),at(.552,.789,az),at(.554,.7,az),at(.554,0,az)],.026,verdigris,14);
    const spout=at(.554,0,az);
    band({x:x+spout.x,z:z+spout.z},.062,.053,.11,iron);
    if(detailed){
      for(const ht of [.201,.733])pipe([at(.55,ht-.022,az),at(.55,ht+.022,az)],.037,rim,1);
      for(let i=0;i<6;i++){
        const a=az+i*Math.PI/3;
        pipe([at(.445,.966,a),at(.074,1.064,a)],.008,lead,1);
        pipe([at(.422,.142,a),at(.422,.92,a)],.01,lead,1);
        for(const h of [.194,.52,.622,.89]){
          const p=at(.429,h,a);
          put(alloy,new THREE.IcosahedronGeometry(.014,0),x+p.x,y+h,z+p.z,rim);
        }
      }
    }
  }
  if(rod){
    band(rod,.09,.055,.11,lead);
    band(rod,.045,.18,.21,iron);
    band(rod,.019,1.02,1.63,steel);
    for(const height of [.32,1.7])band(rod,.035,height,.04,'#c69b64');
    put(alloy,new THREE.CylinderGeometry(.002,.027,.23,6),rod.x,y+1.94,rod.z,'#98704e');
  }
}
