/** 遊戲節奏與經濟的數值都放在這裡。 */
/** 起始籌碼，不隨人數變動。達標扣款後不足這個數，也會補到這裡，隔天才有本錢。 */
export const START_CHIPS = 1_000

/** 樓層門檻與最低下注；最低下注以已開放的最高樓層為準。 */
export const FLOORS = [
  {floor: 1, unlock: 0, min: 50},
  {floor: 2, unlock: 5_000, min: 250},
  {floor: 3, unlock: 25_000, min: 1_000}
] as const

/** 每天要還的目標金額，一律高於起始籌碼，不賭就還不出來；無限模式超過 12 天後，每天再乘上 GOAL_GROWTH。 */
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

/** 下注面額是最低下注的幾倍 */
export const CHIP_STEPS = [1, 2, 5, 10, 50]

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
