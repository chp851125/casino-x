import {fmt} from '../core/money'
import {G, PLAYER_COLORS} from '../render/theme'
import {W, type Stage} from './stage'

/** 各玩各的遊戲：右側顯示同桌其他人的進度。 */
export function mates<T extends {stake: number}>(u: Stage, all: Record<number, T>, text: (p: T) => string, mini?: (p: T, x: number, y: number) => void) {
  const list = Object.entries(all).filter(([s]) => Number(s) !== u.me)
  const x = W - 178
  const {p} = u
  p.rr(x, 16, 162, 460, 10, 'rgba(20,8,8,.5)', 0)
  p.title('同桌', x + 81, 36, 16)
  if (!list.length) p.text('目前只有你', x + 81, 70, 13, '#cdb48a')
  list.forEach(([slot, q], i) => {
    const y = 56 + i * 84
    const color = PLAYER_COLORS[Number(slot)]
    p.rr(x + 7, y, 148, 76, 7, 'rgba(255,240,200,.07)', 0)
    p.rr(x + 7, y, 4, 76, 2, color, 0)
    p.text(u.name(Number(slot)), x + 19, y + 14, 14, color, 'left', undefined, 80)
    p.text(fmt(q.stake), x + 149, y + 14, 12, G.text, 'right', undefined, 60)
    mini?.(q, x + 81, y + 40)
    p.text(text(q), x + 81, y + 64, 13, G.cream, 'center', undefined, 138)
  })
}
