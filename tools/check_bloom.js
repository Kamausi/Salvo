// Test-only input to the shipped post chain. One damaged scene texel must
// never turn the five-level bloom footprint opaque over a player's view.
() => {
  if(!POST.on()||POST.target()?.texture.type!==THREE.HalfFloatType)
    throw Error("Bloom containment check requires a WebGL2 HDR tier");
  const gl=renderer.getContext(),W=gl.drawingBufferWidth,H=gl.drawingBufferHeight;
  const test=new THREE.Scene(),camera=new THREE.OrthographicCamera(-1,1,1,-1,0,1);
  const surface=new THREE.PlaneGeometry(2,2);
  const material=new THREE.ShaderMaterial({
    uniforms:{origin:{value:new THREE.Vector2(W>>1,H>>1)}},
    vertexShader:'void main(){gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader:`
      uniform vec2 origin;
      void main(){
        vec2 p=floor(gl_FragCoord.xy)-origin;
        gl_FragColor=vec4(.25,.28,.30,1.);
        if(p.y==0. && p.x==0.)gl_FragColor=vec4(uintBitsToFloat(0x7fc00000u));
        if(p.y==0. && p.x==8.)gl_FragColor=vec4(uintBitsToFloat(0x7f800000u));
      }`,
    depthTest:false,depthWrite:false,toneMapped:false,blending:THREE.NoBlending
  });
  const quad=new THREE.Mesh(surface,material);
  quad.frustumCulled=false;test.add(quad);
  const bytes=new Uint8Array(W*H*4);
  let invalid=0;
  try{
    POST.begin();
    renderer.render(test,camera);
    POST.end(0);
    gl.readPixels(0,0,W,H,gl.RGBA,gl.UNSIGNED_BYTE,bytes);
    if(gl.getError())throw Error("Could not read post chain");
    for(let i=0;i<bytes.length;i+=4)
      if(bytes[i]<60||bytes[i+1]<60||bytes[i+2]<60||bytes[i]>235)invalid++;
    if(invalid)throw Error("Invalid HDR samples reached "+invalid+" output pixels");
    return {width:W,height:H,invalid};
  }finally{
    POST.restore();
    material.dispose();surface.dispose();
  }
}
