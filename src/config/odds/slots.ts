/** 圖案順序：櫻桃、檸檬、葡萄、鈴鐺、星星、BAR、七、鑽石 */
export const SYMBOLS = ['櫻桃', '檸檬', '葡萄', '鈴鐺', '星星', 'BAR', '7', '鑽石']

export interface Machine {
  name: string
  about: string
  /** 每個轉輪各圖案的權重 */
  weights: number[]
  /** 三個相同時拿回的倍率 */
  three: number[]
  /** 出現兩個、一個櫻桃時拿回的倍率 */
  cherry2: number
  cherry1: number
}
export const MACHINES: Machine[] = [
  {name: '水果天堂', about: '常中小獎，起伏小', weights: [7, 7, 6, 5, 3, 2, 1, 1], three: [10, 6, 10, 16, 35, 70, 200, 400], cherry2: 2, cherry1: 1},
  {name: '幸運七七', about: '小獎大獎都有', weights: [4, 7, 6, 5, 4, 3, 2, 1], three: [25, 12, 15, 25, 45, 110, 320, 1000], cherry2: 3, cherry1: 0.5},
  {name: '鑽石風暴', about: '很難中，一中就很大', weights: [2, 6, 6, 5, 4, 3, 2, 2], three: [50, 12, 14, 28, 55, 120, 400, 500], cherry2: 4, cherry1: 0}
]
