import {WHEEL_PRIZES} from '../../config/odds/wheel'
import {int} from '../../core/rng'
import {roundGame} from '../round'

export const SPIN_MS = 6200

/** 把各倍率平均分散到整個轉盤上。 */
export const SEGMENTS: number[] = (() => {
  const total = WHEEL_PRIZES.reduce((a, p) => a + p.count, 0)
  const slots: {at: number; mult: number}[] = []
  WHEEL_PRIZES.forEach((p, i) => {
    for (let k = 0; k < p.count; k++) slots.push({at: ((k + 0.5) * total) / p.count + i * 0.01, mult: p.mult})
  })
  return slots.sort((a, b) => a.at - b.at).map(s => s.mult)
})()

export default roundGame<number>({
  id: 'wheel',
  rules: ['猜轉盤會停在哪個倍率，押中就賺那個倍數。', '倍率越高，轉盤上的格子越少。', '可以同時押好幾個倍率。'],
  odds: WHEEL_PRIZES.map(p => [`×${p.mult}（${p.count} 格）`, `${p.mult} : 1`]),
  revealMs: SPIN_MS,
  valid: k => WHEEL_PRIZES.some(p => `x${p.mult}` === k),
  roll: rng => int(rng, SEGMENTS.length),
  pay: (b, i) => (b.key === `x${SEGMENTS[i]}` ? SEGMENTS[i] + 1 : 0),
  hist: i => SEGMENTS[i]
})
