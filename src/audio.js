// The racing mix is synthesized locally. No streams or timelocked assets.
const clamp = (n, max = 1) => Math.max(0, Math.min(n, max))
const redline = [17, 28, 40, 52, 72, 84, 113]

// Bake a stereo, cross-plane V8 exhaust loop at 3600 rpm. Each bank has its
// own firing order, pressure tail and acoustic delay to the opposite ear.
function exhaust(ctx) {
  const b = ctx.createBuffer(2, 48000, 48000)
  const side = [0,1,1,0,1,0,0,1]
  const amplitude = [1,.95,.94,1.09,.95,1.04,1.03,.94]
  const TAU = Math.PI * 2
  const rand = () => Math.random() - .5
  const channels = [b.getChannelData(0), b.getChannelData(1)]
  // One pulse every 200 samples. Natural variation breaks up the harmonics.
  for (let k = 0; k < 240; k++) {
    const cyl = k % 8
    const gain = amplitude[cyl] * (1 + .23 * rand())
    const start = k*200 + Math.round(10*rand() + 15*Math.sin(k*TAU/60) + 9*Math.sin(k*TAU/16))
    const near = channels[side[cyl]], far = channels[1-side[cyl]]
    let gust = 0
    for (let i = 0; i < 760; i++) {
      const x = i/200, j = (start+i+48000)%48000
      gust = gust*.8 + rand()*.38
      const pulse = Math.exp(-x*2.8) * (Math.sin(TAU*x*.84) + .44*Math.sin(TAU*x*1.94)
        + .18*Math.sin(TAU*x*3.01) + .14*Math.sin(TAU*x*5.12) + .39*gust)
      const resonance = Math.exp(-x*1.13) * (Math.sin(TAU*x*.46) - .35*Math.sin(TAU*x*.25))
      near[j] += gain*(pulse + .54*resonance)
      far[(j+15)%48000] += gain*(.66*pulse + .11*resonance)
    }
  }
  for (const data of channels) {
    let dc = 0
    for (let i = 0; i < data.length; i++) {
      dc += data[i] / data.length
    }
    for (let i = 0; i < data.length; i++) data[i] = Math.tanh(1.25*(data[i]-dc))
  }
  return b
}

function noise(ctx) {
  const b = ctx.createBuffer(2, 144000, 48000)
  for (let ch = 0; ch < 2; ch++) {
    const a = b.getChannelData(ch)
    let bass = 0, body = 0, air = 0
    for (let i = 0; i < a.length; i++) {
      const white = Math.random() - .5
      bass = .995*bass + .029*white
      body = .95*body + .10*white
      air = .64*air + .25*white
      a[i] = bass + body + air + .23*white
    }
  }
  return b
}

export class RaceAudio {
  constructor() {
    this.muted = false
    this.rpm = 1050
    this.gear = 0
    this.shift = 0
    this.pressure = 0
    this.last = {}
  }

  unlock() {
    const Audio = globalThis.AudioContext || globalThis.webkitAudioContext
    if (!Audio) return
    if (!this.ctx) {
      try {
        const c = this.ctx = new Audio({latencyHint:'interactive'})
        this.master = c.createGain()
        this.master.gain.value = this.muted ? 0 : .91
        this.master.connect(c.destination)
        const limit = this.mix = c.createDynamicsCompressor()
        limit.threshold.value = -10
        limit.knee.value = 7
        limit.ratio.value = 8
        limit.attack.value = .003
        limit.release.value = .17
        limit.connect(this.master)
        this.drive = c.createGain()
        this.drive.gain.value = 0
        this.duck = c.createGain()
        this.drive.connect(this.duck).connect(limit)
        this.noise = noise(c)
        const loop = (type, freq, q, offset, buffer = this.noise) => {
          const src = c.createBufferSource()
          src.buffer = buffer
          src.loop = true
          const filter = c.createBiquadFilter()
          filter.type = type
          filter.frequency.value = freq
          filter.Q.value = q
          const level = c.createGain()
          level.gain.value = 0
          src.connect(filter).connect(level).connect(this.drive)
          src.start(0, offset)
          return {rate:src.playbackRate, freq:filter.frequency, gain:level.gain}
        }
        this.motor = loop('lowpass', 500, -2, 0, exhaust(c))
        this.intake = loop('bandpass', 590, .9, .86)
        this.wind = loop('lowpass', 690, -3, .37)
        this.road = loop('bandpass', 265, .86, 1.35)
        this.slide = loop('bandpass', 800, 9, 1.96)
        this.jet = loop('bandpass', 440, .55, 2.33)
        this.rumble = loop('lowpass', 150, 2, .09)
      } catch {
        this.ctx?.close().catch(()=>{})
        this.ctx = null
        return
      }
    }
    if (this.ctx.state !== 'running') this.ctx.resume().catch(()=>{})
  }

