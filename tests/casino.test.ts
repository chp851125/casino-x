import {describe, expect, it} from 'vitest'
import {TIMING} from '../src/config/balance'
import {roundGame} from '../src/games/round'
import {openTable} from './table'

/** 最簡單的遊戲：押 win 一定兩倍，押 lose 一定輸。 */
const toy = roundGame<string>({
  id: 'roulette', rules: [], odds: [], revealMs: 1000,
  valid: k => k === 'win' || k === 'lose',
  roll: () => 'x',
  pay: b => (b.key === 'win' ? 2 : 0)
})

describe('共用錢包與下注', () => {
  it('先扣款，開獎動畫結束才入帳', () => {
    const t = openTable(toy, {wallet: 1000})
    expect(t.act({a: 'bet', k: 'win', n: 300})).toBeNull()
    expect(t.wallet).toBe(700)
    t.act({a: 'go'})
    expect(t.view().phase).toBe('reveal')
    t.wait(999)
    expect(t.wallet).toBe(700)
    t.wait(1)
    expect(t.wallet).toBe(1300)
    expect(t.casino.s.players[0].total).toEqual({won: 300, lost: 0})
    expect(t.casino.s.log.at(-1)).toMatchObject({slot: 0, game: 'roulette', stake: 300, net: 300})
  })

  it('同時搶著下注也不會讓錢包變負數', () => {
    const t = openTable(toy, {wallet: 1000, players: 6})
    const results = [0, 1, 2, 3, 4, 5].map(s => t.act({a: 'bet', k: 'lose', n: 400}, s))
    expect(results.filter(r => r === null)).toHaveLength(2)
    expect(t.wallet).toBe(200)
    expect(t.casino.atStake).toBe(800)
  })

  it('不正確的金額一律擋下', () => {
    const t = openTable(toy, {wallet: 1000})
    for (const n of [0, -5, 1.5, NaN, Infinity, '100', null, undefined, 1001, 9]) expect(t.act({a: 'bet', k: 'win', n}), String(n)).toBeTruthy()
    expect(t.act({a: 'bet', k: '亂填', n: 10})).toBeTruthy()
    expect(t.wallet).toBe(1000)
  })

  it('錢包低於最低下注時只能全下；一次全下沒有上限', () => {
    const t = openTable(toy, {wallet: 7})
    expect(t.act({a: 'bet', k: 'win', n: 5})).toContain('只能全下')
    expect(t.act({a: 'bet', k: 'win', n: 7})).toBeNull()
    const rich = openTable(toy, {wallet: 987_654_321})
    expect(rich.act({a: 'bet', k: 'win', n: 987_654_321})).toBeNull()
    expect(rich.wallet).toBe(0)
  })

  it('開獎前可以收回，開獎後不行', () => {
    const t = openTable(toy, {wallet: 1000})
    t.act({a: 'bet', k: 'win', n: 100})
    t.act({a: 'undo'})
    expect(t.wallet).toBe(1000)
    expect(t.casino.s.log).toHaveLength(0)
    t.act({a: 'bet', k: 'lose', n: 100})
    t.act({a: 'go'})
    expect(t.act({a: 'undo'})).toContain('開獎中')
    t.wait(1000)
    expect(t.wallet).toBe(900)
  })

  it('第一筆下注後倒數，時間到自動開獎', () => {
    const t = openTable(toy, {wallet: 1000, players: 2})
    t.act({a: 'bet', k: 'win', n: 100})
    t.wait(TIMING.betMs)
    expect(t.view().phase).toBe('reveal')
  })

  it('同桌還有人沒下注時，按開獎會縮短成 5 秒', () => {
    const t = openTable(toy, {wallet: 1000, players: 2})
    t.act({a: 'bet', k: 'win', n: 100})
    t.act({a: 'go'})
    expect(t.view().phase).toBe('bet')
    t.wait(TIMING.hurryMs)
    expect(t.view().phase).toBe('reveal')
  })

  it('斷線的人已下的注照常開獎，其他人不必等他', () => {
    const t = openTable(toy, {wallet: 1000, players: 2})
    t.act({a: 'bet', k: 'win', n: 100}, 0)
    t.act({a: 'bet', k: 'win', n: 100}, 1)
    t.act({a: 'go'}, 0)
    expect(t.view().phase).toBe('bet')
    t.casino.leave(1)
    expect(t.view().phase).toBe('reveal')
    t.wait(1000)
    expect(t.wallet).toBe(1200)
    expect(t.casino.s.players[1].total.won).toBe(100)
  })

  it('收工時立刻處理完所有未結算的注', () => {
    const t = openTable(toy, {wallet: 1000, players: 2})
    t.act({a: 'bet', k: 'win', n: 100}, 0)
    t.act({a: 'bet', k: 'lose', n: 100}, 1)
    t.casino.settleAll()
    expect(t.casino.atStake).toBe(0)
    expect(t.wallet).toBe(1000)
  })

  it('重押會照上一局再下一次', () => {
    const t = openTable(toy, {wallet: 1000})
    t.act({a: 'bet', k: 'lose', n: 100})
    t.act({a: 'bet', k: 'win', n: 50})
    t.act({a: 'go'})
    t.wait(1000)
    t.act({a: 'again'})
    expect(t.view().bets).toEqual([{slot: 0, key: 'lose', amt: 100}, {slot: 0, key: 'win', amt: 50}])
  })

  it('座位換了人，輸贏重新計算；同一人重連則保留', () => {
    const t = openTable(toy, {wallet: 1000, players: 2})
    t.act({a: 'bet', k: 'win', n: 100}, 1)
    t.casino.settleAll()
    t.casino.leave(1)
    t.casino.join(1, '玩家1', 'c1')
    expect(t.casino.s.players[1].total.won).toBe(100)
    t.casino.leave(1)
    t.casino.join(1, '新人', 'other')
    expect(t.casino.s.players[1].total.won).toBe(0)
  })
})
