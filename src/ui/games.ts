import type {GameId} from '../config/games'
import type {GameUI} from './stage'

const found = import.meta.glob<GameUI>('../games/*/ui.ts', {eager: true, import: 'default'})
export const UIS = Object.fromEntries(Object.entries(found).map(([path, ui]) => [path.split('/')[2], ui])) as Partial<Record<GameId, GameUI>>
