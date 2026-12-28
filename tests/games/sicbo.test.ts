import {describe, expect, it} from 'vitest'
import {HOT} from '../../src/config/balance'
import {SICBO} from '../../src/config/odds/sicbo'
import rules, {ROLL_MS, sicboPay} from '../../src/games/sicbo/rules'
import {expected, openTable} from '../table'

function* all(): Generator<[number[], number]> {
  for (let a = 1; a <= 6; a++) for (let b = 1; b <= 6; b++) for (let c = 1; c <= 6; c++) yield [[a, b, c], 1]
}
const KEYS = ['small', 'big', 'odd', 'even', 'any', 's1', 's6', 'd1', 'd6', 't1', 't6', ...Object.keys(SICBO.total).map(n => `n${n}`)]
describe('骰寶', () => {
  it.each(KEYS)('%s 的期望值略低於 1', k => {
    const ev = expected(all(), d => sicboPay(k, d))
    expect(ev).toBeGreaterThan(0.85)
    expect(ev).toBeLessThan(0.98)
  })
  it('圍骰時大小單雙都輸，單骰賠三倍', () => {
    expect(['small', 'big', 'odd', 'even'].map(k => sicboPay(k, [2, 2, 2]))).toEqual([0, 0, 0, 0])
    expect(sicboPay('s2', [2, 2, 2])).toBe(4)
    expect(sicboPay('t2', [2, 2, 2])).toBe(SICBO.triple)
    expect(sicboPay('d2', [2, 2, 5])).toBe(SICBO.double)
    expect(sicboPay('n9', [2, 2, 5])).toBe(SICBO.total[9])
  })
  it('完整走一局', () => {
    const t = openTable(rules, {wallet: 1000, rng: {next: () => 0.99}})
    t.act({a: 'bet', k: 't6', n: 10})
    t.act({a: 'bet', k: 'big', n: 100})
    t.act({a: 'go'})
    t.wait(ROLL_MS)
    // 兩注合計淨贏超過 5 倍，再加碼
    const back = 10 * SICBO.triple
    expect(t.wallet).toBe(890 + back + (back - 110) * HOT.rate)
  })
})
