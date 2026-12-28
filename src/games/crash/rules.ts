import {CRASH as O} from '../../config/odds/crash'
import type {Rng} from '../../core/rng'
import {roundGame} from '../round'

export interface Flight {
  /** 爆掉的倍率；飛行中不外流 */
  crash?: number
  /** 起飛時間 */
  t0: number
  /** 收手的倍率，鍵是「座位/注」 */
  cash: Record<string, number>
  bets: {slot: number; key: string}[]
  /** 結束時的時間，用來停住曲線 */
  end: number | null
}
export const OVER_MS = 3000
const floor2 = (x: number) => Math.floor(x * 100 + 1e-7) / 100
/** 起飛 ms 毫秒後的倍率，以及反過來算時間 */
export const multAt = (ms: number) => Math.min(O.max, Math.max(1, floor2(Math.exp(Math.max(0, ms) * O.speed))))
export const timeOf = (x: number) => Math.ceil(Math.log(x) / O.speed)

/** 爆點分布：P(爆點 ≥ x) = rate / x，另有 3% 一起飛就爆。 */
export function crashPoint(rng: Rng): number {
  return Math.min(O.max, Math.max(1, floor2(O.rate / (1 - rng.next()))))
}
const id = (b: {slot: number; key: string}) => `${b.slot}/${b.key}`
/** 自動收手的倍率；手動的注是 null */
export const autoOf = (key: string) => (key === 'main' ? null : Number(key.slice(1)))

const over = (r: Flight) => r.end !== null || r.bets.every(b => r.cash[id(b)])
function take(r: Flight, slot: number, now: number): boolean {
  const m = multAt(now - r.t0)
  // 房主每 0.1 秒檢查一次，已經超過爆點就不能再收
  if (r.end !== null || now - r.t0 >= timeOf(r.crash!)) return false
  for (const b of r.bets) if (b.slot === slot) r.cash[id(b)] ??= m
  if (over(r)) r.end = now
  return true
}

export default roundGame<Flight>({
  id: 'crash',
  rules: ['下注後火箭起飛，倍率一路往上升。', '在爆炸前按「收手」，就拿回當下的倍率；來不及就全輸。', '可以先設定自動收手倍率，也可以手動和自動各押一注。', '同桌看同一枚火箭，各自決定什麼時候收。', '收工或斷線時，會用當下的倍率自動收手。'],
  odds: [['飛到 ×1.5 以上', '約 65%'], ['飛到 ×2 以上', '約 49%'], ['飛到 ×5 以上', '約 19%'], ['飛到 ×10 以上', '約 10%'], ['飛到 ×100 以上', '約 1%'], ['上限', `×${O.max} 自動收手`]],
  revealMs: OVER_MS,
  maxBets: 2,
  valid(k) {
    if (k === 'main') return true
    const x = autoOf(k)!
    return /^a\d+(\.\d{1,2})?$/.test(k) && x >= 1.01 && x <= O.max
  },
  roll: (rng, bets) => ({crash: crashPoint(rng), t0: 0, cash: {}, bets: bets.map(({slot, key}) => ({slot, key})), end: null}),
  pay: (b, r) => r.cash[id(b)] ?? 0,
  hist: r => r.crash,
  play: {
    over,
    move(c, r, slot, a) {
      if (a?.a !== 'cash') return '火箭在飛，只能收手'
      if (!r.bets.some(b => b.slot === slot && !r.cash[id(b)])) return '已經收手了'
      return take(r, slot, c.now) ? null : '來不及了，已經爆炸'
    },
    stand: (r, slot, now) => void take(r, slot, now),
    open: r => void (r.end ??= r.t0),
    run(c, r, bets, end) {
      r.t0 = c.now
      const stop = () => {
        r.end ??= c.now
        end()
      }
      for (const b of bets) {
        const x = autoOf(b.key)
        if (x === null || x > r.crash!) continue
        c.later(timeOf(x), () => {
          if (r.end !== null) return
          r.cash[id(b)] ??= x
          if (over(r)) stop()
        })
      }
      c.later(timeOf(r.crash!), () => {
        if (r.end !== null) return
        // 飛到上限就全部自動收手
        if (r.crash! >= O.max) for (const b of r.bets) r.cash[id(b)] ??= O.max
        stop()
      })
    }
  },
  see: (r, phase) => (phase === 'play' ? {...r, crash: undefined} : r)
})
