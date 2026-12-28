import {DECOR, FLOOR_H, STAIR, WALL_H, WORLD} from '../core/map'
import {APP_TITLE} from '../config/app'
import {mix, TAU, type Pen} from './pen'
import {G} from './theme'

/** 每層地毯的底色略有不同，一看就知道在幾樓。 */
const CARPET: Record<number, [string, string]> = {1: [G.carpet, G.carpet2], 2: ['#1f3a5c', '#264669'], 3: ['#3a2350', '#452b5e']}

/** 畫一整層的地板與牆，原點是該層左上角。 */
export function drawFloor(p: Pen, floor: number) {
  const {c} = p
  const [base, alt] = CARPET[floor]
  c.fillStyle = base
  c.fillRect(0, 0, WORLD.w, FLOOR_H)
  for (let y = 0; y <= FLOOR_H + 30; y += 60)
    for (let x = ((y / 60) % 2) * 30; x < WORLD.w + 30; x += 60) {
      c.save()
      c.beginPath()
      c.rect(0, 0, WORLD.w, FLOOR_H)
      c.translate(x, y)
      c.fillStyle = alt
      c.beginPath()
      c.moveTo(0, -30)
      c.lineTo(30, 0)
      c.lineTo(0, 30)
      c.lineTo(-30, 0)
      c.fill()
      c.globalAlpha = 0.42
      c.strokeStyle = G.motif
      c.lineWidth = 1.3
      for (let a = 0; a < 4; a++) {
        c.rotate(TAU / 4)
        c.beginPath()
        c.moveTo(0, -3)
        c.quadraticCurveTo(9, -11, 0, -21)
        c.quadraticCurveTo(-9, -11, 0, -3)
        c.stroke()
        c.beginPath()
        c.arc(8, -8, 3, 0, TAU)
        c.stroke()
      }
      c.fillStyle = G.motif
      c.beginPath()
      c.arc(0, 0, 2.6, 0, TAU)
      c.fill()
      c.restore()
    }
  // 中央走道
  const ax = STAIR.x - 10
  const aw = STAIR.w + 20
  c.fillStyle = mix(base, '#000000', 0.28)
  c.fillRect(ax, WALL_H, aw, FLOOR_H - WALL_H)
  for (const x of [ax + 8, ax + aw - 12]) {
    c.fillStyle = G.gold
    c.fillRect(x, WALL_H, 4, FLOOR_H - WALL_H)
  }
  for (let y = WALL_H + 40; y < FLOOR_H; y += 80) p.poly([ax + aw / 2, y - 20, ax + aw / 2 + 14, y, ax + aw / 2, y + 20, ax + aw / 2 - 14, y], mix(G.motif, base, 0.45), 0)

  drawWall(p, floor)
  // 暖色燈光
  c.save()
  c.globalCompositeOperation = 'screen'
  for (const x of [330, 850, 1280, 1710, 2230]) {
    p.glow(x, 300, 300, G.light, 0.2, 0.7)
    p.glow(x, 620, 330, G.light, 0.22, 0.62)
  }
  c.restore()
  const shade = c.createLinearGradient(0, WALL_H, 0, WALL_H + 70)
  shade.addColorStop(0, 'rgba(15,5,15,.45)')
  shade.addColorStop(1, 'rgba(15,5,15,0)')
  c.fillStyle = shade
  c.fillRect(0, WALL_H, WORLD.w, 70)
}

function drawWall(p: Pen, floor: number) {
  const {c} = p
  const g = c.createLinearGradient(0, 0, 0, WALL_H)
  g.addColorStop(0, G.wallB)
  g.addColorStop(1, G.wallA)
  c.fillStyle = g
  c.fillRect(0, 0, WORLD.w, WALL_H)
  for (let x = 0; x < WORLD.w; x += 80) {
    c.fillStyle = 'rgba(0,0,0,.13)'
    c.fillRect(x, 0, 40, WALL_H - 50)
    p.rr(x + 4, WALL_H - 48, 72, 42, 3, G.panel, 1.2)
    p.rr(x + 13, WALL_H - 40, 54, 26, 2, G.panelHi, 0.8)
  }
  p.rr(-5, WALL_H - 54, WORLD.w + 10, 7, 2, G.gold, 1)
  p.rr(-5, WALL_H - 7, WORLD.w + 10, 9, 2, G.wood, 1)
  for (const x of [120, 590, 1080, 1480, 1970, 2440]) {
    p.glow(x, 52, 80, G.light, 0.6)
    p.rr(x - 4, 52, 8, 20, 2, G.gold, 1)
    p.poly([x - 14, 54, x - 8, 34, x + 8, 34, x + 14, 54], '#ffe6a8', 1)
  }
  if (floor < 3) {
    // 往上的樓梯
    const {x, w} = STAIR
    c.fillStyle = '#1c0a0e'
    c.fillRect(x, 0, w, WALL_H)
    for (let i = 0; i < 10; i++) p.rr(x + 12, i * 15, w - 24, 15, 0, mix(G.woodHi, '#000000', 0.5 - i * 0.045), 0.8)
    p.rr(x + 52, 0, w - 104, WALL_H, 0, mix(G.carpet, '#000000', 0.1), 0)
    for (let i = 0; i < 10; i++) p.line([x + 52, i * 15, x + w - 52, i * 15], 'rgba(0,0,0,.35)', 1.5)
    for (const px of [x, x + w - 14]) {
      p.rr(px, 0, 14, WALL_H + 6, 3, G.wood, 1.6)
      p.rr(px + 3, 0, 8, WALL_H + 3, 3, G.gold, 0.8)
      p.el(px + 7, WALL_H + 2, 11, 11, G.gold, 1.6)
    }
  } else sign(p, STAIR.x + STAIR.w / 2, 48, APP_TITLE, 44, 320)
  for (const x of [460, 2100]) sign(p, x, 38, `${floor}F`, 30, 104)
}

