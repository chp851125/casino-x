import {mix, TAU, type Pen} from './pen'

export interface Pose {
  /** 走路的相位（弧度）；站著時為 0 */
  walk: number
  /** 朝左 -1、朝右 1 */
  face: number
  moving: boolean
}
export const IDLE: Pose = {walk: 0, face: 1, moving: false}

/**
 * 圓頭素面人偶：頭大身體短、有一點 Q，沒有五官、頭髮與衣服，全身只有一個顏色。
 * 身體與四肢先一起描外框、再一起上同一片漸層，所以看不到接縫。
 * 荷官是黑色加紅領結。腳底在 (x, y)。
 */
export function drawPerson(p: Pen, x: number, y: number, color: string, pose: Pose = IDLE, dealer = false) {
  const {c} = p
  const body = dealer ? '#2c2832' : color
  const line = mix(body, dealer ? '#000000' : '#1a1016', 0.55)
  const swing = pose.moving ? Math.sin(pose.walk) : 0
  const bob = pose.moving ? Math.abs(Math.cos(pose.walk)) * 1.6 : 0
  /** 圓角粗線；grow 是外框多出來的寬度 */
  const limb = (pts: number[], w: number, ink: string | CanvasGradient, grow: number) => {
    c.beginPath()
    c.moveTo(pts[0], pts[1])
    c.quadraticCurveTo(pts[2], pts[3], pts[4], pts[5])
    c.strokeStyle = ink
    c.lineWidth = w + grow * 2
    c.stroke()
  }
  const figure = (ink: string | CanvasGradient, grow: number) => {
    for (const s of [-1, 1]) {
      const k = swing * s * 5
      const lift = Math.max(0, swing * s) * 3
      limb([s * 4.6, -20 - bob, s * 5.6 + k * 0.3, -12, s * 6 + k, -5 - lift], 9.4, ink, grow)
      // 腳掌只比腿寬一點點，朝走的方向
      limb([s * 6 + k, -3.8 - lift, s * 7 + k, -3.8 - lift, s * 7.6 + k + pose.face, -3.8 - lift], 7.4, ink, grow)
      limb([s * 5.5, -37 - bob, s * 12.5, -34 - bob, s * 15.5 - k * 0.9, -21 - bob], 7.4, ink, grow)
    }
    c.beginPath()
    c.moveTo(-5, -43 - bob)
    c.bezierCurveTo(-10.5, -40 - bob, -10, -30 - bob, -10, -22 - bob)
    c.quadraticCurveTo(-9.5, -15 - bob, 0, -15 - bob)
    c.quadraticCurveTo(9.5, -15 - bob, 10, -22 - bob)
    c.bezierCurveTo(10, -30 - bob, 10.5, -40 - bob, 5, -43 - bob)
    c.closePath()
    c.fillStyle = ink
    c.fill()
    if (grow) {
      c.strokeStyle = ink
      c.lineWidth = grow * 2
      c.stroke()
    }
  }
  p.shadow(x, y, 19, 6.5)
  p.at(x, y, () => {
    c.lineCap = c.lineJoin = 'round'
    figure(line, 1.4)
    // 左上受光、右下轉暗，全身共用一片漸層
    const g = c.createLinearGradient(-13, -42, 11, 0)
    g.addColorStop(0, mix(body, '#ffffff', 0.28))
    g.addColorStop(0.5, body)
    g.addColorStop(1, mix(body, '#1a1030', 0.26))
    figure(g, 0)
    c.translate(0, -bob)
    if (dealer) {
      p.poly([0, -36, -8, -41, -8, -31], '#d8303e', 1)
      p.poly([0, -36, 8, -41, 8, -31], '#d8303e', 1)
      p.el(0, -36, 2.3, 2.3, '#8c1f2c', 0.8)
    }
    // 大圓頭
    c.beginPath()
    c.ellipse(0, -59, 19, 17.6, 0, 0, TAU)
    const h = c.createRadialGradient(-7, -67, 1, -1, -59, 21.5)
    h.addColorStop(0, mix(body, '#ffffff', dealer ? 0.42 : 0.55))
    h.addColorStop(0.55, mix(body, '#ffffff', 0.08))
    h.addColorStop(1, mix(body, '#1a1030', 0.26))
    c.fillStyle = h
    c.fill()
    c.strokeStyle = line
    c.lineWidth = 1.4
    c.stroke()
  })
}
