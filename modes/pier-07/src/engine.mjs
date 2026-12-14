import * as T from '../vendor/three.module.min.js';
import {world} from './world.mjs';
import {scatter} from './scatter.mjs';
import {surfaceData,makeEnvironment,makeWorld} from './surfaces.mjs';
import {makePost} from './post.mjs';

function sunlight(renderer,scene,dir){
  const size=2048;
  const rt=new T.WebGLRenderTarget(size,size,{depthTexture:new T.DepthTexture(size,size,T.UnsignedIntType)});
  const lens=new T.OrthographicCamera(-25,25,25,-25,.3,110);
  lens.layers.set(2);
  const center=new T.Vector3(0,0,-3);
  lens.position.copy(center).addScaledVector(dir,52);lens.lookAt(center);
  const depth=new T.MeshBasicMaterial({side:T.DoubleSide,colorWrite:false});
  function update(){
   try{
    renderer.setRenderTarget(rt);
    scene.overrideMaterial=depth;
    renderer.render(scene,lens);
  }finally{
    scene.overrideMaterial=null;renderer.setRenderTarget(null);
   }
  }
  lens.updateMatrixWorld();
  const matrix=new T.Matrix4().set(.5,0,0,.5,0,.5,0,.5,0,0,.5,.5,0,0,0,1)
    .multiply(lens.projectionMatrix).multiply(lens.matrixWorldInverse);
  return {map:rt.depthTexture,matrix,update};
}

export async function engine({canvas,w,h,low=false,capture=false,hdrCanvas}){
  const renderer=new T.WebGLRenderer({canvas,antialias:false,powerPreference:'high-performance',preserveDrawingBuffer:capture});
  renderer.setSize(w,h,false);
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(54,w/h,.045,475);
  camera.position.set(0,1.65,9);camera.rotation.set(.013,Math.atan2(3,16),0,'YXZ');
  const sun=new T.Vector3(.58,.62,-.53).normalize();
  const key=new T.DirectionalLight(0xffe2b8,3.1);
  key.position.copy(sun);scene.add(key,new T.HemisphereLight(0xfff6ee,0x8994ac,1.55));
  const surfaces=surfaceData(),data=world();
  data.tris.push(...await scatter(data.colliders));
  const U={...await surfaces,sunDir:{value:sun},clockTime:{value:0},sunDepth:{value:null},
    sunClip:{value:null},mirrorImage:{value:null},mirrorClip:{value:new T.Matrix4()},reflecting:{value:0}};
  const batches=makeWorld(scene,data,U);
  sun.shadow=sunlight(renderer,scene,sun);
  U.sunDepth.value=sun.shadow.map;U.sunClip.value=sun.shadow.matrix;
  makeEnvironment(scene,U);
  const post=makePost(renderer,camera,{low});
  const hdr=hdrCanvas&&post.hdr?await (await import('./hdr.mjs')).createHDR(hdrCanvas,w,h):null;
  const reflected=new T.PerspectiveCamera(),dir=new T.Vector3();
  const span=low?320:640;
  const mirror=new T.WebGLRenderTarget(span,Math.round(span*h/w),{type:post.hdr?T.HalfFloatType:T.UnsignedByteType});
  function resize(width,height){
    w=width;h=height;
    camera.aspect=w/h;camera.updateProjectionMatrix();renderer.setSize(w,h,false);
    mirror.setSize(span,Math.round(span*h/w));post.resize(w,h);hdr?.resize(w,h);
  }
  renderer.info.autoReset=false;
  function render(dt){
    renderer.info.reset();
    U.clockTime.value+=dt;
    sun.shadow.update();
    reflected.copy(camera,false);
    reflected.layers.set(0);
    reflected.position.y*=-1;
    reflected.up.copy(camera.up).applyQuaternion(camera.quaternion);
    reflected.up.y*=-1;
    camera.getWorldDirection(dir);dir.y*=-1;
    reflected.lookAt(dir.add(reflected.position));reflected.updateMatrixWorld(true);
    U.mirrorClip.value.multiplyMatrices(reflected.projectionMatrix,reflected.matrixWorldInverse);
    U.reflecting.value=1;U.mirrorImage.value=null;
    renderer.setRenderTarget(mirror);
    try{renderer.render(scene,reflected)}
    finally{
      renderer.setRenderTarget(null);U.reflecting.value=0;U.mirrorImage.value=mirror.texture;
    }
    post.render(scene,dt,sun);
    hdr?.present(renderer,post.hdrTarget);
  }
  return {scene,camera,renderer,render,resize,post,colliders:data.colliders,stats:{...batches,triangles:data.tris.length,three:T.REVISION,linearHDR:post.hdr,displayHDR:!!hdr}};
}
