import {describe, expect, it} from 'vitest'
import type {Card} from '../../src/core/cards'
import rules, {bacPay, coup, points, revealMs, winner, type Coup} from '../../src/games/baccarat/rules'
import {expected, openTable} from '../table'

/** 照順序給牌：閒、莊、閒、莊、補牌 */
const deal = (...r: number[]) => coup(() => ({r: r.shift()!, s: 0}))

/** 8 副牌很多，用無限副近似列出所有組合；0 點有 4 種點數 */
function* all(): Generator<[Coup, number]> {
  const kinds: [number, number][] = [...Array.from({length: 9}, (_, i) => [i + 1, 1] as [number, number]), [10, 4]]
  for (const [a, wa] of kinds) for (const [b, wb] of kinds) for (const [c, wc] of kinds) for (const [d, wd] of kinds) {
    const base = wa * wb * wc * wd
    for (const [e, we] of kinds) for (const [f, wf] of kinds) yield [deal(a, b, c, d, e, f), base * we * wf]
  }
}
describe('百家樂', () => {
  it('補牌規則', () => {
    expect(deal(4, 2, 4, 3).player).toHaveLength(2)
    // 閒 6、莊 5：莊補
    const a = deal(3, 2, 3, 3, 1)
    expect([a.player.length, a.banker.length]).toEqual([2, 3])
    // 莊 3，閒補 8：莊不補
    const b = deal(1, 1, 1, 2, 8, 9)
    expect([b.player.length, b.banker.length]).toEqual([3, 2])
    // 莊 6，閒補 6、7 才補
    expect(deal(1, 3, 1, 3, 6, 1).banker).toHaveLength(3)
    expect(deal(1, 3, 1, 3, 5, 1).banker).toHaveLength(2)
    // 莊 4，閒補 1 不補、補 2 要補
    expect(deal(1, 2, 1, 2, 1, 1).banker).toHaveLength(2)
    expect(deal(1, 2, 1, 2, 2, 1).banker).toHaveLength(3)
    // 莊 7 永遠不補
    expect(deal(1, 3, 1, 4, 6, 1).banker).toHaveLength(2)
  })
  it('期望值都略低於 1', () => {
    const outs = [...all()]
    const ev = (k: string) => expected(outs, c => bacPay(k, c))
    expect(ev('player')).toBeCloseTo(0.9876, 2)
    expect(ev('banker')).toBeCloseTo(0.9894, 2)
    expect(ev('tie')).toBeCloseTo(0.856, 2)
  }, 30_000)
  it('莊贏抽 5%、和局退回、對子看前兩張', () => {
    const c: Coup = {player: [5, 5].map(r => ({r, s: 0}) as Card), banker: [4, 5].map(r => ({r, s: 0}) as Card)}
    expect(winner(c)).toBe('banker')
    expect(['banker', 'player', 'pp', 'bp', 'tie'].map(k => bacPay(k, c))).toEqual([1.95, 0, 12, 0, 0])
    const t: Coup = {player: c.banker, banker: c.banker}
    expect(['banker', 'player', 'tie'].map(k => bacPay(k, t))).toEqual([1, 1, 9])
  })
  it('完整走一局', () => {
    const t = openTable(rules, {wallet: 10_000})
    t.act({a: 'bet', k: 'banker', n: 100})
    t.act({a: 'go'})
    const r = t.view().result
    expect(points(r.player)).toBeLessThan(10)
    t.wait(revealMs(r))
    expect(t.wallet).toBe(9900 + 100 * bacPay('banker', r))
  })
})
