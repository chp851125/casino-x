import {describe, expect, it} from 'vitest'
import {deck, type Card} from '../../src/core/cards'
import {seeded} from '../../src/core/rng'
import rules, {beats, NN_MS, nnPay, ox} from '../../src/games/niuniu/rules'
import {openTable} from '../table'

const h = (...r: number[]): Card[] => r.map((x, i) => ({r: x, s: i % 4}))
describe('妞妞', () => {
  it('認得各種牌型', () => {
    const names = [h(10, 6, 4, 13, 8), h(10, 11, 12, 5, 5), h(1, 1, 2, 2, 3), h(11, 12, 13, 11, 12), h(9, 9, 9, 9, 1), h(5, 5, 10, 3, 4)].map(x => ox(x).name)
    expect(names).toEqual(['牛八', '妞妞', '沒牛', '五公', '四炸', '牛七'])
  })
  it('標出來的三張真的湊成整十', () => {
    const rng = seeded(2)
    for (let i = 0; i < 2000; i++) {
      const c = deck(rng).slice(0, 5)
      const o = ox(c)
      if (o.rank < 1 || o.rank > 10) continue
      expect(o.three.reduce((a, k) => a + Math.min(10, c[k].r), 0) % 10).toBe(0)
    }
  })
  it('比大小不會平手，翻倍輸贏不超過押金', () => {
    expect(beats(h(10, 6, 4, 13, 8), h(10, 6, 4, 12, 8))).toBe(true)
    const weak = h(1, 1, 2, 2, 3)
    expect(nnPay('double', h(10, 11, 12, 5, 5), weak)).toBeCloseTo(1.57)
    expect(nnPay('double', weak, h(9, 9, 9, 9, 1))).toBe(0)
    expect(nnPay('double', weak, h(10, 11, 12, 5, 5))).toBeCloseTo(0.4)
    expect(nnPay('flat', h(9, 9, 9, 9, 1), weak)).toBe(1.95)
  })
  it('兩種注的長期期望值都略低於 1', () => {
    const rng = seeded(9)
    const n = 40000
    const sum = {flat: 0, double: 0}
    for (let i = 0; i < n; i++) {
      const d = deck(rng)
      const [a, b] = [d.slice(0, 5), d.slice(5, 10)]
      // 兩邊互換各算一次，抵銷運氣
      for (const k of ['flat', 'double'] as const) sum[k] += (nnPay(k, a, b) + nnPay(k, b, a)) / 2
    }
    expect(sum.flat / n).toBeCloseTo(0.975, 5)
    expect(sum.double / n).toBeGreaterThan(0.97)
    expect(sum.double / n).toBeLessThan(0.995)
  }, 30_000)
  it('六人同桌兩種注都結清', () => {
    const t = openTable(rules, {players: 6})
    for (let i = 0; i < 6; i++) t.act({a: 'bet', k: i % 2 ? 'flat' : 'double', n: 100}, i)
    t.act({a: 'bet', k: 'flat', n: 100}, 0)
    for (let i = 0; i < 6; i++) t.act({a: 'go'}, i)
    t.wait(NN_MS)
    expect(t.casino.atStake).toBe(0)
  })
})
