import {describe, expect, it} from 'vitest'
import {KENO, KENO_BALLS, KENO_DRAW} from '../../src/config/odds/keno'
import rules, {DRAW_MS, hits} from '../../src/games/keno/rules'
import {expected, openTable} from '../table'

const choose = (n: number, k: number) => {
  if (k < 0 || k > n) return 0
  let r = 1
  for (let i = 0; i < k; i++) r = (r * (n - i)) / (i + 1)
  return r
}
describe('基諾', () => {
  it.each([1, 2, 3, 4, 5, 6, 7, 8, 9, 10])('選 %i 個的期望值略低於 1', n => {
    const outs = Array.from({length: n + 1}, (_, k) => [k, choose(KENO_DRAW, k) * choose(KENO_BALLS - KENO_DRAW, n - k)] as [number, number])
    const ev = expected(outs, k => KENO[n][k])
    expect(KENO[n]).toHaveLength(n + 1)
    expect(ev).toBeGreaterThan(0.9)
    expect(ev).toBeLessThan(0.985)
  })
  it('只收排好、不重複、範圍內的號碼，最多三張', () => {
    const t = openTable(rules)
    for (const k of ['2,1', '1,1', '0', '41', '', '1,2,3,4,5,6,7,8,9,10,11', '1.5', 'x']) expect(t.act({a: 'bet', k, n: 100}), k).toBeTruthy()
    for (const k of ['1', '2', '3']) expect(t.act({a: 'bet', k, n: 100})).toBeFalsy()
    expect(t.act({a: 'bet', k: '4', n: 100})).toContain('3')
  })
  it('開 10 個不重複的號碼，依命中數入帳', () => {
    const t = openTable(rules, {wallet: 10_000})
    t.act({a: 'bet', k: '1,2,3,4,5', n: 100})
    t.act({a: 'go'})
    const drawn = t.view().result
    expect(new Set(drawn).size).toBe(10)
    t.wait(DRAW_MS)
    expect(t.wallet).toBe(9900 + 100 * KENO[5][hits([1, 2, 3, 4, 5], drawn)])
  })
})
