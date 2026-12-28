import {RACERS} from '../../config/odds/race'
import {runningAnimal} from '../../render/animals'
import {G} from '../../render/theme'
import {betZone, once, progress, roundBar, W, H, type GameUI} from '../../ui/stage'
import type {RoundState} from '../round'
import {RACE_MS, runner, type Race} from './rules'

const LX = 96
const LW = 772
const ui: GameUI<RoundState<Race>> = {
  draw(u, v) {
    const {p} = u
    p.rr(0, 0, W, H, 0, '#3f7a42', 0)
    const k = progress(u, v, RACE_MS)
    const racing = v.phase === 'reveal'
    const r = v.result
    // 看台
    p.rr(0, 0, W, 44, 0, '#5a1a26', 0)
    for (let i = 0; i < 64; i++) p.el(8 + i * 15.2, 27 + (i % 3) * 5 - (racing ? Math.abs(Math.sin(u.now / 130 + i)) * 6 : 0), 6, 7, ['#d8465a', '#3a78d4', '#e0a020', '#3aa86a', '#9a5ad0', '#e8dcc0'][(i * 7) % 6], 0)
    p.rr(0, 38, W, 7, 0, '#fff6df', 0)
    RACERS.forEach((a, i) => {
      const y = 50 + i * 45
      p.rr(10, y, W - 20, 42, 5, i % 2 ? '#c0925c' : '#cda06a', 0)
      for (let q = 0; q < 26; q++) p.el(30 + ((q * 97 + i * 31) % 910), y + 6 + ((q * 13) % 30), 2, 1, '#a87a48', 0)
      p.rr(14, y + 9, 62, 24, 5, 'rgba(40,20,10,.75)', 0)
      p.text(a.name, 45, y + 22, 15, '#ffffff')
    })
    for (let i = 0; i < 24; i++) p.rr(LX + LW + (i % 2) * 7, 50 + i * 11.1, 7, 11.1, 0, i % 2 ? '#ffffff' : '#ffffff', 0)
    for (let i = 0; i < 24; i++) p.rr(LX + LW + ((i + 1) % 2) * 7, 50 + i * 11.1, 7, 11.1, 0, '#2a2430', 0)
    RACERS.forEach((_, i) => {
      const at = r && (racing || v.phase === 'bet') ? runner(r, i, racing ? k : 1) : 0
      const x = LX + at * (LW - 22)
      const y = 50 + i * 45
      if (racing && at < 1) for (let q = 1; q < 4; q++) p.el(x - 26 - q * 9, y + 36 - ((u.now / 60 + q * 5) % 7), 5 - q, 3, 'rgba(240,220,180,.6)', 0)
      runningAnimal(p, i, x, y + 38, 0.86, u.now / (i === 5 ? 90 : 62) + i, racing && at < 1)
      if (r && k > 0.86 && r.order[0] === i) p.bold('冠軍！', x - 74, y + 22, 21, G.win, 5)
    })
    if (racing) {
      once(u, 'gun', v.n, () => u.sfx('gate'))
      if (k < 0.9) u.sfx('dice', 420)
      once(u, 'finish', k > 0.86 ? v.n : -v.n, () => k > 0.86 && u.sfx('bell'))
    }
    RACERS.forEach((a, i) => {
      const x = 14 + i * 156
      betZone(u, v, String(i), x, 330, 150, 146, {color: '#2a1512dd', win: racing && !!r && k > 0.86 && r.order[0] === i, chips: [x + 75, 446]})
      runningAnimal(p, i, x + 38, 378, 0.72, 0, false)
      p.title(a.name, x + 104, 352, 20, '#ffffff')
      p.num(`×${a.pays}`, x + 104, 382, 25)
      p.text(`勝率 ${a.weight}%`, x + 75, 410, 12, '#cdb48a')
    })
    roundBar(u, v, {go: '起跑', busy: k > 0.86 ? '抵達終點！' : '比賽進行中…'})
  }
}
export default ui
