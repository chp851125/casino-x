import {SANGONG as O} from '../../config/odds/sangong'
import {deck, type Card} from '../../core/cards'
import {roundGame} from '../round'

export interface SgRound {
  dealer: Card[]
  seats: Record<number, Card[]>
}
export type SgType = keyof typeof O.types
export interface SgRank {
  type: SgType
  score: number
  name: string
}
/** 爆玖（三張 3）＞三條＞三公（三張公牌）＞點數；同點比公牌張數。 */
export function rank(h: Card[]): SgRank {
  if (h.every(c => c.r === h[0].r)) return h[0].r === 3 ? {type: 'nine3', score: 500, name: '爆玖'} : {type: 'trips', score: 400, name: '三條'}
  const faces = h.filter(c => c.r > 10).length
  if (faces === 3) return {type: 'gong', score: 300, name: '三公'}
  const n = h.reduce((a, c) => a + Math.min(10, c.r), 0) % 10
  return {type: 'point', score: n * 10 + faces, name: `${n} 點${faces ? `（${faces} 公）` : ''}`}
}
export function sgPay(me: Card[], dealer: Card[]): number {
  const a = rank(me)
  return a.score > rank(dealer).score ? 1 + O.types[a.type] * (1 - O.fee) : 0
}
/** 每人每張牌一格的發牌與開牌動畫 */
export const SG_MS = 6500

export default roundGame<SgRound>({
  id: 'sangong',
  rules: ['每人發三張牌和莊家比大小，點數相加只看個位數，9 點最大。', 'J、Q、K 是「公牌」，算 10 點；點數一樣時，公牌多的贏。', '三張都是公牌叫「三公」，比任何點數都大；三條更大，三張 3 的「爆玖」最大。', '牌型越大賠越多。連公牌張數都一樣時算莊家贏。'],
  odds: [['點數贏', '1 : 1'], ['三公', '3 : 1'], ['三條', '4 : 1'], ['爆玖', '5 : 1'], ['贏錢抽成', '5%']],
  valid: k => k === 'main',
  roll(rng, bets) {
    const d = deck(rng)
    const take = () => d.splice(0, 3)
    return {dealer: take(), seats: Object.fromEntries(bets.map(b => [b.slot, take()]))}
  },
  pay: (b, r) => sgPay(r.seats[b.slot], r.dealer),
  revealMs: SG_MS
})
