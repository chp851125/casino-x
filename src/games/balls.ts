import {times} from '../core/money'
import type {Ctx} from './types'

/** 還在盤面上的一顆球 */
export interface Ball {
  id: number
  stake: number
  mult: number
  from: number
  until: number
}
export interface BallSeat<B extends Ball> {
  balls: B[]
  /** 盤面上所有球的總下注，給同桌欄顯示 */
  stake: number
  /** 最近的倍率，新的在後面 */
  hist: number[]
  n: number
}
export const MAX_BALLS = 10

/** 彈珠與柏青哥共用：先扣款、決定結果，球落地才入帳。 */
export function release<B extends Ball>(c: Ctx, p: Record<number, BallSeat<B>>, slot: number, stake: unknown, make: () => {mult: number; ms: number} & Omit<B, keyof Ball>): string | null {
  const seat = (p[slot] ??= {balls: [], stake: 0, hist: [], n: 0})
  if (seat.balls.length >= MAX_BALLS) return `盤面上最多 ${MAX_BALLS} 顆球`
  const error = c.wager(slot, stake)
  if (error) return error
  const {ms, ...rest} = make()
  const ball = {...rest, id: ++seat.n, stake, from: c.now, until: c.now + ms} as unknown as B
  seat.balls.push(ball)
  seat.stake += ball.stake
  c.later(ms, () => {
    seat.balls = seat.balls.filter(b => b !== ball)
    seat.stake -= ball.stake
    seat.hist = [...seat.hist, ball.mult].slice(-10)
    c.settle(slot, ball.stake, times(ball.stake, ball.mult))
  })
  return null
}
