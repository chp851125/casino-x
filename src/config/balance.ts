/** 遊戲節奏與經濟的數值都放在這裡。 */
/** 起始籌碼：基本額加上每人一份。 */
export const START = {base: 1_000, each: 1_000}
export const startChips = (crew: number) => START.base + START.each * Math.max(1, crew)
/** 人數倍率：1 人是 1，樓層門檻跟起始籌碼等比例放大。 */
export const crewScale = (crew: number) => startChips(crew) / startChips(1)

/** 樓層門檻（1 人時）與最低下注；最低下注以已解鎖的最高樓層為準。 */
export const FLOORS = [
  {floor: 1, unlock: 0, min: 50},
  {floor: 2, unlock: 6_000, min: 250},
  {floor: 3, unlock: 25_000, min: 1_000}
] as const

/** 1 人時每天要還的目標金額；無限模式超過 12 天後，每天再乘上 GOAL_GROWTH。 */
export const GOALS = [350, 550, 800, 1_200, 1_800, 2_700, 4_000, 6_000, 8_500, 12_000, 17_000, 24_000]
/** 每多一人，目標增加幾成。人多下注次數也多，莊家優勢吃得更重，所以比籌碼的倍率低。 */
export const GOAL_CREW = {each: 0.35}
export const GOAL_GROWTH = 1.5
export const NORMAL_DAYS = GOALS.length
/** 一般模式每天的時間 */
export const DAY_MS = 5 * 60_000

export function goalOf(day: number, crew = 1): number {
  const base = day <= GOALS.length ? GOALS[day - 1] : GOALS[GOALS.length - 1] * GOAL_GROWTH ** (day - GOALS.length)
  const n = base * (1 + GOAL_CREW.each * (Math.max(1, crew) - 1))
  const step = n < 1_000 ? 10 : n < 10_000 ? 100 : 1_000
  return Math.min(1e15, Math.round(n / step) * step)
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
