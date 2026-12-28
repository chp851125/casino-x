/** 遊戲節奏與經濟的數值都放在這裡。 */
export const START_CHIPS = 1000

/** 樓層門檻與最低下注；最低下注以已解鎖的最高樓層為準。 */
export const FLOORS = [
  {floor: 1, unlock: 0, min: 10},
  {floor: 2, unlock: 5_000, min: 100},
  {floor: 3, unlock: 25_000, min: 500}
] as const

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
  decideMs: 25_000
}
