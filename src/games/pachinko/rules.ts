import {POCKETS} from '../../config/odds/pachinko'
import {int} from '../../core/rng'
import {release, type Ball, type BallSeat} from '../balls'
import type {GameRules} from '../types'
import {FRAME_MS, launch} from './physics'

export interface Steel extends Ball {
  power: number
  seed: number
  pocket: number
}
export interface PachinkoState {
  p: Record<number, BallSeat<Steel>>
}

export default {
  id: 'pachinko',
  rules: ['拉桿決定發射力道，按住「發射」可以連續打。', '鋼珠碰到釘子會亂彈，掉進洞口就依倍率拿回籌碼。', '沒進洞就輸掉那一顆的下注。', '力道會影響落點：太小只會在左邊，適中最容易進中央的「天」。'],
  odds: [...new Map(POCKETS.map(q => [q.name, q.pays]))].map(([n, m]) => [`「${n}」洞`, `×${m}`]),
  create: () => ({p: {}}),
  act(c, s, slot, a) {
    if (a.a !== 'shoot') return '不認得的動作'
    const {p: power} = a
    if (!Number.isInteger(power) || power < 0 || power > 100) return '力道不正確'
    return release(c, s.p, slot, a.n, () => {
      const seed = 1 + int(c.rng, 2147483645)
      const f = launch(power, seed)
      return {power, seed, pocket: f.pocket, mult: f.pocket < 0 ? 0 : POCKETS[f.pocket].pays, ms: Math.round((f.path.length / 2) * FRAME_MS)}
    })
  },
  // 結果由客戶端照同樣的物理算出來，這裡先不說
  view: s => ({p: Object.fromEntries(Object.entries(s.p).map(([k, q]) => [k, {...q, balls: q.balls.map(({mult: _, pocket: __, ...b}) => b)}]))})
} satisfies GameRules<PachinkoState>
