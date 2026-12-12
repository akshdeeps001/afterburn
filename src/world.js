import * as T from 'three'
import {HALF,START,V,randomSeed,clamp,mix,guardRail} from './routes.js'
import {paint,sign,asphalt,groundTexture,skyBox,studio,haloTexture} from './art.js'
import {plantTrees} from './trees.js'
import {addBuildings} from './architecture.js'

const {PI,sin,cos,abs,sqrt}=Math, tau=PI*2
const color=c=>new T.Color(c)
const basic=opt=>new T.MeshBasicMaterial({toneMapped:false,...opt})
const matte=opt=>new T.MeshLambertMaterial(opt)

function mesh(scene,geometry,material,shadows=false){
 const m=new T.Mesh(geometry,material)
 m.receiveShadow=true;m.castShadow=shadows
 scene.add(m);return m
}

function batches(scene){
 const dummy=new T.Object3D(), groups=new Map()
 const cube=new T.BoxGeometry(), rock=new T.DodecahedronGeometry(1,0)
 const opaque=matte(), bright=basic(), yUp=new V(0,1,0)
 function stamp(geo,mat,c,x,y,z,w,h,l,angle=0,pitch=0,roll=0){
   dummy.position.set(x,y,z);dummy.scale.set(w,h,l)
   if(angle.isQuaternion)dummy.quaternion.copy(angle)
   else dummy.rotation.set(pitch,-angle,roll,'YXZ')
   dummy.updateMatrix()
   let key=geo.uuid+mat.uuid+Math.floor((z+70)/420)
   let g=groups.get(key)
   if(!g){g={geo,mat,items:[]};groups.set(key,g)}
   g.items.push([dummy.matrix.clone(),color(c)])
 }
 function box(c,x,y,z,w,h,l,a=0,lit=false,p=0,r=0){stamp(cube,lit?bright:opaque,c,x,y,z,w,h,l,a,p,r)}
 function beam(c,p,q,w,r=w,lit=false){
   const v=q.clone().sub(p),h=v.length(),a=p.clone().lerp(q,.5)
   box(c,a.x,a.y,a.z,w,h,r,new T.Quaternion().setFromUnitVectors(yUp,v.normalize()),lit)
 }
 function finish(){
  for(const {items,geo,mat} of groups.values()){
   const m=new T.InstancedMesh(geo,mat,items.length)
   items.forEach(([matrix,tint],i)=>{m.setMatrixAt(i,matrix);m.setColorAt(i,tint)})
   m.castShadow=m.receiveShadow=mat===opaque
   m.computeBoundingSphere();scene.add(m)
  }
 }
 return {stamp,box,beam,rock,opaque,bright,finish}
}

