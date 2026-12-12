import * as THREE from 'three'

const TAU = Math.PI * 2
const { sin, cos, sqrt, abs, max } = Math
const mix = (a,b,t) => a+(b-a)*t
const lerp = (a,b,t) => a.map((n,i)=>mix(n,b[i],t))
const shift = ([x,y,z],[a,b,c]) => [x+a,y+b,z+c]
const vector = p => new THREE.Vector3(...p)
const sequence = (n,f) => Array.from({length:n+1},(_,i)=>f(i/n,i))

// Each surface contributes to one buffer per finish, including the small hardware.
// The boundaries between panels are deliberately left sharp.
function workshop(parent) {
  const batches = new Map()
  function patch([material, tint], points, triangles, uv) {
    if (!batches.has(material)) batches.set(material,{xyz:[],rgb:[],tri:[],uv:[]})
    const batch=batches.get(material), first=batch.xyz.length/3
    for(const v of points) {
      batch.xyz.push(...v)
      batch.rgb.push(tint.r,tint.g,tint.b)
    }
    for(const i of triangles) batch.tri.push(first+i)
    if(uv) batch.uv.push(...uv)
  }
  function sheet(m,rows) {
    const n=rows[0].length, indices=[]
    for(let i=0;i<rows.length-1;i++) for(let j=0;j<n-1;j++){
      const a=i*n+j
      indices.push(a,a+1,a+n, a+1,a+1+n,a+n)
    }
    patch(m,rows.flat(),indices)
  }
  function panel(m,points) {
    const indices=[]
    for(let i=1;i<points.length-1;i++) indices.push(0,i,i+1)
    patch(m,points,indices)
  }
  function solid(m,points,delta) {
    const edge=points.map(p=>shift(p,delta))
    panel(m,points)
    panel(m,edge)
    points.forEach((p,i)=>{
      const j=(i+1)%points.length
      panel(m,[p,points[j],edge[j],edge[i]])
    })
  }
  function box(m,p,w,h,d) {
    solid(m,[[-w,-h,-d],[w,-h,-d],[w,h,-d],[-w,h,-d]].map(v=>shift(p,v.map(n=>n/2))),[0,0,d])
  }
  function rod(m,a,b,r,segments=7,r2=r) {
    const axis=vector(b).sub(vector(a)).normalize()
    const u=new THREE.Vector3(abs(axis.y)>.9 ? 1 : 0,abs(axis.y)>.9 ? 0 : 1,0).cross(axis).normalize()
    const v=axis.clone().cross(u)
    const ring=(p,r)=>sequence(segments,t=>vector(p).addScaledVector(u,r*cos(t*TAU)).addScaledVector(v,r*sin(t*TAU)).toArray())
    sheet(m,[ring(a,r),ring(b,r2)])
  }
  function pipe(m,points,r,n=6) {
    for(let i=1;i<points.length;i++) rod(m,points[i-1],points[i],r,n)
  }
  function lathe(m,[x,y,z],axis,profile,n=32) {
    sheet(m,profile.map(([d,r])=>sequence(n,t=>axis==='x'
      ? [x+d,y+r*cos(t*TAU),z+r*sin(t*TAU)]
      : [x+r*cos(t*TAU),y+r*sin(t*TAU),z+d])))
  }
  function flush() {
    for(const [material,b] of batches) {
      const g=new THREE.BufferGeometry()
      g.setAttribute('position',new THREE.Float32BufferAttribute(b.xyz,3))
      g.setAttribute('color',new THREE.Float32BufferAttribute(b.rgb,3))
      if(b.uv.length) g.setAttribute('uv',new THREE.Float32BufferAttribute(b.uv,2))
      g.setIndex(b.tri)
      g.computeVertexNormals()
      const mesh=new THREE.Mesh(g,material)
      mesh.castShadow=!material.isMeshBasicMaterial
      mesh.receiveShadow=false
      parent.add(mesh)
    }
    batches.clear()
  }
  return {sheet,panel,solid,box,rod,pipe,lathe,patch,flush}
}

function canvasTexture(size,paint) {
  const canvas=document.createElement('canvas')
  canvas.width=canvas.height=size
  paint(canvas.getContext('2d'))
  const tex=new THREE.CanvasTexture(canvas)
  tex.colorSpace=THREE.SRGBColorSpace
  tex.anisotropy=4
  return tex
}

// One atlas for the stencils, number boards, rear badge and license plate.
function markings(variant,color) {
  return canvasTexture(1024,ctx=>{
    ctx.textBaseline='middle'
    ctx.textAlign='center'
    function label(text,x,y,size,fill='#faf7ed',italic=true,outline=0) {
      ctx.font=(italic?'italic ':'')+'900 '+size+'px "Arial Black",Arial,sans-serif'
      ctx.fillStyle=fill
      ctx.lineWidth=outline
      ctx.strokeStyle='#101623'
      ctx.lineJoin='round'
      if(outline) ctx.strokeText(text,x,y)
      ctx.fillText(text,x,y)
    }
    ctx.fillStyle='#121722'
    ctx.fillRect(0,0,900,207)
    ctx.fillStyle=color
    ctx.fillRect(0,0,900,14)
    for(const x of [29,869]) for(const y of [39,176]) {
      ctx.fillStyle='#818993'
      ctx.beginPath();ctx.arc(x,y,9,0,TAU);ctx.fill()
    }
    label('AFTRBRN',450,116,150,'#f6f1df',false)
    label(['07','23','81'][variant],324,427,375,'#fffbee',true,30)
    label('AFTERBURN',500,710,144)
    label('R A C I N G',473,890,111)
    ctx.fillStyle='#fffbee'
    for(let i=0;i<3;i++){
      const x=685+95*i
      ctx.beginPath()
      ctx.moveTo(x,525);ctx.lineTo(x+57,525);ctx.lineTo(x+125,352);ctx.lineTo(x+68,352)
      ctx.closePath();ctx.fill()
    }
  })
}

