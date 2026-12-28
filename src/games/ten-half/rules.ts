import {TEN_HALF as O} from '../../config/odds/ten-half'
import {deck, type Card} from '../../core/cards'
import {roundGame} from '../round'

export interface Seat10 {
  cards: Card[]
  done: boolean
}
export interface ThRound {
  shoe: Card[]
  dealer: (Card | null)[]
  seats: Record<number, Seat10>
}
export const points = (cards: (Card | null)[]) => cards.reduce((a, c) => a + (c ? (c.r > 10 ? 0.5 : c.r) : 0), 0)
/** 比大小用：爆掉 0，一般是點數，五小最大 */
export function strength(cards: (Card | null)[]): number {
  const n = points(cards)
  return n > 10.5 ? 0 : cards.length >= 5 ? 20 : n
}
export const label = (cards: (Card | null)[]) => {
  const n = points(cards)
  return n > 10.5 ? `${n} 爆了` : cards.length >= 5 ? '五小！' : n === 10.5 ? '十點半！' : `${n} 點`
}
export function seatPay(me: Card[], dealer: (Card | null)[]): number {
  const a = strength(me)
  if (!a || a <= strength(dealer)) return 0
  return 1 + (a === 20 ? O.five : a === 10.5 ? O.tenHalf : O.win)
}
const full = (cards: (Card | null)[]) => cards.length >= 5 || points(cards) >= 10.5
export const revealMs = (r: ThRound) => 2800 + (r.dealer.length - 1) * 700

export function dealerPlay(r: ThRound) {
  // 所有人都爆掉就不用補
  if (Object.values(r.seats).every(s => !strength(s.cards))) return
  while (!full(r.dealer) && points(r.dealer) < O.dealerStands) r.dealer.push(r.shoe.pop()!)
}

export default roundGame<ThRound>({
  id: 'ten-half',
  rules: ['A 到 10 照點數算，J、Q、K 算半點，越接近十點半越好。', '每人先發一張，可以一直補牌；超過十點半就爆掉，直接輸。', '剛好十點半加倍賠；拿滿五張沒爆叫「五小」，賠最多。', '莊家 7 點以上停牌；點數一樣算莊家贏。'],
  odds: [['一般贏', '1 : 1'], ['十點半', `${O.tenHalf} : 1`], ['五小', `${O.five} : 1`], ['同點', '莊家贏']],
  valid: k => k === 'main',
  roll(rng, bets) {
    const shoe = deck(rng, O.packs)
    const r: ThRound = {shoe, dealer: [shoe.pop()!], seats: {}}
    for (const b of bets) r.seats[b.slot] = {cards: [shoe.pop()!], done: false}
    return r
  },
  pay: (b, r) => seatPay(r.seats[b.slot].cards, r.dealer),
  revealMs,
  play: {
    over: r => Object.values(r.seats).every(s => s.done),
    move(_, r, slot, a) {
      const s = r.seats[slot]
      if (!s || s.done) return '你的牌已經停了'
      if (a?.a === 'stand') s.done = true
      else if (a?.a === 'hit') {
        s.cards.push(r.shoe.pop()!)
        if (full(s.cards)) s.done = true
      } else return '不認得的動作'
      return null
    },
    stand(r, slot) {
      if (r.seats[slot]) r.seats[slot].done = true
    },
    open: dealerPlay
  },
  see: ({shoe: _, ...r}, phase) => (phase === 'play' ? {...r, dealer: [null]} : r)
})
