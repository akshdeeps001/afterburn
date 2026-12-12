import * as T from 'three'
import {randomSeed,clamp} from './routes.js'

export function paint(w,h,draw,repeat=false){
 const el=document.createElement('canvas')
 el.width=w;el.height=h
 const ctx=el.getContext('2d')
 draw(ctx,w,h)
 const tex=new T.CanvasTexture(el)
 tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=8
 if(repeat)tex.wrapT=tex.wrapS=T.RepeatWrapping
 return tex
}
export function haloTexture(){
 return paint(128,128,(c)=>{
   const g=c.createRadialGradient(64,64,0,64,64,64)
   for(const [i,a] of [[0,1],[.12,.8],[.32,.32],[.62,.08],[1,0]])g.addColorStop(i,`rgba(255,255,255,`+a+')')
   c.fillStyle=g;c.fillRect(0,0,128,128)
 })
}
export function asphalt(t){
 const rand=randomSeed(71)
 return paint(1024,1024,(c,w,h)=>{
   const img=c.createImageData(w,h),data=img.data
   for(let x=0;x<w;x++){
     const edge=Math.min(x,w-x),tone=(rand()-.5)*4+Math.sin(x*.103)*1.8+Math.cos(x*.264)*.9
     for(let y=0;y<h;y++){
       const idx=(y*w+x)*4
       const f=(rand()+rand()+rand()-1.5)*(rand()<.04?88:31)
       const n=tone+Math.cos(x*.024+y*.005)*1.8+Math.sin(y*.074)*.9+Math.sin(x*.05)*2+f
       const b=(t.night?55:76)+n+Math.min(25,Math.max(0,24-edge))*.68
       data[idx]=b*.92;data[idx+1]=b*.97;data[idx+2]=b*1.03;data[idx+3]=255
     }
   }
   c.putImageData(img,0,0)
   for(let i=0;i<11000;i++){
     c.fillStyle=rand()>.47?'#17162314':'#a3aabd19';c.fillRect(rand()*w,rand()*h,rand()*2,rand()*7)
   }
   function line(x,y,a,b,color){c.fillStyle=color;c.fillRect(x,y,a,b)}
   for(const x of [22,w-31])line(x,0,9,h,'#eee9db')
   if(t.biome==='coast'||t.biome==='mesa'){
    for(let x of [502,517])line(x,0,6,h,'#ffbf35')
   }else{ for(let x of [504,515])line(x,0,5,h,'#c9ccca') }
   for(const x of [257,759])for(let y=0;y<h;y+=512)line(x,y+96,8,165,'#e6e3d8')
   for(let x of [51,478,546,973])for(let y=0;y<h;y+=256){
     line(x,y,7,11,'#16171a');line(x+1,y+1,5,7,'#f3d89f')
   }
   for(let i=0;i<16000;i++)line(rand()*w,rand()*h,1+rand()*2,1+rand()*4,'#282b4130')
   for(let i=0;i<8;i++){
     c.strokeStyle='rgba(14,14,19,.085)';c.lineWidth=rand()*9+5
     const x=Math.floor(rand()*4)*241+106, offset=rand()*50-25
     c.beginPath();c.moveTo(x,0);c.bezierCurveTo(x+offset,338,x-offset,684,x,h);c.stroke()
   }
 },true)
}
export function groundTexture(){
 return paint(256,256,(c,w,h)=>{
   const rng=randomSeed(991)
   c.fillStyle='#e2e2e2';c.fillRect(0,0,w,h)
   for(let i=0;i<13000;i++){
    c.fillStyle=i%2?'#ffffff60':'#342d2330'
    c.fillRect(rng()*w,rng()*h,rng()*7,rng()*4)
   }
 },true)
}
export function sign(type,t){
 return paint(type==='flag'?128:1024,type==='flag'?512:128,(c,w,h)=>{
  if(type==='flag'){c.translate(0,h);c.rotate(-Math.PI/2);w=512;h=128}
  const finish=type==='finish',flag=type==='flag',arrow=type==='bend'
  const col=t.biome==='pass'?'#41ebff':t.biome==='city'?'#f44694':'#ffea29'
  c.fillStyle=flag?col:'#11151e';c.fillRect(0,0,w,h)
  if(arrow){
   c.fillStyle=col
   for(let i=0;i<8;i++){c.beginPath();for(let [x,y]of[[0,0],[70,0],[118,64],[70,128],[0,128],[48,64]])c.lineTo(x+i*128,y);c.fill()}
   return
  }
  if(finish){
   c.fillStyle='#f5fff9'
   for(let x=0;x<32;x++)for(let y=0;y<4;y++)if((x+y)%2===0&&(x<8||x>23))c.fillRect(x*32,y*32,32,32)
  }else if(!flag){c.fillStyle=col;c.fillRect(0,0,205,128);c.fillRect(819,0,205,128)}
  c.textAlign='center';c.textBaseline='middle'
  c.fillStyle=flag?'#0a0d16':'#fff'
  c.font='italic 900 '+(flag?78:finish?105:86)+'px Condensed, Arial'
  c.fillText(flag?'AFTERBURN':finish?'FINISH':'CHECKPOINT',w/2,57)
 })
}
export function studio(t){
 const night=t.night
 const texture=paint(1024,512,(c,w,h)=>{
   const g=c.createLinearGradient(0,0,0,h)
   for(let [v,col]of[[0,t.sky[0]],[.28,t.sky[1]],[.425,t.sky[2]],[.493,t.sky[3]],[.496,night?'#27263c':'#373b49'],[.6,night?'#090c1d':'#252730'],[1,'#0b0d11']])g.addColorStop(v,col)
   c.fillStyle=g;c.fillRect(0,0,w,h)
   const rng=randomSeed(56)
   for(let i=0;i<90;i++){
     let x=rng()*w,l=rng()*60,b=rng()*38+7
     c.fillStyle=rng()>.6?'#222a35':night?'#0c0c1e':'#555f6a'
     c.fillRect(x,257-b,l,b)
     if(night){c.fillStyle=i%2?'#02dbfa':'#fb2b81';c.fillRect(x,257-b,2,b);c.fillRect(x,257-b,l,3)}
   }
   for(let i=0;i<17;i++){
     c.fillStyle=night?['#3266ff','#ef1b66','#11edff'][i%3]:'#ffffff'
     c.fillRect(rng()*w,143+rng()*84,17+rng()*168,3+17*rng())
   }
 })
 texture.mapping=T.EquirectangularReflectionMapping
 return texture
}
export function skyBox(t){
 const rng=randomSeed(981)
 const a=new Uint8Array(256*256)
 for(let i=0;i<a.length;i++)a[i]=rng()*256
 const noise=new T.DataTexture(a,256,256,T.RedFormat)
 noise.wrapS=noise.wrapT=T.RepeatWrapping
 noise.minFilter=noise.magFilter=T.LinearFilter;noise.needsUpdate=true
 const sun=t.biome==='pass'?[-.56,.26,-.83]:[-.34,t.biome==='mesa'?.14:.42,-.9]
 const mat=new T.ShaderMaterial({
   depthWrite:false, side:T.BackSide,
   uniforms:{sky:{value:t.sky.map(c=>new T.Color(c).convertLinearToSRGB())},night:{value:+t.night},tex:{value:noise},lightDir:{value:new T.Vector3(...sun).normalize()}},
   vertexShader:`varying vec3 dir;
    void main(){
     dir=position;
     gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
     gl_Position.z=gl_Position.w;
    }`,
   fragmentShader:`varying vec3 dir;uniform vec3 sky[4], lightDir;uniform sampler2D tex; uniform float night;
   float noise(vec2 xy){return texture2D(tex,xy/256.).r;}
   float fbm(vec2 p){
     float sum=0.,a=.52;
     for(int i=0;i<6;i++){
       sum+=a*noise(p);p=mat2(1.72,1.12,-1.12,1.72)*p;a*=.51;
     }
     return sum;
   }
   void main(){
     vec3 d=normalize(dir);float h=max(d.y,0.);
     vec3 c=mix(sky[3],sky[2],smoothstep(-.11,.09,h));
     c=mix(c,sky[1],smoothstep(.035,.32,h)); c=mix(c,sky[0],smoothstep(.21,.68,h));
     float r=length(d-lightDir);
     vec3 lamp=mix(vec3(1.,.84,.57),vec3(.58,.85,1.),night);
     c+=lamp*(.15*exp(-3.*r)+.35*exp(-10.*r)+.32*exp(-34.*r));
     c=mix(c,mix(vec3(1.,1.,.9),vec3(.85,.94,1.),night),1.-smoothstep(.033,.035,r));
     vec2 p=d.xz/(h+.037);
     if(night>.5){
       vec2 s=d.xy/(.6+abs(d.z))*490.;
       float star=step(.989,noise(floor(s)+.5))*(1.-smoothstep(.02,.46,length(fract(s)-.5)));
       c+=star*smoothstep(.05,.3,h)*.94;
     }
     if(d.y>0.){
      p=p*1.53+vec2(64.4,119.);
      float f=fbm(p);float edge=smoothstep(.496,.595,f);
      float clouds=edge*smoothstep(.01,.10,h)*(1.-smoothstep(.38,.89,h));
      vec3 sh=mix(mix(sky[2],vec3(.78,.82,.94),.44),sky[2],night);
      vec3 cloud=mix(sh,mix(vec3(1.,.99,.97),sky[1],night),smoothstep(.47,.62,f+.12*(f-fbm(p+.28))));
      c=mix(c,cloud,clouds*mix(.91,.29,night));
     }
     gl_FragColor=vec4(c,1.);
   }`})
 const sky=new T.Mesh(new T.SphereGeometry(1500,32,16),mat);sky.frustumCulled=false;sky.renderOrder=-100
 return sky
}
