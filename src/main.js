import {tracks,clamp} from './routes.js'
import {View} from './view.js'
import {Run} from './drive.js'
import {RaceAudio} from './audio.js'
import {icon} from './icons.js'
import coast from '../assets/track0.jpg'
import red from '../assets/track1.jpg'
import snow from '../assets/track2.jpg'
import city from '../assets/track3.jpg'
import night from '../assets/track4.jpg'

const $=id=>document.getElementById(id),all=s=>[...document.querySelectorAll(s)]
const imgs=[coast,red,snow,city,night]
const models=[['Vortex GT','07','Grand tourer'],['Nova RS','23','Street tuner'],['Apex XR','81','Prototype']]
const paint=[['Solar flare',0xff4118],['Voltage',0xe2ff31],['Glacier',0xe7f4ff],['Lagoon',0x10dfd6],['Ultraviolet',0x7c47ff],['Midnight',0x151924]]
const modes=['Quick race','Time trial','Free drive']
const audio=new RaceAudio()
const settings={car:0,color:0,assist:true,muted:false,camera:0,quality:0}
let records={}
try{
 const saved=JSON.parse(localStorage.afterburnv1||'{}')
 Object.assign(settings,saved.options);records=saved.records||{}
}catch{}
settings.tint=()=>paint[settings.color][1]
function save(){try{localStorage.afterburnv1=JSON.stringify({options:settings,records})}catch{}}
const pad=n=>String(n).padStart(2,'0')
function stopwatch(t){
 let n=Math.floor(t*1000)
 return pad(Math.floor(n/60000))+':'+pad(Math.floor(n/1000)%60)+'.'+String(n%1000).padStart(3,'0')
}
const km=d=>(d/1000).toFixed(2)+' km'
const msg=(a,b)=>'<div class="line"><span>'+a+'</span><b>'+b+'</b></div>'
const kbd=k=>'<kbd>'+k+'</kbd>'
const hint=(k,action)=>'<span class="hint">'+k.split(' ').map(kbd).join('')+action+'</span>'
let view,run,tab='race',id=0,mode=0,state='menu',overlay='',previous='menu',clock=0,wait=0,info='',duration=0,last=0,remainder=0
let currentCar=settings.car,currentColor=settings.color
let frames=0,slow=0,keyboardFocus=false
const held=new Set(),touch=new Map()
const down=(...codes)=>codes.some(k=>held.has(k)||[...touch.values()].includes(k))
function controls(){
 return {steer:Number(down('KeyD','ArrowRight'))-Number(down('KeyA','ArrowLeft')),
   throttle:Number(down('KeyW','ArrowUp'))-Number(down('KeyS','ArrowDown')),
   roll:Number(down('KeyQ'))-Number(down('KeyE')),
   boost:down('ShiftLeft','ShiftRight'),drift:down('KeyX')}
}
function clearInput(){
 held.clear();touch.clear()
 all('.pressed').forEach(el=>el.classList.remove('pressed'))
}
function cue(sound,note=''){
 audio.play(sound)
 if(note){info=note;duration=1.15}
}
function soundIcon(){
 $('audio').innerHTML=icon(settings.muted?'muted':'volume')
 audio.setMuted(settings.muted)
}
function toggleAudio(){
 settings.muted=!settings.muted;soundIcon();save()
}
function fullscreen(){
 if(document.fullscreenElement)document.exitFullscreen().catch(()=>{})
 else document.documentElement.requestFullscreen?.().catch(()=>{})
}
function setMode(i){
 mode=(i+3)%3
 $('mode').innerHTML=icon(['flag','clock','free'][mode])+modes[mode]
 $('start').firstChild.textContent=['Start race','Start trial','Drive'][mode]
}
function choose(n,animate=true){
 id=(n+5)%5
 const t=tracks[id]
 $('course').textContent='Course '+pad(id+1)
 $('title').classList.toggle('long',id===4);$('title').innerHTML=t.name.split(' ').map(n=>'<span>'+n+'</span>').join('')
 $('distance').innerHTML=icon('route')+km(t.step*(t.path.length-1))
 $('difficulty').innerHTML='<span class="level">'+[0,1,2].map(i=>'<b class="'+(i<=['Easy','Medium','Hard'].indexOf(t.difficulty)?'lit':'')+'"></b>').join('')+'</span>'+t.difficulty
 all('.track').forEach((el,i)=>{
   el.classList.toggle('selected',i===id);el.setAttribute('aria-pressed',String(i===id))
   if(i===id)el.scrollIntoView({block:'nearest',inline:'nearest'})
 })
 if(animate){
   $('headline').animate([{opacity:0,transform:'translate(-1.4vw,-50%)'},{opacity:1,transform:'translate(0,-50%)'}].map(v=>matchMedia('(max-aspect-ratio: 9/10)').matches?{opacity:v.opacity}:v),{duration:240,easing:'ease-out'})
   $('view').animate([{opacity:.34},{opacity:1}],{duration:440})
 }
 view.load(id)
}
function updateCar(){
 const i=settings.car
 $('carNo').textContent='No. '+models[i][1]+'  /  '+models[i][2]
 $('carTitle').innerHTML=models[i][0].split(' ').map(n=>'<span>'+n+'</span>').join('')
 $('colorName').textContent=paint[settings.color][0]
 ;['vehicle','swatch'].forEach((n,k)=>all('.'+n).forEach((el,i)=>{
    const active=i===(k===0?settings.car:settings.color)
    el.classList.toggle('selected',active);el.setAttribute('aria-pressed',String(active))
 }))
 view.paint()
}
function showTimes(){
 $('times').innerHTML='<div class="record"><span>Course</span><span>Quick race</span><span>Time trial</span><span>Wins</span></div>'+tracks.map((t,i)=>{
  const r=records[i]||{}
  return '<div class="record"><span><img alt="" src="'+imgs[i]+'">'+t.name+'</span><span>'+(r[0]?stopwatch(r[0]):'—')+'</span><span>'+(r[1]?stopwatch(r[1]):'—')+'</span><span>'+(r.wins||0)+'</span></div>'
 }).join('')
}
function changeTab(n){
 if(tab==='garage'&&n!=='garage'&&(settings.car!==currentCar||settings.color!==currentColor)){
   settings.car=currentCar;settings.color=currentColor;view.paint()
 }
 tab=n
 all('nav button').forEach(b=>{
  const name=b.dataset.tab;b.classList.toggle('selected',tab===name)
  $(name+'Tab').hidden=name!==tab
 })
 if(n==='garage'){view.orbit=0;updateCar()}
 if(n==='records')showTimes()
 view.still=false
 $('commands').innerHTML=n==='race'?hint('← →','Select course')+hint('Enter','Start'):n==='garage'?hint('← →','Select car')+hint('Drag','Rotate'):hint('Esc','Back')
}
function openDialog(key,title,sub,content,buttons){
 overlay=key;$('shade').hidden=false;$('dialogTitle').textContent=title;$('subtitle').textContent=sub
 $('details').innerHTML=content
 $('actions').replaceChildren()
 for(let [i,[name,action]]of buttons.entries()){
  const btn=document.createElement('button')
  if(i===0){btn.className='primary';btn.innerHTML='<span>'+name+'</span>'+icon('arrows')}
  else btn.textContent=name
  btn.onclick=action;$('actions').append(btn)
 }
 $('shade').firstElementChild.scrollTop=0
}
function dismiss(){overlay='';$('shade').hidden=true;document.activeElement?.blur()}
function back(){
 if(state==='paused')pauseDialog()
 else dismiss()
}
function howTo(){
 openDialog('controls','Controls','Driving guide',[
  ['Accelerate / reverse','W / S  or  ↑ / ↓'],['Steer','A / D  or  ← / →'],['Rocket boost','Shift'],['Powerslide','X + steer'],
  ['Jump / double jump','Space × 1 / × 2'],['Directional flip','Steer + second jump'],['Air pitch / roll','W S  /  Q E'],
  ['Change camera / reset','C / R'],['Pause / sound','Esc / M']
 ].map(a=>msg(...a)).join('')+'<div class="note">Hold accelerate and boost in midair to climb. Hit yellow pads for speed and fly through cyan rings for a full recharge. On touchscreens, hold a direction as you tap Jump again to flip.</div>',[['Back',back]])
}
function preferences(){
 const states=[['Steering assist','assist',[false,true],['Off','On']],['Camera','camera',[0,1,2],['Chase','Wide','Close']],['Graphics','quality',[0,1,2],['Auto','High','Performance']],['Sound','muted',[false,true],['On','Off']]]
 openDialog('settings','Settings','Game options',states.map(([label,key,choices,names])=>'<div class="line">'+label+'<button data-opt="'+key+'">'+names[choices.indexOf(settings[key])]+'  ›</button></div>').join('')+'<div class="note">Auto graphics adjusts the rendering resolution as you drive. Steering assist gently guides the car into turns.</div>',[['Done',back],['Controls',howTo]])
 all('[data-opt]').forEach((el,i)=>el.onclick=()=>{
    const [label,key,choices,names]=states[i]
    const next=(choices.indexOf(settings[key])+1)%choices.length
    settings[key]=choices[next];save()
    if(key==='muted')soundIcon()
    if(key==='quality'){view.scale=next===2?.61:1;view.resize()}
    el.textContent=names[next]+'  ›'
 })
}
function pauseDialog(){
 openDialog('pause','Paused',tracks[id].name+'  /  '+modes[mode],'',[['Resume',resume],['Restart',start],...(previous==='play'?[['Reset car',()=>{run.recover();view.snap=true;resume()}]]:[]),['Controls',howTo],['Settings',preferences],['Course select',home]])
}
function pause(){
 if(state!=='play'&&state!=='count')return
 previous=state;state='paused'
 clearInput();audio.update({active:false});cue('pause')
 pauseDialog()
}
function resume(){
 dismiss();state=previous;cue('unpause');last=performance.now()
}
function home(){
 dismiss();state='menu';clearInput();audio.update({active:false});$('hud').hidden=true;$('menu').hidden=false
 view.scale=settings.quality===2?.61:1;view.resize();changeTab('race')
}
function start(){
 if(!view)return
 audio.unlock();audio.update({active:false});clearInput();dismiss()
 $('menu').hidden=true;$('hud').hidden=false
 run=new Run(view.R,mode,cue);view.reset(run)
 $('hints').innerHTML=hint('W A S D','Drive')+hint('Shift','Boost')+hint('Space','Jump')+hint('X','Drift')
 $('hints').style.opacity=1
 $('notice').textContent='';$('alert').textContent=''
 $('position').textContent=mode===2?'Sky rings':mode===1?'Time trial':'Position'
 $('time').hidden=mode===2
 $('progress').hidden=mode===2
 $('rank').innerHTML=mode===0?'6<span> / 6</span>':mode===2?'∞':'0<span>%</span>'
 wait=mode===2?0:3;info='';duration=0;state=wait?'count':'play';remainder=0
 cue('start');last=performance.now()
 frames=0;slow=0
}
function finish(){
 state='finished';clearInput();audio.update({active:false})
 const r=records[id]||{},best=!r[mode]||r[mode]>run.time
 if(best)r[mode]=run.time
 if(mode===0&&run.place===1)r.wins=(r.wins||0)+1
 records[id]=r;save()
 const result=mode===0?(run.place===1?'Victory':run.place+(['','st','nd','rd'][run.place]||'th')+' place'):'Trial complete'
 openDialog('results',result,tracks[id].name+'  /  '+modes[mode],
   msg(best?'New personal best':'Finish time',stopwatch(run.time))+msg('Top speed',Math.round(run.peak*3.6)+' km/h')+msg('Flips',run.tricks)+msg('Sky rings',run.hoops+' / '+view.R.ramps.length),
   [['Race again',start],['Next course',()=>{home();choose(id+1)}],['Course select',home]])
}
const map=$('map').getContext('2d')
function mini(){
 const p=run,R=p.R
 const width=380, height=420
 map.clearRect(0,0,width,height)
 map.lineCap=map.lineJoin='round'
 const a=p.angle,dx=Math.sin(a),dz=Math.cos(a)
 function proj(q){return [190+(dz*(q.x-p.x)+dx*(q.z-p.z))*.99,344-(dx*(q.x-p.x)-dz*(q.z-p.z))*.99]}
 const path=new Path2D()
 for(let s=Math.max(-5,p.s-60);s<Math.min(R.length+5,p.s+396);s+=4)path.lineTo(...proj(R.frame(s)))
 for(let [w,col] of [[23,'#0c1126d4'],[11,'#f3f4ffbb']]){
  map.strokeStyle=col;map.lineWidth=w;map.stroke(path)
 }
 for(let b of p.bots){
   map.beginPath();map.arc(...proj(b.pos),7,0,2*Math.PI);map.fillStyle='#ff6a41';map.fill()
 }
 map.save();map.translate(190,344);map.rotate(p.yaw-a)
 map.fillStyle='#dfff2f';map.strokeStyle='#0e1020';map.lineWidth=4;map.beginPath();map.moveTo(0,-22);map.lineTo(16,16);map.lineTo(0,10);map.lineTo(-16,16);map.closePath();map.stroke();map.fill();map.restore()
}
function hud(){
 const p=run,progress=clamp(p.s/p.R.length,0,1),kmh=Math.round(Math.abs(p.speed)*3.6)
 $('done').style.width=100*progress+'%'
 $('rank').innerHTML=mode===2?p.hoops+'<span> / '+p.R.ramps.length+'</span>':mode===0?p.place+'<span> / 6</span>':Math.floor(progress*100)+'<span>%</span>'
 $('time').textContent=stopwatch(p.time)
 $('speed').textContent=(p.speed<-1?'−':'')+kmh
 $('fuel').textContent=Math.round(p.fuel)
 $('fill').style.width=p.fuel+'%';$('fill').style.background=p.boost?'#48edff':''
 $('remaining').textContent=mode===2?'Free drive':km(Math.max(0,p.R.length-p.s))+' left'
 $('alert').textContent=wait>0?Math.ceil(wait):p.time<.75&&mode!==2?'GO!':''
 $('notice').textContent=p.wrong&&mode!==2?'Wrong way':duration>0?info:''
 if(p.time>5)$('hints').style.opacity=0
 mini()
}
function keyDown(e){
 if(e.ctrlKey||e.metaKey||e.altKey)return
 if(e.code==='Tab'){keyboardFocus=true;return}
 if(keyboardFocus&&['Space','Enter'].includes(e.code)&&document.activeElement?.matches('button:focus-visible')&&state!=='play'&&state!=='count')return
 if(e.code.startsWith('Arrow')||e.code==='Space'||e.code==='Enter')e.preventDefault()
 if(e.repeat||!view)return
 audio.unlock()
 const k=e.code;held.add(k)
 if(k==='KeyM'){toggleAudio();return}
 if(k==='KeyF'){fullscreen();return}
 if(overlay){
   if(k==='Escape'||k==='KeyP')overlay==='results'?home():overlay==='pause'?resume():back()
   else if(k==='Enter')$('actions').firstChild.click()
   return
 }
 if(state==='menu'){
   if(k==='Escape')changeTab('race')
   if(k==='Enter')tab==='garage'?$('saveCar').click():tab==='race'?start():changeTab('race')
   const step=['ArrowRight','KeyD'].includes(k)?1:['ArrowLeft','KeyA'].includes(k)?-1:0
   if(step){
     if(tab==='race')choose(id+step)
     if(tab==='garage'){settings.car=(settings.car+3+step)%3;updateCar()}
     cue('click')
   }
   if(k==='ArrowUp'||k==='ArrowDown')setMode(mode+(k==='ArrowUp'?1:-1))
   if(k==='KeyH')howTo()
 }else if(k==='Escape'||k==='KeyP')pause()
 else if(k==='KeyC'){settings.camera=(settings.camera+1)%3;save();cue('click',['Chase camera','Wide camera','Close camera'][settings.camera])}
 else if(state==='play'){
  if(k==='Space')run.jump(controls())
  if(k==='KeyR'){run.recover();view.snap=true}
 }
}
function bind(){
 all('[data-icon]').forEach(el=>el.innerHTML=icon(el.dataset.icon))
 all('nav button').forEach(b=>b.onclick=()=>changeTab(b.dataset.tab))
 $('tracks').innerHTML=tracks.map((t,i)=>'<button class="track" aria-label="'+t.name+', '+(t.night?'night':'day')+'"><img src="'+imgs[i]+'" alt=""><span class="weather">'+icon(t.night?'moon':'sun')+'</span><strong>'+t.name+'</strong></button>').join('')
 all('.track').forEach((el,i)=>el.onclick=()=>{if(i!==id)choose(i)})
 $('cars').innerHTML=models.map(([name,no,kind])=>'<button class="vehicle"><span>'+kind+'</span><strong>'+name+'</strong><b>'+no+'</b></button>').join('')
 all('.vehicle').forEach((el,i)=>el.onclick=()=>{settings.car=i;updateCar()})
 $('paint').innerHTML=paint.map(([name,val])=>'<button class="swatch" title="'+name+'" aria-label="'+name+'" style="background:#'+val.toString(16).padStart(6,'0')+'"></button>').join('')
 all('.swatch').forEach((el,i)=>el.onclick=()=>{settings.color=i;updateCar()})
 $('saveCar').onclick=()=>{currentCar=settings.car;currentColor=settings.color;save();changeTab('race')}
 let move=0
 $('orbit').onpointerdown=e=>{move=e.clientX;e.target.setPointerCapture(e.pointerId)}
 $('orbit').onpointermove=e=>{
   if(!e.target.hasPointerCapture(e.pointerId))return
   view.orbit-=(e.clientX-move)*.012;move=e.clientX;view.still=false
 }
 $('prev').onclick=()=>setMode(mode-1)
 $('mode').onclick=$('next').onclick=()=>setMode(mode+1)
 $('start').onclick=start;$('help').onclick=howTo;$('audio').onclick=toggleAudio
 $('fullscreen').onclick=fullscreen
 if(!document.fullscreenEnabled)$('fullscreen').hidden=true
 $('settings').onclick=preferences;$('pause').onclick=pause
 addEventListener('pointerdown',e=>{
   keyboardFocus=false;audio.unlock()
   const b=e.target.closest('button')
   if(b&&!b.dataset.key)audio.play('click')
 },true)
 addEventListener('pointerover',e=>{
   if(e.pointerType==='mouse'&&state==='menu'&&e.target.matches('.track,nav button,.vehicle'))audio.play('hover')
 })
 all('#touch button').forEach(el=>{
   el.onpointerdown=e=>{
    e.preventDefault();el.setPointerCapture(e.pointerId)
    touch.set(e.pointerId,el.dataset.key);el.classList.add('pressed')
    if(el.dataset.key==='Space'&&state==='play')run.jump(controls())
   }
   el.onlostpointercapture=el.onpointerup=el.onpointercancel=e=>{touch.delete(e.pointerId);el.classList.remove('pressed')}
 })
 addEventListener('keydown',keyDown)
 addEventListener('keyup',e=>held.delete(e.code))
 addEventListener('blur',()=>{clearInput();pause()})
 addEventListener('resize',()=>{view?.resize();if(state==='paused'||state==='finished')view.race(run,clock,0,settings.camera)})
 document.addEventListener('visibilitychange',()=>{if(document.hidden)pause()})
 addEventListener('contextmenu',e=>e.preventDefault())
}
function loop(now){
 let raw=(now-last)/1000,dt=clamp(raw,0,.105)
 last=now;clock+=dt
 if(state==='menu'){
   view.garage(clock,tab==='garage')
 }else if(state==='count'||state==='play'){
   const control=controls()
   if(wait>0){
     const n=Math.ceil(wait)
     wait=Math.max(0,wait-dt)
     if(wait===0){state='play';cue('go')}
     else if(Math.ceil(wait)!==n)cue('tick')
   }else{
     duration-=dt
     remainder+=dt
     while(remainder>=1/120){run.step(control,1/120,settings.assist);remainder-=1/120}
   }
   audio.update({speed:run.speed,throttle:Math.abs(control.throttle),drift:run.drift,boost:run.boost,air:run.air,offroad:run.offroad,active:true,night:run.R.t.night,dt})
   view.race(run,clock,dt,settings.camera)
   hud()
   if(run.complete)finish()
   if(settings.quality===0&&!run.complete){
     frames++;slow+=raw>.038
     if(frames>=24){
       if(slow>11&&view.scale>.6){view.scale=Math.max(.57,view.scale*.8);view.resize()}
       slow=frames=0
     }
   }
 }
 requestAnimationFrame(loop)
}
async function init(){
 await Promise.all([document.fonts.load('italic 900 80px Condensed'),document.fonts.load('700 16px Barlow')])
 bind();soundIcon();setMode(0)
 view=new View($('view'),settings)
 if(settings.quality===2){view.scale=.61;view.resize()}
 choose(0,false);changeTab('race')
 view.garage(0,false)
 $('loading').hidden=true;$('menu').hidden=false
 last=performance.now()
 if(__TEST__)window.check={get view(){return view},get p(){return run},get state(){return state},choose,start,home,controls,settings,advance(t){wait=0;state='play';for(let i=0;i<t*120;i++)run.step(controls(),1/120,settings.assist)},render(){view.race(run,clock,.016,settings.camera);hud()}}
 requestAnimationFrame(loop)
}
init().catch(e=>{
 console.error(e)
 $('status').textContent='Unable to start the 3D renderer. Open this file in a recent browser with WebGL 2 and hardware acceleration enabled.'
})
