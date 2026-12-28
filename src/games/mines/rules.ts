import {MINES} from '../../config/odds/mines'
import {shuffle} from '../../core/rng'
import {fair, riskGame, RISK_MAX} from '../risk'

export interface Field {
  /** 地雷位置，結束後才公開 */
  mines: number[]
  open: number[]
  /** 正在翻的格子 */
  at: number
}
/** 有 m 顆地雷時，連續翻開 k 格都安全的機率 */
export function chance(m: number, k: number): number {
  let p = 1
  for (let i = 0; i < k; i++) p *= (MINES.cells - m - i) / (MINES.cells - i)
  return p
}
export const FLIP_MS = 260
export const mineMult = (m: number, k: number) => fair(chance(m, k))

export default riskGame<Field>({
  id: 'mines',
  rules: ['5×5 的格子裡藏了地雷，先選要放幾顆（1～24）。', '翻到寶石倍率就上升，可以隨時收手。', '翻到地雷就全輸。', '地雷越多，每翻一格加得越多。'],
  odds: [...[1, 3, 5, 10].map(m => [`${m} 顆地雷，翻 1／3／5 格`, [1, 3, 5].map(k => `×${mineMult(m, k)}`).join('、')] as [string, string]), ['24 顆地雷，翻 1 格', `×${mineMult(24, 1)}`], ['上限', `×${RISK_MAX.toLocaleString('en-US')} 自動收手`]],
  moveMs: FLIP_MS,
  setup: (rng, m) => (m >= 1 && m < MINES.cells ? {mines: shuffle(rng, Array.from({length: MINES.cells}, (_, i) => i)).slice(0, m), open: [], at: -1} : null),
  pick(_, {data}, at) {
    if (!Number.isInteger(at) || (at as number) < 0 || (at as number) >= MINES.cells) return '沒有這一格'
    if (data.open.includes(at as number)) return '這一格翻過了'
    data.at = at as number
    data.open.push(at as number)
    return !data.mines.includes(at as number)
  },
  mult: mineMult,
  steps: m => MINES.cells - m,
  hide: r => ({...r.data, mines: []})
})
