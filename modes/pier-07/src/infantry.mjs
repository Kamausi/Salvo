import {resource} from './resources.mjs';
import * as T from '../vendor/three.module.min.js';
import {viewmodel} from './viewmodel.mjs';

let shared,loading;

// Shared attenuation map for the soft foot contact and additive flash.
function attenuation(){
  const n=64,pixels=new Uint8Array(4*n*n);
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){
    const k=4*(x+n*y), r=Math.hypot((x+.5)/n-.5,(y+.5)/n-.5)*2;
    pixels[k]=pixels[k+1]=pixels[k+2]=255;
    pixels[k+3]=255*Math.pow(Math.max(0,1-r*r),3);
  }
  const tex=new T.DataTexture(pixels,n,n);
  tex.magFilter=T.LinearFilter;tex.needsUpdate=true;
  return tex;
}
const asset=name=>resource('operator-'+name);
async function load(){
  const loader=new T.TextureLoader();
  const [data,bytes,map,normalMap,orm]=await Promise.all([
    fetch(asset('rig.json')).then(r=>r.json()),fetch(asset('mesh.bin')).then(r=>r.arrayBuffer()),
    ...['albedo','normal','orm'].map(k=>loader.loadAsync(asset(k+'.jpg')))
  ]);
  for(const texture of [map,normalMap,orm])texture.flipY=false;
  map.colorSpace=T.SRGBColorSpace;
  const material=new T.MeshStandardMaterial({map,normalMap,roughnessMap:orm,metalnessMap:orm,
    metalness:1,roughness:1,side:T.DoubleSide});
  const g=new T.BufferGeometry(),n=data.count;
  const raw=new Int16Array(bytes,0,3*n),positions=new Float32Array(3*n);
  for(let j=0;j<raw.length;j++)positions[j]=raw[j]*.0001+(j%3===1?.95:0);
  g.setAttribute('position',new T.BufferAttribute(positions,3));
  g.setAttribute('uv',new T.BufferAttribute(new Uint16Array(bytes,6*n,2*n),2,true));
  g.setAttribute('normal',new T.BufferAttribute(new Int8Array(bytes,10*n,3*n),3,true));
  g.setAttribute('skinIndex',new T.BufferAttribute(new Uint8Array(bytes,13*n,4*n),4));
  g.setAttribute('skinWeight',new T.BufferAttribute(new Uint8Array(bytes,17*n,4*n),4,true));
  g.setIndex(new T.BufferAttribute(new Uint16Array(bytes,21*n),1));
  const prop=viewmodel().root;
  prop.traverse(o=>o.layers.set(0));
  const falloff=attenuation();
  const burst=new T.Sprite(new T.SpriteMaterial({map:falloff,blending:T.AdditiveBlending,
    color:new T.Color(8,3,1),depthWrite:false,transparent:true}));
  burst.position.set(0,0,-.34);
  const contact=new T.Mesh(new T.PlaneGeometry(1,1).rotateX(-Math.PI/2),
    new T.MeshBasicMaterial({map:falloff,color:0x040506,opacity:.59,transparent:true,depthWrite:false}));
  // All uniforms share textures and the same shader program. Use restrained
  // differences in the cloth finish, still legible in indirect light.
  const variants=[[1.28,.91,.65],[.65,.83,1.12],[1.14,1.06,.88],
    [.59,.65,.68],[.78,1.02,.77],[1.16,.68,.54]].map(rgb=>{
      const m=material.clone();
      m.color.fromArray(rgb);
      return m;
    });
  shared={data,g,variants,prop,contact,burst,extremes:groundSamples(g,data.rig)};
}
export async function prepareInfantry(){
  if(typeof document!=='undefined')await(loading??=load());
}
const V=a=>new T.Vector3().fromArray(a);

