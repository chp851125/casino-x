import {FPC} from '../../config/odds/fish-prawn-crab'
import {int} from '../../core/rng'
import {roundGame} from '../round'

export const ROLL_MS = 3400
export function fpcPay(key: string, d: number[]): number {
  const triple = d[0] === d[1] && d[1] === d[2]
  if (key === 'any') return triple ? FPC.anyTriple : 0
  const n = Number(key.slice(1))
  const count = d.filter(x => x === n).length
  return key[0] === 's' ? FPC.single[count] : count === 3 ? FPC.triple : 0
}
const KEYS = new Set(['any', ...FPC.symbols.flatMap((_, i) => [`s${i}`, `t${i}`])])

export default roundGame<number[]>({
  id: 'fish-prawn-crab',
  rules: ['搖三顆圖案骰，圖案有魚、蝦、蟹、雞、錢、葫蘆。', '押的圖案出現幾顆就賺幾倍，沒出現就輸。', '也可以押三顆都一樣（三同）。'],
  odds: [['出現 1 顆', '1 : 1'], ['出現 2 顆', '2 : 1'], ['出現 3 顆', '3 : 1'], ['指定三同', '200 : 1'], ['任意三同', '32 : 1']],
  revealMs: ROLL_MS,
  valid: k => KEYS.has(k),
  roll: rng => [int(rng, 6), int(rng, 6), int(rng, 6)],
  pay: (b, d) => fpcPay(b.key, d)
})
