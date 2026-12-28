import type {Card} from '../core/cards'
import {fmt} from '../core/money'
import type {RoundState} from '../games/round'
import {G, PLAYER_COLORS} from '../render/theme'
import {betZone, type Stage} from './stage'

const DEAL = 260
const GAP = 130

/** 發牌動畫：新出現的牌從右上角的牌盒飛過來，蓋著的牌知道內容後翻開。 */
export function hand(u: Stage, id: string, cards: (Card | null)[], cx: number, y: number, s = 1, {gap = 30 * s, from = [700, 30] as [number, number]} = {}) {
  const seen: Record<string, {t: number; known: boolean; flip: number}> = (u.mem.cards ??= {})
  const first = !u.mem.opened || u.now - u.mem.opened < 60
  u.mem.opened ??= u.now
  let fresh = 0
  cards.forEach((c, i) => {
    const k = `${id}/${i}`
    let q = seen[k]
    if (!q) {
      q = seen[k] = {t: first ? 0 : Math.max(u.now, u.mem.nextCard ?? 0), known: !!c, flip: 0}
      if (!first) u.mem.nextCard = q.t + GAP
      fresh++
    }
    if (c && !q.known) {
      q.known = true
      q.flip = u.now
      u.sfx('card')
    }
    const go = Math.min(1, Math.max(0, (u.now - q.t) / DEAL))
    if (go <= 0) return
    if (go < 1) u.sfx('card', 110)
    const e = 1 - (1 - go) ** 3
    const x = cx + (i - (cards.length - 1) / 2) * gap
    u.p.card(from[0] + (x - from[0]) * e, from[1] + (y - from[1]) * e, c, s, q.flip ? Math.min(1, (u.now - q.flip) / 320) : go < 1 && c ? go : 1)
  })
  // 換局後清掉舊紀錄，避免一直變大
  if (fresh && Object.keys(seen).length > 400) for (const k of Object.keys(seen).slice(0, 200)) delete seen[k]
}

/** 牌盒 */
export function shoe(u: Stage, x = 716, y = 34) {
  u.p.at(x, y, () => {
    for (let i = 3; i >= 0; i--) u.p.rr(-24 + i * 2, -18 - i * 2, 44, 34, 4, i ? '#f4ead2' : '#7a2430', 1.2)
    u.p.rr(-30, -8, 58, 30, 5, '#2c1a14', 1.6)
    u.p.box(-26, -4, 50, 22, 3, '#d9a94a99', 1)
  }, 0.12)
}

/** 莊家標籤 */
export function tag(u: Stage, text: string, x: number, y: number, color: string = G.cream, size = 17) {
  u.p.c.font = `bold ${size}px sans-serif`
  const w = u.p.c.measureText(text).width + 26
  u.p.rr(x - w / 2, y - size * 0.85, w, size * 1.7, size * 0.85, 'rgba(20,8,8,.75)', 0)
  u.p.text(text, x, y + 0.5, size, color)
}

/** 自己的押注框；同桌其他人的注由右側欄顯示。 */
export function myBet(u: Stage, v: RoundState, key: string, x: number, y: number, w: number, h: number, label: string, sub = '', color = '#00000040') {
  betZone(u, v, key, x, y, w, h, {label, sub, size: 21, color, chips: [x + w - 30, y + h / 2 - 5]})
}

/** 押注階段右側欄要顯示的「還沒發牌」的人 */
export const waiting = (v: RoundState): Record<number, {stake: number}> => {
  const out: Record<number, {stake: number}> = {}
  for (const b of v.bets) (out[b.slot] ??= {stake: 0}).stake += b.amt
  return out
}

/** 結算文字與顏色 */
export function outcome(stake: number, back: number): [string, string] {
  const net = back - stake
  return net > 0 ? [`贏 ${fmt(net)}`, G.win] : net < 0 ? [`輸 ${fmt(-net)}`, G.lose] : ['平手退回', G.cream]
}
export const slotColor = (slot: number) => PLAYER_COLORS[slot]
