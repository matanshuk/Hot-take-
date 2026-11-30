// Synthesized sound for the pressure gauge (Web Audio, no audio files).
// Browsers only allow sound after a tap, so `unlock()` is called from the button that opens the gauge.

let ctx: AudioContext | null = null
let master: GainNode | null = null
let noiseBuf: AudioBuffer | null = null
let hiss: { src: AudioBufferSourceNode; gain: GainNode } | null = null
let fire: { src: AudioBufferSourceNode; gain: GainNode } | null = null
let rumble: { osc: OscillatorNode; gain: GainNode } | null = null

const KEY = 'mahloket-sound'
export function soundOn() {
  try {
    return localStorage.getItem(KEY) !== 'off'
  } catch {
    return true
  }
}
export function setSoundOn(on: boolean) {
  try {
    localStorage.setItem(KEY, on ? 'on' : 'off')
  } catch {
    /* ignore */
  }
  if (master && ctx) master.gain.setTargetAtTime(on ? 0.9 : 0, ctx.currentTime, 0.05)
}

export function unlock() {
  try {
    if (!ctx) {
      const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
      if (!AC) return
      ctx = new AC()
      master = ctx.createGain()
      master.gain.value = soundOn() ? 0.9 : 0
      const comp = ctx.createDynamicsCompressor()
      master.connect(comp).connect(ctx.destination)
      noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate)
      const d = noiseBuf.getChannelData(0)
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1
    }
    if (ctx.state === 'suspended') void ctx.resume()
  } catch {
    ctx = null
  }
}

function loopNoise(filter: BiquadFilterType, freq: number, q: number) {
  const src = ctx!.createBufferSource()
  src.buffer = noiseBuf
  src.loop = true
  const f = ctx!.createBiquadFilter()
  f.type = filter
  f.frequency.value = freq
  f.Q.value = q
  const gain = ctx!.createGain()
  gain.gain.value = 0
  src.connect(f).connect(gain).connect(master!)
  src.start()
  return { src, gain }
}

/** Continuous layers: hiss (steam), roar (fire), low groan (pressure). Values 0..1. */
export function setLayers(steam: number, fireAmt: number, pressure: number) {
  if (!ctx || !master) return
  hiss ??= loopNoise('highpass', 3200, 0.7)
  fire ??= loopNoise('lowpass', 520, 0.9)
  if (!rumble) {
    const osc = ctx.createOscillator()
    osc.type = 'sawtooth'
    osc.frequency.value = 42
    const lp = ctx.createBiquadFilter()
    lp.type = 'lowpass'
    lp.frequency.value = 140
    const gain = ctx.createGain()
    gain.gain.value = 0
    osc.connect(lp).connect(gain).connect(master)
    osc.start()
    rumble = { osc, gain }
  }
  const t = ctx.currentTime
  hiss.gain.gain.setTargetAtTime(steam * 0.16, t, 0.15)
  fire.gain.gain.setTargetAtTime(fireAmt * 0.5, t, 0.2)
  rumble.gain.gain.setTargetAtTime(pressure * 0.12, t, 0.2)
  rumble.osc.frequency.setTargetAtTime(38 + pressure * 30, t, 0.3)
}

export function stopLayers() {
  if (!ctx) return
  const t = ctx.currentTime
  for (const l of [hiss, fire]) l?.gain.gain.setTargetAtTime(0, t, 0.3)
  rumble?.gain.gain.setTargetAtTime(0, t, 0.3)
}

function burst(dur: number, type: BiquadFilterType, freq: number, vol: number, at = 0) {
  if (!ctx || !master || !noiseBuf) return
  const t = ctx.currentTime + at
  const src = ctx.createBufferSource()
  src.buffer = noiseBuf
  src.playbackRate.value = 0.8 + Math.random() * 0.5
  const f = ctx.createBiquadFilter()
  f.type = type
  f.frequency.value = freq
  const g = ctx.createGain()
  g.gain.setValueAtTime(vol, t)
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur)
  src.connect(f).connect(g).connect(master)
  src.start(t, Math.random())
  src.stop(t + dur + 0.05)
}
function ping(freq: number, dur: number, vol: number, at = 0) {
  if (!ctx || !master) return
  const t = ctx.currentTime + at
  const o = ctx.createOscillator()
  o.type = 'sine'
  o.frequency.setValueAtTime(freq, t)
  o.frequency.exponentialRampToValueAtTime(freq * 0.92, t + dur)
  const g = ctx.createGain()
  g.gain.setValueAtTime(vol, t)
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur)
  o.connect(g).connect(master)
  o.start(t)
  o.stop(t + dur + 0.05)
}

/** metal groan: a short detuned low sweep */
export function creak(strength = 1) {
  if (!ctx || !master) return
  const t = ctx.currentTime
  const o = ctx.createOscillator()
  o.type = 'sawtooth'
  const base = 70 + Math.random() * 60
  o.frequency.setValueAtTime(base, t)
  o.frequency.linearRampToValueAtTime(base * (0.7 + Math.random() * 0.6), t + 0.5)
  const f = ctx.createBiquadFilter()
  f.type = 'bandpass'
  f.frequency.value = 300 + Math.random() * 400
  f.Q.value = 8
  const g = ctx.createGain()
  g.gain.setValueAtTime(0.0001, t)
  g.gain.exponentialRampToValueAtTime(0.18 * strength, t + 0.08)
  g.gain.exponentialRampToValueAtTime(0.0001, t + 0.6)
  o.connect(f).connect(g).connect(master)
  o.start(t)
  o.stop(t + 0.65)
}

/** glass crack: sharp snap plus a couple of high pings */
export function crack(strength = 1) {
  burst(0.09, 'highpass', 2500, 0.9 * strength)
  burst(0.25, 'bandpass', 1800, 0.35 * strength, 0.02)
  ping(2600 + Math.random() * 1500, 0.35, 0.08 * strength, 0.01)
  ping(4200 + Math.random() * 1500, 0.25, 0.05 * strength, 0.04)
}

/** the dial breaking apart: a heavy crash followed by tinkling shards */
export function shatter() {
  burst(0.5, 'lowpass', 900, 1)
  burst(0.35, 'highpass', 3000, 0.9)
  for (let i = 0; i < 14; i++) ping(2500 + Math.random() * 4500, 0.2 + Math.random() * 0.3, 0.05, 0.05 + Math.random() * 0.9)
}

/** fire pop */
export function pop() {
  burst(0.04 + Math.random() * 0.04, 'bandpass', 900 + Math.random() * 1600, 0.25 + Math.random() * 0.3)
}

/** soft needle tick */
export function tick() {
  burst(0.02, 'highpass', 5000, 0.12)
}
