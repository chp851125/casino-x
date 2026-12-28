import {PLINKO, PLINKO_ROWS} from '../../config/odds/plinko'
import {int} from '../../core/rng'
import {release, type Ball, type BallSeat} from '../balls'
import type {GameRules} from '../types'

export const FALL_MS = 3000
export interface Marble extends Ball {
  risk: number
  /** 每一排往左 0 或往右 1 */
  path: number[]
}
export interface PlinkoState {
  p: Record<number, BallSeat<Marble>>
}
/** 第 bin 格（0–12）的倍率 */
export const binPay = (risk: number, bin: number) => PLINKO[risk].pays[Math.min(bin, PLINKO_ROWS - bin)]

export default {
  id: 'plinko',
  rules: ['選風險等級，把彈珠從上面放下來。', '彈珠每碰到一根釘子就往左或往右，各一半機會。', '掉進哪一格就拿哪一格的倍率；越靠兩邊越難中、賠越多。', '可以連續放很多顆，不用等上一顆落地。'],
  odds: PLINKO.map(r => [r.name, r.pays.map(x => `×${x}`).join('、')] as [string, string]).concat([['由外到中間排列', '左右對稱']]),
  create: () => ({p: {}}),
  act(c, s, slot, a) {
    if (a.a !== 'drop') return '不認得的動作'
    if (!PLINKO[a.k]) return '沒有這個風險等級'
    return release(c, s.p, slot, a.n, () => {
      const path = Array.from({length: PLINKO_ROWS}, () => int(c.rng, 2))
      return {risk: a.k, path, mult: binPay(a.k, path.reduce((x, y) => x + y, 0)), ms: FALL_MS}
    })
  }
} satisfies GameRules<PlinkoState>