  setMuted(value) {
    this.muted = !!value
    if (this.ctx) this.master.gain.setTargetAtTime(this.muted ? 0 : .91, this.ctx.currentTime, .012)
  }

  update({speed=0, throttle=0, boost=false, drift=0, air=false, offroad=false, active=false, dt=.016}) {
    if (!this.ctx) return
    const t = this.ctx.currentTime
    const set = (param, value, tc = .044) => param.setTargetAtTime(value, t, tc)
    const v = Math.abs(speed)
    if (!!active !== this.active) {
      this.active = !!active
      set(this.drive.gain, active ? 1 : 0, active ? .08 : .02)
      this.gear = 0
      while (redline[this.gear] < v && this.gear < 6) this.gear++
      this.shift = this.pressure = 0
      this.rpm = 1050
      this.boosting = false
      this.prevGas = 0
    }
    if (!active) return
    dt = clamp(dt, .12)
    const pace = clamp(v/90), gas = boost ? 1 : clamp(throttle)
    this.shift = Math.max(0,this.shift - dt)
    if (!air && !this.shift && speed >= 0) {
      if (v >= redline[this.gear] && this.gear < 6) {
        this.gear++
        this.shift = .15
        if (gas > .3) {
          this.tone(90, 41, .105, .13)
          this.burst(310, 110, .083, .35, 0, .8)
        }
      } else if (this.gear > 0 && v < redline[this.gear-1]*.8) {
        this.gear--
        this.rpm += 530
      }
    }
    const cut = this.shift > .03 ? .32 : 1
    const target = air ? 2200 + gas*5200 : Math.max(1050 + gas*1520, v/redline[this.gear]*7160)
    this.rpm += (Math.min(7900,target) - this.rpm)*(1-Math.exp(-dt*(this.shift ? 26 : air ? 5 : 11)))
    this.pressure += (gas*cut - this.pressure)*(1-Math.exp(-dt*7))
    const rev = this.rpm/7450
    const load = this.pressure
    const wobble = Math.sin(t*13) + .6*Math.sin(t*41.3)
    const flutter = .61*Math.sin(t*3.2) + .45*Math.sin(t*7.6) + Math.random()-.5
    set(this.motor.rate, (this.rpm + wobble*22 + flutter*rev*78)/3600, .019)
    set(this.motor.gain, (.115 + .048*rev + .091*gas + .013*rev*flutter)*cut, .02)
    set(this.motor.freq, 440 + rev*810 + load*rev*2450)
    set(this.intake.gain, (.16+.55*load)*rev)
    set(this.intake.freq, 330 + rev*920)
    set(this.intake.rate, .42 + rev*.84)
    set(this.wind.gain, pace*pace*.49 + (air ? .13 : 0))
    set(this.wind.freq, 540 + 1110*pace)
    set(this.road.rate, .35 + pace*1.07)
    set(this.road.freq, offroad ? 180 : 310 + pace*400)
    set(this.road.gain, air ? 0 : Math.sqrt(pace)*(offroad ? .94 + .16*wobble : .35))
    set(this.slide.freq, 810 + 380*pace + 95*wobble, .018)
    set(this.slide.gain, air || offroad ? 0 : clamp(drift)*clamp(v/13)*1.75)
    if (!!boost !== this.boosting) {
      this.boosting = !!boost
      if (boost) {
        this.burst(220, 1930, .38, .72)
        this.tone(109, 43, .29, .19)
      } else this.burst(2620, 450, .25, .47)
    } else if (this.prevGas > .7 && gas < .3 && rev > .48 && load > .5) {
      this.burst(2410, 675, .26, .44, 0, 1.5)
      this.burst(412, 207, .12, .37, .084)
    }
    this.prevGas = gas
    set(this.jet.gain, boost ? .78 : 0, boost ? .055 : .14)
    set(this.jet.freq, 565 + 550*pace + 50*wobble)
    set(this.rumble.gain, boost ? .79 : 0)
    set(this.rumble.freq, 135 + pace*95)
  }

  // Short one-shot voices. All sources self-terminate, including delayed ones.
  voice(source, node, at, span, peak, attack, pan) {
    const c = this.ctx, volume = c.createGain()
    volume.gain.setValueAtTime(0, at)
    volume.gain.linearRampToValueAtTime(peak, at+attack)
    volume.gain.exponentialRampToValueAtTime(peak*.21, at+attack+(span-attack)*.46)
    volume.gain.exponentialRampToValueAtTime(.0001, at+span)
    node.connect(volume)
    if (pan && c.createStereoPanner) {
      const stereo = c.createStereoPanner()
      stereo.pan.value = pan
      volume.connect(stereo).connect(this.mix)
    } else volume.connect(this.mix)
    if (source.buffer) source.start(at, Math.random()*2)
    else source.start(at)
    source.stop(at + span+.008)
  }

