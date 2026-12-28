import {describe, expect, it} from 'vitest'
import {seeded} from '../../src/core/rng'
import rules, {FLIP_MS, gain} from '../../src/games/hi-lo/rules'
import {openTable} from '../table'

describe('猜大小連莊', () => {
  it('每一種牌、每個方向的期望值都不超過 1', () => {
    for (let r = 1; r <= 13; r++)
      for (const [g, ways] of [['hi', 13 - r], ['lo', r - 1]] as const) {
        const ev = (gain(r, g) * ways) / 12
        if (!ways) expect(gain(r, g)).toBe(0)
        else if (ways === 12) expect(ev).toBe(1)
        else expect(ev, `${r}${g}`).toBeGreaterThan(0.95)
        if (ways && ways < 12) expect(ev, `${r}${g}`).toBeLessThan(0.975)
      }
  })
  it('猜中倍率往上乘，可以收手；猜錯全輸', () => {
    const t = openTable(rules, {seed: 5, wallet: 10_000})
    let wins = 0
    let loses = 0
    for (let i = 0; i < 60; i++) {
      const before = t.wallet
      t.act({a: 'start', n: 10})
      expect(t.act({a: 'cash'})).toContain('至少')
      const card = t.view().p[0].cards[0].r
      t.act({a: card <= 7 ? 'hi' : 'lo'})
      expect(t.act({a: 'hi'})).toBeTruthy()
      t.wait(FLIP_MS)
      const r = t.view().p[0]
      if (r.last === 'lose') {
        loses++
        expect(t.wallet).toBe(before - 10)
      } else if (r.last === 'win') {
        wins++
        t.act({a: 'cash'})
        expect(t.wallet).toBe(before - 10 + Math.floor(10 * r.mult + 1e-6))
      } else t.casino.settleAll()
    }
    expect(Math.min(wins, loses)).toBeGreaterThan(5)
  })
  it('收工時：還沒猜就退回，猜中過就自動收手，翻到一半會翻完', () => {
    const t = openTable(rules, {seed: 2, wallet: 1000, players: 3})
    t.act({a: 'start', n: 100}, 0)
    t.act({a: 'start', n: 100}, 1)
    t.act({a: t.view().p[1].cards[0].r <= 7 ? 'hi' : 'lo'}, 1)
    t.casino.settleAll()
    expect(t.casino.atStake).toBe(0)
    expect(t.view().p[0].phase).toBe('end')
    expect(t.view().p[1].phase).toBe('end')
  })
  it('斷線時自動收手', () => {
    const t = openTable(rules, {rng: seeded(8), wallet: 1000})
    t.act({a: 'start', n: 100})
    t.casino.leave(0)
    expect(t.wallet).toBe(1000)
  })
})
