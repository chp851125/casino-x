import {describe, expect, it} from 'vitest'
import rules, {COVER, INSIDE, multiplier, SPIN_MS} from '../../src/games/roulette/rules'
import {openTable} from '../table'

describe('輪盤', () => {
  it('注區齊全：37 單號、60 分注、14 街注、23 角注、11 線注', () => {
    const count = (n: number) => INSIDE.filter(s => s.length === n).length
    expect([1, 2, 3, 4, 6].map(count)).toEqual([37, 60, 14, 23, 11])
    for (const k of ['red', 'black', 'odd', 'even', 'low', 'high']) expect(COVER[k]).toHaveLength(18)
    for (const k of ['d1', 'd2', 'd3', 'c1', 'c2', 'c3']) expect(COVER[k]).toHaveLength(12)
  })
  it('每個注區的期望值都是 36/37', () => {
    for (const k of Object.keys(COVER)) expect((COVER[k].length * multiplier(k)) / 37, k).toBeCloseTo(36 / 37, 10)
  })
  it('單號賠 35:1，開 0 時外圍全輸', () => {
    // 亂數固定為 0，一定開出 0
    const t = openTable(rules, {wallet: 1000, rng: {next: () => 0}})
    t.act({a: 'bet', k: 'in:0', n: 10})
    t.act({a: 'bet', k: 'red', n: 100})
    t.act({a: 'go'})
    t.wait(SPIN_MS)
    expect(t.wallet).toBe(1000 - 110 + 360)
  })
  it('亂填的注區不收', () => {
    const t = openTable(rules)
    for (const k of ['in:1-9', 'in:37', 'toString', '__proto__', '']) expect(t.act({a: 'bet', k, n: 10}), k).toBeTruthy()
  })
})
