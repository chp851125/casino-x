import {BINGO, BINGO_DRAW} from '../../config/odds/bingo'
import {shuffle, type Rng} from '../../core/rng'
import {roundGame} from '../round'

export const CALL_MS = 250
export const BINGO_MS = BINGO_DRAW * CALL_MS + 2200
/** 12 條線：五橫、五直、兩斜，內容是 0–24 的格子 */
export const LINES: number[][] = [
  ...[0, 1, 2, 3, 4].map(r => [0, 1, 2, 3, 4].map(c => r * 5 + c)),
  ...[0, 1, 2, 3, 4].map(c => [0, 1, 2, 3, 4].map(r => r * 5 + c)),
  [0, 6, 12, 18, 24],
  [4, 8, 12, 16, 20]
]
/** B 1–15、I 16–30、N 31–45、G 46–60、O 61–75；中央是免費格（0）。 */
export function makeCard(rng: Rng): number[] {
  const card = Array(25).fill(0)
  for (let c = 0; c < 5; c++) {
    const nums = shuffle(rng, Array.from({length: 15}, (_, i) => c * 15 + i + 1))
    for (let r = 0; r < 5; r++) card[r * 5 + c] = nums[r]
  }
  card[12] = 0
  return card
}
export const lines = (card: number[], drawn: number[]) => LINES.filter(l => l.every(i => !card[i] || drawn.includes(card[i])))
export const bingoPay = (n: number) => BINGO[Math.min(n, BINGO.length - 1)]

export default roundGame<number[]>({
  id: 'bingo',
  rules: ['買一張 5×5 的卡，中央是免費格，號碼從 1 到 75。', `每局開出 ${BINGO_DRAW} 顆球，卡上的號碼會自動蓋章。`, '橫、直、斜連成五格就是一條線，線越多賠越多。', '一局最多買 4 張卡，同桌一起聽同一次開號。'],
  odds: BINGO.slice(1).map((x, i) => [`${i + 1} 條線${i + 2 === BINGO.length ? '以上' : ''}`, `×${x}`] as [string, string]),
  revealMs: BINGO_MS,
  maxBets: 4,
  separate: true,
  valid: k => k === 'card',
  data: makeCard,
  roll: rng => shuffle(rng, Array.from({length: 75}, (_, i) => i + 1)).slice(0, BINGO_DRAW),
  pay: (b, drawn) => bingoPay(lines(b.data, drawn).length)
})
