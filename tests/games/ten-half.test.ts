import {describe, expect, it} from 'vitest'
import {TEN_HALF as O} from '../../src/config/odds/ten-half'
import type {Card} from '../../src/core/cards'
import rules, {dealerPlay, points, revealMs, seatPay, strength} from '../../src/games/ten-half/rules'
import {openTable} from '../table'

const cards = (...r: number[]): Card[] => r.map(x => ({r: x, s: 0}))

describe('十點半', () => {
  it('J、Q、K 算半點', () => expect(points(cards(1, 10, 11))).toBe(11.5))
  it('一般贏 1:1、十點半與五小加倍、同點與爆掉輸', () => {
    const d = cards(4, 4)
    expect(seatPay(cards(9), d)).toBe(1 + O.win)
    expect(seatPay(cards(10, 13), d)).toBe(1 + O.tenHalf)
    expect(seatPay(cards(1, 1, 2, 11, 12), d)).toBe(1 + O.five)
    expect(seatPay(cards(8), d)).toBe(0)
    expect(seatPay(cards(10, 13), cards(10, 12))).toBe(0)
    expect(seatPay(cards(9, 2), cards(9, 5))).toBe(0)
  })
  it('莊家 7 點停牌、大家都爆就不補', () => {
    const r = {shoe: cards(5, 5, 5), dealer: cards(3), seats: {0: {cards: cards(9), done: true}}}
    dealerPlay(r)
    expect(points(r.dealer)).toBe(8)
    const bust = {shoe: cards(5), dealer: cards(3), seats: {0: {cards: cards(9, 9), done: true}}}
    dealerPlay(bust)
    expect(bust.dealer).toHaveLength(1)
  })
  it('最佳打法的期望值仍略低於 1', () => {
    // 牌很多副，用固定機率近似；先列出莊家的結果分布
    const draws: [Card, number][] = Array.from({length: 13}, (_, i) => [{r: i + 1, s: 0}, 1 / 13])
    const dealer = new Map<number, number>()
    const walk = (h: Card[], q: number) => {
      const n = points(h)
      if (h.length && (n >= O.dealerStands || h.length === 5)) return void dealer.set(strength(h), (dealer.get(strength(h)) ?? 0) + q)
      for (const [c, x] of draws) walk([...h, c], q * x)
    }
    walk([], 1)
    const value = (me: number) => (!me ? 0 : [...dealer].reduce((a, [d, q]) => a + (me > d ? q * (1 + (me === 20 ? O.five : me === 10.5 ? O.tenHalf : O.win)) : 0), 0))
    const best = (n: number, count: number): number => {
      if (n > 10.5) return 0
      if (count === 5) return value(20)
      const hit = () => draws.reduce((a, [c, q]) => a + q * best(n + points([c]), count + 1), 0)
      return !count ? hit() : n === 10.5 ? value(n) : Math.max(value(n), hit())
    }
    const ev = best(0, 0)
    expect(ev).toBeGreaterThan(0.95)
    expect(ev).toBeLessThan(0.99)
  })
  it('莊家暗牌不外流，逾時與收工都結清', () => {
    for (let seed = 1; seed < 20; seed++) {
      const t = openTable(rules, {seed, players: 2})
      for (const s of [0, 1]) t.act({a: 'bet', k: 'main', n: 100}, s)
      for (const s of [0, 1]) t.act({a: 'go'}, s)
      expect(t.view().result.dealer).toEqual([null])
      expect(t.view().result.shoe).toBeUndefined()
      t.act({a: 'hit'}, 0)
      if (seed % 2) t.casino.settleAll()
      else t.wait(26_000)
      if (t.view().phase === 'reveal') t.wait(revealMs(t.view().result))
      expect(t.casino.atStake).toBe(0)
      expect(t.view().phase).toBe('bet')
    }
  })
})
