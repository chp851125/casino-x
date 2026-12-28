import {FX, type ItemId} from '../config/items'
import type {GameKind} from '../config/games'

/** 全隊持有的道具與剩餘次數 */
export type Bag = Partial<Record<ItemId, number>>

/** 一次結算的情況，用來判斷哪些道具會生效。 */
export interface Outcome {
  stake: number
  /** 道具生效前的淨輸贏 */
  net: number
  kind: GameKind
  /** 下注後錢包歸零 */
  allIn: boolean
  /** 這次之前連贏、連輸的次數 */
  wins: number
  losses: number
  minBet: number
  /** 有隊友坐在同一桌 */
  mates: boolean
  /** 今天第一次玩這款遊戲 */
  first: boolean
  /** 今天的目標，用來算每注加成的上限 */
  goal: number
}

export interface Effect {
  id: ItemId
  amount: number
}

/** 算出這次結算有哪些道具生效、各補多少，並扣掉使用次數。 */
export function applyItems(bag: Bag, o: Outcome): Effect[] {
  const has = (id: ItemId) => (bag[id] ?? 0) > 0
  const rates: [ItemId, number][] = []
  if (o.net > 0) {
    if (has('cat')) rates.push(['cat', FX.cat])
    if (has('scarf')) rates.push(['scarf', FX.scarf])
    if (has('streak') && o.wins + 1 >= FX.streakNeed) rates.push(['streak', FX.streak])
    if (has('comeback') && o.losses >= FX.comebackNeed) rates.push(['comeback', FX.comeback])
    if (has('team') && o.mates) rates.push(['team', FX.team])
    const kind = ({dice: 'dice', card: 'glove', machine: 'oil'} as const)[o.kind]
    if (has(kind)) rates.push([kind, FX.kind])
  } else if (o.net < 0) {
    // 退還類只取最划算的一種，不疊加，才不會輸越多賺越多
    const options: [ItemId, number][] = []
    if (has('cushion')) options.push(['cushion', FX.cushion])
    if (has('allin') && o.allIn) options.push(['allin', FX.allin])
    if (has('small') && o.stake <= o.minBet * FX.smallMax) options.push(['small', FX.small])
    if (has('taster') && o.first) options.push(['taster', FX.taster])
    options.sort((a, b) => b[1] - a[1])
    if (options.length) rates.push(options[0])
  }
  const cap = Math.floor(o.goal * FX.cap)
  const out: Effect[] = []
  for (const [id, rate] of rates) {
    const amount = Math.min(cap, Math.floor(Math.abs(o.net) * rate + 1e-6))
    if (amount <= 0) continue
    bag[id]! -= 1
    if (!bag[id]) delete bag[id]
    out.push({id, amount})
  }
  return out
}
