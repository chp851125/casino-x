import {describe, expect, it} from 'vitest'
import {HOT} from '../../src/config/balance'
import rules, {chances, gateBack, gateOdds, SHOT_MS, type Shot} from '../../src/games/dragon-gate/rules'
import {openTable} from '../table'

describe('射龍門', () => {
  it('每一種門、每一種押法的期望值都略低於 1', () => {
    for (let a = 1; a <= 13; a++)
      for (let b = a; b <= 13; b++)
        for (const k of ['in', 'hi', 'lo'] as Shot[]) {
          const m = gateOdds(a, b, k)
          if (!m) continue
          const {win, post, miss} = chances(a, b, k)
          expect(win + post + miss).toBe(50)
          const ev = (win * gateBack('win', m) + miss * gateBack('miss', m) + post * gateBack('post', m)) / 50
          expect(ev, `${a}-${b} ${k}`).toBeGreaterThan(0.955)
          expect(ev, `${a}-${b} ${k}`).toBeLessThan(0.98)
          expect(m).toBeGreaterThan(0)
        }
  })
  it('撞柱是沒射進的兩倍損失', () => {
    expect(1 - gateBack('post', 1)).toBe(2 * (1 - gateBack('miss', 1)))
  })
  it('不能射不可能中的門', () => {
    expect(gateOdds(1, 1, 'lo')).toBe(0)
    expect(gateOdds(4, 9, 'hi')).toBe(0)
    expect(gateOdds(4, 5, 'in')).toBe(0)
  })
  it('結果和牌面一致，扣款與入帳正確', () => {
    const t = openTable(rules, {seed: 5})
    const seen = new Set<string>()
    for (let i = 0; i < 400; i++) {
      t.act({a: 'gate'})
      const g = t.view().p[0]
      const [x, y] = g.gate.map((c: any) => c.r)
      expect(y - x).not.toBe(1)
      const pick = x === y ? (x > 6 ? 'lo' : 'hi') : 'in'
      const before = t.wallet
      expect(t.act({a: 'shoot', k: pick, n: 100})).toBeFalsy()
      t.wait(SHOT_MS)
      const q = t.view().p[0]
      const r = q.third.r
      const want = r === x || r === y ? 'post' : pick === 'in' ? (r > x && r < y ? 'win' : 'miss') : (pick === 'hi' ? r > x : r < x) ? 'win' : 'miss'
      expect(q.last).toBe(want)
      const net = Math.floor(100 * gateBack(q.last, q.mult) + 1e-6) - 100
      expect(t.wallet - before).toBe(net + (net >= 100 * HOT.odds ? Math.floor(net * HOT.rate + 1e-6) : 0))
      seen.add(q.last)
    }
    expect(seen.size).toBe(3)
  })
})
