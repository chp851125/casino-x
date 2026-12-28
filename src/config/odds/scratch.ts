/** 刮刮樂三種票面；prizes 是 [倍率, 權重]，倍率 0 代表沒中。 */
export interface Ticket {
  id: 'match' | 'lucky' | 'lines'
  name: string
  about: string
  prizes: [number, number][]
}
export const TICKETS: Ticket[] = [
  {id: 'match', name: '三同大吉', about: '九格裡有三個相同倍率就中那個倍率', prizes: [[0, 6642], [1, 1600], [2, 950], [3, 420], [5, 230], [10, 120], [30, 30], [100, 6], [500, 2]]},
  {id: 'lucky', name: '幸運號碼', about: '你的號碼和幸運號碼相同，就中底下的倍率', prizes: [[0, 7503], [1, 900], [2, 800], [4, 500], [8, 200], [20, 75], [60, 17], [200, 5]]},
  {id: 'lines', name: '發財金磚', about: '同一橫列三個金磚，就中那一列的倍率', prizes: [[0, 8230], [2, 1000], [5, 500], [10, 200], [25, 60], [150, 10]]}
]
export const SCRATCH_MS = 60_000
