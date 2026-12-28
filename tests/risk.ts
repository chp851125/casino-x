import {describe, expect, it} from 'vitest'
import {RISK_MAX} from '../src/games/risk'
import type {GameRules} from '../src/games/types'
import {openTable} from './table'

/** 踩地雷、爬塔、過馬路共用的檢查。chance 是連續安全走 k 步的機率。 */
export function riskSuite(name: string, rules: GameRules, ms: number, levels: number[], steps: (level: number) => number, chance: (level: number, k: number) => number, mult: (level: number, k: number) => number) {
  describe(name, () => {
    it('每一種難度、在任何一步收手，期望值都略低於 1', () => {
      for (const l of levels)
        for (let k = 1; k <= steps(l); k++) {
          const m = mult(l, k)
          expect(m, `難度 ${l} 第 ${k} 步`).toBeGreaterThanOrEqual(1)
          if (m >= RISK_MAX) continue
          expect(chance(l, k) * m, `難度 ${l} 第 ${k} 步`).toBeGreaterThan(0.955)
          expect(chance(l, k) * m, `難度 ${l} 第 ${k} 步`).toBeLessThanOrEqual(0.97 + 1e-9)
        }
    })
    it('安全就加倍率、可收手，失敗全輸，抽樣勝率正確', () => {
      const t = openTable(rules, {seed: 8, wallet: 10_000_000})
      const n = 1200
      let safe = 0
      for (let i = 0; i < n; i++) {
        const before = t.wallet
        expect(t.act({a: 'start', k: 1, n: 100})).toBeFalsy()
        expect(t.act({a: 'cash'})).toContain('至少')
        t.act({a: 'pick', i: i % 3})
        expect(t.act({a: 'pick', i: 1})).toBeTruthy()
        t.wait(ms)
        const r = t.view().p[0]
        if (r.last === 'lose') {
          expect(t.wallet).toBe(before - 100)
          continue
        }
        safe++
        t.act({a: 'cash'})
        expect(t.wallet).toBe(before - 100 + Math.floor(100 * mult(1, 1) + 1e-6))
      }
      expect(Math.abs(safe / n - chance(1, 1))).toBeLessThan(0.045)
    })
    it('收工與斷線：走過就收手，還沒走就退回，走到一半等結果', () => {
      for (let seed = 1; seed < 12; seed++) {
        const t = openTable(rules, {seed, players: 3, wallet: 10_000})
        for (let i = 0; i < 3; i++) t.act({a: 'start', k: levels[0], n: 100}, i)
        t.act({a: 'pick', i: 0}, 1)
        t.wait(ms)
        t.act({a: 'pick', i: 0}, 2)
        if (seed % 2) for (let i = 0; i < 3; i++) t.casino.leave(i)
        else t.casino.settleAll()
        t.wait(ms + 1)
        expect(t.casino.atStake).toBe(0)
        const [a, b, c] = [0, 1, 2].map(i => t.view().p[i])
        expect([a.phase, a.last]).toEqual(['end', null])
        const back = [b, c].reduce((x, r) => x + Math.floor(100 * r.mult + 1e-6), 100)
        expect(t.wallet).toBe(9700 + back)
      }
    })
    it('不存在的難度不能開局，也不會扣錢', () => {
      const t = openTable(rules, {wallet: 1000})
      for (const k of [-1, 99, 1.5, 'x']) expect(t.act({a: 'start', k, n: 100})).toContain('難度')
      expect(t.wallet).toBe(1000)
    })
  })
}
