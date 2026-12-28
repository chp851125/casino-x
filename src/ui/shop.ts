import {chipPrice, ITEMS, itemInfo, type ItemId} from '../config/items'
import {goalOf} from '../config/balance'
import {crewOf, type Shared} from '../core/casino'
import {fmt} from '../core/money'
import {h} from './dom'

const TONE = {auto: '#2f7a55', use: '#a83a3a', next: '#3a62a8'} as const
const KIND = {auto: '自動生效', use: '自己使用', next: '明天生效'} as const

export const itemIcon = (id: ItemId) => h('i', {class: 'item-icon', style: `--c:${TONE[itemInfo(id).kind]}`}, itemInfo(id).icon)

/** 商店：每個道具都標出兩種價格與目前持有次數。 */
export function shopView(s: Shared, buy: (id: ItemId, pay: 'tickets' | 'chips') => void): HTMLElement {
  const next = goalOf(s.day + 1, crewOf(s)) + s.owed
  return h(
    'div',
    {class: 'shop'},
    h('header', {},
      h('h2', {}, '道具商店'),
      h('span', {}, '票券 ', h('strong', {}, `${s.tickets} 張`)),
      h('span', {}, '共用籌碼 ', h('strong', {}, fmt(s.wallet))),
      h('span', {}, `明天要還 `, h('strong', {}, fmt(next)))
    ),
    h('div', {class: 'items'},
      ...ITEMS.filter(i => !i.timed || s.mode === 'normal').map(i => {
        const have = s.bag[i.id] ?? 0
        const full = have + i.uses > i.max
        const price = chipPrice(i, goalOf(s.day + 1, crewOf(s)))
        return h('article', {class: have ? 'owned' : ''},
          itemIcon(i.id),
          h('div', {}, h('b', {}, i.name), h('small', {}, have ? `持有 ${have} 次` : KIND[i.kind])),
          h('p', {}, i.desc),
          h('footer', {},
            h('button', {type: 'button', disabled: full || s.tickets < i.tickets, onClick: () => buy(i.id, 'tickets')}, full ? '已達上限' : `${i.tickets} 票券`),
            h('button', {type: 'button', disabled: full || s.wallet - price < s.minBet, onClick: () => buy(i.id, 'chips')}, full ? '—' : `${fmt(price)} 籌碼`)
          ))
      })
    )
  )
}

/** 身上的道具：要自己按的是按鈕，其他只顯示剩餘次數。 */
export function bagView(s: Shared, use: (id: ItemId) => void, onlyUsable = false): HTMLElement[] {
  return ITEMS.filter(i => s.bag[i.id] && (!onlyUsable || i.kind === 'use')).map(i =>
    i.kind === 'use'
      ? h('button', {type: 'button', title: i.desc, onClick: () => use(i.id)}, itemIcon(i.id), `使用${i.name} ×${s.bag[i.id]}`)
      : h('span', {class: 'card', title: i.desc}, itemIcon(i.id), `${i.name} ×${s.bag[i.id]}`)
  )
}
