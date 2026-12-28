import {afterEach, beforeEach, expect, it, vi} from 'vitest'
import {Client, type ClientEvents} from '../src/game/client'
import {FakeNet} from './fakeNet'

let net: FakeNet
beforeEach(() => {
  vi.useFakeTimers()
  net = new FakeNet()
})
afterEach(() => vi.useRealTimers())
const settle = () => vi.advanceTimersByTimeAsync(5)

function open(isHost: boolean, cid: string) {
  const errors: string[] = []
  const moves: number[][] = []
  const events: ClientEvents = {
    onState: () => {}, onRoster: () => {}, onShared: () => {}, onEmote: () => {}, onStranger: () => {},
    onError: e => errors.push(e),
    onMove: (...a) => moves.push(a)
  }
  return {c: new Client(isHost, {roomId: 'R', password: 'pw'}, cid, cid, net.connect, events), errors, moves}
}

it('加入者拿到共用錢包，座位與位置同步', async () => {
  const host = open(true, 'h')
  await settle()
  const a = open(false, 'a')
  await settle()
  expect(a.c.shared?.wallet).toBe(host.c.shared?.wallet)
  expect(a.c.shared?.players.map(p => p.name)).toEqual(['h', 'a'])
  a.c.move(12.4, 30)
  await settle()
  expect(host.moves).toEqual([[1, 12, 30]])
})

it('加入者只能送請求，錯誤會回覆給本人', async () => {
  const host = open(true, 'h')
  await settle()
  const a = open(false, 'a')
  await settle()
  a.c.act('不存在' as never, {a: 'bet'})
  await settle()
  expect(a.errors).toHaveLength(1)
  expect(host.errors).toHaveLength(0)
})

it('有人離線時共用狀態會標示', async () => {
  const host = open(true, 'h')
  await settle()
  const a = open(false, 'a')
  await settle()
  a.c.leave()
  await settle()
  expect(host.c.shared?.players.find(p => p.slot === 1)?.on).toBe(false)
})
