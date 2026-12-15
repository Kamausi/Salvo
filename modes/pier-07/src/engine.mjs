import * as T from '../vendor/three.module.min.js';
import {tide} from './water.mjs';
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
   const target=renderer.getRenderTarget(),override=scene.overrideMaterial;
   try{
    renderer.setRenderTarget(rt);
    scene.overrideMaterial=depth;
    renderer.render(scene,lens);
  }finally{
    scene.overrideMaterial=override;renderer.setRenderTarget(target);
   }
  }
  lens.updateMatrixWorld();
  const matrix=new T.Matrix4().set(.5,0,0,.5,0,.5,0,.5,0,0,.5,.5,0,0,0,1)
    .multiply(lens.projectionMatrix).multiply(lens.matrixWorldInverse);
  return {map:rt.depthTexture,matrix,update,dispose(){depth.dispose();rt.dispose();}};
}

// Geometry, light, reflections and grading are shared. The caller owns the
// renderer, controls, actors, target canvas and the group's scene objects.
export function waterfront({renderer,scene,group=scene,camera,sun,w,h,low=false,data,surfaces}){
  const U={...surfaces,sunDir:{value:sun},clockTime:{value:0},sunDepth:{value:null},
    waterMirror:{value:null},waterClip:{value:new T.Matrix4()},
    sunClip:{value:null},mirrorImage:{value:null},mirrorClip:{value:new T.Matrix4()},reflecting:{value:0}};
  const batches=makeWorld(group,data,U);
  sun.shadow=sunlight(renderer,scene,sun);
  U.sunDepth.value=sun.shadow.map;U.sunClip.value=sun.shadow.matrix;
  const sea=makeEnvironment(group,U,data.tris);
  const post=makePost(renderer,camera,{low});
  const reflected=new T.PerspectiveCamera(),dir=new T.Vector3();
  const span=low?320:640;
  const mirror=new T.WebGLRenderTarget(span,Math.round(span*h/w),{type:post.hdr?T.HalfFloatType:T.UnsignedByteType});
  const waterMirror=mirror.clone();
  const mat=new T.Matrix4(),waterFrustum=new T.Frustum();
  const waterBounds=new T.Box3(new T.Vector3(-95,tide-.17,-152),new T.Vector3(95,tide+.17,-18.7));
  function resize(width,height){
    w=width;h=height;
    mirror.setSize(span,Math.round(span*h/w));waterMirror.setSize(mirror.width,mirror.height);post.resize(w,h);
  }
  function planar(target,height,plane,matrix){
    reflected.copy(camera,false);
    reflected.layers.set(plane===1?0:3);
    reflected.position.y=2*height-camera.position.y;
    reflected.up.copy(camera.up).applyQuaternion(camera.quaternion);
    reflected.up.y*=-1;
    camera.getWorldDirection(dir);dir.y*=-1;
    reflected.lookAt(dir.add(reflected.position));
    reflected.updateMatrixWorld(true);
    matrix.multiplyMatrices(reflected.projectionMatrix,reflected.matrixWorldInverse);
    U.reflecting.value=plane;
    renderer.setRenderTarget(target);
    renderer.render(scene,reflected);
  }
  function render(dt){
    const target=renderer.getRenderTarget();
    U.clockTime.value+=dt;
    sun.shadow.update();
    camera.updateMatrixWorld(true);
    waterFrustum.setFromProjectionMatrix(mat.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
    const seaVisible=waterFrustum.intersectsBox(waterBounds);
    U.mirrorImage.value=null;U.waterMirror.value=null;
    sea.visible=false;
    try{
      planar(mirror,0,1,U.mirrorClip.value);
      if(seaVisible)planar(waterMirror,tide,2,U.waterClip.value);
    }finally{
      renderer.setRenderTarget(target);
      U.reflecting.value=0;U.mirrorImage.value=mirror.texture;
      U.waterMirror.value=waterMirror.texture;sea.visible=seaVisible;
    }
    post.render(scene,dt,sun);
  }
  function reset(){post.reset();U.clockTime.value=0;}
  function dispose(){
    post.dispose();mirror.dispose();waterMirror.dispose();sun.shadow.dispose();
    U.weather.value.dispose();
    sea.material.uniforms.shore.value.dispose();
  }
  const stats={...batches,triangles:data.tris.length,three:T.REVISION,linearHDR:post.hdr};
  return {render,resize,reset,dispose,post,stats};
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
  const pass=waterfront({renderer,scene,camera,sun,w,h,low,data,surfaces:await surfaces});
  const {post}=pass;
  const hdr=hdrCanvas&&post.hdr?await (await import('./hdr.mjs')).createHDR(hdrCanvas,w,h):null;
  function resize(width,height){
    camera.aspect=width/height;camera.updateProjectionMatrix();renderer.setSize(width,height,false);
    pass.resize(width,height);hdr?.resize(width,height);
  }
  renderer.info.autoReset=false;
  function render(dt){
    renderer.info.reset();
    pass.render(dt);
    hdr?.present(renderer,post.hdrTarget);
  }
  return {scene,camera,renderer,render,resize,post,colliders:data.colliders,stats:{...pass.stats,displayHDR:!!hdr}};
}
