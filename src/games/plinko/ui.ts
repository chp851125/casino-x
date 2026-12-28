import {PLINKO, PLINKO_ROWS} from '../../config/odds/plinko'
import {mix} from '../../render/pen'
import {G, PLAYER_COLORS} from '../../render/theme'
import {mates} from '../../ui/mates'
import {button, felt, inside, type GameUI} from '../../ui/stage'
import {MAX_BALLS} from '../balls'
import {binPay, FALL_MS, type Marble, type PlinkoState} from './rules'

const CX = 440
const TOP = 60
const GAP = 40
const ROW = 32
const COLORS = ['#3aa06a', '#e0a030', '#d8404e']

/** 彈珠在時間 k（0–1）的位置：每排一次小跳躍 */
function where(b: Marble, k: number): [number, number, number] {
  const t = k * (PLINKO_ROWS + 1)
  const i = Math.min(PLINKO_ROWS, Math.floor(t))
  const f = Math.min(1, t - i)
  const at = (n: number) => b.path.slice(0, n).reduce((a, x) => a + (x ? 0.5 : -0.5), 0)
  if (i === 0) return [CX, TOP - 34 + f * f * 26, 0]
  const x = at(i - 1) + (at(i) - at(i - 1)) * f
  return [CX + x * GAP, TOP - 8 + (i - 1) * ROW + ROW * f * f - Math.sin(f * Math.PI) * 9 * (1 - f), i]
}

const ui: GameUI<PlinkoState> = {
  draw(u, v) {
    const {p} = u
    const m = u.mem
    m.risk ??= 1
    felt(u, '#27305e')
    const me = v.p[u.me]
    p.poly([CX - 48, 18, CX + 48, 18, CX + 306, 466, CX - 306, 466], '#1a2048', 2)
    p.glow(CX, 230, 260, '#7a90ff', 0.2)
    for (let r = 0; r < PLINKO_ROWS; r++)
      for (let i = 0; i <= r + 1; i++) {
        const x = CX + (i - (r + 1) / 2) * GAP
        p.el(x, TOP + r * ROW + 4, 4, 4, '#f0dca0', 0.8)
      }
    const hit: Record<number, number> = (m.hit ??= {})
    const by = TOP + PLINKO_ROWS * ROW + 8
    for (let b = 0; b <= PLINKO_ROWS; b++) {
      const x = CX + (b - PLINKO_ROWS / 2) * GAP
      const far = Math.abs(b - PLINKO_ROWS / 2) / (PLINKO_ROWS / 2)
      const bump = Math.max(0, 1 - (u.now - (hit[b] ?? 0)) / 350)
      const pay = binPay(m.risk, b)
      p.rr(x - 18, by + bump * 7, 36, 32, 6, mix(mix('#e0b040', '#d83048', far), '#ffffff', bump * 0.5), 1.4)
      p.num(pay, x, by + 17 + bump * 7, pay >= 100 ? 14 : 16, '#ffffff')
    }
    for (const [slot, q] of Object.entries(v.p))
      for (const b of q.balls) {
        const k = Math.min(1, Math.max(0, (u.now - b.from) / FALL_MS))
        const [x, y, i] = where(b, k)
        const mine = Number(slot) === u.me
        const key = `r${slot}/${b.id}`
        if (mine && i !== m[key]) {
          if (i > 0) u.sfx('tick', 50)
          m[key] = i
        }
        if (k >= 1) {
          const bin = b.path.reduce((a, c) => a + c, 0)
          if (u.now - (hit[bin] ?? 0) > 300) {
            hit[bin] = u.now
            if (mine) u.sfx('pop')
          }
          continue
        }
        p.el(x, y, 9, 9, PLAYER_COLORS[Number(slot)], 1.2)
        p.el(x - 2.6, y - 3, 2.6, 2.2, '#ffffffcc', 0)
        if (!mine) p.ring(x, y, 9, 9, COLORS[b.risk], 1)
      }
    p.title('風險', 78, 40, 20)
    PLINKO.forEach((r, i) => {
      button(u, 22, 60 + i * 58, 112, 50, r.name, () => (m.risk = i), {color: i === m.risk ? COLORS[i] : '', size: 18})
      if (i === m.risk) p.box(22, 60 + i * 58, 112, 50, 9, G.goldHi, 3)
    })
    p.text(`最高 ×${PLINKO[m.risk].pays[0]}`, 78, 250, 15, G.goldHi)
    p.title('最近', 78, 292, 16)
    ;(me?.hist ?? []).slice(-6).reverse().forEach((x, i) => {
      p.rr(24 + (i % 2) * 56, 308 + Math.floor(i / 2) * 28, 51, 24, 6, x >= 1 ? '#2f8a5a' : '#5a3040', 0)
      p.num(`×${x}`, 49.5 + (i % 2) * 56, 321 + Math.floor(i / 2) * 28, 14, G.cream)
    })
    const n = me?.balls.length ?? 0
    const on = u.wallet > 0 && n < MAX_BALLS
    const shoot = () => {
      if (u.now - (m.shot ?? 0) < 320) return
      m.shot = u.now
      u.act({a: 'drop', k: m.risk, n: u.amount})
      u.sfx('chip')
    }
    button(u, 22, 404, 124, 66, '放彈珠', shoot, {on, primary: true, size: 24})
    p.text(`按住連放　${n} / ${MAX_BALLS}`, 84, 488, 13, '#cdb48a')
    const hold = u.mouse.down && inside(u.mouse, 22, 404, 124, 66)
    if (hold && on) shoot()
    mates(u, v.p, q => (q.balls.length ? `${q.balls.length} 顆在掉` : q.hist.length ? `上一顆 ×${q.hist.at(-1)}` : '準備中'), (q, x, y) => q.balls.forEach((b, i) => p.el(x + (i - (q.balls.length - 1) / 2) * 13, y, 5, 5, COLORS[b.risk], 1)))
  }
}
export default ui
