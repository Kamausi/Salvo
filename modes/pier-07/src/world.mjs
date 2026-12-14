// Metres, right handed, Y up. All static geometry is constructed here for both backends.
import {architecture} from './architecture.mjs';
import {green} from './green.mjs';
import {harbor} from './harbor.mjs';
import {Vector3, Euler, Color} from '../vendor/three.module.min.js';
export const atlasSize=384;
export const materials=['ochre','plaster','stone','roof','teal','wood','rust','metal','red','paving','plain','glass','leaf','cloth','stripe'];
const meters=[3.7,3.5,1.5,1.68,1.62,1.48,1.45,1.6,2.1,2.7,1,1,1,1,1];
const base=['#d1974b','#d3c5ae','#9a9082','#a86644','#335e57','#926f50','#774b34','#797b79','#ab4730','#827f7a','#ffffff','#253c44','#ffffff','#e3cc9c','#c89730'].map(s=>new Color(s).toArray());
export function seeded(s){
  return ()=>{s=(Math.imul(s,1664525)+1013904223)>>>0;return s/4294967296};
}
const v=a=>new Vector3(...a);
const normal=(a,b,c)=>v(b).sub(v(a)).cross(v(c).sub(v(a))).normalize().toArray();
const colors=new Map();
function tint(c){
  if(!colors.has(c))colors.set(c,new Color(c).toArray());return colors.get(c);
}
export function world(){
  const tris=[],colliders=[],signs=[],charts=[];
  function tri(m,a,b,c,o={},chart=null,coords=null){
    const i=materials.indexOf(m);if(i<0)throw Error('Unknown material '+m);
    const n=normal(a,b,c); if(Math.hypot(...n)<.8)return;
    const color=tint(o.color||'#ffffff'),scale=o.tile||1/meters[i];
    const pos=[a,b,c], uv=o.uv||pos.map(([x,y,z])=>Math.abs(n[1])>.68?[x*scale,-z*scale]:[(Math.abs(n[0])>.7?-z:x)*scale,y*scale]);
    const face={pos,n,color,uv,i,emit:o.emit||[0,0,0],lm:[[-1,-1],[-1,-1],[-1,-1]]};
    if(chart)chart.links.push([face,coords]);
    tris.push(face);
  }
  function collision(verts){
    const b=verts.map(q=>q.toArray());
    colliders.push({min:[0,1,2].map(i=>Math.min(...b.map(q=>q[i]))),max:[0,1,2].map(i=>Math.max(...b.map(q=>q[i])))});
  }
  function block(m,center,size,axes,o){
    const C=v(center),U=axes.map((u,i)=>u.clone().multiplyScalar(size[i]/2)),corners=[];
    for(let k=0;k<3;k++)for(const side of [-1,1]){
      const i=(k+1)%3,j=(k+2)%3;
      const points=[[0,0],[1,0],[1,1],[0,1]];
      const verts=points.map(([x,y])=>C.clone().addScaledVector(U[k],side).addScaledVector(U[i],(x*2-1)*side).addScaledVector(U[j],y*2-1));
      if(k===0&&o.solid)corners.push(...verts);
      const chart=o.bake&&Math.min(size[i],size[j])>.41&&!(k===1&&side<0&&center[1]<.1)?
        {w:size[i],h:size[j],links:[]}:null;
      if(chart)charts.push(chart);
      for(const ids of [[0,1,2],[0,2,3]])tri(m,...ids.map(t=>verts[t].toArray()),o,chart,ids.map(t=>points[t]));
    }
    if(o.solid)collision(corners);
  }
  function box(m,c,s,o={}){
    const rot=new Euler(...(o.rot||[0,0,0]));
    block(m,c,s,[new Vector3(1,0,0),new Vector3(0,1,0),new Vector3(0,0,1)].map(a=>a.applyEuler(rot)),o);
  }
  function frame(a,b){
    const z=v(b).sub(v(a)).normalize(), x=new Vector3(0,Math.abs(z.y)<.92?1:0,Math.abs(z.y)<.92?0:1).cross(z).normalize();
    return [x,z.clone().cross(x),z];
  }
  function beam(m,a,b,w,o={}){
    block(m,v(a).lerp(v(b),.5).toArray(),[w,w,v(a).distanceTo(v(b))],frame(a,b),o);
  }
  function tube(m,a,b,r,o={}){
    const n=o.sides||8,[x,y]=frame(a,b),ring=[];
    for(let j=0;j<n;j++){
      const t=Math.PI*2*j/n;
      ring.push(x.clone().multiplyScalar(Math.cos(t)*r).addScaledVector(y,Math.sin(t)*r));
    }
    const A=ring.map(q=>q.clone().add(v(a))),B=ring.map(q=>q.clone().add(v(b)));
    if(o.solid)collision(A.concat(B));
    for(let i=0;i<n;i++){
      const j=(i+1)%n,u=A[i].toArray(),w=A[j].toArray(),q=B[i].toArray(),t=B[j].toArray();
      tri(m,u,w,t,o);tri(m,u,t,q,o);tri(m,a,w,u,o);tri(m,b,q,t,o);
    }
  }
  function sign(text,center,size,yaw,o={}){signs.push({text,center,size,yaw,...o});}
  [architecture,quayside,green,harbor].forEach((fn,i)=>fn({box,tri,tube,beam,sign,rng:seeded(71022+i*1029)}));
  // A gutter of two texels per chart edge reserves space for bilinear filtering.
  function pack(density){
    const N=atlasSize;
    let x=0,y=0,row=0;
    const items=charts.map(c=>({c,w:Math.max(3,Math.ceil(c.w*density)),h:Math.max(3,Math.ceil(c.h*density))})).sort((a,b)=>b.h-a.h);
    for(const {c,w,h} of items){
      if(x+w+4>N){y+=row;x=0;row=0;}
      if(y+h+4>N||w+4>N)return false;
      for(const [t,uv] of c.links)t.lm=uv.map(([u,v])=>[(x+2+u*w)/N,(y+2+v*h)/N]);
      row=Math.max(row,h+4);x+=w+4;
    }
    return true;
  }
  let density=5;while(!pack(density)){density-=.25;if(density<1)throw Error('Lightmap atlas exhausted')}
  return {tris,signs,colliders,density,chartCount:charts.length};
}
export function diffuse(t){return t.color.map((c,k)=>c*base[t.i][k]);}

