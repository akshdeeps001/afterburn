import { Run,wrap } from '../src/drive.js'
import { route, tracks, clamp } from '../src/routes.js'
export const dt=1/120
export const input={steer:0,throttle:1,roll:0,boost:false,drift:false}
export const routes=tracks.map((t,i)=>{
 let R=route(i)
 for(const r of R.ramps){
   const p=R.frame(r.s,r.u)
   r.ring={x:p.x+45*p.d,z:p.z-45*p.c,y:p.y+p.pitch*45+10.6}
 }
 return R
})
export function simulate(id,kind='W',mode=0,assist=true,sec=145,policy,Racer=Run) {
 let R=routes[id],events={},times=[], logs=[], peakU=0, edge=0, mean=0, count=0, wrong=0
 const r=new Racer(R,mode,(name,extra)=>{
   events[name]=(events[name]||0)+1
   if(logs.length<100)logs.push([+r.time.toFixed(2),Math.round(r.s),name,extra,Math.round(r.u),Math.round(r.speed)])
 })
 let boosting=false
 for(let i=0;i<sec*120&&!r.complete;i++){
   const s=r.s,v=r.speed
   const vInput={...input}
   if(kind==='AI'||kind==='human'||kind==='smart') {
     const look=clamp(v*.47,7,28),target=R.frame(s+look)
     const delta=wrap(Math.atan2(target.x-r.x,r.z-target.z)-r.yaw)
     if(!r.air)vInput.steer=kind==='human' ? (Math.abs(delta)>.105?Math.sign(delta):0):clamp(3.8*delta,-1,1)
   }
   if(kind==='boost'||kind==='smart'){
     let bend=Math.abs(wrap(R.frame(s+65).a-R.frame(s).a))
     if(r.fuel>65 && (kind==='boost'||bend<.3))boosting=true
     if(r.fuel<.1 || (kind==='smart'&& (bend>.5||r.air)))boosting=false
     vInput.boost=boosting
   }
   if(kind==='W+boost')vInput.boost=true
   if(policy)policy(r,vInput,i)
   r.step(vInput,dt,assist)
   if(!Number.isFinite(r.s))throw new Error('bad')
   peakU=Math.max(peakU,Math.abs(r.u));mean+=Math.abs(r.u);count++
   if(Math.abs(r.u)>9.5)edge+=dt
   if(r.wrong)wrong+=dt
   r.bots.forEach(b=>{if(b.s>=R.length&&!times[b.i])times[b.i]=+r.time.toFixed(1)})
   if(events.click>3)break
 }
 return {r,events,logs,times,summary:{id,kind,finish:r.complete?+r.time.toFixed(1):Math.round(r.s)+'m',pos:r.place,max:Math.round(r.peak),mean:+(mean/count).toFixed(1),edge:+edge.toFixed(1),wrong:+wrong.toFixed(1),hits:events.crash||0,reset:events.click||0,pads:events.pad||0,ramp:events.jump||0,ring:r.hoops}}
}