  tone(from, to, span, peak, delay=0, type='sine', pan=0) {
    const c = this.ctx, osc = c.createOscillator(), t = c.currentTime+delay
    osc.type = type
    osc.frequency.setValueAtTime(from, t)
    osc.frequency.exponentialRampToValueAtTime(to, t+span*.64)
    this.voice(osc, osc, t, span, peak, .004, pan)
  }

  burst(from, to, span, peak, delay=0, q=.69, pan=0, attack=.009) {
    const c = this.ctx, s = c.createBufferSource(), f = c.createBiquadFilter(), t = c.currentTime+delay
    s.buffer = this.noise
    f.type = 'bandpass'
    f.Q.value = q
    f.frequency.setValueAtTime(from, t)
    f.frequency.exponentialRampToValueAtTime(to, t+span*.72)
    s.connect(f)
    this.voice(s, f, t, span, peak, attack, pan)
  }

  play(name) {
    if (!this.ctx || this.muted) return
    const t = this.ctx.currentTime
    if (t - this.last[name] < (name === 'crash' ? .27 : .055)) return
    this.last[name] = t
    // Keep timing cues and physical impacts clear through the engine mix.
    if (['jump','flip','land','crash','pad','go','checkpoint','lap','finish'].includes(name)) {
      this.duck.gain.cancelScheduledValues(t)
      this.duck.gain.setTargetAtTime(.56, t, .012)
      this.duck.gain.setTargetAtTime(1, t + (name === 'lap' ? .22 : .093), .082)
    }
    const notes = (sequence, gap, duration, volume) => {
      sequence.forEach((hz,i) => {
        this.tone(hz, hz, duration, volume, i*gap, 'triangle')
        this.tone(hz*2.003, hz*2, duration*.68, volume*.28, i*gap)
      })
    }
    switch(name) {
      case 'hover':
        this.tone(1130, 810, .054, .042)
        break
      case 'click':
        this.tone(960, 570, .079, .092, 0, 'triangle')
        this.burst(3100, 1570, .068, .33)
        break
      case 'start':
        this.burst(260, 3140, .68, .59, 0, .55, 0, .17)
        this.tone(131, 48, .43, .23, .17)
        notes([392,587.33,784], .052, .34, .105)
        break
      case 'tick':
        notes([659.25], 0, .25, .175)
        this.tone(130, 76, .11, .14)
        break
      case 'go':
        notes([1318.51,987.77], .018, .76, .173)
        this.burst(550, 180, .58, .72)
        this.tone(147, 47, .44, .25)
        break
      case 'jump':
        this.tone(175, 53, .22, .23)
        this.burst(700, 2840, .27, .95)
        this.burst(145, 650, .42, .75)
        break
      case 'flip':
        this.burst(260, 2450, .33, 1.07, 0, .72, -.47, .065)
        this.burst(2200, 250, .41, 1.05, .089, .72, .47, .063)
        this.tone(129, 59, .32, .13, .072)
        break
      case 'land':
        this.tone(109, 43, .24, .21)
        this.burst(410, 110, .24, .92)
        this.burst(1460, 440, .18, .54, .054)
        break
      case 'crash':
        this.burst(1680, 120, .56, 1.6)
        this.burst(470, 1940, .33, 1.02, .065, .92, -.34)
        this.burst(3150, 940, .39, .55, .141, 1.23, .46)
        this.tone(120, 39, .45, .38, 0, 'triangle')
        this.tone(528, 474, .31, .084, .012, 'triangle')
        break
      case 'pad':
        this.burst(350, 2700, .4, .88, 0, 1.3)
        this.tone(330, 1330, .25, .105)
        break
      case 'checkpoint': notes([783.99,1174.66], .074, .31, .163); break
      case 'lap': notes([587.33,880,1174.66], .102, .52, .166); break
      case 'finish':
        this.burst(2800, 520, .88, .7)
        this.tone(114, 45, .65, .23)
        notes([392,493.88,587.33,784,987.77,1174.66], .096, .83, .165)
        notes([196,246.94,293.67,392], .159, 1.08, .135)
        break
      case 'pause': notes([880,587.33], .056, .2, .09); break
      case 'unpause': notes([587.33,880], .056, .2, .09); break
    }
  }
}