function quayside({box,tube,beam,sign,rng}){
  box('paving',[0,-.43,-2.5],[28,.86,33],{bake:true});
  // Low stone waterfront lip with individual curb slabs.
  for(let x=-13;x<14;x++)box('stone',[x+.5,.012,-18.78],[.982,.095,.41],{color:'#d6cfb9'});
  for(const x of [-2.83,3.47]){
    for(let i=0;i<31;i++)box('stripe',[x,.004,i-17],[.085,.005,.89+.07*rng()]);
  }
  for(const z of [7.91,-4.1,-12.55]){
    const x=z>0?2.05:-1.75;
    box('plain',[x,.007,z],[.74,.012,.49],{color:'#28201b'});
    for(let j=0;j<12;j++)box('metal',[x-.33+.06*j,.017,z],[.029,.021,.48],{color:'#83756d'});
    for(const dz of [-.233,.233])box('metal',[x,.018,z+dz],[.77,.028,.027],{color:'#918478'});
  }
  function crate(x,z,y,w,angle){
    const add=(mat,u,h,d,a,b,c,color,solid=false)=>box(mat,[x+u*Math.cos(angle)+d*Math.sin(angle),y+h,z+d*Math.cos(angle)-u*Math.sin(angle)],[a,b,c],{color,rot:[0,angle,0],solid});
    add('wood',0,w*.45,0,w,w*.9,w,'#b7a98f',true);
    for(const s of [-1,1]){
      for(const h of [.065,w*.9-.065]){
        add('wood',0,h,s*w*.51,w,.104,.048,'#ffe4bd');
        add('wood',s*w*.51,h,0,.048,.104,w,'#ffe4bd');
      }
      for(const t of [-1,1])add('wood',s*(w*.5-.043),w*.45,t*w*.505,.088,w*.90,.067,'#fff2dc');
      for(const u of [-w*.31,w*.31])add('metal',u,w*.45,s*(w*.5+.042),.03,w*.90,.012,'#7e756b');
    }
    add('plain',.015,w*.51,w*.504,.26,.12,.014,'#d8c6a6');
  }
  for(const [x,z,w] of [[-3.03,7.22,.89],[-2.97,-2.54,.95],[-2.92,-3.46,.67],[3.78,-3.7,.8],[3.78,-4.66,.87],[-6.4,-14.5,.99],[6.8,-15.4,.94],[7.7,-15.48,.68],[-2.8,11.8,.97],[-9.88,-7.6,.86]]){
    crate(x,z,0,w,rng()*.25-.125);
    if(rng()>.55&&z<0)crate(x,z,w*.9,w*.8,-.17);
  }
  // A closing workshop wall facing the inland route, and return walls.
  box('plaster',[0,3.7,13.58],[27,7.4,.6],{bake:true,solid:true});
  for(let i=-2;i<=2;i++) {
    box('teal',[i*5.2,1.68,13.25],[4.32,3.35,.1]);
    box('rust',[i*5.2,3.47,13.05],[4.7,.13,.64]);
    for(let j=-2;j<=2;j++)box('glass',[i*5.2+j*.76,5.07,13.22],[.69,1.6,.09]);
    for(const d of [-1,1])box('stone',[i*5.2+2.27*d,2.85,13.18],[.21,5.7,.26]);
  }
  sign('MAGAZZINI   •   07',[0,3.98,13.12],[4.1,.69],Math.PI,{bg:'#244743',fg:'#f2e0b9'});
  for(const s of [-1,1]){
    box('stone',[s*12.92,.71,-2.5],[.31,1.42,33],{solid:true,bake:true});
    for(let j=0;j<9;j++){
      const h=4+rng()*8;
      box(j%3?'plaster':'ochre',[s*(17+rng()*5),h/2,13.4-j*3.5],[6,h,3.6],{color:'#cabfb0'});
      for(let r=0;r<2;r++)box('teal',[s*13.91,2.7+r*2.8,14-j*3.5],[.09,1.49,.81]);
    }
  }
}
