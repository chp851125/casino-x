import {fmt, times} from '../core/money'
import type {RiskState, Run} from '../games/risk'
import {G} from '../render/theme'
import {mates} from './mates'
import {button, once, type Stage} from './stage'

/** 一步步往前的遊戲共用的左側面板：狀態、下一格倍率、開始與收手。 */
export function riskPanel<D>(u: Stage, v: RiskState<D>, {x = 20, y = 300, w = 176, start = '開始', level, next, lose}: {x?: number; y?: number; w?: number; start?: string; level: number; next: number; lose: string}) {
  const {p} = u
  const r = v.p[u.me]
  const live = r && r.phase !== 'end'
  p.rr(x, y, w, 112, 10, 'rgba(12,6,10,.6)', 0)
  if (live) {
    p.text('目前倍率', x + w / 2, y + 18, 13)
    p.num(`×${r.mult.toLocaleString('en-US')}`, x + w / 2, y + 48, 32)
    p.text(`下一步 ×${next.toLocaleString('en-US')}`, x + w / 2, y + 80, 14, '#a8e8b8')
    p.text(`下注 ${fmt(r.stake)}`, x + w / 2, y + 99, 12, '#cdb48a')
  } else if (r?.last) {
    const won = r.last === 'cash'
    p.title(won ? '收手成功' : lose, x + w / 2, y + 30, 22, won ? G.win : G.lose)
    p.num(won ? `+${fmt(times(r.stake, r.mult) - r.stake)}` : `−${fmt(r.stake)}`, x + w / 2, y + 70, 26, won ? G.win : G.lose)
  } else {
    p.text('第一步的倍率', x + w / 2, y + 34, 14)
    p.num(`×${next}`, x + w / 2, y + 68, 28)
  }
  if (r) once(u, 'risk', `${r.n}/${r.step}/${r.phase}`, () => r.phase === 'live' && r.step ? u.sfx('step') : r.last === 'lose' && u.sfx('boom'))
  if (live) button(u, x, y + 122, w, 62, `收手 ${fmt(times(r.stake, r.mult))}`, () => u.act({a: 'cash'}), {on: r.phase === 'live' && r.step > 0, primary: true, size: 20})
  else button(u, x, y + 122, w, 62, start, () => u.act({a: 'start', k: level, n: u.amount}), {on: u.wallet > 0, primary: true, size: 24})
}
/** 難度按鈕 */
export function levels<D>(u: Stage, r: Run<D> | undefined, names: string[], x = 20, y = 52, w = 176) {
  const {mem: m, p} = u
  m.level ??= 0
  const free = !r || r.phase === 'end'
  if (!free) m.level = r.level
  p.title('難度', x + w / 2, y - 18, 19)
  names.forEach((name, i) => {
    button(u, x, y + i * 52, w, 46, name, () => (m.level = i), {on: free || i === r.level, size: 18, color: i === m.level ? ['#2f8a5a', '#c08a20', '#c05a2a', '#a82a44'][i] : ''})
    if (i === m.level) p.box(x, y + i * 52, w, 46, 9, G.goldHi, 3)
  })
  return m.level as number
}
export const riskMates = <D>(u: Stage, v: RiskState<D>, mini?: (r: Run<D>, x: number, y: number) => void) =>
  mates(u, v.p, r => (r.phase !== 'end' ? `第 ${r.step} 步 ×${r.mult}` : r.last === 'cash' ? `收手 ×${r.mult}` : r.last === 'lose' ? '失敗了' : '已退回'), mini)
