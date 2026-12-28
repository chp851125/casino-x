import {describe, expect, it} from 'vitest'
import {POCKETS} from '../../src/config/odds/pachinko'
import {int, seeded} from '../../src/core/rng'
import {MAX_BALLS} from '../../src/games/balls'
import {BH, BW, launch} from '../../src/games/pachinko/physics'
import rules from '../../src/games/pachinko/rules'
import {openTable} from '../table'

describe('柏青哥', () => {
  it('同樣的力道與種子軌跡完全相同，球不會卡住也不會出界', () => {
    for (let i = 1; i < 300; i++) {
      const f = launch(i % 101, i * 7717)
      expect(launch(i % 101, i * 7717)).toEqual(f)
      expect(f.path.length / 2 / 60).toBeLessThan(11)
      for (let k = 0; k < f.path.length; k += 2) expect(f.path[k] >= 0 && f.path[k] <= BW).toBe(true)
      if (f.pocket < 0) expect(f.path.at(-1)).toBe(BH)
    }
  })
  it('最好的力道期望值仍略低於 1，而且力道真的有差', () => {
    const rng = seeded(6)
    const ev = Array.from({length: 11}, (_, i) => {
      let back = 0
      for (let k = 0; k < 1500; k++) {
        const {pocket} = launch(i * 10, 1 + int(rng, 2147483645))
        back += pocket < 0 ? 0 : POCKETS[pocket].pays
      }
      return back / 1500
    })
    expect(Math.max(...ev)).toBeGreaterThan(0.88)
    expect(Math.max(...ev)).toBeLessThan(1)
    expect(Math.max(...ev) - Math.min(...ev)).toBeGreaterThan(0.15)
  }, 30_000)
  it('連續發射、球數上限、落地入帳、收工結清', () => {
    const t = openTable(rules, {wallet: 100_000})
    for (let i = 0; i < MAX_BALLS; i++) expect(t.act({a: 'shoot', p: 50, n: 100})).toBeFalsy()
    expect(t.act({a: 'shoot', p: 50, n: 100})).toContain('最多')
    expect(t.act({a: 'shoot', p: 101, n: 100})).toContain('力道')
    expect(t.view().p[0].balls[0].pocket).toBeUndefined()
    expect(t.wallet).toBe(99_000)
    t.wait(13_000)
    const back = t.view().p[0].hist.reduce((a: number, m: number) => a + Math.round(m * 100), 0)
    expect(t.wallet).toBe(99_000 + back)
    t.act({a: 'shoot', p: 50, n: 100})
    t.casino.settleAll()
    expect(t.casino.atStake).toBe(0)
  })
})
