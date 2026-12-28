import {describe, expect, it} from 'vitest'
import {CRASH} from '../../src/config/odds/crash'
import {seeded} from '../../src/core/rng'
import rules, {crashPoint, multAt, OVER_MS, timeOf} from '../../src/games/crash/rules'
import {openTable} from '../table'

/** 找到爆點落在範圍內的亂數種子，飛行中改用這個爆點 */
function launch(u: number, bets: [string, number, number][], players = 1) {
  let v = 0.5
  const t = openTable(rules, {wallet: 10_000, players, rng: {next: () => v}})
  v = u
  for (const [k, n, slot] of bets) expect(t.act({a: 'bet', k, n}, slot)).toBeFalsy()
  for (let i = 0; i < players; i++) t.act({a: 'go'}, i)
  return t
}
describe('爆點', () => {
  it('不管在哪個倍率收手，期望值都略低於 1', () => {
    const rng = seeded(12)
    const n = 200_000
    const points = Array.from({length: n}, () => crashPoint(rng))
    for (const x of [1.01, 1.5, 2, 5, 10]) {
      const ev = (points.filter(p => p >= x).length / n) * x
      expect(ev, `×${x}`).toBeGreaterThan(0.93)
      expect(ev, `×${x}`).toBeLessThan(1)
    }
    expect(points.every(p => p >= 1 && p <= CRASH.max)).toBe(true)
  })
  it('時間與倍率換算一致', () => {
    for (const x of [1.01, 1.5, 2, 7.77, 100, 1000]) expect(multAt(timeOf(x))).toBeGreaterThanOrEqual(x)
    expect(multAt(0)).toBe(1)
  })
  it('手動收手拿當下倍率；飛行中看不到爆點', () => {
    // .97 / (1 - .9) = 9.7
    const t = launch(0.9, [['main', 1000, 0]])
    expect(t.view().phase).toBe('play')
    expect(t.view().result.crash).toBeUndefined()
    t.wait(timeOf(2))
    t.act({a: 'cash'})
    expect(t.act({a: 'cash'})).toBeTruthy()
    expect(t.view().phase).toBe('reveal')
    expect(t.view().result.crash).toBeCloseTo(9.7, 1)
    t.wait(OVER_MS)
    expect(t.wallet).toBe(11_000)
  })
  it('來不及收手全輸；自動收手剛好在設定的倍率', () => {
    const t = launch(0.8, [['main', 1000, 0], ['a3', 1000, 0], ['a5', 1000, 1]], 2)
    t.wait(timeOf(3))
    expect(t.view().result.cash).toEqual({'0/a3': 3})
    t.wait(60_000)
    t.wait(OVER_MS)
    expect(t.wallet).toBe(10_000 - 3000 + 3000)
  })
  it('超過爆點但房主還沒檢查時，不能偷收', () => {
    const t = launch(0.5, [['main', 1000, 0]])
    t.wait(timeOf(1.94) + 50)
    expect(t.act({a: 'cash'})).toBeTruthy()
    t.wait(OVER_MS)
    expect(t.wallet).toBe(9000)
  })
  it('斷線與收工以當下倍率收手', () => {
    const t = launch(0.9, [['main', 1000, 0], ['main', 1000, 1]], 2)
    t.wait(timeOf(2))
    t.casino.leave(1)
    expect(t.view().result.cash['1/main']).toBeCloseTo(2, 1)
    t.casino.settleAll()
    expect(t.casino.atStake).toBe(0)
    expect(t.wallet).toBeGreaterThanOrEqual(12_000)
  })
  it('自動倍率要在範圍內', () => {
    const t = openTable(rules)
    for (const k of ['a1', 'a0.5', 'a1001', 'ax', 'a2.555']) expect(t.act({a: 'bet', k, n: 100}), k).toBeTruthy()
  })
})
