import {describe, expect, it} from 'vitest'
import {DAY_MS, goalOf, TIMING} from '../src/config/balance'
import {CHALLENGES} from '../src/config/challenges'
import {chipPrice, FX, itemInfo, ITEMS, type ItemId} from '../src/config/items'
import {Casino} from '../src/core/casino'
import {applyItems, type Bag, type Outcome} from '../src/core/items'
import {seeded} from '../src/core/rng'
import {roundGame} from '../src/games/round'

const win: Outcome = {stake: 100, net: 100, kind: 'machine', allIn: false, wins: 0, losses: 0, mates: false, first: false, goal: 1e6}
const lose: Outcome = {...win, net: -100}
const fire = (id: ItemId, o: Outcome, uses = 2) => {
  const bag: Bag = {[id]: uses}
  const [e] = applyItems(bag, o)
  return [e?.amount ?? 0, bag[id] ?? 0]
}

describe('道具效果', () => {
  it('至少 15 個道具，每個都有兩種價格與說明', () => {
    expect(ITEMS.length).toBeGreaterThanOrEqual(15)
    expect(new Set(ITEMS.map(i => i.name)).size).toBe(ITEMS.length)
    for (const i of ITEMS) {
      expect(i.tickets).toBeGreaterThan(0)
      expect(chipPrice(i, 500)).toBeGreaterThan(0)
      expect(i.uses).toBeLessThanOrEqual(i.max)
      expect(i.desc.length).toBeGreaterThan(8)
    }
  })
  it('贏錢加成：符合條件才生效並扣一次', () => {
    expect(fire('cat', win)).toEqual([15, 1])
    expect(fire('cat', lose)).toEqual([0, 2])
    expect(fire('scarf', win)).toEqual([50, 1])
    expect(fire('streak', {...win, wins: 1})).toEqual([0, 2])
    expect(fire('streak', {...win, wins: 2})).toEqual([20, 1])
    expect(fire('comeback', {...win, losses: 2})).toEqual([0, 2])
    expect(fire('comeback', {...win, losses: 3})).toEqual([40, 1])
    expect(fire('team', win)).toEqual([0, 2])
    expect(fire('team', {...win, mates: true})).toEqual([10, 1])
    expect(fire('dice', win)).toEqual([0, 2])
    expect(fire('dice', {...win, kind: 'dice'})).toEqual([20, 1])
    expect(fire('glove', {...win, kind: 'card'})).toEqual([20, 1])
    expect(fire('oil', win)).toEqual([20, 1])
  })
  it('輸錢減免：符合條件才生效並扣一次', () => {
    expect(fire('cushion', lose)).toEqual([20, 1])
    expect(fire('cushion', win)).toEqual([0, 2])
    expect(fire('allin', lose)).toEqual([0, 2])
    expect(fire('allin', {...lose, allIn: true})).toEqual([25, 1])
    expect(fire('small', {...lose, goal: 1900})).toEqual([0, 2])
    expect(fire('small', {...lose, goal: 2000})).toEqual([35, 1])
    expect(fire('taster', lose)).toEqual([0, 2])
    expect(fire('taster', {...lose, first: true})).toEqual([50, 1])
  })
  it('退還類不疊加，只用最划算的；加成類可以疊加', () => {
    const bag: Bag = {cushion: 1, taster: 1, allin: 1}
    expect(applyItems(bag, {...lose, first: true, allIn: true})).toEqual([{id: 'taster', amount: 50}])
    expect(bag).toEqual({cushion: 1, allin: 1})
    expect(applyItems({cat: 1, scarf: 1}, win).reduce((a, e) => a + e.amount, 0)).toBe(65)
  })
  it('每注加減有上限；平手不消耗', () => {
    expect(fire('scarf', {...win, net: 1e9, goal: 1000})[0]).toBe(1000 * FX.cap)
    expect(fire('cushion', {...win, net: 0})).toEqual([0, 2])
  })
  it('任何單一退還都不會讓輸錢變賺錢', () => {
    for (const r of [FX.cushion, FX.allin, FX.small, FX.taster]) expect(r).toBeLessThan(1)
  })
})

