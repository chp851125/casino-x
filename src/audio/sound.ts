import {readCookie, writeCookie} from '../ui/cookie'

/** 頻率、結束頻率、延遲、長度、波形、音量 */
type Tone = [number, number, number, number, OscillatorType, number]
/** 雜音：濾波頻率、延遲、長度、音量 */
type Noise = [number, number, number, number]
interface Patch {
  tones?: Tone[]
  noise?: Noise[]
}
const arp = (notes: number[], gap: number, length: number, wave: OscillatorType, vol: number): Tone[] => notes.map((f, i) => [f, f, i * gap, length, wave, vol])

const PATCH = {
  click: {tones: [[720, 520, 0, 0.05, 'triangle', 0.1]]},
  chip: {tones: [[2400, 1900, 0, 0.05, 'triangle', 0.09], [3100, 2500, 0.045, 0.06, 'triangle', 0.07]], noise: [[5200, 0, 0.03, 0.08]]},
  card: {noise: [[3400, 0, 0.09, 0.2]]},
  dice: {noise: [[1800, 0, 0.05, 0.25], [2300, 0.09, 0.04, 0.2], [1700, 0.17, 0.05, 0.22], [2100, 0.26, 0.04, 0.16], [1900, 0.36, 0.06, 0.2]]},
  tick: {tones: [[1500, 1200, 0, 0.025, 'square', 0.035]]},
  stop: {tones: [[190, 110, 0, 0.12, 'square', 0.08]], noise: [[900, 0, 0.05, 0.16]]},
  lever: {tones: [[260, 120, 0, 0.18, 'sawtooth', 0.05]], noise: [[700, 0.1, 0.09, 0.2]]},
  spin: {noise: [[1200, 0, 0.7, 0.07]], tones: [[300, 640, 0, 0.6, 'triangle', 0.035]]},
  pop: {tones: [[420, 880, 0, 0.08, 'sine', 0.13]]},
  step: {tones: [[520, 780, 0, 0.09, 'triangle', 0.13]]},
  scratch: {noise: [[4200, 0, 0.07, 0.09]]},
  win: {tones: arp([523, 659, 784, 1047], 0.075, 0.28, 'triangle', 0.15)},
  bigwin: {tones: [...arp([523, 659, 784, 1047, 1319, 1568, 2093], 0.085, 0.42, 'triangle', 0.16), ...arp([262, 330, 392, 523], 0.17, 0.5, 'sawtooth', 0.035)]},
  lose: {tones: [[330, 300, 0, 0.18, 'triangle', 0.1], [247, 210, 0.15, 0.32, 'triangle', 0.1]]},
  boom: {tones: [[160, 40, 0, 0.5, 'sawtooth', 0.14]], noise: [[500, 0, 0.45, 0.4]]},
  coin: {tones: [[988, 988, 0, 0.08, 'sine', 0.12], [1319, 1319, 0.07, 0.3, 'sine', 0.12]]},
  emote: {tones: [[620, 620, 0, 0.1, 'sine', 0.12], [830, 830, 0.07, 0.16, 'sine', 0.12]]},
  bell: {tones: [[880, 880, 0, 1.1, 'sine', 0.16], [1760, 1760, 0, 0.7, 'sine', 0.05], [880, 880, 0.35, 1.1, 'sine', 0.13]]},
  gate: {noise: [[900, 0, 0.35, 0.16]], tones: [[196, 392, 0, 0.5, 'triangle', 0.1]]}
} satisfies Record<string, Patch>
export type SoundName = keyof typeof PATCH

/** 所有音效都由程式即時合成，不使用音檔。 */
class Sound {
  private ctx: AudioContext | null = null
  private master!: GainNode
  private hiss!: AudioBuffer
  private last = new Map<string, number>()
  muted = readCookie('cx-muted') === '1'

  constructor() {
    // 瀏覽器規定要有使用者操作後才能發聲
    const unlock = () => this.start()
    window.addEventListener('pointerdown', unlock, {once: true})
    window.addEventListener('keydown', unlock, {once: true})
    document.addEventListener('visibilitychange', () => void (document.hidden ? this.ctx?.suspend() : this.ctx?.resume()))
  }

  toggle() {
    this.muted = !this.muted
    if (this.ctx) this.master.gain.setTargetAtTime(this.muted ? 0 : 1, this.ctx.currentTime, 0.02)
    writeCookie('cx-muted', this.muted ? '1' : '0')
  }

  /** gap：同一種聲音至少隔多久才再響，單位毫秒。 */
  play(name: SoundName, gap = 30) {
    const {ctx} = this
    if (!ctx || this.muted || ctx.state !== 'running') return
    const now = performance.now()
    if (now - (this.last.get(name) ?? -1e9) < gap) return
    this.last.set(name, now)
    const p: Patch = PATCH[name]
    for (const [from, to, delay, length, wave, volume] of p.tones ?? []) {
      const osc = ctx.createOscillator()
      osc.type = wave
      const t = ctx.currentTime + delay
      osc.frequency.setValueAtTime(from, t)
      if (to !== from) osc.frequency.exponentialRampToValueAtTime(to, t + length)
      osc.connect(this.envelope(t, length, volume))
      osc.start(t)
      osc.stop(t + length + 0.02)
    }
    for (const [freq, delay, length, volume] of p.noise ?? []) {
      const src = ctx.createBufferSource()
      src.buffer = this.hiss
      const band = ctx.createBiquadFilter()
      band.type = 'bandpass'
      band.frequency.value = freq
      band.Q.value = 0.8
      const t = ctx.currentTime + delay
      src.connect(band).connect(this.envelope(t, length, volume))
      src.start(t, Math.random())
      src.stop(t + length + 0.02)
    }
  }

  private envelope(t: number, length: number, volume: number) {
    const gain = this.ctx!.createGain()
    gain.gain.setValueAtTime(0, t)
    gain.gain.linearRampToValueAtTime(volume, t + Math.min(0.012, length / 3))
    gain.gain.exponentialRampToValueAtTime(0.0001, t + length)
    gain.connect(this.master)
    return gain
  }

  private start() {
    if (this.ctx) return
    try {
      this.ctx = new AudioContext()
    } catch {
      return
    }
    const {ctx} = this
    this.master = ctx.createGain()
    this.master.gain.value = this.muted ? 0 : 1
    this.master.connect(ctx.destination)
    this.hiss = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate)
    const data = this.hiss.getChannelData(0)
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1
  }
}
export const sound = new Sound()
