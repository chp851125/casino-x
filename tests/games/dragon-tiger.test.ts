import {describe, expect, it} from 'vitest'
import rules, {DEAL_MS, dtPay, winner, type Duel} from '../../src/games/dragon-tiger/rules'
import {expected, openTable} from '../table'

/** 8 副牌抽兩張不放回的所有點數組合 */
function* all(): Generator<[Duel, number]> {
  for (let a = 1; a <= 13; a++) for (let b = 1; b <= 13; b++) yield [{dragon: {r: a, s: 0}, tiger: {r: b, s: 0}}, 32 * (a === b ? 31 : 32)]
}
describe('龍虎', () => {
  it.each(['dragon', 'tiger', 'tie'])('%s 的期望值略低於 1', k => {
    const ev = expected(all(), d => dtPay(k, d))
    expect(ev).toBeGreaterThan(0.88)
    expect(ev).toBeLessThan(0.98)
  })
  it('比大小與和局退半', () => {
    const d = {dragon: {r: 13, s: 0}, tiger: {r: 1, s: 1}}
    expect(winner(d)).toBe('dragon')
    expect(['dragon', 'tiger', 'tie'].map(k => dtPay(k, d))).toEqual([2, 0, 0])
    const tie = {dragon: {r: 5, s: 0}, tiger: {r: 5, s: 1}}
    expect(['dragon', 'tiger', 'tie'].map(k => dtPay(k, tie))).toEqual([0.5, 0.5, 12])
  })
  it('實際開牌與入帳一致', () => {
    const t = openTable(rules, {wallet: 1000})
    t.act({a: 'bet', k: 'dragon', n: 100})
    t.act({a: 'go'})
    t.wait(DEAL_MS)
    expect(t.wallet).toBe(900 + 100 * dtPay('dragon', t.view().result))
  })
})
