import {TICKETS} from '../../config/odds/scratch'
import {fmt} from '../../core/money'
import {mix, type Pen} from '../../render/pen'
import {G} from '../../render/theme'
import {mates} from '../../ui/mates'
import {button, felt, type GameUI, type Stage} from '../../ui/stage'
import type {ScratchCard, ScratchState} from './rules'

const COLORS = ['#c8323a', '#c8861a', '#2a7a5a']
const X = 200
const Y = 92
const CW = 392
const CH = 372

/** 各票面要刮的格子位置 */
function boxes(kind: number): [number, number, number, number][] {
  if (kind === 0) return Array.from({length: 9}, (_, i) => [X + 34 + (i % 3) * 110, Y + 96 + Math.floor(i / 3) * 86, 104, 80])
  if (kind === 1) return Array.from({length: 8}, (_, i) => (i < 2 ? [X + 84 + i * 116, Y + 104, 108, 70] : [X + 26 + ((i - 2) % 3) * 116, Y + 206 + Math.floor((i - 2) / 3) * 78, 108, 72]))
  return Array.from({length: 9}, (_, i) => [X + 24 + (i % 3) * 88, Y + 96 + Math.floor(i / 3) * 86, 82, 80])
}

/** 銀漆畫在另一張畫布上，刮過的地方擦成透明。 */
function coat(kind: number) {
  const img = document.createElement('canvas')
  img.width = 960
  img.height = 540
  const c = img.getContext('2d')!
  for (const [x, y, w, h] of boxes(kind)) {
    const g = c.createLinearGradient(x, y, x + w, y + h)
    g.addColorStop(0, '#d8d8e0')
    g.addColorStop(0.5, '#a8a8b4')
    g.addColorStop(1, '#c4c4ce')
    c.fillStyle = g
    c.beginPath()
    c.roundRect(x, y, w, h, 8)
    c.fill()
    c.fillStyle = 'rgba(255,255,255,.35)'
    for (let i = -h; i < w; i += 14) c.fillRect(x + Math.max(0, i), y + ((i + h) % h), 7, 2)
    c.fillStyle = 'rgba(80,80,100,.55)'
    c.font = 'bold 24px serif'
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    c.fillText('刮', x + w / 2, y + h / 2)
  }
  return img
}

function face(p: Pen, q: {kind: number; cells: string[]; print: string[]; mult: number; done: boolean}, now: number) {
  boxes(q.kind).forEach(([x, y, w, h], i) => {
    const text = q.cells[i]
    let hit = q.done && q.mult > 0
    if (q.kind === 0) hit &&= text === `×${q.mult}`
    if (q.kind === 1) hit &&= i < 2 ? q.cells.slice(2).some(c => c.split('|')[0] === text && c.endsWith(`×${q.mult}`)) : q.cells.slice(0, 2).includes(text.split('|')[0])
    if (q.kind === 2) hit &&= q.print[Math.floor(i / 3)] === `×${q.mult}`
    p.rr(x, y, w, h, 8, hit && Math.floor(now / 250) % 2 ? '#ffe68a' : '#fff8e2', 1.4)
    if (q.kind === 2) {
      if (text === '金') {
        p.poly([x + 16, y + 56, x + 26, y + 26, x + w - 26, y + 26, x + w - 16, y + 56], '#f0b830', 1.8)
        p.title('金', x + w / 2, y + 42, 20, '#7a4a10')
      } else p.el(x + w / 2, y + h / 2, 21, 15, '#9a948c', 1.6)
    } else if (q.kind === 1 && i >= 2) {
      const [n, m] = text.split('|')
      p.num(n, x + w / 2, y + 28, 32, '#3a2018')
      p.num(m, x + w / 2, y + 57, 17, '#c8323a')
    } else p.num(text, x + w / 2, y + h / 2, q.kind === 1 ? 36 : 31, q.kind === 1 ? '#c8323a' : '#3a2018')
  })
}

