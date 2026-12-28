import {describe, expect, it} from 'vitest'
import {DAY_MS, FLOORS, GOALS, goalOf, limitOf, NORMAL_DAYS, START_CHIPS, TICKETS, TIMING} from '../src/config/balance'
import type {Mode} from '../src/core/casino'
import {Casino} from '../src/core/casino'
import {seeded} from '../src/core/rng'
import {roundGame} from '../src/games/round'

const toy = roundGame<string>({
  id: 'roulette', rules: [], odds: [], revealMs: 1000,
  valid: k => /^x\d+$/.test(k),
  roll: () => '',
  pay: b => Number(b.key.slice(1))
})
const limit = () => ({min: 10, max: Infinity, chips: []})
function open(mode: Mode = 'normal', players = 2) {
  let now = 0
  const c = new Casino({games: {roulette: toy}, rng: seeded(1), clock: () => now, limit})
  for (let i = 0; i < players; i++) c.join(i, `玩家${i}`, `c${i}`)
  c.start(mode)
  // 固定目標，調整平衡數值時測試不用跟著改
  c.s.goal = 500
  c.s.wallet = 1000
  return {
    c, s: c.s,
    bet: (slot: number, n: number, x = 0) => c.act(slot, 'roulette', {a: 'bet', k: `x${x}`, n}),
    wait(ms: number) {
      now += ms
      c.tick()
    },
    ready: () => c.s.players.filter(p => p.on).forEach(p => c.toggleReady(p.slot))
  }
}

