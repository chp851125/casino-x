import type {GameId} from '../config/games'
import type {Rng} from '../core/rng'

/** 遊戲規則能向莊家（房主）要求的事；錢只能透過這裡進出。 */
export interface Ctx {
  readonly rng: Rng
  /** 房主時鐘（毫秒） */
  readonly now: number
  /**
   * 從共用錢包扣款下注。回傳錯誤文字，成功則為 null。
   * follow：加倍、分牌、保險等追加注，不受最低與最高下注限制。
   */
  wager(slot: number, amount: unknown, follow?: boolean): string | null
  /** 開獎前收回下注 */
  refund(slot: number, amount: number): void
  /** 結算一注：stake 為當初扣的金額，back 為拿回的總額（含本金，輸光是 0） */
  settle(slot: number, stake: number, back: number, note?: string): void
  /** 過一段時間後執行；收工時會立刻依序跑完 */
  later(ms: number, fn: () => void): number
  cancel(id: number): void
  /** 目前坐在這桌的連線玩家 */
  seated(): number[]
}

/** 每款遊戲的規則模組；state 只存在房主端。 */
export interface GameRules<S = any> {
  id: GameId
  rules: string[]
  odds: [string, string][]
  create(): S
  /** 處理玩家動作，回傳文字代表失敗原因 */
  act(c: Ctx, s: S, slot: number, a: any): string | null | void
  /** 傳給大家看的狀態；有秘密（牌堆、地雷）時一定要在這裡拿掉 */
  view?(s: S): unknown
  /** 收工：把還沒決定的注變成可以結算，之後計時器會全部跑完 */
  finish?(c: Ctx, s: S): void
  /** 玩家斷線：處理他正在等候決定的注 */
  drop?(c: Ctx, s: S, slot: number): void
}
