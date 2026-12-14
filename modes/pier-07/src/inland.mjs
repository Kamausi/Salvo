// The head of the yard is a single bonded store. The clerestory, clock,
// canopy and ironwork all sit on the same masonry as the collision shell.
// All dimensions are metres. The two alleys face the upper town across
// continuous stone parapets. There are no extra entrances through the boundary.
const clockAxis=.32;
export const loadingLights=[-1,1].map(side=>[clockAxis+side*1.855,3.061,12.521]);

export function inland({box,tri,tube,beam,sign,rng}){
  const pi=Math.PI, iron='#574f48', soot='#332f29', cream='#e3d5b9';
  const part=(m,x,y,z,w,h,d,color,rot)=>box(m,[x,y,z],[w,h,d],{color,rot});
  const rod=(m,a,b,r,color,sides=6)=>tube(m,a,b,r,{color,sides});
  function quad(m,a,b,c,d,color){
    tri(m,a,b,c,{color}); tri(m,a,c,d,{color});
  }
  // The distant shutter battens and thin metal glazing bars are relief
  // strips. Their coordinates are measured outward from each facade.
  function facing(at){
    return (m,x,y,d,w,h,color)=>{
      const l=x-w/2,r=x+w/2,b=y-h/2,t=y+h/2;
      quad(m,at(l,b,d),at(l,t,d),at(r,t,d),at(r,b,d),color);
    };
  }
  const front=facing((x,y,d)=>[x,y,13.28-d]);
  box('plaster',[0,3.7,13.58],[27,7.4,.6],{bake:true,solid:true});
  const cx=clockAxis;
  function clock(){
    // Raised pediment and two courses of stone raking cornice.
    const top=[cx,8.93,13.09];
    tri('plaster',[cx-3.32,7.415,13.09],top,[cx+3.32,7.415,13.09]);
    part('plaster',cx,6.43,13.188,6.86,1.97,.196,'#f2e5d1');
    for(const s of [-1,1]){
      const x=cx+s*3.58;
      part('roof',cx+s*1.794,8.222,13.579,4.016,.1,1.094,'#d2b299',[0,0,-s*.43]);
      beam('stone',[x,7.314,13.054],[cx,8.957,13.054],.212,{color:cream});
      beam('roof',[x,7.429,13.019],[cx,9.072,13.019],.126);
      beam('stone',[x-s*.44,7.278,13.07],[cx,8.711,13.07],.086,{color:'#c0ad93'});
    }
    const cy=7.014;
    const tick=(a,r,z)=>[cx-Math.sin(a)*r,cy+Math.cos(a)*r,z];
    for(const [from,to,r,c] of [[13.17,13.023,1.066,iron],[13.024,12.966,.998,'#b39663'],
                                 [12.967,12.911,.949,soot],[12.913,12.89,.856,'#e7dab9']])
      rod('plain',[cx,cy,from],[cx,cy,to],r,c,32);
    for(let i=0;i<12;i++){
      const a=i*pi/6;
      beam('plain',tick(a,.777,12.882),tick(a,i%3?.673:.576,12.882),i%3?.046:.077,{color:soot});
    }
    // Painted mechanical dial, stopped at the end of the shift.
    for(const [a,length,width,z] of [[pi*1.5,.657,.053,12.833],[pi*.79,.434,.095,12.784]])
      beam('plain',tick(a,-.119,z),tick(a,length,z),width,{color:'#30291f'});
    rod('plain',[cx,cy,12.892],[cx,cy,12.72],.073,'#755236',10);
  }

  function landing(){
    const half=2.32;
    // Paired sliding leaves on a suspended rail, with a raised wear plate
    // and two sets of overlapping latch straps.
    part('plain',cx,1.601,13.237,4.784,3.202,.097,soot);
    for(const s of [-1,1]){
      const x=cx+s*half*.5;
      part('teal',x,1.537,13.179,half-.018,3.018,.098,s>0?'#e9e1c6':'#e8ece0');
      for(let i=-5;i<=5;i++)front('plain',x+i*half/12,1.538,.155,.009,2.971,'#283633');
      for(const k of [-1,1]){
        const edge=x+k*1.096;
        part('teal',edge,1.53,13.098,.119,3.018,.068,'#aabdb0');
        part('rust',edge-k*.257,3.086,13.066,.109,.333,.069);
        rod('metal',[edge-k*.257,3.178,13.124],[edge-k*.257,3.178,13.012],.082,iron,9);
      }
      for(const y of [.286,1.302,2.914]){
        part('teal',x,y,13.097,2.089,.116,.058,'#b7c4ac');
        for(const k of [-1,1]){
          part('metal',x+k*.874,y,13.051,.341,.087,.036,iron);
          for(const j of [-1,1])front('metal',x+k*.874+j*.117,y,.252,.03,.031,'#d0bda1');
        }
      }
      beam('teal',[x-s*.975,1.372,13.091],[x+s*.975,2.857,13.091],.095,{color:'#adbaad'});
      part('metal',x,.132,13.044,half-.05,.186,.032,'#9d8170');
      const u=cx+s*.204;
      for(const y of [.921,1.191])part('metal',u,y,13.099,.054,.039,.093,iron);
      rod('metal',[u,.902,13.061],[u,1.211,13.061],.026,iron);
      // Recessed steel-framed borrowed lights above the loading rail.
      const bx=cx+s*1.244;
      part('glass',bx,5.137,13.211,2.406,1.212,.09);
      for(let j=-3;j<=3;j++)part('metal',bx+j*.397,5.137,13.135,.041,1.242,.09,soot);
      for(let j=-1;j<=1;j++)part('metal',bx,5.137+j*.594,13.131,2.422,.047,.088,soot);
      for(const [y,h,w] of [[.338,.676,.519],[1.931,2.484,.378],[3.352,.362,.498],[5.44,3.828,.297]]){
        part('stone',cx+s*2.637,y,13.178,w,h,.199,cream);
      }
    }
    // A utility cable winds down to a ceramic cutout on the east pier.
    // The pipe and footing sit behind the face of the existing door pulls.
    part('stone',3.782,.484,13.215,1.495,.973,.176,'#b29c82');
    part('plaster',3.787,3.157,13.231,1.493,4.41,.143,'#d8d2c5');
    part('metal',3.556,1.629,13.119,.468,.511,.095,'#b7c5b9');
    part('metal',3.556,1.629,13.073,.392,.435,.036,'#819289');
    for(const y of [1.726,1.785])front('metal',3.556,y,.231,.32,.028,iron);
    for(const x of [3.435,3.674])rod('metal',[x,1.864,13.093],[x,5.32,13.093],.023,iron);
    rod('metal',[3.556,.142,13.093],[3.556,1.487,13.093],.033,iron);
    // An idle block and tackle with a slack hemp fall and coils hanging
    // on the stone post. All gear stays clear of the cart path.
    const post=cx-2.639;
    part('wood',post,1.929,13.037,.273,.072,.095);
    rod('metal',[post,1.931,12.984],[post,1.931,13.086],.027,iron);
    rod('wood',[post-.067,2.88,12.714],[post+.067,2.88,12.714],.122,cream,10);
    for(const s of [-1,1]){
      part('rust',post+s*.076,2.949,12.714,.041,.251,.057);
      rod('cloth',[post,2.89,12.714+s*.107],[post+s*.048,1.934,13.012],.014,cream,4);
    }
    rod('metal',[post,3.067,12.714],[post,3.37,12.714],.021,iron);
    const coil=(i,j)=>{
      const t=i*pi/8, w=j*pi/2, r=Math.cos(w)*.019;
      return [post+(.126+r)*Math.cos(t)+.002*t,1.611+(.335+r)*Math.sin(t),
              13.005+.0023*t+.02*Math.sin(w)];
    };
    for(let i=0;i<51;i++)for(let j=0;j<4;j++){
      quad('cloth',coil(i,j),coil(i+1,j),coil(i+1,j+1),coil(i,j+1),j%2?'#947755':'#bc996f');
    }
    part('metal',cx,1.306,13.044,.744,.086,.038,iron);
    part('rust',cx-.085,1.242,13.04,.135,.128,.035);
    part('metal',cx,3.162,13.117,5.157,.107,.133,iron);
    part('stone',cx,4.458,13.136,5.411,.103,.336,cream);
    part('stone',cx,5.853,13.116,5.66,.183,.383,cream);
    part('wood',cx,4.013,13.154,4.182,.748,.159,iron);
    sign('MAGAZZINI   •   07',[cx,4.013,13.066],[4.1,.69],pi,{bg:'#264740',fg:'#f1e1bc'});

    // Folded zinc canopy. Raised seams run down the pitch to a gutter.
    part('metal',cx,3.501,12.603,5.407,.063,1.354,'#abc1b9',[-.171,0,0]);
    for(let i=-6;i<=6;i++){
      const x=cx+i*.44;
      beam('metal',[x,3.654,13.255],[x,3.427,11.941],.036,{color:'#758781'});
    }
    part('metal',cx,3.308,11.944,5.494,.141,.128,'#758781');
    for(const s of [-1,1]){
      const x=cx+s*2.583;
      beam('rust',[x,3.052,13.023],[x,3.235,12.165],.059);
      beam('rust',[x,3.479,13.123],[x,3.247,11.956],.088);
      part('wood',x,3.273,13.017,.124,.657,.128);
      // A pair of enamel shades over the two door pockets.
      const fixture=loadingLights[s<0?0:1], [u,,z]=fixture;
      rod('metal',[u,3.16,z],[u,3.428,z],.022,iron);
      rod('metal',[u,3.138,z],[u,3.207,z],.167,iron,9);
      tube('plain',fixture,[u,3.141,z],.086,{sides:9,emit:[4.7,2.08,.74]});
    }
  }

  function wings(){
    for(const s of [-1,1]){
      const end=cx+s*3.352;
      const w=13.5-s*end,x=end+s*w/2;
      part('roof',x,7.489,13.604,w-.02,.147,1.612,'#f1bd8a',[-.213,0,0]);
      part('stone',x,7.193,13.173,w,.19,.283,cream);
      part('metal',x,7.257,12.829,w,.133,.153,iron);
      for(let j=0;j<4;j++){
        const u=end+s*(j+.5)*w/4;
        part('glass',u,6.106,13.231,1.718,1.43,.111);
        part('stone',u,5.338,13.114,1.973,.112,.368,cream);
        for(let k=-2;k<=2;k++)front('metal',u+k*.424,6.106,.128,.049,1.447,soot);
        for(let k=-1;k<=1;k++)front('metal',u,6.106+k*.703,.131,1.739,.053,soot);
      }
      // The drainpipes and salt-darkened base courses terminate each alley.
      const u=s*12.184;
      part('stone',s*11.918,.411,13.194,1.77,.822,.186,'#bfb099');
      rod('metal',[u,.15,13.062],[u,6.793,13.062],.083,'#715b48',8);
      rod('metal',[u,6.784,13.062],[u,7.26,12.829],.082,'#715b48',8);
      for(const y of [.33,1.44,3.573,6.255])part('metal',u,y,13.104,.209,.056,.294,iron);
      const p=s*11.572;
      part('metal',p,1.735,13.177,.464,.701,.19,'#997e62');
      part('metal',p,1.735,13.077,.399,.627,.025,'#c2a78c');
      for(let i=0;i<5;i++)front('plain',p,1.904-.055*i,.214,.317,.019,soot);
      rod('metal',[p,2.067,13.144],[p,5.28,13.144],.029,iron);
    }
  }
  landing();
  clock();
  wings();

  // Shaded plaster, terracotta overhangs and tightly spaced shutters give
  // the town a stepped skyline. Set its fronts back from the coping so the
  // whole side lane keeps its original width and continuous sightline.
  function terrace(s,start,end,index,levels,tone){
    const width=end-start, z=(start+end)/2;
    const inset=14.39+rng()*1.04, h=levels*2.843+1.014;
    const x=s*inset;
    const at=(u,y,d)=>[x-s*d,y,z-s*u];
    const panel=facing(at);
    const [material,color,shade]=tone;
    part(material,x+3*s,h/2,z,6,h,width-.018,color);
    part('stone',x,h-.174,z,.342,.17,width-.008,cream);
    part('roof',x+2.703*s,h+.583,z,6.411,.178,width-.009,'#d9b69d',[0,0,s*.206]);
    for(const d of [-1,1]){
      const a=z+(width-.02)*.5*d;
      tri(material,[x,h,a],[x+s*6,h+1.226,a],[x+s*6,h,a],{color});
    }
    part('wood',x-s*.416,h-.136,z,.098,.163,width-.016,iron);
    const length=width*.253;
    for(let floor=0;floor<levels;floor++)for(const sign of [-1,1]){
      const u=length*sign,y=2.102+floor*2.843;
      const shut=rng()<.31;
      panel('plain',u,y,.013,1.331,1.816,soot);
      if(!shut){
        panel('glass',u,y,.026,1.143,1.675,'#8f9992');
        panel('wood',u,y,.042,.058,1.717,cream);
        panel('wood',u,y+.275,.047,1.166,.051,cream);
      }
      for(const k of [-1,1]){
        const m=u+k*(shut?.312:.959);
        panel(shade,m,y,.073,.588,1.741,'#b6c9b3');
        for(const q of [-1,1]){
          const v=m+q*.294;
          quad('wood',at(v,y-.87,0),at(v,y+.87,0),at(v,y+.87,.073),at(v,y-.87,.073),iron);
          panel('wood',m,y+.623*q,.083,.591,.057,iron);
        }
      }
      const sill=(v,d,dy)=>at(u+v*.756,y-.907+dy,d);
      quad('stone',sill(-1,.198,-.049),sill(-1,.198,.049),sill(1,.198,.049),sill(1,.198,-.049),cream);
      quad('stone',sill(1,.198,-.049),sill(1,0,-.049),sill(-1,0,-.049),sill(-1,.198,-.049),cream);
    }
    if(index===1 || index===2){
      // Narrow wrought-iron balconies above the line of the coping.
      const mid=length*(index===1?-1:1),y=4.042;
      const pos=(u,v,d)=>at(u+mid,v+y,d);
      box('stone',pos(0,-.055,.432),[.927,.132,2.394],{color:cream});
      for(const k of [-1,1]){
        beam('metal',pos(k*.951,-.66,0),pos(k*.951,-.111,.787),.062,{color:iron});
        beam('metal',pos(k*1.126,.983,0),pos(k*1.126,.983,.84),.055,{color:soot});
        for(const d of [.28,.56])
          beam('metal',pos(k*1.126,.011,d),pos(k*1.126,.983,d),.018,{color:iron});
      }
      for(const y of [.128,.88,.983])
        beam('metal',pos(-1.148,y,.84),pos(1.148,y,.84),y>.96?.055:.027,{color:soot});
      for(let i=-6;i<=6;i++)
        beam('metal',pos(i*.187,.007,.84),pos(i*.187,.993,.84),i%6?.019:.042,{color:iron});
      if(index===2){
        // Towels drying over the rail. Edge strips turn back around the bar.
        for(const [u,h,shade] of [[-.403,.723,'#ccaa88'],[.305,.587,'#587d79']]){
          const strip=(j,t)=>pos(u+(j-3)*.096,.994-t*(h+.021*Math.sin(j)),
             .887+.063*t+.028*Math.cos(j*2.72+t));
          for(let i=0;i<6;i++){
            for(const [a,b,c] of [[0,.802,shade],[.802,.875,cream],[.875,1,shade]])
              quad('plain',strip(i,b),strip(i,a),strip(i+1,a),strip(i+1,b),c);
            quad('plain',strip(i,0),pos(u+(i-3)*.096,1.036,.801),
              pos(u+(i-2)*.096,1.036,.801),strip(i+1,0),shade);
          }
        }
      }
    }
    if(index%2===0){
      const [u,,v]=at(.25,h,-2.457);
      part('plaster',u,h+.821,v,.724,1.739,.873,'#c4af95');
      part('stone',u,h+1.698,v,.862,.14,.985);
      for(const d of [-1,1])rod('roof',[u,h+1.741,v+d*.21],[u,h+2.073,v+d*.21],.136,cream);
    }
    if(index===0 || index===3){
      // Softly striped cloth rolled down over one workroom only.
      const u=length,y=3.156,d=1.166;
      for(let j=-4;j<=4;j++){
        const a=u+(j-.5)*.248,b=a+.248,c=j%2?'#b15342':'#ebd5b5';
        quad('plain',at(a,y-.441,d),at(a,y,0),at(b,y,0),at(b,y-.441,d),c);
        quad('plain',at(a,y-.592,d),at(a,y-.441,d),at(b,y-.441,d),at(b,y-.592,d),c);
      }
      for(const t of [-1,1])beam('metal',at(u+t,2.086,0),at(u+t,y-.47,d),.044,{color:iron});
    }
    part('metal',x-s*.094,h*.49,end-.163,.117,h*.98,.123,iron);
  }
  const tones=[
    ['ochre','#f3debe','teal'],['plaster','#c9b4a4','red'],
    ['plaster','#e8b099','teal'],['plaster','#bec8bf','wood'],
    ['plaster','#f6ddbb','teal']
  ];
  const spans=[-18.31,-11.919,-4.631,1.435,7.795,14.62];
  for(const s of [-1,1]){
    box('stone',[s*12.92,.71,-2.5],[.31,1.42,33],{solid:true,bake:true});
    for(let i=0;i<5;i++){
      terrace(s,spans[i],spans[i+1],i,(s<0?[2,3,2,3,2]:[2,2,3,2,3])[i],tones[s<0?i:4-i]);
    }
    for(let i=0;i<22;i++)
      part('stone',s*12.92,1.461,-18.25+1.5*i,.412,.102,1.483,rng()<.35?'#d8c4a7':'#b7ae96');
    part('stone',s*12.92,.132,-2.5,.369,.271,33,'#948470');
    for(let i=0;i<7;i++){
      const z=-17.796+i*4.833;
      part('stone',s*12.92,.813,z,.49,1.626,.489,'#c8b293');
      part('stone',s*12.92,1.663,z,.54,.103,.544,cream);
    }
  }
}
