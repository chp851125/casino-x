import {TOWER, TOWER_FLOORS} from '../../config/odds/tower'
import {shuffle} from '../../core/rng'
import {fair, riskGame} from '../risk'

export interface Climb {
  /** 每一層的陷阱位置，走過或結束後才公開 */
  traps: number[][]
  /** 每一層選了哪一格 */
  picks: number[]
}
export const STEP_MS = 420
export const towerMult = (level: number, step: number) => fair(((TOWER[level].cols - TOWER[level].traps) / TOWER[level].cols) ** step)

export default riskGame<Climb>({
  id: 'tower',
  rules: [`塔有 ${TOWER_FLOORS} 層，每層選一格往上爬。`, '選到安全的格子就上一層，倍率增加；選到陷阱就全輸。', '每一層都可以收手，爬到塔頂自動收手。', '難度越高，每層的陷阱比例越高。'],
  odds: TOWER.map((t, i) => [`${t.name}：${t.cols} 格有 ${t.traps} 個陷阱`, `×${towerMult(i, 1)} 到 ×${towerMult(i, TOWER_FLOORS).toLocaleString('en-US')}`]),
  moveMs: STEP_MS,
  setup(rng, level) {
    const t = TOWER[level]
    if (!t) return null
    const cols = Array.from({length: t.cols}, (_, i) => i)
    return {traps: Array.from({length: TOWER_FLOORS}, () => shuffle(rng, cols).slice(0, t.traps)), picks: []}
  },
  pick(_, {data, step, level}, at) {
    if (!Number.isInteger(at) || (at as number) < 0 || (at as number) >= TOWER[level].cols) return '沒有這一格'
    data.picks.push(at as number)
    return !data.traps[step].includes(at as number)
  },
  mult: towerMult,
  steps: () => TOWER_FLOORS,
  hide: r => ({...r.data, traps: r.data.traps.slice(0, r.step)})
})
