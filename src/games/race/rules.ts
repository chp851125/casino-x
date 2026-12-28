import {RACERS} from '../../config/odds/race'
import {weighted} from '../../core/rng'
import {roundGame} from '../round'

export const RACE_MS = 9500
export interface Race {
  /** 名次，第一個是冠軍 */
  order: number[]
  /** 決定途中快慢變化 */
  seed: number
}

/** 某隻動物在比賽進度 k（0–1）時跑了多遠（1 為終點）；冠軍在 0.86 到達。 */
export function runner(r: Race, i: number, k: number): number {
  const rank = r.order.indexOf(i)
  const finish = 0.86 + rank * 0.022
  const t = Math.min(1, k / finish)
  const phase = r.seed * 6.28 + i * 1.9
  // 起點與終點的擺動為 0，中途互有領先
  const sway = Math.sin(t * Math.PI) * (Math.sin(t * 9 + phase) * 0.05 + Math.sin(t * 4 + phase * 2) * 0.05)
  return Math.max(0, Math.min(1, t * (0.82 + 0.18 * t) + sway))
}

export default roundGame<Race>({
  id: 'race',
  rules: ['六隻動物賽跑，猜哪一隻先衝過終點。', '越快的動物越常贏，但賠得少；冷門贏了賠很多。', '可以同時押好幾隻。'],
  odds: RACERS.map(r => [`${r.name}（勝率 ${r.weight}%）`, `×${r.pays}`]),
  revealMs: RACE_MS,
  valid: k => /^[0-5]$/.test(k),
  roll(rng) {
    // 依權重一名一名抽出來
    const left = RACERS.map((_, i) => i)
    const order: number[] = []
    while (left.length) order.push(...left.splice(weighted(rng, left.map(i => RACERS[i].weight)), 1))
    return {order, seed: rng.next()}
  },
  pay: (b, r) => (Number(b.key) === r.order[0] ? RACERS[r.order[0]].pays : 0),
  hist: r => r.order[0]
})