// Approximate a support hull once from the actual boot, pack and limb
// surfaces. Only these extremal points need transforming during a fall.
function groundSamples(g,rig){
  const {position,skinIndex,skinWeight}=g.attributes;
  const axes=[];
  for(let x=-1;x<=1;x++)for(let y=-1;y<=1;y++)for(let z=-1;z<=1;z++)
    if(x||y||z)axes.push(new T.Vector3(x,y,z));
  const tmp=new T.Vector3();
  const samples=rig.parents.map(()=>axes.map(()=>({depth:-Infinity,index:-1})));
  for(let v=0;v<position.count;v++){
    const j=skinIndex.getX(v);

    tmp.fromBufferAttribute(position,v);
    for(let k=0;k<axes.length;k++){
      const d=tmp.dot(axes[k]),sample=samples[j][k];
      if(d>sample.depth){sample.depth=d;sample.index=v}
    }
  }
  const unique=new Set(samples.flat().map(s=>s.index));
  unique.delete(-1);
  return Array.from(unique,v=>{
    const point=new T.Vector3().fromBufferAttribute(position,v);
    const weights=[];
    for(let k=0;k<4;k++){
      const j=skinIndex.getComponent(v,k),w=skinWeight.getComponent(v,k);
      if(w>0)weights.push({j,w,p:point.clone().sub(V(rig.world[j]))});
    }
    return weights;
  });
}

