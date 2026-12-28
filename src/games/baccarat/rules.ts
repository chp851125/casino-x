import {BACCARAT as O} from '../../config/odds/baccarat'
import {deck, type Card} from '../../core/cards'
import {roundGame} from '../round'

export interface Coup {
  player: Card[]
  banker: Card[]
}
const worth = (c: Card) => (c.r >= 10 ? 0 : c.r)
export const points = (h: Card[]) => h.reduce((a, c) => a + worth(c), 0) % 10

/** 標準補牌：任一家前兩張 8、9 點就不補。 */
export function coup(next: () => Card): Coup {
  const player = [next()]
  const banker = [next()]
  player.push(next())
  banker.push(next())
  const p = points(player)
  const b = points(banker)
  if (p >= 8 || b >= 8) return {player, banker}
  if (p > 5) {
    if (b <= 5) banker.push(next())
    return {player, banker}
  }
  const third = next()
  player.push(third)
  const t = worth(third)
  if (b <= 2 || (b === 3 && t !== 8) || (b === 4 && t >= 2 && t <= 7) || (b === 5 && t >= 4 && t <= 7) || (b === 6 && (t === 6 || t === 7))) banker.push(next())
  return {player, banker}
}
export type Side = 'player' | 'banker' | 'tie'
export function winner(c: Coup): Side {
  const d = points(c.player) - points(c.banker)
  return d > 0 ? 'player' : d < 0 ? 'banker' : 'tie'
}
export function bacPay(key: string, c: Coup): number {
  const w = winner(c)
  switch (key) {
    case 'tie': return w === 'tie' ? O.tie : 0
    case 'pp': return c.player[0].r === c.player[1].r ? O.pair : 0
    case 'bp': return c.banker[0].r === c.banker[1].r ? O.pair : 0
    default: return w === 'tie' ? 1 : w === key ? O[w] : 0
  }
}
/** 每張牌間隔與整局長度 */
export const CARD_MS = 750
export const revealMs = (c: Coup) => 600 + (c.player.length + c.banker.length) * CARD_MS + 1800

export default roundGame<Coup>({
  id: 'baccarat',
  rules: ['押閒家、莊家哪一邊點數大，或押兩邊同點（和）。', 'A 算 1 點，10、J、Q、K 算 0 點，加起來只看個位數，9 點最大。', '各發兩張；有一邊 8 或 9 點就直接比，不然依固定規則自動補第三張。', '開和時，押莊、閒的退回。', '對子：那一家的前兩張牌同點。'],
  odds: [['閒', '1 : 1'], ['莊（抽 5%）', '0.95 : 1'], ['和', '8 : 1'], ['閒對、莊對', '11 : 1']],
  revealMs,
  valid: k => ['player', 'banker', 'tie', 'pp', 'bp'].includes(k),
  roll(rng) {
    const shoe = deck(rng, O.packs)
    return coup(() => shoe.pop()!)
  },
  pay: (b, c) => bacPay(b.key, c),
  hist: c => winner(c)
})
