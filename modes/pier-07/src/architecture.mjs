import {boatyard} from './workshop.mjs';
// SALVO • Vellara. Distances in metres. +Z is inland, -Z is the quay.
// The same pieces feed rasterisation, the light transport scene and the collision builder.
// World position, linear RGB, intensity and radius in metres. The geometry
// below and the local lighting pass use the same fixture positions.
export const benchLights=[
  [-10.10,1.76,3.834,  1,.735,.47, 2.5,2.72],
  [ 10.10,1.76,9.764,  1,.755,.54, 2.5,2.72],
  [ -7.30,2.38,11.94,  1,.68,.38,  2.1,2.56],
  [  6.71,2.88,4.452,  1,.79,.55,  7.9,4.61],
  [-10.10,1.76,10.05,  1,.69,.39,  1.3,2.20],
  [ 10.10,1.76,-2.776, 1,.82,.65,  1.5,2.32],
  [ -5.01,1.86,-3.34,  1,.72,.47,  .98,1.47]
];

// Positions of the downward facing lenses at the bottom of the shades.
export const shopPendants=[-1.63,3.764,9.08].map(z=>[-7.26,3.061,z]);
export const hallPendants=[-8.01,-4.14,-.4,3.37,7.154,11.11].map(z=>[7.75,5.34,z]);
const archFace=4.5, armLength=.44;
export const archLights=[-8.387,-.4,1.513,7.17,12.58]
  .map(z=>[archFace-armLength,z===-.4?3.576:3.21,z]);

