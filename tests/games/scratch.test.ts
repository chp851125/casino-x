import {describe, expect, it} from 'vitest'
import {SCRATCH_MS, TICKETS} from '../../src/config/odds/scratch'
import {seeded} from '../../src/core/rng'
import rules, {layout} from '../../src/games/scratch/rules'
import {expected, openTable} from '../table'

/** 只看票面，照規則讀出獎金倍率 */
function read(id: string, {cells, print}: {cells: string[]; print: string[]}): number[] {
  if (id === 'match') return [...new Set(cells)].filter(c => cells.filter(x => x === c).length >= 3).map(c => Number(c.slice(1)))
  if (id === 'lucky') return cells.slice(2).filter(c => cells.slice(0, 2).includes(c.split('|')[0])).map(c => Number(c.split('×')[1]))
  return print.filter((_, i) => cells.slice(i * 3, i * 3 + 3).every(c => c === '金')).map(c => Number(c.slice(1)))
}

describe('刮刮樂', () => {
  it('至少三種票面，期望值都略低於 1', () => {
    expect(TICKETS.length).toBeGreaterThanOrEqual(3)
    for (const t of TICKETS) {
      const ev = expected(t.prizes, m => m)
      expect(ev, t.name).toBeGreaterThan(0.88)
      expect(ev, t.name).toBeLessThan(0.98)
    }
  })
  it('票面內容一定和獎金一致', () => {
    const rng = seeded(4)
    for (const t of TICKETS)
      for (const [mult] of t.prizes)
        for (let i = 0; i < 200; i++) expect(read(t.id, layout(rng, t, mult)), `${t.name} ×${mult}`).toEqual(mult ? [mult] : [])
  })
  it('刮完才入帳，沒刮完不能再買；逾時與斷線自動兌獎', () => {
    const t = openTable(rules, {wallet: 1000})
    t.act({a: 'buy', k: 0, n: 100})
    expect(t.wallet).toBe(900)
    expect(t.act({a: 'buy', k: 1, n: 100})).toContain('先把')
    t.act({a: 'done'})
    const after = 900 + 100 * t.view().p[0].mult
    expect(t.wallet).toBe(after)
    t.act({a: 'done'})
    expect(t.wallet).toBe(after)
    t.act({a: 'buy', k: 1, n: 100})
    t.wait(SCRATCH_MS)
    expect(t.view().p[0].done).toBe(true)
    t.act({a: 'buy', k: 2, n: 100})
    t.casino.leave(0)
    expect(t.casino.atStake).toBe(0)
  })
})
