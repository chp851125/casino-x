import {MACHINES} from '../../config/odds/slots'
import {fmt} from '../../core/money'
import {mix, TAU, type Pen} from '../../render/pen'
import {G} from '../../render/theme'
import {mates} from '../../ui/mates'
import {button, felt, once, type GameUI, type Stage} from '../../ui/stage'
import {SPIN_MS, type SlotsState} from './rules'

const BODY = ['#a82a32', '#1f6b5a', '#4a2f86']
const STOP = [0.45, 0.68, 0.92]

export function symbol(p: Pen, i: number, x: number, y: number, s: number) {
  p.at(x, y, () => {
    switch (i) {
      case 0:
        p.line([-9, 8, 0, -20, 11, 6], '#3a7a3a', 3)
        p.poly([0, -20, 14, -24, 10, -14], '#4a9a4a', 1)
        p.el(-9, 12, 10, 10, '#d8323a')
        p.el(11, 10, 10, 10, '#d8323a')
        return
      case 1:
        p.at(0, 0, () => {
          p.el(0, 0, 21, 15, '#f2d23a')
          p.el(20, 0, 5, 4, '#e0b820', 1)
        }, -0.4)
        return
      case 2:
        for (const [a, b] of [[-10, -6], [0, -6], [10, -6], [-5, 4], [5, 4], [0, 14]]) p.el(a, b, 7, 7, '#8a4ab8', 1.1)
        p.line([0, -12, 2, -22], '#3a7a3a', 3)
        return
      case 3:
        p.c.beginPath()
        p.c.moveTo(-18, 12)
        p.c.quadraticCurveTo(-11, 6, -11, -6)
        p.c.quadraticCurveTo(-9, -20, 0, -20)
        p.c.quadraticCurveTo(9, -20, 11, -6)
        p.c.quadraticCurveTo(11, 6, 18, 12)
        p.c.closePath()
        p.fill('#e8b430', -18, -20, 36, 32)
        p.el(0, 16, 5, 5, '#b07a1a', 1.2)
        return
      case 4: {
        const pts: number[] = []
        for (let k = 0; k < 10; k++) pts.push(Math.cos(-Math.PI / 2 + (k * TAU) / 10) * (k % 2 ? 9 : 22), Math.sin(-Math.PI / 2 + (k * TAU) / 10) * (k % 2 ? 9 : 22))
        p.poly(pts, '#ffcf3a')
        return
      }
      case 5:
        p.rr(-24, -11, 48, 22, 4, '#2a2a3a', 1.6)
        p.text('BAR', 0, 1, 17, '#ffffff', 'center', 'Georgia,serif')
        return
      case 6:
        p.bold('7', 0, 2, 46, '#e8323a', 5, 'center', 'Georgia,serif')
        return
      case 7:
        p.poly([-20, -7, -11, -18, 11, -18, 20, -7, 0, 19], '#5ad0f0')
        p.line([-20, -7, 20, -7], '#e8fbff', 1.6)
        p.line([-8, -7, 0, 17, 8, -7, 0, -17, -8, -7], '#e8fbff', 1.2)
    }
  }, 0, s)
}

function reels(u: Stage, x: number, y: number, machine: number, result: number[], k: number, n: number) {
  const {p} = u
  for (let i = 0; i < 3; i++) {
    const cx = x + i * 118
    p.rr(cx, y, 108, 186, 8, '#fffdf4', 1.6)
    const done = k >= STOP[i]
    if (n) once(u, `stop${i}`, done ? n : -n, () => done && u.sfx('stop', 10))
    // 停下前快速捲動，最後一小段滑到定位
    const left = done ? 0 : Math.max(0, STOP[i] - k)
    const travel = left * (left < 0.12 ? 26 : 34) + (done ? 0 : 0)
    const base = Math.floor(travel)
    p.clip(cx, y, 108, 186, 8, () => {
      for (let r = -2; r <= 2; r++) {
        const idx = r - base
        const sym = idx === 0 ? result[i] : fake(machine, i, n, idx)
        symbol(p, sym, cx + 54, y + 93 + (r + (travel - base)) * 64, 1.15)
      }
      const g = p.c.createLinearGradient(0, y, 0, y + 186)
      g.addColorStop(0, 'rgba(40,16,10,.62)')
      g.addColorStop(0.3, 'rgba(40,16,10,0)')
      g.addColorStop(0.7, 'rgba(40,16,10,0)')
      g.addColorStop(1, 'rgba(40,16,10,.62)')
      p.c.fillStyle = g
      p.c.fillRect(cx, y, 108, 186)
    })
  }
  p.poly([x - 16, y + 83, x - 2, y + 93, x - 16, y + 103], G.gold, 1.2)
  p.poly([x + 360, y + 83, x + 346, y + 93, x + 360, y + 103], G.gold, 1.2)
}
/** 上下陪襯的圖案，用位置算出固定的內容才不會每幀跳動。 */
function fake(machine: number, reel: number, n: number, idx: number) {
  const w = MACHINES[machine].weights
  let h = Math.imul(idx * 31 + reel * 7 + n * 101 + 17, 2654435761) >>> 0
  h = (h ^ (h >>> 15)) % w.reduce((a, b) => a + b, 0)
  for (let i = 0; i < w.length; i++) if ((h -= w[i]) < 0) return i
  return 0
}

