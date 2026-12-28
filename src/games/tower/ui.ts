import {TOWER, TOWER_FLOORS} from '../../config/odds/tower'
import {drawPerson} from '../../render/person'
import {G, PLAYER_COLORS} from '../../render/theme'
import {levels, riskMates, riskPanel} from '../../ui/risk'
import {felt, zone, type GameUI} from '../../ui/stage'
import type {RiskState} from '../risk'
import {STEP_MS, towerMult, type Climb} from './rules'

const X = 250
const W = 420
const BASE = 478
const FH = 51

const ui: GameUI<RiskState<Climb>> = {
  draw(u, v) {
    const {p} = u
    felt(u, '#1e2448')
    const r = v.p[u.me]
    const level = levels(u, r, TOWER.map(t => t.name))
    const t = TOWER[level]
    const step = r && r.phase !== 'end' ? r.step : 0
    riskPanel(u, v, {level, next: towerMult(level, Math.min(TOWER_FLOORS, step + 1)), lose: '踩到陷阱'})
    // 塔身
    for (let i = 0; i < 30; i++) p.el(214 + ((i * 83) % 540), 20 + ((i * 57) % 300), 1.3, 1.3, '#ffffff66', 0)
    p.poly([X - 34, 66, X + W / 2, 10, X + W + 34, 66], '#a8303a', 2)
    p.rr(X - 22, 62, W + 44, BASE - 50, 6, '#7a6248', 2)
    p.rr(X - 44, BASE + 10, W + 88, 22, 4, '#5a4634', 1.6)
    for (let f = 0; f < TOWER_FLOORS; f++) {
      const y = BASE - (f + 1) * FH
      const on = r?.phase === 'live' && f === r.step
      const past = r && f < r.data.picks.length
      p.rr(X - 14, y + 2, W + 28, FH - 5, 4, on ? '#c8923a' : '#4a3a30', 1)
      p.num(`×${towerMult(level, f + 1).toLocaleString('en-US')}`, X + W + 34, y + 24, 16, r && r.phase !== 'end' && f < r.step ? G.win : '#e8d8b0', 'left')
      const w = W / t.cols
      for (let c = 0; c < t.cols; c++) {
        const x = X + c * w + 4
        const known = r && r.data.traps[f]
        const trap = known && r.data.traps[f].includes(c)
        const mine = past && r.data.picks[f] === c
        const over = on && zone(u, x, y + 5, w - 8, FH - 12, () => {
          u.act({a: 'pick', i: c})
          u.sfx('click')
        })
        const moving = mine && r.phase === 'move' && f === r.step
        p.rr(x, y + 5, w - 8, FH - 12, 6, moving ? '#e8c060' : mine ? (trap ? '#b02a38' : '#2f9a5a') : over ? '#ffe0a0' : on ? '#e0b060' : '#2a2230', 1.2)
        if (trap && r.phase === 'end') {
          const cx = x + (w - 8) / 2
          for (let k = -2; k <= 2; k++) p.poly([cx + k * 13 - 6, y + 40, cx + k * 13, y + 14, cx + k * 13 + 6, y + 40], mine ? '#ffffff' : '#8a8494', 0.8)
        } else if (on) p.title('？', x + (w - 8) / 2, y + 26, 22, '#5a3a1a')
      }
    }
    // 人偶站在目前的格子上
    if (r) {
      const n = r.phase === 'move' ? r.data.picks.length : Math.min(r.data.picks.length, r.phase === 'end' ? r.data.picks.length : r.step)
      const spot = (i: number): [number, number] => (i <= 0 ? [X + W / 2, BASE + 12] : [X + (r.data.picks[i - 1] + 0.5) * (W / t.cols), BASE - (i - 1) * FH - 9])
      const k = r.phase === 'move' ? Math.min(1, 1 - (r.until - u.now) / STEP_MS) : 1
      const [ax, ay] = spot(n - 1)
      const [bx, by] = spot(n)
      const fell = r.last === 'lose'
      p.at(ax + (bx - ax) * k, ay + (by - ay) * k - Math.sin(k * Math.PI) * 26, () => drawPerson(p, 0, 0, PLAYER_COLORS[u.me]), fell ? 1.3 : 0, 0.56)
    }
    if (r?.phase === 'end' && r.last) p.bold(r.last === 'cash' ? (r.step >= TOWER_FLOORS ? '登頂！' : `收手 ×${r.mult.toLocaleString('en-US')}`) : '掉下去了', X + W / 2, 40, 34, r.last === 'cash' ? G.win : G.lose, 8)
    riskMates(u, v, (q, x, y) => {
      for (let i = 0; i < TOWER_FLOORS; i++) p.rr(x - 46 + i * 11.6, y - 9, 9.6, 18, 2, i < q.step ? '#2f9a5a' : i === q.data.picks.length - 1 && q.last === 'lose' ? '#e0505a' : '#ffffff28', 0)
    })
  }
}
export default ui
