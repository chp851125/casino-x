/** 撲克機（Jacks or Better 8/6）：拿回的倍率，由大到小。 */
export const POKER = [
  {id: 'royal', name: '皇家同花順', pays: 800},
  {id: 'straightFlush', name: '同花順', pays: 50},
  {id: 'four', name: '四條', pays: 25},
  {id: 'full', name: '葫蘆', pays: 8},
  {id: 'flush', name: '同花', pays: 6},
  {id: 'straight', name: '順子', pays: 4},
  {id: 'three', name: '三條', pays: 3},
  {id: 'two', name: '兩對', pays: 2},
  {id: 'jacks', name: 'J 以上一對', pays: 1}
] as const
