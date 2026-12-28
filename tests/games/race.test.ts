import {describe, expect, it} from 'vitest'
import {RACERS} from '../../src/config/odds/race'
import {seeded} from '../../src/core/rng'
import rules, {RACE_MS, runner, type Race} from '../../src/games/race/rules'
import {openTable} from '../table'

describe('動物賽跑', () => {
  it('勝率合計 100%，每隻的期望值略低於 1', () => {
    expect(RACERS.reduce((a, r) => a + r.weight, 0)).toBe(100)
    for (const r of RACERS) {
      expect((r.weight * r.pays) / 100, r.name).toBeGreaterThan(0.88)
      expect((r.weight * r.pays) / 100, r.name).toBeLessThan(0.98)
    }
  })
  it('動畫裡先到終點的一定是冠軍', () => {
    const rng = seeded(1)
    for (let i = 0; i < 100; i++) {
      const order = [0, 1, 2, 3, 4, 5].sort(() => rng.next() - 0.5)
      const race: Race = {order, seed: rng.next()}
      let first = -1
      for (let k = 0; k <= 1 && first < 0; k += 0.002) first = [0, 1, 2, 3, 4, 5].find(a => runner(race, a, k) >= 1) ?? -1
      expect(first).toBe(order[0])
      for (let a = 0; a < 6; a++) expect([runner(race, a, 0), runner(race, a, 1)]).toEqual([0, 1])
    }
  })
  it('抽樣勝率接近設定，押中依倍率入帳', () => {
    const t = openTable(rules, {wallet: 1e9})
    const wins = Array(6).fill(0)
    for (let i = 0; i < 3000; i++) {
      const before = t.wallet
      t.act({a: 'bet', k: '0', n: 100})
      t.act({a: 'go'})
      t.wait(RACE_MS)
      const champ = t.view().result.order[0]
      wins[champ]++
      expect(t.wallet - before).toBe(champ === 0 ? 230 : -100)
    }
    RACERS.forEach((r, i) => expect(Math.abs(wins[i] / 30 - r.weight)).toBeLessThan(3))
  })
})
