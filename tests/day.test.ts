import {describe, expect, it} from 'vitest'
import {DAY_MS, FLOORS, GOALS, goalOf, NORMAL_DAYS, startChips, crewScale, TICKETS, TIMING} from '../src/config/balance'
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
function open(mode: Mode = 'normal', players = 2) {
  let now = 0
  const c = new Casino({games: {roulette: toy}, rng: seeded(1), clock: () => now})
  for (let i = 0; i < players; i++) c.join(i, `玩家${i}`, `c${i}`)
  c.start(mode)
  // 固定目標，調整平衡數值時測試不用跟著改
  c.s.goal = 500
  c.s.wallet = 1000
  c.s.minBet = 10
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
  it('開局籌碼依人數、最低下注 50，選模式前不能下注', () => {
    const c = new Casino({games: {roulette: toy}})
    c.join(0, 'a', 'a')
    expect(c.s.phase).toBe('lobby')
    expect(c.act(0, 'roulette', {a: 'bet', k: 'x2', n: 10})).toBeTruthy()
    c.start('normal')
    expect([c.s.wallet, c.s.minBet, c.s.day, c.s.goal]).toEqual([startChips(1), 50, 1, GOALS[0]])
  })

  it('一般模式 5 分鐘到自動收工，未結算的注先處理完', () => {
    const t = open()
    t.wait(DAY_MS - 10)
    t.bet(0, 100, 2)
    t.wait(10)
    expect(t.s.phase).toBe('night')
    expect(t.c.atStake).toBe(0)
    expect(t.s.report).toMatchObject({day: 1, net: 100, before: 1100, goal: 500, met: true, left: 600})
    expect(t.s.wallet).toBe(600)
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
    expect([t.s.phase, t.s.day, t.s.goal, t.s.wallet]).toEqual(['day', 2, goalOf(2, 2), 500])
  })

  it('斷線的人不會卡住大家的準備', () => {
    const t = open()
    t.c.toggleReady(0)
    t.c.leave(1)
    expect(t.s.phase).toBe('night')
  })

  it('不夠還就遊戲結束，不會扣成負數', () => {
    const t = open()
    t.bet(0, 600)
    t.ready()
    expect(t.s.phase).toBe('over')
    expect(t.s.wallet).toBe(400)
    expect(t.s.report?.met).toBe(false)
    expect(t.c.toggleReady(0)).toBeTruthy()
  })

  it('剛好等於目標也算達標', () => {
    const t = open()
    t.bet(0, 500)
    t.ready()
    expect([t.s.phase, t.s.wallet]).toEqual(['night', 0])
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

  it('人越多，籌碼、目標與門檻越高，但目標漲得比籌碼慢', () => {
    for (let n = 1; n < 6; n++) {
      expect(startChips(n + 1)).toBeGreaterThan(startChips(n))
      expect(goalOf(3, n + 1)).toBeGreaterThan(goalOf(3, n))
      expect(goalOf(3, n + 1) / goalOf(3)).toBeLessThan(crewScale(n + 1))
    }
    expect(startChips(1)).toBeGreaterThanOrEqual(FLOORS[0].min * 30)
  })

  it('中途加入的人隔天帶籌碼進來，離開再加入不會重複領；人少了目標跟著降', () => {
    const t = open('endless', 1)
    t.c.join(1, '新人', 'new')
    t.ready()
    expect(t.s.crew).toBe(1)
    const before = t.s.wallet
    t.ready()
    const got = t.s.wallet - before
    expect(got).toBeGreaterThan(0)
    expect([t.s.crew, t.s.goal]).toEqual([2, goalOf(2, 2)])
    t.s.wallet = 1e6
    t.c.leave(1)
    t.ready()
    t.ready()
    expect([t.s.crew, t.s.goal]).toEqual([1, goalOf(3)])
    t.c.join(1, '新人', 'new')
    t.ready()
    const again = t.s.wallet
    t.ready()
    expect(t.s.wallet).toBe(again)
  })

  it('無限模式不限時', () => {
    const t = open('endless')
    t.wait(DAY_MS * 100)
    expect(t.s.phase).toBe('day')
    expect(t.s.endsAt).toBeNull()
  })

  it('錢包達門檻就解鎖樓層，最低下注只升不降', () => {
    const t = open()
    const need = FLOORS[1].unlock * crewScale(2)
    t.s.wallet = 500
    t.bet(0, 500, need / 500)
    t.wait(TIMING.betMs)
    t.wait(1000)
    expect([t.s.wallet, t.s.floor, t.s.minBet]).toEqual([need, 2, FLOORS[1].min])
    expect(t.bet(0, 50)).toContain('最低下注')
    t.bet(0, need - 50)
    t.wait(TIMING.betMs)
    t.wait(1000)
    expect([t.s.wallet, t.s.floor, t.s.minBet]).toEqual([50, 2, FLOORS[1].min])
    // 低於最低下注時只能全下
    expect(t.bet(0, 40)).toContain('只能全下')
    expect(t.bet(0, 50)).toBeNull()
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
    expect([t.s.phase, t.s.mode, t.s.day, t.s.wallet]).toEqual(['day', 'endless', 1, startChips(2)])
    expect(t.s.players[0].total).toEqual({won: 0, lost: 0})
  })
})
