import {BLACKJACK as O} from '../../config/odds/blackjack'
import {deck, type Card} from '../../core/cards'
import {times} from '../../core/money'
import type {Rng} from '../../core/rng'
import {roundGame, type Bet} from '../round'
import type {Ctx} from '../types'

export interface Hand {
  cards: Card[]
  stake: number
  done: boolean
  doubled?: boolean
}
export interface Seat {
  hands: Hand[]
  /** 保險：null 代表還沒決定 */
  ins: number | null
  split: boolean
}
export interface BjRound {
  shoe: Card[]
  dealer: (Card | null)[]
  /** ins：等大家決定要不要保險；play：要牌；end：都決定完 */
  stage: 'ins' | 'play' | 'end'
  seats: Record<number, Seat>
}

const worth = (c: Card) => Math.min(10, c.r)
/** 點數；soft 代表有一張 A 當 11 點 */
export function points(cards: (Card | null)[]): {n: number; soft: boolean} {
  let n = 0
  let ace = false
  for (const c of cards) {
    if (!c) continue
    n += worth(c)
    ace ||= c.r === 1
  }
  return ace && n <= 11 ? {n: n + 10, soft: true} : {n, soft: false}
}
export const natural = (cards: (Card | null)[]) => cards.length === 2 && points(cards).n === 21
const active = (seat: Seat) => seat.hands.find(h => !h.done)

export function dealRound(shoe: Card[], bets: {slot: number; amt: number}[]): BjRound {
  const r: BjRound = {shoe, dealer: [shoe.pop()!, shoe.pop()!], stage: 'play', seats: {}}
  for (const b of bets) r.seats[b.slot] = {hands: [{cards: [shoe.pop()!, shoe.pop()!], stake: b.amt, done: false}], ins: null, split: false}
  if (r.dealer[0]!.r === 1) r.stage = 'ins'
  else peek(r)
  return r
}
/** 莊家先看暗牌：是 Blackjack 就直接結束，不讓大家白加注。 */
function peek(r: BjRound) {
  r.stage = natural(r.dealer) ? 'end' : 'play'
  if (r.stage === 'play') for (const s of Object.values(r.seats)) for (const h of s.hands) if (points(h.cards).n === 21) h.done = true
  settleStage(r)
}
function settleStage(r: BjRound) {
  if (r.stage === 'ins' && Object.values(r.seats).every(s => s.ins !== null)) peek(r)
  if (r.stage === 'play' && Object.values(r.seats).every(s => !active(s))) r.stage = 'end'
}
/** 目前這手可以做的事 */
export function options(seat: Seat | undefined, stage: BjRound['stage']): {ins: boolean; hit: boolean; double: boolean; split: boolean} {
  const h = seat && stage === 'play' ? active(seat) : undefined
  const two = h?.cards.length === 2
  return {
    ins: stage === 'ins' && !!seat && seat.ins === null,
    hit: !!h,
    double: !!h && two,
    split: !!h && two && worth(h.cards[0]) === worth(h.cards[1]) && seat!.hands.length < O.maxHands
  }
}

