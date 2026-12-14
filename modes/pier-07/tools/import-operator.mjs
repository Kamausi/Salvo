// Usage: node tools/import-operator.mjs /path/to/SALVO-Sunbreak
// Import only packaged mesh channels, JPEG maps, and the authored chest-relative animation.
import * as T from '../vendor/three.module.min.js';
import {readFileSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
const source=new URL('../references/nightshade.json',import.meta.url);
const write=(file,data)=>writeFileSync(new URL('../assets/operator-'+file,import.meta.url),data);
function extract(dir){
  // Treat the upstream scripts strictly as containers. Do not execute them.
  const payload=readFileSync(join(dir,'operator-4.js'),'utf8');
  const {rig,skeleton,name,mid,textures}=JSON.parse(payload.slice(payload.indexOf('{"version":'),payload.lastIndexOf('}')));
  const page=readFileSync(join(dir,'index.html'),'utf8');
  const {bones,frames,fps}=JSON.parse(page.split('const OPERATOR_ARM_ANIMATION=')[1].split('};')[0]+'}');
  if(mid.indexBytes!==2||mid.verts%2||name!=='Nightshade')throw Error('Unexpected operator layout');
  const mesh=Buffer.concat(['p','u','n','w','v','i'].map(k=>Buffer.from(mid[k],'base64')));
  if(mesh.length<=mid.verts*21||(mesh.length-mid.verts*21)%6!==0)throw Error('Invalid mesh channels');
  for(const key of ['albedo','normal','orm']) write(key+'.jpg',Buffer.from(textures[key].data,'base64'));
  write('mesh.bin',mesh);
  writeFileSync(source,JSON.stringify({name,skeleton,rig,count:mid.verts,clip:{bones,frames,fps}}));
}
const arg=process.argv[2];
if(arg&&arg!=='--check')extract(arg);
const {name,skeleton,rig,count,clip}=JSON.parse(readFileSync(source,'utf8'));
// Bake chest-relative FK into parent-local quaternions using original palm axes.
const V=a=>new T.Vector3(...a);
const bind=clip.bones.map((bone,i)=>{
  const side=i<3?rig.hands.right:rig.hands.left;
  const x=V(i%3===2?side.forward:rig.rest[skeleton.indexOf(bone)+1]).normalize();
  const z=x.clone().cross(V(side.normal)).normalize();
  return new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(x,z.clone().cross(x),z)).invert();
});
const frames=clip.frames.map(frame=>{
  const q=bind.map((inv,i)=>new T.Quaternion().fromArray(frame,4*i).multiply(inv).normalize());
  return q.flatMap((r,i)=>(i%3?q[i-1].clone().invert().multiply(r):r).toArray());
});
const json=JSON.stringify({name,skeleton,rig,frames,fps:clip.fps,count});
if(arg==='--check'){
  const packed=JSON.parse(readFileSync(new URL('../assets/operator-rig.json',import.meta.url),'utf8'));
  if(packed.count!==count||packed.frames.length!==frames.length||
      frames.some((frame,i)=>frame.some((q,j)=>Math.abs(q-packed.frames[i][j])>1e-10)))
    throw Error('Baked arm animation out of sync');
  console.log(name,frames.length,'frames match');
}else write('rig.json',json);
