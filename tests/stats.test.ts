import {describe, expect, it} from 'vitest'
import {Casino} from '../src/core/casino'
import {int, pick, seeded} from '../src/core/rng'
import {Meter, netOf, newStat} from '../src/core/stats'
import {GAMES} from '../src/config/games'
import {TITLE_COUNT, titlesOf} from '../src/core/titles'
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
  const c = new Casino({games: {roulette: toy}, rng: seeded(1), clock: () => now, limit: () => ({min: 10, max: Infinity, chips: []})})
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
  const s = (o: object = {}) => ({...newStat(), bets: 5, staked: 50, games: {slots: 5}, ...o})
  it('賭神與散財童子一定先發，沒下注的另有稱號', () => {
    const got = titlesOf([s({won: 500}), s({lost: 300}), newStat(), newStat()])
    expect(got.slice(0, 2).map(t => t.name)).toEqual(['賭神', '散財童子'])
    expect(got.slice(2).every(t => t.why.includes('沒下'))).toBe(true)
    expect(got[2].name).not.toBe(got[3].name)
  })
  it('全隊都輸時沒有賭神', () => {
    const lose = (lost: number) => ({...newStat(), bets: 1, lost, staked: lost})
    const names = titlesOf([lose(10), lose(90)]).map(t => t.name)
    expect(names[1]).toBe('散財童子')
    expect(names).not.toContain('賭神')
  })
  it('最高、最低點與同桌都有記錄，倒贏的人會拿到相應稱號', () => {
    const m = new Meter()
    for (const net of [-100, -100, 500]) {
      m.money(net, 0)
      m.bet('slots', 100, net, net, false, true)
    }
    expect(m.today).toMatchObject({low: -200, high: 300, mates: 3, ties: 0})
    expect(titlesOf([s({won: 1e6}), m.today]).every(t => t.name && t.why)).toBe(true)
  })
  it('六人隨機玩很多天：不重複、說明完整、同一份統計結果固定，而且出現過很多種', () => {
    const rng = seeded(9)
    const seen = new Set<string>()
    for (let d = 0; d < 400; d++) {
      const team = Array.from({length: 6}, () => {
        const m = new Meter()
        const fav = pick(rng, GAMES).id
        const loyal = rng.next()
        for (let i = int(rng, 40); i > 0; i--) {
          const stake = 10 * (1 + int(rng, 30))
          const net = rng.next() < 0.45 ? stake * pick(rng, [1, 1, 1, 9]) : rng.next() < 0.1 ? 0 : -stake
          m.money(net, 0)
          m.bet(rng.next() < loyal ? fav : pick(rng, GAMES).id, stake, net, net, rng.next() < 0.01, rng.next() < loyal)
        }
        return m.today
      })
      const got = titlesOf(team)
      expect(new Set(got.map(t => t.name)).size).toBe(6)
      expect(got.some(t => /NaN|undefined|Infinity/.test(t.name + t.why))).toBe(false)
      expect(titlesOf(structuredClone(team))).toEqual(got)
      got.forEach(t => seen.add(t.name))
    }
    expect(TITLE_COUNT).toBeGreaterThanOrEqual(60)
    expect(seen.size).toBeGreaterThan(50)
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
