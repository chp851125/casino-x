import {CROSSING, LANES} from '../../config/odds/crossing'
import {runningAnimal} from '../../render/animals'
import type {Pen} from '../../render/pen'
import {G, PLAYER_COLORS} from '../../render/theme'
import {levels, riskMates, riskPanel} from '../../ui/risk'
import {button, easeOut, once, W as SW, H as SH, zone, type GameUI} from '../../ui/stage'
import type {RiskState, Run} from '../risk'
import {crossMult, HOP_MS} from './rules'

const X = 214
const Y = 14
const W = 556
const H = 466
/** 車道寬 */
const L = 96
/** 動物站的高度 */
const PY = 270
const CARS = ['#e04a54', '#3a88d8', '#e8b030', '#4aa860', '#9a60c8', '#e88040']

/** 由上往下開的車 */
function car(p: Pen, x: number, y: number, i: number) {
  const color = CARS[i % CARS.length]
  const long = i % 4 === 3 ? 26 : 0
  p.at(x, y, () => {
    p.rr(-25, -40 - long, 50, 84 + long, 11, 'rgba(0,0,0,.3)', 0)
    for (const [a, b] of [[-25, -28 - long], [19, -28 - long], [-25, 16], [19, 16]]) p.rr(a, b, 6, 17, 2, '#1c1a22', 0)
    p.rr(-22, -42 - long, 44, 84 + long, 11, color, 1.8)
    if (long) p.rr(-18, -62, 36, 66, 4, '#f0ead8', 1.2)
    p.rr(-16, 6, 32, 17, 5, '#bfe4f8', 1.2)
    if (!long) p.rr(-15, -30, 30, 11, 4, '#9cc4dc', 1)
    for (const d of [-14, 14]) p.el(d, 38, 4.4, 3, '#fff6b0', 0.8)
  })
}

