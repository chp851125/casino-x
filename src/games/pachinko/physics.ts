import {POCKETS} from '../../config/odds/pachinko'

/** 盤面大小。只用四則運算與開根號，每台電腦算出來的軌跡都一樣。 */
export const BW = 420
export const BH = 440
export const BALL = 6
export const PIN = 3.2
const DT = 1 / 120
/** 每幾步記一個畫面點 */
const EVERY = 2
export const FRAME_MS = DT * EVERY * 1000

/** 釘子：交錯排列，避開洞口上方。 */
export const PINS: [number, number][] = (() => {
  const out: [number, number][] = []
  for (let row = 0; row < 10; row++) {
    const y = 92 + row * 33
    const odd = row % 2
    for (let i = 0; i <= 11; i++) {
      const x = 24 + i * 36 + odd * 18
      if (x > BW - 16) continue
      if (POCKETS.some(p => Math.abs(p.x - x) < p.w + 22 && y - p.y > -22 && y - p.y < 22)) continue
      out.push([x, y])
    }
  }
  // 洞口兩側的導釘
  for (const p of POCKETS) out.push([p.x - p.w - 5, p.y - 5], [p.x + p.w + 5, p.y - 5])
  return out
})()

export interface Flight {
  /** 進了哪個洞，-1 代表沒進 */
  pocket: number
  /** 每一格畫面的位置 x、y 交錯 */
  path: number[]
}

/** power 0–100；seed 為 0–2^31 的整數，決定每次細微的差異。 */
export function launch(power: number, seed: number): Flight {
  let n = seed % 2147483647 || 1
  const rnd = () => (n = (n * 48271) % 2147483647) / 2147483647
  let x = 8
  let y = 30
  let vx = 50 + power * 5.2 + rnd() * 100
  let vy = -40 - rnd() * 24
  const path: number[] = []
  for (let step = 0; step < 1500; step++) {
    if (step % EVERY === 0) path.push(Math.round(x * 10) / 10, Math.round(y * 10) / 10)
    vy += 620 * DT
    x += vx * DT
    const from = y
    y += vy * DT
    if (x < BALL) {
      x = BALL
      vx = Math.abs(vx) * 0.6
    }
    if (x > BW - BALL) {
      x = BW - BALL
      vx = -Math.abs(vx) * 0.6
    }
    if (y < BALL) {
      y = BALL
      vy = Math.abs(vy) * 0.5
    }
    for (const [px, py] of PINS) {
      const dx = x - px
      const dy = y - py
      const d2 = dx * dx + dy * dy
      const r = BALL + PIN
      if (d2 >= r * r || d2 === 0) continue
      const d = Math.sqrt(d2)
      const nx = dx / d
      const ny = dy / d
      x = px + nx * r
      y = py + ny * r
      const dot = vx * nx + vy * ny
      if (dot < 0) {
        vx -= 1.55 * dot * nx
        vy -= 1.55 * dot * ny
        vx += (rnd() - 0.5) * 46
      }
    }
    for (let i = 0; i < POCKETS.length; i++) {
      const p = POCKETS[i]
      if (from <= p.y && y > p.y && Math.abs(x - p.x) < p.w) {
        path.push(p.x, p.y + 5)
        return {pocket: i, path}
      }
    }
    if (y > BH) break
  }
  path.push(Math.round(x * 10) / 10, BH)
  return {pocket: -1, path}
}
