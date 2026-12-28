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
  /** play 只有要做決定的牌桌才有 */
  phase: 'bet' | 'play' | 'reveal'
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
  revealMs: number | ((result: R) => number)
  note?(result: R): string
  hist?(result: R): unknown
  data?(rng: Rng, key: string): unknown
  /** 每人每局最多幾注（不同注區） */
  maxBets?: number
  /** 同一注區每次下注都獨立成一注，例如一張張買的賓果卡 */
  separate?: boolean
  /** 開獎前大家同時做決定的牌桌（21 點、十點半） */
  play?: {
    /** 所有人都決定完了 */
    over(result: R): boolean
    move(c: Ctx, result: R, slot: number, a: any): string | null
    /** 逾時、斷線、收工時代為停牌 */
    stand(result: R, slot: number, now: number): void
    /** 莊家補牌 */
    open(result: R): void
    /** 不用倒數、自己決定何時結束的遊戲（爆點）；呼叫 end 就開獎 */
    run?(c: Ctx, result: R, bets: Bet[], end: () => void): void
  }
  /** 中途會加注的遊戲：直接算出 [總下注, 拿回] */
  settle?(bet: Bet, result: R): [number, number]
  /** 傳給玩家的結果，要拿掉看不見的牌 */
  see?(result: R, phase: 'bet' | 'play' | 'reveal'): unknown
}

/** 大家一起下注、一起開獎的遊戲共用流程。 */
export function roundGame<R>(spec: RoundSpec<R>): GameRules<RoundState<R>> {
  const lock = (c: Ctx, s: RoundState<R>) => {
    // 開獎中的計時器負責付錢，不能取消
    if (s.phase !== 'bet' || !s.bets.length) return
    c.cancel(s.timer)
    s.ready = []
    s.n++
    s.result = spec.roll(c.rng, s.bets)
    s.last = {}
    for (const b of s.bets) (s.last[b.slot] ??= []).push([b.key, b.amt])
    s.phase = 'play'
    if (!spec.play || spec.play.over(s.result)) return open(c, s)
    if (spec.play.run) {
      s.until = null
      const n = s.n
      return spec.play.run(c, s.result, s.bets, () => s.phase === 'play' && s.n === n && open(c, s))
    }
    think(c, s, TIMING.decideMs)
  }
  /** 決定時間，到了就全部停牌 */
  const think = (c: Ctx, s: RoundState<R>, ms: number) => {
    c.cancel(s.timer)
    s.until = c.now + ms
    s.timer = c.later(ms, () => standAll(c, s))
  }
  const standAll = (c: Ctx, s: RoundState<R>) => {
    if (s.phase !== 'play') return
    for (const b of s.bets) spec.play!.stand(s.result!, b.slot, c.now)
    open(c, s)
  }
  const open = (c: Ctx, s: RoundState<R>) => {
    c.cancel(s.timer)
    spec.play?.open(s.result!)
    s.phase = 'reveal'
    const ms = typeof spec.revealMs === 'number' ? spec.revealMs : spec.revealMs(s.result!)
    s.until = c.now + ms
    s.timer = c.later(ms, () => pay(c, s))
  }
  const pay = (c: Ctx, s: RoundState<R>) => {
    const r = s.result!
    // 同一人的所有注合併成一筆，對沖下注才不會被當成好幾次輸贏
    const sum = new Map<number, [number, number]>()
    for (const b of s.bets) {
      const [stake, back] = sum.get(b.slot) ?? [0, 0]
      const [a, w] = spec.settle ? spec.settle(b, r) : [b.amt, times(b.amt, spec.pay(b, r))]
      sum.set(b.slot, [stake + a, back + w])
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
      if (s.phase === 'play') {
        if (!s.bets.some(b => b.slot === slot)) return '這局已經開始，請等下一局'
        const error = spec.play!.move(c, s.result!, slot, a)
        if (error) return error
        if (spec.play!.over(s.result!)) open(c, s)
        // 還有決定要做時，至少留 12 秒
        else if (s.until !== null && s.until < c.now + 12_000) think(c, s, 12_000)
        return null
      }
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
    view: ({timer: _, ...rest}) => (spec.see && rest.result ? {...rest, result: spec.see(rest.result, rest.phase)} : rest),
    finish(c, s) {
      lock(c, s)
      standAll(c, s)
    },
    // 已經下的注照常開獎，不必等斷線的人按鈕
    drop(c, s, slot) {
      if (s.phase === 'play' && s.bets.some(b => b.slot === slot)) {
        spec.play!.stand(s.result!, slot, c.now)
        if (spec.play!.over(s.result!)) open(c, s)
      } else check(c, s)
    }
  }
}