function sign(p: Pen, x: number, y: number, s: string, size: number, w: number) {
  const h = size * 1.75
  p.rr(x - w / 2, y - h / 2, w, h, 11, G.gold, 2)
  p.rr(x - w / 2 + 7, y - h / 2 + 7, w - 14, h - 14, 7, '#5a1018', 1.5)
  p.title(s, x, y + 2, size)
  for (let i = 0; i <= w / 20; i++)
    for (const yy of [y - h / 2 + 3.5, y + h / 2 - 3.5]) {
      const xx = x - w / 2 + 6 + (i * (w - 12)) / Math.floor(w / 20)
      if (i > w / 20) continue
      p.glow(xx, yy, 9, '#fff0b0', 0.8)
      p.el(xx, yy, 2.3, 2.3, '#fff6cf', 0)
    }
}

/** 一件家具，原點是碰撞範圍左上角。 */
export function drawDecor(p: Pen, kind: (typeof DECOR)[number]['kind'], w: number, h: number) {
  switch (kind) {
    case 'plant': {
      const x = w / 2
      p.shadow(x, h, 26, 8)
      p.poly([x - 17, h - 30, x + 17, h - 30, x + 12, h, x - 12, h], '#b98a3a')
      for (let i = 0; i < 15; i++) {
        const l = 52 - Math.abs(i - 7) * 2.4
        p.at(x, h - 30, () => {
          p.c.beginPath()
          p.c.moveTo(0, 0)
          p.c.quadraticCurveTo(l * 0.5, -9, l, 0)
          p.c.quadraticCurveTo(l * 0.5, 7, 0, 0)
          p.fill(mix('#3f8a4a', '#b6d86a', (i % 4) * 0.12), 0, -9, l, 16, 1)
        }, -Math.PI / 2 + (i - 7) * 0.21)
      }
      return
    }
    case 'sofa':
      p.shadow(w / 2, h + 2, w * 0.54, 12)
      p.rr(0, -26, w, 62, 16, '#8a2434', 2)
      for (let i = 1; i < 6; i++) p.el((i * w) / 6, -6, 2.6, 2.6, G.gold, 0.6)
      p.rr(12, 16, w - 24, 34, 9, '#a8303f', 1.6)
      p.line([w / 2, 18, w / 2, 48], '#6a1a28', 1.6)
      for (const x of [-6, w - 20]) p.rr(x, 2, 26, 54, 12, '#7a1e2c', 1.8)
      return
    case 'bar':
      p.shadow(w / 2, h + 4, w * 0.52, 18)
      p.rr(20, -66, w - 40, 92, 5, mix(G.wood, '#000000', 0.25), 1.8)
      for (let r = 0; r < 2; r++) {
        for (let i = 0; i < 17; i++) {
          const x = 34 + i * ((w - 74) / 16)
          const q = ['#3a8a5a', '#c08a2a', '#a83a3a', '#5a7ac0', '#e8dcc0'][(i * 3 + r * 2) % 5]
          p.rr(x, -48 + r * 36, 9, 20, 2, q, 0.9)
          p.rr(x + 2.5, -56 + r * 36, 4, 9, 1, q, 0.8)
        }
        p.rr(26, -28 + r * 36, w - 52, 5, 1, G.woodHi, 0.8)
      }
      p.rr(0, 30, w, h - 26, 8, G.wood, 2)
      p.rr(-5, 24, w + 10, 15, 6, G.woodHi, 1.6)
      for (let i = 0; i < 6; i++) p.rr(16 + (i * (w - 32)) / 6, 46, (w - 32) / 6 - 8, h - 50, 3, G.panelHi, 1)
      for (let i = 0; i < 5; i++) p.poly([60 + i * 78, 14, 74 + i * 78, 14, 70 + i * 78, 28, 64 + i * 78, 28], ['#ffd35a', '#ff8a7a', '#9ae0c0', '#ffd35a', '#d8a0ff'][i], 1)
      return
    case 'fountain':
      p.shadow(w / 2, h * 0.7, w * 0.58, 24)
      p.el(w / 2, h * 0.55, w * 0.5, h * 0.46, '#d8c8a8', 2)
      p.el(w / 2, h * 0.5, w * 0.42, h * 0.36, '#5ab0c8', 1.4)
      p.rr(w / 2 - 9, -34, 18, 74, 4, '#d8c8a8', 1.6)
      p.el(w / 2, -30, 40, 13, '#d8c8a8', 1.6)
      p.el(w / 2, -33, 32, 8, '#7ac8dc', 1)
      for (const s of [-1, 1]) for (const k of [16, 28]) {
        p.c.beginPath()
        p.c.moveTo(w / 2, -52)
        p.c.quadraticCurveTo(w / 2 + s * k, -66, w / 2 + s * (k + 10), 32)
        p.c.strokeStyle = 'rgba(220,245,255,.75)'
        p.c.lineWidth = 2.4
        p.c.stroke()
      }
      return
    case 'statue':
      p.shadow(w / 2, h, w * 0.55, 13)
      p.rr(6, 8, w - 12, h - 8, 4, '#d8c8a8', 1.8)
      p.rr(0, 0, w, 14, 4, '#e8dcc0', 1.4)
      p.coin(w / 2, -46, 44, G.gold, 'X')
      return
  }
}
