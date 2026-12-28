import type {GameId} from '../config/games'
import type {GameRules} from './types'

/** 放進 src/games/<id>/rules.ts 就會自動登錄，沒有的桌子顯示「施工中」。 */
const found = import.meta.glob<GameRules>('./*/rules.ts', {eager: true, import: 'default'})
export const RULES = Object.fromEntries(Object.values(found).map(g => [g.id, g])) as Partial<Record<GameId, GameRules>>