describe('一天的流程', () => {
  it('開局籌碼 1,000，選模式前不能下注', () => {
    const c = new Casino({games: {roulette: toy}})
    c.join(0, 'a', 'a')
    expect(c.s.phase).toBe('lobby')
    expect(c.act(0, 'roulette', {a: 'bet', k: 'x2', n: 10})).toBeTruthy()
    c.start('normal')
    expect([c.s.wallet, c.s.day, c.s.goal]).toEqual([START_CHIPS, 1, GOALS[0]])
  })

  it('一般模式 5 分鐘到自動收工，未結算的注先處理完', () => {
    const t = open()
    t.wait(DAY_MS - 10)
    t.bet(0, 100, 2)
    t.wait(10)
    expect(t.s.phase).toBe('night')
    expect(t.c.atStake).toBe(0)
    expect(t.s.report).toMatchObject({day: 1, net: 100, before: 1100, goal: 500, met: true})
    expect(t.s.wallet).toBe(1100)
  })

  it('開獎動畫播到一半收工，注還是會結算', () => {
    const t = open()
    t.bet(0, 100, 3)
    t.wait(TIMING.betMs)
    expect(t.c.atStake).toBe(100)
    t.ready()
    expect(t.s.report).toMatchObject({net: 200, before: 1200})
    expect(t.c.atStake).toBe(0)
  })

  it('全員按結束就提早收工，全員按 OK 才進下一天', () => {
    const t = open()
    t.c.toggleReady(0)
    expect(t.s.phase).toBe('day')
    t.c.toggleReady(1)
    expect(t.s.phase).toBe('night')
    t.c.toggleReady(1)
    expect(t.s.phase).toBe('night')
    t.c.toggleReady(0)
    expect([t.s.phase, t.s.day, t.s.goal, t.s.wallet]).toEqual(['day', 2, goalOf(2), 1000])
  })

  it('斷線的人不會卡住大家的準備', () => {
    const t = open()
    t.c.toggleReady(0)
    t.c.leave(1)
    expect(t.s.phase).toBe('night')
  })

  it('沒達標就遊戲結束，錢包不變', () => {
    const t = open()
    t.bet(0, 600)
    t.ready()
    expect(t.s.phase).toBe('over')
    expect(t.s.wallet).toBe(400)
    expect(t.s.report?.met).toBe(false)
    expect(t.c.toggleReady(0)).toBeTruthy()
  })

  it('剛好等於目標也算達標，而且不扣錢', () => {
    const t = open()
    t.bet(0, 500)
    t.ready()
    expect([t.s.phase, t.s.wallet]).toEqual(['night', 500])
  })

  it('籌碼輸光且桌上沒有注，自動收工', () => {
    const t = open()
    t.bet(0, 1000)
    t.wait(TIMING.betMs)
    t.wait(1000)
    expect(t.s.phase).toBe('day')
    t.wait(TIMING.brokeMs)
    expect(t.s.phase).toBe('over')
  })

  it('撐過 12 天過關；無限模式繼續且目標一直提高', () => {
    for (const mode of ['normal', 'endless'] as const) {
      const t = open(mode)
      for (let d = 1; d <= NORMAL_DAYS; d++) {
        t.s.wallet = 1e9
        t.ready()
        if (d < NORMAL_DAYS) t.ready()
      }
      expect(t.s.phase).toBe(mode === 'normal' ? 'won' : 'night')
    }
    for (let d = 1; d < 60; d++) expect(goalOf(d + 1)).toBeGreaterThan(goalOf(d))
  })

  it('每天的目標都高於起始籌碼，籌碼與目標不隨人數變動', () => {
    for (const g of GOALS) expect(g).toBeGreaterThan(START_CHIPS)
    for (const n of [1, 6]) {
      const c = new Casino({games: {roulette: toy}})
      for (let i = 0; i < n; i++) c.join(i, 'a', `c${i}`)
      c.start('normal')
      expect([c.s.wallet, c.s.goal]).toEqual([1000, 1200])
    }
  })

  it('開局後只收原本的人；結束後又能加入', () => {
    const c = new Casino({games: {roulette: toy}})
    c.join(0, 'a', 'a')
    expect(c.admits('b')).toBe(true)
    c.join(1, 'b', 'b')
    c.start('normal')
    c.leave(1)
    expect([c.admits('b'), c.admits('new')]).toEqual([true, false])
    c.toggleReady(0)
    expect(c.s.phase).toBe('over')
    expect(c.admits('new')).toBe(true)
  })

  it('暫停時倒數與開獎停住、不能下注，繼續後時間接著走', () => {
    const t = open()
    t.bet(0, 100, 2)
    t.wait(5000)
    t.c.pause()
    t.wait(DAY_MS * 3)
    expect([t.s.phase, t.c.now, t.c.atStake]).toEqual(['day', 5000, 100])
    expect(t.bet(1, 100)).toContain('暫停')
    expect(t.c.toggleReady(0)).toContain('暫停')
    t.c.pause()
    t.wait(TIMING.betMs - 5001)
    expect(t.c.now).toBe(TIMING.betMs - 1)
    expect(t.s.wallet).toBe(900)
    t.wait(1)
    t.wait(1000)
    expect(t.s.wallet).toBe(1100)
    t.wait(DAY_MS)
    expect(t.s.report?.span).toBe(TIMING.betMs + 1000 + DAY_MS)
    expect(t.c.pause()).toBeTruthy()
  })

  it('暫停時最後一個沒準備的人斷線，繼續後才收工', () => {
    const t = open()
    t.c.toggleReady(0)
    t.c.pause()
    t.c.leave(1)
    expect(t.s.phase).toBe('day')
    t.c.pause()
    expect(t.s.phase).toBe('night')
  })

  it('無限模式達標後隔天才開放樓層，之後輸掉也不會關', () => {
    const t = open('endless')
    t.bet(0, 500, (FLOORS[1].unlock - 500) / 500)
    t.wait(TIMING.betMs)
    t.wait(1000)
    expect([t.s.wallet, t.s.floor, t.s.booked]).toEqual([FLOORS[1].unlock, 1, 2])
    t.bet(0, FLOORS[1].unlock - 600)
    t.wait(TIMING.betMs)
    t.wait(1000)
    t.ready()
    expect([t.s.phase, t.s.floor]).toEqual(['night', 1])
    t.ready()
    expect([t.s.day, t.s.floor]).toEqual([2, 2])
    t.s.goal = 100
    t.ready()
    t.ready()
    expect([t.s.day, t.s.floor]).toEqual([3, 2])
  })

  it('每層樓的下注範圍不同，越往上越大', () => {
    for (let i = 1; i < 3; i++) {
      expect(FLOORS[i].min).toBeGreaterThan(FLOORS[i - 1].min)
      expect(FLOORS[i].max).toBeGreaterThan(FLOORS[i - 1].max)
    }
    for (const f of FLOORS) for (const n of f.chips) expect(n >= f.min && n <= f.max).toBe(true)
    const ids = ['roulette', 'keno', 'baccarat'] as const
    const c = new Casino({games: Object.fromEntries(ids.map(id => [id, {...toy, id}]))})
    c.join(0, 'a', 'a')
    c.start('endless')
    c.s.wallet = 1e6
    const bet = (id: string, n: number) => c.act(0, id, {a: 'bet', k: 'x2', n})
    ids.forEach((id, i) => {
      const {min, max} = FLOORS[i]
      expect(bet(id, min - 1)).toContain('最低')
      expect(bet(id, max + 1)).toContain('最多')
      expect(bet(id, max - min)).toBeNull()
      expect(bet(id, min + 1)).toContain('最多')
      expect(bet(id, min)).toBeNull()
    })
  })

  it('目標每天成長三成多；淨贏 5 倍以上加碼 20%，不到 5 倍沒有', () => {
    for (let d = 1; d < 30; d++) {
      const up = goalOf(d + 1) / goalOf(d)
      expect(up).toBeGreaterThan(1.3)
      expect(up).toBeLessThan(1.4)
    }
    for (const [x, net] of [[5, 400], [6, 500], [2, 100], [0, -100]]) {
      const t = open()
      t.s.goal = 1
      t.bet(0, 100, x)
      t.ready()
      expect(t.s.report?.net).toBe(net + (x === 6 ? 100 : 0))
    }
  })

  it('開場押滿贏一把，一個人還到不了第 1 天的目標', () => {
    expect(START_CHIPS + limitOf(1, goalOf(1)).max).toBeLessThan(goalOf(1))
  })

  it('三樓上限前期固定，後期跟著目標提高，才追得上', () => {
    for (let d = 1; d <= 7; d++) expect(limitOf(3, goalOf(d)).max).toBe(FLOORS[2].max)
    expect(limitOf(3, goalOf(30)).max).toBeGreaterThanOrEqual(goalOf(30) * 0.24)
  })

  it('無限模式不限時', () => {
    const t = open('endless')
    t.wait(DAY_MS * 100)
    expect(t.s.phase).toBe('day')
    expect(t.s.endsAt).toBeNull()
  })

  it('錢包達門檻就解鎖樓層，開了不再關', () => {
    const t = open()
    const need = FLOORS[1].unlock
    t.s.wallet = 500
    t.bet(0, 500, need / 500)
    t.wait(TIMING.betMs)
    t.wait(1000)
    expect([t.s.wallet, t.s.floor]).toEqual([need, 2])
    expect(t.bet(0, 9)).toContain('最低下注')
    t.bet(0, need - 8)
    t.wait(TIMING.betMs)
    t.wait(1000)
    expect([t.s.wallet, t.s.floor]).toEqual([8, 2])
    // 低於最低下注時只能全下
    expect(t.bet(0, 5)).toContain('只能全下')
    expect(t.bet(0, 8)).toBeNull()
  })

  it('結算單列出每人輸贏，錢多時多一張票券', () => {
    const t = open()
    t.bet(0, 300, 5)
    t.bet(1, 200)
    t.ready()
    const r = t.s.report!
    expect(r.rows).toEqual([{slot: 0, name: '玩家0', won: 1200, lost: 0}, {slot: 1, name: '玩家1', won: 0, lost: 200}])
    expect(r.net).toBe(1000)
    expect(r.tickets).toBe(TICKETS.base + 1)
  })

  it('結束後可以同房重開，資料重新計算', () => {
    const t = open()
    t.bet(0, 900)
    t.ready()
    expect(t.c.start('endless')).toBeNull()
    expect(t.c.start('normal')).toBeTruthy()
    expect([t.s.phase, t.s.mode, t.s.day, t.s.wallet]).toEqual(['day', 'endless', 1, START_CHIPS])
    expect(t.s.players[0].total).toEqual({won: 0, lost: 0})
  })
})