const ui: GameUI<SlotsState> = {
  draw(u, v) {
    const {p} = u
    felt(u, '#4a1520')
    const mine = v.p[u.me]
    const busy = !!mine?.busy
    u.mem.machine ??= mine?.machine ?? 0
    const m: number = u.mem.machine
    MACHINES.forEach((q, i) => {
      button(u, 28 + i * 242, 18, 228, 46, `${q.name}`, () => (u.mem.machine = i), {on: !busy, color: i === m ? BODY[i] : '#33201c', size: 18})
      if (i === m) p.box(28 + i * 242, 18, 228, 46, 9, G.goldHi, 3)
    })
    p.text(MACHINES[m].about, 384, 80, 14, '#ffe9b0')
    // 機台
    p.shadow(372, 474, 300, 14)
    p.rr(92, 104, 560, 366, [44, 44, 16, 16], BODY[m], 2.5)
    p.rr(108, 118, 528, 50, [30, 30, 8, 8], mix(BODY[m], '#ffe08a', 0.3), 1.6)
    p.title(MACHINES[m].name, 372, 145, 30, '#fff6d0')
    for (let i = 0; i < 22; i++) {
      const lit = (i + Math.floor(u.now / (busy ? 90 : 420))) % 3 === 0
      const x = 118 + i * 24.2
      p.el(x, 176, 4, 4, lit ? '#fff3b0' : '#7a5a2a', 0)
      p.el(x, 392, 4, 4, lit ? '#fff3b0' : '#7a5a2a', 0)
    }
    p.rr(180, 186, 384, 200, 12, G.gold, 2)
    const same = mine && mine.machine === m
    const k = same ? 1 - Math.max(0, mine.until - u.now) / SPIN_MS : 1
    reels(u, 195, 193, m, same ? mine.reels : [6, 6, 6], k, same ? mine.n : 0)
    if (same) once(u, 'spin', mine.n, () => u.sfx('lever'))
    const won = same && !busy && mine.mult > 0
    if (won && Math.floor(u.now / 240) % 2) p.box(186, 248, 372, 76, 10, '#ffe06a', 5)
    p.rr(150, 404, 270, 50, 9, '#1a0a0a', 1.5)
    p.title(busy ? '轉動中…' : won ? `中獎 ×${mine.mult}　${fmt(Math.floor(mine.stake * mine.mult + 1e-6))}` : mine && same ? '再試一次' : '祝你好運', 285, 430, 20, won ? G.win : '#ffcf8a')
    // 拉桿
    const pull = busy && same ? Math.sin(Math.min(1, k * 4) * Math.PI) : 0
    p.rr(652, 250, 22, 60, 6, '#8a8a98', 1.6)
    p.line([668, 280, 694, 190 + pull * 170], '#c8c8d4', 11)
    p.el(694, 182 + pull * 176, 20, 20, '#e0403c', 1.8)
    button(u, 434, 404, 178, 50, '拉　桿', () => u.act({a: 'spin', m, n: u.amount}), {on: !busy && u.wallet > 0, primary: true, size: 22})
    if (!busy) u.zones.push({x: 660, y: 150, w: 70, h: 160, fn: () => u.act({a: 'spin', m, n: u.amount})})
    mates(u, v.p, q => (q.busy ? '轉動中…' : q.mult ? `中 ×${q.mult}` : '沒中'), (q, x, y) => q.reels.forEach((r, i) => !q.busy && symbol(p, r, x + (i - 1) * 32, y, 0.5)))
  }
}
export default ui
