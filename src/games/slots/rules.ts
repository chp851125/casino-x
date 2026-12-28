import {MACHINES, SYMBOLS, type Machine} from '../../config/odds/slots'
import {times} from '../../core/money'
import {weighted} from '../../core/rng'
import type {GameRules} from '../types'

export const SPIN_MS = 2100

export interface Spin {
  machine: number
  reels: number[]
  stake: number
  mult: number
  n: number
  until: number
  busy: boolean
}
export interface SlotsState {
  p: Record<number, Spin>
}

export function payout(m: Machine, reels: number[]): number {
  const [a, b, c] = reels
  if (a === b && b === c) return m.three[a]
  const cherries = reels.filter(r => r === 0).length
  return cherries === 2 ? m.cherry2 : cherries === 1 ? m.cherry1 : 0
}

export default {
  id: 'slots',
  rules: ['選一台機器，按「拉桿」轉動三個轉輪。', '中間那一排三個圖案相同就中獎，圖案越少見賠越多。', '櫻桃特別：只出現一兩個也可能有獎。', '三台機器的起伏不同，挑喜歡的玩。'],
  odds: MACHINES.flatMap(m => [
    [`【${m.name}】`, m.about] as [string, string],
    ...m.three.map((x, i) => [`三個${SYMBOLS[i]}`, `×${x}`] as [string, string]).reverse(),
    ['兩個櫻桃', `×${m.cherry2}`] as [string, string],
    ...(m.cherry1 ? [['一個櫻桃', `×${m.cherry1}`] as [string, string]] : [])
  ]),
  create: () => ({p: {}}),
  act(c, s, slot, a) {
    if (a.a !== 'spin') return '不認得的動作'
    const m = MACHINES[a.m]
    if (!m) return '沒有這台機器'
    const old = s.p[slot]
    if (old?.busy) return '轉輪還在轉'
    const error = c.wager(slot, a.n)
    if (error) return error
    const reels = [0, 1, 2].map(() => weighted(c.rng, m.weights))
    const spin: Spin = {machine: a.m, reels, stake: a.n, mult: payout(m, reels), n: (old?.n ?? 0) + 1, until: c.now + SPIN_MS, busy: true}
    s.p[slot] = spin
    c.later(SPIN_MS, () => {
      spin.busy = false
      c.settle(slot, spin.stake, times(spin.stake, spin.mult))
    })
  }
} satisfies GameRules<SlotsState>
