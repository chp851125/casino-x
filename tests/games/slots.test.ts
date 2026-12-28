import {describe, expect, it} from 'vitest'
import {MACHINES} from '../../src/config/odds/slots'
import rules, {payout, SPIN_MS} from '../../src/games/slots/rules'
import {expected, openTable} from '../table'

function* all(w: number[]): Generator<[number[], number]> {
  for (let a = 0; a < 8; a++) for (let b = 0; b < 8; b++) for (let c = 0; c < 8; c++) yield [[a, b, c], w[a] * w[b] * w[c]]
}
describe('拉霸機', () => {
  it.each(MACHINES)('$name 的期望值略低於 1', m => {
    const ev = expected(all(m.weights), r => payout(m, r))
    expect(ev).toBeGreaterThan(0.9)
    expect(ev).toBeLessThan(0.99)
  })
  it('三台起伏不同，越後面越刺激', () => {
    const sd = MACHINES.map(m => expected(all(m.weights), r => payout(m, r) ** 2))
    expect(sd[0]).toBeLessThan(sd[1])
    expect(sd[1]).toBeLessThan(sd[2])
  })
  it('轉動中不能再拉，停下後依倍率入帳', () => {
    const t = openTable(rules, {wallet: 1000})
    expect(t.act({a: 'spin', m: 0, n: 100})).toBeNull()
    expect(t.wallet).toBe(900)
    expect(t.act({a: 'spin', m: 0, n: 100})).toContain('還在轉')
    t.wait(SPIN_MS)
    expect(t.wallet).toBe(900 + 100 * t.view().p[0].mult)
    expect(t.act({a: 'spin', m: 9, n: 100})).toBeTruthy()
  })
})
