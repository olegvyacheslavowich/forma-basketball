const $=s=>document.querySelector(s), T=THREE, main=$('main'),canvas=$('#stage'),video=$('video'),color=$('#color input')
const icon=p=>'<svg viewBox="0 0 24 24"><path d="'+p+'"/></svg>'
let game=true
const clean=$('#clean')
let tapStart,lastTap,selfieOnly=false,selfie=false
function cleanView(enabled){
 selfie=enabled
 clean.checked=enabled
 document.body.classList.toggle('clean',enabled)
 tapStart=lastTap=null
}
cleanView(false)
clean.onchange=()=>{
 if(!clean.checked)return leaveSelfie()
 if(!stream)return startCamera(true)
 enterSelfie()
}
function enterSelfie(){
 release();points.clear()
 if(game&&ball.state==='held')resetBall()
 ctx.clearRect(0,0,W,H)
 cleanView(true)
}
function leaveSelfie(){
 if(!selfie)return
 cleanView(false)
 if(selfieOnly)stop()
 else if(stream)track(++session)
 resumeSound()
}
document.addEventListener('keydown',e=>{
 if(selfie&&e.key==='Escape')leaveSelfie()
})
document.addEventListener('fullscreenchange',()=>{
 if(!document.fullscreenElement&&selfie)leaveSelfie()
})
video.addEventListener('pointerdown',e=>{
 tapStart=selfie&&e.isPrimary?e:null
},true)
video.addEventListener('pointerup',e=>{
 if(!tapStart||tapStart.pointerId!==e.pointerId)return
 const start=tapStart
 tapStart=null
 if(e.timeStamp-start.timeStamp>320||dist(e,start)>14){lastTap=null;return}
 if(lastTap&&e.timeStamp-lastTap.timeStamp<420&&dist(e,lastTap)<42)leaveSelfie()
 else lastTap=e
},true)
video.addEventListener('pointercancel',()=>{tapStart=lastTap=null})

