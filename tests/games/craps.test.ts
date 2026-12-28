import {describe, expect, it} from 'vitest'
import {seeded} from '../../src/core/rng'
import rules, {resolve, ROLL_MS} from '../../src/games/craps/rules'
import {openTable} from '../table'

const ROLLS: [number, number][] = Array.from({length: 36}, (_, i) => [1 + (i % 6), 1 + Math.floor(i / 6)])
/** 一注從下注到分出勝負的期望值，用條件機率直接算 */
function ev(key: string, at: number | null = null): number {
  let sum = 0
  let done = 0
  const next: number[] = []
  for (const [a, b] of ROLLS) {
    const m = resolve(key, a, b, at)
    if (m !== null) {
      sum += m
      done++
    } else next.push(a + b)
  }
  const line = ['pass', 'dont', 'come', 'dcome'].includes(key) && at === null
  return line ? (sum + next.reduce((x, t) => x + ev(key, t), 0)) / 36 : sum / done
}
/** 依序擲出指定的骰子；開桌時會先用掉幾個亂數，所以開好桌才排 */
function loaded(...dice: number[]) {
  const queue: number[] = []
  const t = openTable(rules, {wallet: 1000, rng: {next: () => (queue.length ? (queue.shift()! - 1) / 6 + 0.01 : 0.5)}})
  queue.push(...dice)
  return t
}

describe('花旗骰', () => {
  it('各注區期望值符合常見賭場、都低於 1', () => {
    expect(ev('pass')).toBeCloseTo(0.9859, 3)
    expect(ev('dont')).toBeCloseTo(0.9864, 3)
    expect(ev('come')).toBeCloseTo(ev('pass'))
    expect(ev('field')).toBeCloseTo(0.9722, 3)
    expect([4, 5, 6, 8, 9, 10].map(n => ev(`p${n}`)).every(x => x > 0.93 && x < 0.99)).toBe(true)
    for (const k of ['any7', 'craps', 'yo', 'h4', 'h6', 'h8', 'h10']) {
      expect(ev(k), k).toBeGreaterThan(0.83)
      expect(ev(k), k).toBeLessThan(0.92)
    }
  })
  const roll = (t: ReturnType<typeof openTable>) => {
    t.act({a: 'go'})
    t.wait(ROLL_MS)
  }
  it('Pass：建立點之後注留在檯面，擲到點就贏', () => {
    const t = loaded(2, 4, 1, 2, 3, 3)
    t.act({a: 'bet', k: 'pass', n: 100})
    roll(t)
    expect(t.view().point).toBe(6)
    expect(t.wallet).toBe(900)
    expect(t.act({a: 'undo'})).toContain('不能收回')
    expect(t.act({a: 'bet', k: 'pass', n: 100})).toContain('Come')
    roll(t)
    expect(t.view().bets).toHaveLength(1)
    roll(t)
    expect(t.view().point).toBeNull()
    expect(t.wallet).toBe(1100)
  })
  it('Come 走到自己的點；7 點時 Pass、Come 一起輸', () => {
    const t = loaded(2, 2, 4, 5, 3, 4)
    expect(t.act({a: 'bet', k: 'come', n: 100})).toContain('Pass')
    t.act({a: 'bet', k: 'pass', n: 100})
    roll(t)
    t.act({a: 'bet', k: 'come', n: 100})
    t.act({a: 'bet', k: 'p8', n: 60})
    roll(t)
    expect(t.view().bets.find((b: any) => b.key === 'come').at).toBe(9)
    t.act({a: 'undo'})
    expect(t.wallet).toBe(800)
    roll(t)
    expect(t.view().bets).toHaveLength(0)
    expect(t.wallet).toBe(800)
  })
  it('沒人按也會自動擲；收工時全部擲到有結果', () => {
    for (let seed = 1; seed < 25; seed++) {
      const t = openTable(rules, {players: 2, rng: seeded(seed)})
      for (const k of ['pass', 'p6', 'h8', 'field']) t.act({a: 'bet', k, n: 100}, 0)
      t.act({a: 'bet', k: 'dont', n: 100}, 1)
      t.wait(20_000)
      expect(t.view().phase).toBe('reveal')
      if (seed % 2) t.wait(ROLL_MS)
      t.casino.settleAll()
      expect(t.casino.atStake).toBe(0)
      expect(t.view().bets).toHaveLength(0)
    }
  })
})