function scratching(u: Stage, q: ScratchCard) {
  const m = u.mem
  if (m.n !== q.n) {
    m.n = q.n
    m.coat = coat(q.kind)
    m.left = new Set<number>()
    boxes(q.kind).forEach((_, i) => {
      for (let k = 0; k < 20; k++) m.left.add(i * 20 + k)
    })
    m.total = m.left.size
    m.from = null
  }
  if (q.done) return
  const {x, y, down} = u.mouse
  if (down) {
    const c = (m.coat as HTMLCanvasElement).getContext('2d')!
    c.globalCompositeOperation = 'destination-out'
    c.lineWidth = 34
    c.lineCap = 'round'
    c.beginPath()
    c.moveTo(m.from?.[0] ?? x, m.from?.[1] ?? y)
    c.lineTo(x + 0.1, y)
    c.stroke()
    // 用取樣點估算刮開多少
    const list = boxes(q.kind)
    for (const id of m.left as Set<number>) {
      const [bx, by, bw, bh] = list[Math.floor(id / 20)]
      const k = id % 20
      const px = bx + ((k % 5) + 0.5) * (bw / 5)
      const py = by + (Math.floor(k / 5) + 0.5) * (bh / 4)
      if (near(px, py, m.from ?? [x, y], [x, y]) < 19) {
        m.left.delete(id)
        u.sfx('scratch', 60)
      }
    }
    m.from = [x, y]
    if (m.left.size < m.total * 0.22 && m.sent !== q.n) {
      m.sent = q.n
      u.act({a: 'done'})
    }
  } else m.from = null
}
function near(px: number, py: number, a: number[], b: number[]) {
  const dx = b[0] - a[0]
  const dy = b[1] - a[1]
  const k = Math.max(0, Math.min(1, ((px - a[0]) * dx + (py - a[1]) * dy) / (dx * dx + dy * dy || 1)))
  return Math.hypot(px - a[0] - dx * k, py - a[1] - dy * k)
}

const ui: GameUI<ScratchState> = {
  draw(u, v) {
    const {p} = u
    felt(u, '#3a2a5a')
    const q = v.p[u.me]
    const holding = q && !q.done
    p.title('買一張', 104, 44, 22)
    TICKETS.forEach((t, i) => {
      const y = 72 + i * 134
      p.rr(26, y, 156, 122, 9, COLORS[i], 1.8)
      p.rr(32, y + 6, 144, 110, 6, mix(COLORS[i], '#ffffff', 0.1), 0)
      p.title(t.name, 104, y + 28, 21, '#ffffff')
      p.text(`最高 ×${t.prizes.at(-1)![0]}`, 104, y + 55, 14, '#ffe9b0')
      button(u, 42, y + 74, 124, 36, '購買', () => u.act({a: 'buy', k: i, n: u.amount}), {on: !holding && u.wallet > 0, primary: true})
    })
    const kind = q?.kind ?? 0
    p.shadow(X + CW / 2, Y + CH + 6, CW * 0.5, 12)
    p.rr(X, Y - 66, CW + 2, CH + 66, 14, COLORS[kind], 2.4)
    p.box(X + 7, Y - 59, CW - 12, CH + 52, 10, '#ffe9b0', 2)
    p.title(TICKETS[kind].name, X + CW / 2, Y - 28, 36, '#fff6d0')
    p.text(TICKETS[kind].about, X + CW / 2, Y + 8, 14, '#ffe9b0')
    if (q) {
      scratching(u, q)
      if (kind === 1) {
        p.title('幸運號碼', X + CW / 2, Y + 80, 18)
        p.title('你的號碼', X + CW / 2, Y + 190, 16)
      }
      if (kind === 2) q.print.forEach((t, i) => p.num(t, X + 336, Y + 137 + i * 86, 27, '#ffe9b0'))
      p.title(`票價 ${fmt(q.stake)}`, X + CW / 2, Y + 54, 17, '#ffffff')
      face(p, q, u.now)
      if (!q.done) p.c.drawImage(u.mem.coat, 0, 0, 960, 540)
    } else {
      p.title('刮開銀漆看獎金', X + CW / 2, Y + 160, 24, '#ffffff')
      p.text('選好金額，從左邊買一張', X + CW / 2, Y + 200, 16, '#ffe9b0')
    }
    const x = 606
    p.rr(x, 92, 158, 150, 10, 'rgba(20,8,8,.55)', 0)
    if (q?.done) {
      p.title(q.mult ? '中獎！' : '沒中', x + 79, 128, 28, q.mult ? G.win : G.text)
      p.num(q.mult ? `×${q.mult}` : '再接再厲', x + 79, 176, q.mult ? 34 : 20, q.mult ? G.win : '#cdb48a')
    } else p.text(q ? '按住滑鼠刮開' : '還沒買票', x + 79, 166, 16, G.text)
    button(u, x, 262, 158, 46, '全部刮開', () => u.act({a: 'done'}), {on: !!holding})
    button(u, x, 322, 158, 46, '再買同一種', () => u.act({a: 'buy', k: kind, n: u.amount}), {on: !!q?.done && u.wallet > 0, primary: true})
    mates(u, v.p, c => (c.done ? (c.mult ? `中 ×${c.mult}` : '沒中') : '正在刮…'), (c, mx, y) => p.title(TICKETS[c.kind].name, mx, y, 14, '#ffe9b0'))
  }
}
export default ui
