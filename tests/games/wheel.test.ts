import {describe, expect, it} from 'vitest'
import {WHEEL_PRIZES} from '../../src/config/odds/wheel'
import rules, {SEGMENTS, SPIN_MS} from '../../src/games/wheel/rules'
import {openTable} from '../table'

describe('幸運大轉盤', () => {
  it('共 62 格，各倍率格數正確', () => {
    expect(SEGMENTS).toHaveLength(62)
    for (const p of WHEEL_PRIZES) expect(SEGMENTS.filter(m => m === p.mult)).toHaveLength(p.count)
  })
  it.each(WHEEL_PRIZES)('×$mult 的期望值略低於 1', p => {
    const ev = ((p.mult + 1) * p.count) / 62
    expect(ev).toBeGreaterThan(0.85)
    expect(ev).toBeLessThan(0.98)
  })
  it('押中賺倍數，沒押中全輸', () => {
    const t = openTable(rules, {wallet: 1000, rng: {next: () => 0}})
    const m = SEGMENTS[0]
    const other = WHEEL_PRIZES.find(p => p.mult !== m)!.mult
    t.act({a: 'bet', k: `x${m}`, n: 100})
    t.act({a: 'bet', k: `x${other}`, n: 50})
    t.act({a: 'go'})
    t.wait(SPIN_MS)
    expect(t.wallet).toBe(850 + 100 * (m + 1))
  })
})