const ui: GameUI<RiskState<Record<string, never>>> = {
  draw(u, v) {
    const {p, mem: m} = u
    p.rr(0, 0, SW, SH, 0, '#2c5a38', 0)
    const r = v.p[u.me]
    const level = levels(u, r, CROSSING.map(c => c.name))
    const live = r && r.phase !== 'end'
    riskPanel(u, v, {level, next: crossMult(level, Math.min(LANES, (live ? r.step : 0) + 1)), start: '出發', lose: '被撞了'})
    // 已經站上去的車道；0 是起點人行道
    const hop = r?.phase === 'move' ? Math.min(1, 1 - (r.until - u.now) / HOP_MS) : 0
    const lost = r?.phase === 'end' && r.last === 'lose'
    const at = r ? r.step + (lost ? 1 : easeOut(Math.min(1, hop * 1.7))) : 0
    const cam = Math.max(0, Math.min(LANES + 2 - W / L, at - 1.4))
    m.cam = m.cam === undefined ? cam : m.cam + (cam - m.cam) * 0.12
    const lx = (lane: number) => X + (lane - m.cam + 0.5) * L

    p.c.save()
    p.c.beginPath()
    p.c.roundRect(X, Y, W, H, 12)
    p.c.clip()
    p.rr(X, Y, W, H, 0, '#4a4852', 0)
    const walk = (lane: number, w: number) => {
      const x = lx(lane) - L / 2
      p.rr(x, Y, w, H, 0, '#7ab060', 0)
      for (let i = 0; i < 9; i++) p.el(x + 14 + ((i * 37) % (w - 24)), Y + 26 + i * 52, 9, 7, '#5a9048', 0.8)
      p.rr(x + (lane ? 0 : w - 8), Y, 8, H, 0, '#d8d0c0', 0)
    }
    walk(0, L)
    for (let i = 1; i <= LANES; i++) {
      const x = lx(i)
      if (x < X - L || x > X + W + L) continue
      if (i > 1) for (let k = 0; k < 9; k++) p.rr(x - L / 2 - 2, Y + 8 + k * 54, 4, 30, 1, '#ffffff88', 0)
      const passed = r && i <= r.step
      const target = r && i === r.step + 1 && (r.phase === 'move' || lost)
      // 斑馬線
      for (let k = 0; k < 5; k++) p.rr(x - 38, PY - 34 + k * 16, 76, 9, 1, '#ffffff30', 0)
      if (passed) {
        // 走過的車道擺上路障
        p.rr(x - 34, PY - 108, 68, 15, 3, '#e8e0d0', 1.3)
        for (let k = 0; k < 4; k++) p.poly([x - 32 + k * 17, PY - 94, x - 24 + k * 17, PY - 107, x - 17 + k * 17, PY - 107, x - 25 + k * 17, PY - 94], '#e04a44', 0)
        car(p, x, PY - 166, i)
      } else if (!target) {
        const speed = 0.16 + level * 0.05 + ((i * 37) % 10) / 90
        const span = 760
        car(p, x, Y - 100 + ((u.now * speed + i * 233) % span), i)
      }
      p.rr(x - 34, Y + H - 40, 68, 28, 7, passed ? '#2f8a5a' : 'rgba(10,8,14,.75)', 0)
      p.num(`×${crossMult(level, i).toLocaleString('en-US')}`, x, Y + H - 25, 15, passed ? '#ffffff' : G.goldHi)
    }
    walk(LANES + 1, L * 2)
    p.title('終點', lx(LANES + 1), Y + 60, 26)

    // 動物與撞上來的車
    const x = lx(at)
    const kind = [3, 0, 4, 5, 2, 1][u.me % 6]
    const hitY = PY - 380 + Math.max(0, hop - 0.25) * 520
    p.ring(x, PY + 14, 32, 11, PLAYER_COLORS[u.me], 3)
    if (lost) p.at(x, PY + 14, () => runningAnimal(p, kind, 0, 0, 1.25, 0, false), Math.PI * 0.94)
    else runningAnimal(p, kind, x, PY + 14 - Math.sin(Math.min(1, hop * 1.7) * Math.PI) * 24, 1.25, u.now / 60, r?.phase === 'move' && hop < 0.6)
    if (r && !r.safe && (r.phase === 'move' || lost)) {
      const since = lost ? u.now - r.until : 0
      const cy = lost ? hitYEnd + since * 0.5 : hitY
      if (cy < Y + H + 120) car(p, lx(r.step + 1), cy, r.step + 1)
      if (r.phase === 'move') once(u, 'horn', r.n, () => u.sfx('bell'))
    }
    if (lost && u.now - r.until < 700) {
      const q = (u.now - r.until) / 700
      for (let i = 0; i < 9; i++) p.title('✦', x + Math.cos(i * 0.7) * (20 + q * 60), PY - 10 + Math.sin(i * 0.7) * (20 + q * 50), 24 * (1 - q) + 4, '#ffe060')
    }
    p.c.restore()
    p.box(X, Y, W, H, 12, '#d9a94a', 2)
    if (r?.phase === 'end' && r.last) p.bold(r.last === 'cash' ? (r.step >= LANES ? '平安抵達！' : `收手 ×${r.mult.toLocaleString('en-US')}`) : '砰！被撞了', X + W / 2, 70, 40, r.last === 'cash' ? G.win : G.lose, 9)
    // 點馬路或按鈕都能前進
    if (r?.phase === 'live') {
      zone(u, X, Y, W, H, () => u.act({a: 'pick'}))
      button(u, X + W - 190, PY + 70, 170, 58, '前進一格 →', () => u.act({a: 'pick'}), {color: '#2f8a5a', size: 22})
    }
    riskMates(u, v, (q: Run<Record<string, never>>, mx, y) => {
      for (let i = 0; i < LANES; i++) p.rr(mx - 66 + i * 11, y - 8, 9, 16, 2, i < q.step ? '#2f9a5a' : i === q.step && q.last === 'lose' ? '#e0505a' : '#ffffff28', 0)
    })
  }
}
/** 撞擊那一刻車子的位置 */
const hitYEnd = PY - 380 + 0.75 * 520
export default ui
