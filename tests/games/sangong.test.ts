import {describe, expect, it} from 'vitest'
import {deck, type Card} from '../../src/core/cards'
import {seeded} from '../../src/core/rng'
import rules, {rank, SG_MS, sgPay} from '../../src/games/sangong/rules'
import {openTable} from '../table'

const h = (...r: number[]): Card[] => r.map((x, i) => ({r: x, s: i}))
describe('三公', () => {
  it('牌型大小：爆玖＞三條＞三公＞9 點，同點比公牌', () => {
    const order = [h(3, 3, 3), h(13, 13, 13), h(11, 12, 13), h(9, 11, 12), h(9, 10, 11), h(2, 3, 4), h(10, 11, 10)].map(x => rank(x).score)
    expect(order).toEqual([...order].sort((a, b) => b - a))
    expect(new Set(order).size).toBe(order.length)
  })
  it('依牌型賠付並抽 5%，同分莊家贏', () => {
    const d = h(1, 2, 3)
    expect(sgPay(h(2, 3, 4), d)).toBeCloseTo(1.95)
    expect(sgPay(h(11, 12, 13), d)).toBeCloseTo(3.85)
    expect(sgPay(h(7, 7, 7), d)).toBeCloseTo(4.8)
    expect(sgPay(h(3, 3, 3), d)).toBeCloseTo(5.75)
    expect(sgPay(h(2, 2, 2 + 0), h(3, 3, 3))).toBe(0)
    expect(sgPay(h(1, 2, 3), h(4, 1, 1))).toBe(0)
  })
  it('長期期望值略低於 1', () => {
    const rng = seeded(8)
    let back = 0
    const n = 60000
    for (let i = 0; i < n; i++) {
      const d = deck(rng)
      back += sgPay(d.slice(0, 3), d.slice(3, 6))
    }
    expect(back / n).toBeGreaterThan(0.94)
    expect(back / n).toBeLessThan(0.985)
  })
  it('六人同桌每人各有三張，完整結清', () => {
    const t = openTable(rules, {players: 6})
    for (let i = 0; i < 6; i++) t.act({a: 'bet', k: 'main', n: 100}, i)
    for (let i = 0; i < 6; i++) t.act({a: 'go'}, i)
    const r = t.view().result
    const all = [...r.dealer, ...Object.values<Card[]>(r.seats).flat()]
    expect(new Set(all.map(c => c.r * 4 + c.s)).size).toBe(21)
    t.wait(SG_MS)
    expect(t.casino.atStake).toBe(0)
  })
})
