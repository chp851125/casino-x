import {mix, type Pen} from './pen'

/** 側面奔跑的動物，面向右；k 為腳步相位。 */
export function runningAnimal(p: Pen, kind: number, x: number, y: number, s: number, k: number, moving = true) {
  const color = ['#e8b040', '#8a5230', '#8a8f9c', '#f4efe6', '#5a4438', '#4a9a52'][kind]
  const dark = mix(color, '#1a1020', 0.35)
  const run = moving ? Math.sin(k) : 0.35
  const hop = moving ? Math.abs(Math.sin(k)) * (kind === 3 ? 13 : kind === 5 ? 1.5 : 5) : 0
  p.shadow(x, y + 1, 24 * s, 5 * s, 0.4)
  p.at(x, y - hop * s, () => {
    const leg = (lx: number, phase: number, len: number, w = 4.5) => p.line([lx, -len - 2, lx + run * phase * 7, -len / 2, lx + run * phase * 12, -1], dark, w)
    if (kind === 5) {
      for (const [lx, ph] of [[-11, 1], [11, -1]]) leg(lx, ph * 0.5, 7, 6)
      p.el(23, -13, 8, 6.5, mix(color, '#ffffff', 0.25))
      p.poly([-20, -7, -28, -4, -20, -3], color, 1)
      p.c.beginPath()
      p.c.ellipse(0, -9, 21, 18, 0, Math.PI, 0)
      p.c.closePath()
      p.fill('#7a5a2a', -21, -27, 42, 18)
      p.line([-10, -10, -6, -23], '#4a3418', 1.6)
      p.line([0, -9, 0, -27], '#4a3418', 1.6)
      p.line([10, -10, 6, -23], '#4a3418', 1.6)
      p.el(26, -15, 1.4, 1.4, '#1d1a22', 0)
      return
    }
    const L = [13, 18, 13, 9, 9][kind]
    leg(-13, 1, L)
    leg(12, -1, L)
    leg(-9, -0.8, L)
    leg(16, 0.8, L)
    const by = -L - 8
    // 尾巴
    if (kind === 0) p.line([-20, by - 2, -32, by - 10 + run * 4, -38, by - 6], color, 4)
    if (kind === 1) p.poly([-20, by - 5, -34, by - 2 + run * 3, -31, by + 13, -21, by + 3], '#3a2418', 1.2)
    if (kind === 2) p.poly([-18, by - 4, -36, by - 6 + run * 4, -33, by + 4, -18, by + 3], color, 1.3)
    if (kind === 3) p.el(-20, by, 6, 6, '#ffffff', 1.2)
    if (kind === 4) p.line([-20, by - 4, -26, by - 9, -24, by - 3], dark, 2)
    p.el(0, by, [22, 23, 21, 18, 23][kind], [8.5, 11, 9, 11, 13][kind], color)
    const hx = [25, 28, 26, 19, 24][kind]
    const hy = by - [8, 19, 9, 9, 1][kind]
    if (kind === 1) {
      p.poly([12, by - 6, 23, hy - 5, 31, hy + 4, 20, by + 5], color, 1.4)
      p.line([12, by - 9, 22, hy - 6], '#3a2418', 5)
      p.poly([22, hy - 6, 40, hy + 7, 36, hy + 12, 24, hy + 5], color, 1.4)
      p.poly([22, hy - 6, 23, hy - 14, 27, hy - 5], color, 1.1)
      p.el(28, hy - 0.5, 1.5, 1.5, '#1d1a22', 0)
      return
    }
    if (kind === 3) for (const a of [-0.55, -0.25]) p.at(hx - 2, hy - 7, () => p.el(0, -11, 3.4, 12, '#f8dcd8', 1.2), a - run * 0.12)
    p.el(hx, hy, [8.5, 9, 9, 9, 11][kind], [7.5, 9, 7.5, 8, 9.5][kind], color)
    if (kind === 0 || kind === 2) p.poly([hx - 6, hy - 5, hx - 4, hy - (kind ? 15 : 11), hx + 1, hy - 6], color, 1.1)
    if (kind === 2) p.poly([hx + 5, hy - 3, hx + 17, hy + 2, hx + 5, hy + 5], mix(color, '#ffffff', 0.3), 1.1)
    if (kind === 4) {
      p.el(hx + 11, hy + 3, 5, 5.5, '#c89080', 1.2)
      p.line([hx + 6, hy + 7, hx + 9, hy], '#fffaf0', 2.6)
      p.poly([hx - 6, hy - 6, hx - 5, hy - 14, hx + 1, hy - 8], dark, 1)
    }
    if (kind === 0) for (const [a, b] of [[-12, -3], [-4, 2], [3, -4], [10, 1], [-8, 4], [15, -3]]) p.el(a, by + b, 1.8, 1.6, '#7a5010', 0)
    p.el(hx + 3, hy - 2, 1.5, 1.5, '#1d1a22', 0)
  }, 0, s)
}
