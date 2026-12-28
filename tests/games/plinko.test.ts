import {describe, expect, it} from 'vitest'
import {PLINKO, PLINKO_ROWS} from '../../src/config/odds/plinko'
import rules, {binPay, FALL_MS} from '../../src/games/plinko/rules'
import {expected, openTable} from '../table'

describe('彈珠', () => {
  it.each([0, 1, 2])('風險 %i 的期望值略低於 1', risk => {
    // 二項分布：12 排各一半機會
    const ways = Array.from({length: PLINKO_ROWS + 1}, (_, k) => {
      let c = 1
      for (let i = 0; i < k; i++) c = (c * (PLINKO_ROWS - i)) / (i + 1)
      return [k, c] as [number, number]
    })
    const ev = expected(ways, k => binPay(risk, k))
    expect(ev).toBeGreaterThan(0.95)
    expect(ev).toBeLessThan(1)
  })
  it('風險越高，最外側賠越多', () => expect(PLINKO.map(r => r.pays[0])).toEqual([...PLINKO.map(r => r.pays[0])].sort((a, b) => a - b)))
  it('可以連續投球，落點和倍率一致', () => {
    const t = openTable(rules, {wallet: 10_000})
    for (let i = 0; i < 6; i++) expect(t.act({a: 'drop', k: i % 3, n: 100})).toBeFalsy()
    const balls = t.view().p[0].balls
    expect(balls).toHaveLength(6)
    const back = balls.reduce((a: number, b: any) => a + Math.floor(100 * binPay(b.risk, b.path.reduce((x: number, y: number) => x + y, 0)) + 1e-6), 0)
    t.wait(FALL_MS)
    expect(t.wallet).toBe(9400 + back)
    expect(t.act({a: 'drop', k: 9, n: 100})).toContain('風險')
  })
})
