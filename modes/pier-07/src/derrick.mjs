// A small harbour luffing crane, in metres. The square lower trestle never
// turns. The machinery, jib, sheaves and hook share one slewed reference.
export function derrick({box,beam,tube,tri,sign}) {
  const xy=(x,y,z)=>[2.85+x,y,-17.35+z];
  const yaw=-.72, c=Math.cos(yaw), s=Math.sin(yaw);
  const swivel=(x,y,z)=>xy(x*c+z*s,y,z*c-x*s);
  const dark='#2c302d', iron='#545553', faded='#a69781', lip='#b78953';
  const ochre='#cd8d50', primer='#a65939', rust='#7d452e';
  const sides=[-1,1];
  const pin=(a,b,r,color,n=6)=>tube('plain',a,b,r,{sides:n,color});
  const strut=(a,b,w,color)=>beam('plain',a,b,w,{color});
  const cap=(x,y,z,w,h,d,color)=>box('plain',xy(x,y,z),[w,h,d],{color});

  // The original five solids are shared with the controller. Keep the
  // anchor plates inside the plinth and leave the opening clear on the quay.
  box('stone',xy(0,.128,0),[2.62,.256,2.55],{solid:true});
  const stance=f=>1-.413*f;
  const leg=(x,z,f)=>xy(x*stance(f),.38+1.87*f,z*(1-.45*f));
  for(const x of sides) for(const z of sides) {
    box('rust',xy(x,.46,z),[.27,.54,.27],{solid:true});
    cap(x,.298,z,.432,.076,.429,dark);
    for(const i of sides)for(const j of sides){
      const a=x+i*.163,b=z+j*.164;
      pin(xy(a,.333,b),xy(a,.391,b),.029,faded);
    }
    // Flanged iron sections, gusset plates and the broad foot collar.
    beam('rust',leg(x,z,0),leg(x,z,1),.151);
    for(const t of sides){
      const outer=f=>leg(x,z,f).map((v,i)=>i===2?v+t*.086:v);
      strut(outer(0),outer(1),.047,iron);
    }
    cap(x,.661,z,.286,.062,.298,iron);
    cap(x,.729,z,.278,.033,.281,lip);
    const top=leg(x,z,.968);
    box('metal',top,[.256,.17,.236],{color:'#bcb1a3'});
    strut(leg(x,z,.54),xy(x*.21,2.274,z*.494),.08,iron);
    strut(leg(x,z,.54),xy(x*.512,2.274,z*.171),.08,iron);
    if(z<0)strut(leg(x,z,.05),leg(-x,z,.846),.054,faded);
    if(x>0)strut(leg(x,z,.05),leg(x,-z,.846),.059,iron);
  }
  // Cast-in edge trim and the service ladder rising to the slew platform.
  const brackets=[.735,1.424,2.12];
  for(const h of brackets){
    const f=(h-.38)/1.87;
    strut(leg(1,-1,f),leg(1,1,f),.043,iron);
  }
  for(const t of sides){
    cap(0,.212,t*1.277,2.55,.054,.014,'#746f60');
    cap(t*1.31,.212,0,.012,.054,2.48,'#746f60');
    const rail=y=>xy(1.086-y*.099,y,t*.163);
    strut(rail(.55),rail(2.364),.038,iron);
    for(const h of brackets)strut(rail(h),xy(stance((h-.38)/1.87),h,t*.163),.033,iron);
  }
  for(let i=0;i<8;i++){
    const h=.553+.246*i;
    pin(xy(1.086-h*.099,h,-.163),xy(1.086-h*.099,h,.163),.017,faded);
  }
  const axis=y=>xy(0,y,0);
  cap(0,2.257,0,1.718,.162,1.576,dark);
  cap(0,2.34,0,1.758,.041,1.613,iron);
  // Thrust bearing, grease channel and gear housing.
  for(const [y,h,r,color] of [[2.357,.047,.764,iron],[2.4,.119,.66,rust],
    [2.515,.029,.672,lip],[2.544,.093,.729,dark]])pin(axis(y),axis(y+h),r,color,20);
  for(let i=0;i<20;i++){
    const a=i*Math.PI/10, x=.704*Math.sin(a), z=.704*Math.cos(a);
    pin(xy(x,2.401,z),xy(x,2.438,z),.025,faded,5);
  }

  // Slewing machinery. Rotate the complete assembly, including the counter-
  // weights and safety railing, so the suspended line hangs over the water.
  const block=(mat,x,y,z,w,h,d,color='#ffffff')=>
    box(mat,swivel(x,y,z),[w,h,d],{color,rot:[0,yaw,0]});
  const rail=(a,b,w,color=iron)=>strut(swivel(...a),swivel(...b),w,color);
  const axle=(x,y,z,width,r,color,n=8)=>
    pin(swivel(x,y,z-width/2),swivel(x,y,z+width/2),r,color,n);
  const face=(mat,a,b,c,d,color)=>{
    const o={color};
    tri(mat,swivel(...a),swivel(...b),swivel(...c),o);
    tri(mat,swivel(...a),swivel(...c),swivel(...d),o);
  };
  block('metal',0,2.675,0,2.34,.114,1.78);
  for(const t of sides){
    block('plain',0,2.698,t*.891,2.35,.053,.025,iron);
    block('plain',0,2.616,t*.446,2.16,.123,.097,dark);
    // Access rails terminate clear of the cab and the heel pin.
    const points=[[-1.114,t*.849],[-.63,t*.849]];
    if(t<0)points.push([.12,-.849],[1.129,-.849],[1.129,-.488]);
    let prev;
    for(const [x,z] of points){
      rail([x,2.72,z],[x,3.392,z],.029);
      if(prev)for(const h of [3.027,3.392])rail([prev[0],h,prev[1]],[x,h,z],.025,h>3.2?lip:iron);
      prev=[x,z];
    }
  }
  // Low counterweights sit outboard of the aft stays. Straps secure
  // the castings to the deck below the louvred engine casing.
  for(let j=0;j<3;j++){
    block('metal',.842,2.815+j*.175,.406,.602,.17,.839,j===2?'#fff0c5':'#d5c5b8');
  }
  for(const t of sides){
    const z=.406+t*.29;
    block('rust',.844,3.005,z,.652,.56,.065);
    block('plain',1.171,3.129,z,.023,.07,.068,faded);
  }
  block('rust',.765,3.485,.406,.566,.476,.782);
  for(let i=0;i<7;i++)block('plain',1.058,3.359+.043*i,.406,.053,.023,.602,iron);
  block('plain',.765,3.736,.406,.578,.033,.805,iron);

  // The cab has a narrow ventilator, a folded sill and a raked windscreen
  // under an overhanging rain hood. Glazing uses the common sky response.
  const front=-.659,rear=.449, near=.821,far=.004;
  block('plaster',-.105,3.022,.412,1.108,.586,.82,'#e0b07d');
  block('rust',-.099,2.786,.412,1.149,.083,.846);
  block('metal',-.14,3.304,.412,1.205,.054,.877);
  block('metal',-.152,4.028,.412,1.366,.071,.989);
  block('plaster',-.152,4.071,.412,1.357,.034,.977,'#ebc484');
  for(const z of [near,far]){
    const corner=[front-.094,4,z];
    const pane=[[front,3.305,z],[rear,3.305,z],[rear,4,z],corner];
    face('glass',...(z===near?pane:pane.reverse()),'#90948f');
    rail([front,3.286,z],corner,.061,ochre);
    for(const x of [-.329,.066,rear])rail([x,3.306,z],[x,4,z],x===rear?.061:.03,x===rear?ochre:dark);
    rail([front-.069,3.869,z],[rear,3.869,z],.026,dark);
    rail([front-.079,3.968,z],[rear,3.968,z],.04,primer);
  }
  face('glass',[front,3.31,near],[front-.094,4,near],[front-.094,4,far],[front,3.31,far],'#95acae');
  rail([front,3.31,.42],[front-.094,4,.42],.029,dark);
  block('plaster',rear,3.644,.412,.04,.709,.824,'#c69761');
  for(const z of [.214,.625]){
    rail([front-.103,3.973,z],[front-.033,3.475,z-.118],.014,dark);
    rail([front-.053,3.562,z-.215],[front-.053,3.562,z-.011],.022,dark);
  }
  for(let i=0;i<4;i++) block('plain',-.471,2.945+.066*i,.826,.243,.031,.021,iron);
  block('plain',.082,3.052,.828,.491,.224,.042,iron);
  sign('VC  03',swivel(.082,3.052,.852),[.469,.201],yaw,{fg:'#f2dbae',bg:'#5e4031'});
  rail([.37,2.936,.853],[.37,3.258,.853],.026,lip);
  for(const h of [2.94,3.257])rail([.37,h,.812],[.37,h,.853],.027,lip);
  // The forward rigger's lamp and its rain cap.
  rail([-.528,4.063,.644],[-.539,4.198,.644],.051,dark);
  pin(swivel(-.538,4.184,.644),swivel(-.691,4.147,.644),.083,iron,8);
  pin(swivel(-.693,4.146,.644),swivel(-.702,4.144,.644),.067,'#d9c9a5',8);

  // The half-width of the lattice tapers towards both pivots. Derive the
  // chords, cross ties and alternating diagonals from identical stations.
  const heel=[-.733,2.937], tip=[-3.084,5.692], offset=-.369;
  const dx=tip[0]-heel[0],dy=tip[1]-heel[1],len=Math.hypot(dx,dy);
  const bays=11;
  const node=(j,e,t)=>{
    const f=j/bays, r=.103+.102*Math.sin(Math.PI*f)-.024*f;
    return [heel[0]+f*dx+e*r*dy/len,heel[1]+f*dy-e*r*dx/len,offset+t*r];
  };
  for(const t of sides){
    for(const e of sides){
      for(let j=0;j<bays;j++)rail(node(j,e,t),node(j+1,e,t),.043,j%4?primer:rust);
    }
    for(let j=0;j<bays;j++){
      const e=(j%2?1:-1)*t;
      rail(node(j,e,t),node(j+1,-e,t),.024,iron);
      rail(node(j,t,-e),node(j+1,t,e),.021,rust);
    }
    for(const j of [0,3,6,9,bays]){
      rail(node(j,-1,t),node(j,1,t),.034,primer);
      rail(node(j,t,-1),node(j,t,1),.034,primer);
    }
    block('rust',heel[0],2.857,offset+t*.169,.303,.256,.081);
    axle(heel[0],heel[1],offset+t*.224,.076,.091,faded);
  }
  axle(...heel,offset,.47,.102,dark);

  // Rear A-frame, hoist drum and the two independently reeved side stays.
  const head=[.588,4.409];
  axle(...head,offset,.692,.06,dark);
  axle(.125,3.051,offset,.357,.213,iron,12);
  for(let j=-4;j<=4;j++)axle(.125,3.051,offset+j*.036,.031,.225,j%3?dark:iron,10);
  for(const t of sides){
    const z=offset+t*.272;
    for(const x of [.972,-.431])block('rust',x,2.764,z,.153,.079,.112);
    block('metal',.125,2.905,offset+t*.215,.207,.349,.051);
    axle(.125,3.051,offset+t*.183,.045,.258,rust,12);
    axle(.125,3.051,offset+t*.228,.064,.066,faded);
    rail([.972,2.761,z],[...head,z],.091,iron);
    rail([-.431,2.788,z],[...head,z],.062,rust);
    rail([.111,3.641,z],[.761,3.641,z],.051,iron);
    axle(...head,offset+t*.219,.057,.129,primer,10);
    axle(...head,offset+t*.318,.07,.08,faded,8);
    rail([head[0]+.119,head[1]-.049,offset+t*.216],
      [.337,3.07,offset+t*.136],.017,dark);
    rail([head[0]+.046,head[1]+.113,offset+t*.216],
      [tip[0]+.061,tip[1]+.136,offset+t*.097],.018,dark);
  }
  // The sheaves share a shaft. Twin falls lead into a visible lower block,
  // a swivel and a forged curved hook with a tapered toe.
  const [x,h]=tip, drop=2.059;
  axle(x,h,offset,.426,.06,iron);
  for(const t of sides){
    axle(x,h,offset+t*.101,.068,.149,primer,12);
    axle(x,h,offset+t*.152,.041,.153,rust,12);
    axle(x,h,offset+t*.189,.064,.059,faded);
    rail([x-.142,h,offset+t*.105],[x-.128,h-drop,offset+t*.048],.021,dark);
  }
  const hook=(a,b,z=0)=>swivel(x-.128+a,h-drop+b,offset+z);
  axle(x-.128,h-drop,offset,.191,.105,dark,10);
  for(const t of sides){
    block('plain',x-.128,h-drop-.038,offset+t*.104,.199,.245,.033,ochre);
    axle(x-.128,h-drop,offset+t*.133,.043,.041,dark);
  }
  pin(hook(0,-.145),hook(0,-.267),.051,iron);
  pin(hook(0,-.17),hook(0,-.218),.063,faded);
  const arc=[[0,-.252],[.073,-.318],[.081,-.378],[.047,-.433],
    [-.018,-.453],[-.078,-.431],[-.115,-.37],[-.108,-.309]];
  for(let j=1;j<arc.length;j++)pin(hook(...arc[j-1]),hook(...arc[j]),.037-j*.003,dark);
}
