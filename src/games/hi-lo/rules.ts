import {HILO} from '../../config/odds/hi-lo'
import type {Card} from '../../core/cards'
import {times} from '../../core/money'
import {int, type Rng} from '../../core/rng'
import type {Ctx, GameRules} from '../types'

export const FLIP_MS = 900

export interface HiLoRun {
  stake: number
  mult: number
  /** 猜中幾次 */
  step: number
  cards: Card[]
  guess: 'hi' | 'lo' | null
  phase: 'live' | 'flip' | 'end'
  /** 上一次翻牌的結果 */
  last: 'win' | 'lose' | 'push' | 'cash' | null
  until: number
}
export interface HiLoState {
  p: Record<number, HiLoRun>
}

const draw = (rng: Rng): Card => ({r: 1 + int(rng, 13), s: int(rng, 4)})
/** 猜中時倍率要乘多少；不可能猜中時為 0。同點不算輸贏，所以機率以 12 種點數計算。 */
export function gain(r: number, guess: 'hi' | 'lo'): number {
  const ways = guess === 'hi' ? 13 - r : r - 1
  if (!ways) return 0
  // 一定會中的方向不加倍，也不扣
  return ways === 12 ? 1 : Math.max(1, Math.floor(((HILO.rate * 12) / ways) * 100) / 100)
}
const round2 = (n: number) => Math.floor(n * 100 + 1e-6) / 100

function cash(c: Ctx, slot: number, r: HiLoRun) {
  r.phase = 'end'
  r.last = 'cash'
  c.settle(slot, r.stake, times(r.stake, r.mult))
}
/** 收工或斷線：猜中過就收手，還沒猜就退回。 */
function close(c: Ctx, slot: number, r: HiLoRun) {
  if (r.phase !== 'live') return
  if (r.step) return cash(c, slot, r)
  r.phase = 'end'
  r.last = null
  c.refund(slot, r.stake)
}

export default {
  id: 'hi-lo',
  rules: ['先下注翻開第一張牌，猜下一張比它大還是小（A 最小、K 最大）。', '猜中倍率就往上乘，可以繼續猜，也可以隨時收手拿錢。', '猜錯就全輸；翻到同點不算，再猜一次。', '越難中的方向，倍率加得越多。'],
  odds: [['猜中一次', '×1.05～×11.64'], ['例：7 猜大或小', '×1.94'], ['例：3 猜小', '×5.82'], ['同點', '不算輸贏'], ['上限', `×${HILO.max.toLocaleString('en-US')} 自動收手`]],
  create: () => ({p: {}}),
  act(c, s, slot, a) {
    const r = s.p[slot]
    if (a.a === 'start') {
      if (r && r.phase !== 'end') return '這一局還沒結束'
      const error = c.wager(slot, a.n)
      if (error) return error
      s.p[slot] = {stake: a.n, mult: 1, step: 0, cards: [draw(c.rng)], guess: null, phase: 'live', last: null, until: 0}
      return
    }
    if (!r || r.phase !== 'live') return '現在不能這樣做'
    if (a.a === 'cash') {
      if (!r.step) return '至少猜中一次才能收手'
      return cash(c, slot, r)
    }
    if (a.a !== 'hi' && a.a !== 'lo') return '不認得的動作'
    const guess: 'hi' | 'lo' = a.a
    const from = r.cards.at(-1)!.r
    const up = gain(from, guess)
    if (!up) return '這個方向不可能中'
    const next = draw(c.rng)
    r.cards = [...r.cards, next].slice(-9)
    r.guess = guess
    r.phase = 'flip'
    r.until = c.now + FLIP_MS
    c.later(FLIP_MS, () => {
      if (next.r === from) {
        r.phase = 'live'
        r.last = 'push'
      } else if (next.r > from === (guess === 'hi')) {
        r.phase = 'live'
        r.last = 'win'
        r.step++
        r.mult = Math.min(HILO.max, round2(r.mult * up))
        if (r.mult >= HILO.max) cash(c, slot, r)
      } else {
        r.phase = 'end'
        r.last = 'lose'
        c.settle(slot, r.stake, 0)
      }
    })
  },
  // 翻到一半的牌先讓計時器翻完，之後還活著的再收手
  finish(c, s) {
    for (const [slot, r] of Object.entries(s.p)) {
      close(c, Number(slot), r)
      if (r.phase === 'flip') c.later(FLIP_MS + 1, () => close(c, Number(slot), r))
    }
  },
  drop(c, s, slot) {
    const r = s.p[slot]
    if (!r) return
    close(c, slot, r)
    if (r.phase === 'flip') c.later(FLIP_MS + 1, () => close(c, slot, r))
  }
} satisfies GameRules<HiLoState>
