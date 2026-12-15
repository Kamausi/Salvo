import {workerURL} from './resources.mjs';
import {debris,faceStride,litterBlade} from './debris-worker.mjs';
import {materials} from './world.mjs';

async function distribute(colliders){
  if(typeof Worker==='undefined')return debris(colliders);
  let worker;
  try{
    worker=new Worker(workerURL(),{type:'module'});
    return await new Promise((resolve,reject)=>{
      worker.onmessage=e=>resolve(e.data);
      worker.onerror=e=>reject(new Error(e.message||'Pier debris worker failed'));
      worker.onmessageerror=()=>reject(new Error('Cannot decode debris geometry'));
      worker.postMessage(colliders);
    });
  }catch(error){
    // Local-file viewers sometimes disallow module workers on opaque origins.
    // Preserve scatter placement by running the same seed and code in-page.
    if(!globalThis.pierFiles)throw error;
    console.warn('Local module worker unavailable. Using deterministic in-page scatter.');
    return debris(colliders);
  }finally{
    worker?.terminate();
  }
}

// The renderer consumes the same triangle record as the static world. The
// worker sends only one transferable buffer. No scatter enters the light bake.
export async function scatter(colliders) {
  return scatterFaces(await distribute(colliders));
}

export function scatterFaces(packed) {
  if(!(packed instanceof Float32Array)||packed.length%faceStride)throw Error('Invalid pier debris records');
  const stone=materials.indexOf('plain'),leaf=materials.indexOf('leaf');
  // Share the canopy petiole frame. Ground-level leaves inherit the blade's
  // ribbing. The shader's height threshold leaves them stationary.
  const rim=litterBlade.map(([u,v])=>[u*1.11,(v+.31)*1.12]);
  const sectors=rim.map((point,k)=>[[0,.345],point,rim[(k+1)%rim.length]]);
  const vec=n=>[packed[n],packed[n+1],packed[n+2]];
  const tris=[];
  for(let k=0;k<packed.length;k+=faceStride){
    const pos=[vec(k),vec(k+3),vec(k+6)];
    const sector=packed[k+15];
    if(sector!==-1&&!sectors[sector])throw Error('Invalid leaf sector');
    const uv=sector<0?pos.map(([x,,z])=>[x,-z]):sectors[sector];
    tris.push({pos,n:vec(k+9),color:vec(k+12),uv,
      i:sector<0?stone:leaf,emit:[0,0,0],lm:[[-1,-1],[-1,-1],[-1,-1]]});
  }
  return tris;
}