export function createCar({color=0xff3e18,variant=0,low=false}={}) {
  const car=new THREE.Group()
  const body=workshop(car)
  const {panel,solid,box,sheet,rod,pipe,lathe}=body
  const retro=variant===1, proto=variant===2
  const base={vertexColors:true,side:THREE.DoubleSide}
  const finish=(roughness,metalness,opts={})=>new THREE.MeshStandardMaterial({...base,roughness,metalness,...opts})
  const unlit=(opts={})=>new THREE.MeshBasicMaterial({...base,toneMapped:false,...opts})
  const swatch=(m,c)=>[m,new THREE.Color(c)]
  const painted=low ? finish(.24,.32) : new THREE.MeshPhysicalMaterial({...base,
    metalness:.32,roughness:.24,clearcoat:1,clearcoatRoughness:.135,envMapIntensity:1.22})
  const satin=finish(.47,.22), metal=low?satin:finish(.28,.68)
  const paint=swatch(painted,color)
  const midnight=swatch(painted,0x101520)
  const glass=swatch(low?painted:finish(.105,.43,{envMapIntensity:1.28}),0x0b1826)
  const carbon=swatch(satin,0x171b23), black=swatch(satin,0x06080d), slate=swatch(satin,0x363e4b)
  const steel=swatch(metal,0xb2bfce), titanium=swatch(metal,0x6a7184)
  const white=swatch(satin,0xe7efed)
  const lit=unlit()
  const tail=swatch(unlit(),0xff1727), hot=swatch(lit,0xff9d8d), led=swatch(lit,0xe3fcff)
  const gold=swatch(lit,0xff8709), red=swatch(satin,0x9d0917)
  const atlas=!low && typeof document!=='undefined' ? swatch(unlit({
    map:markings(variant,'#'+paint[1].getHexString()),alphaTest:.38,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-1
  }),0xffffff):null
  function stencil(points,[x,y,w,h]) {
    if(!atlas) return
    body.patch(atlas,points,[0,1,2,0,2,3],[x,1024-y-h,x+w,1024-y-h,x+w,1024-y,x,1024-y].map(v=>v/1024))
  }
  const sign=[-1,1]
  const wheelZ=[-1.46,1.43]
  const radius=.402
  const hubY=.402
  const archR=.45

  // Longitudinal stations under the canopy. The shoulder rises over each axle
  // while the centreline stays low all the way to the front splitter.
  const stations=[
    // z, half width, centre height, shoulder height
    [-2.37,.893,.583,.59],[-2.29,1.001,.619,.667],[-2.12,1.063,.656,.752],
    [-1.89,1.091,.696,.834],[-1.69,1.105,.727,.908],[-1.46,1.111,.754,.945],
    [-1.23,1.092,.777,.921],[-.99,1.043,.794,.849],[-.77,1.009,.796,.823],
    [-.26,.987,.801,.818],[.23,.992,.821,.837],[.61,1.04,.865,.893],
    [.94,1.092,.903,.973],[1.18,1.12,.922,1.013],[1.43,1.133,.934,1.036],
    [1.72,1.132,.94,1.034],[1.95,1.117,.945,1.01],[2.17,1.086,.95,.994],
    [2.29,.995,.951,.968],[2.32,.92,.95,.951]
  ].map(([z,w,h,f])=>[z,w,retro?max(h+.022,.777+z*.021):h,retro?max(f,.881+z*.024):f])
  function station(z) {
    for(let i=1;i<stations.length;i++) {
      const a=stations[i-1],b=stations[i]
      if(b[0]>=z) return lerp(a,b,(z-a[0])/(b[0]-a[0]))
    }
    return stations.at(-1)
  }
  const width=z=>station(z)[1]
  const arch=wheelZ.flatMap(z=>sequence(low?8:28,t=>z+archR*cos(t*Math.PI)))
  const samples=[...new Set([...arch,...stations.map(s=>s[0])])].sort((a,b)=>a-b)
  const archBottom=z=>{
    const dz=Math.min(...wheelZ.map(a=>abs(z-a)))
    return dz<=archR+1e-6?hubY+sqrt(max(0,archR**2-dz**2)):.16
  }
  // The floor and the wheel wells are dark even with strong ambient light.
  box(black,[0,.322,0],1.46,.375,4.52)
  for(const [a,b] of [[-2.333,-1.909],[-1.011,.981],[1.88,2.28]]) {
    box(black,[0,.312,(a+b)/2],1.77,.35,b-a)
  }
  // The floor is exposed during aerial rolls, including the central spine,
  // flat aerodynamic panels and rear heat shields.
  if(!low) {
    box(carbon,[0,.142,0],1.418,.049,4.428)
    for(const s of sign) {
      box(black,[s*.806,.139,-.013],.362,.036,1.953)
      box(slate,[s*.217,.108,-.203],.023,.03,3.014)
      for(const z of [-1.43,-.638,.697,1.453]) {
        box(black,[s*.452,.116,z],.422,.028,.029)
      }
      for(const z of wheelZ) {
        rod(titanium,[s*.566,.251,z],[s*.851,.383,z],.032)
        rod(carbon,[s*.618,.152,z-.329],[s*.846,.295,z],.024)
        rod(carbon,[s*.618,.152,z+.329],[s*.846,.295,z],.024)
      }
      for(let i=0;i<8;i++) {
        box(slate,[s*.401,.105,1.14+i*.094],.314,.029,.029)
      }
    }
  }
  for(const s of sign) {
    const top=samples.map(z=>{
      const [,w,h,f]=station(z)
      const lip=z<-.85?max(h+.006,f-.069):h+.006
      return [[0,h+.012],[.42,h+.006],[.591,h],[.72,lip],[.8,f-.026],[.875,f],[.933,f-.008],[.978,f-.039],[1,f-.089]]
        .map(([x,y])=>[s*x*w,y,z])
    })
    sheet(paint,top.map(row=>low?[row[0],row[3]]:row.slice(0,4)))
    sheet(paint,top.map(row=>low?[row[3],row[5],row[8]]:row.slice(3)))
    const flank=samples.map((z,i)=>{
      const p=top[i].at(-1), w=abs(p[0]), h=p[1],a=archBottom(z)
      const curve=Math.min(1,max(0,(h-a)*2))
      return [p,[s*(w-.004*curve),mix(h,a,.13),z],[s*(w-.026*curve),mix(h,a,.51),z],
        [s*(w-.052*curve),mix(h,a,.86),z],[s*(w-.042*curve),a,z]]
    })
    if(low) sheet(paint,flank.map(row=>[row[0],row[4]]))
    else {
      sheet(paint,flank.map(row=>row.slice(0,3)))
      sheet(paint,flank.map(row=>row.slice(2)))
    }
    for(const center of wheelZ) {
      const shape=(t,r,offset)=>{
        const theta=Math.PI*t
        const z=center+cos(theta)*r
        return [s*(width(z)+offset),hubY+sin(theta)*r,z]
      }
      const bands=sequence(low?9:32,t=>[
        shape(t,.491,-.009),shape(t,.462,.023),shape(t,.444,.029),
        shape(t,.433,.022),shape(t,.421,-.342)
      ])
      panel(black,bands.map(r=>r[4]))
      sheet(paint,bands.map(row=>low?[row[0],row[2]]:row.slice(0,3)))
      sheet(carbon,bands.map(row=>low?[row[2],row[4]]:row.slice(2)))
      for(const edge of [0,1]){
        const end=bands[edge?bands.length-1:0]
        const foot=end.map(([x,,z])=>[x-s*.026,.137,z])
        sheet(paint,[end.slice(0,3),foot.slice(0,3)])
        sheet(black,[end.slice(2),foot.slice(2)])
      }
      if(retro&&!low) for(let i=0;i<9;i++) {
        const p=shape(i/8,.468,.022)
        lathe(steel,p,'x',[[0,.011],[s*.008,.009],[s*.009,0]],8)
      }
    }
  }

  // Panoramic glass, roof rails and flying buttresses.
  const canopy=retro?[
    [-1.115,.82,.79],[-.475,.705,1.297],[-.38,.7,1.336],[-.19,.7,1.361],[.545,.7,1.36],[.683,.7,1.329],[1.35,.807,.94]
  ]:[
    [-1.235,.764,.778],[-.56,.674,1.151],[-.329,.642,1.247],[-.136,.632,1.286],[.323,.634,1.308],[.57,.642,1.284],[1.57,.786,.933]
  ]
  if(proto) for(const p of canopy) p[2]-=.10*max(0,(p[2]-.87)/.42)
  const crown=([z,w,h],t,offset=0)=>[w*t,h+.012-.059*t*t+offset,z]
  const roof=canopy.map(row=>sequence(low?4:10,t=>crown(row,t*2-1)))
  sheet(glass,roof.slice(0,3))
  sheet(paint,roof.slice(2,6))
  sheet(glass,roof.slice(5))
  const basePoint=(z,s)=>{
    const [,w,h,f]=station(z)
    return [s*w*.836,mix(h,f,.52)-.005,z]
  }
  for(const s of sign) {
    const window=canopy.map(row=>[crown(row,s),basePoint(row[0],s)])
    sheet(glass,window.slice(0,6))
    sheet(paint,canopy.map(row=>[crown(row,s*.932,.006),crown(row,s,.006),shift(crown(row,s),[s*.018,-.016,0])]))
    sheet(paint,window.slice(0,3).map(([a,b])=>[a,lerp(a,b,.115)]))
    sheet(paint,window.slice(5))
    const cTop=crown(canopy[5],s)
    const cBottom=basePoint(retro?1.065:1.125,s)
    const cHeel=basePoint(retro?1.43:1.69,s)
    sheet(paint,[[shift(cTop,[s*.01,.007,-.057]),shift(cBottom,[s*.017,.009,0])],
      [shift(cTop,[s*.02,.005,.046]),shift(cHeel,[s*.022,.02,0])]])
    const aPillar=[...canopy.slice(0,3).map(p=>shift(crown(p,s),[s*.005,0,0]))]
    pipe(paint,aPillar,retro?.028:.021)
    pipe(black,canopy.slice(0,6).map(p=>shift(basePoint(p[0],s),[s*.005,.014,0])).concat([[s*.917,.933,1.13]]),.014)
    const bTop=crown(canopy[4],s),bBase=basePoint(.407,s)
    rod(midnight,shift(bTop,[s*.011,0,0]),shift(bBase,[s*.013,.018,0]),.021,6,.035)
    // Wing mirrors with separate caps and reflective glass.
    rod(carbon,[s*.859,.808,-.713],[s*1.067,.941,-.765],.029,6,.021)
    const mirror=[[1.023,.919],[1.201,.926],[1.235,.966],[1.202,1.002],[1.077,.997],[1.019,.965]]
    solid(carbon,mirror.map(([x,y])=>[s*x,y,-.765]),[0,0,.086])
    solid(paint,mirror.slice(2).map(([x,y])=>[s*x,y+.006,-.796]),[0,0,.112])
    panel(steel,mirror.map(([x,y])=>[s*mix(x,1.13,.17),mix(y,.957,.19),-.677]))
  }
  // Centre band with pinstripes continues over hood, roof and engine cover.
  for(const s of sign) {
    function stripe(xs,m) {
      for(const rows of [stations.filter(r=>r[0]<-1.18),stations.filter(r=>r[0]>1.38)]) {
        sheet(m,rows.map(([z,w,h])=>xs.map(x=>[s*x,h+.016-x*.013/w,z])))
      }
      sheet(m,canopy.slice(2,6).map(([z,w,h])=>xs.map(x=>[s*x,h+.017-.059*(x/w)**2,z])))
    }
    stripe([retro?.009:0,proto?.213:.144],midnight)
    if(!low) stripe([proto?.231:.163,proto?.242:.175],white)
  }
  if(!retro) for(let i=0;i<6;i++) {
    const t=(i+.7)/6.6
    const [z,w,h]=lerp(canopy[5],canopy[6],t)
    const blade=sequence(low?4:10,u=>{
      const x=u*2-1
      const y=h-.056*x*x
      return [[x*w*.954,y+.032,z-.03],[x*w*.954,y+.031,z+.034],[x*w*.954,y+.014,z+.034]]
    })
    sheet(carbon,blade)
  }
  if(proto) {
    solid(midnight,[[-.168,1.204,-.094],[-.1,1.297,-.094],[.1,1.297,-.094],[.168,1.204,-.094]],[0,-.06,.764])
    panel(black,[[-.129,1.225,-.096],[-.085,1.277,-.096],[.085,1.277,-.096],[.129,1.225,-.096]])
    solid(paint,[[0,1.153,.457],[0,1.350,1.848],[0,.925,1.891],[0,.925,1.43]],[-.023,0,0])
  }

  for(const s of sign) {
    // Inset intakes and vented side skirts.
    const side=(y,z,d=0)=>[s*(width(z)+d-.053*max(0,(.726-y)/.56)),y,z]
    const intake=[[.266,.245],[.624,.609],[.695,.934],[.61,.839],[.302,.715]]
    const outer=intake.map(([y,z])=>side(y,z,.035))
    solid(carbon,outer,[-s*.095,0,0])
    panel(black,intake.map(([y,z])=>side(mix(y,.47,.102),mix(z,.659,.1),.043)))
    sheet(paint,[[.205,.753],[.461,.833],[.684,.918],[.753,.994]].map(([y,z])=>[
      side(y,z,.061),side(y,z+.054,.068),side(y,z+.136,-.014)
    ]))
    if(!low){
      for(let i=0;i<3;i++) {
        const y=.383+i*.063
        rod(slate,side(y,.446+i*.069,.045),side(y,.734+i*.038,.053),.009,4)
      }
      pipe(black,[[.739,-.763],[.543,-.806],[.285,-.77],[.243,-.682],[.246,.213],[.636,.552],[.752,.464]]
        .map(([y,z])=>side(y,z,.009)),.0045,4)
      box(midnight,side(.678,.253,.011),.022,.032,.173)
      box(titanium,side(.683,.254,.023),.012,.009,.108)
      for(let i=0;i<3;i++){
        const z=-.956+.054*i
        rod(carbon,side(.666,z,.018),side(.44,z+.069,.021),.013,4)
      }
    }
    const skirt=[[.995,.117],[.877,.089],[-.944,.091],[-1.013,.186],[-.884,.201],[.524,.217],[.93,.302]]
    solid(carbon,skirt.map(([z,y])=>[s*1.069,y,z]),[-s*.185,0,0])
    panel(paint,[[.877,.167],[-.959,.133],[-.965,.159],[.638,.182],[.922,.266]].map(([z,y])=>[s*1.071,y,z]))
    if(!low) {
      for(let i=0;i<3;i++) {
        const z=.387+.077*i
        panel(i===1?white:midnight,[[.534,z],[.805,z+.229],[.816,z+.282],[.598,z+.09]].map(([y,z])=>side(y,z,.017)))
      }
      const za=-.215+s*.302,zb=-.215-s*.302
      stencil([side(.309,za,.019),side(.309,zb,.019),side(.694,zb,.015),side(.694,za,.015)],[18,218,605,404])
      stencil([[s*1.074,.092,.05+s*.315],[s*1.074,.092,.05-s*.315],[s*1.074,.144,.05-s*.315],[s*1.074,.144,.05+s*.315]],[24,633,952,136])
    }
  }

  // Deep front fascia. The diagonal lamps wrap onto the fenders.
  const nose=stations[0][2]
  for(const s of sign){
    const face=(x,y,z=-2.374)=>[s*x,y,z]
    const front=(m,p,z)=>panel(m,p.map(([x,y])=>face(x,y,z)))
    front(paint,[[0,.138],[.85,.142],[.895,.267],[.893,retro?.77:.56],[0,nose+.012]])
    sheet(paint,[[-2.37,.893],[-2.29,1.001],[-2.12,1.063],[-1.978,1.08]].map(([z,x])=>[[s*x,station(z)[3]-.076,z],[s*(x-.018),.16,z]]))
    front(black,[[0,.187],[.457,.179],[.638,.405],[.544,.474],[0,.452]],-2.383)
    front(carbon,[[.536,.176],[.858,.167],[.851,.385],[.687,.401]],-2.387)
    if(!low) {
      for(const y of [.212,.274,.337]) {
        rod(slate,face(.476+y*.621,y,-2.394),face(.849,y,-2.393),.009,5)
      }
      for(let i=0;i<6;i++){
        const y=.221+i*.038
        rod(slate,face(0,y,-2.39),face(.289+.717*y,y,-2.39),.005,4)
      }
      for(let i=0;i<11;i++) {
        const x=.021+.044*i
        rod(carbon,face(x,.206,-2.394),face(x,.441,-2.394),.006,4)
      }
    }
    const h=retro?.15:0
    front(midnight,[[.345,.479+h],[.557,.43+h],[.895,.437+h],[.887,.567+h],[.768,.585+h]],-2.387)
    front(led,[[.39,.501+h],[.583,.479+h],[.841,.493+h],[.851,.521+h],[.582,.511+h]],-2.394)
    front(led,[[.617,.534+h],[.86,.545+h],[.855,.563+h]],-2.393)
    sheet(midnight,[[.888,-2.393,.437+h,.571+h],[1.016,-2.289,.488+h*.56,.572+h*.57],[1.049,-2.202,.528,.625],[1.073,-2.12,.629,.654]].map(([x,z,a,b])=>[face(x,a,z),face(x,b,z)]))
    rod(gold,face(1.014,.536+h*.5,-2.294),face(1.063,.596,-2.166),.012)
    solid(carbon,[[0,-2.468],[.831,-2.435],[1.063,-2.277],[1.134,-2.04],[1.073,-1.913],[0,-1.95]]
      .map(([x,z])=>face(x,.096,z)),[0,.055,0])
    for(const y of [0,.093]) {
      solid(carbon,[face(1.02,.19+y,-2.29),face(1.115,.206+y,-2.261),face(1.129,.318+y,-1.994),face(1.04,.318+y,-1.994)],[0,.018,0])
    }
    if(!low) {
      const scoop=stations.slice(2,7).map(([z,w,h],i)=>[[s*(.329-i*.018),h+.015,z],[s*(.548+.04*(z+2)),h+.009,z]])
      sheet(midnight,scoop)
      for(let i=0;i<4;i++) {
        const z=-1.968+i*.175
        const y=station(z)[2]+.019
        rod(carbon,[s*(.319-i*.016),y+.01,z],[s*(.547+i*.007),y,z],.013,4)
      }
      const louvres=stations.slice(3,7).map(([z,w,,f])=>[[s*.84*w,f-.006,z],[s*.924*w,f,z]])
      sheet(carbon,louvres)
      for(let i=0;i<5;i++) {
        const [z,w,,f]=station(-1.845+i*.133)
        rod(black,[s*.839*w,f+.005,z],[s*.927*w,f+.012,z],.01,5)
      }
    }
  }

  // Full-width rear light plenum, signature optics, turbine exhausts & diffuser.
  const rear=(m,p,z=2.33)=>panel(m,p.map(([x,y])=>[x,y,z]))
  const tailY=retro?.976:.956
  const nozzles=[]
  for(const s of sign) {
    const end=(m,p,z)=>rear(m,p.map(([x,y])=>[s*x,y]),z)
    end(paint,[[0,.149],[.888,.149],[.927,.341],[.927,tailY-.041],[.71,tailY],[0,tailY+.01]],2.322)
    sheet(paint,[[2.17,1.086],[2.29,.995],[2.322,.926]].map(([z,x])=>[[s*x,station(z)[3]-.086,z],[s*(x-.028),.163,z]]))
    end(carbon,[[0,.647],[.822,.647],[.942,.721],[.94,.902],[0,.91]],2.329)
    end(black,[[0,.674],[.803,.666],[.929,.731],[.931,.886],[0,.879]],2.336)
    const corners=[[.924,2.342,.72,.901],[1.014,2.296,.744,.9],[1.102,2.158,.768,.899],[1.14,1.979,.821,.852]]
    sheet(midnight,corners.map(([x,z,a,b])=>[[s*x,a,z],[s*x,b,z]]))
    if(retro) {
      for(const x of [.513,.785]) {
        const p=[s*x,.78,2.345]
        lathe(titanium,p,'z',[[0,.119],[.012,.117],[.014,.111]],24)
        lathe(red,p,'z',[[.012,.112],[.033,.104],[.033,0]],24)
        lathe(tail,p,'z',[[.033,.097],[.037,.093],[.037,.066]],24)
        lathe(hot,p,'z',[[.039,.082],[.039,.077]],24)
        lathe(black,p,'z',[[.034,.055],[.041,.048],[.041,0]],20)
      }
    } else if(proto) {
      for(let i=0;i<8;i++) {
        const x=.268+i*.079
        end(tail,[[x,.714],[x+.038,.714],[x+.09,.841],[x+.049,.841]],2.346)
        end(hot,[[x,.728],[x+.012,.728],[x+.064,.835],[x+.052,.835]],2.347)
      }
      end(tail,[[0,.853],[.933,.853],[.933,.873],[0,.873]],2.345)
    } else {
      end(red,[[.084,.776],[.327,.721],[.827,.708],[.931,.786],[.928,.864],[.354,.845],[.133,.823]],2.342)
      end(tail,[[.104,.795],[.354,.758],[.733,.749],[.928,.825],[.928,.857],[.331,.824]],2.345)
      end(hot,[[.133,.796],[.357,.784],[.735,.777],[.913,.833],[.729,.789],[.341,.806]],2.347)
      end(black,[[.337,.752],[.415,.697],[.847,.704],[.928,.801],[.734,.746]],2.349)
      for(let i=0;i<3;i++) {
        const x=.52+i*.113
        end(tail,[[x,.696],[x+.068,.696],[x+.154,.791],[x+.085,.791]],2.351)
        end(hot,[[x+.03,.709],[x+.043,.709],[x+.114,.788],[x+.101,.788]],2.352)
      }
      const corner=[[s*.923,.841,2.35],[s*1.018,.838,2.302],[s*1.111,.844,2.154],[s*1.143,.836,1.991]]
      sheet(tail,corner.map(p=>[shift(p,[0,-.016,0]),shift(p,[0,.017,0])]))
    }
    end(paint,[[.852,.501],[.939,.603],[.924,.693],[.815,.644],[0,.635],[0,.52]],2.352)
    sheet(paint,[[0,.635],[.815,.644],[.924,.693]].map(([x,y])=>[[s*x,y,2.352],[s*x,y+.018,2.316]]))
    sheet(paint,[[0,.91],[.926,.903]].map(([x,y])=>[[s*x,y,2.339],[s*x,tailY,2.323],[s*x,tailY-.015,2.271]]))
    end(black,[[0,.118],[.869,.106],[.93,.212],[.92,.439],[.781,.56],[0,.556]],2.355)
    end(carbon,[[0,.111],[.861,.105],[.935,.177],[.931,.277],[.78,.265],[.624,.214],[.252,.254],[0,.205]],2.363)
    end(red,[[.749,.359],[.89,.386],[.898,.422],[.746,.387]],2.364)
    end(tail,[[.757,.371],[.889,.396],[.886,.406],[.748,.382]],2.368)
    if(!low) {
      for(let j=0;j<5;j++){
        const y=.279+j*.051
        rod(slate,[0,y,2.363],[s*.319,y,2.363],.007,4)
      }
      for(let j=0;j<8;j++){
        const x=.029+j*.043
        rod(carbon,[s*x,.243,2.366],[s*x,.525,2.366],.005,4)
      }
      for(const x of [.154,.294,.713,.848]) {
        solid(carbon,[[s*x,.114,1.909],[s*x,.23,2.347],[s*x,.243,2.456],[s*x,.086,2.409]],[-s*.026,0,0])
      }
      solid(carbon,[[s*.756,.106,2.392],[s*.917,.106,2.392],[s*1.137,.112,1.925],[s*.729,.112,1.925]],[0,.048,0])
      // Rear quarter cooling slots follow the curvature of the bumper.
      const diffuser=[[1.134,1.948,.202,.509],[1.13,2.041,.234,.52],[1.092,2.155,.257,.531],[1.018,2.275,.302,.552]]
      sheet(carbon,diffuser.map(([x,z,a,b])=>[[s*x,a,z],[s*x,b,z]]))
      for(let i=1;i<=3;i++){
        const curve=diffuser.map(([x,z,a,b])=>[s*(x+.011),mix(a,b,i/4),z])
        pipe(slate,curve,.012,4)
      }
      const skirt=diffuser.map(([x,z,a])=>[[s*(x+.013),a-.028,z],[s*(x+.012),a-.008,z]])
      sheet(paint,skirt)
    }
    // Rocket nozzles use rolled metal rims, a recessed throat and glowing vanes.
    const p=[s*.515,.397,2.346]
    const rings=low?12:32
    lathe(carbon,p,'z',[[0,.186],[.026,.187],[.037,.178],[.038,.149]],rings)
    lathe(titanium,p,'z',[[.034,.155],[.054,.15],[.106,.141],[.122,.136],[.122,.118]],rings)
    lathe(steel,p,'z',[[.109,.142],[.123,.138],[.123,.123]],rings)
    lathe(black,p,'z',[[.124,.123],[.046,.096],[.045,0]],rings)
    lathe(gold,p,'z',[[.078,.101],[.081,.097],[.081,.089]],rings)
    if(!low) {
      lathe(titanium,p,'z',[[.05,.047],[.111,.017],[.112,0]],18)
      for(let i=0;i<12;i++){
        const angle=TAU*i/12
        const spoke=(r,a,d)=>shift(p,[r*cos(angle+a),r*sin(angle+a),d])
        panel(steel,[spoke(.099,0,.067),spoke(.093,.21,.062),spoke(.033,.49,.093)])
      }
    }
    nozzles.push(p)
  }
  box(carbon,[0,.552,2.371],.489,.167,.039)
  stencil([[-.225,.489,2.394],[.225,.489,2.394],[.225,.614,2.394],[-.225,.614,2.394]],[0,0,900,207])
  stencil([[-.087,.745,2.356],[.087,.745,2.356],[.087,.823,2.356],[-.087,.823,2.356]],[665,313,359,245])
  box(tail,[0,.241,2.391],.215,.036,.021)
  const stopLamp=swatch(unlit(),0xff3247)
  box(carbon,[0,.935,2.34],.43,.048,.02)
  box(stopLamp,[0,.935,2.352],.399,.022,.009)

  // Multi-element racing wing with two offset supports and end plates.
  const wingH=retro?1.311:proto?1.415:1.378
  const wingX=retro?1.029:1.128
  const wingProfile=[[1.876,.008],[1.926,.026],[2.039,.026],[2.191,.051],[2.191,.017],[2.026,-.033],[1.936,-.024]]
  solid(retro?paint:carbon,wingProfile.map(([z,y])=>[-wingX,y+wingH,z]),[2*wingX,0,0])
  if(!retro) {
    box(carbon,[0,wingH+.063,2.189],wingX*2,.027,.014)
    box(paint,[0,wingH+.019,2.195],2*wingX,.014,.012)
    stencil([[-.421,wingH+.053,2.17],[.421,wingH+.053,2.17],[.421,wingH+.032,2],[-.421,wingH+.032,2]],[0,618,991,183])
  }
  for(const s of sign) {
    const x=(retro?.763:.477)*s
    const mount=[[1.746,.955],[1.909,.945],[2.118,wingH-.013],[1.99,wingH],[1.899,1.17]]
    solid(retro?paint:carbon,mount.map(([z,y])=>[x-.026,y,z]),[.052,0,0])
    box(midnight,[x,.966,1.837],.118,.031,.258)
    const endplate=retro?[[1.919,.014],[2.215,.071],[2.222,-.075],[1.939,-.063]]:
      [[1.831,.012],[1.936,.098],[2.239,.121],[2.214,-.137],[2.062,-.121],[1.89,-.047]]
    solid(paint,endplate.map(([z,y])=>[s*wingX,y+wingH,z]),[s*.027,0,0])
    const xp=s*(wingX+.029)
    if(!retro){
      panel(midnight,[[xp,wingH-.037,1.921],[xp,wingH-.017,2.234],[xp,wingH-.135,2.213],[xp,wingH-.115,2.067]])
      stencil([[xp,wingH-.028,2.089+s*.117],[xp,wingH-.028,2.089-s*.117],[xp,wingH+.098,2.089-s*.117],[xp,wingH+.098,2.089+s*.117]],[665,313,359,245])
    }
  }
  body.flush()

  // A single wheel is shared by all four corners. Only the rim, tire and
  // rotor spin. The steering pivot also carries the fixed brake caliper.
  const wheelTemplate=new THREE.Group()
  const rim=workshop(wheelTemplate)
  const rubber=swatch(low?satin:finish(.76,.03),0x14171c)
  const tread=swatch(rubber[0],0x07090c)
  const rimColor=swatch(metal,retro?0xd5a361:proto?0x6e7684:0x848996)
  const rimShade=swatch(metal,0x272b33)
  const axis=[0,0,0],res=low?16:48
  const radial=(m,profile,n=res)=>rim.lathe(m,axis,'x',profile,n)
  const polar=(x,r,t)=>[x,r*cos(t),r*sin(t)]
  if(low){
    radial(rubber,[[-.139,.012],[-.138,radius],[.128,radius],[.154,.366],[.154,.309]])
    radial(rimColor,[[.154,.332],[.157,.308]])
    radial(rimShade,[[.153,.309],[.066,.282],[.066,0]])
  } else {
    radial(rubber,[[-.155,.011],[-.155,.359],[-.137,.394],[-.112,radius],[.107,radius],[.129,.396],[.148,.383],[.16,.359],[.16,.334],[.151,.318]])
    radial(rimShade,[[.152,.328],[.153,.308],[.098,.293],[-.089,.293],[-.101,0]])
    radial(rimColor,[[.15,.335],[.159,.328],[.16,.312],[.145,.309]])
    radial(titanium,[[.029,.263],[.051,.263],[.051,0]])
    for(const d of [-.084,-.028,.028,.084]) radial(tread,[[d-.007,.403],[d+.007,.403]])
    for(const r of [.379,.346]) radial(tread,[[.161,r],[.161,r-.005]])
    for(let i=0;i<32;i++) {
      const t=TAU*i/32
      for(const s of sign) rim.panel(tread,[polar(.058*s,.4026,t),polar(.113*s,.405,t+.072),polar(.137*s,.394,t+.117),polar(.134*s,.396,t+.132),polar(.101*s,.404,t+.082),polar(.058*s,.4026,t+.017)])
      for(const r of [.226,.244]) {
        const a=t+r*5
        rim.panel(rimShade,[polar(.052,r-.005,a),polar(.052,r,a+.024),polar(.052,r+.005,a),polar(.052,r,a-.024)])
      }
    }
    radial(steel,[[.16,.325],[.161,.317]])
    radial(rimShade,[[.052,.157],[.063,.155],[.063,0]])
    for(let i=0;i<6;i++){
      const t=TAU*i/6
      rim.lathe(steel,polar(.159,.051,t),'x',[[0,.009],[.013,.009],[.014,0]],6)
    }
    // Small balance marks on the sidewall.
    for(let i=0;i<3;i++) for(let j=0;j<2;j++) {
      const a=.11*i+j*Math.PI
      rim.panel(white,[polar(.163,.367,a),polar(.163,.367,a+.056),polar(.163,.345,a+.081),polar(.163,.345,a+.021)])
    }
  }
  const spokes=retro?6:proto?8:5
  for(let i=0;i<spokes;i++){
    const t=i*TAU/spokes
    for(const s of (retro||proto?[1]:sign)) {
      const spread=retro?.206:proto?.175:.069
      const stem=t+(retro||proto?0:s*.086)
      const end=t+(retro?-.085:proto?.213:s*.237)
      const p=[polar(.148,.054,stem-.29),polar(.165,.193,stem-spread),polar(.155,.316,end-.048),polar(.155,.316,end+.048),polar(.165,.193,stem+spread),polar(.148,.054,stem+.29)]
      if(!low)rim.solid(rimShade,p,[-.042,0,0])
      rim.panel(rimColor,p.map(v=>shift(v,[.002,0,0])))
      if(!low) rim.panel(steel,[shift(p[1],[.004,0,0]),shift(p[2],[.004,0,0]),shift(lerp(p[2],p[3],.3),[.004,0,0])])
    }
  }
  if(low) radial(rimColor,[[.159,.081],[.159,0]],8)
  else {
    radial(rimColor,[[.112,.079],[.151,.079],[.159,.072],[.159,0]],16)
    radial(rimShade,[[.158,.036],[.167,.032],[.167,0]],16)
    radial(paint,[[.168,.019],[.168,0]],10)
  }
  rim.flush()
  const wheels=[]
  for(const z of wheelZ) for(const s of sign) {
    const pivot=new THREE.Group()
    pivot.position.set(s*(z<0?.926:.946),hubY,z)
    const wheel=wheelTemplate.clone()
    wheel.scale.x=s
    pivot.add(wheel)
    if(!low){
      const caliper=workshop(pivot)
      caliper.box(swatch(satin,0xff3916),[s*.08,.019,z<0?.219:-.219],.057,.189,.071)
      caliper.flush()
    }
    car.add(pivot)
    wheels.push({wheel,pivot,front:z<0})
  }
  const jets=new THREE.Group()
  jets.position.z=2.398
  car.add(jets)
  const jet=workshop(jets)
  const flame=unlit({transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,opacity:.74})
  flame.forceSinglePass=true
  const core=swatch(flame,0xe9ffff),stream=swatch(flame,0x3fbaff),edge=swatch(flame,0x382dc0)
  for(const [x,y] of nozzles) {
    const p=[x,y,0]
    jet.lathe(core,p,'z',[[.018,.084],[.169,.102],[.625,.018],[.956,0]],10)
    jet.lathe(stream,p,'z',[[.032,.104],[.263,.124],[.845,.045],[1.45,0]],10)
    jet.lathe(edge,p,'z',[[.026,.109],[.24,.147],[.603,.084],[1.776,0]],9)
  }
  jet.flush()
  const glows=[]
  if(!low&&atlas) {
    const texture=canvasTexture(128,ctx=>{
      const gradient=ctx.createRadialGradient(64,64,0,64,64,64)
      for(const [offset,opacity] of [[0,1],[.18,.57],[.46,.19],[.77,.053],[1,0]])
        gradient.addColorStop(offset,'rgba(255,255,255,'+opacity+')')
      ctx.fillStyle=gradient
      ctx.fillRect(0,0,128,128)
    })
    for(const s of sign) for(const type of ['front','rear','jet']) {
      const jet=type==='jet',rear=type==='rear'
      const glow=new THREE.Sprite(new THREE.SpriteMaterial({map:texture,
        color:jet?0x44cfff:rear?0xff142d:0xbbeeff,transparent:true,blending:THREE.AdditiveBlending,depthWrite:false,toneMapped:false}))
      if(jet) glow.position.set(s*.515,.395,2.584)
      else if(rear) glow.position.set(s*.645,.789,2.411)
      else glow.position.set(s*.754,retro?.659:.502,-2.437)
      glow.scale.set(jet?.86:1.13,jet?.83:.58,1)
      car.add(glow)
      glows.push({glow,jet,rear})
    }
  }
  let lastTime=0
  car.userData.update=({speed=0,steer=0,boost=false,brake=false,time=0,night=false}={})=>{
    const dt=Math.min(.1,max(0,time-lastTime))
    lastTime=time
    for(const {wheel,pivot,front} of wheels) {
      wheel.rotation.x-=speed*dt/radius
      if(front) pivot.rotation.y=-steer*.282
    }
    jets.visible=!!boost
    jets.scale.z=1+sin(time*71)*.166+.205*sin(time*89)
    stopLamp[0].color.setHex(brake?0xffffff:0x390511)
    tail[0].color.setHex(brake?0xffffff:0xdcbec6)
    for(const {glow,jet,rear} of glows) {
      glow.visible=!jet||!!boost
      glow.material.opacity=jet?.86:rear?(brake?.87:night?.47:.295):(night?.69:.18)
    }
  }
  car.userData.update()
  return car
}
