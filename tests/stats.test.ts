import {describe, expect, it} from 'vitest'
import {Casino} from '../src/core/casino'
import {seeded} from '../src/core/rng'
import {Meter, netOf, newStat} from '../src/core/stats'
import {titlesOf} from '../src/core/titles'
import {roundGame} from '../src/games/round'
import {ticks, valueAt} from '../src/ui/stats'

const toy = roundGame<string>({
  id: 'roulette', rules: [], odds: [], revealMs: 1000,
  valid: k => /^x\d+$/.test(k),
  roll: () => '',
  pay: b => Number(b.key.slice(1))
})
function open(players = 2) {
  let now = 5000
  const c = new Casino({games: {roulette: toy}, rng: seeded(1), clock: () => now})
  for (let i = 0; i < players; i++) c.join(i, `玩家${i}`, `c${i}`)
  c.start('endless')
  c.s.goal = 1
  return {
    c,
    bet: (slot: number, n: number, x: number) => expect(c.act(slot, 'roulette', {a: 'bet', k: `x${x}`, n})).toBeNull(),
    wait: (ms: number) => ((now += ms), c.tick()),
    end: () => c.s.players.filter(p => p.on).forEach(p => c.toggleReady(p.slot))
  }
}

describe('結算統計', () => {
  it('今天與累計分開算，換日後今天歸零', () => {
    const t = open()
    t.bet(0, 100, 3)
    t.bet(1, 200, 0)
    t.wait(30_000)
    t.end()
    let [a, b] = t.c.s.report!.stats
    expect(a.today).toMatchObject({won: 200, lost: 0, bets: 1, wins: 1, best: 200, staked: 100, games: {roulette: 1}})
    expect(b.today).toMatchObject({won: 0, lost: 200, worst: 200, slump: 1})
    expect(t.c.s.report!.span).toBe(30_000)
    t.end()
    t.bet(0, 100, 0)
    t.end()
    ;[a, b] = t.c.s.report!.stats
    expect(netOf(a.today)).toBe(-100)
    expect(a.days).toEqual([[1, 200], [2, 100]])
    expect(b.days).toEqual([[1, -200], [2, -200]])
    expect(b.trail).toEqual([])
  })

  it('走勢落在今天的時間內，最後一點等於淨額', () => {
    const t = open(1)
    t.bet(0, 50, 2)
    t.end()
    const r = t.c.s.report!
    expect(r.stats[0].trail).toEqual([[0, 50]])
    expect(r.stats[0].trail.every(p => p[0] <= r.span)).toBe(true)
  })

  it('離開的人累計仍保留，重開後清空', () => {
    const t = open()
    t.bet(1, 100, 0)
    t.wait(30_000)
    t.wait(1000)
    t.c.leave(1)
    t.c.join(1, '新人', 'other')
    t.end()
    expect(t.c.s.report!.stats.map(p => [p.name, netOf(p.total)])).toEqual([['玩家1', -100], ['玩家0', 0], ['新人', 0]])
    t.c.s.phase = 'over'
    t.c.start('endless')
    t.c.s.goal = 1
    t.end()
    expect(t.c.s.report!.stats.every(p => p.total.bets === 0)).toBe(true)
  })

  it('點太多時縮減，但保留最後一點', () => {
    const m = new Meter()
    for (let i = 1; i <= 1000; i++) m.money(1, i)
    expect(m.trail.length).toBeLessThanOrEqual(120)
    expect(m.trail.at(-1)).toEqual([1000, 1000])
  })
})

describe('稱號', () => {
  it('每人一個、不重複，沒下注的是圍觀群眾', () => {
    const s = (o: object) => ({...newStat(), bets: 5, staked: 50, games: {slots: 5}, ...o})
    const names = titlesOf([s({won: 500}), s({lost: 300}), s({won: 10, allIns: 2}), newStat(), s({}), s({})]).map(t => t.name)
    expect(names.slice(0, 5)).toEqual(['賭神', '散財童子', '梭哈戰神', '圍觀群眾', '一桌到底'])
    expect(new Set(names).size).toBe(6)
  })
  it('全隊都輸時沒有賭神', () => {
    const lose = (lost: number) => ({...newStat(), bets: 1, lost, staked: lost})
    expect(titlesOf([lose(10), lose(90)]).map(t => t.name)).toEqual(['豪氣干雲', '散財童子'])
  })
})

it('刻度包含 0 並涵蓋範圍；查值取最近的前一點', () => {
  for (const [a, b] of [[0, 0], [-37, 912], [-5000, 0], [0, 3e9]]) {
    const t = ticks(a, b)
    expect(t).toContain(0)
    expect(t[0]).toBeLessThanOrEqual(a)
    expect(t.at(-1)).toBeGreaterThanOrEqual(b)
    expect(t.length).toBeLessThan(9)
  }
  expect([valueAt([[0, 0], [5, 9]], 4), valueAt([[0, 0], [5, 9]], 6)]).toEqual([0, 9])
})
