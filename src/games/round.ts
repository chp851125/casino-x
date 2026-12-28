import {TIMING} from '../config/balance'
import type {GameId} from '../config/games'
import {times} from '../core/money'
import type {Rng} from '../core/rng'
import type {Ctx, GameRules} from './types'

export interface Bet {
  slot: number
  key: string
  amt: number
  /** 下注時產生的內容，例如賓果卡 */
  data?: any
}
export interface RoundState<R = any> {
  phase: 'bet' | 'reveal'
  /** 下注截止或開獎結束的時間 */
  until: number | null
  ready: number[]
  bets: Bet[]
  /** 本局或上一局的結果 */
  result: R | null
  /** 第幾局，每次開獎加一 */
  n: number
  hist: any[]
  /** 每人上一局的注，供「重押」使用 */
  last: Record<number, [string, number][]>
  timer: number
}

export interface RoundSpec<R> {
  id: GameId
  rules: string[]
  odds: [string, string][]
  /** 這個注區存不存在 */
  valid(key: string): boolean
  roll(rng: Rng, bets: Bet[]): R
  /** 拿回的倍率（含本金），0 代表輸 */
  pay(bet: Bet, result: R): number
  revealMs: number
  note?(result: R): string
  hist?(result: R): unknown
  data?(rng: Rng, key: string): unknown
  /** 每人每局最多幾注（不同注區） */
  maxBets?: number
  /** 同一注區每次下注都獨立成一注，例如一張張買的賓果卡 */
  separate?: boolean
}

/** 大家一起下注、一起開獎的遊戲共用流程。 */
export function roundGame<R>(spec: RoundSpec<R>): GameRules<RoundState<R>> {
  const lock = (c: Ctx, s: RoundState<R>) => {
    c.cancel(s.timer)
    if (s.phase !== 'bet' || !s.bets.length) return
    s.phase = 'reveal'
    s.ready = []
    s.n++
    s.result = spec.roll(c.rng, s.bets)
    s.until = c.now + spec.revealMs
    s.last = {}
    for (const b of s.bets) (s.last[b.slot] ??= []).push([b.key, b.amt])
    s.timer = c.later(spec.revealMs, () => pay(c, s))
  }
  const pay = (c: Ctx, s: RoundState<R>) => {
    const r = s.result!
    // 同一人的所有注合併成一筆，對沖下注才不會被當成好幾次輸贏
    const sum = new Map<number, [number, number]>()
    for (const b of s.bets) {
      const [stake, back] = sum.get(b.slot) ?? [0, 0]
      sum.set(b.slot, [stake + b.amt, back + times(b.amt, spec.pay(b, r))])
    }
    for (const [slot, [stake, back]] of sum) c.settle(slot, stake, back, spec.note?.(r))
    s.bets = []
    s.phase = 'bet'
    s.until = null
    s.hist = [...s.hist, spec.hist ? spec.hist(r) : r].slice(-16)
  }
  /** 有下注的人都按了開獎就開；同桌還有人沒下注時稍等一下。 */
  const check = (c: Ctx, s: RoundState<R>) => {
    if (s.phase !== 'bet' || !s.bets.length) return
    const seated = c.seated()
    if (s.bets.some(b => seated.includes(b.slot) && !s.ready.includes(b.slot))) return
    if (seated.every(p => s.ready.includes(p))) return lock(c, s)
    const at = c.now + TIMING.hurryMs
    if (s.until !== null && s.until <= at) return
    c.cancel(s.timer)
    s.until = at
    s.timer = c.later(TIMING.hurryMs, () => lock(c, s))
  }
  const place = (c: Ctx, s: RoundState<R>, slot: number, key: unknown, amt: unknown): string | null => {
    if (typeof key !== 'string' || key.length > 80 || !spec.valid(key)) return '這裡不能下注'
    const mine = s.bets.filter(b => b.slot === slot)
    const same = spec.separate ? undefined : mine.find(b => b.key === key)
    if (!same && mine.length >= (spec.maxBets ?? 60)) return `一局最多 ${spec.maxBets ?? 60} 注`
    const error = c.wager(slot, amt)
    if (error) return error
    if (same) same.amt += amt as number
    else s.bets.push({slot, key, amt: amt as number, ...(spec.data ? {data: spec.data(c.rng, key)} : {})})
    s.ready = s.ready.filter(p => p !== slot)
    if (s.until === null) {
      s.until = c.now + TIMING.betMs
      s.timer = c.later(TIMING.betMs, () => lock(c, s))
    }
    return null
  }

  return {
    id: spec.id,
    rules: spec.rules,
    odds: spec.odds,
    create: () => ({phase: 'bet', until: null, ready: [], bets: [], result: null, n: 0, hist: [], last: {}, timer: 0}),
    act(c, s, slot, a) {
      if (s.phase !== 'bet') return '開獎中，請等下一局'
      if (a?.a === 'bet') return place(c, s, slot, a.k, a.n)
      if (a?.a === 'undo') {
        for (const b of s.bets) if (b.slot === slot) c.refund(slot, b.amt)
        s.bets = s.bets.filter(b => b.slot !== slot)
        s.ready = s.ready.filter(p => p !== slot)
        if (!s.bets.length) {
          c.cancel(s.timer)
          s.until = null
        }
        return null
      }
      if (a?.a === 'again') {
        for (const [k, n] of s.last[slot] ?? []) {
          const error = place(c, s, slot, k, n)
          if (error) return error
        }
        return null
      }
      if (a?.a === 'go') {
        if (!s.bets.some(b => b.slot === slot)) return '先下注再開獎'
        if (!s.ready.includes(slot)) s.ready.push(slot)
        check(c, s)
        return null
      }
      return '不認得的動作'
    },
    view: ({timer: _, ...rest}) => rest,
    finish: lock,
    // 已經下的注照常開獎，不必等斷線的人按鈕
    drop: (c, s) => check(c, s)
  }
}
