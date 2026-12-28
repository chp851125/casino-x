import {mix, type Pen} from './pen'

export interface Pose {
  /** 走路的相位（弧度）；站著時為 0 */
  walk: number
  /** 朝左 -1、朝右 1 */
  face: number
  moving: boolean
}
export const IDLE: Pose = {walk: 0, face: 1, moving: false}

/** 正常比例的人形，沒有五官，全身用同一個顏色的深淺區分玩家。腳底在 (x, y)。 */
export function drawPerson(p: Pen, x: number, y: number, color: string, pose: Pose = IDLE, dealer = false) {
  const swing = pose.moving ? Math.sin(pose.walk) : 0
  const bob = pose.moving ? Math.abs(Math.cos(pose.walk)) * 1.6 : 0
  const jacket = dealer ? '#2a2430' : color
  const pants = dealer ? '#1d1a22' : mix(color, '#1a1220', 0.58)
  const head = dealer ? '#d9c6b0' : mix(color, '#ffffff', 0.62)
  const hair = dealer ? '#3a2c26' : mix(color, '#1a1220', 0.42)
  p.shadow(x, y, 19, 6.5)
  p.at(x, y, () => {
    // 腿
    for (const s of [-1, 1]) {
      const k = swing * s * 5
      p.poly([s * 1, -36, s * 8.5, -36, s * 7 + k, -3, s * 2 + k, -3], pants, 1.3)
      p.rr(s * 4.5 + k - 4.5, -5, 10, 5.5, [3, 3, 1.5, 1.5], '#1d161c', 1)
    }
    p.c.translate(0, -bob)
    const arm = (s: number) =>
      p.at(s * 11.5, -57, () => {
        p.rr(-3.6, 0, 7.2, 25, 3.6, dealer ? '#f4efe6' : mix(jacket, '#000000', 0.12), 1.3)
        p.el(0, 26, 3.2, 3.6, head, 1)
      }, s * -0.1 - swing * s * 0.45)
    arm(-1)
    // 上身：肩寬腰窄的外套
    p.c.beginPath()
    p.c.moveTo(-11, -61)
    p.c.quadraticCurveTo(0, -65, 11, -61)
    p.c.quadraticCurveTo(14, -58, 11.5, -46)
    p.c.lineTo(10, -31)
    p.c.lineTo(-10, -31)
    p.c.lineTo(-11.5, -46)
    p.c.quadraticCurveTo(-14, -58, -11, -61)
    p.fill(jacket, -13, -64, 26, 33, 1.5)
    p.poly([-4.5, -62.5, 4.5, -62.5, 0, -50], dealer ? '#f4efe6' : mix(color, '#ffffff', 0.78), 0.9)
    if (dealer) p.poly([-5, -62, 0, -60, 5, -62, 5, -57, 0, -59, -5, -57], '#c22a32', 0.8)
    else p.line([0, -50, 0, -33], mix(color, '#1a1220', 0.45), 1.2)
    arm(1)
    // 頸與頭
    p.rr(-3, -68, 6, 7, 2, mix(head, '#000000', 0.12), 0.8)
    p.el(0, -76, 7.8, 9.6, head, 1.4)
    p.c.beginPath()
    p.c.ellipse(-pose.face * 0.8, -78, 8.6, 9.2, 0, Math.PI * (pose.face > 0 ? 0.86 : 1.02), Math.PI * (pose.face > 0 ? 1.98 : 2.14))
    p.c.quadraticCurveTo(0, -80, -pose.face * 0.8 - 7.5, -74)
    p.fill(hair, -9, -88, 18, 14, 1.1)
  })
}
