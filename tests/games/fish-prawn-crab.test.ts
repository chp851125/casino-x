import {describe, expect, it} from 'vitest'
import rules, {fpcPay, ROLL_MS} from '../../src/games/fish-prawn-crab/rules'
import {expected, openTable} from '../table'

function* all(): Generator<[number[], number]> {
  for (let a = 0; a < 6; a++) for (let b = 0; b < 6; b++) for (let c = 0; c < 6; c++) yield [[a, b, c], 1]
}
describe('魚蝦蟹', () => {
  it.each(['s0', 's5', 't0', 't5', 'any'])('%s 的期望值略低於 1', k => {
    const ev = expected(all(), d => fpcPay(k, d))
    expect(ev).toBeGreaterThan(0.9)
    expect(ev).toBeLessThan(0.95)
  })
  it('依出現顆數賠付', () => {
    expect([[1, 2, 3], [0, 2, 3], [0, 0, 3], [0, 0, 0]].map(d => fpcPay('s0', d))).toEqual([0, 2, 3, 4])
  })
  it('完整走一局', () => {
    const t = openTable(rules, {wallet: 1000, rng: {next: () => 0}})
    t.act({a: 'bet', k: 's0', n: 100})
    t.act({a: 'bet', k: 's1', n: 100})
    t.act({a: 'go'})
    t.wait(ROLL_MS)
    expect(t.wallet).toBe(800 + 400)
  })
})
