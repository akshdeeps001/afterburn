import * as T from 'three'
import { paint } from './art.js'
import { randomSeed } from './routes.js'

const { PI, sin, cos } = Math
const neon = [0x00defb, 0xff2682, 0x7183ff, 0xeb5bf8, 0xff7545, 0x5ff7cf]

// The first two rows of the night atlas are glass curtain walls. The lower
// row holds six wide billboards, so all lit facades can share a draw call.
function architectureAtlas(city) {
  const size = city ? 1536 : 512
  return paint(size, size, c => {
    const rand = randomSeed(868)
    const rect = (x, y, w, h, col) => {
      c.fillStyle = col
      c.fillRect(x, y, w, h)
    }
    if (!city) {
      rect(0, 0, 512, 512, '#edece4')
      for (let i = 0; i < 16; i++) {
        let y = i * 32
        rect(0, y, 512, 4, '#a1b4be')
        const g = c.createLinearGradient(0, y, 0, y + 22)
        g.addColorStop(0, '#2d5f73')
        g.addColorStop(1, '#77b9ce')
        rect(0, y + 4, 512, 20, g)
        for (let j = 0; j < 16; j++) {
          const x = j * 32
          if (rand() < .3) rect(x, y + 4, 26, 18, '#f1fcf886')
          rect(x, y + 4, 2, 19, '#e5ebec')
          rect(x, y + 14, 32, 2, '#c0dde7')
        }
        rect(0, y + 23, 512, 3, '#ffffff')
      }
      return
    }
    const colors = ['#49daff', '#ff5598', '#89aaff', '#cb8eff', '#ffc885', '#83e9e1']
    const dark = ['#101e3b', '#221530', '#0f1732', '#241949', '#20192c', '#0d1d32']
    for (let style = 0; style < 6; style++) {
      c.save()
      c.translate(style % 3 * 512, Math.floor(style / 3) * 512)
      rect(0, 0, 512, 512, dark[style])
      const gap = style % 2 ? 4 : 2
      for (let row = 0; row < 16; row++) {
        const y = row * 32, entireFloor = rand() < .09
        rect(0, y, 512, 3, '#657ac335')
        rect(0, y + 26, 512, 5, '#05071a75')
        let lit = false
        for (let col = 0; col < 16; col++) {
          const x = col * 32
          if (rand() < .5) lit = rand() < .40
          const on = entireFloor || lit || rand() < .06
          const color = rand() < .22 ? '#ffdfb4' : colors[style]
          const pane = c.createLinearGradient(x, y + 5, x, y + 26)
          pane.addColorStop(0, on ? color : '#253255')
          pane.addColorStop(1, on ? color + '67' : '#14152c')
          c.globalAlpha = on ? .49 + rand() * .51 : .3 + rand() * .47
          rect(x + gap, y + 5, 32 - 2 * gap, 20, pane)
          if (on) {
            rect(x + gap, y + 6, 32 - 2 * gap, 2, '#ffffeed0')
            if (rand() > .4) rect(x + 6, y + 15, rand() * 13, 10, '#15143590')
            if (rand() > .7) rect(x + gap, y + 6, 32 - 2 * gap, 5, '#080c3890')
          }
          rect(x + 15, y + 4, 1, 22, '#08142488')
          c.globalAlpha = 1
        }
      }
      for (let j = 0; j < 512; j += style % 2 ? 96 : 128) {
        rect(j, 0, 3, 512, '#03051c')
        rect(j + 3, 0, 2, 512, colors[style] + '42')
      }
      c.restore()
    }
    const brands = ['FLUX', 'MIRAGE', 'KINETIC', 'NOVA', 'NITRO', 'ORBIT']
    for (let i = 0; i < 6; i++) {
      c.save()
      c.translate(i % 3 * 512, 1024 + Math.floor(i / 3) * 256)
      c.beginPath(); c.rect(0, 0, 512, 256); c.clip()
      const tint = colors[i], gradient = c.createLinearGradient(0, 0, 480, 240)
      gradient.addColorStop(0, dark[i])
      gradient.addColorStop(.54, ['#024b99', '#85215b', '#3337da', '#7933ae', '#bf303b', '#047572'][i])
      gradient.addColorStop(1, dark[i])
      rect(0, 0, 512, 256, gradient)
      c.strokeStyle = tint
      c.lineWidth = 4
      c.strokeRect(8, 8, 496, 240)
      c.globalAlpha = .68
      for (let j = 0; j < 9; j++) {
        c.beginPath()
        if (i % 3 === 0) c.ellipse(145, 113, 115 + j * 14, 49 + j * 7, -.7, 0, PI * 2)
        if (i % 3 === 1) {
          c.moveTo(25, 240 - j * 11); c.lineTo(114, 153 - j * 11)
          c.lineTo(197, 240 - j * 11); c.lineTo(343, 103 - j * 11); c.lineTo(488, 240 - j * 11)
        }
        if (i % 3 === 2) { c.moveTo(212 + j * 33, 247); c.lineTo(365 + j * 33, 9) }
        c.stroke()
      }
      c.globalAlpha = 1
      c.shadowColor = '#100d34'; c.shadowBlur = 12
      c.textAlign = 'center'; c.textBaseline = 'middle'
      c.fillStyle = 'white'; c.font = 'italic 900 114px Condensed, Arial, sans-serif'
      c.fillText(brands[i], 252, 118, 445)
      c.fillStyle = tint; c.font = 'bold 21px Arial, sans-serif'
      c.fillText(['R A C I N G', 'H A R B O R', 'E N E R G Y', 'M O T O R S', 'C L U B', 'A U D I O'][i], 256, 196)
      c.restore()
    }
  })
}