type Wager = (amount: number) => string | null
export function play(r: BjRound, slot: number, a: string, wager: Wager): string | null {
  const seat = r.seats[slot]
  const can = options(seat, r.stage)
  if (a === 'ins' || a === 'noins') {
    if (!can.ins) return '現在不能買保險'
    let cost = 0
    if (a === 'ins') {
      cost = Math.floor(seat.hands[0].stake / 2)
      if (!cost) return '下注太小，不能買保險'
      const error = wager(cost)
      if (error) return error
    }
    seat.ins = cost
    settleStage(r)
    return null
  }
  if (r.stage === 'ins') return '先決定要不要保險'
  const h = seat && active(seat)
  if (!h) return '你的牌已經停了'
  const draw = (x: Hand) => {
    x.cards.push(r.shoe.pop()!)
    if (points(x.cards).n >= 21) x.done = true
  }
  if (a === 'hit') draw(h)
  else if (a === 'stand') h.done = true
  else if (a === 'double') {
    if (!can.double) return '只有前兩張牌可以加倍'
    const error = wager(h.stake)
    if (error) return error
    h.stake *= 2
    h.doubled = true
    draw(h)
    h.done = true
  } else if (a === 'split') {
    if (!can.split) return '兩張點數一樣才能分牌'
    const error = wager(h.stake)
    if (error) return error
    seat.split = true
    const aces = h.cards[0].r === 1
    const other: Hand = {cards: [h.cards.pop()!], stake: h.stake, done: false}
    seat.hands.splice(seat.hands.indexOf(h) + 1, 0, other)
    for (const x of [h, other]) {
      draw(x)
      // 分開的 A 各補一張就停
      if (aces) x.done = true
    }
  } else return '不認得的動作'
  settleStage(r)
  return null
}
export function stand(r: BjRound, slot: number) {
  const seat = r.seats[slot]
  if (!seat) return
  seat.ins ??= 0
  for (const h of seat.hands) h.done = true
  settleStage(r)
}
/** 莊家補到 17 點，軟 17 也停；沒有人需要比牌就只翻開暗牌。 */
export function dealerPlay(r: BjRound) {
  if (natural(r.dealer)) return
  const needed = Object.values(r.seats).some(s => s.hands.some(h => points(h.cards).n <= 21 && !(natural(h.cards) && !s.split)))
  while (needed && points(r.dealer).n < O.dealerStands) r.dealer.push(r.shoe.pop()!)
}
/** 一手牌拿回的倍率 */
export function handPay(h: Hand, split: boolean, dealer: (Card | null)[]): number {
  const me = points(h.cards).n
  const d = points(dealer).n
  if (me > 21) return 0
  const bj = natural(h.cards) && !split
  if (natural(dealer)) return bj ? 1 : 0
  if (bj) return O.blackjack
  return d > 21 || me > d ? O.win : me === d ? 1 : 0
}
export function settleSeat(seat: Seat, dealer: (Card | null)[]): [number, number] {
  let stake = seat.ins ?? 0
  let back = natural(dealer) ? times(stake, O.insurance) : 0
  for (const h of seat.hands) {
    stake += h.stake
    back += times(h.stake, handPay(h, seat.split, dealer))
  }
  return [stake, back]
}
/** 翻牌與補牌動畫的長度 */
export const revealMs = (r: BjRound) => 2800 + (r.dealer.length - 2) * 650

export default roundGame<BjRound>({
  id: 'blackjack',
  rules: [
    '牌的點數加起來比莊家大、又不超過 21 點就贏；A 當 1 或 11，J、Q、K 當 10。',
    '要牌：再拿一張。停牌：不拿了。超過 21 點直接輸。',
    '加倍：前兩張牌時再押一倍，只能再拿一張。',
    '分牌：兩張點數一樣時再押一注，分成兩手，最多四手；分開的 A 各補一張。',
    '保險：莊家明牌是 A 時可加押一半，莊家真的是 Blackjack 就賠 2 : 1。',
    '莊家 17 點以上停牌（軟 17 也停）。大家同時決定，不用輪流。'
  ],
  odds: [['Blackjack（A 加 10 點牌）', '3 : 2'], ['一般贏', '1 : 1'], ['保險', '2 : 1'], ['同點', '退回']],
  valid: k => k === 'main',
  roll: (rng: Rng, bets: Bet[]) => dealRound(deck(rng, O.packs), bets),
  pay: () => 0,
  settle: (b, r) => settleSeat(r.seats[b.slot], r.dealer),
  revealMs,
  play: {
    over: r => r.stage === 'end',
    move: (c: Ctx, r, slot, a) => play(r, slot, a?.a, n => c.wager(slot, n, true)),
    stand,
    open: dealerPlay
  },
  see: ({shoe: _, ...r}, phase) => (phase === 'play' ? {...r, dealer: [r.dealer[0], null]} : r)
})
