import * as THREE from 'three'

export const tracks=[
  {name:'Azure Coast', biome:'coast',difficulty:'Easy',night:false, seed:196, sky:['#0863c8','#32b2f5','#bcf2ff','#fff1cf'],fog:0xc0e6f3,sun:0xffebc9,accent:0xff4830,water:0x10aec2, dirt:[0xbdaa79,0x91ae4b,0x517d35], stone:0xc19369,
   path:[0,0,24,47,-5,-42,-16,48,15,-41,-10,14,-26,-60,-3,56,25,5,-41,0,0],step:182},
  {name:'Ember Mesa',biome:'mesa',difficulty:'Medium',night:false,seed:412,sky:['#632f70','#ec7375','#ffa266','#ffe096'],fog:0xf1a580,sun:0xffba77,accent:0x23ecd9,water:0x328596,dirt:[0xd38851,0xd07641,0xac4f30],stone:0xb45539,
   path:[0,0,-35,-56,30,64,-25,-58,12,50,-2,-42,27,52,-32,-60,-17,9,-38,3,55,14,-28,-22,0],step:166},
  {name:'Alpine Rush',biome:'alpine',difficulty:'Hard',night:false,seed:905,sky:['#2257a1','#5896dc','#bfdeff','#fff9f4'],fog:0xc6deed,sun:0xfff3dc,accent:0xff383d,water:0x267b99,dirt:[0xb3be86,0x81a049,0x4e8154],stone:0x899293,
   path:[0,0,38,64,-33,-68,-40,34,-12,-53,48,61,-32,-67,-23,53,42,-58,-42,59,26,-44,30,63,-12,-37,0],step:155},
  {name:'Neon Harbor',biome:'city',difficulty:'Medium',night:true,seed:910,sky:['#080b2d','#1c1657','#702a84','#fc589f'],fog:0x412564,sun:0x96afff,accent:0xff207e,water:0x272453,dirt:[0x2b2c46,0x27364b,0x262443],stone:0x544669,
   path:[0,0,-28,5,44,44,-40,-36,5,5,62,-12,-62,12,47,-24,-35,24,60,-25,-44,-37,22,0,0],step:183},
  {name:'Midnight Pass',biome:'pass',difficulty:'Hard',night:true,seed:123,sky:['#050a27','#0e2964','#245792','#598dc2'],fog:0x244577,sun:0x8ccaff,accent:0x14ebff,water:0x092858,dirt:[0x3c463e,0x405346,0x274243],stone:0x536480,
   path:[0,0,38,22,-47,38,67,-45,-48,23,-20,-68,22,64,-25,-45,39,61,-28,33,69,-44,-60,20,60,-8,-24,35,15,0],step:159}
]
export const clamp=(n,a,b)=>Math.max(a,Math.min(b,n))
export const mix=(a,b,t)=>a+(b-a)*t
export const smooth=n=>{n=clamp(n,0,1);return n*n*(3-2*n)}
export function randomSeed(seed){
 return ()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)
}
const {sin,cos}=Math
export const HALF=10.6, START=-170, GAP=2
export function route(id){
 const t=tracks[id], length=t.step*(t.path.length-1), end=length+280
 const {biome}=t, alpine=biome==='alpine'||biome==='pass',city=biome==='city',mesa=biome==='mesa'
 const pts=[]
 const slope=s=>{const n=clamp(s/t.step+.23,0,t.path.length-1.001),i=Math.floor(n)
   return mix(t.path[i],t.path[i+1],smooth(n-i))*Math.PI/180}
 const hill=s=>smooth((s-42)/190)*((alpine?22:city?5:11)*(0.995+sin(s/146+id)*0.64+0.33*sin(s/68))+2.1*sin(s/46))
 let x=0,z=-START
 for(let s=START;s<=end+GAP;s+=GAP){
   const a=slope(s), y=hill(s)
   pts.push({x,y,z,a,s,c:cos(a),d:sin(a),pitch:Math.atan((hill(s+.5)-hill(s-.5)))})
   x+=sin(slope(s+1))*GAP;z-=cos(slope(s+1))*GAP
 }
 function frame(s,offset=0){
   const n=clamp((s-START)/GAP,0,pts.length-1.0001),i=Math.floor(n),w=n-i,p=pts[i],q=pts[i+1]
   const a=mix(p.a,q.a,w),c=cos(a),d=sin(a)
   return {x:mix(p.x,q.x,w)+offset*c,y:mix(p.y,q.y,w),z:mix(p.z,q.z,w)+offset*d,s,a,c,d,pitch:mix(p.pitch,q.pitch,w)}
 }
 function nearest(x,z,prev) {
   let s=prev
   for(let i=0;i<4;i++){
    const p=frame(s), e=(x-p.x)*p.d-(z-p.z)*p.c
    s=clamp(s+e,START+2,end-2)
    if(Math.abs(e)<.03)break
   }
   const p=frame(s)
   p.offset=(x-p.x)*p.c+(z-p.z)*p.d
   return p
 }
 function land(s,u,y=hill(s)){
   const dist=Math.abs(u)-HALF, k=smooth((dist-1)/15), n=Math.sin(.021*s)+Math.cos(.008*s)
   if(dist<=0)return y
   if(city)return y-.08-k*(u<0&&Math.cos(s/156)>.15?12:1)
   if(!mesa&&u<0)return y-.08-k*(Math.max(0,Math.cos(s/217)+.28)*Math.min(38,dist*.9)+1)
   return y-.08+k*((mesa?1.6:4)+n*(mesa?1:2.5)+sin(s/15+u/8)*1.1+Math.max(dist-20,0)*(mesa?.04:.29)*(1+.7*cos(s/100)))
 }
 const pads=[], ramps=[]
 for(let s=61,i=0;s<length-64;s+=148,i++){
    pads.push({s,u:[-3.75,3.75,0,5,-4,-6,3,0][(i+id)%8]})
    if(i%3===1)pads.push({s,u:-pads[pads.length-1].u||-5.6})
 }
 for(let s=116,i=0;s<length-168;s+=424,i++){
   let d=s,best=1e5
   for(let k=s-14;k<s+135;k+=5){const c=Math.abs(slope(k+49)-slope(k))+Math.abs(slope(k)-slope(k-14))+.3*Math.abs(hill(k+44)-hill(k))*.1
     if(c<best){d=k;best=c}}
   const u=[3.6,-3.6,0,-4,4][(i+id)%5]
   ramps.push({s:d,u})
 }
 const checks=[]; for(let s=400;s<length-180;s+=400)checks.push(s)
 checks.push(length)
 return {t,id,length,end,pts,frame,nearest,land,checks,pads:pads.filter(p=>!ramps.some(r=>Math.abs(r.s-p.s)<22)),ramps,hill}
}
export function guardRail(t,s,side){
 const line=Math.floor(s/6)*6
 return !(line>45&&(t.biome==='mesa'||t.biome==='alpine')&&Math.cos(line*.036+side)>.24)
}
export const V=THREE.Vector3