const paths=[
'M12 1 2 6v12l10 5 10-5V6Z M2 6l10 5 10-5M12 11v12',
'M1 12a11 11 0 1 0 22 0 11 11 0 1 0-22 0M7 12a5 11 0 1 0 10 0 5 11 0 1 0-10 0M1 12h22M3 6Q12 9 21 6M3 18Q12 15 21 18',
'M12 1 1 19l11 4 11-4Z M12 1v22',
'M3 4a9 3 0 1 0 18 0 9 3 0 1 0-18 0v16a9 3 0 0 0 18 0V4',
'M1 12a11 7 0 1 0 22 0 11 7 0 1 0-22 0M6 11a6 2.7 0 1 0 12 0 6 2.7 0 1 0-12 0M1 11c0 8 22 8 22 0',
'M8 13C4 0 20-2 18 10S-1 26 2 16 22 7 22 17C22 23 14 23 10 17']
const names=['Куб','Сфера','Пирамида','Цилиндр','Тор','Узел']
const buttons=paths.map((p,i)=>{
 const b=document.createElement('button');b.innerHTML=icon(p);b.title=names[i];b.onclick=()=>change(i);$('#shapes').append(b);return b
})
$('#add').innerHTML=icon('M3 12h18M12 3v18')
$('#remove').innerHTML=icon('M3 6h18M9 6V3h6v3M5 6l1 15h12l1-15M10 10v7M14 10v7')
$('#reset').innerHTML=icon('M5 5h8a8 8 0 1 1-8 10M9 1 5 5l4 4')
$('#help').onclick=()=>$('dialog').showModal()
$('#close').onclick=()=>$('dialog').close()
$('#full').onclick=async()=>{
 if(document.fullscreenElement)return document.exitFullscreen()
 if(document.fullscreenEnabled)return document.documentElement.requestFullscreen()
 $('header').hidden=!$('header').hidden;main.style.top=$('header').hidden?'0':''
}
let timer
function notify(msg){clearTimeout(timer);$('#notice').textContent=msg;$('#notice').hidden=false;timer=setTimeout(()=>$('#notice').hidden=true,4200)}
const renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true})
const scene=new T.Scene(),camera=new T.OrthographicCamera(-1,1,1,-1,.1,5000)
camera.position.z=2400
class Knot extends T.Curve{
 getPoint(t){
  let a=t*Math.PI*2
  return new T.Vector3(Math.sin(a)+2*Math.sin(2*a),2*Math.cos(2*a)-Math.cos(a)-.38,Math.sin(3*a)*1.06)
 }
}
const geo=[new T.BoxGeometry(4.2,4.2,4.2),new T.SphereGeometry(3,128,96),new T.ConeGeometry(3.65,5.6,4),new T.CylinderGeometry(2.45,2.45,4.5,96),new T.TorusGeometry(2.35,1,64,192),new T.TubeGeometry(new Knot(),480,.69,60,true)]
function material(){
 return new T.ShaderMaterial({
 uniforms:{ink:{value:new T.Vector3()},kind:{value:5}},extensions:{derivatives:true},
 vertexShader:`varying vec3 n,pos;varying vec2 st;
 void main(){n=normalMatrix*normal;pos=position;st=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
 fragmentShader:`varying vec3 n,pos;varying vec2 st;uniform vec3 ink;uniform int kind;
 float line(float a){
 float d=abs(fract(a+.5)-.5),w=max(.001,fwidth(a));
 return (1.-smoothstep(.0,1.1*w,d))*.8+.23*exp(-d*10.);
 }
 void main(){
 float edge=pow(1.-abs(normalize(n).z),2.);
 float l=line(st.x*(kind==5?318.:130.));
 if(kind<4){
 l=max(line(pos.y*7.),line(st.x*(kind==0?16.:36.)));
 if(kind==0) l=max(line(st.x*12.),line(st.y*12.))*.74;
 if(kind==3 && abs(pos.y)>2.249)l=line(length(pos.xz)*7.);
 if(kind==2 && pos.y< -2.799)l=max(line(pos.x*6.),line(pos.z*6.));
 }
 vec3 base=pow(ink,vec3(3.4));
 vec3 c=base*(.34+edge*.86)+ink*(.09+.78*l)+vec3(.23*l+.43*edge);
 gl_FragColor=vec4(c,1.);
 }`})
}
let active,W,H,footerHeight,unit,paused=matchMedia('(prefers-reduced-motion: reduce)').matches
const clamp=(x,a,b)=>Math.min(b,Math.max(a,x))
function resize(){
 W=main.clientWidth;H=main.clientHeight
 renderer.setPixelRatio(Math.min(devicePixelRatio,2));renderer.setSize(W,H,false)
 Object.assign(camera,{left:-W/2,right:W/2,top:H/2,bottom:-H/2});camera.updateProjectionMatrix()
 footerHeight=$('footer').offsetHeight;unit=Math.min(W*.91,Math.max(120,H-$('footer').offsetHeight-76))/7.45
 $('#bones').width=W;$('#bones').height=H
}
const observer=new ResizeObserver(resize)
observer.observe(main);observer.observe($('footer'));resize()
function paint(hex){
 active.userData.hex=hex;$('#swatch').style.background=color.value=hex
 active.material.uniforms.ink.value.fromArray(hex.slice(1).match(/../g).map(v=>parseInt(v,16)/255))
 canvas.style.filter='drop-shadow(0 0 13px '+hex+'66)'
}
function change(i){
 active.geometry=geo[i];active.material.uniforms.kind.value=i;active.userData.kind=i
 active.rotation.set(i===5?0:-.42,i===5?0:.55,0)
 sync()
}
function sync(){
 buttons.forEach((b,i)=>b.setAttribute('aria-pressed',active.userData.kind===i))
 $('#remove').hidden=scene.children.length<2;paint(active.userData.hex)
}
function add(){
 const count=scene.children.length
 if(count>=12)return notify('На сцене уже 12 фигур')
 active=new T.Mesh(geo[5],material());scene.add(active)
 if(count===1)Object.assign(scene.children[0].userData,{x:.27,y:.5,size:.53})
 active.userData={x:count?count===1 ? .73:.2+Math.random()*.6:.5,y:count?count===1 ? .5:.25+Math.random()*.4:.5,size:count ? .48:1,hex:['#b485ff','#54e6ff','#ff72bc','#ffb552'][count%4]}
 change(count?(count-1)%6:5)
}
function remove(){if(scene.children.length>1){scene.remove(active);active.material.dispose();active=scene.children.at(-1);sync()}}
$('#add').onclick=add;$('#remove').onclick=remove
$('#reset').onclick=()=>{while(scene.children.length>1)remove();active.material.dispose();scene.clear();add()}
color.oninput=()=>paint(color.value)
$('#color').onclick=e=>{if(e.target!==color)color.click()}
function playback(){
 $('#pause').innerHTML=icon(paused?'M6 3v18l14-9Z':'M7 4h2v16H7ZM15 4h2v16h-2Z')
 $('#pause').title=paused?'Продолжить вращение':'Остановить вращение'
}
$('#pause').onclick=()=>{paused=!paused;playback()}
playback();add()
const points=new Map(),ray=new T.Raycaster()
canvas.oncontextmenu=e=>e.preventDefault()
canvas.onpointerdown=e=>{
 if(game)return shotPointer(e)
 canvas.setPointerCapture(e.pointerId)
 if(!points.size){
 ray.setFromCamera({x:2*e.offsetX/W-1,y:1-2*e.offsetY/H},camera)
 const hit=ray.intersectObjects(scene.children)[0]
 if(hit){active=hit.object;sync()}
 }
 points.set(e.pointerId,e)
}
function span(){const [a,b]=points.values();return Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY)}
canvas.onpointermove=e=>{
 if(game)return shotPointer(e)
 let p=points.get(e.pointerId);if(!p)return
 const dx=e.clientX-p.clientX,dy=e.clientY-p.clientY,d=active.userData
 const old=points.size>1?span():0;points.set(e.pointerId,e)
 if(old||e.shiftKey||e.buttons===2){
 active.rotation.y+=dx*.01;active.rotation.x+=dy*.01
 if(old)d.size=clamp(d.size*span()/old,.09,3)
 }else{d.x=clamp(d.x+dx/W,.03,.97);d.y=clamp(d.y+dy/H,.04,.95)}
}
canvas.onlostpointercapture=canvas.onpointercancel=canvas.onpointerup=e=>game?shotPointer(e):points.delete(e.pointerId)
canvas.onwheel=e=>{e.preventDefault();if(game)return;let d=active.userData;d.size=clamp(d.size*Math.exp(-e.deltaY*.002),.09,3)}
document.onkeydown=e=>{if(!selfie&&!game&&!$('dialog').open&&e.key==='Delete')remove()}
let last=0
function frame(t){
 const dt=Math.min(t-last,50)/1000;last=t
 if(selfie){requestAnimationFrame(frame);return}
 if(game){gameFrame(t,dt);requestAnimationFrame(frame);return}
 const mid=(H-footerHeight-32)/2
 for(const m of scene.children){
 const d=m.userData
 m.position.set((d.x-.5)*W,H/2-mid-(d.y-.5)*H,0)
 m.scale.setScalar(unit*d.size)
 if(!paused&&!points.size&&m!==grip?.mesh){if(d.kind===5)m.rotation.z+=dt*.115;else m.rotation.y+=dt*.42}
 }
 renderer.render(scene,camera);requestAnimationFrame(frame)
}
let grip=null, precision=true, rightLast=null, lastSeen=0
let stream,tracker,previous,gesture,since,videoTime=-1,session=0
const ctx=$('#bones').getContext('2d'),cam=$('#camera')
function cameraLabel(){
 cam.setAttribute('aria-label',cam.lastElementChild.textContent)
 cam.title=cam.lastElementChild.textContent
}
cameraLabel()
const touch=matchMedia('(pointer:coarse)').matches
function status(msg){
 $('#status').textContent=msg||(touch?'Касание':'Мышь')
 $('#hint').textContent=stream?precision?'Обхватите фигуру правой рукой   ·   Поверните кисть   ·   Раскройте ладонь':'Первая рука — форма и движение   ·   Вторая — размер':touch?'Перетащите фигуру  ·  Два пальца — масштаб и вращение':'Перетащить   ·   Колесо — масштаб   ·   Shift + перетаскивание — вращение'
}
status()
function stop(){
 cleanView(false);selfieOnly=false
 if(game&&ball.owner==='hand')resetBall()
 session++;stream?.getTracks().forEach(t=>t.stop());stream=null;video.srcObject=null
 release();rightLast=null;$('#mode').hidden=true
 previous=gesture=null;main.classList.remove('live');ctx.clearRect(0,0,W,H);status()
 cam.lastElementChild.textContent='Включить камеру';cameraLabel()
}
cam.onclick=()=>stream?stop():startCamera(false)
async function startCamera(only){
 cam.disabled=clean.disabled=true;status('Подготовка камеры…')
 try{
 if(!navigator.mediaDevices)throw Error('secure')
 stream=await navigator.mediaDevices.getUserMedia({video:{facingMode:'user',width:{ideal:960}},audio:false})
 video.srcObject=stream;await video.play();resumeSound()
 stream.getVideoTracks()[0].onended=stop
 if(only){
  selfieOnly=true
  enterSelfie()
  return
 }
 main.classList.add('live');status('Загрузка модели…')
 if(!tracker){
 const {HandLandmarker}=await import(blob('vision'))
 tracker=await HandLandmarker.createFromOptions({wasmLoaderPath:blob('loader'),wasmBinaryPath:blob('wasm','application/wasm')},{baseOptions:{modelAssetBuffer:bytes('model')},runningMode:'VIDEO',numHands:2,minHandDetectionConfidence:.45,minHandPresenceConfidence:.45})
 }
 cam.lastElementChild.textContent='Выключить камеру';cameraLabel()
 $('#mode').hidden=false;setMode(true)
 track(++session)
 }catch(e){
 console.error(e);stop();notify(e.name==='NotAllowedError'?'Разрешите доступ к камере в настройках браузера':e.name==='NotFoundError'?'Камера не найдена':e.message==='secure'?'Откройте приложение через HTTPS или localhost':'Не удалось запустить камеру или модель. Попробуйте Chrome.')
 }finally{cam.disabled=clean.disabled=false;resumeSound()}
}
const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y)
function setMode(enabled){
 precision=enabled;release();previous=gesture=rightLast=null
 $('#mode').textContent=enabled?'Режим · Захват':'Режим · Формы'
 paused=enabled;playback()
}
$('#mode').onclick=()=>setMode(!precision)
function scaleFromHand(hand){
 const gap=dist(hand[4],hand[8])/Math.max(1,dist(hand[0],hand[9]))
 const d=active.userData
 d.size+=(clamp(.1+gap*.98,.1,1.85)-d.size)*.22
}
function ring(p,r,color){
 ctx.beginPath();ctx.arc(p.x,p.y,r,0,Math.PI*2)
 ctx.strokeStyle=color;ctx.lineWidth=2.5;ctx.stroke();ctx.lineWidth=1
}
// Use rigid palm landmarks for orientation so bending fingers does not turn the object.
function palmPose(world){
 const v=world.map(p=>new T.Vector3(-p.x,-p.y,-p.z))
 const axis=(a,b)=>v[b].clone().sub(v[a])
 const up=axis(0,9).add(axis(0,13)).normalize()
 const across=axis(17,5).add(axis(13,9)).normalize()
 const normal=across.clone().cross(up)
 if(normal.length()<.25)return null
 normal.normalize()
 across.crossVectors(up,normal)
 const rotation=new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(across,up,normal))
 // Three bent fingers are enough for a loose grip. A single pinch is ignored.
 const bends=[5,9,13,17].map(i=>{
  const base=axis(0,i),first=axis(i,i+1),end=axis(i+1,i+3)
  return .55*base.angleTo(axis(i,i+3))+.45*first.angleTo(end)
 }).sort((a,b)=>a-b)
 return {rotation,bend:bends[1]}
}
function targetAt(p,radius){
 ray.setFromCamera({x:2*p.x/W-1,y:1-2*p.y/H},camera)
 const hit=ray.intersectObjects(scene.children)[0]
 if(hit)return hit.object
 // Allow grabbing through the centre of a ring and around small objects.
 let closest=null,best=Infinity
 for(const m of scene.children){
  const distance=Math.hypot(m.position.x+W/2-p.x,H/2-m.position.y-p.y)
  if(distance<radius+2.9*m.scale.x&&distance<best){best=distance;closest=m}
 }
 return closest
}
let candidate=null
function release(){
 grip=candidate=null
}
function grabHand(sets,labels,world,t){
 const scores=labels.map(([label])=>label.categoryName==='Right'?label.score:1-label.score)
 let index=scores.indexOf(Math.max(...scores))
 if(scores[index]<.55)index=-1
 if(rightLast&&t-lastSeen<300){
  const distances=sets.map(a=>dist(a[9],rightLast))
  const nearest=distances.indexOf(Math.min(...distances))
  const a=sets[nearest]
  if(distances[nearest]<1.25*Math.max(dist(a[0],a[9]),dist(a[5],a[17])))index=nearest
  else if(grip)index=-1
 }
 const hand=sets[index],pose=hand&&palmPose(world[index])
 if(points.size||$('dialog').open){release();status('Захват приостановлен');return}
 if(game)return gameHand(hand,pose,t)
 if(!pose){
  if(t-lastSeen>300)release()
  status('Покажите правую руку');return
 }
 if(t-lastSeen>300||grip&&grip.mesh!==active)release()
 rightLast=hand[9];lastSeen=t
 const center={x:0,y:0}
 for(const i of [0,5,9,13,17]){
  center.x+=hand[i].x/5;center.y+=hand[i].y/5
 }
 const radius=Math.max(16,dist(hand[5],hand[17])*.45,dist(hand[0],hand[9])*.35)
 const target=grip?.mesh||targetAt(center,radius)
 if(!grip){
  if(!target||pose.bend<.64)candidate=null
  else if(candidate?.mesh!==target)candidate={mesh:target,start:t}
  else if(t-candidate.start>=75){
   active=target;sync();paused=true;playback()
   grip={mesh:active,time:t,center,relative:pose.rotation.clone().invert().multiply(active.quaternion),
    x:active.userData.x,y:active.userData.y,opening:null}
   candidate=null
  }
 }else if(pose.bend<.39){
  grip.opening??=t
  if(t-grip.opening>=65)release()
 }else grip.opening=null
 const tint=grip?'#73ffdc':target?'#e1a6ff':'#ffffff99'
 ring(center,grip?10:15,tint)
 for(const i of [4,8,12,16,20])ring(hand[i],5,tint)
 if(!grip){
  status(target?'Обхватите фигуру':'Наведите ладонь на фигуру')
  return
 }
 status('В руке · '+names[active.userData.kind])
 if(grip.opening!==null)return
 const other=sets[1-index]
 if(other)scaleFromHand(other)
 const k=1-Math.exp(-(t-grip.time)/60)
 grip.time=t
 const d=active.userData,limit=Math.max(0,(H-footerHeight-72)/(2*H))
 d.x+=(clamp(grip.x+(center.x-grip.center.x)/W,.03,.97)-d.x)*k
 d.y+=(clamp(grip.y+(center.y-grip.center.y)/H,.5-limit,.5+limit)-d.y)*k
 active.quaternion.slerp(pose.rotation.multiply(grip.relative),k)
}
function control({landmarks:hands,handedness,worldLandmarks},t){
 ctx.clearRect(0,0,W,H)
 if(!hands.length){if(game)return gameHand(null,null,t);status(precision?'Покажите правую руку':'Покажите руку');if(t-lastSeen>300)release();previous=gesture=null;return}
 const scale=Math.max(W/video.videoWidth,H/video.videoHeight),w=video.videoWidth*scale,h=video.videoHeight*scale
 const sets=hands.map(hand=>hand.map(p=>({x:W/2+(.5-p.x)*w,y:H/2+(p.y-.5)*h})))
 for(const hand of sets){
 ctx.strokeStyle='#dabaff99';ctx.fillStyle='#eee3ff';ctx.beginPath()
 for(const {start,end} of tracker.constructor.HAND_CONNECTIONS){ctx.moveTo(hand[start].x,hand[start].y);ctx.lineTo(hand[end].x,hand[end].y)}
 ctx.stroke()
 for(const p of hand){ctx.beginPath();ctx.arc(p.x,p.y,2,0,7);ctx.fill()}
 }
 if(game||precision)return grabHand(sets,handedness,worldLandmarks,t)
 if(previous)sets.sort((a,b)=>dist(a[9],previous)-dist(b[9],previous))
 const [a,b]=sets;previous=a[9]
 const palm=dist(a[0],a[9]),d=active.userData
 let count=[8,12,16,20].filter(i=>dist(a[i],a[0])>1.16*dist(a[i-2],a[0])).length
 if((count>0||dist(a[4],a[0])>1.35*palm)&&dist(a[4],a[17])>1.25*dist(a[5],a[17])&&dist(a[4],a[9])>.68*palm)count++
 if(gesture!==count){gesture=count;since=t}
 const kind=[3,1,4,2,0,5][count]
 if(points.size)return
 if(t-since>320&&d.kind!==kind)change(kind)
 status((b?'Две руки':'Одна рука')+' · '+names[d.kind])
 if(b)scaleFromHand(b)
 const mid=(H-footerHeight-32)/2
 d.x+=(clamp(a[9].x/W,.06,.94)-d.x)*.28
 const y=Math.max(30,Math.min(...a.map(p=>p.y))-unit*d.size*2.6-15,Math.min(unit*d.size*2.4,mid)*.55)
 d.y+=(.5+(y-mid)/H-d.y)*.28
 const angle=Math.atan2(a[9].x-a[0].x,a[0].y-a[9].y)
 active.rotation.z+=(-angle-active.rotation.z)*.22
}
function track(id){
 if(selfie||!stream||session!==id)return
 if(video.readyState>=2&&video.currentTime!==videoTime){
 videoTime=video.currentTime
 try{const t=performance.now();control(tracker.detectForVideo(video,t),t)}
 catch(e){console.error(e);stop();notify('Ошибка распознавания рук');return}
 }
 setTimeout(()=>track(id),35)
}

// @game@
requestAnimationFrame(frame)
