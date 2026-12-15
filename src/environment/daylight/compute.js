// Old Town skylight runs on changes to the roof state. It owns a compute
// device only. The game renders through its existing WebGL context.
async function vellaraLightGPU(gpu,code){
  const adapter=await gpu?.requestAdapter({powerPreference:"low-power"});
  if(!adapter)throw Error("Skylight GPU unavailable");
  const device=await adapter.requestDevice();
  const pending=new Set();
  let failure,pipeline;
  function stop(reason){
    if(failure)return;
    failure=reason;
    for(const cancel of pending)cancel(reason);
    pending.clear();
  }
  device.lost.then(info=>stop(Error("Skylight device lost: "+info.message)));
  function dispose(){
    if(failure)return;
    stop(Error("Skylight device disposed"));
    device.destroy();
  }

  // Invalid GPU commands can return buffers full of zeroes. Capture those
  // errors so the caller can recompute on CPU. Pop all scopes before the
  // first yield to keep concurrent dispatches independent.
  async function checked(start){
    if(failure)throw failure;
    const scopes=["validation","out-of-memory","internal"];
    for(const kind of scopes)device.pushErrorScope(kind);
    let work;
    try{work=start();}catch(error){work=Promise.reject(error);}
    const result=Promise.all([work,...scopes.map(()=>device.popErrorScope())]);
    let cancel;
    const stopped=new Promise((_,reject)=>{cancel=reject;});
    pending.add(cancel);
    try{
      const [value,...errors]=await Promise.race([result,stopped]);
      if(failure)throw failure;
      const error=errors.find(Boolean);
      if(error)throw Error("Skylight compute: "+error.message);
      return value;
    }finally{pending.delete(cancel);}
  }
  try{
    pipeline=await checked(()=>device.createComputePipelineAsync({
      layout:"auto",compute:{module:device.createShaderModule({code}),entryPoint:"main"}
    }));
  }catch(error){dispose();throw error;}

  function records(data,max){
    if(!(data instanceof Uint32Array))throw TypeError("Expected Uint32Array skylight records");
    if(data.length%8||data.length>max*8)throw RangeError("Invalid skylight record count");
    return data.length/8;
  }
  async function run(points,rects){
    if(failure)throw failure;
    const count=records(points,22000),plates=records(rects,1024);
    if(!count||!plates)return new Uint32Array(count);
    // WGSL derives arrayLength from the bound range. Allocate exactly the
    // submitted spans, including when a caller passes a smaller subarray.
    const U=GPUBufferUsage,buffers=[],bytes=count*4;
    function allocate(size,usage){
      const buffer=device.createBuffer({size,usage});
      buffers.push(buffer);
      return buffer;
    }
    try{
      return await checked(async()=>{
        const input=[points,rects].map(data=>{
          const buffer=allocate(data.byteLength,U.STORAGE|U.COPY_DST);
          device.queue.writeBuffer(buffer,0,data);
          return buffer;
        });
        const output=allocate(bytes,U.STORAGE|U.COPY_SRC);
        const read=allocate(bytes,U.COPY_DST|U.MAP_READ);
        const group=device.createBindGroup({
          layout:pipeline.getBindGroupLayout(0),
          entries:[...input,output].map((buffer,binding)=>({binding,resource:{buffer}}))
        });
        const encoder=device.createCommandEncoder(),pass=encoder.beginComputePass();
        pass.setPipeline(pipeline);
        pass.setBindGroup(0,group);
        pass.dispatchWorkgroups(Math.ceil(count/64));
        pass.end();
        encoder.copyBufferToBuffer(output,0,read,0,bytes);
        device.queue.submit([encoder.finish()]);
        await read.mapAsync(GPUMapMode.READ);
        try{return new Uint32Array(read.getMappedRange()).slice();}
        finally{read.unmap();}
      });
    }finally{for(const buffer of buffers)buffer.destroy();}
  }
  return {run,dispose};
}
