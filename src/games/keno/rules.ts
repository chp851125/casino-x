import {KENO, KENO_BALLS, KENO_DRAW} from '../../config/odds/keno'
import {shuffle} from '../../core/rng'
import {roundGame} from '../round'

export const DRAW_MS = 7500
export const picksOf = (key: string) => key.split(',').map(Number)
export const hits = (picks: number[], drawn: number[]) => picks.filter(n => drawn.includes(n)).length

export default roundGame<number[]>({
  id: 'keno',
  rules: ['從 1 到 40 選 1 到 10 個號碼，押在一起當一張票。', '每局開出 10 個號碼，中越多拿回越多。', '一局最多買 3 張不同號碼的票；同一組號碼可以加碼。', '同桌的人一起看同一次開獎。'],
  odds: KENO.slice(1).map((r, i) => [`選 ${i + 1} 個`, r.map((x, k) => (x ? `中${k} ×${x}` : '')).filter(Boolean).join('、')] as [string, string]),
  revealMs: DRAW_MS,
  maxBets: 3,
  valid(key) {
    const p = picksOf(key)
    return p.length >= 1 && p.length <= 10 && p.every((n, i) => Number.isInteger(n) && n >= 1 && n <= KENO_BALLS && (!i || n > p[i - 1])) && p.join(',') === key
  },
  roll: rng => shuffle(rng, Array.from({length: KENO_BALLS}, (_, i) => i + 1)).slice(0, KENO_DRAW),
  pay(b, drawn) {
    const p = picksOf(b.key)
    return KENO[p.length][hits(p, drawn)]
  }
})
