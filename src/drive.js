import {clamp,mix,HALF,guardRail} from './routes.js'
const {sin,cos,abs,hypot,PI,atan2}=Math
const tau=PI*2
export const wrap=a=>atan2(sin(a),cos(a))
const approach=(a,b,d)=>a+clamp(b-a,-d,d)
const ease=(a,b,k,dt)=>mix(a,b,1-Math.exp(-dt*k))
export class Run{
 constructor(R,mode,cue){
   this.R=R;this.mode=mode;this.cue=cue;this.time=0;this.complete=false;this.next=0;this.hoops=0
   this.bots=[]
   this.place=1;this.peak=0;this.tricks=0
   this.fuel=100;this.crashCD=0;this.kick=0;this.lastPad=null;this.padPower=0
   this.hit=new Set()
   this.recover(true)
   if(mode===0)for(let i=0;i<5;i++){
     const s=i===0?0:Math.ceil(i/2)*8,u=i%2===0?3.4:-3.4
     this.bots.push({s,u,i,pos:R.frame(s,u),v:0,boost:false,air:0,passed:false,skill:[.97,.925,1.04,.991,1.0][i]})
   }
   this.place=mode===0?6:1
 }
 recover(start=false){
   const s=start?0:clamp(this.s-3,0,this.R.length-10)
   const u=start&&this.mode===0?-3.4:0, p=this.R.frame(s,u)
   Object.assign(this,{s,u,x:p.x,y:p.y,z:p.z,yaw:p.a,heading:p.a,angle:p.a,pitch:p.pitch,ground:p.y,roll:0,steer:0,
    speed:0,vx:0,vz:0,vy:0,drift:0,brake:false,air:false,airTime:0,canFlip:false,flip:0,boost:false,
    lift:0,trick:0,ramp:null,wrong:false,offroad:false,stuck:0})
   if(!start){this.fuel=Math.max(this.fuel,40);this.cue('click','Back on track')}
 }
 jump(input){
   if(this.complete)return
   let {throttle,steer}=input
   if(!this.air){
    this.air=true;this.canFlip=true;this.airTime=0;this.vy=12.8+Math.sin(this.pitch)*Math.max(this.speed,0)
    this.pitch+=.105;this.y+=.09;this.cue('jump')
   }else if(this.canFlip&&this.airTime<1.6){
    this.canFlip=false
    const dir=hypot(throttle,steer)
    if(dir>.35){
      this.flip=.56;this.flipPitch=-throttle/dir;this.flipRoll=-steer/dir
      this.vx+=17*(throttle*sin(this.yaw)+steer*cos(this.yaw))/dir
      this.vz+=17*(-throttle*cos(this.yaw)+steer*sin(this.yaw))/dir
      this.vy=clamp(this.vy+3,6,18);this.tricks++
      this.cue('flip',abs(steer)>.3?'Barrel roll':throttle>0?'Front flip':'Backflip')
    }else{this.vy=Math.max(0,this.vy*.5)+13;this.cue('jump','Double jump')}
   }
 }
 step(input,dt,assist=true){
   if(this.complete)return
   const {R}=this
   this.time+=dt
   this.crashCD-=dt;this.kick=Math.max(0,this.kick-dt*3.4)
   this.padPower=Math.max(0,this.padPower-dt)
   let {throttle,steer,drift,roll,boost}=input
   this.boost=boost&&this.fuel>.09||this.padPower>0
   if(this.boost&&this.padPower<=0)this.fuel=Math.max(0,this.fuel-dt*24)
   else if(!boost)this.fuel=clamp(this.fuel+dt*(this.drift>.5?19:6.1),0,100)
   this.steer=ease(this.steer,steer,12,dt)
   this.brake=throttle<0&&this.speed>0
   const {yaw,x,z,s}=this
   let fwd=this.vx*sin(yaw)-this.vz*cos(yaw),lat=this.vx*cos(yaw)+this.vz*sin(yaw)
   const along=R.frame(s)
   this.angle=along.a
   this.wrong=abs(wrap(this.yaw-along.a))>1.9&&this.speed>4
   const sliding=drift&&abs(fwd)>10&&!this.air
   this.drift=ease(this.drift,sliding?1:0,8,dt)
   if(!this.air){
     let v=abs(fwd), d=this.drift
     const turn=this.steer*(2.01-.009*clamp(v,0,90)+d*.67)*clamp(v/11,0,1)*(fwd<0?-1:1)
     this.yaw+=turn*dt
     if(assist&&fwd>4&&!this.wrong){
       const target=R.frame(s+clamp(v*.25,4,20)).a-Math.atan2(this.u*.69,36)
       const delta=wrap(target-this.yaw)
       this.yaw+=clamp(delta,-.59,.59)*(1-d)*dt*(1-Math.min(.82,abs(this.steer)*.85))*(.87+v*.006)
     }
     lat-=turn*fwd*dt*(.37+d*.58)
     lat*=Math.exp(-dt*(9.6-7.46*d))
     if(this.boost)fwd+=dt*(fwd<50?39:27.5)
     else if(throttle>0)fwd+=dt*(fwd<0?37:Math.max(0,19.3-v*.21))*throttle
     else if(throttle<0)fwd=approach(fwd,-17*(-throttle),dt*(fwd>0?37:12))
     else fwd=approach(fwd,0,dt*6)
     if(fwd>56&&!this.boost)fwd=approach(fwd,56,dt*8.8)
     if(!this.boost)fwd-=Math.min(Math.max(fwd,0),dt*(Math.max(0,fwd)**2*.0024+d*4))
     if(this.offroad)fwd*=Math.exp(-dt*.8)
     fwd=clamp(fwd,-22,90)
     this.vx=fwd*sin(this.yaw)+lat*cos(this.yaw);this.vz=-fwd*cos(this.yaw)+lat*sin(this.yaw)
     this.roll=ease(this.roll,this.steer*.061*clamp(v/30,0,1),12,dt)
   }else{
     this.airTime+=dt;this.flip=Math.max(0,this.flip-dt)
     this.yaw+=this.steer*dt*1.92
     if(this.flip<=0){
       this.pitch=ease(this.pitch,throttle>0?(this.boost?.74:.235):throttle<0?-.67:0,2.8,dt)
       this.roll+=roll*dt*4.45
       if(!roll)this.roll=ease(wrap(this.roll),-this.steer*.46,3.5,dt)
     }else{this.pitch*=.975;this.roll*=.975}
     let acc=this.boost?46:0
     this.vx+=acc*sin(this.yaw)*cos(this.pitch)*dt
     this.vz-=acc*cos(this.yaw)*cos(this.pitch)*dt
     this.vy+=(acc*sin(this.pitch)-25-Math.max(0,this.y-this.ground-9)*1.5)*dt
     this.y+=this.vy*dt
     const k=Math.max(1,hypot(this.vx,this.vz)/94)
     this.vx/=k;this.vz/=k
   }
   this.x+=this.vx*dt;this.z+=this.vz*dt
   const q=R.nearest(this.x,this.z,s)
   this.s=q.s;this.u=q.offset
   let ground=q.y, ramp=null
   this.offroad=abs(this.u)>HALF
   if(this.offroad)ground=R.land(this.s,this.u,q.y)
   for(let r of R.ramps){
     if(this.s>=r.s-16&&this.s<=r.s&&abs(this.u-r.u)<2.94&&fwd>0){
      ramp=r;ground+=2.88+(this.s-r.s)*.18
     }
     if(r.ring&&!this.hit.has(r)&&abs(this.s-r.s-45)<25){
       const {x,y,z}=r.ring
       if(hypot(this.x-x,this.y+.62-y,this.z-z)<4.58){
         this.hit.add(r);this.hoops++;this.fuel=100;this.cue('lap','Sky ring  +100 boost')
       }
     }
   }
   if(!this.air&&this.ramp&&this.s>this.ramp.s&&fwd>9){
     this.air=true;this.canFlip=true;this.airTime=0;this.vy=14.9+fwd*sin(q.pitch);this.pitch=.29+q.pitch
     this.cue('jump','Launch')
   }
   this.ramp=ramp
   this.ground=ground
   if(!this.air||this.y<=ground&&this.vy<sin(q.pitch)*fwd){
      if(this.air){
        this.cue('land')
        if(this.airTime>.4)this.kick=Math.min(1,abs(this.vy)*.036)
        if(this.flip>0)this.flip=0
      }
      this.y=ground;this.air=false;this.vy=0
      this.pitch=ease(this.pitch,q.pitch*cos(this.yaw-q.a)+(ramp?.178:0),24,dt)
      this.airTime=0
   }
   const side=Math.sign(this.u),lim=HALF-.65
   const wall=guardRail(R.t,this.s,side)
   const atEdge=abs(this.u)>lim&&this.mode===2&&wall&&this.y<q.y+.88&&abs(this.u)<11.24
   if(abs(this.u)>lim&&(this.mode!==2||atEdge)){
     this.u=lim*side;this.x=q.x+this.u*q.c;this.z=q.z+this.u*q.d
     const impact=Math.max(0,side*(this.vx*q.c+this.vz*q.d))
     if(impact>0){
       this.vx-=impact*side*q.c*1.2;this.vz-=impact*side*q.d*1.2
       const correction=wrap(q.a-this.yaw)
       if(abs(correction)<1.8)this.yaw+=correction*.85
       if(this.crashCD<=0&&impact>3&&this.y-q.y<2){
         this.cue('crash');this.crashCD=.37;this.kick=Math.min(1,impact/20)
         const loss=1-Math.min(.36,impact*.013)
         this.vx*=loss;this.vz*=loss
       }
     }
   }
   if(this.mode===2&&abs(this.u)>HALF){
     // In free drive, a jump can carry the car past the rail onto the verge.
     if(wall&&abs(this.u)>11.24&&abs(this.u)<12.42&&this.y<q.y+.82){
       this.u=side*12.42;this.x=q.x+this.u*q.c;this.z=q.z+this.u*q.d
       const impact=Math.min(0,side*(this.vx*q.c+this.vz*q.d))
       this.vx-=1.32*impact*side*q.c;this.vz-=1.32*impact*side*q.d
     }
     const row=Math.floor(this.z/24)
     for(let cell=row-1;cell<=row+1;cell++)for(const obj of R.obstacles?.get(cell)||[]){
       if(this.y>obj.top)continue
       const dx=this.x-obj.x,dz=this.z-obj.z,dist=hypot(dx,dz)
       if(dist>=obj.radius||dist<.001)continue
       const nx=dx/dist,nz=dz/dist
       this.x+=nx*(obj.radius-dist);this.z+=nz*(obj.radius-dist)
       const hit=Math.min(0,this.vx*nx+this.vz*nz)
       this.vx-=hit*1.24*nx;this.vz-=hit*1.24*nz
       if(hit<-4&&this.crashCD<=0){this.cue('crash');this.kick=.5;this.crashCD=.6}
     }
   }
   this.speed=hypot(this.vx,this.vz)*(this.vx*sin(this.yaw)-this.vz*cos(this.yaw)<0?-1:1)
   this.peak=Math.max(this.peak,this.speed)
   if(this.s<-85||this.s>R.length+138||abs(this.u)>(R.t.biome==='city'?20:37)||this.y<-4.7||this.y>ground+110){
     this.recover();return
   }
   for(let pad of R.pads){
     if(abs(pad.s-this.s)<3.5&&abs(pad.u-this.u)<2.45&&!this.air&&this.lastPad!==pad){
       this.lastPad=pad;this.fuel=Math.min(100,this.fuel+35);this.padPower=.44;this.cue('pad','Boost pad')
     }
   }
   if(this.lastPad&&abs(this.s-this.lastPad.s)>15)this.lastPad=null
   if(this.mode!==2&&this.s>=R.checks[this.next]){
      this.next++
      if(this.next===R.checks.length){this.complete=true;this.cue('finish')}
      else this.cue('checkpoint','Checkpoint '+this.next+' / '+(R.checks.length-1))
   }
   this.rivals(dt)
 }
 rivals(dt){
   let rank=1
   const {R}=this
   for(let b of this.bots){
     const {i,s}=b,start=R.frame(s),target=R.frame(s+29)
     const turn=abs(target.a-start.a)
     const pace=R.id===0?54:R.id===1||R.id===3?58:62
     b.boost=sin(this.time*.86+i*4)> .8&&turn<.2
     let desired=(pace+sin(this.time+i)*1.7)*b.skill+(b.boost?14:0)-turn*22
     b.v=approach(b.v,desired,dt*(b.v>desired?22:b.boost?24:14+i*.4))
     b.s=Math.min(R.length+146,b.s+b.v*dt)
     if(b.s>this.s)rank++
     let lane=[3.8,-6.1,6.5,-2.5,2.2][i]+sin(.0093*b.s+i*2.4)*1.76
     if(abs(b.s-this.s)<12&&abs(b.u-this.u)<2.72){
       lane=clamp(this.u+(b.u>=this.u?3:-3),-8,8)
       if(abs(b.s-this.s)<4.6&&abs(b.u-this.u)<2.03&&this.y-start.y<1.72&&b.air<1.2){
         b.u=approach(b.u,lane,dt*10)
         if(this.crashCD<=0&&abs(this.speed-b.v)>5){
           this.cue('crash');this.kick=.27;this.crashCD=.62
           if(this.speed>b.v){this.vx*=.936;this.vz*=.936}
         }
       }
     }
     b.u=approach(b.u,lane,dt*3.7)
     b.pos=R.frame(b.s,b.u);b.air=0
     for(let r of R.ramps){
        const d=b.s-r.s
        if(abs(b.u-r.u)<3.1&&d>=-16&&d<64)b.air=d<0?(d+16)*.18:Math.max(0,2.88+.263*d-.005*d*d)
     }
   }
   this.place=rank
 }
}
