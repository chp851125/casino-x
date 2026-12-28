import {FPC} from '../../config/odds/fish-prawn-crab'
import type {Pen} from '../../render/pen'
import {G} from '../../render/theme'
import {rollingDice} from '../../ui/dice'
import {betZone, felt, progress, roundBar, type GameUI} from '../../ui/stage'
import type {RoundState} from '../round'
import {fpcPay, ROLL_MS} from './rules'

const COLORS = ['#2f6fb4', '#d8703a', '#c0392f', '#d9a020', '#7a9a2a', '#3a8a5a']

/** 六種圖案都用線條畫出來。 */
export function creature(p: Pen, i: number, x: number, y: number, s = 1) {
  const {c} = p
  p.at(x, y, () => {
    switch (i) {
      case 0:
        p.poly([-16, 0, -32, -13, -28, 0, -32, 13], '#3a86d8')
        p.el(2, 0, 23, 14, '#58a4ec')
        p.poly([-2, -13, 8, -23, 13, -10], '#3a86d8', 1.2)
        p.el(14, -4, 3.4, 3.4, '#ffffff', 1)
        p.el(15, -4, 1.6, 1.6, '#1d1a22', 0)
        for (const k of [-8, 0, 7]) { c.beginPath(); c.arc(k - 4, 1, 8, -0.9, 0.9); c.strokeStyle = '#2a64a8'; c.lineWidth = 1.3; c.stroke() }
        return
      case 1:
        for (let k = 0; k < 6; k++) p.el(-14 + Math.cos(0.5 + k * 0.5) * 24 + 12, 10 - Math.sin(0.5 + k * 0.5) * 24, 10 - k * 0.6, 9 - k * 0.6, k % 2 ? '#f08a4a' : '#f6a468', 1.2)
        p.poly([-22, 6, -34, 14, -24, 18, -18, 12], '#e8703a', 1.2)
        for (const k of [0, 8]) p.line([18, 2 + k / 4, 30, -18 + k, 20 - k, -28 + k], '#c8502a', 1.8)
        p.el(20, 0, 2.2, 2.2, '#1d1a22', 0)
        for (const k of [-6, 2, 10]) p.line([k, 4, k - 3, 14], '#c8502a', 1.8)
        return
      case 2:
        for (const d of [-1, 1]) {
          for (const k of [0, 1, 2]) p.line([d * 14, 4 + k * 5, d * 28, 2 + k * 9, d * 30, 10 + k * 9], '#b83028', 2.6)
          p.line([d * 14, -4, d * 25, -14], '#b83028', 4)
          p.el(d * 27, -20, 8, 9, '#e04a3e', 1.4)
          p.poly([d * 27, -20, d * 24, -32, d * 31, -31], G.felt, 0)
          p.line([d * 6, -10, d * 7, -18], '#b83028', 2.4)
          p.el(d * 7, -19, 3, 3, '#ffffff', 1)
        }
        p.el(0, 2, 20, 14, '#e04a3e')
        return
      case 3:
        p.poly([-18, -2, -34, -18, -32, 0, -24, 8], '#8a4a2a')
        p.el(-2, 6, 20, 15, '#f2e4c4')
        p.el(-5, 6, 11, 7, '#d8b070', 1.2)
        p.el(15, -11, 9, 10, '#f2e4c4')
        p.poly([10, -19, 11, -28, 15, -22, 19, -28, 21, -18], '#d8323a', 1.2)
        p.poly([23, -12, 32, -8, 23, -6], '#f0a030', 1.1)
        p.el(17, -13, 1.8, 1.8, '#1d1a22', 0)
        for (const k of [-6, 4]) p.line([k, 20, k, 29, k + 5, 29], '#e0902a', 2.2)
        return
      case 4:
        p.el(0, 0, 25, 25, '#e0b040', 2)
        p.el(0, 0, 20, 20, '#f0c860', 1.2)
        p.rr(-7, -7, 14, 14, 1, '#7a4a10', 1.2)
        p.title('財', 0, -14, 10, '#7a4a10')
        p.title('寶', 0, 15, 10, '#7a4a10')
        return
      case 5:
        p.el(0, 11, 19, 17, '#58a85a')
        p.el(0, -11, 12, 12, '#7ac46a')
        p.line([0, -23, 2, -31, 8, -32], '#6a4a2a', 3)
        p.rr(-9, -2, 18, 5, 2, '#d8323a', 1)
    }
  }, 0, s)
}

const ui: GameUI<RoundState<number[]>> = {
  draw(u, v) {
    const {p} = u
    felt(u, '#6a1f2c')
    const k = progress(u, v, ROLL_MS)
    const d = v.result
    const known = !!d && k >= 0.68
    p.el(480, 88, 250, 72, '#4a2414', 2)
    p.el(480, 84, 234, 62, '#8a2a38', 1.4)
    rollingDice(u, d ?? [0, 1, 2], 480, 82, d ? k : 1, {
      size: 72, gap: 108,
      face: (n, x, y, rot) => p.at(x, y, () => {
        p.rr(-37, -37, 74, 74, 11, '#fffaf0', 1.8)
        creature(p, n, 0, 2, 0.92)
      }, rot)
    })
    const win = (key: string) => known && v.phase === 'reveal' && fpcPay(key, d!) > 0
    FPC.symbols.forEach((name, i) => {
      const x = 30 + (i % 3) * 206
      const y = 172 + Math.floor(i / 3) * 152
      betZone(u, v, `s${i}`, x, y, 198, 144, {color: COLORS[i] + 'aa', win: win(`s${i}`), chips: [x + 148, y + 100]})
      p.el(x + 60, y + 62, 46, 46, '#fff6df', 1.6)
      creature(p, i, x + 60, y + 64, 1.15)
      p.title(name, x + 148, y + 36, 32, '#ffffff')
      p.text('1、2、3 : 1', x + 60, y + 126, 13, '#ffe9b0')
      const tx = 652 + (i % 2) * 142
      const ty = 172 + Math.floor(i / 2) * 74
      betZone(u, v, `t${i}`, tx, ty, 136, 68, {color: '#3a1420cc', win: win(`t${i}`), chips: [tx + 108, ty + 30]})
      for (let q = 0; q < 3; q++) creature(p, i, tx + 22 + q * 28, ty + 24, 0.42)
      p.text('200 : 1', tx + 50, ty + 55, 12, '#ffe9b0')
    })
    betZone(u, v, 'any', 652, 394, 278, 74, {color: '#3a1420cc', win: win('any'), chips: [838, 430]})
    p.title('任意三同', 700, 420, 19)
    p.text('32 : 1', 700, 446, 13, '#ffe9b0')
    roundBar(u, v, {go: '搖骰', busy: known ? '開獎！' : '搖骰中…'})
  }
}
export default ui
