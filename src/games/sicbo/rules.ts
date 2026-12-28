import {SICBO} from '../../config/odds/sicbo'
import {int} from '../../core/rng'
import {roundGame} from '../round'

export type Dice = [number, number, number]
export const ROLL_MS = 3400

export const sum = (d: number[]) => d[0] + d[1] + d[2]
export const isTriple = (d: number[]) => d[0] === d[1] && d[1] === d[2]

const KEYS = new Set(['small', 'big', 'odd', 'even', 'any', ...[1, 2, 3, 4, 5, 6].flatMap(n => [`s${n}`, `d${n}`, `t${n}`]), ...Object.keys(SICBO.total).map(n => `n${n}`)])

/** 某注區在這組骰子下拿回的倍率。 */
export function sicboPay(key: string, d: number[]): number {
  const total = sum(d)
  const triple = isTriple(d)
  switch (key) {
    case 'small':
      return !triple && total <= 10 ? SICBO.even : 0
    case 'big':
      return !triple && total >= 11 ? SICBO.even : 0
    case 'odd':
      return !triple && total % 2 ? SICBO.even : 0
    case 'even':
      return !triple && total % 2 === 0 ? SICBO.even : 0
    case 'any':
      return triple ? SICBO.anyTriple : 0
  }
  const n = Number(key.slice(1))
  if (key[0] === 'n') return total === n ? SICBO.total[n] : 0
  const count = d.filter(x => x === n).length
  if (key[0] === 's') return SICBO.single[count]
  if (key[0] === 'd') return count >= 2 ? SICBO.double : 0
  return count === 3 ? SICBO.triple : 0
}

export default roundGame<Dice>({
  id: 'sicbo',
  rules: ['莊家搖三顆骰子，猜開出的點數。', '大是總點 11～17，小是 4～10；單雙看總點。', '開出圍骰（三顆一樣）時，大小與單雙都算輸。', '單骰：押的點數出現越多顆賠越多。', '對子：押的點數至少出現兩顆。'],
  odds: [['大、小、單、雙', '1 : 1'], ['單骰 1／2／3 顆', '1、2、3 : 1'], ['對子', '11 : 1'], ['指定圍骰', '200 : 1'], ['任意圍骰', '32 : 1'], ['總點 4、17', '62 : 1'], ['總點 5、16', '31 : 1'], ['總點 6、15', '18 : 1'], ['總點 7、14', '12 : 1'], ['總點 8、13', '8 : 1'], ['總點 9、12', '7 : 1'], ['總點 10、11', '6 : 1']],
  revealMs: ROLL_MS,
  valid: k => KEYS.has(k),
  roll: rng => [1 + int(rng, 6), 1 + int(rng, 6), 1 + int(rng, 6)],
  pay: (b, d) => sicboPay(b.key, d)
})
