import type {Stage} from './stage'

/** 搖骰動畫：k 到 stop 之前亂滾，之後停在結果。 */
export function rollingDice(u: Stage, faces: number[], cx: number, cy: number, k: number, {size = 56, gap = 72, stop = 0.68, face}: {size?: number; gap?: number; stop?: number; face?: (n: number, x: number, y: number, rot: number) => void} = {}) {
  const rolling = k < stop
  const frame = Math.floor(u.now / 70)
  faces.forEach((n, i) => {
    const bx = cx + (i - (faces.length - 1) / 2) * gap
    const j = rolling ? 1 : 0
    const x = bx + Math.sin(u.now / 47 + i * 2.1) * 13 * j
    const y = cy - Math.abs(Math.sin(u.now / 83 + i * 1.7)) * 24 * j
    const rot = rolling ? u.now / 120 + i * 2 : [0.12, -0.1, 0.06][i % 3]
    const show = rolling ? 1 + ((frame * 7 + i * 5) % 6) : n
    u.p.shadow(bx, cy + size * 0.52, size * 0.5, size * 0.16, 0.45)
    if (face) face(rolling ? show - 1 : n, x, y, rot)
    else u.p.die(x, y, show, size, rot)
  })
  if (rolling && k > 0) u.sfx('dice', 480)
}