export function architecture({ box, beam, tube, sign, tri, rng }) {
  const PI = Math.PI, X = PI / 2;
  const extent = { solid: true, bake: true };
  const iron = { color: '#5a5148' }, timber = { color: '#956944' };
  const warm = { color: '#ffdd99', emit: [5.4, 2.45, .82] };
  const part = (m,x,y,z,w,h,d,o={}) => box(m,[x,y,z],[w,h,d],o);
  const rod = (m,a,b,r,o={}) => tube(m,a,b,r,{sides:7,...o});
  function panel(m,a,b,c,d,o={}) {
    tri(m,a,b,c,o); tri(m,a,c,d,o);
  }
  function side(m,x,z0,z1,y0,y1,t=.36) {
    const tile=m==='ochre' ? .423 : .374;
    part(m,x,(y0+y1)/2,(z0+z1)/2,t,y1-y0,z1-z0,{...extent,tile});
  }
  function cross(m,z,x0,x1,y0,y1) {
    part(m,(x0+x1)/2,(y0+y1)/2,z,x1-x0,y1-y0,.36,{...extent,tile:.397});
  }
  // A separate stream for small surface marks. No draws from the layout,
  // prop or vegetation seeds when changing the amount of weathering.
  let ageSeed=0x7034b1;
  const age=()=>{ageSeed=(Math.imul(ageSeed,1664525)+1013904223)>>>0;return ageSeed/4294967296};
  // Weathering follows the edge of a particular surface. A chipped section
  // can expose the mortar, old paint or the wood under a coat of enamel.
  function flake(m,x,y,z,w,h,tint,n=7,lean=0) {
    const opts={color:tint,tile:1.42};
    x+=Math.sign(-x)*age()*.0014;
    const origin=[x,y,z], start=age()*PI;
    let prev;
    for(let i=0;i<=n;i++){
      const a=start+2*PI*i/n;
      const l=i===0||i===n?1:.46+.68*age(),v=h*Math.sin(a)*l;
      const p=[x,y+v,z+w*Math.cos(a)*l+v*lean];
      if(i)tri(m,origin,x<0?p:prev,x<0?prev:p,opts);
      prev=p;
    }
  }
  function trail(x,y,z,width,hue='#a78765') {
    for(let j=0;j<4;j++){
      const height=(.16+.93*age())*width;
      const v=z+(age()-.5)*width*.284;
      flake('plaster',x,y-height*.42,v,.004+.027*age(),height*.53,hue,6,.016);
    }
  }
  function curve(m,points,r,opts=iron,n=6){
    for(let i=1;i<points.length;i++)rod(m,points[i-1],points[i],r,{sides:n,...opts});
  }
  // Profile turned about Y. Each strip shares the exact radius of its
  // neighbour, so the reflector, rolled bead and shade meet without gaps.
  function turn(m,[x,y,z],profile,opts,n=12) {
    const at=([dy,r],i)=>[x+r*Math.cos(2*PI*i/n),y+dy,z+r*Math.sin(2*PI*i/n)];
    for(let j=1;j<profile.length;j++)for(let i=0;i<n;i++){
      const lo=profile[j-1],hi=profile[j];
      panel(m,at(lo,i),at(hi,i),at(hi,i+1),at(lo,i+1),opts);
    }
  }
  function light(x,y,z,s) {
    const cage=s>0, reach=cage ? .35 : armLength;
    const at=(d,dy,dz=0)=>[x+s*d,y+dy,z+dz];
    const brass={color:'#b28b5e'},enamel={color:'#6a6459'};
    const center=at(reach,0);
    // Circular mounting flange with two ears and a bent iron crook.
    const t=cage ? .207 : .273;
    rod('rust',at(0,t),at(.047,t),.106,{sides:10});
    rod('metal',at(.045,t),at(.073,t),.074,enamel);
    for(const a of [-1,1])rod('metal',at(.048,t,a*.084),at(.062,t,a*.084),.011);
    const path=[at(.065,t)];
    for(let j=0;j<=5;j++){
      const a=PI*(.5-j*.1);
      path.push(at(reach-.122+.122*Math.cos(a),t+.122*Math.sin(a)));
    }
    path.push(at(reach,t-.061));
    curve('metal',path,.018,enamel,7);
    if(!cage){
      turn('metal',center,[[.048,.244],[.062,.245],[.069,.222],[.192,.078],
          [.214,.068],[.221,.044],[.258,.038],[.258,0]],enamel,14);
      turn('plain',center,[[.046,.242],[.056,.225],[.173,.072]],{color:'#e5cdab'},14);
      turn('plain',center,[[-.069,0],[-.046,.051],[.006,.067],[.078,.057],[.097,0]],
        {emit:[2.47,1.38,.51],color:'#ffe6ca'},9);
      rod('rust',at(reach,.242),at(reach,.265),.051);
      return;
    }
    turn('rust',center,[[.111,.156],[.129,.156],[.133,.138],[.172,.105],
         [.181,.067],[.204,.057],[.208,0]],brass,16);
    turn('metal',center,[[.107,.09],[.114,.151],[.122,.153]],enamel,16);
    turn('plain',center,[[-.167,0],[-.153,.051],[-.127,.075],[-.085,.089],
      [.072,.089],[.102,.087],[.115,.075]],{color:'#ffdea2',emit:[3.62,1.38,.274]},12);
    // Tapered cage ribs curve under the amber globe into an acorn nut.
    for(let j=0;j<6;j++){
      const a=PI*j/3, pt=(r,h)=>at(reach+r*Math.cos(a),h,r*Math.sin(a));
      curve('metal',[pt(.096,.112),pt(.106,.034),pt(.103,-.087),
          pt(.077,-.154),pt(.026,-.189)],.008,iron,4);
    }
    for(const [h,r] of [[.077,.103],[-.069,.105]]){
      turn('metal',center,[[h-.006,r],[h+.006,r],[h+.006,r-.008]],iron,16);
    }
    rod('metal',at(reach,-.204),at(reach,-.175),.031,brass);
  }
  // Steel-framed daylight openings over both benches.
  function clerestory(x,z,w,y,h) {
    for (const k of [-1,1]){
      part('metal',x,y+k*h/2,z,.165,.092,w+.09,iron);
      part('metal',x,y,z+k*w/2,.126,h,.076,iron);
    }
    for(let j=1;j<6;j++)part('metal',x,y,z+w*(j/6-.5),.07,h,.035,iron);
    for(let k=1;k<=3;k++)part('metal',x,y+h*(k*.25-.5),z,.061,.035,w,iron);
    const face=x<0?1:-1, edge=x+.168*face;
    part('stone',x,y-h/2-.065,z,.51,.086,w+.24);
    part('stone',edge+.071*face,y-h/2-.118,z,.032,.026,w+.18,{color:'#988270'});
    // Returned steel angle, raised central stiles and two opening catches.
    for(const k of [-1,1]){
      part('metal',edge,y,z+k*(w/2+.023),.056,h+.065,.049,{color:'#ae9684'});
      part('metal',edge,y+k*(h/2-.018),z,.055,.048,w+.07);
      part('metal',x+.049*face,y,z+k*w/6,.058,h,.021);
      part('rust',x+.063*face,y+h*.25,z+k*w/6,.045,.082,.09);
      rod('metal',[x+.09*face,y+h*.25,z+k*w/6],[x+.121*face,y+h*.25-.095,z+k*w/6],.012,iron);
    }
  }
  function windowWall(m,x,start,end,openings,lo,hi,height) {
    side(m,x,start,end,0,lo);
    side(m,x,start,end,hi,height);
    let prev=start;
    for(const [a,b] of openings){
      side(m,x,prev,a,lo,hi);
      clerestory(x,(a+b)*.5,b-a,(lo+hi)*.5,hi-lo);
      prev=b;
    }
    side(m,x,prev,end,lo,hi);
  }
  function plinth(x,a,b){
    // Offset mortar joints so the end stones do not line up from course to course.
    part('stone',x,.315,(a+b)/2,.095,.63,b-a,{color:'#786f5f'});
    for(let row=0;row<3;row++){
      let u=a;
      while(b-u>.03){
        let next=u+.42+rng()*.42;
        if(b-next<.25)next=b;
        part('stone',x,.105+row*.21,(u+next)*.5,.124+rng()*.02,.198,next-u-.011,
             {color:['#e1d6bf','#c3b59e','#adaca4','#bab4a0'][Math.floor(rng()*4)]});
        u=next;
      }
    }
    finishPlinth(x,a,b);
  }
  function finishPlinth(x,a,b){
    const sign=x<0?1:-1;
    // Sloping coping sheds the rain off the wall instead of leaving a
    // razor edge on the top course. A wet channel collects at the foot.
    const copies=Math.max(1,Math.ceil((b-a)/.928));
    for(let i=0;i<copies;i++) {
      const len=(b-a)/copies, z=a+len*(i+.5);
      part('stone',x+.029*sign,.635,z,.139,.056,len-.007,
           {color:age()<.32?'#cdbb97':'#e4d4b4',rot:[0,0,-sign*.155]});
      const front=x+.101*sign;
      for(let j=0;j<2;j++){
        flake('stone',front,.63,z+len*(age()-.5)*.84,.028+age()*.068,.009,'#948268',5);
      }
    }
    part('stone',x+sign*.038,.046,(a+b)/2,.091,.088,b-a,{color:'#645b45'});
    for(let j=0;j<Math.floor((b-a)*3);j++){
      const z=a+.111+age()*(b-a-.222),p=x+sign*.085;
      const v=.024+age()*.069,h=.017+age()*.063;
      flake('stone',p,.08,z,v,h,'#86826b');
      flake('stone',p+sign*.002,.048,z,v*.82,h*.64,'#676752',5);
    }
  }
  // Cast iron and salt water leave brown streaks. The exposed render is
  // pale lime on the ochre boatyard and warm brown brick on the warehouse.
  function saltLine(x,a,b,west) {
    const s=west?1:-1, wall=x+s*.0045;
    const light=west?'#efe7d3':'#cf9c73';
    const dark=west?'#c0ad91':'#ba9677';
    for(let j=0;j<(b-a)*1.57;j++){
      const z=a+.31+age()*(b-a-.62), y=.746+age()**3*.273;
      const w=.042+.102*age(),h=.052+.192*age();
      flake('plaster',wall,y,z,w,h,light,11,.135);
      for(let k=0;k<5;k++){
        const v=z+(age()-.5)*w*2.36;
        flake('plaster',wall+s*.0035,y+(age()-.42)*h*2,v,
             .017+age()*.074,h*(.12+.328*age()),k<3?light:dark,6,.123);
      }
    }
    for(let i=0;i<(b-a)*2.5;i++){
      const u=a+.105+age()*(b-a-.21),v=.731+age()*2.49;
      const k=.012+.052*age()**3;
      flake('plaster',wall+s*.001,v,u,k*.61,k,age()<.75?light:dark,7,.096);
    }
  }
  function mooringWall() {
    const front=-3.6;
    saltLine(front,-3.98,1.071,true);
    saltLine(front,6.399,12.867,true);
    for(const z of [-3.796,12.714,7.903,7.611]){
      for(const y of z<7||z>9?[.66,2.22,3.68]:[1.922,2.327,3.67]){
        trail(-3.592,y,z,.316+age()*.406,'#a8734d');
      }
    }
    // A third empty hook carries the polish left by hauling the line.
    part('rust',-3.564,1.329,7.422,.082,.222,.085);
    for(const y of [1.247,1.412])rod('metal',[-3.543,y,7.422],[-3.508,y,7.422],.013,iron);
    const points=[];
    for(let j=0;j<=6;j++){
      const u=PI*j/6;
      points.push([-3.455-.089*Math.cos(u),1.347-.087*Math.sin(u),7.42+.032*Math.cos(u)]);
    }
    points.push([-3.349,1.405,7.385]);
    curve('rust',points,.018,{color:'#a89179'},7);
    rod('metal',[-3.359,1.38,7.387],[-3.345,1.414,7.384],.019,iron);
    trail(-3.589,1.294,7.422,.35);
    // Raised enamel plate, oxidised rim and four domed nuts. Keep the
    // flaking around the rim, leaving the number readable from the quay.
    part('rust',-3.581,2.252,6.848,.054,.601,.657);
    sign('07',[-3.548,2.254,6.848],[.631,.575],X,{bg:'#3f423c',fg:'#d3c292'});
    for(const y of [2.014,2.494])for(const z of [6.579,7.115]){
      rod('rust',[front,y,z],[-3.528,y,z],.018);
      rod('metal',[-3.533,y,z],[-3.523,y,z],.013,iron);
      trail(-3.589,y-.03,z,.176);
    }
    for(let i=0;i<64;i++){
      const u=age()-.5,k=i%2?1:-1;
      const z=6.848+(i%3?u*.598:k*(.274+age()*.032));
      const y=2.254+(i%3?k*(.231+age()*.044):u*.493);
      flake(i%4?'rust':'metal',-3.541,y,z,.005+age()*.021,.004+age()*.019,
          i%3?'#e3ccad':'#ac9c83',5);
    }
  }
  function trackAndSill(){
    // Riveted channel. Stand-offs line up with the timber returns, the
    // wheels ride on a separate angle and the end stops sit in the shade.
    part('metal',-3.469,3.136,3.7,.104,.095,5.89,iron);
    for(const y of [3.095,3.169])part('rust',-3.395,y,3.7,.084,.024,5.957);
    for(const z of [.84,2.105,5.295,6.56]){
      part('rust',-3.523,3.113,z,.19,.154,.083);
      rod('metal',[-3.429,3.134,z],[-3.368,3.134,z],.024,iron);
    }
    for(const z of [.793,6.607])part('wood',-3.399,3.211,z,.139,.169,.104,timber);
    // Old oak sill between the damp paving and the dry shop. Its top is
    // only 25 mm above the paving and step-free through the clear opening.
    for(let i=0;i<4;i++){
      const x=-4.067+.152*i;
      part('wood',x,.012,3.7,.149,.026,2.95,{tile:1.09,
           color:['#ceba94','#fde2b3','#e5c597','#bd9d78'][i]});
      for(const z of [2.29,3.071,4.325,5.103]){
        rod('metal',[x,.024,z],[x,.03,z],.012,iron);
      }
    }
    part('metal',-4.148,.017,3.7,.024,.016,2.95,iron);
    part('rust',-3.52,.015,3.7,.033,.021,3.18);
    part('stone',-3.459,.011,3.7,.097,.025,5.579,{color:'#534737'});
    for(const x of [-3.501,-3.412]){
      part('metal',x,.024,3.7,.028,.023,5.697,{color:'#c6b998'});
    }
  }
  function roller(s,z) {
    part('rust',-3.346,3.021,z,.031,.233,.073);
    part('rust',-3.331,2.922,z,.028,.078,.128);
    rod('rust',[-3.438,3.23,z],[-3.348,3.23,z],.068);
    rod('metal',[-3.374,3.23,z],[-3.353,3.23,z],.086,iron);
    rod('metal',[-3.372,3.23,z],[-3.346,3.23,z],.048);
    rod('rust',[-3.369,3.23,z],[-3.307,3.23,z],.021,{sides:6});
    rod('metal',[-3.34,2.92,z],[-3.301,2.92,z],.017);
    part('rust',-3.341,3.166,z-s*.016,.034,.126,.05);
  }
  function slideDoor(s){
    const z=3.7+1.865*s;
    part('teal',-3.455,1.506,z,.114,2.935,1.68,{solid:true});
    // Rebated boards graduate from scoured timber at the foot to
    // relatively sheltered paint behind the overhead beam.
    const pitch=1.62/7;
    for(let u=Math.ceil((z-.777)/pitch)*pitch;u<z+.777;u+=pitch){
      part('wood',-3.395,1.506,u,.007,2.867,.008,{color:'#644733'});
      for(let j=0;j<4;j++){
        flake('wood',-3.391,.188+age()**2*2.564,u+.01,
           .007+age()*.021,.017+age()*.087,'#e6c897',5,.036);
      }
    }
    for(const t of [-1,1]){
      const u=z+t*.798;
      part('teal',-3.369,1.505,u,.068,2.94,.087,{color:'#cfceb2'});
      part('wood',-3.371,1.505,u+t*.043,.062,2.935,.013,{color:'#b99875'});
      roller(t,z+t*.53);
      for(const y of [.127,1.141,2.443,2.908]){
        part('rust',-3.328,y,u,.019,.067,.083);
        rod('metal',[-3.322,y,u],[-3.306,y,u],.013,iron);
      }
      for(let j=0;j<24;j++){
        const y=.062+age()**1.47*2.849;
        flake('wood',-3.332,y,u+t*(.023+age()*.018),
              .004+age()*.011,.01+age()*.031,'#e6c597',5);
      }
    }
    for(const y of [.122,1.15,2.447,2.91]){
      part('teal',-3.366,y,z,.061,.073,1.55,{color:'#bfbba3'});
      part('wood',-3.352,y-.036,z,.033,.007,1.537,timber);
      for(const k of [-.69,0,.69]){
        rod('rust',[-3.341,y,z+k],[-3.311,y,z+k],.017,{sides:6});
      }
      for(let i=0;i<13;i++){
        flake('wood',-3.332,y+(age()-.5)*.05,z+(age()-.5)*1.41,
              .008+age()*.029,.004+age()*.013,'#d4ba96',5);
      }
    }
    const edge=z-s*.705;
    for(const y of [1.21,1.49]){
      part('rust',-3.376,y,edge,.052,.095,.062);
      for(const k of [-1,1]){
        rod('metal',[-3.352,y+k*.034,edge],[-3.336,y+k*.034,edge],.008);
      }
      rod('metal',[-3.357,y,edge],[-3.287,y,edge],.016,iron);
    }
    const grip=[[-3.291,1.21,edge],[-3.262,1.221,edge],[-3.253,1.242,edge],
          [-3.253,1.458,edge],[-3.262,1.479,edge],[-3.291,1.49,edge]];
    curve('metal',grip,.019,{color:'#dbc6a2'});
    part('rust',-3.361,1.299,edge+s*.052,.047,.116,.043);
    rod('plain',[-3.337,1.316,edge+s*.052],[-3.331,1.316,edge+s*.052],.012,{color:'#322f29'});
    // The lower roller guide covers a short section of track on each
    // leaf and leaves the original 2.05 m opening unobstructed.
    part('rust',-3.375,.061,z+s*.511,.097,.109,.264);
    for(const k of [-1,1]){
      rod('metal',[-3.352,.073,z+s*.511+k*.096],[-3.312,.073,z+s*.511+k*.096],.015);
    }
  }
  function shelter(){
    // Overlapping corrugated galvanised sheets. The profile continues
    // around the exposed lip and down the underside facing the player.
    const lip=(t,x,drop)=>[x,3.557-.1548*(x+3.628)+
      .0145*Math.cos(2*PI*t)-drop,1.163+t*.086];
    for(let j=0;j<59;j++){
      const tone=['#c2b9a6','#a99e8b','#dacaa8','#acab9f','#c5beb0'][j%5];
      const start=j%12===0;
      for(let i=0;i<4;i++){
        const a=j+i*.25,b=a+.25;
        const top=(u,v)=>lip(u,v,0),under=(u,v)=>lip(u,v,.009);
        const end=-2.207;
        panel('metal',top(a,-3.628),top(b,-3.628),top(b,end),top(a,end),{color:tone});
        panel('metal',under(a,-3.628),under(a,end),under(b,end),under(b,-3.628),
          {color:i<2?'#bbad93':'#b8ac96'});
        panel('metal',top(a,end),top(b,end),under(b,end),under(a,end),{color:'#ede3cc'});
      }
      if(start)beam('rust',lip(j,-3.61,.008),lip(j,-2.208,.008),.018);
    }
    for(const z of [1.265,3.7,6.135]){
      const bottom=z===3.7?3.051:2.701;
      part('wood',-3.515,(bottom+3.471)*.5,z,.127,3.471-bottom,.124,timber);
      beam('wood',[-3.54,3.439,z],[-2.292,3.252,z],.099,timber);
      beam('wood',[-3.53,bottom+.051,z],[-2.623,3.294,z],.084,timber);
      part('metal',-3.428,bottom+.053,z,.05,.18,.121,iron);
      for(const [x,y] of [[-3.515,3.435],[-2.633,3.294],[-3.462,bottom+.113]]){
        rod('rust',[x,y,z-.079],[x,y,z+.079],.026);
      }
    }
    part('wood',-2.338,3.224,3.7,.087,.108,5.02,timber);
    part('wood',-3.568,3.461,3.7,.081,.117,5.031,timber);
  }
  function jamb(x,y,z,w,h){
    for(const k of [-1,1]) {
      part('wood',x,y+h/2,z+k*(w/2+.053),.43,h,.128,timber);
      part('metal',x,y+.19,z+k*(w/2+.053),.45,.38,.141,iron);
    }
    part('wood',x,y+h+.074,z,.44,.175,w+.46,timber);
  }
  function workshop(){
    const front=-3.6, x=front-.18;
    for(const [a,b] of [[-4,2.2],[5.2,13]]){
      side('ochre',x,a,b,0,4.06);
      plinth(front+.01,a,b);
    }
    side('ochre',x,2.2,5.2,3,4.06);
    jamb(x,0,3.7,3,3);
    windowWall('ochre',-10.82,-4,13,[[.1,2.45],[4.9,7.35],[9.1,11.55]],1.93,3.22,4.06);
    cross('ochre',12.82,-10.64,-3.96,0,4.06);
    cross('ochre',-3.82,-10.64,-8.45,0,4.06);
    cross('ochre',-3.82,-6.05,-3.96,0,4.06);
    cross('ochre',-3.82,-8.45,-6.05,2.86,4.06);
    part('wood',-7.25,2.93,-3.82,2.85,.14,.425,timber);
    for(const s of [-1,1]) {
      part('wood',-7.25+s*1.26,1.43,-3.82,.114,2.86,.425,timber);
      for(const z of s>0?[-3.64,13]:[-4,12.64]) {
        const cap=[-7.3,5.06,z], a=[-11,4.058,z], b=[-3.6,4.058,z];
        if(s>0)tri('ochre',a,b,cap);
        else tri('ochre',a,cap,b);
      }
      part('roof',-7.3+s*2.02,4.54,4.5,4.25,.17,17.47,{rot:[0,0,-s*.276],bake:true});
      part('wood',-7.3+s*4,3.91,4.5,.151,.193,17.5,timber);
      part('wood',-7.3+s*2,4.45,-4.262,4.24,.184,.116,{...timber,rot:[0,0,-s*.276]});
    }
    // Barrel-tile rolls show open, scalloped ends against the sky.
    for(let j=0;j<77;j++){
      const z=-4.18+j*.228;
      const mat={color:['#e4ab81','#d89569','#f8bf8f','#c9876e'][j%4]};
      const tile=(k,s)=>[-3.17-s,4.015+.281*s+.098*Math.sin(k*PI/5),z+.092*Math.cos(k*PI/5)];
      for(let k=0;k<5;k++) {
        panel('roof',tile(k,0),tile(k+1,0),tile(k+1,4.1),tile(k,4.1),mat);
        panel('roof',tile(k,0),tile(k,-.007).map((v,i)=>i===1?v-.018:v),
              tile(k+1,-.007).map((v,i)=>i===1?v-.018:v),tile(k+1,0),mat);
      }
    }
    rod('roof',[-7.3,5.141,-4.32],[-7.3,5.141,13.25],.167,{sides:12});
    for(const z of [-3.25,-.55,2.06,5.34,8.41,11.88]){
      part('wood',-7.3,3.725,z,6.79,.203,.155,timber);
      for(const s of [-1,1]) {
        beam('wood',[-7.3+s*3.4,3.85,z],[-7.3,4.95,z],.143,timber);
        beam('wood',[-7.3+s*2.38,3.75,z],[-7.3,4.81,z],.096,timber);
      }
      part('wood',-7.3,4.31,z,.127,1.13,.13,timber);
    }
    trackAndSill();
    for(const s of [-1,1])slideDoor(s);
    // Inside face of the sliding leaves. The partly open panels carry
    // recessed pulls on both sides and a bolted wooden kick rail.
    for(const s of [-1,1]){
      const z=3.7+1.865*s;
      const u=z-s*.727;
      for(const y of [.23,2.71])part('teal',-3.541,y,z,.065,.11,1.59);
      part('teal',-3.536,1.491,u,.059,2.802,.087);
      for(const y of [1.14,1.458]){
        part('rust',-3.574,y,u,.024,.091,.057);
        rod('metal',[-3.582,y,u],[-3.654,y,u],.012);
      }
      rod('metal',[-3.654,1.127,u],[-3.654,1.471,u],.017);
      for(const y of [.378,1.857,2.587]){
        part('metal',-4.006,y,3.7+s*1.549,.031,.069,.113);
        rod('rust',[-4.035,y,3.7+s*1.549],[-4.01,y,3.7+s*1.549],.018);
      }
    }
    shelter();
    light(front,3.04,6.83,1);
    electrical();
    mooringWall();
  }
  function electrical(){
    // Two different generations of die-cast boxes, saddles and conduit.
    // The thicker conduit feeds the lamp. The second loops to the isolator.
    const zinc={color:'#dfd2b5'};
    for(const s of [-1,1]){
      const z=7.76+s*.157;
      const [h,w,y]=s===1 ? [.226,.215,2.071] : [.316,.286,2.036];
      rod('metal',[-3.527,3.91,z],[-3.527,y,z],.022,zinc);
      part('metal',-3.515,y,z,.128,h,w,zinc);
      part('rust',-3.444,y,z,.021,h-.021,w-.015);
      part('metal',-3.424,y,z,.03,h-.034,w-.028,zinc);
      for(const u of [-1,1])for(const t of [-1,1]){
        const v=y+u*(h/2-.037),p=z+t*(w/2-.033);
        rod('rust',[-3.409,v,p],[-3.397,v,p],.011,{sides:6});
        flake('rust',-3.406,v-.007,p,.015,.024,'#c5825b');
      }
      for(const v of [y+h*.5,y-h*.5]){
        rod('metal',[-3.527,v-.04,z],[-3.527,v+.04,z],.038,iron);
      }
      for(const v of [2.33,3.03,3.692]){
        part('rust',-3.574,v,z,.061,.02,.105);
        rod('metal',[-3.527,v-.014,z],[-3.527,v+.014,z],.032,zinc);
      }
      rod('metal',[-3.527,y,z],[-3.527,1.767,z],.023,zinc);
    }
    const arc=Array.from({length:9},(_,i)=>[-3.527,1.767-.137*Math.sin(i*PI/8),7.76+.157*Math.cos(i*PI/8)]);
    curve('metal',arc,.023,zinc);
    const drop=[[-3.527,3.264,7.603],[-3.527,3.264,7.431],
      [-3.527,3.289,7.39],[-3.527,3.448,7.39],[-3.527,3.478,7.36],
      [-3.527,3.478,6.858],[-3.527,3.445,6.83],[-3.527,3.247,6.83]];
    curve('metal',drop,.019,zinc);
    for(const z of [7.326,6.905]){
      part('rust',-3.551,3.478,z,.115,.06,.025);
    }
    for(const [x,z,s,y] of [[-3.6,-3.79,1,4.06],[-3.6,12.68,1,4.06],[4.5,-8.73,-1,7.42],[4.5,1.74,-1,7.42]]){
      const a=x+s*.153;
      rod('metal',[a,.2,z],[a,y-.43,z],.069);
      rod('metal',[a,y-.43,z],[x+s*.36,y-.18,z],.069);
      rod('metal',[a,.2,z],[x+s*.33,.098,z],.067);
      rod('plain',[x+s*.329,.098,z],[x+s*.34,.094,z],.056,{color:'#302920'});
      for(let h=.63;h<y-.4;h+=1.55){
        part('rust',x+s*.095,h,z,.211,.059,.131);
        rod('metal',[a,h-.034,z],[a,h+.034,z],.08,iron);
      }
    }
    for (const [x,y] of [[-3.218,3.911],[4.24,7.202]]){
      const a=x<0?-3.94:-8.94;
      rod('metal',[x,y,a],[x,y,13.04],.092,{sides:10});
      for(let v=a+.39;v<13;v+=1.51){
        rod('rust',[x,y,v-.032],[x,y,v+.032],.102,{sides:8});
        part('metal',x+(x<0?-.14:.14),y-.034,v,.231,.043,.049,iron);
      }
    }
  }
  // Opposite-handed timber leaves. The top of each board follows the
  // same ellipse as its casement, measured out from the hinge pin.
  function shutterLeaf(z,w,y,rise,side){
    const width=.662,thick=.044;
    const rest=z<-.2&&side===1 ? .547 : z>3&&z<4&&side<0 ? 2.59 : .038;
    const angle=rest+age()*.109;
    const sin=Math.sin(angle),cos=Math.cos(angle);
    const hinge=z+side*(w*.5+.121),base=y-1.635;
    const pt=(run,h,v=0)=>[4.31-run*sin-v*cos,h,hinge+side*(run*cos-v*sin)];
    const top=u=>y+.027+(rise-.042)*Math.sqrt(1-(1-u/width)**2);
    const mat={color:'#cfcebc',tile:.882};
    for(let i=0;i<6;i++){
      const a=i*width/6,b=(i+1)*width/6-.003;
      const A=pt(a,base),B=pt(b,base),C=pt(b,top(b)),D=pt(a,top(a));
      const E=pt(a,base,-thick),F=pt(b,base,-thick),G=pt(b,top(b),-thick),H=pt(a,top(a),-thick);
      panel('teal',A,B,C,D,mat);
      panel('teal',F,E,H,G,mat);
      panel('wood',D,C,G,H,timber);
      panel('wood',A,D,H,E,timber);
      panel('wood',F,B,A,E,timber);
      if(i===5)panel('wood',B,F,G,C,timber);
    }
    // A diagonal board bears on the lower hinge. Curled straps hold the
    // shutter to its pins even on leaves standing open across the reveal.
    beam('teal',pt(.046,base+.262,.031),pt(.594,base+1.411,.031),.078,mat);
    for(const h of [base+.222,base+1.445]){
      const lip=.034;
      beam('teal',pt(.019,h,lip),pt(.632,h,lip),.085,mat);
      beam('rust',pt(-.035,h,lip+.056),pt(.415,h,lip+.056),.029);
      for(const u of [.073,.357,.594]){
        rod('metal',pt(u,h,.067),pt(u,h,.111),.018,iron);
      }
      // Wall returns and vertical gudgeons.
      part('rust',4.397,h,hinge,.186,.082,.106);
      rod('metal',pt(0,h-.101),pt(0,h+.087),.033,iron);
    }
    beam('wood',pt(.641,base+.081),pt(.641,top(width)-.041),.027,timber);
  }
  function casement(z,w,y,rise) {
    const edge=z-w*.5,h=1.65,pitch=w/4,lower=y-h;
    // Slightly warped plates under the rebate, one small sheet per light.
    // The angled faces break up the sky reflection at grazing incidence.
    for(let i=0;i<4;i++)for(let j=0;j<4;j++){
      const z0=edge+i*pitch,z1=z0+pitch,lo=lower+j*h/4,hi=lo+h/4;
      const x=4.48-age()*.011, v=age()*.013;
      const dirty=i===0||j===0;
      const tint=dirty?'#81715b':age()<.42?'#aea390':'#b0b1a7';
      panel('glass',[x,lo,z0],[x+v,lo,z1],[x+.011,hi,z1],[x+.006,hi,z0],
            {color:tint});
      if(dirty&&age()>.6){
        const u=z0+.012+age()*.15;
        flake('plaster',4.451,lo+.077,u,.021,.073,'#796755',7);
      }
    }
    for(let k=0;k<=4;k++){
      const u=edge+k*pitch;
      part('metal',4.425,lower+h*.5,u,.074,h,.038,iron);
      part('metal',4.416,lower+k*h*.25,z,.093,.039,w,iron);
      if(k===0||k===4){
        part('rust',4.386,y-h/2,u,.063,h,.025);
      }
    }
    part('stone',4.393,lower-.068,z,.341,.113,w+.374,{color:'#efddc3'});
    part('stone',4.266,lower-.131,z,.096,.044,w+.351,{color:'#c6ae94'});
    for(const side of [-1,1]){
      const u=z+side*(w/2-.115);
      trail(4.493,lower-.133,u,.302+age()*.393,'#bd956f');
      shutterLeaf(z,w,y,rise,side);
    }
  }
  // Elliptical openings have true vaulted reveals. The stepped rings follow
  // their own mortared voussoirs instead of intersecting rectangular lintels.
  function arch(z,w,y,rise,cap,portal=false) {
    const radius=w/2, depth=portal ? .156 : .129, x=portal?4.426:4.358;
    const point=(a,extra=0,face=x)=>[face,y+(rise+extra)*Math.sin(a),z+(radius+extra)*Math.cos(a)];
    const N=16;
    for(let j=0;j<N;j++){
      const a=j*PI/N,b=(j+1)*PI/N;
      if(portal){
        const A=point(a,0,4.5),B=point(b,0,4.5),C=point(a,0,4.86),D=point(b,0,4.86);
        panel('plaster',A,[4.5,cap,A[2]],[4.5,cap,B[2]],B);
        panel('plaster',D,[4.86,cap,D[2]],[4.86,cap,C[2]],C);
        panel('stone',point(a),point(b),D,C);
      }else{
        tri('glass',[4.472,y,z],point(a,0,4.472),point(b,0,4.472));
        panel('stone',point(a),point(b),point(b,0,4.489),point(a,0,4.489));
        beam('metal',point(a,0,4.414),point(b,0,4.414),.042,iron);
        if(j%4===0 && j!==0)beam('metal',[4.425,y,z],point(a,0,4.425),.029,iron);
      }
      const hi=depth+(j===7||j===8 ? .045 : 0);
      const left=point(a+.004,hi), right=point(b-.004,hi);
      panel('stone',point(a+.004),left,right,point(b-.004),{color:j%3?'#eee5da':'#d2bea0'});
      panel('stone',right,left,point(a+.004,hi,4.509),point(b-.004,hi,4.509));
    }
    for (const k of [-1,1]){
      const ht=portal?y:1.651;
      part('stone',x+(4.51-x)*.5,y-ht/2,z+k*(radius+depth*.5),4.51-x,ht,depth);
      part('stone',x+.04,y,z+k*(radius+depth*.5),.137,.104,depth+.081,{color:'#d5ccb8'});
    }
    if(portal){
      // The inner arris catches the vertical light from the street.
      for(const k of [-1,1]){
        const u=z+k*(radius+.082);
        part('stone',4.889,y/2,u,.089,y,.153);
        part('stone',4.732,.169,u,.467,.301,.201,{color:'#9f9481'});
        part('metal',4.94,.337,u,.038,.036,.162);
      }
      for(let i=0;i<N;i++){
        const a=i*PI/N,b=(i+1)*PI/N;
        const lo=point(a+.002,0,4.909),hi=point(b-.002,0,4.909);
        const left=point(a+.002,.149,4.909),right=point(b-.002,.149,4.909);
        const seam={color:i%3===0?'#aba596':'#cfc4ae'};
        panel('stone',lo,hi,right,left,seam);
        panel('stone',lo,point(a+.002,0,4.858),point(b-.002,0,4.858),hi,iron);
        panel('stone',left,right,point(b-.002,.149,4.85),point(a+.002,.149,4.85));
      }
      return;
    }
    casement(z,w,y,rise);
  }
  function shutter(a,b) {
    const mid=(a+b)*.5,w=b-a;
    part('rust',4.463,1.682,mid,.065,3.364,w+.18);
    part('red',4.39,1.65,mid,.124,3.27,w);
    for(let y=.11;y<3.26;y+=.101)part('red',4.318,y,mid,.042,.045,w,{color:'#c49581'});
    // Chipped pigment on exposed ribs and the steel return at foot level.
    for(let j=0;j<94;j++){
      const v=mid+w*(age()-.5)*.93, y=.11+Math.floor(age()**1.58*31)*.101;
      flake(j%3?'metal':'rust',4.295,y,v,.014+age()**3*.084,.005+age()*.012,
          j%4?'#debfac':'#bba493',5);
    }
    part('metal',4.299,.055,mid,.091,.083,w+.04,iron);
    for(const s of [-1,1]){
      part('metal',4.322,1.667,mid+s*w/2,.228,3.334,.094,iron);
      part('stone',4.464,1.677,mid+s*(w/2+.144),.138,3.354,.2);
      part('metal',4.282,1.07,mid+s*.214,.117,.041,.1);
      for(let i=0;i<8;i++){
        const u=mid+s*w*.5;
        rod('rust',[4.221,.196+i*.417,u],[4.186,.196+i*.417,u],.016,{sides:6});
      }
    }
    part('rust',4.343,3.393,mid,.291,.237,w+.35);
    part('metal',4.174,3.441,mid,.148,.062,w+.5);
    rod('metal',[4.222,1.068,mid-.26],[4.222,1.068,mid+.26],.024);
  }
  function mural(z){
    // An old yard painting. The cabin boats echo the little launch under
    // restoration inside. The lime plaster breaks through the paint where
    // scales have fallen away along the waterline and the exposed bow.
    const point=(u,v,out=0)=>[4.484-out,v,z-u];
    const sea={color:'#77979c',tile:1.06};
    const coast=[[-1.69,1.474],[-1.51,1.51],[-1.294,1.46],[-.711,1.64],
      [-.626,1.607],[.067,1.505],[.191,1.479],[.346,1.52],[.867,1.474],[1.69,1.505]];
    for(let j=1;j<coast.length;j++){
      const [a,b]=coast[j-1],[c,d]=coast[j];
      panel('plaster',point(a,1.079),point(c,1.079),point(c,d),point(a,b),sea);
    }
    for(let i=0;i<36;i++){
      const w=.037+age()*.647,u=age()*(3.35-w)-1.675,y=1.062+age()*.342;
      const h=.017+.011*age();
      panel('plaster',point(u,y,.004),point(u+w*.47,y-.002,.004),
        point(u+w,y+h,.004),point(u+w*.339,y+h,.004),
        {color:i%4?'#d7d6c4':'#3b6066'});
    }
    for(const [u,y,k] of [[-.586,1.319,1],[.961,1.331,.583]]){
      const p=(a,b,d=.009)=>point(u+a*k,y+b*k,d);
      const rust={color:'#a86448'},cream={color:'#e5d8b9'},ink={color:'#76644d'};
      const line=(a,b,c,d,t=.013,o=ink)=>beam('plaster',p(a,b,.017),p(c,d,.017),t*k,o);
      panel('plaster',p(-.66,0),p(.64,0),p(.897,.281),p(-.873,.215),rust);
      panel('plaster',p(-.774,.123,.013),p(.749,.126,.013),
          p(.865,.242,.013),p(-.844,.187,.013),cream);
      line(-.887,.223,.914,.294,.029);
      line(-.74,.046,.708,.053,.033);
      // Wheelhouse windows, rigging and a pennant waving toward the quay.
      panel('plaster',p(.011,.256),p(.465,.279),p(.48,.553),p(.031,.55),cream);
      for(let j=0;j<3;j++){
        const a=.047+.143*j;
        panel('plaster',p(a,.381,.014),p(a+.109,.384,.014),p(a+.101,.514,.014),p(a,.513,.014),ink);
      }
      line(-.01,.559,.528,.565,.041);
      line(-.277,.218,-.34,1.283,.024);
      line(-.602,1.144,-.086,1.144,.021);
      line(-.856,.24,-.34,1.192,.014);
      line(-.774,.23,-.34,.905,.011);
      line(-.341,1.276,.822,.291,.012);
      line(-.341,1.121,.258,.563,.011);
      line(-.271,.445,.43,.711,.015);
      tri('plaster',p(-.342,1.281),p(-.691,1.226),p(-.347,1.16),rust);
      for(let j=0;j<5;j++)line(-.622+.157*j,.248,-.622+.157*j,.34);
      line(-.627,.335,.004,.349);
    }
    for(let i=0;i<37;i++){
      const w=.046+rng()*.262;
      const y=1.039+rng()*.427,v=z-1.51+rng()*3.02,h=.019+rng()*.046;
      flake('plaster',4.442,y,v,w*.534,h*.76,'#f2e5c5',7);
    }
    for(let j=0;j<47;j++){
      const h=.037+age()*.066,v=1.169+age()*.924;
      flake('plaster',4.431,v,z+age()*3.269-1.634,.012+age()*.044,h,'#d9c9aa',6);
    }
  }
  function warehouseFinish(){
    for(const [a,b] of [[-8.98,-7.958],[-5.355,-2.137],[1.36,2.124],[6.687,9.636],[12.303,12.995]]){
      saltLine(4.5,a,b,false);
    }
    for(const z of [-8.73,1.74]){
      for(const y of [.61,2.221,3.662,5.243,6.794])trail(4.492,y,z,.44);
    }
    for(const [a,b] of [[-7.75,-5.55],[-1.95,1.15]]){
      const x=4.668;
      part('stone',x,.011,(a+b)*.5,.618,.024,b-a-.047,{tile:.721});
      for(const z of [a,b]){
        const s=z===a?-1:1;
        part('stone',4.421,.199,z+s*.109,.186,.391,.188,{color:'#a68c76'});
        for(const y of [.49,1.859]){
          // Surviving sockets from the doors removed at the old slip.
          const u=z+s*.097;
          part('rust',4.362,y,u,.065,.173,.078);
          rod('metal',[4.321,y-.097,u],[4.321,y+.097,u],.025,iron);
        }
      }
    }
    // Fitted utility line stays above the crown of each arch.
    const ironwork={color:'#a49781'};
    rod('metal',[4.392,3.718,-8.731],[4.392,3.718,12.893],.017,ironwork);
    for(let i=0;i<16;i++)part('rust',4.441,3.718,-8.506+1.417*i,.149,.068,.034);
    for(const [,y,z] of archLights){
      part('rust',4.424,3.718,z,.161,.122,.119);
      rod('metal',[4.423,3.718,z],[4.423,y+.256,z],.017,ironwork);
      light(archFace,y,z,-1);
    }
  }
  function warehouse() {
    for (const [a,b] of [[-9,-7.75],[-5.55,-1.95],[1.15,13]])side('plaster',4.68,a,b,0,3.83);
    arch(-6.65,2.2,2.325,.705,3.83,true);
    arch(-.4,3.1,2.51,.801,3.83,true);
    for(const [a,b] of [[-9,-7.75],[-5.55,-1.95],[1.15,2.185],[6.666,9.64],[12.2,13]])plinth(4.476,a,b);
    mural(-3.76);
    side('plaster',4.68,-9,13,3.83,7.24);
    for(const z of [-7.14,-3.49,.16,3.81,7.46,11.11])arch(z,1.531,6.015,.706,7.24);
    part('stone',4.446,3.86,2,.213,.122,22);
    part('stone',4.47,4.104,2,.185,.061,22);
    part('plaster',4.444,7.107,2,.241,.238,22.07);
    part('stone',4.394,7.231,2,.351,.1,22.17);
    warehouseFinish();
    shutter(2.37,6.42);
    shutter(9.89,12.066);
    sign('CANTIERE',[4.463,2.35,8.205],[2.05,.541],-X,{bg:'#334a4c',fg:'#e1ceb0'});
    for(const z of [-9,13]){
      const zi=z===-9?z+.18:z-.18;
      if(z===-9){
        cross('plaster',zi,4.86,6.45,0,7.24);
        cross('plaster',zi,9.05,10.64,0,7.24);
        cross('plaster',zi,6.45,9.05,2.93,7.24);
        for(const k of [-1,1])part('teal',7.75+k*1.357,1.46,zi,.139,2.92,.43);
        part('wood',7.75,2.988,zi,2.981,.144,.458);
        sign('RIMESSA',[7.75,3.665,z-.019],[2.69,.591],PI,{bg:'#283c40',fg:'#f8e8c5'});
        for(const x of [5.91,7.75,9.59]){
          part('glass',x,5.648,z-.023,1.356,1.714,.046);
          part('stone',x,4.766,z-.081,1.565,.082,.195);
          for(const j of [-1,0,1]){
            part('metal',x+j*.559,5.648,z-.075,.055,1.712,.056,iron);
            part('metal',x,5.648+j*.565,z-.075,1.352,.041,.061,iron);
          }
        }
      }else cross('plaster',zi,4.86,10.64,0,7.24);
      const front=z>0?z:z+.36, back=z>0?z-.36:z;
      tri('plaster',[4.5,7.23,front],[11,7.23,front],[7.75,8.275,front]);
      tri('plaster',[4.5,7.23,back],[7.75,8.275,back],[11,7.23,back]);
    }
    windowWall('plaster',10.82,-9,13,[[-7.9,-5.16],[-2.3,.44],[3.1,5.84],[8.65,11.39]],3.951,6.229,7.24);
    for(const s of [-1,1]){
      part('roof',7.75+s*1.795,7.712,2,3.896,.199,22.61,{rot:[0,0,-s*.316],bake:true});
      part('wood',7.75+s*3.573,7.073,2,.128,.168,22.61,timber);
    }
    for(const lens of hallPendants){
      const [,,z]=lens;
      part('wood',7.75,6.792,z,5.85,.21,.175,timber);
      for(const s of [-1,1]){
        beam('wood',[7.75+s*2.91,6.787,z],[7.75,8.119,z],.138,timber);
        beam('wood',[7.75+s*1.62,6.8,z],[7.75,8.053,z],.107,timber);
      }
      rod('metal',[7.75,6.809,z],[7.75,5.44,z],.015);
      rod('metal',[7.75,5.42,z],[7.75,5.5,z],.272,iron);
      rod('plain',lens,[7.75,5.43,z],.153,warm);
    }
  }
  function interiors(){
    part('stone',-7.3,.002,4.5,6.714,.014,16.31,{bake:true});
    part('stone',7.75,.002,2,5.86,.014,21.31,{bake:true});
    boatyard({box,beam,tube,tri,sign,rng},benchLights);
    for(const lens of shopPendants){
      const [,,z]=lens;
      rod('metal',[-7.26,4.47,z],[-7.26,3.156,z],.016);
      rod('rust',[-7.26,3.089,z],[-7.26,3.199,z],.234);
      rod('plain',lens,[-7.26,3.104,z],.172,warm);
    }
    for (const [x,z] of [[-4.55,11.977],[-9.879,-2.814],[9.979,-7.59],[9.979,-6.25],[5.611,11.9],[5.611,10.65]]){
      part('wood',x,.602,z,1.03,1.196,1.145,{solid:true});
      for(const y of [.123,1.059])part('metal',x,y,z,1.074,.061,1.186,iron);
      for(const s of [-1,1]){
        beam('wood',[x+s*.527,.11,z-.488],[x+s*.527,1.076,z+.488],.096,timber);
        beam('wood',[x-.448,.11,z+s*.582],[x+.448,1.076,z+s*.582],.096,timber);
      }
    }
  }
  workshop(); warehouse(); interiors();
}
