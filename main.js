import {setup} from './gpu.js'
const $=q=>document.querySelector(q)
const words={
 ja:'除夜の鐘と大鈴|梵鐘|大鈴|演奏|停止|強さ|揺らぎ|音量|108連打|最速 1.284秒|時間（秒）|開始|楽器をタップして一打|長押しで説明を表示|連打のばらつきを調整|Space で演奏・停止|音声を開始できません。再度タップしてください',
 en:'New Year Bells|Temple bell|Shrine bell|Play|Stop|Force|Variation|Volume|108 strikes|Fastest 1.284 s|Seconds|Start|Tap the instrument once to ring|Hold for a hint|Adjust the variation between strikes|Space to play or stop|Audio unavailable. Tap again.',
 zh:'除夕钟与大铃|梵钟|大铃|演奏|停止|力度|变化|音量|连敲108次|最快 1.284 秒|时间（秒）|开始|点击乐器敲一次|长按查看说明|调整每次敲击的差异|空格键演奏或停止|无法启动音频，请重试',
 ko:'제야의 종과 큰 방울|범종|큰 방울|연주|정지|세기|변화|음량|108회 타종|최단 1.284초|시간(초)|시작|악기를 눌러 한 번 연주|길게 눌러 설명 보기|연주 간의 변화 조절|스페이스로 연주 및 정지|오디오를 다시 시작하세요'
}
let name='kane',playing=false,seq=false,state=new Float32Array(7),draw,t,ctx,ready,node,gain
const lang=$('#lang'),stage=$('#stage'),dialog=$('dialog'),count=$('output')
const profiles={kane:[58,32],suzu:[60,80]}
function labels(){
 document.documentElement.lang=lang.value
 t=words[lang.value].split('|')
 document.title=$('h1').textContent=t[0]
 $('h2').textContent=t[name==='kane'?1:2]
 for(const [i,id] of ['kane','suzu','play','force','variation','level','settings','fast','seconds','run','guide'].entries()){
   const el=$('#'+id)
   const title=t[[1,2,playing?4:3,5,6,7,8,9,10,11,12][i]]
   if(el.tagName==='INPUT')el.previousElementSibling.textContent=title
   else el.textContent=title
   el.dataset.tip=id==='variation'?t[14]:id==='play'?t[15]:id==='settings'?'Shift + Space · 1.284 – 3600 s':title
 }
 $('h3').textContent=t[8]
 stage.dataset.tip=t[12]
 stage.setAttribute('aria-label',t[12])
 for(const id of ['kane','suzu'])$('#'+id).setAttribute('aria-pressed',id===name)
 $('#settings').hidden=name!=='kane'
}
lang.onchange=labels
function paint(){
 if(draw)draw(name,state).catch(e=>{console.error(e);draw=null;fallback()})
}
function fallback(){
 const img=new Image()
 img.src=name+'-still.png'
 img.onload=()=>{if(img.src.endsWith(name+"-still.png"))stage.style.backgroundImage='url('+img.src+')'}
}
labels()
setup($('canvas')).then(fn=>{draw=fn;paint()}).catch(e=>{console.error(e);fallback()})
const wasm=fetch('audio.wasm').then(r=>r.arrayBuffer()).then(WebAssembly.compile)
function send(action,duration=0){
 node.port.postMessage([action,duration,$('#force').value/100,$('#variation').value/100])
}
async function audio(action,duration){
 ctx??=new AudioContext({latencyHint:'interactive'})
 try{
   await ctx.resume()
   ready??=Promise.all([ctx.audioWorklet.addModule('worklet.js'),wasm]).then(([,module])=>{
     node=new AudioWorkletNode(ctx,'bells',{numberOfInputs:0,outputChannelCount:[2],processorOptions:{module}})
     gain=ctx.createGain()
     gain.gain.value=$('#level').value/100
     node.connect(gain).connect(ctx.destination)
     if(name==='suzu')send(3)
     node.port.onmessage=({data})=>{
       if(data.some((x,i)=>x!==state[i])){
         state=data
         paint()
       }
       if(seq){
         count.value=data[6]+' / 108'
         if(data[6]===108){playing=seq=false;labels()}
       }
     }
   })
   await ready
   send(action,duration)
   seq=action===2
   playing=action===1||seq
   count.value=''
   labels()
   $('[role=alert]').textContent=''
 }catch(e){ready=null;console.error(e);$('[role=alert]').textContent=t[16]}
}
for(const id of ['kane','suzu'])$('#'+id).onclick=()=>{
 if(name===id)return
 name=id
 if(node)send(3)
 playing=seq=false
 count.value=''
 state.fill(0)
 stage.style.backgroundImage='url('+name+'-garden.png)'
 if(!draw)fallback()
 ;[$('#force').value,$('#variation').value]=profiles[name]
 labels()
 paint()
}
for(const id of ['force','variation'])$('#'+id).oninput=()=>{
 profiles[name]=[+$('#force').value,+$('#variation').value]
 if(node)send(0)
}
$('#level').oninput=e=>gain?.gain.setTargetAtTime(e.target.value/100,ctx.currentTime,.01)
stage.onclick=()=>audio(4)
$('#play').onclick=()=>audio(playing?-1:1)
$('#settings').onclick=()=>dialog.showModal()
$('#fast').onchange=e=>$('#seconds').disabled=e.target.checked
$('#run').onclick=()=>{
 if(!$('#seconds').reportValidity())return
 dialog.close()
 audio(2,$('#fast').checked?1.284:+$('#seconds').value)
}
document.onkeydown=e=>{
 if(e.repeat||dialog.open||e.target.matches('input,select'))return
 if(e.code==='KeyL'){lang.selectedIndex=(lang.selectedIndex+1)%4;labels()}
 if(e.code==='Space'){
   e.preventDefault()
   if(e.shiftKey&&name==='kane')dialog.showModal()
   else $('#play').click()
 }
}
let timer
function clear(){clearTimeout(timer);$('#tip').textContent=''}
for(const el of document.querySelectorAll('[data-tip]')){
 const hint=()=>{clear();timer=setTimeout(()=>$('#tip').textContent=el.dataset.tip,1000)}
 el.onpointerenter=hint
 el.onpointerdown=hint
 el.onpointerleave=el.onpointerup=el.onpointercancel=clear
}
