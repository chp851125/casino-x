import {describe, expect, it} from 'vitest'
import {BINGO_DRAW} from '../../src/config/odds/bingo'
import {seeded} from '../../src/core/rng'
import rules, {BINGO_MS, bingoPay, LINES, lines, makeCard} from '../../src/games/bingo/rules'
import {openTable} from '../table'

describe('賓果', () => {
  it('卡片：每行在自己的範圍、不重複、中央免費', () => {
    const rng = seeded(3)
    for (let i = 0; i < 50; i++) {
      const c = makeCard(rng)
      expect(new Set(c).size).toBe(25)
      expect(c[12]).toBe(0)
      c.forEach((n, k) => n && expect(Math.floor((n - 1) / 15)).toBe(k % 5))
    }
  })
  it('12 條線都算得到', () => {
    const c = makeCard(seeded(1))
    expect(LINES).toHaveLength(12)
    for (const l of LINES) expect(lines(c, l.map(i => c[i]))).toHaveLength(1)
    expect(lines(c, c)).toHaveLength(12)
  })
  it('期望值略低於 1（列出所有蓋章組合的精確計算）', () => {
    // 中央免費，其餘 24 格；C(51, 35-k) / C(75, 35) 是「剛好這 k 格被開出」的機率
    const bits = LINES.map(l => l.filter(i => i !== 12).reduce((a, i) => a | (1 << (i > 12 ? i - 1 : i)), 0))
    const prob: number[] = []
    for (let k = 0; k <= 24; k++) {
      let p = 1
      // 先抽中指定的 k 格，再避開其餘 24-k 格
      for (let i = 0; i < k; i++) p *= (BINGO_DRAW - i) / (75 - i)
      for (let i = 0; i < 24 - k; i++) p *= (75 - BINGO_DRAW - i) / (75 - k - i)
      prob.push(p)
    }
    let ev = 0
    let total = 0
    for (let m = 0; m < 1 << 24; m++) {
      let x = m - ((m >> 1) & 0x55555555)
      x = (x & 0x33333333) + ((x >> 2) & 0x33333333)
      const k = (((x + (x >> 4)) & 0x0f0f0f0f) * 0x01010101) >> 24
      let n = 0
      for (let i = 0; i < 12; i++) if ((m & bits[i]) === bits[i]) n++
      total += prob[k]
      if (n) ev += prob[k] * bingoPay(n)
    }
    expect(total).toBeCloseTo(1, 6)
    expect(ev).toBeGreaterThan(0.9)
    expect(ev).toBeLessThan(0.98)
  }, 30_000)
  it('每張卡各自獨立、最多四張，開完依連線入帳', () => {
    const t = openTable(rules, {wallet: 10_000})
    for (let i = 0; i < 4; i++) expect(t.act({a: 'bet', k: 'card', n: 100})).toBeFalsy()
    expect(t.act({a: 'bet', k: 'card', n: 100})).toContain('4')
    const cards = t.view().bets.map((b: any) => b.data)
    t.act({a: 'go'})
    const drawn = t.view().result
    t.wait(BINGO_MS)
    expect(t.wallet).toBe(9600 + cards.reduce((a: number, c: number[]) => a + Math.floor(100 * bingoPay(lines(c, drawn).length) + 1e-6), 0))
  })
})
