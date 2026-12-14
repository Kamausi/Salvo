import {boatyard} from './workshop.mjs';
// SALVO • Vellara. Distances in metres. +Z is inland, -Z is the quay.
// The same pieces feed rasterisation, the light transport scene and the collision builder.
// World position, linear RGB, intensity and radius in metres. The geometry
// below and the local lighting pass use the same six fixture positions.
export const benchLights=[
  [-10.10,1.76,3.834,  1,.735,.47, 2.5,2.72],
  [ 10.10,1.76,9.764,  1,.755,.54, 2.5,2.72],
  [ -7.30,2.38,11.94,  1,.68,.38,  2.1,2.56],
  [  6.71,2.88,4.452,  1,.79,.55,  7.9,4.61],
  [-10.10,1.76,10.05,  1,.69,.39,  1.3,2.20],
  [ 10.10,1.76,-2.776, 1,.82,.65,  1.5,2.32]
];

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
    part(m,x,(y0+y1)/2,(z0+z1)/2,t,y1-y0,z1-z0,extent);
  }
  function cross(m,z,x0,x1,y0,y1) {
    part(m,(x0+x1)/2,(y0+y1)/2,z,x1-x0,y1-y0,.36,extent);
  }
  // The inside baffle, hood and wire guard are individually modeled. Luminous
  // glass is sampled by the baker as well as visible in direct views.
  function light(x,y,z,s) {
    const at = (out,dy,dz=0) => [x+s*out,y+dy,z+dz];
    part('rust',x+s*.05,y+.145,z,.1,.22,.15);
    rod('metal',at(.07,.24),at(.35,.24),.023,iron);
    rod('metal',at(.35,.24),at(.35,.14),.027,iron);
    rod('rust',at(.35,.125),at(.35,.17),.142,{sides:12});
    rod('plain',at(.35,-.11),at(.35,.124),.093,{...warm,sides:10});
    rod('metal',at(.35,-.14),at(.35,-.112),.101,iron);
    for (let j=0;j<6;j++){
      const u=Math.cos(j*PI/3),v=Math.sin(j*PI/3);
      rod('metal',at(.35+u*.111,.125,v*.111),at(.35+u*.095,-.145,v*.095),.007,{...iron,sides:4});
    }
    for (let j=0;j<12;j++){
      const p=i=>at(.35+.11*Math.sin(i*PI/6),-.031,.11*Math.cos(i*PI/6));
      beam('metal',p(j),p(j+1),.011,iron);
    }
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
    // Slide doors with framed vertical boards and a shared exposed overhead track.
    part('metal',-3.474,3.132,3.7,.095,.097,5.86,iron);
    for(const s of [-1,1]){
      const z=3.7+1.865*s;
      part('teal',-3.455,1.506,z,.114,2.935,1.68,{solid:true});
      for(let k=0;k<=6;k++)part('metal',-3.394,1.506,z+(.5-k/6)*1.616,.011,2.9,.01,iron);
      for(const t of [-1,1]){
        part('teal',-3.369,1.505,z+t*.798,.068,2.94,.087,{color:'#bdc4af'});
        part('rust',-3.333,3.017,z+t*.53,.041,.252,.065);
        rod('rust',[-3.445,3.184,z+t*.53],[-3.315,3.184,z+t*.53],.07);
      }
      for(const y of [.122,1.15,2.447,2.91]){
        part('teal',-3.366,y,z,.061,.073,1.55,{color:'#abae98'});
        for (const k of [-.69,0,.69])
          rod('rust',[-3.333,y,z+k],[-3.315,y,z+k],.017,{sides:6});
      }
      const edge=z-s*.726;
      for(const y of [1.21,1.49])rod('metal',[-3.394,y,edge],[-3.242,y,edge],.018);
      rod('metal',[-3.242,1.19,edge],[-3.242,1.51,edge],.022);
    }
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
    // Galvanised canopy, separate corrugations, fascia and gussets.
    part('metal',-2.927,3.4,3.7,1.46,.062,5.08,{rot:[0,0,-.153]});
    for(let j=0;j<59;j++){
      const z=1.207+j*.086;
      beam('metal',[-3.628,3.554,z],[-2.207,3.334,z],.035,{color:'#e9d9c3'});
    }
    for (const z of [1.265,3.7,6.135]){
      part('wood',-3.515,3.086,z,.127,.771,.124,timber);
      beam('wood',[-3.54,3.421,z],[-2.292,3.233,z],.099,timber);
      beam('wood',[-3.53,2.752,z],[-2.623,3.285,z],.084,timber);
      part('metal',-3.428,2.754,z,.05,.18,.121,iron);
    }
    part('wood',-2.338,3.21,3.7,.087,.09,5.02,timber);
    light(front,3.04,6.83,1);
    sign('07',[-3.579,2.254,6.848],[.636,.575],X,{bg:'#313430',fg:'#e5d6ad'});
    for(const y of [2.014,2.494])for(const z of [6.579,7.115])
      rod('rust',[front,y,z],[front+.038,y,z],.014);
    electrical();
  }
  function electrical(){
    for(const s of [-1,1]){
      const z=7.76+s*.157;
      rod('metal',[-3.503,3.918,z],[-3.503,2.132,z],.025);
      part('metal',-3.492,2.032,z,.159,.309,.252);
      part('rust',-3.399,2.03,z,.035,.272,.216);
      part('metal',-3.375,2.03,z,.02,.256,.201);
      for(const u of [-1,1])for(const t of [-1,1])
        part('rust',-3.359,2.03+u*.102,z+t*.078,.016,.018,.018);
      for(const y of [2.33,3.03,3.692])part('metal',-3.547,y,z,.157,.047,.094,iron);
      rod('metal',[-3.51,1.935,z],[-3.51,1.666,z],.023);
    }
    const arc=i=>[-3.51,1.666-.13*Math.sin(i*PI/8),7.76+.157*Math.cos(i*PI/8)];
    for(let i=0;i<8;i++)rod('metal',arc(i),arc(i+1),.023);
    rod('metal',[-3.522,3.264,7.76],[-3.522,3.264,6.83],.019);
    for(const [x,z,s,y] of [[-3.6,-3.79,1,4.06],[-3.6,12.68,1,4.06],[4.5,-8.73,-1,7.42],[4.5,1.74,-1,7.42]]){
      const a=x+s*.153;
      rod('metal',[a,.2,z],[a,y-.43,z],.069);
      rod('metal',[a,y-.43,z],[x+s*.36,y-.18,z],.069);
      rod('metal',[a,.2,z],[x+s*.33,.098,z],.067);
      for(let h=.63;h<y-.4;h+=1.55){
        part('rust',x+s*.095,h,z,.211,.059,.131);
        rod('metal',[a,h-.034,z],[a,h+.034,z],.08,iron);
      }
    }
    for (const [x,y] of [[-3.218,3.911],[4.24,7.202]])
      rod('metal',[x,y,x<0?-3.94:-8.94],[x,y,13.04],.092,{sides:10});
  }
  // Elliptical openings have true vaulted reveals. The stepped rings follow
  // their own mortared voussoirs instead of intersecting rectangular lintels.
  function arch(z,w,y,rise,cap,portal=false) {
    const radius=w/2, depth=portal ? .141 : .098, x=portal?4.452:4.432;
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
        if(j%4===0 && j!==0)beam('metal',[4.44,y,z],point(a,0,4.44),.029,iron);
      }
      const hi=depth+(j===7||j===8 ? .045 : 0);
      const left=point(a+.004,hi), right=point(b-.004,hi);
      panel('stone',point(a+.004),left,right,point(b-.004),{color:j%3?'#eee5da':'#d2bea0'});
      panel('stone',right,left,point(a+.004,hi,4.509),point(b-.004,hi,4.509));
    }
    for (const k of [-1,1]){
      const ht=portal?y:1.651;
      part('stone',x+.04,y-ht/2,z+k*(radius+depth*.5),.1,ht,depth);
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
    part('glass',4.478,y-.825,z,.023,1.65,w);
    part('stone',4.442,y-1.695,z,.248,.109,w+.36);
    for(let t=-2;t<=2;t++)part('metal',4.431,y-.826,z+t*w*.219,.055,1.65,.038,iron);
    for(let t=0;t<=4;t++)part('metal',4.431,y-t*.405,z,.049,.042,w,iron);
    for(const k of [-1,1]){
      const center=z+k*(radius+.463);
      part('teal',4.412,y-.741,center,.097,1.752,.648,{color:'#b5d3e7'});
      for(const l of [-1,1]){
        part('wood',4.352,y-.741,center+l*.302,.04,1.752,.047,timber);
        part('metal',4.327,y-.741+l*.568,center,.036,.054,.638,iron);
      }
      beam('teal',[4.336,y-.179,center+k*.253],[4.336,y-1.33,center-k*.253],.079);
    }
  }
  function shutter(a,b) {
    const mid=(a+b)*.5,w=b-a;
    part('rust',4.463,1.682,mid,.065,3.364,w+.18);
    part('red',4.39,1.65,mid,.124,3.27,w);
    for(let y=.11;y<3.26;y+=.101)part('red',4.318,y,mid,.042,.045,w,{color:'#c49581'});
    part('metal',4.299,.055,mid,.091,.083,w+.04,iron);
    for(const s of [-1,1]){
      part('metal',4.322,1.667,mid+s*w/2,.228,3.334,.094,iron);
      part('stone',4.464,1.677,mid+s*(w/2+.144),.138,3.354,.2);
      part('metal',4.282,1.07,mid+s*.214,.117,.041,.1);
    }
    part('rust',4.343,3.393,mid,.291,.237,w+.35);
    part('metal',4.174,3.441,mid,.148,.062,w+.5);
    rod('metal',[4.222,1.068,mid-.26],[4.222,1.068,mid+.26],.024);
  }
  function mural(z){
    // Port colors cross the weathered lime at water-level. Two fishing smacks
    // and a faded hand-painted horizon run underneath the upper shutters.
    const x=4.477;
    const point=(u,v)=>[x,v,z-u];
    const stripe=(u,v,dy,h,offset=0)=>part('plain',4.493-offset,dy,z-(v+u)/2,.013,h,v-u,{color:'#406d7a'});
    stripe(-1.69,1.69,1.229,.202);
    stripe(-1.69,1.69,1.042,.037);
    stripe(-1.69,1.69,1.427,.054);
    for(let i=0;i<37;i++){
      const w=.046+rng()*.262;
      part('plaster',4.484,1.039+rng()*.427,z-1.51+rng()*3.02,.009,.019+rng()*.046,w);
    }
    for (const [u,y,k] of [[-.54,1.32,1],[.92,1.312,.58]]){
      const p=(a,b)=>point(u+a*k,y+b*k);
      panel('plain',p(-.74,0),p(.62,0),p(.88,.24),p(-.93,.18),{color:'#753b29'});
      tri('plain',p(-.6,.259),p(-.028,.261),p(-.028,1.263),{color:'#dfac74'});
      tri('plain',p(.032,.26),p(.55,.26),p(.032,1.09),{color:'#607a71'});
      beam('plain',p(0,.16),p(0,1.31),.029,{color:'#593a2b'});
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
    for(const z of [-8.387,-2.228,1.493,7.17,12.58])light(4.5,3.211,z,-1);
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
    for(const z of [-8.01,-4.14,-.4,3.37,7.154,11.11]){
      part('wood',7.75,6.792,z,5.85,.21,.175,timber);
      for(const s of [-1,1]){
        beam('wood',[7.75+s*2.91,6.787,z],[7.75,8.119,z],.138,timber);
        beam('wood',[7.75+s*1.62,6.8,z],[7.75,8.053,z],.107,timber);
      }
      rod('metal',[7.75,6.809,z],[7.75,5.44,z],.015);
      rod('metal',[7.75,5.42,z],[7.75,5.5,z],.272,iron);
      rod('plain',[7.75,5.34,z],[7.75,5.43,z],.153,warm);
    }
  }
  function interiors(){
    part('stone',-7.3,.002,4.5,6.714,.014,16.31,{bake:true});
    part('stone',7.75,.002,2,5.86,.014,21.31,{bake:true});
    boatyard({box,beam,tube,tri,sign,rng},benchLights);
    for(const z of [-1.63,3.764,9.08]){
      rod('metal',[-7.26,4.47,z],[-7.26,3.156,z],.016);
      rod('rust',[-7.26,3.089,z],[-7.26,3.199,z],.234);
      rod('plain',[-7.26,3.061,z],[-7.26,3.104,z],.172,warm);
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
