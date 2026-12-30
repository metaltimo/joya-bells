export async function setup(canvas){
 const adapter=await navigator.gpu.requestAdapter()
 const device=await adapter.requestDevice()
 const context=canvas.getContext('webgpu'),format=navigator.gpu.getPreferredCanvasFormat()
 context.configure({device,format,alphaMode:'premultiplied'})
 const depth=device.createTexture({size:[canvas.width,canvas.height],format:'depth24plus',usage:GPUTextureUsage.RENDER_ATTACHMENT}).createView()
 const buffer=(bytes,usage)=>{
   const b=device.createBuffer({size:(bytes.byteLength+3)&~3,usage,mappedAtCreation:true})
   new Uint8Array(b.getMappedRange()).set(new Uint8Array(bytes))
   b.unmap()
   return b
 }
 const motion=device.createBuffer({size:32,usage:GPUBufferUsage.UNIFORM|GPUBufferUsage.COPY_DST})
 const module=device.createShaderModule({code:await (await fetch('scene.wgsl')).text()})
 const pipeline=await device.createRenderPipelineAsync({layout:'auto',vertex:{module,entryPoint:'vs',buffers:[{arrayStride:48,attributes:[0,1,2].map(i=>({shaderLocation:i,offset:i*16,format:'float32x4'}))}]},fragment:{module,entryPoint:'fs',targets:[{format}]},depthStencil:{format:'depth24plus',depthWriteEnabled:true,depthCompare:'less'}})
 const models={}
 return async (name,state)=>{
   if(!models[name])models[name]=Promise.all(['.vertices','.indices','-materials.png'].map(async ext=>{
     const r=await fetch(name+ext)
     if(!r.ok)throw Error(name+ext)
     return ext.endsWith('png')?createImageBitmap(await r.blob()):r.arrayBuffer()
   })).then(([v,i,img])=>{
     const tex=device.createTexture({size:[img.width,img.height],format:'rgba8unorm',usage:GPUTextureUsage.TEXTURE_BINDING|GPUTextureUsage.COPY_DST|GPUTextureUsage.RENDER_ATTACHMENT})
     device.queue.copyExternalImageToTexture({source:img},{texture:tex},[img.width,img.height])
     const group=device.createBindGroup({layout:pipeline.getBindGroupLayout(0),entries:[{binding:0,resource:{buffer:motion}},{binding:1,resource:tex.createView()},{binding:2,resource:device.createSampler({minFilter:'linear',magFilter:'linear'})}]})
     return {group,v:buffer(v,GPUBufferUsage.VERTEX),i:buffer(i,GPUBufferUsage.INDEX),count:i.byteLength/2}
   })
   const model=await models[name]
   device.queue.writeBuffer(motion,0,new Float32Array([...state.slice(0,6),+(name==='suzu'),0]))
   const encoder=device.createCommandEncoder()
   const pass=encoder.beginRenderPass({colorAttachments:[{view:context.getCurrentTexture().createView(),loadOp:'clear',storeOp:'store',clearValue:[0,0,0,0]}],depthStencilAttachment:{view:depth,depthClearValue:1,depthLoadOp:'clear',depthStoreOp:'discard'}})
   pass.setPipeline(pipeline)
   pass.setBindGroup(0,model.group)
   pass.setVertexBuffer(0,model.v)
   pass.setIndexBuffer(model.i,'uint16')
   pass.drawIndexed(model.count)
   pass.end()
   device.queue.submit([encoder.finish()])
 }
}
