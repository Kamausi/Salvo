// Offline review only. Work from the exact GLSL strings linked by this
// renderer, including all Three.js prefixes, defines and expanded chunks.
// Leave the current program, bindings, draw counts and scene untouched.
(renderer) => {
  const gl=renderer.getContext();
  const order=(a,b)=>a.name.localeCompare(b.name,'en');
  function reflect(program){
    if(!gl.getProgramParameter(program,gl.LINK_STATUS))
      throw Error('Link failed: '+gl.getProgramInfoLog(program));
    const attributes=[],uniforms=[];
    for(let i=0;i<gl.getProgramParameter(program,gl.ACTIVE_ATTRIBUTES);i++){
      const {name,type,size}=gl.getActiveAttrib(program,i);
      attributes.push({name,type,size,location:gl.getAttribLocation(program,name)});
    }
    for(let i=0;i<gl.getProgramParameter(program,gl.ACTIVE_UNIFORMS);i++){
      const {name,type,size}=gl.getActiveUniform(program,i);
      uniforms.push({name,type,size});
    }
    return {attributes:attributes.sort(order),uniforms:uniforms.sort(order)};
  }
  const programs=renderer.info.programs.map(({program,name,type})=>{
    const initial=reflect(program);
    const copy=gl.createProgram(), sources={};
    try{
      for(const stage of gl.getAttachedShaders(program)){
        const kind=gl.getShaderParameter(stage,gl.SHADER_TYPE);
        const text=gl.getShaderSource(stage);
        if(!text)throw Error('Missing shader source for '+name);
        sources[kind===gl.VERTEX_SHADER?'vertex':'fragment']=text;
        const shader=gl.createShader(kind);
        try{
          gl.shaderSource(shader,text);
          gl.compileShader(shader);
          if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS))
            throw Error(name+': '+gl.getShaderInfoLog(shader));
          gl.attachShader(copy,shader);
        }finally{
          gl.deleteShader(shader);
        }
      }
      for(const a of initial.attributes)
        if(a.location>=0 && !a.name.startsWith('gl_'))
          gl.bindAttribLocation(copy,a.location,a.name);
      gl.linkProgram(copy);
      if(JSON.stringify(reflect(copy))!==JSON.stringify(initial))
        throw Error('Program interface changed for '+name);
      return {name,type,...initial,...sources};
    }finally{
      gl.deleteProgram(copy);
    }
  });
  if(!programs.length || gl.getError()!==gl.NO_ERROR || gl.isContextLost())
    throw Error('WebGL program inspection failed');
  return {three:THREE.REVISION,glsl:gl.getParameter(gl.SHADING_LANGUAGE_VERSION),programs};
}
