// Synthesised effects keep the game self-contained and playable offline.
let audioCtx,master,noiseBuffer,muted=false
const speaker=$('#sound')
// On iOS use one native media player, unlocked by a real tap. Reuse it for
// gesture-driven shots, which do not count as user activation in Safari.
const ios=/iPad|iPhone|iPod/.test(navigator.userAgent)||
 (navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1)
const player=ios?document.createElement('audio'):null
let mediaReady=false,pendingPlay=false,playId=0,priorityUntil=0
const clips=new Map()
function waveClip(name){
 if(clips.has(name))return clips.get(name)
 const rate=24000,samples=new Float32Array(rate)
 let length=0
 scoreEffect(name,(type,from,to,duration,gain,delay=0,attack=.005)=>{
  const first=Math.round(delay*rate),count=Math.round(duration*rate)
  length=Math.max(length,first+count)
  let phase=0,low=0
  for(let i=0;i<count;i++){
   const t=i/rate,f=from*Math.pow(to/from,t/duration)
   phase+=2*Math.PI*f/rate
   const env=t<attack?t/attack:Math.exp(-6*(t-attack)/(duration-attack))
   let s=Math.sin(phase)
   if(type==='triangle')s=2/Math.PI*Math.asin(s)
   if(type==='noise'){
    low+=(Math.random()*2-1-low)*Math.min(1,5*f/rate)
    s=low
   }
   samples[first+i]+=s*gain*env
  }
 })
 const bytes=new ArrayBuffer(44+length*2),wav=new DataView(bytes)
 function tag(start,value){for(let i=0;i<value.length;i++)wav.setUint8(start+i,value.charCodeAt(i))}
 tag(0,'RIFF');wav.setUint32(4,bytes.byteLength-8,true);tag(8,'WAVEfmt ')
 wav.setUint32(16,16,true);wav.setUint16(20,1,true);wav.setUint16(22,1,true)
 wav.setUint32(24,rate,true);wav.setUint32(28,rate*2,true)
 wav.setUint16(32,2,true);wav.setUint16(34,16,true);tag(36,'data')
 wav.setUint32(40,length*2,true)
 for(let i=0;i<length;i++)wav.setInt16(44+i*2,Math.tanh(samples[i]*2.6)*30000,true)
 const url=URL.createObjectURL(new Blob([bytes],{type:'audio/wav'}))
 clips.set(name,url)
 return url
}
function mediaMode(type){
 try{if(navigator.audioSession)navigator.audioSession.type=type}catch{}
}
function playClip(name){
 if(muted||document.hidden||!game||selfie)return
 if(name==='bounce'&&performance.now()<priorityUntil)return
 if(name==='win'||name==='miss')priorityUntil=performance.now()+740
 const id=++playId
 pendingPlay=true
 function blocked(error){
  if(id!==playId||muted)return
  pendingPlay=mediaReady=false;soundLabel()
  notify(error?.name==='NotAllowedError'?'Safari приостановил звук. Нажмите на динамик.':'Не удалось воспроизвести звук. Нажмите на динамик.')
 }
 try{
  player.src=waveClip(name)
  player.play().then(()=>{
   if(id!==playId)return
   pendingPlay=false;mediaReady=true;soundLabel()
  }).catch(blocked)
 }catch(error){blocked(error)}
}
if(player){
 player.preload='auto'
 document.body.append(player)
 player.src=waveClip('on')
}
function soundRunning(){
 if(player)return !muted&&mediaReady
 return !muted&&audioCtx?.state==='running'
}
function soundLabel(){
 const on=soundRunning()
 speaker.title=on?'Выключить звук':'Включить звук'
 speaker.setAttribute('aria-label',speaker.title)
 speaker.innerHTML=icon('M3 9h4l5-5v16l-5-5H3Z '+(!on?'M16 9l6 6m0-6-6 6':'M16 8q4 4 0 8M19 5q7 7 0 14'))
}
function unlockSound(){
 if(!game||muted||document.hidden)return
 if(player){
  if(!mediaReady&&!pendingPlay)playClip('on')
  return
 }
 try{
  if(!audioCtx||audioCtx.state==='closed'){
   audioCtx=new (window.AudioContext||window.webkitAudioContext)()
   audioCtx.onstatechange=soundLabel
   master=audioCtx.createGain();master.gain.value=.65;master.connect(audioCtx.destination)
   noiseBuffer=audioCtx.createBuffer(1,audioCtx.sampleRate,audioCtx.sampleRate)
   const data=noiseBuffer.getChannelData(0)
   for(let i=0;i<data.length;i++)data[i]=Math.random()*2-1
   // Start the output inside the trusted gesture, before camera permission prompts.
   const prime=audioCtx.createBufferSource()
   prime.buffer=audioCtx.createBuffer(1,1,audioCtx.sampleRate)
   prime.connect(master);prime.start()
  }
  if(audioCtx.state!=='running')audioCtx.resume().catch(soundLabel)
  soundLabel()
 }catch{soundLabel()}
}
function resumeSound(){
 if(audioCtx&&!soundRunning())unlockSound()
}
function audioGesture(e){
 if(speaker.contains(e.target)||soundRunning())return
 if(player&&!(e.target===canvas||cam.contains(e.target)))return
 unlockSound()
}
// On touch screens activation is granted on release, unlike a mouse press.
for(const event of ['pointerup','touchend','click','keydown']){
 document.addEventListener(event,audioGesture,{capture:true,passive:true})
}
document.addEventListener('pointerdown',e=>{if(e.pointerType==='mouse')audioGesture(e)},true)
document.addEventListener('visibilitychange',resumeSound)
window.addEventListener('pageshow',resumeSound)
window.addEventListener('focus',resumeSound)
speaker.onclick=()=>{
 if(player){
  muted=mediaReady||pendingPlay
  if(muted){
   playId++;mediaReady=pendingPlay=false;player.pause();mediaMode('auto')
  }else{
   mediaMode('playback')
   playClip('on')
  }
  soundLabel()
  return
 }
 muted=soundRunning()
 if(!muted)unlockSound()
 if(master)master.gain.setTargetAtTime(muted?0:.65,audioCtx.currentTime,.008)
 soundLabel()
 if(muted)return
 if(!audioCtx)return notify('Браузер не поддерживает игровой звук')
 const ac=audioCtx
 ac.resume().then(()=>{
  if(soundRunning()&&game)effect('on')
 }).catch(soundLabel)
 setTimeout(()=>{
  if(!muted&&!soundRunning()&&game)notify('Звук приостановлен. Коснитесь динамика ещё раз.')
 },1000)
}
soundLabel()
function effect(name,volume=1){
 if(player){
  if(mediaReady||pendingPlay)playClip(name)
  return
 }
 if(!audioCtx||muted||!master||document.hidden)return
 if(!soundRunning()){resumeSound();return}
 const ac=audioCtx
 function note(type,from,to,duration,gain,delay=0,attack=.005){
  const start=ac.currentTime+delay,end=start+duration
  const envelope=ac.createGain(),noise=type==='noise'
  const source=noise?ac.createBufferSource():ac.createOscillator()
  let pitch
  if(noise){
   source.buffer=noiseBuffer
   const filter=ac.createBiquadFilter();filter.type='bandpass';filter.Q.value=.85
   source.connect(filter);filter.connect(envelope);pitch=filter.frequency
  }else{source.type=type;source.connect(envelope);pitch=source.frequency}
  pitch.setValueAtTime(from,start);pitch.exponentialRampToValueAtTime(to,end)
  envelope.gain.setValueAtTime(0,start);envelope.gain.linearRampToValueAtTime(gain*volume,start+attack)
  envelope.gain.exponentialRampToValueAtTime(.0001,end)
  envelope.connect(master);source.start(start);source.stop(end+.01)
 }
 scoreEffect(name,note)
}
function scoreEffect(name,note){
 const chime=(tones,delay)=>tones.forEach((f,i)=>note('sine',f,f,.39,.21,delay+i*.08))
 switch(name){
  case 'on':chime([659,880],.02);break
  case 'throw':note('noise',360,2400,.38,.32,0,.098);note('sine',140,56,.1,.14);break
  case 'rim':note('noise',3200,900,.12,.22);note('sine',710,688,.42,.14);note('sine',1255,1247,.27,.085);break
  case 'board':note('noise',1200,130,.18,.38);note('triangle',224,102,.23,.28);break
  case 'bounce':note('sine',173,59,.22,.52);note('noise',780,220,.11,.24);break
  case 'win':note('noise',5100,1100,.4,.37,0,.065);chime([523,659,784,1047],.1);break
  case 'miss':note('triangle',294,245,.23,.21,.11);note('triangle',220,131,.44,.22,.3);break
  case 'level':chime([440,659,880],0);break
  case 'end':chime([392,523,659,784,659,1047],0);break
 }
}
const quips=[
 ['Бросаешь как моя собака!','Кольцо выдохнуло!','Пас спутнику?','Где-то упал кокос…','Трибуны поймали!','Почти! В соседнем дворе.'],
 ['Классный бросок!','Снайпер!','Вот это рука!','Сетка в восторге!','Как по учебнику!','Кольцо просит автограф!']
]
const nextQuip=[0,0]
function cheer(hit){
 const i=Number(hit),list=quips[i],el=$('#quip')
 el.textContent=list[nextQuip[i]++%list.length]
 el.className=hit?'win':'miss'
 el.hidden=false
 effect(hit?'win':'miss')
}
const stages=[
 {title:'Разминка',radius:2.06,speed:0,range:0},
 {title:'В движении',radius:2.06,speed:.95,range:2.9},
 {title:'Узкое кольцо',radius:1.82,speed:1.12,range:3.25},
 {title:'Финал',radius:1.72,speed:1.42,range:3.6}
]
let stage=-1,phase=0
function beginStage(){
 const n=Math.min(3,Math.floor(scores.length/3))
 if(stage!==n){
  stage=n;phase=0
  $('#level').textContent='Уровень '+(n+1)+' · '+stages[n].title
  if(n>0)effect('level')
 }
 $('#quip').hidden=true
 if(hoop.z)moveHoop(0)
}
function moveHoop(dt){
 const level=stages[stage]
 phase+=dt*level.speed
 const amplitude=Math.min(level.range*R,(W*.47-1.65*R)*2.9)
 hoop.worldX=W/2+amplitude*Math.sin(phase)
 hoop.speedX=level.speed*amplitude*Math.cos(phase)
 hoop.x=project(hoop.worldX,hoop.height,hoop.z).x
 hoop.r=level.radius*R/2.9
}
