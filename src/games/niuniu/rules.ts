import {NIUNIU as O} from '../../config/odds/niuniu'
import {deck, type Card} from '../../core/cards'
import {roundGame} from '../round'

export interface NnRound {
  dealer: Card[]
  seats: Record<number, Card[]>
}
export interface Ox {
  /** 0 沒牛、1–9、10 妞妞、11 五公、12 四炸 */
  rank: number
  name: string
  mult: number
  /** 湊成整十的三張牌位置 */
  three: number[]
}
const worth = (c: Card) => Math.min(10, c.r)
const DIGIT = ['', '一', '二', '三', '四', '五', '六', '七', '八', '九']

export function ox(h: Card[]): Ox {
  if (h.some(a => h.filter(b => b.r === a.r).length === 4)) return {rank: 12, name: '四炸', mult: O.mult.bomb, three: []}
  if (h.every(c => c.r > 10)) return {rank: 11, name: '五公', mult: O.mult.faces, three: [0, 1, 2]}
  const total = h.reduce((a, c) => a + worth(c), 0)
  // 任兩張以外的三張湊成整十，剩下兩張的個位數就是牛幾；總和固定，所以湊得出來時點數唯一
  for (let i = 0; i < 5; i++)
    for (let j = i + 1; j < 5; j++) {
      const two = worth(h[i]) + worth(h[j])
      if ((total - two) % 10) continue
      const n = two % 10 || 10
      return {rank: n, name: n === 10 ? '妞妞' : `牛${DIGIT[n]}`, mult: n === 10 ? O.mult.niuniu : n >= 7 ? O.mult.seven : 1, three: [0, 1, 2, 3, 4].filter(k => k !== i && k !== j)}
    }
  return {rank: 0, name: '沒牛', mult: 1, three: []}
}
/** 同牌型比最大的一張，點數相同再比花色（黑桃＞紅心＞方塊＞梅花），所以不會平手。 */
const top = (h: Card[]) => Math.max(...h.map(c => c.r * 4 + (3 - c.s)))
export function beats(a: Card[], b: Card[]): boolean {
  const x = ox(a).rank
  const y = ox(b).rank
  return x === y ? top(a) > top(b) : x > y
}
/** 平倍輸贏一倍；翻倍注把押金分成五份，依贏家牌型輸贏一到五份。 */
export function nnPay(key: string, me: Card[], dealer: Card[]): number {
  const win = beats(me, dealer)
  if (key === 'flat') return win ? 2 - O.fee : 0
  const share = ox(win ? me : dealer).mult / O.top
  return win ? 1 + share * (1 - O.fee) : 1 - share
}
export const NN_MS = 7500

export default roundGame<NnRound>({
  id: 'niuniu',
  rules: ['每人五張牌，挑三張湊成 10 的倍數就是「有牛」，剩下兩張相加的個位數是牛幾。', '剩下兩張也湊成整十叫「妞妞」；五張都是 J、Q、K 叫「五公」；四張同點叫「四炸」。', '自動幫你排出最好的牌，和莊家比大小；同牌型比最大的一張，再比花色。', '平倍：輸贏都是一倍。', '翻倍：押金分成五份，依贏家的牌型輸贏一到五份，輸了也不會超過押金。'],
  odds: [['平倍', '1 : 1'], ['翻倍：沒牛到牛六', '1 份'], ['翻倍：牛七到牛九', '2 份'], ['翻倍：妞妞', '3 份'], ['翻倍：五公', '4 份'], ['翻倍：四炸', '5 份（全部）'], ['贏錢抽成', '5%']],
  valid: k => k === 'flat' || k === 'double',
  roll(rng, bets) {
    const d = deck(rng)
    const take = () => d.splice(0, 5)
    return {dealer: take(), seats: Object.fromEntries([...new Set(bets.map(b => b.slot))].map(s => [s, take()]))}
  },
  pay: (b, r) => nnPay(b.key, r.seats[b.slot], r.dealer),
  revealMs: NN_MS
})
