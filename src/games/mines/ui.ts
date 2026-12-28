import {MINES} from '../../config/odds/mines'
import {G} from '../../render/theme'
import type {Pen} from '../../render/pen'
import {riskMates, riskPanel} from '../../ui/risk'
import {button, felt, zone, type GameUI} from '../../ui/stage'
import type {RiskState} from '../risk'
import {FLIP_MS, mineMult, type Field} from './rules'

function gem(p: Pen, x: number, y: number, s: number) {
  p.at(x, y, () => {
    p.poly([-14, -4, -8, -13, 8, -13, 14, -4, 0, 15], '#4ad0c0', 1.6)
    p.poly([-14, -4, 14, -4, 0, 15], '#2aa8a0', 0)
    p.poly([-6, -4, 6, -4, 0, 15], '#7af0e0', 0)
    p.poly([-8, -13, -3, -13, -6, -4, -14, -4], '#a8fff4', 0)
  }, 0, s)
}
function bomb(p: Pen, x: number, y: number, s: number, t: number) {
  p.at(x, y, () => {
    p.line([6, -10, 11, -17, 17, -16], '#a88050', 2.4)
    p.el(18, -16, 3 + Math.sin(t / 60), 3 + Math.sin(t / 60), '#ffb040', 0)
    p.el(0, 2, 14, 14, '#2a2632', 1.6)
    p.rr(3, -15, 8, 7, 2, '#4a4454', 1.2)
    p.el(-5, -3, 4, 3, '#ffffff66', 0)
  }, 0, s)
}

const ui: GameUI<RiskState<Field>> = {
  draw(u, v) {
    const {p} = u
    const m = u.mem
    felt(u, '#2a3a4a')
    m.mines ??= 3
    const r = v.p[u.me]
    const free = !r || r.phase === 'end'
    if (!free) m.mines = r.level
    // 地雷數
    p.title('地雷數', 108, 34, 19)
    button(u, 20, 52, 44, 46, '−', () => (m.mines = Math.max(1, m.mines - 1)), {on: free, size: 26})
    p.rr(70, 52, 76, 46, 8, '#160c10', 1.4)
    p.num(m.mines, 108, 76, 30)
    button(u, 152, 52, 44, 46, '＋', () => (m.mines = Math.min(24, m.mines + 1)), {on: free, size: 22})
    MINES.quick.forEach((n, i) => button(u, 20 + (i % 3) * 60, 108 + Math.floor(i / 3) * 42, 56, 36, String(n), () => (m.mines = n), {on: free, size: 17, color: n === m.mines ? '#a83038' : ''}))
    const safe = 25 - m.mines - (free ? 0 : r.step)
    p.text(`剩 ${safe} 格安全`, 108, 210, 14)
    p.text(`下一格平安 ${Math.round((safe / (25 - (free ? 0 : r.step))) * 100)}%`, 108, 234, 14, '#a8e8b8')
    riskPanel(u, v, {level: m.mines, next: mineMult(m.mines, free ? 1 : r.step + 1), lose: '踩到地雷'})
    // 5×5
    const X = 246
    const Y = 22
    const C = 99
    for (let i = 0; i < MINES.cells; i++) {
      const x = X + (i % 5) * C
      const y = Y + Math.floor(i / 5) * C
      const open = r?.data.open.includes(i)
      const turning = r?.phase === 'move' && r.data.at === i
      const k = turning ? Math.min(1, 1 - (r.until - u.now) / FLIP_MS) : 1
      const isMine = r?.phase === 'end' && r.data.mines.includes(i)
      const live = r?.phase === 'live' && !open
      const over = live && zone(u, x, y, C - 8, C - 8, () => {
        u.act({a: 'pick', i})
        u.sfx('click')
      })
      const shown = (open && !turning) || isMine
      p.at(x + (C - 8) / 2, y + (C - 8) / 2, () => {
        const h = (C - 8) / 2
        p.rr(-h, -h, h * 2, h * 2, 12, shown ? (isMine ? (open ? '#a8303a' : '#4a2a34') : '#1a4a4a') : over ? '#7a96b4' : '#56718e', 2)
        if (!shown) p.rr(-h + 5, -h + 5, h * 2 - 10, h - 6, 8, 'rgba(255,255,255,.13)', 0)
      }, 0, turning ? 1 - k * 0.5 : 1)
      if (isMine) p.alpha(open ? 1 : 0.7, () => bomb(p, x + 45.5, y + 46, open ? 1.7 : 1.3, u.now))
      else if (open && !turning) gem(p, x + 45.5, y + 46, 1.6)
    }
    if (r?.phase === 'end' && r.last === 'cash') p.bold(`收手 ×${r.mult.toLocaleString('en-US')}`, X + 245, 262, 48, G.win, 9)
    riskMates(u, v, (q, x, y) => {
      for (let i = 0; i < 25; i++) p.rr(x - 16 + (i % 5) * 6.6, y - 16 + Math.floor(i / 5) * 6.6, 5.8, 5.8, 1, q.phase === 'end' && q.data.mines.includes(i) ? '#e0505a' : q.data.open.includes(i) ? '#4ad0c0' : '#ffffff30', 0)
    })
  }
}
export default ui
