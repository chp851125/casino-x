/** 遊戲節奏與經濟的數值都放在這裡。 */
/** 起始籌碼，不隨人數變動。 */
export const START_CHIPS = 1_000

/** 一桌的下注範圍；max 是每人在同一桌、開獎前合計最多押多少，chips 是快速籌碼。 */
export interface Limit {
  min: number
  max: number
  chips: number[]
}
/** 樓層門檻與下注範圍：越往上押得越大，三樓沒有上限。 */
export const FLOORS: ({floor: 1 | 2 | 3; unlock: number} & Limit)[] = [
  {floor: 1, unlock: 0, min: 10, max: 1_000, chips: [10, 50, 100, 500, 1_000]},
  {floor: 2, unlock: 5_000, min: 50, max: 10_000, chips: [50, 200, 1_000, 5_000, 10_000]},
  {floor: 3, unlock: 25_000, min: 200, max: Infinity, chips: [200, 1_000, 5_000, 20_000, 100_000]}
]
export const limitOf = (floor: 1 | 2 | 3): Limit => FLOORS[floor - 1]

/** 每天收工時錢包要達到的金額，只看有沒有達到、不扣錢；一律高於起始籌碼，不賭就過不了；無限模式超過 12 天後，每天再乘上 GOAL_GROWTH。 */
export const GOALS = [1_200, 1_300, 1_500, 1_700, 2_000, 2_400, 2_900, 3_500, 4_300, 5_300, 6_500, 8_000]
export const GOAL_GROWTH = 1.5
export const NORMAL_DAYS = GOALS.length
/** 一般模式每天的時間 */
export const DAY_MS = 5 * 60_000

export function goalOf(day: number): number {
  if (day <= GOALS.length) return GOALS[day - 1]
  return Math.min(1e15, Math.ceil((GOALS[GOALS.length - 1] * GOAL_GROWTH ** (day - GOALS.length)) / 1000) * 1000)
}

/** 票券：達標固定給 base 張；錢包達到目標的 rich 倍以上再多一張。 */
export const TICKETS = {base: 2, rich: 3}

/** 錢包上限，超過後瀏覽器的整數運算會不準 */
export const WALLET_MAX = 9e15

export const TIMING = {
  /** 第一筆下注後，等其他人下注的時間 */
  betMs: 20_000,
  /** 有人按開獎、但同桌還有人沒下注時，最多再等多久 */
  hurryMs: 5_000,
  /** 牌桌輪到玩家決定時的時限，超過就自動停牌 */
  decideMs: 25_000,
  /** 錢包歸零、桌上也沒有注時，隔多久自動收工 */
  brokeMs: 4_000
}
