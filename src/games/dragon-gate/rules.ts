import {GATE} from '../../config/odds/dragon-gate'
import {deck, type Card} from '../../core/cards'
import type {Rng} from '../../core/rng'
import {times} from '../../core/money'
import type {Ctx, GameRules} from '../types'

export const SHOT_MS = 1800
export type Shot = 'in' | 'hi' | 'lo'
export interface GateRun {
  gate: [Card, Card]
  phase: 'open' | 'shot' | 'end'
  stake: number
  pick: Shot | null
  third: Card | null
  last: 'win' | 'miss' | 'post' | null
  mult: number
  until: number
  n: number
}
export interface GateState {
  p: Record<number, GateRun>
}

/** 剩下 50 張裡，會中、沒中、撞柱各有幾張 */
export function chances(a: number, b: number, pick: Shot): {win: number; post: number; miss: number} {
  const lo = Math.min(a, b)
  const hi = Math.max(a, b)
  const post = a === b ? 2 : 6
  const win = a === b ? (pick === 'hi' ? 13 - hi : pick === 'lo' ? lo - 1 : 0) * 4 : pick === 'in' ? Math.max(0, hi - lo - 1) * 4 : 0
  return {win, post, miss: 50 - win - post}
}
/** 射中時，注（押金的一半）賺幾倍；0 代表不可能中。 */
export function gateOdds(a: number, b: number, pick: Shot): number {
  const {win, post, miss} = chances(a, b, pick)
  return win ? Math.floor(((miss + 2 * post) / 50 - GATE.edge) / (win / 50) * 100 + 1e-9) / 100 : 0
}
/** 以押的總額計算拿回的倍率 */
export const gateBack = (last: GateRun['last'], odds: number) => (last === 'win' ? 1 + odds / 2 : last === 'miss' ? 0.5 : 0)

/** 相鄰的兩張中間沒有牌，重新開門。 */
function open(rng: Rng): [Card, Card] {
  for (;;) {
    const [a, b] = deck(rng)
    if (Math.abs(a.r - b.r) === 1) continue
    return a.r <= b.r ? [a, b] : [b, a]
  }
}
const fresh = (c: Ctx, n: number): GateRun => ({gate: open(c.rng), phase: 'open', stake: 0, pick: null, third: null, last: null, mult: 0, until: 0, n})

export default {
  id: 'dragon-gate',
  rules: [
    '先開兩張門牌，猜第三張會不會射進中間（A 最小、K 最大）。',
    '射進門就贏，門越窄賠越多；沒射進輸掉注。',
    '撞柱（和門牌同點）要賠雙倍。所以押的金額一半是注，一半是撞柱時才會用到的押金。',
    '兩張門牌同點時，改猜第三張比較大還是比較小。',
    '不喜歡這道門可以免費換一道。'
  ],
  odds: [['例：押 100 射進', '拿回 100＋50 × 倍率'], ['沒射進', '拿回一半'], ['撞柱', '全輸'], ['門寬 11 張（A 到 K）', `注的 ${gateOdds(1, 13, 'in')} 倍`], ['門寬 5 張', `注的 ${gateOdds(3, 9, 'in')} 倍`], ['門寬 1 張', `注的 ${gateOdds(5, 7, 'in')} 倍`]],
  create: () => ({p: {}}),
  act(c, s, slot, a) {
    const q = s.p[slot]
    if (q?.phase === 'shot') return '等這一張翻完'
    if (a.a === 'gate') {
      s.p[slot] = fresh(c, (q?.n ?? 0) + 1)
      return
    }
    if (a.a !== 'shoot') return '不認得的動作'
    if (!q || q.phase !== 'open') return '先開門'
    const pick: Shot = a.k
    const odds = ['in', 'hi', 'lo'].includes(pick) ? gateOdds(q.gate[0].r, q.gate[1].r, pick) : 0
    if (!odds) return '這樣不可能射中'
    const error = c.wager(slot, a.n)
    if (error) return error
    const [x, y] = q.gate
    const third = deck(c.rng).find(k => !(k.r === x.r && k.s === x.s) && !(k.r === y.r && k.s === y.s))!
    Object.assign(q, {phase: 'shot', stake: a.n, pick, third, mult: odds, until: c.now + SHOT_MS})
    q.last = third.r === x.r || third.r === y.r ? 'post' : (pick === 'in' ? third.r > x.r && third.r < y.r : pick === 'hi' ? third.r > x.r : third.r < x.r) ? 'win' : 'miss'
    c.later(SHOT_MS, () => {
      q.phase = 'end'
      c.settle(slot, q.stake, times(q.stake, gateBack(q.last, q.mult)))
    })
  }
} satisfies GameRules<GateState>
