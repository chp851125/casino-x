/** 遊戲節奏與經濟的數值都放在這裡。 */
/** 起始籌碼，不隨人數變動。 */
export const START_CHIPS = 1_000

/** 一桌的下注範圍；max 是每人在同一桌、開獎前合計最多押多少，chips 是快速籌碼。 */
export interface Limit {
  min: number
  max: number
  chips: number[]
}
/** 樓層門檻與下注範圍：越往上押得越大；上限要小，開場押滿贏一把才不會直接領先好幾天。 */
export const FLOORS: ({floor: 1 | 2 | 3; unlock: number} & Limit)[] = [
  {floor: 1, unlock: 0, min: 10, max: 100, chips: [10, 20, 50, 100]},
  {floor: 2, unlock: 2_500, min: 50, max: 500, chips: [50, 100, 200, 500]},
  {floor: 3, unlock: 6_000, min: 200, max: 2_000, chips: [200, 500, 1_000, 2_000]}
]
/** 三樓上限至少是當天目標的幾成；無限模式目標會一直變大，固定上限會追不上。 */
const TOP_SHARE = 0.25
export function limitOf(floor: 1 | 2 | 3, goal: number): Limit {
  const f = FLOORS[floor - 1]
  return floor < 3 ? f : {...f, max: Math.max(f.max, Math.floor((goal * TOP_SHARE) / 100) * 100)}
}

/** 每天收工時錢包要達到的金額，只看有沒有達到、不扣錢。每天約成長 35%，陡到只押一倍很難跟上，要靠高倍率；第 12 天後照 GOAL_GROWTH 繼續。 */
export const GOALS = [1_200, 1_600, 2_200, 3_000, 4_000, 5_400, 7_300, 9_800, 13_000, 18_000, 24_000, 33_000]
export const GOAL_GROWTH = 1.35
/** 高倍加碼：淨贏達到下注的 odds 倍以上，再多給淨贏的 rate。沒有它，高倍率只是風險高，長期並不會比較賺。 */
export const HOT = {odds: 5, rate: 0.2}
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
