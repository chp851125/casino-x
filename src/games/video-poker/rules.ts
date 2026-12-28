import {POKER} from '../../config/odds/video-poker'
import {deck, type Card} from '../../core/cards'
import {times} from '../../core/money'
import type {Ctx, GameRules} from '../types'

export const DRAW_MS = 1300
export interface PokerHand {
  stake: number
  cards: Card[]
  deck: Card[]
  hold: boolean[]
  phase: 'hold' | 'draw' | 'end'
  win: number
  n: number
}
export interface PokerState {
  p: Record<number, PokerHand>
}
/** 牌型在賠率表的位置，-1 代表沒中 */
export function grade(cards: Card[]): number {
  const count = new Map<number, number>()
  for (const c of cards) count.set(c.r, (count.get(c.r) ?? 0) + 1)
  const groups = [...count.values()].sort((a, b) => b - a)
  const flush = cards.every(c => c.s === cards[0].s)
  const r = [...count.keys()].sort((a, b) => a - b)
  const high = r.join() === '1,10,11,12,13'
  const straight = r.length === 5 && (high || r[4] - r[0] === 4)
  if (flush && high) return 0
  if (flush && straight) return 1
  if (groups[0] === 4) return 2
  if (groups[0] === 3 && groups[1] === 2) return 3
  if (flush) return 4
  if (straight) return 5
  if (groups[0] === 3) return 6
  if (groups[0] === 2 && groups[1] === 2) return 7
  return [...count].some(([k, n]) => n === 2 && (k === 1 || k > 10)) ? 8 : -1
}
export const pokerPay = (cards: Card[]) => POKER[grade(cards)]?.pays ?? 0

function pay(c: Ctx, slot: number, q: PokerHand) {
  if (q.phase === 'end') return
  q.phase = 'end'
  q.win = grade(q.cards)
  c.settle(slot, q.stake, times(q.stake, pokerPay(q.cards)))
}
/** 收工或斷線：手上五張直接算。 */
const close = (c: Ctx, slot: number, q?: PokerHand) => {
  if (q?.phase === 'hold') pay(c, slot, q)
}

export default {
  id: 'video-poker',
  rules: ['下注後發五張牌，點牌選擇要保留哪幾張。', '沒保留的換成新牌，只能換一次。', '最後的牌型在賠率表上就中獎，至少要有 J、Q、K、A 的一對。', '還沒換牌就收工或斷線時，以手上五張直接計算。'],
  odds: POKER.map(h => [h.name, `×${h.pays}`]),
  create: () => ({p: {}}),
  act(c, s, slot, a) {
    const q = s.p[slot]
    if (a.a === 'deal') {
      if (q && q.phase !== 'end') return '這一手還沒打完'
      const error = c.wager(slot, a.n)
      if (error) return error
      const d = deck(c.rng)
      s.p[slot] = {stake: a.n, cards: d.splice(0, 5), deck: d.slice(0, 5), hold: Array(5).fill(false), phase: 'hold', win: -1, n: (q?.n ?? 0) + 1}
      return
    }
    if (q?.phase !== 'hold') return '現在不能這樣做'
    if (a.a !== 'draw') return '不認得的動作'
    if (!Array.isArray(a.h) || a.h.length !== 5) return '保留的牌不正確'
    q.hold = a.h.map(Boolean)
    q.cards = q.cards.map((x, i) => (q.hold[i] ? x : q.deck.pop()!))
    q.phase = 'draw'
    c.later(DRAW_MS, () => pay(c, slot, q))
  },
  view: s => ({p: Object.fromEntries(Object.entries(s.p).map(([k, {deck: _, ...q}]) => [k, q]))}),
  finish(c, s) {
    for (const [slot, q] of Object.entries(s.p)) close(c, Number(slot), q)
  },
  drop: (c, s, slot) => close(c, slot, s.p[slot])
} satisfies GameRules<PokerState>