const toy = roundGame<string>({id: 'roulette', rules: [], odds: [], revealMs: 0, valid: k => /^x\d+$/.test(k), roll: () => '', pay: b => Number(b.key.slice(1))})
function open(mode = 'normal', players = 2) {
  let now = 0
  const c = new Casino({games: {roulette: toy}, rng: seeded(3), clock: () => now, limit: () => ({min: 10, max: Infinity, chips: []})})
  for (let i = 0; i < players; i++) c.join(i, `玩家${i}`, `c${i}`)
  c.start(mode)
  // 固定目標，調整平衡數值時測試不用跟著改
  c.s.goal = 500
  c.s.wallet = 1000
  c.s.challenges = []
  const wait = (ms: number) => {
    now += ms
    c.tick()
  }
  return {
    c, s: c.s, wait,
    round(slot: number, n: number, x: number) {
      expect(c.act(slot, 'roulette', {a: 'bet', k: `x${x}`, n})).toBeNull()
      wait(TIMING.betMs)
      wait(0)
    },
    ready: () => c.s.players.forEach(p => c.toggleReady(p.slot))
  }
}

describe('商店與使用道具', () => {
  it('結算後才能買，票券與籌碼都能付，不夠就擋下', () => {
    const t = open()
    expect(t.c.buy(0, 'cat', 'tickets')).toBeTruthy()
    t.ready()
    t.s.tickets = 2
    expect(t.c.buy(1, 'cat', 'tickets')).toBeNull()
    expect([t.s.tickets, t.s.bag.cat]).toEqual([0, 5])
    expect(t.c.buy(1, 'cat', 'tickets')).toContain('票券不夠')
    const price = chipPrice(itemInfo('scarf'), goalOf(2))
    const before = t.s.wallet
    expect(t.c.buy(0, 'scarf', 'chips')).toBeNull()
    expect(t.s.wallet).toBe(before - price)
    t.s.wallet = 0
    expect(t.c.buy(0, 'scarf', 'chips')).toContain('籌碼不夠')
    expect(t.c.buy(0, '不存在', 'chips')).toBeTruthy()
  })
  it('超過持有上限不能買；無限模式不賣沙漏', () => {
    const t = open('endless')
    t.ready()
    t.s.tickets = 99
    expect(t.c.buy(0, 'deposit', 'tickets')).toBeNull()
    expect(t.c.buy(0, 'deposit', 'tickets')).toContain('最多')
    expect(t.c.buy(0, 'hourglass', 'tickets')).toBeTruthy()
  })
  it('後悔藥退回自己最後輸的一注，同一注不能退兩次', () => {
    const t = open()
    t.s.bag = {regret: 2}
    expect(t.c.use(0, 'regret')).toContain('沒有輸掉')
    t.round(0, 100, 0)
    expect(t.c.use(1, 'regret')).toContain('沒有輸掉')
    expect(t.c.use(0, 'regret')).toBeNull()
    expect(t.s.wallet).toBe(1000)
    expect(t.s.players[0].today).toEqual({won: 100, lost: 100})
    expect(t.c.use(0, 'regret')).toBeTruthy()
    expect(t.s.bag.regret).toBe(1)
  })
  it('沙漏延長 60 秒，折價券與分期付款改變目標', () => {
    const t = open()
    t.s.bag = {hourglass: 1, coupon: 1, installment: 1}
    t.c.use(0, 'hourglass')
    expect(t.s.endsAt).toBe(DAY_MS + 60_000)
    t.c.use(0, 'coupon')
    const cut = goalOf(1)
    expect(t.s.goal).toBe(500 - cut * FX.coupon)
    t.c.use(0, 'installment')
    expect(t.s.goal).toBe(500 - cut * (FX.coupon + FX.installment))
    expect(t.s.bag).toEqual({})
    t.ready()
    t.ready()
    expect(t.s.goal).toBe(goalOf(2) + cut * FX.installment)
  })
  it('定存單隔天入帳，票夾多拿票券', () => {
    const t = open()
    t.s.bag = {clip: 2}
    t.ready()
    expect(t.s.report?.tickets).toBe(3)
    t.s.bag.deposit = 1
    const before = t.s.wallet
    t.ready()
    expect(t.s.wallet).toBe(before + Math.floor(goalOf(2) * FX.deposit))
    expect(t.s.bag).toEqual({clip: 1})
  })
  it('保底護符在輸光時補回一次', () => {
    const t = open()
    t.s.bag = {amulet: 1}
    t.round(0, 1000, 0)
    t.wait(100)
    expect([t.s.wallet, t.s.phase]).toEqual([500 * FX.amulet, 'day'])
  })
  it('收工結算才輸光時，保底護符也會補，但只補一部分，不會直接達標', () => {
    const t = open()
    t.s.goal = 100
    t.s.bag = {amulet: 1}
    t.c.act(0, 'roulette', {a: 'bet', k: 'x0', n: 1000})
    t.ready()
    expect([t.s.phase, t.s.wallet]).toEqual(['over', 100 * FX.amulet])
  })
  it('用籌碼買道具時，錢包至少留一次最低下注', () => {
    const t = open()
    t.ready()
    const price = chipPrice(itemInfo('scarf'), goalOf(2))
    t.s.wallet = price + 9
    expect(t.c.buy(0, 'scarf', 'chips')).toContain('至少要留')
    t.s.wallet = price + 10
    expect(t.c.buy(0, 'scarf', 'chips')).toBeNull()
  })
  it('下注再收回不能刷挑戰，開獎後才算', () => {
    const t = open()
    t.s.challenges = [{id: 'volume', have: 0, need: 2, done: false}, {id: 'games', have: 0, need: 4, done: false}]
    for (let i = 0; i < 5; i++) {
      t.c.act(0, 'roulette', {a: 'bet', k: 'x0', n: 500})
      t.c.act(0, 'roulette', {a: 'undo'})
    }
    expect([t.s.wallet, t.s.challenges[0].have, t.s.challenges[1].have]).toEqual([1000, 0, 0])
    t.round(0, 100, 0)
    expect([t.s.challenges[0].have, t.s.challenges[1].have]).toEqual([0.2, 1])
  })
  it('全下輸掉時保險箱生效，紀錄看得到道具', () => {
    const t = open()
    t.s.bag = {allin: 1}
    t.round(0, 1000, 0)
    expect(t.s.wallet).toBe(250)
    expect(t.s.log.findLast(e => e.net !== undefined)).toMatchObject({net: -750, bonus: '押滿保險箱 +250'})
  })
})

