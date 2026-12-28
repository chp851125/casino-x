import {INSIDE_TOTAL, OUTSIDE, REDS} from '../../config/odds/roulette'
import {int} from '../../core/rng'
import {roundGame} from '../round'

export const SPIN_MS = 6000

/** 內圍所有合法的號碼組合。 */
export const INSIDE: number[][] = (() => {
  const out: number[][] = Array.from({length: 37}, (_, n) => [n])
  for (let n = 1; n <= 36; n++) {
    const col = (n - 1) % 3
    if (col < 2) out.push([n, n + 1])
    if (n <= 33) out.push([n, n + 3])
    if (col < 2 && n <= 33) out.push([n, n + 1, n + 3, n + 4])
    if (col === 0) {
      out.push([n, n + 1, n + 2])
      if (n <= 31) out.push([n, n + 1, n + 2, n + 3, n + 4, n + 5])
    }
  }
  out.push([0, 1], [0, 2], [0, 3], [0, 1, 2], [0, 2, 3], [0, 1, 2, 3])
  return out
})()

const range = (from: number, to: number) => Array.from({length: to - from + 1}, (_, i) => from + i)
/** 每個注區涵蓋的號碼 */
export const COVER: Record<string, number[]> = {
  ...Object.fromEntries(INSIDE.map(n => [`in:${n.join('-')}`, n])),
  red: REDS,
  black: range(1, 36).filter(n => !REDS.includes(n)),
  odd: range(1, 36).filter(n => n % 2),
  even: range(1, 36).filter(n => n % 2 === 0),
  low: range(1, 18),
  high: range(19, 36),
  d1: range(1, 12),
  d2: range(13, 24),
  d3: range(25, 36),
  c1: range(1, 36).filter(n => n % 3 === 1),
  c2: range(1, 36).filter(n => n % 3 === 2),
  c3: range(1, 36).filter(n => n % 3 === 0)
}
export const multiplier = (key: string) => (key.startsWith('in:') ? INSIDE_TOTAL / COVER[key].length : /^[dc]\d$/.test(key) ? OUTSIDE.dozen : OUTSIDE.even)

export default roundGame<number>({
  id: 'roulette',
  rules: [
    '轉盤有 0～36 共 37 個號碼，猜球會停在哪裡。',
    '點號碼中央是押單號；點兩格交界是分注，四格交叉點是角注，最下緣是街注，下緣的交界是線注。',
    '也可以押紅黑、單雙、大小、打（12 個一組）、列。',
    '開出 0 時，紅黑、單雙、大小、打、列都算輸。'
  ],
  odds: [['單號', '35 : 1'], ['分注（2 個號碼）', '17 : 1'], ['街注（3 個號碼）', '11 : 1'], ['角注（4 個號碼）', '8 : 1'], ['線注（6 個號碼）', '5 : 1'], ['打、列', '2 : 1'], ['紅黑、單雙、大小', '1 : 1']],
  revealMs: SPIN_MS,
  valid: key => Object.hasOwn(COVER, key),
  roll: rng => int(rng, 37),
  pay: (b, n) => (COVER[b.key].includes(n) ? multiplier(b.key) : 0)
})
