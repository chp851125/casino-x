/** 花旗骰：拿回的倍率（含本金），採常見賭場賠率。 */
export const CRAPS = {
  line: 2,
  field: 2,
  field2: 3,
  field12: 4,
  place: {4: 2.8, 5: 2.4, 6: 13 / 6, 8: 13 / 6, 9: 2.4, 10: 2.8} as Record<number, number>,
  seven: 5,
  craps: 8,
  eleven: 16,
  hard: {4: 8, 6: 10, 8: 10, 10: 8} as Record<number, number>
}