describe('小挑戰', () => {
  it('每天 3 個；一個人玩時不會抽到要隊友的', () => {
    for (let i = 0; i < 20; i++) {
      const c = new Casino({games: {}, rng: seeded(i)})
      c.join(0, 'a', 'a')
      c.start('normal')
      expect(c.s.challenges).toHaveLength(3)
      for (const q of c.s.challenges) expect(CHALLENGES.find(x => x.id === q.id)!.players).toBeUndefined()
    }
  })
  it('完成拿票券，加倍券讓獎勵變兩倍，不會重複領', () => {
    const t = open()
    t.s.challenges = [{id: 'wins', have: 0, need: 2, done: false}, {id: 'underdog', have: 0, need: 1, done: false}]
    t.s.bag = {double: 1}
    t.round(0, 10, 7)
    expect([t.s.tickets, t.s.challenges[1].done]).toEqual([2, true])
    t.round(0, 10, 7)
    t.round(0, 10, 7)
    expect(t.s.tickets).toBe(3)
  })
  it('全員都贏過才算「每位隊友」', () => {
    const t = open()
    t.s.challenges = [{id: 'everyone', have: 0, need: 1, done: false}]
    t.round(0, 10, 2)
    expect(t.s.challenges[0].done).toBe(false)
    t.round(1, 10, 2)
    expect(t.s.challenges[0].done).toBe(true)
  })
})