function patch(scene,m,rows,cols,fn){
 const positions=[],uv=[],colors=[],indices=[]
 for(let r=0;r<=rows;r++){
   for(let j=0;j<=cols;j++){
     const [x,y,z,u,v,c]=fn(r,j)
     positions.push(x,y,z);uv.push(u,v)
     if(c)colors.push(c.r,c.g,c.b)
     if(r===rows||j===cols)continue
     const a=r*(cols+1)+j,b=a+cols+1
     indices.push(a,a+1,b,b,a+1,b+1)
   }
 }
 const g=new T.BufferGeometry()
 for(const [name,array,size] of [['position',positions,3],['uv',uv,2],['color',colors,3]]){
   if(array.length)g.setAttribute(name,new T.Float32BufferAttribute(array,size))
 }
 g.setIndex(indices);g.computeVertexNormals()
 return mesh(scene,g,m)
}
function roadway(scene,R,B){
 const {t,frame,end,land}=R,night=t.night,city=t.biome==='city'
 const asphaltMat=new T.MeshStandardMaterial({map:asphalt(t),roughness:night?.48:.87,metalness:night?.24:.03,envMapIntensity:night?.94:.26})
 const soil=matte({vertexColors:true,map:groundTexture(),side:T.DoubleSide})
 const shoulder=matte({vertexColors:true,side:T.DoubleSide})
 const paintTint=night?0xa0aaee:0xf6edd9, rng=randomSeed(63)
 const offsets=[0,1.8,4,7,10,14,19,25,32,41,55,72,95]
 for(let start=START;start<end;start+=240){
  const rows=Math.ceil(Math.min(240,end-start)/2)
  patch(scene,asphaltMat,rows,1,(i,j)=>{
    let s=start+i*2,p=frame(s,j?HALF:-HALF)
    return [p.x,p.y,p.z,j,s/21.2]
  })
  for(let dir of [-1,1]){
   patch(scene,soil,rows/2|0,offsets.length-1,(i,j)=>{
    if(dir===-1)j=offsets.length-1-j
    let s=start+i*4,u=dir*(HALF+offsets[j]),p=frame(s,u),y=land(s,u,p.y)
    if(j>=offsets.length-2)y-=j===offsets.length-1?58:9
    let col=color(t.dirt[0]).lerp(color(t.dirt[1]),clamp((j-1)/4,0,1)).lerp(color(t.dirt[2]),clamp(.11*(j-4)+.2*sin(s*.061),0,1)).multiplyScalar(.88+rng()*.23)
    return [p.x,y-.07,p.z,u/7,s/7,col]
   })
   for(let i=0;i<rows;i+=2){
    const s=start+2*i
    const tint=Math.floor(s/4)%2===0?paintTint:t.accent
    patchCurb(frame,B,s,dir,tint,city)
   }
  }
 }
 const {box,beam,stamp}=B
 const banner=basic({map:sign('flag',t),side:T.DoubleSide})
 const bigFlag=new T.PlaneGeometry(1,1)
 const bend=basic({map:sign('bend',t),side:T.DoubleSide})
 const gateMaterials=[basic({map:sign('checkpoint',t),side:T.DoubleSide}),basic({map:sign('finish',t),side:T.DoubleSide})]
 const neon=city?0xff347e:night?0x24e6fb:0xffe721
 const railCol=night?0x485672:0xbcc3ca
 const light=basic({map:haloTexture(),blending:T.AdditiveBlending,depthWrite:false,transparent:true,side:T.DoubleSide})
 const glows=basic({map:paint(128,128,c=>{
   const g=c.createRadialGradient(64,64,0,64,64,64)
   for(const [i,v]of[[0,.58],[.36,.34],[.7,.14],[1,0]])g.addColorStop(i,'rgba(255,255,255,'+v+')')
   c.fillStyle=g;c.fillRect(0,0,128,128)
 }),blending:T.AdditiveBlending,depthWrite:false,transparent:true,side:T.DoubleSide})
 for(const dir of [-1,1]){
   for(let s=-150;s<end;s+=6){
    const p=frame(s,dir*11.26),q=frame(s+6,dir*11.26)
    if(!guardRail(t,s,dir))continue
    box(0x777f81,p.x,p.y+.35,p.z,.15,.9,.21,p.a)
    const start=new V(p.x,p.y+.59,p.z),stop=new V(q.x,q.y+.59,q.z)
    beam(railCol,start,stop,.15,.32)
    start.y+=.22;stop.y+=.22
    if(night)beam((s%60===0)?0xffffff:dir<0?0x38edff:neon,start,stop,.052,.062,true)
    else if(s%12===0)box(0xff6125,p.x,p.y+.84,p.z,.14,.12,.15,p.a,true)
   }
   for(let s=17;s<end;s+=47){
     let p=frame(s,dir*12.14)
     if((s<50||s%5===2)&&!night&&!(dir<0&&s<39)){
       box(0x242a32,p.x,p.y+3.3,p.z,.068,6.7,.068,p.a)
       p=frame(s,dir*11.52)
       stamp(bigFlag,banner,0xffffff,p.x,p.y+4.18,p.z,1.22,4.9,1,p.a-.25*dir)
     }else if(night||city||t.biome==='coast'&&s%3===1){
       let led=city?(dir>0?0xff337f:0x41ceff):night?0xffcf8c:0xfff8ee
       box(0x41455a,p.x,p.y+4.13,p.z,.13,8.85,.13,p.a)
       let q=frame(s,dir*9.3)
       beam(0x485567,new V(p.x,p.y+8.5,p.z),new V(q.x,q.y+9,q.z),.14)
       box(0x333645,q.x,q.y+9,q.z,1.65,.22,.56,p.a)
       box(led,q.x,q.y+8.87,q.z,1.6,.06,.52,p.a,true)
       if(night){
         stamp(bigFlag,light,led,q.x,q.y+8.9,q.z,7,6,1,p.a)
         q=frame(s,dir*7.9)
         stamp(bigFlag,glows,led,q.x,q.y+.073,q.z,10,13,1,p.a,-PI/2+q.pitch)
       }
     }
   }
 }
 for(let s=95;s<R.length;s+=31){
   let a=frame(s).a-frame(s-33).a
   if(abs(a)<.31)continue
   const d=a>0?-1:1,p=frame(s,d*12.2)
   stamp(bigFlag,bend,0xffffff,p.x,p.y+2.13,p.z,7.25,1.06,1,p.a+d*1.13)
   box(0x272b31,p.x,p.y+1,p.z,.19,2,.23,p.a)
 }
 for(let s of R.checks){
   const p=frame(s),finish=s===R.length
   for(let dir of [-1,1]){
    const v=frame(s,dir*11.73)
    box(0x202430,v.x,v.y+4.2,v.z,.8,8.6,.9,p.a)
    box(neon,v.x,v.y+4.55,v.z,.85,5.6,.96,p.a,true)
    box(0x202430,v.x,v.y+1,v.z,1.16,2,1.42,p.a)
   }
   box(0x171a22,p.x,p.y+8.31,p.z,24.42,2.62,.94,p.a)
   stamp(bigFlag,gateMaterials[+finish],0xffffff,p.x+p.c*0-p.d*.51,p.y+8.31,p.z+p.c*.51,19.8,2.44,1,p.a)
   box(neon,p.x,p.y+6.98,p.z,22.8,.12,.71,p.a,true)
   if(finish)for(let i=-17;i<17;i++)for(let j=0;j<4;j++){
     const q=frame(s+j*.61,i*.61+.305)
     box((i+j)%2===0?0xf9ffff:0x111115,q.x,q.y+.045,q.z,.614,.035,.625,q.a,true,q.pitch)
   }
 }
 const amber=0xffd819, ink=0x23252f
 for(let {s,u} of R.pads){
   const p=frame(s,u)
   box(ink,p.x,p.y+.056,p.z,3.8,.095,7.1,p.a,false,p.pitch)
   for(const dir of [-1,1]){
     const edge=frame(s,u+1.86*dir)
     box(amber,edge.x,edge.y+.106,edge.z,.09,.06,7.15,p.a,true,p.pitch)
     for(let i=-1;i<2;i++){
       const a=frame(s+1.2+i*2,u),b=frame(s-.06+i*2,u+1.43*dir)
       beam(amber,new V(a.x,a.y+.14,a.z),new V(b.x,b.y+.14,b.z),.42,.073,true)
     }
   }
   if(night)stamp(bigFlag,glows,0xffae25,p.x,p.y+.17,p.z,6,9,1,p.a,-PI/2+p.pitch)
 }
 for(let r of R.ramps){
   const {s,u}=r
   for(let i=0;i<8;i++){
    let l=s+i*2-15
    const p=frame(l,u),h=(i+.5)/8*2.88
    box(0x1c2833,p.x,p.y+h-.086,p.z,5.6,.23,2.22,p.a,false,p.pitch+.178)
    if(i%2){
      box(0x38ecff,p.x,p.y+h+.06,p.z,3,.07,.29,p.a,true,p.pitch+.178)
    }
    for(let d of [-1,1]){
      const q=frame(l,u+2.68*d)
      box(0x394454,q.x,q.y+h*.5-.05,q.z,.24,h+.14,2.1,p.a)
      box(0x18eaff,q.x,q.y+h+.1,q.z,.22,.1,2.26,p.a,true,p.pitch+.178)
    }
   }
   const p=frame(s,u)
   const x=p.x+45*p.d,z=p.z-45*p.c,y=p.y+p.pitch*45+10.6
   r.ring={x,y,z,a:p.a}
   const group=new T.Group()
   for(let i=0;i<8;i++){
    const m=mesh(group,new T.TorusGeometry(4.35,.155,6,12,.726),basic({color:i%2?0x22faff:0xfdffff}))
    m.rotation.z=i*PI*.25
   }
   group.position.set(x,y,z);group.rotation.y=-p.a;scene.add(group)
   r.visual=group
 }
}
function patchCurb(frame,B,s,d,c,city){
 const p=frame(s+2,d*10.71),q=frame(s+4,d*10.71),v=frame(s,d*10.71)
 B.box(c,p.x,p.y+.018,p.z,.51,.093,Math.hypot(v.x-q.x,v.z-q.z)+.032,p.a,city,p.pitch)
}

