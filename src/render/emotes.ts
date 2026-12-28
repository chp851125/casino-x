import type {Pen} from './pen'

export const EMOTES = ['讚', '愛心', '大笑', '大哭', '生氣', '驚訝', '疑問', '發財'] as const
export const EMOTE_MS = 2600

/** 表情圖案，中心在 (x, y)，半徑約 16。人物本身沒有五官，情緒只畫在泡泡裡。 */
export function drawEmote(p: Pen, i: number, x: number, y: number, s = 1) {
  const {c} = p
  const face = (color: string) => {
    p.el(0, 0, 14, 14, color, 1.6)
  }
  const arc = (ax: number, ay: number, r: number, a: number, b: number, w = 2) => {
    c.beginPath()
    c.arc(ax, ay, r, a, b)
    c.strokeStyle = '#3a2010'
    c.lineWidth = w
    c.stroke()
  }
  p.at(x, y, () => {
    switch (i) {
      case 0:
        p.rr(-13, -2, 7, 14, 2, '#3a78d0', 1.4)
        p.rr(-5, -3, 16, 15, 5, '#f6c878', 1.6)
        p.poly([-5, 0, 0, -13, 5, -12, 4, -2], '#f6c878', 1.6)
        for (const k of [2, 6.5]) p.line([4, k, 10, k], '#b07a30', 1.2)
        return
      case 1:
        c.beginPath()
        c.moveTo(0, 13)
        c.bezierCurveTo(-20, -1, -13, -16, 0, -6)
        c.bezierCurveTo(13, -16, 20, -1, 0, 13)
        c.fillStyle = '#e8465a'
        c.fill()
        c.strokeStyle = '#7a1a28'
        c.lineWidth = 1.6
        c.stroke()
        p.el(-6, -5, 2.6, 2, '#ffffffbb', 0)
        return
      case 2:
        face('#ffd24a')
        arc(-5, -2, 3, Math.PI, 0)
        arc(5, -2, 3, Math.PI, 0)
        c.beginPath()
        c.arc(0, 2, 7.5, 0, Math.PI)
        c.closePath()
        c.fillStyle = '#7a2020'
        c.fill()
        return
      case 3:
        face('#8ec8f0')
        arc(-5, -4, 3, 0, Math.PI)
        arc(5, -4, 3, 0, Math.PI)
        arc(0, 9, 4.5, Math.PI, 0)
        p.rr(-7.5, 0, 4.5, 10, 2, '#3a88e0', 0)
        p.rr(3, 0, 4.5, 10, 2, '#3a88e0', 0)
        return
      case 4:
        face('#f0705a')
        p.line([-9, -7, -3, -3], '#3a2010', 2.4)
        p.line([9, -7, 3, -3], '#3a2010', 2.4)
        p.el(-5, 0, 1.8, 1.8, '#3a2010', 0)
        p.el(5, 0, 1.8, 1.8, '#3a2010', 0)
        arc(0, 10, 5, Math.PI * 1.1, Math.PI * 1.9)
        return
      case 5:
        p.poly([-5, -14, 5, -14, 3, 4, -3, 4], '#e8465a', 1.6)
        p.el(0, 10, 3.8, 3.8, '#e8465a', 1.6)
        return
      case 6:
        p.title('？', 1, 1, 32, '#7a50d0')
        return
      case 7:
        p.el(0, 0, 14, 14, '#e0a828', 1.8)
        p.el(0, 0, 10, 10, '#f8d060', 1)
        p.title('發', 0, 1, 14, '#a83020')
    }
  }, 0, s)
}

/** 頭上的泡泡；age 是出現後經過的毫秒。 */
export function emoteBubble(p: Pen, i: number, x: number, y: number, age: number, s = 1) {
  const pop = Math.min(1, age / 160)
  const scale = s * (pop < 1 ? pop * 1.15 : 1 + Math.sin(age / 170) * 0.03)
  p.alpha(Math.min(1, (EMOTE_MS - age) / 300), () => p.at(x, y, () => {
    p.poly([-6, 20, 0, 31, 6, 20], '#fffaf0', 1.6)
    p.el(0, 0, 23, 22, '#fffaf0', 1.8)
    p.poly([-5, 19, 0, 27, 5, 19], '#fffaf0', 0)
    drawEmote(p, i, 0, 0)
  }, 0, scale))
}
