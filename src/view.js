import * as T from 'three'
import {createWorld,disposeTree} from './world.js'
import {route,V,clamp,mix,smooth} from './routes.js'
import {createCar} from './car.js'
import {paint,haloTexture} from './art.js'
import {wrap} from './drive.js'
import {wake} from './velocity.js'

const {sin,cos,abs,PI}=Math
const up=new V(0,1,0)
const botColors=[0x2676ff,0xf9af17,0x8e41ed,0xd7ff26,0x1acfb6]
function vehicle(scene,opt){
 const car=createCar(opt);scene.add(car)
 const shade=new T.Mesh(new T.PlaneGeometry(3.65,6.52),new T.MeshBasicMaterial({
   color:0x00020b,map:paint(128,256,(c,w,h)=>{
     c.fillStyle='white'
     c.filter='blur(10px)';c.fillRect(22,34,84,192)
     c.filter='blur(4px)';c.fillRect(33,50,62,156)
   }),transparent:true,depthWrite:false,opacity:.88}))
 shade.renderOrder=1;scene.add(shade)
 return {car,shade,pose(x,y,z,a,p,roll,h,groundPitch=p){
  car.position.set(x,y+.042,z);car.rotation.set(p,-a,roll,'YXZ')
  shade.position.set(x,h+.068,z)
  shade.rotation.set(-PI/2+groundPitch,-a,0,'YXZ')
  shade.material.opacity=clamp(.86/(1+abs(y-h)*.42),.05,.86)
 },destroy(){scene.remove(car,shade);disposeTree(car);disposeTree(shade)}}
}
function particles(scene){
 const count=130,coords=new Float32Array(count*3),colors=new Float32Array(count*3)
 const sparks=Array.from({length:count},()=>({p:new V(),v:new V(),life:0}))
 const geo=new T.BufferGeometry(),map=haloTexture()
 geo.setAttribute('position',new T.BufferAttribute(coords,3))
 geo.setAttribute('color',new T.BufferAttribute(colors,3))
 const mat=new T.PointsMaterial({map,color:0xffffff,vertexColors:true,size:.63,transparent:true,toneMapped:false,depthWrite:false,blending:T.AdditiveBlending})
 const points=new T.Points(geo,mat)
 points.frustumCulled=false;scene.add(points)
 let index=0
 return (p,dt)=>{
   const boost=p.boost,slide=p.drift>.3&&!p.air
   const a=p.yaw,sa=sin(a),ca=cos(a)
   if(boost||slide||p.kick>.55){
     for(let k=0;k<(boost?6:4);k++){
       const s=sparks[(index++)%count], d=(k%2?1:-1)*(boost?.52:.92)
       const f=boost?2.65:1.7
       s.p.set(p.x+ca*d-f*sa,p.y+(boost?.46:.19)-sin(p.pitch)*f,p.z+sa*d+ca*f)
       s.v.set(Math.random()*3-1.5-sa*3,Math.random()*3-.42,Math.random()*3-1.5+ca*3)
       s.life=.23+Math.random()*.22;s.type=boost?1:slide?2:3
     }
   }
   let alive=false
   for(let i=0;i<count;i++){
    const s=sparks[i],k=i*3
    s.life-=dt
    if(s.life>0){
      alive=true;s.p.addScaledVector(s.v,dt);s.p.toArray(coords,k)
      const f=s.life*1.8
      colors[k]=f*(s.type===1?.09:s.type===2?.15:1);colors[k+1]=f*(s.type===1?.63:s.type===2?.16:.38);colors[k+2]=f*(s.type===1?1:s.type===2?.19:.09)
    }else colors[k]=colors[k+1]=colors[k+2]=0
   }
   geo.attributes.position.needsUpdate=true;geo.attributes.color.needsUpdate=true;points.visible=alive
 }
}
export class View{
 constructor(canvas,options){
   this.el=canvas;this.options=options
   this.cam=new T.PerspectiveCamera(42,1,.13,2200)
   const r=this.r=new T.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance',alpha:false})
   r.shadowMap.enabled=true;r.shadowMap.type=T.PCFSoftShadowMap
   r.toneMapping=T.ACESFilmicToneMapping;r.toneMappingExposure=1.035
   this.orbit=0;this.still=false;this.scale=1
   this.resize()
 }
 resize(){
   this.w=innerWidth;this.h=innerHeight
   const ratio=Math.min(devicePixelRatio,1.65,Math.sqrt(2480000/(this.w*this.h)))
   this.r.shadowMap.enabled=this.scale>.66
   this.r.setPixelRatio(ratio*this.scale)
   this.r.setSize(this.w,this.h,false)
   this.cam.aspect=this.w/this.h;this.cam.updateProjectionMatrix()
   this.still=false
 }
 load(id){
   if(this.R&&id===this.R.id)return
   if(this.world){disposeTree(this.world.scene);this.r.renderLists.dispose()}
   const R=this.R=route(id),w=this.world=createWorld(R)
   this.player=null;this.bots=[]
   this.fumes=particles(w.scene)
   this.wake=wake(w.scene)
   this.light=new T.SpotLight(0xe0efff,nightIntensity(R.t),52,.54,.74,1.1)
   this.light2=new T.PointLight(0xff3355,R.t.night?6:0,4,1.7)
   w.scene.add(this.light,this.light.target,this.light2)
   this.paint()
   return R
 }
 paint(){
   if(this.player)this.player.destroy()
   this.player=vehicle(this.world.scene,{color:this.options.tint(),variant:this.options.car})
   this.still=false
 }
 reset(run){
   while(this.bots.length>run.bots.length)this.bots.pop().destroy()
   for(let i=this.bots.length;i<run.bots.length;i++)this.bots.push(vehicle(this.world.scene,{color:botColors[i],variant:(2+i)%3,low:true}))
   this.still=false;this.snap=true
   this.cam.clearViewOffset()
   this.cam.aspect=this.w/this.h
   this.fumes(run,1)
 }
 garage(time,drag){
   if(this.still)return
   this.still=true
   for(let e of this.bots)e.car.visible=e.shade.visible=false
   const R=this.R,w=this.world,p=this.player,c=this.cam,a=this.w/this.h,portrait=a<.9
   const turn=drag?this.orbit:0
   const angle=.53+turn
   const target=portrait?.64:.79, dist=6.33
   c.position.set(dist*sin(angle),1.36,dist*cos(angle))
   c.lookAt(0,target,0)
   const tan=portrait?.39*1.34/a:Math.max(this.h<560?.437:.386,.368*1.77/a)
   c.fov=Math.atan(tan)*360/PI
   c.setViewOffset(this.w,this.h,-this.w*(portrait?.065:drag?.138+.045*sin(2*angle):.192),-this.h*(portrait?.024:this.h<560?-.091:-.068),this.w,this.h)
   p.pose(0,0,0,0,0,0,0)
   this.fumes({boost:false,drift:0,kick:0},1);this.wake(c,0,false,1)
   p.car.userData.update({time,night:R.t.night})
   this.lighting(0,0,0,0,0,0,false)
   w.update(c,p.car.position,time)
   this.r.render(w.scene,c)
 }
 lighting(x,y,z,sa,ca,dy,brake){
   if(!this.R.t.night)return
   if(sa===0&&ca===0)ca=1
   this.light.position.set(x+sa*2,y+1,z-ca*2)
   this.light.target.position.set(x+sa*15,y+dy*15-.58,z-ca*15)
   this.light2.position.set(x-sa*2.65,y+.47,z+ca*2.65);this.light2.intensity=brake?12:4
 }
 race(P,time,dt,camMode){
   const {cam:c,R,world:w,player:obj}=this
   this.still=false
   const night=R.t.night
   const speed=abs(P.speed),a=P.yaw,sa=sin(a),ca=cos(a)
   const flip=P.flip>0?smooth(1-P.flip/.56)*2*PI:0
   const pitch=P.pitch+flip*(P.flipPitch||0),roll=P.roll+flip*(P.flipRoll||0)
   const incline=R.frame(P.s).pitch
   obj.pose(P.x,P.y,P.z,a,pitch,roll,P.ground,incline*cos(a-P.angle)+(P.ramp?.178:0))
   if(flip)obj.car.position.y+=.85*(1-cos(flip))
   obj.car.userData.update({speed:P.speed,steer:P.steer,boost:P.boost,brake:P.brake,time,night})
   this.lighting(P.x,P.y,P.z,sa,ca,incline,P.brake)
   for(let b of P.bots){
     const v=this.bots[b.i],q=b.pos
     v.car.visible=v.shade.visible=abs(P.s-b.s)<240
     if(v.car.visible){
       v.pose(q.x,q.y+b.air,q.z,q.a,q.pitch,0,q.y)
       v.car.userData.update({time,speed:b.v,boost:b.boost,night})
     }
   }
   this.fumes(P,dt)
   let aim=a+wrap(P.angle-a)*(P.wrong?0:.18)
   if(this.snap){
     this.camYaw=aim;this.camTilt=incline;this.camLift=0;this.camFov=60;this.snap=false
   }
   this.camYaw+=wrap(aim-this.camYaw)*(1-Math.exp(-dt*9))
   this.camTilt=mix(this.camTilt,incline,1-Math.exp(-dt*7))
   const climb=clamp(P.y-P.ground,0,10)
   this.camLift=mix(this.camLift,climb,1-Math.exp(-dt*6.7))
   const yaw=this.camYaw
   const d=[7.15,9.8,5.72][camMode]+speed*.007
   const lift=[3.25,5.25,1.95][camMode]+this.camLift*.155
   const j=P.kick*.17+(P.boost?.022:0)
   const sy=sin(yaw),cy=cos(yaw)
   const base=P.y-.28*(climb-this.camLift)
   c.position.set(P.x-d*sy+(Math.random()-.5)*j,base+lift-d*this.camTilt+(Math.random()-.5)*j,P.z+d*cy)
   c.lookAt(P.x+6*sy,base+.76+this.camTilt*6-.26*this.camLift,P.z-6*cy)
   c.rotateZ(-P.steer*.033*clamp(speed/45,0,1))
   this.camFov=mix(this.camFov,55+Math.min(12,speed*.154)+(P.boost?6:0)+(this.w<this.h?13:0),1-Math.exp(-dt*5))
   c.fov=this.camFov;c.updateProjectionMatrix()
   this.wake(c,speed,P.boost,dt)
   w.update(c,obj.car.position,time)
   this.r.render(w.scene,c)
 }
}
function nightIntensity(t){return t.night?66:0}
