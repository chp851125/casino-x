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
 * 圓頭素面人偶：大圓頭、圓潤身體，沒有五官、頭髮與衣服，全身只有一個顏色。
 * 荷官用象牙白加紅領結。腳底在 (x, y)。
 */
export function drawPerson(p: Pen, x: number, y: number, color: string, pose: Pose = IDLE, dealer = false) {
  const {c} = p
  const body = dealer ? '#efe6d6' : color
  const line = mix(body, '#1a1016', 0.5)
  const swing = pose.moving ? Math.sin(pose.walk) : 0
  const bob = pose.moving ? Math.abs(Math.cos(pose.walk)) * 1.8 : 0
  /** 左上受光、右下轉暗的圓柱感 */
  const shade = (x0: number, y0: number, x1: number, y1: number) => {
    const g = c.createLinearGradient(x0, y0, x1, y1)
    g.addColorStop(0, mix(body, '#ffffff', 0.32))
    g.addColorStop(0.45, body)
    g.addColorStop(1, mix(body, '#1a1030', 0.3))
    return g
  }
  /** 粗圓線：先描深色外框，再填身體色 */
  const limb = (pts: [number, number, number, number, number, number], w: number) => {
    c.beginPath()
    c.moveTo(pts[0], pts[1])
    c.quadraticCurveTo(pts[2], pts[3], pts[4], pts[5])
    c.strokeStyle = line
    c.lineWidth = w + 2.4
    c.stroke()
    c.strokeStyle = shade(pts[0] - w, pts[1], pts[0] + w, pts[5])
    c.lineWidth = w
    c.stroke()
  }
  p.shadow(x, y, 20, 6.5)
  p.at(x, y, () => {
    c.lineCap = c.lineJoin = 'round'
    for (const s of [-1, 1]) {
      const k = swing * s * 5
      const lift = Math.max(0, swing * s) * 2.5
      c.beginPath()
      c.ellipse(s * 6.4 + k + pose.face * 0.8, -3 - lift, 6, 3.6, 0, 0, TAU)
      c.fillStyle = shade(s * 6 - 5, -6, s * 6 + 5, 0)
      c.fill()
      c.strokeStyle = line
      c.lineWidth = 1.2
      c.stroke()
      limb([s * 5.4, -27, s * 5.8 + k * 0.4, -15, s * 5.9 + k, -6 - lift], 8)
    }
    c.translate(0, -bob)
    for (const s of [-1, 1]) {
      const k = swing * s * -4.5
      limb([s * 8, -53, s * 13.5, -47, s * 17 + k, -28], 5.6)
    }
    // 肩窄臀寬的圓潤身體
    c.beginPath()
    c.moveTo(-3, -59)
    c.bezierCurveTo(-10, -58, -9.6, -46, -10.4, -34)
    c.quadraticCurveTo(-11, -23, -5, -22)
    c.quadraticCurveTo(0, -26, 5, -22)
    c.quadraticCurveTo(11, -23, 10.4, -34)
    c.bezierCurveTo(9.6, -46, 10, -58, 3, -59)
    c.closePath()
    c.fillStyle = shade(-9, -58, 9, -24)
    c.fill()
    c.strokeStyle = line
    c.lineWidth = 1.2
    c.stroke()
    // 蓋掉腿根與身體之間的描線，看起來是一體成形
    for (const s of [-1, 1]) p.el(s * 5.4, -25, 3.5, 3.4, body, 0)
    // 大圓頭
    c.beginPath()
    c.ellipse(0, -71, 13.8, 12.4, 0, 0, TAU)
    const g = c.createRadialGradient(-5, -77, 1, -1, -71, 15.5)
    g.addColorStop(0, mix(body, '#ffffff', 0.55))
    g.addColorStop(0.55, mix(body, '#ffffff', 0.08))
    g.addColorStop(1, mix(body, '#1a1030', 0.3))
    c.fillStyle = g
    c.fill()
    c.strokeStyle = line
    c.lineWidth = 1.3
    c.stroke()
    if (dealer) {
      p.poly([0, -56, -7, -60, -7, -52], '#c22a32', 1)
      p.poly([0, -56, 7, -60, 7, -52], '#c22a32', 1)
      p.el(0, -56, 2, 2, '#8c1f2c', 0.8)
    }
  })
}
