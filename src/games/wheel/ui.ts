import {WHEEL_PRIZES} from '../../config/odds/wheel'
import {mix, TAU} from '../../render/pen'
import {G} from '../../render/theme'
import {betZone, easeOut, felt, once, progress, roundBar, type GameUI} from '../../ui/stage'
import type {RoundState} from '../round'
import {SEGMENTS, SPIN_MS} from './rules'

const color = (m: number) => WHEEL_PRIZES.find(p => p.mult === m)!.color
const STEP = TAU / SEGMENTS.length

const ui: GameUI<RoundState<number>> = {
  draw(u, v) {
    const {p} = u
    felt(u, '#5a1a26')
    const k = progress(u, v, SPIN_MS)
    const [x, y, r] = [262, 246, 200]
    const target = v.result === null ? 0 : -Math.PI / 2 - (v.result + 0.5) * STEP
    const e = easeOut(Math.min(1, k * 1.06)) ** 1.15
    const rot = target - (1 - e) * TAU * 6
    p.shadow(x, 472, 130, 14)
    p.rr(x - 90, 446, 180, 26, 8, G.wood, 2)
    p.el(x, y, r + 24, r + 24, G.gold, 3)
    p.el(x, y, r + 14, r + 14, '#5a1018', 1.5)
    for (let i = 0; i < 24; i++) {
      const on = (i + Math.floor(u.now / (v.phase === 'reveal' ? 110 : 500))) % 2
      p.el(x + Math.cos((i / 24) * TAU) * (r + 18), y + Math.sin((i / 24) * TAU) * (r + 18), 4.5, 4.5, on ? '#fff6c0' : '#a87a2a', 0)
    }
    SEGMENTS.forEach((m, i) => {
      const a = rot + i * STEP
      p.c.beginPath()
      p.c.moveTo(x, y)
      p.c.arc(x, y, r, a, a + STEP)
      p.c.closePath()
      p.c.fillStyle = mix(color(m), '#000000', i % 2 ? 0.1 : 0)
      p.c.fill()
      p.c.strokeStyle = '#ffe9b0'
      p.c.lineWidth = 0.8
      p.c.stroke()
      p.at(x, y, () => p.num(m, r * 0.88, 0, m > 9 ? 15 : 16, '#ffffff'), a + STEP / 2)
    })
    p.el(x, y, r * 0.42, r * 0.42, G.gold, 2)
    p.el(x, y, r * 0.36, r * 0.36, '#5a1018', 1.2)
    const done = v.result !== null && (v.phase === 'bet' || k > 0.96)
    if (done) p.num(`×${SEGMENTS[v.result!]}`, x, y + 2, 46, G.win)
    else p.title('X', x, y + 2, 48)
    if (v.phase === 'reveal') once(u, 'peg', Math.floor((rot - target) / STEP), () => u.sfx('tick', 35))
    p.poly([x - 17, 12, x + 17, 12, x, 52], '#fff3d0', 2)

    p.title('押哪個倍率？', 730, 44, 26)
    WHEEL_PRIZES.forEach((q, i) => {
      const big = i < 3
      const bx = big ? 530 + i * 136 : 530 + (i - 3) * 204
      betZone(u, v, `x${q.mult}`, bx, big ? 74 : 226, big ? 128 : 196, 142, {
        label: `×${q.mult}`, sub: `${q.count} 格／62`, size: 44, color: q.color + 'cc', win: done && v.phase === 'reveal' && SEGMENTS[v.result!] === q.mult
      })
    })
    p.text('最近開出', 530, 398, 14, G.text, 'left')
    v.hist.slice(-10).forEach((m: number, i) => {
      p.rr(530 + i * 40, 414, 36, 32, 6, color(m), 1)
      p.num(m, 548 + i * 40, 431, 17, '#ffffff')
    })
    roundBar(u, v, {go: '轉動', busy: '轉盤轉動中…'})
  }
}
export default ui
