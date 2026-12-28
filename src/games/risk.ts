import type {GameId} from '../config/games'
import {times} from '../core/money'
import type {Rng} from '../core/rng'
import type {Ctx, GameRules} from './types'

/** 最高倍率，到了就自動收手 */
export const RISK_MAX = 1_000_000
/** 莊家優勢 3% */
export const RISK_RATE = 0.97
/** 走到目前為止的機率換成倍率 */
export const fair = (chance: number) => Math.min(RISK_MAX, Math.floor((RISK_RATE / chance) * 100 + 1e-7) / 100)

export interface Run<D> {
  stake: number
  /** 選的難度或地雷數 */
  level: number
  step: number
  mult: number
  phase: 'live' | 'move' | 'end'
  last: 'cash' | 'lose' | null
  /** 正在揭曉的那一步是不是安全 */
  safe: boolean
  until: number
  n: number
  data: D
}
export interface RiskState<D> {
  p: Record<number, Run<D>>
}
export interface RiskSpec<D> {
  id: GameId
  rules: string[]
  odds: [string, string][]
  /** 這個難度存在就回傳開局資料 */
  setup(rng: Rng, level: number): D | null
  /** 選了一格：回傳是否安全，或錯誤文字 */
  pick(rng: Rng, run: Run<D>, at: unknown): boolean | string
  /** 安全走完 step 步的倍率 */
  mult(level: number, step: number): number
  /** 總共有幾步 */
  steps(level: number): number
  /** 還沒結束時要藏起來的資料 */
  hide?(run: Run<D>): D
  /** 每一步的動畫時間 */
  moveMs: number
}

/** 踩地雷、爬塔、過馬路：一步一步往前，倍率越來越高，隨時可以收手。 */
export function riskGame<D>(spec: RiskSpec<D>): GameRules<RiskState<D>> {
  const cash = (c: Ctx, slot: number, r: Run<D>) => {
    r.phase = 'end'
    r.last = 'cash'
    c.settle(slot, r.stake, times(r.stake, r.mult))
  }
  /** 收工或斷線：走過就收手，還沒走就退回。 */
  const close = (c: Ctx, slot: number, r?: Run<D>) => {
    if (r?.phase === 'move') return void c.later(spec.moveMs + 1, () => close(c, slot, r))
    if (r?.phase !== 'live') return
    if (r.step) return cash(c, slot, r)
    r.phase = 'end'
    c.refund(slot, r.stake)
  }
  return {
    id: spec.id,
    rules: spec.rules,
    odds: spec.odds,
    create: () => ({p: {}}),
    act(c, s, slot, a) {
      const r = s.p[slot]
      if (a.a === 'start') {
        if (r && r.phase !== 'end') return '這一局還沒結束'
        const data = Number.isInteger(a.k) ? spec.setup(c.rng, a.k) : null
        if (!data) return '沒有這個難度'
        const error = c.wager(slot, a.n)
        if (error) return error
        s.p[slot] = {stake: a.n, level: a.k, step: 0, mult: 1, phase: 'live', last: null, safe: true, until: 0, n: (r?.n ?? 0) + 1, data}
        return
      }
      if (r?.phase !== 'live') return '現在不能這樣做'
      if (a.a === 'cash') return r.step ? cash(c, slot, r) : '至少走一步才能收手'
      if (a.a !== 'pick') return '不認得的動作'
      const safe = spec.pick(c.rng, r, a.i)
      if (typeof safe === 'string') return safe
      const land = () => {
        r.phase = 'live'
        if (!safe) {
          r.phase = 'end'
          r.last = 'lose'
          r.mult = 0
          return c.settle(slot, r.stake, 0)
        }
        r.step++
        r.mult = spec.mult(r.level, r.step)
        if (r.step >= spec.steps(r.level) || r.mult >= RISK_MAX) cash(c, slot, r)
      }
      r.safe = safe
      r.phase = 'move'
      r.until = c.now + spec.moveMs
      c.later(spec.moveMs, land)
    },
    view: s => ({p: Object.fromEntries(Object.entries(s.p).map(([k, r]) => [k, r.phase !== 'end' && spec.hide ? {...r, data: spec.hide(r)} : r]))}),
    finish(c, s) {
      for (const [slot, r] of Object.entries(s.p)) close(c, Number(slot), r)
    },
    drop: (c, s, slot) => close(c, slot, s.p[slot])
  }
}
