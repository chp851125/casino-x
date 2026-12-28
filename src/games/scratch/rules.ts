import {SCRATCH_MS, TICKETS, type Ticket} from '../../config/odds/scratch'
import {times} from '../../core/money'
import {int, shuffle, weighted, type Rng} from '../../core/rng'
import type {Ctx, GameRules} from '../types'

export interface ScratchCard {
  kind: number
  stake: number
  mult: number
  /** 每一格刮開後的文字 */
  cells: string[]
  /** 不用刮、直接印在票上的內容 */
  print: string[]
  n: number
  done: boolean
  timer: number
}
export interface ScratchState {
  p: Record<number, ScratchCard>
}

/** 依照已決定的倍率排出票面，刮出來的內容一定和獎金一致。 */
export function layout(rng: Rng, t: Ticket, mult: number): {cells: string[]; print: string[]} {
  const wins = t.prizes.map(p => p[0]).filter(Boolean)
  if (t.id === 'match') {
    // 沒中的倍率最多各出現兩次
    const pool = shuffle(rng, wins.filter(x => x !== mult).flatMap(x => [x, x]))
    const cells = mult ? [mult, mult, mult, ...pool.slice(0, 6)] : pool.slice(0, 9)
    return {cells: shuffle(rng, cells).map(x => `×${x}`), print: []}
  }
  if (t.id === 'lucky') {
    const nums = shuffle(rng, Array.from({length: 40}, (_, i) => i + 1))
    const lucky = nums.slice(0, 2)
    const mine = nums.slice(2, 8).map(n => ({n, x: wins[int(rng, wins.length)]}))
    if (mult) mine[int(rng, 6)] = {n: lucky[int(rng, 2)], x: mult}
    return {cells: [...lucky.map(String), ...mine.map(m => `${m.n}|×${m.x}`)], print: []}
  }
  const rows = shuffle(rng, [...wins]).slice(0, 3)
  if (mult && !rows.includes(mult)) rows[int(rng, 3)] = mult
  rows.sort((a, b) => a - b)
  const cells = rows.flatMap(x => {
    if (x === mult && mult) return ['金', '金', '金']
    const row = ['金', '金', '石'].map((c, i) => (i < 2 && rng.next() < 0.45 ? '石' : c))
    return shuffle(rng, row)
  })
  return {cells, print: rows.map(x => `×${x}`)}
}

function finish(c: Ctx, slot: number, q: ScratchCard) {
  if (q.done) return
  q.done = true
  c.cancel(q.timer)
  c.settle(slot, q.stake, times(q.stake, q.mult))
}

export default {
  id: 'scratch',
  rules: ['選一種票面買一張，用滑鼠按住把銀漆刮掉。', '刮開大部分就會自動兌獎，也可以按「全部刮開」。', '超過 60 秒沒刮完會自動兌獎，不會吃掉獎金。'],
  odds: TICKETS.flatMap(t => {
    const total = t.prizes.reduce((a, p) => a + p[1], 0)
    return [[`【${t.name}】`, `中獎率 ${Math.round((1 - t.prizes[0][1] / total) * 100)}%`] as [string, string], ['獎金', t.prizes.slice(1).map(p => `×${p[0]}`).join('、')] as [string, string]]
  }),
  create: () => ({p: {}}),
  act(c, s, slot, a) {
    const old = s.p[slot]
    if (a.a === 'done') {
      if (!old || old.done) return
      return finish(c, slot, old)
    }
    if (a.a !== 'buy') return '不認得的動作'
    const t = TICKETS[a.k]
    if (!t) return '沒有這種票'
    if (old && !old.done) return '先把手上這張刮完'
    const error = c.wager(slot, a.n)
    if (error) return error
    const mult = t.prizes[weighted(c.rng, t.prizes.map(p => p[1]))][0]
    const card: ScratchCard = {kind: a.k, stake: a.n, mult, ...layout(c.rng, t, mult), n: (old?.n ?? 0) + 1, done: false, timer: 0}
    card.timer = c.later(SCRATCH_MS, () => finish(c, slot, card))
    s.p[slot] = card
  },
  view: s => ({p: Object.fromEntries(Object.entries(s.p).map(([k, {timer: _, ...q}]) => [k, q]))}),
  drop: (c, s, slot) => {
    if (s.p[slot]) finish(c, slot, s.p[slot])
  }
} satisfies GameRules<ScratchState>
