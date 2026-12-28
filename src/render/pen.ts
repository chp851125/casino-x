import {G, NUM, SANS, SERIF} from './theme'

export type Ctx2D = CanvasRenderingContext2D
export const TAU = Math.PI * 2

const rgb = (hex: string) => {
  const n = parseInt(hex.slice(1), 16)
  return [n >> 16, (n >> 8) & 255, n & 255]
}
/** 兩色混合，k 為第二色的比例。 */
export const mix = (a: string, b: string, k: number) => {
  const y = rgb(b)
  return '#' + rgb(a).map((v, i) => Math.round(v + (y[i] - v) * k).toString(16).padStart(2, '0')).join('')
}

export interface CardFace {
  /** 1–13 */
  r: number
  /** 0 黑桃、1 紅心、2 方塊、3 梅花 */
  s: number
}
/** 2–10 點花色的位置，x、y 為 -1 到 1，和真牌一樣排列 */
const T = 1 / 3
const PIPS: Record<number, [number, number][]> = {
  2: [[0, -1], [0, 1]],
  3: [[0, -1], [0, 0], [0, 1]],
  4: [[-1, -1], [1, -1], [-1, 1], [1, 1]],
  5: [[-1, -1], [1, -1], [0, 0], [-1, 1], [1, 1]],
  6: [[-1, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [1, 1]],
  7: [[-1, -1], [1, -1], [0, -0.5], [-1, 0], [1, 0], [-1, 1], [1, 1]],
  8: [[-1, -1], [1, -1], [0, -0.5], [-1, 0], [1, 0], [0, 0.5], [-1, 1], [1, 1]],
  9: [[-1, -1], [1, -1], [-1, -T], [1, -T], [0, 0], [-1, T], [1, T], [-1, 1], [1, 1]],
  10: [[-1, -1], [1, -1], [0, -2 * T], [-1, -T], [1, -T], [-1, T], [1, T], [0, 2 * T], [-1, 1], [1, 1]]
}

export const RANKS = ['', 'A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K']
export const SUITS = ['♠', '♥', '♦', '♣']

/** 共用畫筆：左上受光的漸層，加上同色系深色細描邊。 */
export class Pen {
  constructor(readonly c: Ctx2D) {
    c.lineJoin = c.lineCap = 'round'
  }

  fill(f: string, x: number, y: number, w: number, h: number, line = 1.6) {
    const {c} = this
    const solid = f[0] === '#' && f.length === 7
    if (solid && w * h > 90) {
      const g = c.createLinearGradient(x, y, x + w * 0.35, y + h)
      g.addColorStop(0, mix(f, '#ffffff', 0.2))
      g.addColorStop(0.5, f)
      g.addColorStop(1, mix(f, '#0a0820', 0.24))
      c.fillStyle = g
    } else c.fillStyle = f
    c.fill()
    if (line) {
      c.strokeStyle = solid ? mix(f, G.ink, 0.65) : G.ink
      c.lineWidth = line
      c.stroke()
    }
  }

  rr(x: number, y: number, w: number, h: number, r: number | number[], f: string, line?: number) {
    this.c.beginPath()
    this.c.roundRect(x, y, w, h, r)
    this.fill(f, x, y, w, h, line)
  }

  el(x: number, y: number, a: number, b: number, f: string, line?: number) {
    this.c.beginPath()
    this.c.ellipse(x, y, Math.max(0, a), Math.max(0, b), 0, 0, TAU)
    this.fill(f, x - a, y - b, a * 2, b * 2, line)
  }

  poly(pts: number[], f: string, line?: number) {
    const {c} = this
    c.beginPath()
    for (let i = 0; i < pts.length; i += 2) c.lineTo(pts[i], pts[i + 1])
    c.closePath()
    const xs = pts.filter((_, i) => !(i % 2))
    const ys = pts.filter((_, i) => i % 2)
    const x = Math.min(...xs)
    const y = Math.min(...ys)
    this.fill(f, x, y, Math.max(...xs) - x, Math.max(...ys) - y, line)
  }

  line(pts: number[], color: string, width = 2) {
    const {c} = this
    c.beginPath()
    for (let i = 0; i < pts.length; i += 2) c.lineTo(pts[i], pts[i + 1])
    c.strokeStyle = color
    c.lineWidth = width
    c.stroke()
  }

  box(x: number, y: number, w: number, h: number, r: number, color: string, width = 2) {
    const {c} = this
    c.beginPath()
    c.roundRect(x, y, w, h, r)
    c.strokeStyle = color
    c.lineWidth = width
    c.stroke()
  }

  ring(x: number, y: number, a: number, b: number, color: string, width = 2) {
    const {c} = this
    c.beginPath()
    c.ellipse(x, y, a, b, 0, 0, TAU)
    c.strokeStyle = color
    c.lineWidth = width
    c.stroke()
  }

  text(s: string | number, x: number, y: number, size: number, color: string = G.text, align: CanvasTextAlign = 'center', font = SANS, max?: number) {
    const {c} = this
    c.font = `bold ${size}px ${font}`
    c.textAlign = align
    c.textBaseline = 'middle'
    c.fillStyle = color
    c.fillText(String(s), x, y, max)
  }
  title(s: string, x: number, y: number, size: number, color: string = G.goldHi, align: CanvasTextAlign = 'center') {
    this.text(s, x, y, size, color, align, SERIF)
  }
  num(s: string | number, x: number, y: number, size: number, color: string = G.goldHi, align: CanvasTextAlign = 'center') {
    this.text(s, x, y, size, color, align, NUM)
  }
  /** 有深色外框的字，壓在任何底色上都看得清楚。 */
  bold(s: string, x: number, y: number, size: number, color: string, width = 4, align: CanvasTextAlign = 'center', font = SANS) {
    const {c} = this
    c.font = `bold ${size}px ${font}`
    c.textAlign = align
    c.textBaseline = 'middle'
    c.lineWidth = width
    c.strokeStyle = '#1a0f14'
    c.strokeText(s, x, y)
    c.fillStyle = color
    c.fillText(s, x, y)
  }

  glow(x: number, y: number, r: number, color: string, alpha: number, sy = 1) {
    const {c} = this
    c.save()
    c.translate(x, y)
    c.scale(1, sy)
    c.globalAlpha *= alpha
    const g = c.createRadialGradient(0, 0, 0, 0, 0, r)
    g.addColorStop(0, color)
    g.addColorStop(1, color + '00')
    c.fillStyle = g
    c.fillRect(-r, -r, r * 2, r * 2)
    c.restore()
  }

  shadow(x: number, y: number, a: number, b: number, alpha = 0.55) {
    const {c} = this
    c.save()
    c.translate(x, y)
    c.scale(1, b / a)
    const g = c.createRadialGradient(0, 0, a * 0.5, 0, 0, a * 1.12)
    g.addColorStop(0, `rgba(10,5,25,${alpha})`)
    g.addColorStop(1, 'rgba(10,5,25,0)')
    c.fillStyle = g
    c.beginPath()
    c.arc(0, 0, a * 1.12, 0, TAU)
    c.fill()
    c.restore()
  }

  at(x: number, y: number, draw: () => void, rot = 0, sx = 1, sy = sx) {
    const {c} = this
    c.save()
    c.translate(x, y)
    if (rot) c.rotate(rot)
    c.scale(sx, sy)
    draw()
    c.restore()
  }
  alpha(a: number, draw: () => void) {
    this.c.save()
    this.c.globalAlpha *= a
    draw()
    this.c.restore()
  }
  /** 把繪圖限制在圓角矩形內。 */
  clip(x: number, y: number, w: number, h: number, r: number, draw: () => void) {
    this.c.save()
    this.c.beginPath()
    this.c.roundRect(x, y, w, h, r)
    this.c.clip()
    draw()
    this.c.restore()
  }

  /** 斜看的一疊籌碼。 */
  chip(x: number, y: number, color: string, n = 1, s = 1) {
    for (let i = 0; i < n; i++) {
      const yy = y - i * 4 * s
      this.el(x, yy + 2.4 * s, 9 * s, 6 * s, mix(color, '#000000', 0.35), 0)
      this.el(x, yy, 9 * s, 6 * s, color, 1)
      this.c.save()
      this.c.setLineDash([4 * s, 4.5 * s])
      this.ring(x, yy, 7.6 * s, 4.9 * s, '#ffffff', 1.8 * s)
      this.c.restore()
      this.el(x, yy, 4 * s, 2.5 * s, mix(color, '#ffffff', 0.3), 0)
    }
  }

  /** 正面的籌碼，中間寫金額。 */
  coin(x: number, y: number, r: number, color: string, label = '') {
    this.el(x, y + r * 0.13, r, r, mix(color, '#000000', 0.45), 0)
    this.el(x, y, r, r, color, 1.2)
    this.c.save()
    this.c.setLineDash([r * 0.39, r * 0.407])
    this.ring(x, y, r * 0.83, r * 0.83, '#ffffff', r * 0.2)
    this.c.restore()
    this.el(x, y, r * 0.64, r * 0.64, mix(color, '#ffffff', 0.16), 0)
    if (label) this.text(label, x, y + 1, Math.min(r * 0.62, (r * 2) / label.length), '#ffffff', 'center', NUM)
  }

  /** 中心點在 (x, y) 的撲克牌；沒給牌面就畫牌背。flip 0–1 為翻牌進度。 */
  card(x: number, y: number, f: CardFace | null | undefined, s = 1, flip = 1) {
    const open = flip >= 0.5
    this.at(x, y, () => {
      this.c.save()
      this.c.shadowColor = 'rgba(0,0,0,.35)'
      this.c.shadowBlur = 5
      this.c.shadowOffsetY = 2
      this.rr(-22, -31, 44, 62, 5, f && open ? '#fffdf6' : '#8c1f2c', 1)
      this.c.restore()
      if (!f || !open) {
        this.box(-18, -27, 36, 54, 3, G.gold, 1.4)
        for (let i = -2; i <= 2; i++) for (let j = -3; j <= 3; j++) if ((i + j) % 2 === 0) this.poly([i * 7, j * 7 - 4, i * 7 + 4, j * 7, i * 7, j * 7 + 4, i * 7 - 4, j * 7], '#d9a94a88', 0)
        return
      }
      const red = f.s === 1 || f.s === 2
      const col = red ? '#c8283a' : '#22202a'
      if (s < 0.6) {
        // 小張的牌只留大字，才看得清楚
        this.text(RANKS[f.r], -10, -17, 20, col, 'center', NUM, 21)
        this.text(SUITS[f.s], 3, 9, 32, col)
        return
      }
      const half = (draw: () => void) => {
        draw()
        this.at(0, 0, draw, Math.PI)
      }
      half(() => {
        this.text(RANKS[f.r], -16.6, -24, 11.5, col, 'center', NUM, 9.5)
        this.text(SUITS[f.s], -16.6, -14.5, 8.5, col)
      })
      if (f.r > 10) {
        this.rr(-11, -25, 22, 50, 3, red ? '#fbe3d6' : '#dfe4f2', 0.7)
        this.court(f.r, red)
      } else if (f.r === 1) this.text(SUITS[f.s], 0, 1, 27, col)
      else for (const [px, py] of PIPS[f.r]) this.at(px * 6.9, py * 20, () => this.text(SUITS[f.s], 0, 0.4, 10.5, col), py > 0 ? Math.PI : 0)
    }, 0, s * Math.max(0.04, Math.abs(flip * 2 - 1)), s)
  }

  /** J、Q、K 的小人：和場內一樣的圓頭素面人偶，靠帽子與皇冠區分。 */
  private court(r: number, red: boolean) {
    const skin = red ? '#d8404e' : '#3d4a72'
    const gold = '#f0bc3c'
    // 身體與四肢先描外框再上色，看不到接縫
    const ink = mix(skin, G.ink, 0.65)
    for (const [f, grow] of [[ink, 0.8], [skin, 0]] as const) {
      if (r === 12) {
        this.poly([-4, 2, -8, 19, 8, 19, 4, 2], f, 0)
        this.line([-4, 2, -8, 19, 8, 19, 4, 2], f, 1 + grow * 2)
      } else for (const x of [-3, 3]) this.line([x, 12, x, 19], f, 4.8 + grow * 2)
      for (const x of [-1, 1]) this.line([x * 4, 4, x * 8, 12], f, 3.6 + grow * 2)
      this.line([-2, 5, -2, 12, 2, 12, 2, 5], f, 7 + grow * 2)
    }
    if (r === 13) {
      // 國王披風的金邊與權杖
      this.poly([-6, 2, 0, 7, 6, 2, 4, 0, -4, 0], gold, 0.6)
      this.line([9, 20, 9, 2], gold, 1.4)
      this.el(9, 1, 1.9, 1.9, gold, 0.5)
    } else if (r === 12) this.line([-7.4, 17, 7.4, 17], gold, 1.4)
    else this.line([-5.6, 9.5, 5.6, 9.5], gold, 1.6)
    this.el(0, -6.5, 7.6, 7.6, skin, 0.8)
    if (r === 11) {
      // 侍衛帽與羽毛
      this.poly([-8, -10, -6, -17.5, 5, -18.5, 8, -10], '#3a8a5a', 0.8)
      this.line([-8.6, -10, 8.6, -10], gold, 2)
      this.line([4, -15, 7, -21, 9.5, -21.5], '#ffffff', 2)
    } else if (r === 12) {
      this.poly([-5.6, -12, -6.8, -18, -3, -15.4, 0, -20.4, 3, -15.4, 6.8, -18, 5.6, -12], gold, 0.8)
      this.el(0, -20.4, 1.3, 1.3, '#ff7aa8', 0.4)
    } else {
      this.poly([-7.2, -10.5, -9.2, -20.5, -4.4, -16, 0, -23, 4.4, -16, 9.2, -20.5, 7.2, -10.5], gold, 0.9)
      for (const x of [-4, 0, 4]) this.el(x, -12.8, 1.2, 1.2, x ? '#4aa0e8' : '#d8303e', 0)
    }
  }

  /** 骰子，點數 1–6。 */
  die(x: number, y: number, n: number, size = 40, rot = 0, body = '#fffaf0') {
    this.at(x, y, () => {
      this.rr(-20, -20, 40, 40, 8, body, 1.4)
      const d = 10
      const spots: Record<number, number[][]> = {
        1: [[0, 0]], 2: [[-d, -d], [d, d]], 3: [[-d, -d], [0, 0], [d, d]], 4: [[-d, -d], [d, -d], [-d, d], [d, d]],
        5: [[-d, -d], [d, -d], [0, 0], [-d, d], [d, d]], 6: [[-d, -d], [d, -d], [-d, 0], [d, 0], [-d, d], [d, d]]
      }
      const ink = body === '#fffaf0' ? (n === 1 || n === 4 ? G.red : G.black) : '#ffffff'
      for (const [a, b] of spots[n] ?? []) this.el(a, b, n === 1 ? 6 : 3.7, n === 1 ? 6 : 3.7, ink, 0)
    }, rot, size / 40)
  }

  /** 黃銅名牌。 */
  plaque(s: string, x: number, y: number, size = 15) {
    this.c.font = `bold ${size}px ${SERIF}`
    const w = this.c.measureText(s).width + size * 1.6
    this.rr(x - w / 2, y - size * 0.85, w, size * 1.7, 5, G.gold, 1.6)
    this.rr(x - w / 2 + 3, y - size * 0.85 + 3, w - 6, size * 1.7 - 6, 3, '#5a1018', 0.8)
    this.title(s, x, y + 1, size)
  }
}
