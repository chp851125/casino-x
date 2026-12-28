import {CROSSING, LANES} from '../../config/odds/crossing'
import {fair, riskGame} from '../risk'

export const HOP_MS = 700
export const crossMult = (level: number, step: number) => fair(CROSSING[level].safe ** step)

export default riskGame<Record<string, never>>({
  id: 'crossing',
  rules: [`帶小動物過 ${LANES} 條車道，一次前進一格。`, '每過一格倍率就提高，隨時可以收手。', '被車撞到就全輸。', '路越危險，每一格加得越多；全部走完會自動收手。'],
  odds: CROSSING.map((r, i) => [`${r.name}：每格平安 ${Math.round(r.safe * 100)}%`, `×${crossMult(i, 1)} 到 ×${crossMult(i, LANES).toLocaleString('en-US')}`]),
  moveMs: HOP_MS,
  setup: (_, level) => (CROSSING[level] ? {} : null),
  pick: (rng, r) => rng.next() < CROSSING[r.level].safe,
  mult: crossMult,
  steps: () => LANES
})
