import * as T from 'three'
import {randomSeed,clamp} from './routes.js'

// Short motion streaks occupy the periphery as the turbine reaches full speed.
export function wake(scene){
 const rand=randomSeed(224),n=74,positions=new Float32Array(n*6),colors=new Float32Array(n*6)
 const geometry=new T.BufferGeometry()
 geometry.setAttribute('position',new T.BufferAttribute(positions,3))
 geometry.setAttribute('color',new T.BufferAttribute(colors,3))
 const material=new T.LineBasicMaterial({vertexColors:true,transparent:true,depthTest:false,depthWrite:false,blending:T.AdditiveBlending,toneMapped:false,fog:false})
 const lines=new T.LineSegments(geometry,material)
 lines.frustumCulled=false;lines.renderOrder=8
 const rays=Array.from({length:n},(_,i)=>{
   const angle=rand()*6.283185
   const x=Math.cos(angle),y=Math.sin(angle)*.87
   const strength=.27+rand()*.65
   colors.set([.02,.03,.05,.5*strength,.93*strength,strength],i*6)
   return {x,y,phase:rand(),rate:.95+rand()*.9,l:.04+.17*rand()}
 })
 lines.visible=false;scene.add(lines)
 let strength=0
 return (cam,speed,boost,dt)=>{
   const v=clamp((speed-40)/48,0,1)
   strength+=(v*(boost?.65:.23)-strength)*(1-Math.exp(-dt*7))
   lines.visible=strength>.018
   if(!lines.visible)return
   const sz=Math.tan(cam.fov*Math.PI/360)
   for(let i=0;i<n;i++){
     const ray=rays[i]
     ray.phase=(ray.phase+dt*ray.rate)%1
     const r=.52+.97*ray.phase,q=r+ray.l*v
     const x=ray.x*sz*cam.aspect,y=ray.y*sz
     positions.set([x*r,y*r,-1,x*q,y*q,-1],i*6)
   }
   geometry.attributes.position.needsUpdate=true
   lines.position.copy(cam.position);lines.quaternion.copy(cam.quaternion)
   material.opacity=strength
 }
}
