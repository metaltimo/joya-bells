class Bells extends AudioWorkletProcessor {
 constructor(o){
   super()
   this.api=new WebAssembly.Instance(o.processorOptions.module).exports
   this.api._initialize()
   this.data=new Float32Array(this.api.memory.buffer,this.api.init(sampleRate),263)
   this.frames=0
   this.port.onmessage=e=>this.api.control(...e.data)
 }
 process(_,outputs){
   const [l,r]=outputs[0]
   for(let i=0;i<l.length;i+=128){
     const n=Math.min(128,l.length-i)
     this.api.block(n)
     for(let j=0;j<n;j++){
       l[i+j]=Math.tanh(this.data[j]*.68)
       r[i+j]=Math.tanh(this.data[j+128]*.68)
     }
   }
   if(++this.frames%12===0)this.port.postMessage(this.data.slice(256))
   return true
 }
}
registerProcessor('bells',Bells)
