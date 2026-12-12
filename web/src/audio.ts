import type { Profile } from './data.ts'
const tones: Record<string, [number, number, number, OscillatorType?, number?]> = {
  click: [700, 1150, 0.055, 'sine'],
  wave: [280, 890, 0.48],
  switch: [260, 630, 0.12],
  fire0: [840, 95, 0.14, 'triangle', 0.115],
  fire1: [250, 35, 0.27, 'sawtooth', 0.11],
  fire2: [1260, 220, 0.16, 'sawtooth', 0.06],
  fire3: [1600, 66, 0.36, 'triangle', 0.14],
  hurt: [136, 48, 0.2, 'square', 0.06],
  kill: [83, 32, 0.25, 'sawtooth', 0.07],
  orb: [310, 75, 0.26, 'sine', 0.035],
  charge: [225, 650, 0.64, 'sine', 0.048],
  warp: [90, 1820, 0.68, 'sine', 0.16],
  core: [800, 1820, 0.47, 'triangle', 0.12],
  launch: [135, 1280, 0.45, 'triangle', 0.13],
  dash: [490, 48, 0.22],
  clock: [960, 190, 0.63],
  shield: [285, 1030, 0.37],
  pickup: [470, 1380, 0.26],
  clear: [390, 1570, 0.72],
  down: [170, 48, 0.78]
}
export class AudioEngine {
  private context?: AudioContext
  private master?: GainNode
  private noise?: AudioBuffer
  private profile: Profile
  private timer = 0
  private beat = 0
  private inGame = false
  constructor(p: Profile) {
    this.profile = p
  }
  unlock() {
    if (!window.AudioContext) return
    if (!this.context) {
      const ctx = (this.context = new AudioContext())
      this.master = ctx.createGain()
      this.master.connect(ctx.destination)
      this.noise = ctx.createBuffer(1, Math.floor(ctx.sampleRate * 0.32), ctx.sampleRate)
      const samples = this.noise.getChannelData(0)
      for (let i = 0; i < samples.length; i++) samples[i] = (Math.random() - 0.5) * 2
      this.update(false)
    }
    if (this.context.state === 'suspended') void this.context.resume()
  }
  private tone(from: number, to: number, duration: number, type: OscillatorType = 'sine', volume = 0.09) {
    const ctx = this.context!,
      osc = ctx.createOscillator(),
      g = ctx.createGain(),
      t = ctx.currentTime
    osc.type = type
    osc.frequency.setValueAtTime(from, t)
    osc.frequency.exponentialRampToValueAtTime(to, t + duration)
    g.gain.setValueAtTime(0.0001, t)
    g.gain.linearRampToValueAtTime(volume, t + 0.008)
    g.gain.exponentialRampToValueAtTime(0.0001, t + duration)
    osc.connect(g).connect(this.master!)
    osc.start(t)
    osc.stop(t + duration + 0.02)
  }
  private burst(frequency: number, duration: number, volume: number) {
    const ctx = this.context!,
      src = ctx.createBufferSource(),
      g = ctx.createGain(),
      filter = ctx.createBiquadFilter()
    src.buffer = this.noise!
    filter.type = 'lowpass'
    filter.frequency.value = frequency
    g.gain.setValueAtTime(volume, ctx.currentTime)
    g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + duration)
    src.connect(filter).connect(g).connect(this.master!)
    src.start()
    src.stop(ctx.currentTime + duration)
  }
  play(key: string) {
    if (!this.profile.sound || !this.context || !tones[key]) return
    this.tone(...tones[key])
    if (key.startsWith('fire')) this.burst(3300, 0.15, 0.23)
    if (key === 'kill' || key === 'hurt') this.burst(1250, 0.31, 0.44)
    if (key === 'clear' || key === 'pickup') this.tone(660, 1320, 0.36)
  }
  update(inGame: boolean, paused = false) {
    if (!this.master) return
    this.inGame = inGame
    this.master.gain.value = this.profile.sound && !document.hidden ? 0.78 : 0
    clearInterval(this.timer)
    if (paused || !this.profile.music || !this.profile.sound || document.hidden) return
    this.timer = window.setInterval(
      () => {
        const beat = this.beat++ % 64
        const root = [55, 41.2, 65.41, 49][Math.floor(beat / 16)]
        if (beat % 4 === 0) {
          this.tone(root, root, 1.1, 'triangle', 0.085)
          this.tone(root * 3, root * 3.005, 1.8, 'sine', 0.023)
          if (this.inGame) this.tone(114, 36, 0.17, 'sine', 0.115)
        }
        if (beat % 2 === 0 || this.inGame) {
          const note = root * [4, 6, 8, 12, 9, 8, 6, 8][beat % 8]
          this.tone(note, note, 0.47, 'sine', 0.017)
        }
        if (this.inGame && beat % 4 === 2) this.burst(6600, 0.09, 0.026)
      },
      this.inGame ? 135 : 230
    )
  }
}