// Build static triangle batches. Positions are expressed in each lot's local
// coordinates, with +Z facing the road and Y measured from the entrance.
export function addBuildings(scene, route) {
  const { t, length, pts, frame, land } = route
  const city = t.biome === 'city', coast = t.biome === 'coast'
  const village = t.biome === 'alpine' || t.biome === 'pass'
  const group = new T.Group()
  group.name = 'Buildings'
  scene.add(group)
  if (!(city || coast || village)) return group
  const rand = randomSeed(t.seed ^ 287)
  const pick = n => Math.floor(rand() * n)
  const batch = () => ({ pos: [], colors: [], uv: [], indices: [] })
  const walls = batch(), glazing = batch(), lights = batch(), glow = batch()
  let ox, oy, oz, ca, sa
  const anchor = (x, y, z, angle) => {
    ox = x; oy = y; oz = z; ca = cos(angle); sa = sin(angle)
  }
  function panel(out, corners, color, uv = null) {
    const n = out.pos.length / 3, rgb = new T.Color(color)
    for (const [x, y, z] of corners) {
      out.pos.push(ox + ca * x + sa * z, oy + y, oz + ca * z - sa * x)
      out.colors.push(rgb.r, rgb.g, rgb.b)
    }
    out.indices.push(n, n + 1, n + 2)
    if (corners.length === 4) out.indices.push(n, n + 2, n + 3)
    if (uv) {
      const [x, y, w, h, size] = uv
      const u0 = (x + .75) / size, v0 = 1 - (y + h - .75) / size
      const u1 = (x + w - .75) / size, v1 = 1 - (y + .75) / size
      out.uv.push(u0, v0, u1, v0, u1, v1, u0, v1)
    }
  }
  function box(x, y, z, w, h, d, color, out = walls, slope = 0) {
    const face = (i, j, k) => [x + i * w / 2, y + (j * h + i * slope) / 2, z + k * d / 2]
    const a = face(-1,-1,1), b = face(1,-1,1), c = face(1,1,1), d0 = face(-1,1,1)
    const e = face(-1,-1,-1), f = face(1,-1,-1), g = face(1,1,-1), h0 = face(-1,1,-1)
    panel(out, [a,b,c,d0], color); panel(out, [f,e,h0,g], color)
    panel(out, [e,a,d0,h0], color); panel(out, [b,f,g,c], color)
    panel(out, [d0,c,g,h0], color); panel(out, [e,f,b,a], color)
  }
  function facade(w, d, y, h, style) {
    const W = w / 2, D = d / 2
    const points = [[-W,D], [W,D], [W,-D], [-W,-D]]
    const tileSize = city ? 1536 : 512
    for (let i = 0; i < 4; i++) {
      const [x1,z1] = points[i], [x2,z2] = points[(i + 1) % 4]
      const floors = Math.max(1, Math.round(h / (city ? 3.75 : 3.3)))
      const bays = Math.max(2, Math.min(16, Math.round((i % 2 ? d : w) / 2.6)))
      const xuv = style % 3 * 512 + pick(17 - bays) * 32
      const yuv = Math.floor(style / 3) * 512
      const color = city ? (i % 2 ? 0xcac5eb : 0xffffff) : (i % 2 ? 0xb5ceda : 0xfffbef)
      for (let j = 0; j < floors; j += 16) {
        const rows = Math.min(16, floors - j)
        const low = y + j * h / floors, high = y + (j + rows) * h / floors
        panel(glazing, [[x1,low,z1],[x2,low,z2],[x2,high,z2],[x1,high,z1]], color,
          [xuv, yuv, bays * 32, rows * 32, tileSize])
      }
    }
  }
  function neonLine(x, y, z, dx, dy, dz, color, r = .13) {
    const len = Math.hypot(dx, dy, dz)
    const dxp = dy ? r : 0, dyp = dy ? 0 : r
    for (const soft of [false, true]) {
      const k = soft ? 12 : 1
      const a = [x - dxp * k, y - dyp * k, z]
      const b = [x + dxp * k, y + dyp * k, z]
      if (dx < 0) [a[1], b[1]] = [b[1], a[1]]
      if (!len) continue
      panel(soft ? glow : lights, [a,b,[b[0]+dx,b[1]+dy,z+dz],[a[0]+dx,a[1]+dy,z+dz]], color,
        soft ? [0,0,64,64,64] : null)
    }
  }
  function highRise(w, d, height, distant, face) {
    const style = pick(6), accent = neon[style], podium = 5.5 + rand() * 4
    const metal = [0x263357,0x3e274c,0x242b46,0x3f3563,0x383042,0x254651][style]
    box(0, podium / 2 - 3, 0, w + 2, podium + 6, d + 2, metal)
    box(0, podium - .4, 0, w + 2.25, .27, d + 2.25, accent, lights)
    let y = podium
    const bands = height > 66 && rand() < .5 ? 3 : 1
    for (let j = 0; j < bands; j++) {
      const h = bands === 1 ? height : height * [.64, .22, .14][j]
      const W = w * (1 - j * .14), D = d * (1 - j * .15)
      facade(W, D, y, h, style)
      box(0, y + h, 0, W + .52, .68, D + .52, metal)
      if (rand() < .8) box(0, y + h - .48, 0, W + .43, .39, D + .43, accent, lights)
      if (!j && !distant) {
        for (const side of [-1,1]) {
          box(side * (W / 2 - .23), y + h / 2, D / 2, .7, h, .8, metal)
          if (style % 3 !== 2) neonLine(side * (W / 2 - .27), y, D / 2 + .42, 0, h, 0, accent)
        }
      }
      y += h
    }
    box(0, y + 1.8, 0, w * .38, 3.6, d * .48, metal)
    if (rand() < .47) {
      const mast = 6 + 16 * rand()
      box(0, y + 3 + mast / 2, 0, .52, mast, .52, 0x485675)
      box(0, y + 3 + mast, 0, .82, .89, .82, 0xff3655, lights)
    }
    if (distant) return
    box(0, 2.3, d / 2 + 1.02, w, 4.6, .12, 0x101723, lights)
    for (let i = -2; i <= 2; i++) box(w * i / 5, 2.5, d / 2 + 1.13, .34, 5, .65, 0x426188)
    neonLine(-w / 2, 4.7, d / 2 + 1.48, w, 0, 0, accent, .14)
    if (rand() < .51) {
      const brand = pick(6), front = rand() < .46
      const width = Math.min((front ? w : d) * .84, 18), top = podium + 3 + rand() * 5
      const offset = (front ? d : w) / 2 + .36
      const a = (u,v) => front ? [u,top+v,offset] : [face*offset,top+v,-face*u]
      const r = width / 2
      if (front) box(0, top+r/2, offset-.12, width+.54, r+.53, .23, 0x060c26)
      else box(face*(offset-.12), top+r/2, 0, .23, r+.53, width+.54, 0x060c26)
      panel(glazing, [a(-r,0),a(r,0),a(r,r),a(-r,r)], 0xffffff,
        [brand%3*512,1024+Math.floor(brand/3)*256,512,256,1536])
    }
  }

  function resort(w, d, h, flagship) {
    const white = 0xfdfaf1
    box(0, 1.8, 0, w + 8, 5.4, d + 6, 0xd6d8d7)
    box(0, 5, 0, w + 10, .9, d + 7.5, white)
    const tiers = flagship ? 3 : rand() < .5 ? 2 : 1
    let y = 5
    for (let j = 0; j < tiers; j++) {
      const W = w * (1 - j * .17), D = d * (1 - j * .16)
      const height = tiers === 1 ? h : h * (tiers === 2 ? [.79,.21] : [.66,.21,.13])[j]
      facade(W, D, y, height, 0)
      for (const side of [-1,1]) box(side * W * .46, y + height / 2, 0, 1.36, height, D + 1.55, white)
      box(0, y + height + .21, 0, W + 2.75, 1.32, D + 2, white)
      y += height + .75
    }
    box(-w * .05, y + 1.25, 0, w * .49, 2.6, d * .43, 0xf4f1ec)
    if (flagship) {
      box(0, y / 2 + 6, 0, 3.2, y + 11, d + 2, white)
      box(0, y / 2 + 6, 0, 1.44, y + 11.5, d + 2.15, 0x469eb5)
      box(0, y + 17, 0, .54, 13, .52, 0xeeeeec)
    }
  }

  function villa() {
    const wall = 0xf5eee1, glass = 0x2a5366, wood = 0xa36940
    const w = 13 + rand() * 5
    box(0,-3.2,0,w+4,6.7,13,0xb4a08a)
    box(0,0,0,w+4.4,.42,13.4,wall)
    box(0,1.88,0,w,3.6,9,wall)
    box(0,1.84,.86,w+.04,3,7.38,glass)
    box(-w*.16,1.94,4.77,4.5,3.65,.66,wood)
    box(-w*.16,1.56,5.12,1.65,3,.15,0x28363b)
    box(0,3.81,.62,w+1.42,.44,11.42,wall)
    box(1.2,5.74,-.2,w*.83,3.54,8.82,glass)
    box(1.2,7.61,-.07,w*.83+1.68,.48,10.63,wall)
    box(1.2,7.97,0,w*.67,.32,9.1,0xcac9c0)
    for (let i=0;i<7;i++) {
      box((i-3)*w*.137+1.2,5.67,4.23,.16,3.6,.3,wall)
      box(w*.24+i*.33,4.05,4.53,.135,7.33,1.42,wood)
    }
    for (let i=0;i<4;i++) box(-w/2+.08,5.63,4-i*2.55,.26,3.84,.26,wall)
    box(0,4.62,6.01,w*.9,1.02,.065,0x7eafbd)
    box(0,5.16,6.01,w*.91,.08,.13,0xe4ebf1)
  }

  function chalet() {
    const w = 8 + rand() * 4, d = 8 + rand() * 3
    const wood = pick(2) ? 0x79432b : 0x613b30
    const roof = pick(2) ? 0x3a414b : 0x794337
    const pane = t.night ? (pick(2) ? 0xffac4b : 0xffdd9a) : 0x2b5060
    const glass = t.night ? lights : walls
    box(0,-2.78,0,w+.4,6,d+.49,0x837776)
    box(0,1.56,0,w,3.13,d,0xe4d8c5)
    box(0,4.48,0,w+.31,2.87,d+.32,wood)
    for (const side of [-1,1]) {
      const z = side*(d/2+.16)
      panel(walls, [[-side*w/2,5.88,z],[side*w/2,5.88,z],[0,9.46,z]], wood)
      const pitch = 3.95
      box(side*(w+2.1)/4,7.48,0,(w+2.1)/2+.06,.36,d+2.34,roof,walls,-side*pitch)
      box(side*(w+2.1)/4,7.7,0,(w+2.1)/2+.06,.16,d+2.34,0xdde3e4,walls,-side*pitch)
      for (const y of [1.86,4.55]) {
        box(side*w*.315,y,d/2+.22,1.74,1.55,.13,pane,glass)
        box(side*w*.315,y,d/2+.31,.11,1.6,.13,wood)
        box(side*w*.315,y+.22,d/2+.31,1.76,.12,.13,wood)
        box(side*w*.51,y,0,.42,1.56,1.68,pane,glass)
      }
    }
    box(0,1.4,d/2+.06,1.63,2.87,.24,wood)
    box(0,6.84,d/2+.195,1.85,1.42,.16,pane,glass)
    box(w*.28,8,-d*.2,1.06,3.88,1.08,0x8e6f5b)
    box(w*.28,9.98,-d*.2,1.22,.27,1.23,roof)
    box(0,3.13,d/2+.85,w+.35,.27,1.65,wood)
    box(0,4.18,d/2+1.65,w+.31,.14,.17,wood)
    for (let j=-5;j<=5;j++) box(w*j/10,3.7,d/2+1.65,.14,1.07,.13,wood)
  }

  // Conservative footprint tests against all course samples protect the
  // roadway at hairpins, where the closest point can lie on a different leg.
  const lots = []
  function clear(x, z, radius) {
    const limit = (radius + 15.1) ** 2
    for (const p of pts) {
      if ((p.x-x)**2 + (p.z-z)**2 < limit) return false
    }
    for (const p of lots) {
      if ((p.x-x)**2 + (p.z-z)**2 < (radius+p.r)**2) return false
    }
    lots.push({x,z,r:radius})
    return true
  }
  if (city || coast) {
    const count = city ? 12 : 4
    for (let j = 0; j < count; j++) {
      const center = city ? -120 - j*318 : [-351,-1152,-2080,-2800][j]
      const side = city && j%3===1 ? 1 : -1
      const extreme = Math.max(...pts.filter(p => Math.abs(p.z-center)<300).map(p=>side*p.x), 0)
      const shore = side*(extreme + (city ? 112 : 255))
      const n = city ? 9 : 7
      const base = city ? 0x272132 : 0xb6a78b
      anchor(shore + side*57,-5.4,center,0)
      box(0,-3,0,114,8,338,base)
      box(0,1.39,0,111,.89,332,city ? 0x5c6784 : 0x718c68)
      box(0,2.03,0,107,.47,326,city ? 0x51cdff : 0xe1dfcc,city ? lights : walls)
      for (let row = 0; row < 2; row++) {
        for (let k = 0; k < n; k++) {
          if (rand() < .18 && k !== 3) continue
          const x = shore + side * (26 + row*49 + rand()*13)
          const z = center+(k-(n-1)/2)*(city?35:44)
          const hero = k===3 && row===1
          anchor(x,-3.19,z,-side*(PI/2-.22-rand()*.33))
          if (city) highRise(16+rand()*12,19+rand()*12,hero?210:37+rand()*105+row*52,true,-side)
          else resort(19+rand()*11,15+rand()*10,hero?109:19+rand()*36+row*19,hero)
        }
      }
    }
  }
  if (city) {
    for (const side of [1,-1]) {
      for (let s = -136; s < length+247; s += 31 + rand()*19) {
        const w = 16 + rand()*10, d = 15 + rand()*9
        const u = side*(34+rand()*8)
        const p = frame(s,u), y = land(s,u,p.y)
        if (y < p.y-5 || !clear(p.x,p.z,Math.hypot(w+2.5,d+3.2)/2)) continue
        anchor(p.x,y-.06,p.z,-side*PI/2-p.a)
        highRise(w,d,15+rand()**1.6*95,false,side)
      }
    }
  } else {
    const spacing = village ? 670 : 765
    for (let s=coast ? 84 : 154; s<length; s+=spacing) {
      const n = 3+pick(4)
      for (let i=0;i<n;i++) {
        const along=s+32*i, u=31+rand()*10
        const p=frame(along,u)
        if (!clear(p.x,p.z,coast?13.3:10.3)) continue
        anchor(p.x,land(along,u-4,p.y),p.z,-PI/2-p.a)
        if (coast) villa()
        else chalet()
      }
    }
  }
  function addBatch(data, material, shadow = false) {
    const geo = new T.BufferGeometry()
    geo.setAttribute('position',new T.Float32BufferAttribute(data.pos,3))
    geo.setAttribute('color',new T.Float32BufferAttribute(data.colors,3))
    if (data.uv.length) geo.setAttribute('uv',new T.Float32BufferAttribute(data.uv,2))
    geo.setIndex(data.indices)
    if (shadow) geo.computeVertexNormals()
    const mesh = new T.Mesh(geo,material)
    mesh.castShadow = mesh.receiveShadow = shadow
    group.add(mesh)
  }
  addBatch(walls,new T.MeshLambertMaterial({vertexColors:true}),true)
  const bright = { vertexColors:true, toneMapped:false }
  if (glazing.pos.length) addBatch(glazing,new T.MeshBasicMaterial({...bright,map:architectureAtlas(city)}))
  if (lights.pos.length) addBatch(lights,new T.MeshBasicMaterial({...bright,side:T.DoubleSide}))
  if (glow.pos.length) {
    const map = paint(64,64,c=>{
      const g = c.createLinearGradient(0,0,64,0)
      for (const [k,a] of [[0,0],[.3,.09],[.5,.46],[.7,.09],[1,0]]) g.addColorStop(k,'rgba(255,255,255,'+a+')')
      c.fillStyle=g; c.fillRect(0,0,64,64)
    })
    addBatch(glow,new T.MeshBasicMaterial({...bright,map,transparent:true,depthWrite:false,blending:T.AdditiveBlending,side:T.DoubleSide,forceSinglePass:true}))
  }
  return group
}
