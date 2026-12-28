/** 骰寶賠率：拿回的倍率（含本金）。 */
export const SICBO = {
  even: 2,
  /** 單骰出現 1、2、3 顆 */
  single: [0, 2, 3, 4],
  double: 12,
  triple: 201,
  anyTriple: 33,
  /** 總點 4～17 */
  total: {4: 63, 5: 32, 6: 19, 7: 13, 8: 9, 9: 8, 10: 7, 11: 7, 12: 8, 13: 9, 14: 13, 15: 19, 16: 32, 17: 63} as Record<number, number>
}
