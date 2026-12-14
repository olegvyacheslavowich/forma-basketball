// World coordinates are measured in pixels at the release plane. Positive z goes downcourt.
function project(x,y,z){
 const scale=1/(1+1.9*z/hoop.z)
 return {x:W/2+(x-W/2)*scale,y:H*.55+(y-H*.55)*scale,r:R*scale}
}
const gym=new T.Scene(),targetLayer=$('#target').getContext('2d'),back=$('#court').getContext('2d'),front=$('#net').getContext('2d')
const leather=new T.ShaderMaterial({
 vertexShader:`varying vec3 p,n;
 void main(){p=position;n=normalMatrix*normal;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
 fragmentShader:`varying vec3 p,n;
 void main(){
 vec3 v=normalize(p),s=normalize(n);
 float seam=min(min(abs(v.x),abs(v.y)),abs(abs(v.x)-.46-.35*v.y*v.y));
 float groove=smoothstep(.021,.044,seam);
 float dotPattern=fract(sin(dot(floor(v*73.),vec3(13.2,81.3,57.4)))*4827.);
 float light=max(0.,dot(s,normalize(vec3(-.45,.8,.55))));
 vec3 orange=mix(vec3(.56,.105,.026),vec3(1.,.46,.065),pow(light,.67))+.085*dotPattern;
 vec3 c=mix(vec3(.07,.026,.024),orange,groove);
 c+=vec3(.39,.28,.14)*pow(light,15.)+.41*vec3(1.,.52,.27)*pow(1.-s.z,2.);
 gl_FragColor=vec4(c,1.);
 }`})
const sphere=new T.Mesh(new T.SphereGeometry(1,80,48),leather)
gym.add(sphere)
let ball={},hoop={},history=[],scores=[],particles=[],R,G,ground,screenKey='',hoverAt=0,handTime=0
let previousWidth=0
const guide=$('#guide'),result=$('#result')
function layoutGame(){
 const oldHeight=G/3.9,oldWidth=previousWidth
 R=Math.min(W*.16,H*.109)
 ground=H*.985
 G=H*3.9
 const rimY=H*.385
 hoop={x:W/2,y:rimY,r:R*2.06/2.9,z:H*1.65,height:H*.55+(rimY-H*.55)*2.9}
 hoop.board=hoop.z+R*2.55
 for(const c of [back,front,targetLayer]){
  const ratio=Math.min(2,devicePixelRatio)
  c.canvas.width=W*ratio;c.canvas.height=H*ratio;c.setTransform(ratio,0,0,ratio,0,0)
 }
 previousWidth=W
 drawCourt()
 if(oldHeight&&oldWidth&&['flight','done'].includes(ball.state)){
  const k=H/oldHeight
  ball.x=W/2+(ball.x-oldWidth/2)*k
  for(const key of ['y','z','vx','vy','vz'])ball[key]*=k
  moveHoop(0)
  return
 }
 resetBall()
 if(scores.length===10&&clean.checked){restart();return}
 if(scores.length===10){ball.state='over';$('#quip').hidden=true;result.hidden=false;$('#result h2').textContent='Попаданий — '+scores.filter(Boolean).length+' из 10'}
}
function resetBall(){
 beginStage()
 ball={x:W*.50,y:H*.74,z:0,vz:0,vx:0,vy:0,state:'ready',owner:null,spin:0}
 history=[];hoverAt=0;sphere.rotation.set(.21,-.37,.31)
}
function scoreboard(){
 $('#score').textContent=scores.filter(Boolean).length
 $('#shots').textContent=(scores.length+(ball.state==='flight'?1:0))+' / 10'
 $('#marks').innerHTML=Array.from({length:10},(_,i)=>'<span class="'+(i>=scores.length?'':scores[i]?'yes':'no')+'"></span>').join('')
}
function restart(){
 stage=-1;scores=[];particles=[];result.hidden=true;resetBall();scoreboard()
}
$('#again').onclick=$('#restart').onclick=restart
$('#restart').innerHTML=$('#reset').innerHTML
function toggleGame(enabled){
 game=enabled;release();points.clear();rightLast=null
 canvas.style.zIndex=''
 document.body.classList.toggle('basket',game)
 $('#switch').textContent=game?'3D-фигуры':'Баскетбол'
 $('#help span').textContent=game?'Как играть':'Жесты'
 $('#help').setAttribute('aria-label',$('#help span').textContent)
 ctx.clearRect(0,0,W,H)
 if(game){screenKey='';restart()}else{if(stream)setMode(true);status()}
}
$('#switch').onclick=()=>{toggleGame(!game);if(game)unlockSound()}
toggleGame(true)

function hold(owner,p,t){
 if(ball.state!=='ready'||dist(ball,p)>R*1.65)return
 ball.owner=owner;ball.state='held';ball.offset={x:ball.x-p.x,y:ball.y-p.y}
 history=[{x:ball.x,y:ball.y,t,span:p.span}]
}
function follow(p,t){
 ball.x=clamp(p.x+ball.offset.x,R,W-R)
 ball.y=clamp(p.y+ball.offset.y,R,ground-R)
 history.push({x:ball.x,y:ball.y,t,span:p.span})
 while(history.length>2&&t-history[1].t>135)history.shift()
}
function velocity(){
 const a=history[0],b=history.at(-1),seconds=Math.max(.056,(b.t-a.t)/1000)
 // Palm growth is an additional forward cue for a push towards the webcam.
 const lift=(a.y-b.y)/(H*seconds)
 const push=a.span&&b.span?clamp((b.span/a.span-1)/seconds,0,5):0
 const power=Math.max(0,lift)+.56*push
 if(power<.13)return {vx:0,vy:0,vz:0}
 const time=1.05
 const aim=(hoop.height-ball.y)/time-G*time/2
 const strength=clamp(power/.62,0,1)+.06*clamp(power-1,-.5,.65)+.16*clamp(power-1.85,0,1.6)
 const lateral=(b.x-a.x)/Math.max(H*.09,a.y-b.y,push*H*.16)
 const offset=(ball.x-W/2)/Math.min(W,H)
 const side=clamp(.47*lateral+.52*offset,-1,1)
 const deviation=Math.sign(side)*Math.max(0,Math.abs(side)-.055)
 return {vx:(W/2-ball.x+deviation*R*5)/time,
  vy:aim*Math.sqrt(strength),vz:hoop.z*strength/time}
}
function shoot(){
 effect("throw")
 const v=velocity()
 Object.assign(ball,v,{state:'flight',owner:null,age:0,spin:7+2*v.vz/hoop.z})
 scoreboard()
}
function shotPointer(e){
 if(e.type==='pointerdown'){
  hold(e.pointerId,{x:e.offsetX,y:e.offsetY},e.timeStamp)
  if(ball.owner===e.pointerId)canvas.setPointerCapture(e.pointerId)
 }else if(ball.owner===e.pointerId){
  if(e.type==='pointermove'||e.type==='pointerup'){
   follow({x:e.offsetX,y:e.offsetY},e.timeStamp)
   if(e.type==='pointerup'){
    if(dist(history[0],ball)<4&&history.length<=3)resetBall()
    else shoot()
   }
  }else resetBall()
 }
}
function gameHand(hand,pose,t){
 if(!pose){
  hoverAt=0
  if(ball.owner==='hand'&&t-handTime>350)resetBall()
  status('Покажите правую руку');return
 }
 rightLast=hand[9];lastSeen=handTime=t
 const p={x:0,y:0}
 for(const i of [0,5,9,13,17]){p.x+=hand[i].x/5;p.y+=hand[i].y/5}
 p.span=Math.max(dist(hand[5],hand[17]),dist(hand[0],hand[9]))
 const near=dist(p,ball)<R*1.65
 if(ball.state==='ready'&&near&&pose.bend>.61){
  if(!hoverAt)hoverAt=t
  if(t-hoverAt>55){
   hold('hand',p,t)
   ball.orientation=pose.rotation.clone().invert().multiply(sphere.quaternion)
  }
 }else hoverAt=0
 if(ball.owner==='hand'){
  follow(p,t)
  sphere.quaternion.slerp(pose.rotation.multiply(ball.orientation),.47)
  if(pose.bend<.38)shoot()
 }
 ring(p,14,ball.owner==='hand'?'#70ffce':near?'#ffc67a':'white')
 status(ball.owner==='hand'?'Мяч в руке':near?'Согните пальцы':'Правая рука')
}
function finish(hit){
 ball.reason=hit?"Точно!":ball.z<hoop.z-2.1*R?'Недолёт — бросьте сильнее':ball.z>hoop.z+2.1*R?'Перелёт — бросьте мягче':'Мимо'
 ball.state='done';ball.wait=1.6;ball.hit=hit;cheer(hit)
 scores.push(hit);scoreboard()
 if(hit){
  ball.vx*=.18;ball.vz*=.10;ball.vy*=.55
  particles=Array.from({length:32},(_,i)=>({x:hoop.x,y:hoop.y,vx:(Math.random()-.5)*R*9,vy:-Math.random()*R*7,c:['#ffd484','#ff773e','#b792ff'][i%3]}))
 }
}
function simulate(dt){
 const b=ball,h=hoop,prev=b.y
 b.y+=b.vy*dt+.5*G*dt*dt;b.vy+=G*dt;b.x+=b.vx*dt;b.z+=b.vz*dt;b.age+=dt
 sphere.rotation.x-=b.spin*dt
 sphere.rotation.z-=b.vx*dt/R*.3
 if(b.state==='flight'){
  const dx=b.x-h.worldX,dy=b.y-h.height
  if(b.z+R>=h.board&&b.z+R-b.vz*dt<h.board&&b.vz>0&&Math.abs(dx)<R*4.6&&dy> -R*5.9&&dy<R*1.6){
   effect("board");b.z=h.board-R;b.vz*=-.58;b.vx*=.80;b.vy*=.88
  }
  // Resolve sphere contact against the nearest point on the circular rim.
  const dz=b.z-h.z,radial=Math.hypot(dx,dz),rim=h.r*2.9
  const gap=radial-rim,d=Math.hypot(gap,dy)
  if(d>0&&radial>0&&d<1.08*R){
   const nx=gap/d*dx/radial,ny=dy/d,nz=gap/d*dz/radial
   const dot=(b.vx-h.speedX)*nx+b.vy*ny+b.vz*nz
   const correction=R*1.08-d
   b.x+=correction*nx;b.y+=correction*ny;b.z+=correction*nz
   if(dot< -H*.1&&b.age-(b.lastRim??-1)>.12){effect('rim');b.lastRim=b.age}
   if(dot<0){b.vx-=1.61*dot*nx;b.vy-=1.61*dot*ny;b.vz-=1.61*dot*nz}
  }
  if(prev<h.height&&b.y>=h.height&&b.vy>0&&radial<rim-R*.98)finish(true)
  else if(b.y>=ground-R||b.z<0||b.age>3.5)finish(false)
 }
 if(b.z<0){b.z=0;b.vz=0}
 if(b.y>=ground-R){if(b.vy>H*.22)effect("bounce",Math.min(1,b.vy/H));b.y=ground-R;b.vy=-Math.abs(b.vy)*.48;b.vx*=.75;b.vz*=.65;b.spin*=.74}
}
function gameFrame(t,dt){
 const key=[W,H,!!stream].join()
 if(key!==screenKey){screenKey=key;layoutGame();scoreboard()}
 if(ball.owner==='hand'&&t-handTime>400)resetBall()
 if(ball.state==='ready'||ball.state==='held')moveHoop(dt)
 if(ball.state==='ready')ball.y=H*.74+Math.sin(t*.002)*R*.055
 if(ball.state==='flight'||ball.state==='done'){
  const steps=Math.ceil(dt*240)
  for(let i=0;i<steps;i++){if(ball.state==="flight")moveHoop(dt/steps);simulate(dt/steps)}
  if(ball.state==='done'&&(ball.wait-=dt)<=0){
   if(scores.length===10&&clean.checked){restart()}
   else if(scores.length===10){
    ball.state='over';$('#quip').hidden=true;result.hidden=false;$('#result h2').textContent='Попаданий — '+scores.filter(Boolean).length+' из 10'
    effect('end')
   }else resetBall()
  }
 }
 const text=ball.state==='over'?'Серия завершена':ball.state==='done'?(ball.hit?'Точно!  +1':ball.reason):ball.state==='flight'?'Бросок':ball.state==='held'?'Толкните мяч вперёд и вверх, затем отпустите':stream?'Накройте мяч правой ладонью и согните пальцы':'Проведите мяч вверх к кольцу и отпустите в движении'
 if(guide.textContent!==text)guide.textContent=text
 const view=project(ball.x,ball.y,ball.z)
 sphere.position.set(view.x-W/2,H/2-view.y,0);sphere.scale.setScalar(view.r)
 // Draw the front rim over the ball only once it has reached basket depth.
 canvas.style.zIndex=ball.z<hoop.z-2*R?'1':'0'
 $('#hud').style.opacity=view.y-view.r<100&&ball.state==='flight'?'.12':'1'
 
 drawBoard();renderer.render(gym,camera);drawNet(t,dt)
}
function stroke(c,color,width,...coords){
 c.beginPath();c.strokeStyle=color;c.lineWidth=width;c.lineCap='round'
 for(let i=0;i<coords.length;i+=2)c.lineTo(coords[i],coords[i+1])
 c.stroke()
}
function ellipse(c,x,y,rx,ry,color,width=0,start=0,end=Math.PI*2){
 c.beginPath();c.ellipse(x,y,rx,ry,0,start,end)
 if(width){c.lineWidth=width;c.strokeStyle=color;c.stroke()}else{c.fillStyle=color;c.fill()}
}
function drawCourt(){
 const c=back,x=W/2,{board}=hoop
 c.clearRect(0,0,W,H)
 const horizon=project(x,ground,board).y
 if(!stream){
  const sky=c.createLinearGradient(0,0,0,horizon)
  sky.addColorStop(0,'#080921');sky.addColorStop(.54,'#231955');sky.addColorStop(.86,'#764196');sky.addColorStop(1,'#fb846c')
  c.fillStyle=sky;c.fillRect(0,0,W,H)
  let seed=87
  const rnd=()=>{seed=seed*16807%2147483647;return seed/2147483647}
  for(let i=0;i<130;i++)ellipse(c,rnd()*W,rnd()*horizon,1,1,'#dcdaff66')
  const sun=c.createLinearGradient(0,H*.43,0,H*.72)
  sun.addColorStop(0,'#ffd38b');sun.addColorStop(1,'#ff5086')
  c.save();c.shadowBlur=R*1.5;c.shadowColor='#ff808880'
  ellipse(c,W*.77,H*.565,R*1.24,R*1.24,sun);c.restore()
  for(let layer=0;layer<3;layer++){
   for(let i=0;i<W;){
    const width=(.38+rnd()*1.25)*R,top=horizon-(.3+rnd()*1.24)*R*(1-layer*.21)
    c.fillStyle=['#533376','#2b215c','#151438'][layer]
    c.fillRect(i,top,width+1,horizon-top)
    if(rnd()>.65)c.fillRect(i+width*.6,top-R*.21,2,R*.25)
    for(let u=i+5;u<i+width-5;u+=8)for(let v=top+6;v<horizon;v+=9){
     if(rnd()>.66){c.fillStyle=rnd()>.4?'#df9eff66':'#ffc69088';c.fillRect(u,v,3,4)}
    }
    i+=width
   }
  }
 }
 const floor=c.createLinearGradient(0,horizon,0,H)
 floor.addColorStop(0,stream?'#231a4755':'#392164');floor.addColorStop(1,stream?'#100c3380':'#090924')
 c.fillStyle=floor;c.fillRect(0,horizon,W,H-horizon)
 const lane=Math.min(W*.19,H*.29)
 for(let i=-15;i<=15;i++)stroke(c,'#a27cff42',1,x+i*lane*.24,horizon,x+i*lane*.24*(H-H*.55)/(horizon-H*.55),H)
 for(let i=0;i<9;i++){
  const lineY=horizon+(H-horizon)*(i/9)**1.6
  stroke(c,'#ad7aff38',1,0,lineY,W,lineY)
 }
 stroke(c,'#d0a8ffab',2,0,horizon,W,horizon)
 const end=H*.825
 const far=lane*(horizon-H*.55)/(end-H*.55)
 c.beginPath();c.moveTo(x-far,horizon);c.lineTo(x+far,horizon);c.lineTo(x+lane,end);c.lineTo(x-lane,end);c.closePath()
 c.fillStyle='#885bf82b';c.fill();c.lineWidth=2;c.strokeStyle='#eadcffbb';c.stroke()
 ellipse(c,x,end,lane,H*.076,'#cfadff94',2)
 ellipse(c,x,horizon,lane*2.55,H*.31,'#cfadff94',2,0,Math.PI)
}
function drawBoard(){
 const c=targetLayer,{x,y,r,board}=hoop,horizon=project(x,ground,board).y
 c.clearRect(0,0,W,H)
 // Front-facing glass backboard.
 const u=R/2.9
 c.save();c.translate(x,y);c.scale(u,u)
 stroke(c,'#130e31',.58,0,0,0,(horizon-y)/u)
 stroke(c,'#856ab8',.08,-.24,0,-.24,(horizon-y)/u)
 c.beginPath();c.roundRect(-4.65,-5.25,9.3,5.94,.25)
 const glass=c.createLinearGradient(0,-5,0,1)
 glass.addColorStop(0,'#8368eab0');glass.addColorStop(1,'#30225fda')
 c.fillStyle=glass;c.fill();c.strokeStyle='#e6dcff';c.lineWidth=.14;c.stroke()
 c.strokeStyle='#fff2df';c.lineWidth=.13;c.strokeRect(-1.79,-2.82,3.58,2.52)
 stroke(c,'#ff6335',.26,-.75,-.3,.75,-.3)
 c.restore()
 c.save();c.shadowColor='#ff481f';c.shadowBlur=.35*R
 ellipse(c,x,y,r,r*.17,'#fa5221',.10*r,Math.PI,2*Math.PI);c.restore()
}
function drawNet(t,dt){
 const c=front,{x,y,r}=hoop
 c.clearRect(0,0,W,H)
 const shadow=project(ball.x,ground,ball.z)
 ellipse(c,shadow.x,shadow.y,shadow.r*1.1,shadow.r*.14,'#05021b77')
 const hit=ball.state==='done'&&ball.hit
 const flex=hit?Math.sin(ball.wait*14)*.15*ball.wait:0
 const length=r*(1.68+flex)
 function node(i,j){
  const u=(i+(j%2)*.5)/8
  return [x+(u*2-1)*r*(1-.38*j/6)+flex*j*r*.32,y+length*j/6+.17*r*Math.sin(Math.PI*u)]
 }
 for(let j=0;j<6;j++)for(let i=0;i<8;i++){
  stroke(c,'#f9f3ffc9',Math.max(1,r*.032),...node(i,j+(j%2)),...node(i,j+1-j%2),...node(i+1,j+j%2))
 }
 ellipse(c,x,y,r,.17*r,'#b92c21',.14*r,0,Math.PI)
 ellipse(c,x,y-r*.02,r,.17*r,'#ff7839',.095*r,0,Math.PI)
 ellipse(c,x,y-r*.06,r,.17*r,'#ffcf87',.028*r,0,Math.PI)
 if(clean.checked)return
 if(ball.state==='ready'||ball.state==='held'){
  const held=ball.state==='held'

  ellipse(c,ball.x,ball.y,R*(held?1.12:1.22+.035*Math.cos(t*.004)),R*(held?1.12:1.22+.035*Math.cos(t*.004)),held?'#72ffcf':'#ffd497b0',2)
  if(held){
   const v=velocity()
   if(Math.hypot(v.vx,v.vy)>0)for(let i=1;i<16;i++){
    const s=i*.037,{x:px,y:py}=project(ball.x+v.vx*s,ball.y+v.vy*s+G*s*s/2,v.vz*s)
    if(Math.hypot(px-ball.x,py-ball.y)>1.3*R)ellipse(c,px,py,4-i*.15,4-i*.15,'#fff3dc')
   }
  }
 }
 if(hit){
  for(const p of particles){
   p.vy+=G*.43*dt;p.y+=p.vy*dt;p.x+=p.vx*dt
   c.fillStyle=p.c;c.fillRect(p.x,p.y,4,7)
  }
  c.font='bold '+R+'px system-ui';c.fillStyle='#ffdc91';c.textAlign='center';c.fillText('+1',x+3.2*r,y-r*(2.2-ball.wait))
 }
}