function smooth(a,b,x){
  const f=Math.min(1,Math.max(0,(x-a)/(b-a)));
  return f*f*(3-2*f);
}
export function infantry(i=0){
  const root=new T.Group();
  if(!shared){
    if(typeof document!=='undefined')throw Error('Call prepareInfantry before makeGame');
    root.userData.pose=()=>{};
    return root;
  }
  const {data,g,variants,prop,extremes}=shared,{rig,skeleton,frames,fps}=data;
  root.name=data.name+' '+(i+1);
  const mesh=new T.SkinnedMesh(g,variants[i%variants.length]);
  const bones=skeleton.map((name,j)=>{
    const b=new T.Bone();b.name=name;b.position.fromArray(rig.rest[j]);return b;
  });
  bones.forEach((b,j)=>(bones[rig.parents[j]]||mesh).add(b));
  mesh.updateMatrixWorld(true);
  mesh.bind(new T.Skeleton(bones));
  mesh.frustumCulled=false;
  root.add(mesh);
  mesh.scale.setScalar(1.8/1.902717);

  // Rigid prop mounted to the native palm. The source skeleton remains untouched.
  const socket=new T.Group(),item=prop.clone();
  socket.name='RightHandSocket';
  socket.position.copy(V(rig.hands.right.palm).sub(V(rig.world[6])));
  bones[6].add(socket);
  socket.add(item);
  const burst=shared.burst.clone(),contact=shared.contact.clone();
  root.add(contact);item.add(burst);
  item.rotation.y=Math.PI;item.position.set(.029,.055,.077);
  const q=new T.Quaternion(),next=new T.Quaternion();
  for(let j=0;j<3;j++)q.multiply(next.fromArray(frames[0],j*4));
  socket.quaternion.copy(q).invert();

  // Adapt the support elbow to the shorter Vellara, retaining source wrist motion.
  const upper=new T.Quaternion().setFromUnitVectors(V(rig.rest[8]).normalize(),
    new T.Vector3(-.005,-.175,.145).normalize());
  const lower=new T.Quaternion().setFromUnitVectors(V(rig.rest[9]).normalize(),
    new T.Vector3(-.164,.025,.196).normalize()).premultiply(upper.clone().invert());
  const du=upper.multiply(q.fromArray(frames[0],12).invert());
  const dl=lower.multiply(q.fromArray(frames[0],16).invert());
  const phase=i*2.39996,qEuler=new T.Euler();
  // Inward stagger from either edge, then an asymmetric collapse with a
  // different tucked leg and shoulder lead for each patrol position.
  const yaw=[-.86,.58,-.33,.94,-.56,.28][i%6],side=yaw<0?-1:1;
  const fold=.5+.45*Math.sin(phase+.7);
  const poseMatrices=bones.map(()=>new T.Matrix4());
  let settled=false;
  root.userData.pose=(time,move=0,fire=0,death=0)=>{
    if(death===1&&settled)return;
    settled=death===1;
    const t=time+phase,walk=t*11,step=Math.sin(walk),bounce=Math.cos(walk*2);
    const sample=((t-.72*death)*fps)%frames.length,a=Math.floor(sample),b=(a+1)%frames.length;
    for(let k=0;k<6;k++)bones[4+k].quaternion.fromArray(frames[a],k*4)
      .slerp(next.fromArray(frames[b],k*4),sample-a);
    bones[7].quaternion.premultiply(du);
    bones[8].quaternion.premultiply(dl);
    const fall=smooth(.12,.87,death);
    const hip=smooth(.02,.8,death),kneel=Math.sin(Math.PI*hip);
    const jolt=Math.sin(Math.PI*smooth(0,.33,death));
    const settle=Math.sin(Math.PI*smooth(.87,1,death));
    const release=smooth(.09,.76,death);
    if(death){
      for(const j of [4,5,7,8]){
        const lead=j<7?-1:1,spread=lead===side?.67:.19;
        if(j===4||j===7)next.setFromEuler(qEuler.set(-.14,0,lead*(spread+.26*fold)));
        else next.setFromEuler(qEuler.set(-.03,0,-lead*fold*.26));
        bones[j].quaternion.slerp(next,release);
      }
    }
    burst.visible=fire>.12;
    burst.scale.setScalar(.27*fire);
    const heading=yaw*hip;
    contact.rotation.y=heading;
    contact.scale.set(.93+.72*fall,1,.86+2.2*fall);
    contact.position.set(-Math.sin(heading)*fall*.73,.018,-Math.cos(heading)*fall*.73);
    mesh.rotation.set(-fall*Math.PI*.5+.035*settle,heading,-side*.17*kneel,'YXZ');
    mesh.position.set(0,0,0);
    bones[0].position.y=rig.rest[0][1]-.008+move*(bounce*.021-.047);
    bones[0].rotation.set(0,.12*step*move,.09*side*fall);
    bones[1].rotation.set(.072*move-.09*fire-.23*jolt+.3*kneel,
      -.14*step*move+.18*side*kneel,.029*move*step+side*(.19*kneel-.12*fold*fall));
    bones[2].rotation.set(-.036+.015*Math.sin(t*2)*(1-fall)-.055*fire+.05*fall,0,side*.25*jolt);
    bones[3].rotation.set(.09-.086*move+.18*fire-.36*jolt+.14*fall,side*fall*.71,0);
    for(let s=0;s<2;s++){
      const j=10+3*s,w=walk+Math.PI*s,lead=s?1:-1;
      const bend=lead===side?.26+.72*fold:.11;
      const thigh=-.13-move*(.47*Math.sin(w)+.18)-kneel*(.44+bend*.38)-bend*fall*.54;
      const shin=.245+move*(.14+.83*Math.max(0,Math.cos(w)))+kneel*(.73+bend*.34)+bend*fall;
      bones[j].rotation.set(thigh,-lead*fall*.35,lead*hip*(.09+.31*bend));
      bones[j+1].rotation.x=shin;
      bones[j+2].rotation.set(-thigh-shin+.38*move*Math.max(0,Math.cos(w)),0,lead*.19*fall);
    }
    if(death){
      mesh.updateMatrix();
      let floor=Infinity;
      for(let j=0;j<bones.length;j++){
        bones[j].updateMatrix();
        poseMatrices[j].multiplyMatrices(poseMatrices[rig.parents[j]]||mesh.matrix,bones[j].matrix);
      }
      for(const weights of extremes){
        let y=0;
        for(const {j,w,p} of weights){
          const e=poseMatrices[j].elements;
          y+=w*(e[1]*p.x+e[5]*p.y+e[9]*p.z+e[13]);
        }
        floor=Math.min(floor,y);
      }
      mesh.position.y=-floor+.012*settle;
    }
  };
  root.userData.pose(0);
  return root;
}
