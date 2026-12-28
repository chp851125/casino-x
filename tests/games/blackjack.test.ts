import {describe, expect, it} from 'vitest'
import {deck, type Card} from '../../src/core/cards'
import {seeded} from '../../src/core/rng'
import rules, {dealerPlay, dealRound, handPay, options, play, points, revealMs, settleSeat, stand, type BjRound} from '../../src/games/blackjack/rules'
import {openTable} from '../table'

const cards = (...r: number[]): Card[] => r.map((x, i) => ({r: x, s: i % 4}))
/** 指定發牌順序：莊家兩張、玩家兩張、之後補牌 */
const start = (...r: number[]) => dealRound([...cards(...Array(20).fill(5)), ...cards(...r).reverse()], [{slot: 0, amt: 100}])
const free = () => null

describe('21 點', () => {
  it('A 算 1 或 11', () => {
    expect(points(cards(1, 6))).toEqual({n: 17, soft: true})
    expect(points(cards(1, 6, 10))).toEqual({n: 17, soft: false})
    expect(points(cards(1, 1, 9)).n).toBe(21)
  })
  it('Blackjack 賠 3:2，兩邊都是就退回，分牌後不算', () => {
    const bj = {cards: cards(1, 13), stake: 100, done: true}
    expect(handPay(bj, false, cards(10, 9))).toBe(2.5)
    expect(handPay(bj, false, cards(1, 10))).toBe(1)
    expect(handPay(bj, true, cards(10, 9))).toBe(2)
    expect(handPay({...bj, cards: cards(7, 7, 7)}, false, cards(1, 10))).toBe(0)
  })
  it('莊家軟 17 停牌、16 點補牌', () => {
    const soft = start(6, 1, 10, 9)
    play(soft, 0, 'stand', free)
    dealerPlay(soft)
    expect(soft.dealer).toHaveLength(2)
    const hard = start(10, 6, 10, 9)
    play(hard, 0, 'stand', free)
    dealerPlay(hard)
    expect(points(hard.dealer).n).toBe(21)
  })
  it('加倍只拿一張，注碼變兩倍', () => {
    const r = start(10, 7, 5, 6, 10)
    const paid: number[] = []
    play(r, 0, 'double', n => (paid.push(n), null))
    expect(paid).toEqual([100])
    expect(r.stage).toBe('end')
    dealerPlay(r)
    expect(settleSeat(r.seats[0], r.dealer)).toEqual([200, 400])
  })
  it('分牌最多四手，分開的 A 各補一張就停', () => {
    const r = start(10, 7, 8, 8, 8, 8, 8, 8, 8)
    for (let i = 0; i < 3; i++) expect(play(r, 0, 'split', free)).toBeNull()
    expect(r.seats[0].hands).toHaveLength(4)
    expect(options(r.seats[0], r.stage).split).toBe(false)
    const a = start(10, 7, 1, 1, 10, 5)
    play(a, 0, 'split', free)
    expect(a.stage).toBe('end')
    dealerPlay(a)
    expect(settleSeat(a.seats[0], a.dealer)).toEqual([200, 200])
  })
  it('保險：莊家明牌 A 才問，中了賠 2:1', () => {
    const r = start(1, 13, 10, 9)
    expect(r.stage).toBe('ins')
    expect(play(r, 0, 'hit', free)).toContain('保險')
    play(r, 0, 'ins', free)
    expect(r.stage).toBe('end')
    expect(settleSeat(r.seats[0], r.dealer)).toEqual([150, 150])
    const no = start(1, 5, 10, 9)
    play(no, 0, 'ins', free)
    expect(no.stage).toBe('play')
    expect(start(10, 1, 10, 9).stage).toBe('end')
  })
  it('簡單打法的長期期望值略低於 1', () => {
    const rng = seeded(11)
    let stake = 0
    let back = 0
    for (let i = 0; i < 40000; i++) {
      const r: BjRound = dealRound(deck(rng, 1), [{slot: 0, amt: 100}])
      while (r.stage !== 'end') {
        if (r.stage === 'ins') {
          play(r, 0, 'noins', free)
          continue
        }
        const seat = r.seats[0]
        const h = seat.hands.find(x => !x.done)!
        const {n, soft} = points(h.cards)
        const up = Math.min(10, r.dealer[0]!.r)
        const can = options(seat, r.stage)
        const weak = up >= 2 && up <= 6
        let a = 'stand'
        if (can.split && (h.cards[0].r === 1 || h.cards[0].r === 8)) a = 'split'
        else if (can.double && !soft && (n === 11 || (n === 10 && up !== 10 && up !== 1))) a = 'double'
        else if (soft ? n < 18 : n < 12 || (n < 17 && !weak)) a = 'hit'
        play(r, 0, a, free)
      }
      dealerPlay(r)
      const [s, b] = settleSeat(r.seats[0], r.dealer)
      stake += s
      back += b
    }
    expect(back / stake).toBeGreaterThan(0.96)
    expect(back / stake).toBeLessThan(1.01)
  })
  it('牌桌流程：暗牌不外流、逾時停牌、收工與斷線都結清', () => {
    for (let seed = 1; seed < 30; seed++) {
      const t = openTable(rules, {seed, players: 2})
      t.act({a: 'bet', k: 'main', n: 100}, 0)
      t.act({a: 'bet', k: 'main', n: 100}, 1)
      t.act({a: 'go'}, 0)
      t.act({a: 'go'}, 1)
      const v = t.view()
      expect(v.result.shoe).toBeUndefined()
      if (v.phase === 'play') {
        expect(v.result.dealer[1]).toBeNull()
        if (seed % 3 === 0) t.casino.settleAll()
        else if (seed % 3 === 1) {
          t.casino.leave(1)
          t.wait(26_000)
        } else t.wait(26_000)
      }
      if (t.view().phase === 'reveal') t.wait(revealMs(t.view().result))
      expect(t.casino.atStake).toBe(0)
      expect(t.view().phase).toBe('bet')
    }
  })
  it('代為停牌時不會買保險', () => {
    const r = start(1, 13, 10, 9)
    stand(r, 0)
    expect(settleSeat(r.seats[0], r.dealer)).toEqual([100, 0])
  })
})
