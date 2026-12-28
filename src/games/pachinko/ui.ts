import {POCKETS} from '../../config/odds/pachinko'
import {G, PLAYER_COLORS} from '../../render/theme'
import {mates} from '../../ui/mates'
import {button, felt, inside, type GameUI, type Stage} from '../../ui/stage'
import {MAX_BALLS} from '../balls'
import {BALL, BH, BW, FRAME_MS, launch, PIN, PINS, type Flight} from './physics'
import type {PachinkoState, Steel} from './rules'

const X = 176
const Y = 40

/** 同一顆球的軌跡只算一次。 */
function flight(u: Stage, slot: number, b: Steel): Flight {
  const all: Map<string, Flight> = (u.mem.fly ??= new Map())
  const key = `${slot}/${b.id}/${b.seed}`
  if (!all.has(key)) {
    if (all.size > 120) all.clear()
    all.set(key, launch(b.power, b.seed))
  }
  return all.get(key)!
}

const ui: GameUI<PachinkoState> = {
  draw(u, v) {
    const {p} = u
    const me = v.p[u.me]
    felt(u, '#3a1a4a')
    // 機台外框與燈泡
    p.rr(X - 22, 12, BW + 44, BH + 62, 22, '#c99a3a', 2.4)
    p.rr(X - 12, 22, BW + 24, BH + 42, 16, '#7a1c3a', 1.6)
    for (let i = 0; i < 14; i++) {
      const on = Math.floor(u.now / 260 + i) % 3 === 0
      for (const x of [X - 17, X + BW + 17]) p.el(x, 40 + i * 33, 4, 4, on ? '#fff2a0' : '#a87820', 0.8)
    }
    p.rr(X, Y - 8, BW, BH + 8, 12, '#1e3a6a', 1.4)
    p.c.save()
    p.c.beginPath()
    p.c.rect(X, Y - 8, BW, BH + 8)
    p.c.clip()
    p.glow(X + 210, Y + 190, 230, '#5a90e0', 0.35)
    p.title('卡　希　諾', X + 210, Y + 62, 26, '#ffe9b044')
    // 洞口
    const lit: Record<number, number> = (u.mem.lit ??= {})
    POCKETS.forEach((q, i) => {
      const glow = Math.max(0, 1 - (u.now - (lit[i] ?? 0)) / 900)
      if (glow) p.glow(X + q.x, Y + q.y, 60, '#fff2a0', glow)
      const big = i === 0
      p.poly([X + q.x - q.w - 7, Y + q.y - 4, X + q.x + q.w + 7, Y + q.y - 4, X + q.x + q.w + 2, Y + q.y + 17, X + q.x - q.w - 2, Y + q.y + 17], big ? '#e8b030' : i === 3 ? '#d84a5a' : '#3aa06a', 1.5)
      p.el(X + q.x, Y + q.y - 1, q.w + 3, 4.5, '#120a18', 0.8)
      p.num(`×${q.pays}`, X + q.x, Y + q.y + 9, 12, '#ffffff')
    })
    for (const [x, y] of PINS) {
      p.el(X + x + 1.2, Y + y + 1.8, PIN, PIN, 'rgba(0,0,0,.4)', 0)
      p.el(X + x, Y + y, PIN, PIN, '#f0dca0', 0.7)
    }
    // 所有人的球都畫在同一面盤上，用顏色分辨
    for (const [slot, q] of Object.entries(v.p))
      for (const b of q.balls) {
        const f = flight(u, Number(slot), b)
        const at = Math.max(0, (u.now - b.from) / FRAME_MS)
        const last = f.path.length / 2 - 1
        const i = Math.min(last, Math.floor(at))
        const k = Math.min(1, at - i)
        const j = Math.min(last, i + 1)
        const x = f.path[i * 2] + (f.path[j * 2] - f.path[i * 2]) * k
        const y = f.path[i * 2 + 1] + (f.path[j * 2 + 1] - f.path[i * 2 + 1]) * k
        if (i === last) {
          if (f.pocket >= 0 && u.now - (lit[f.pocket] ?? 0) > 400) {
            lit[f.pocket] = u.now
            u.sfx('pop')
          }
          continue
        }
        const mine = Number(slot) === u.me
        p.el(X + x, Y + y, BALL, BALL, PLAYER_COLORS[Number(slot)], 1)
        p.el(X + x - 1.8, Y + y - 2, 1.9, 1.6, '#ffffffcc', 0)
        if (mine && f.path[j * 2 + 1] < f.path[i * 2 + 1] && i > 12) u.sfx('tick', 90)
      }
    p.c.restore()

    // 力道拉桿
    const m = u.mem
    m.power ??= 50
    p.title('力道', 84, 40, 20)
    p.rr(68, 62, 32, 300, 16, '#160a1c', 1.6)
    for (let i = 0; i <= 10; i++) p.line([106, 72 + i * 28, i % 5 ? 112 : 120, 72 + i * 28], '#d9a94a', 1.5)
    if (u.mouse.down && (m.grab || inside(u.mouse, 40, 56, 90, 312))) {
      m.grab = true
      m.power = Math.round(Math.max(0, Math.min(1, (352 - u.mouse.y) / 280)) * 100)
    }
    if (!u.mouse.down) m.grab = false
    const ky = 352 - m.power * 2.8
    p.rr(74, ky, 20, 356 - ky, 9, '#e0584a', 0)
    p.el(84, ky, 23, 15, '#f0bc3c', 1.8)
    p.num(m.power, 84, ky + 1, 16, '#3a2010')
    p.text(`盤面 ${me?.balls.length ?? 0} / ${MAX_BALLS} 顆`, 84, 388, 14)
    const on = u.wallet > 0 && (me?.balls.length ?? 0) < MAX_BALLS
    const shoot = () => {
      if (u.now - (m.shot ?? 0) < 450) return
      m.shot = u.now
      u.act({a: 'shoot', p: m.power, n: u.amount})
      u.sfx('lever')
    }
    button(u, 22, 404, 126, 66, '發射', shoot, {on, primary: true, size: 26})
    p.text('按住可以連發', 84, 488, 13, '#cdb48a')
    // 按下立刻打一顆，按住每 0.45 秒一顆
    const hold = u.mouse.down && !m.grab && inside(u.mouse, 22, 404, 126, 66)
    if (hold && on) shoot()

    p.title('最近', 688, 40, 18)
    ;(me?.hist ?? []).slice().reverse().forEach((x, i) => {
      p.rr(648, 58 + i * 34, 80, 28, 7, x ? '#2f8a5a' : '#4a2a3a', 0)
      p.num(x ? `×${x}` : '沒進', 688, 73 + i * 34, x ? 17 : 14, x ? G.cream : '#b09aa8')
    })
    mates(u, v.p, q => (q.balls.length ? `${q.balls.length} 顆在跑` : q.hist.length ? `上一顆 ${q.hist.at(-1) ? `×${q.hist.at(-1)}` : '沒進'}` : '準備中'), (q, x, y) => q.balls.forEach((_, i) => p.el(x + (i - (q.balls.length - 1) / 2) * 13, y, 5, 5, '#d8dce4', 1)))
  }
}
export default ui