function landscape(scene,R,B){
 const {t,frame,land,end}=R,city=t.biome==='city',mesa=t.biome==='mesa',coast=t.biome==='coast',forest=t.biome==='alpine'||t.biome==='pass'
 const rng=randomSeed(t.seed),trees=[]
 const obstacles=new Map()
 function solid(x,z,radius,top){
   const cell=Math.floor(z/24)
   if(!obstacles.has(cell))obstacles.set(cell,[])
   obstacles.get(cell).push({x,z,radius,top})
 }
 R.obstacles=obstacles
 const {stamp,box,beam,rock,opaque}=B
 const rockMesh=new T.IcosahedronGeometry(1,0)
 for(let s=-88;s<end;s+=forest?3.8:7.3){
   for(const side of [-1,1]){
     const a=s+rng()*5
     if(!city){
      let u=(14+rng()*16)*side,p=frame(a,u),y=land(a,u,p.y)
      if(y>-4){
       if(rng()>.5||mesa){
        const h=(.5+rng()**2*3)*(mesa?1.6:1)
        if(h>1)solid(p.x,p.z,h*.68+.8,y+h*.7)
        stamp(rock,opaque,color(t.stone).multiplyScalar(.63+rng()*.6),p.x,y-.24*h,p.z,h*(.65+rng()),h,h*1.1,p.a,rng(),rng())
       }
       if(forest||mesa&&rng()>.41||coast&&rng()>.71){
         trees.push({type:forest?'pine':mesa?'cactus':'oak',x:p.x,y:y-.55,z:p.z,height:(forest?7:mesa?2.8:4)*(.64+1.4*rng()),rot:rng()*6})
       }
       if(forest||coast)for(let i=0;i<(forest?3:1);i++){
         const f=(27+rng()*31)*side,q=frame(a+i*1.62,f),ground=land(a+i*1.62,f,q.y)
         if(ground>-4)trees.push({type:forest?'pine':'oak',x:q.x,y:ground-1.4,z:q.z,height:6+rng()*14,rot:rng()*6,far:true})
       }
      }
      for(let i=0;i<(forest?1:3);i++){
        u=side*(12+rng()*6)
        p=frame(a+i*2.4,u)
        if(rng()<(coast?.85:.52))trees.push({x:p.x,y:land(a+i*2.4,u,p.y)-.14,z:p.z,height:.45+rng()*1.6,rot:rng()*tau,type:'shrub',far:abs(s)>150&&rng()>.4})
      }
     }
   }
 }
 if(coast||city){
   for(let side of [-1,1]){
     for(let s=-51;s<end;s+=city?41:23){
       let u=(13+rng()*1.8)*side,p=frame(s,u),y=land(s,u,p.y)
       if(!city&&s>60&&sin(s/86)>.73)continue
       if(!coast||side>0||s<6||s>40)trees.push({type:'palm',x:p.x,y:y-.24,z:p.z,height:8+rng()*7.4,rot:rng()*tau})
     }
   }
   if(coast){
      for(let [s,u,h] of [[6,-14.5,9.2],[10,-16.4,11.8],[44,-14,9],[63,-13,12.4],[16,14,10],[52,14,14]]){
        const p=frame(s,u)
        trees.push({type:'palm',x:p.x,y:land(s,u,p.y)-.21,z:p.z,height:h,rot:rng()*tau})
      }
   }
 }
 // Build local granite spurs with eroded silhouettes.
 for(let s=-110;s<end;s+=17){
  for(let dir of [-1,1]){
   if(city)continue
   if(dir<0&&(!mesa&&cos(s/217)>-.23||s<130))continue
   if(!mesa&&dir>0&&cos(s/90)<-.58)continue
   let u=dir*(40+rng()*28),p=frame(s,u),y=land(s,u,p.y)
   let h=5+rng()*23
   if(mesa&&rng()<.38){
     rockPillar(B,p.x,y-9,p.z,11+rng()*22,18+rng()*50,rng)
   }else{
     stamp(rockMesh,opaque,color(t.stone).multiplyScalar(.64+.63*rng()),p.x,y-4,p.z,h*.59,h,h*.89,p.a,.17,.17)
   }
  }
 }
 for(const tree of trees)if(tree.type!=='shrub')solid(tree.x,tree.z,1.23,tree.y+tree.height)
 const plants=plantTrees(scene,trees,t.night);scene.userData.plants=plants.children
 if(coast)bridge(B)
 if(!city)mountains(scene,R,B,rng)
 if(!mesa){
   const water=mesh(scene,new T.PlaneGeometry(8900,8900),new T.ShaderMaterial({
    uniforms:{sea:{value:color(t.water).convertLinearToSRGB()},mist:{value:color(t.fog).convertLinearToSRGB()},night:{value:+t.night}},
    vertexShader:`varying vec3 pos; void main(){vec4 p=modelMatrix*vec4(position,1.);pos=p.xyz;gl_Position=projectionMatrix*viewMatrix*p;}`,
    fragmentShader:`uniform vec3 sea,mist;uniform float night;varying vec3 pos;
     void main(){vec3 v=pos-cameraPosition;float d=length(v);
       vec2 uv=pos.xz;float j=sin(uv.y*7.+sin(uv.x*2.3))+sin(uv.y*4.1+uv.x*.26)+.65*cos(uv.y*9.31+uv.x);
       float q=pow(1.-abs(normalize(v).y),8.);
       vec3 c=sea*(.95+j*.043)+vec3(.07,.12,.12)*q;
       c+=max(.0,j-1.67)*.4*min(1.,60./d);c=mix(c,mist,1.-exp(-d*d*.000002));
       gl_FragColor=vec4(c,1.); }`}))
   water.rotation.x=-PI/2;water.position.set(0,-6,-1600)
   if(coast)for(let i=0;i<46;i++){
    const x=-35-rng()*350,z=-15-rng()*1750
    box(0xffffff,x,-5.5,z,2,1,6,rng()*2)
    box(0xced5d7,x,-1.5,z,.08,8,.08)
    stamp(rockMesh,opaque,i%3?0xfcf6dd:0xe84533,x+1,-1.8,z,1.26,3.74,.2,rng())
   }
 }else{
   const floor=mesh(scene,new T.PlaneGeometry(8700,8700),matte({color:0xb2613f}))
   floor.rotation.x=-PI/2;floor.position.set(0,-4,-1600)
 }
}
function mountains(scene,R,B,rng){
 const {t}=R
 const snowy=t.biome==='alpine'||t.biome==='pass',mesa=t.biome==='mesa'
 const positions=[],cols=[]
 function triangle(a,b,c,tint){
   for(let q of [a,b,c])positions.push(...q)
   for(let i=0;i<3;i++)cols.push(tint.r,tint.g,tint.b)
 }
 for(let s=-520;s<R.end+980;s+=87){
   let {x,z}=R.frame(clamp(s,0,R.length))
   if(s<0)z-=s;else if(s>R.length)z-=s-R.length
   for(let d of [-1,1]){
     if(mesa){if(rng()>.24)rockPillar(B,x+d*(130+rng()*450),-26,z,40+70*rng(),74+130*rng(),rng);continue}
     const cx=x+d*(snowy?490+rng()*330:560+rng()*270),h=(snowy?95:30)+(snowy?225:97)*rng()
     const radius=(snowy?110:85)+rng()*120
     let prev=Array(14).fill([cx,h,z])
     let tint=color(snowy?0x8894a4:0x527955).multiplyScalar(.6+.55*rng())
     const seed=rng()*6
     for(let j=1;j<=5;j++){
       let layer=[]
       for(let i=0;i<14;i++){
        const a=seed+i/14*tau,q=j/5
        const r=radius*q*(.7+rng()*.58)
        layer.push([cx+r*sin(a),h*(1-q)+h*(rng()-.55)*.17-28*q,z+r*cos(a)])
       }
       for(let i=0;i<14;i++){
        const k=(i+1)%14
        const col=(snowy&&(j===1||j===2&&rng()>.33)?color(0xf4f8ff):tint).clone().multiplyScalar(.82+rng()*.42)
        triangle(prev[i],layer[i],layer[k],col)
        if(j>1)triangle(layer[k],prev[k],prev[i],col)
       }
       prev=layer
     }
   }
 }
 if(positions.length){
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(positions,3))
  g.setAttribute('color',new T.Float32BufferAttribute(cols,3))
  g.computeVertexNormals()
  mesh(scene,g,matte({vertexColors:true,side:T.DoubleSide}))
 }
}
function rockPillar(B,x,y,z,r,h,rng){
 const a=rng()*2
 for(let j=0;j<5;j++){
  const w=r*(1-j*.131)
  B.stamp(B.rock,B.opaque,[0x9f4328,0xc56238,0xd98245,0xba502d,0xc36734][j],x,y+h*j*.213,z,w,h*(j===4?.14:.27),w*.84,a,.15,.07)
 }
}
function bridge(B){
 const {box,beam}=B,red=0xdb4332,deep=0x9b3025,steel=0x454c59,z=-155
 B.stamp(B.rock,B.opaque,0x66734c,-43,-3,z,26,17,25,.02)
 B.stamp(B.rock,B.opaque,0x727456,-52,-4,z+12,25,12,23,.28)
 box(steel,-312,11,z,565,2.7,16)
 box(red,-312,13,z,565,1.46,16.3)
 for(let x of [-127,-345,-563]){
   box(0x858883,x,0,z,13,14,32)
   for(let d of [-1,1]){
     box(red,x,32,z+10*d,4,72,4.1)
     box(deep,x,32,z+12*d,2.35,70,.24)
     box(0xf9ece2,x,68,z+10*d,4,1,4.1)
   }
   for(let height of [9,33,45,58,65])box(red,x,height,z,3.9,3.6,20)
 }
 for(let side of [-1,1]){
   for(let x=-579;x<-33;x+=5){
    const level=x=>18+47*((((x+563+218)%218)/109)-1)**2
    let a=level(x),b=level(x+5)
    beam(red,new V(x,a,z+10*side),new V(x+5,b,z+10*side),.65)
    box(red,x,(13+a)/2,z+10*side,.165,a-13,.165)
   }
 }
}
export function createWorld(R){
 const {t}=R,night=t.night,scene=new T.Scene()
 scene.background=color(t.sky[2])
 scene.fog=new T.FogExp2(t.fog,night?.0027:t.biome==='mesa'?.00205:.00164)
 const sky=skyBox(t);scene.add(sky)
 scene.environment=studio(t)
 scene.environmentIntensity=night?.85:1.02
 const hemi=new T.HemisphereLight(night?0x92bbff:0xe2efff,night?0x625894:0xb39c8d,night?1.08:1.78)
 const sun=new T.DirectionalLight(t.sun,night?1.55:t.biome==='mesa'?2.65:2.42)
 const direction=new V(-32,night?48:t.biome==='mesa'?25:45,19)
 sun.position.copy(direction)
 sun.castShadow=true
 Object.assign(sun.shadow.camera,{left:-37,right:37,bottom:-37,top:37,near:.5,far:154})
 sun.shadow.camera.updateProjectionMatrix()
 sun.shadow.mapSize.set(2048,2048);sun.shadow.bias=-.00023;sun.shadow.normalBias=.022
 scene.add(hemi,sun,sun.target)
 const rim=new T.DirectionalLight(t.biome==='pass'?0x5ab3ff:night?0xff3299:0xb9e9ff,night?1.24:.62)
 rim.position.set(3,2,-6);scene.add(rim)
 const B=batches(scene)
 roadway(scene,R,B)
 landscape(scene,R,B)
 addBuildings(scene,R)
 B.finish()
 return {scene,sky,sun,update(cam,p,time){
  sky.position.copy(cam.position);sun.target.position.copy(p)
  sun.position.copy(p).add(direction)
  for(let item of scene.userData.plants){
    let b=item.boundingSphere
    item.visible=b.center.distanceToSquared(p)<(b.radius+335)**2
  }
  for(let r of R.ramps){
    r.visual.visible=r.visual.position.distanceToSquared(p)<420*420
    r.visual.rotation.z=time*.67
  }
 }}
}
export function disposeTree(root){
 const gone=new Set()
 function dispose(x){if(x&&!gone.has(x)){gone.add(x);x.dispose?.()}}
 root.traverse(node=>{
   if(node.isInstancedMesh||node.isLight)dispose(node)
   if(node.geometry)dispose(node.geometry)
   if(node.material)for(const m of [node.material].flat()){
     for(const a of Object.values(m))if(a?.isTexture)dispose(a)
     if(m.uniforms)for(let a of Object.values(m.uniforms))if(a.value?.isTexture)dispose(a.value)
     dispose(m)
   }
 })
 dispose(root.environment)
}
