import type {GameId} from '../config/games'
import type {TableSpot} from '../core/map'
import {drawPerson} from './person'
import {mix, TAU, type Pen} from './pen'
import {G, SANS} from './theme'

const REDS = [1, 3, 5, 7, 9, 12, 14, 16, 18, 19, 21, 23, 25, 27, 30, 32, 34, 36]
const CHIPS = ['#d8465a', '#3a78d4', '#e0a020', '#3aa86a', '#9a5ad0']

/** 圓角賭桌：木框、金線、絨布。 */
function table(p: Pen, w: number, h: number, r: number | number[], felt = G.felt) {
  p.shadow(w / 2, h + 12, w * 0.54, 26)
  for (const x of [34, w - 56]) p.rr(x, h - 12, 22, 34, 5, G.wood, 2)
  p.rr(0, 15, w, h, r, mix(G.wood, '#000000', 0.25), 2.2)
  p.rr(0, 0, w, h, r, G.wood, 2.2)
  p.rr(5, 4, w - 10, h - 9, r, G.woodHi, 1)
  p.rr(11, 10, w - 22, h - 21, r, felt, 1.5)
}

/** 半月形牌桌，附荷官。 */
function halfMoon(p: Pen, w: number, h: number, label: string, felt = G.felt) {
  const cx = w / 2
  p.shadow(cx, h + 12, w * 0.5, 24)
  p.rr(cx - 20, h - 24, 40, 44, 6, G.wood, 2)
  const shape = (dy: number, m: number, f: string, l: number) => {
    const {c} = p
    c.beginPath()
    c.moveTo(m, dy + m * 0.6)
    c.lineTo(w - m, dy + m * 0.6)
    c.bezierCurveTo(w - m, dy + h * 0.75 - m * 0.5, w * 0.8, dy + h - m, cx, dy + h - m)
    c.bezierCurveTo(w * 0.2, dy + h - m, m, dy + h * 0.75 - m * 0.5, m, dy + m * 0.6)
    c.closePath()
    p.fill(f, 0, dy, w, h, l)
  }
  drawPerson(p, cx, 22, '#000000', undefined, true)
  shape(13, 0, mix(G.wood, '#000000', 0.3), 2)
  shape(0, 0, G.wood, 2.2)
  shape(0, 5, G.woodHi, 1)
  shape(0, 11, felt, 1.5)
  p.c.save()
  p.c.globalAlpha = 0.8
  p.c.beginPath()
  p.c.ellipse(cx, 0, w * 0.31, h * 0.5, 0, 0.35, Math.PI - 0.35)
  p.c.strokeStyle = G.gold
  p.c.lineWidth = 1.5
  p.c.stroke()
  p.c.restore()
  p.title(label, cx, h * 0.58, 13, '#ffe9b0')
  p.rr(24, 16, 44, 15, 3, G.ink, 1.1)
  for (let i = 0; i < 4; i++) p.chip(33 + i * 9, 24, CHIPS[i], 1, 0.55)
  p.rr(w - 62, 15, 32, 19, 3, '#2a2430', 1.3)
}

const cards = (p: Pen, list: [number, number, number, number][], s = 0.62) => {
  for (const [x, y, r, suit] of list) p.card(x, y, r ? {r, s: suit} : null, s)
}

function machine(p: Pen, x: number, y: number, w: number, h: number, color: string, top: string) {
  p.shadow(x + w / 2, y + h + 2, w * 0.68, 12)
  p.rr(x, y + 14, w, h - 14, [10, 10, 5, 5], color, 2)
  p.rr(x + 4, y - 4, w - 8, 26, [14, 14, 4, 4], mix(color, '#ffe08a', 0.35), 1.6)
  p.text(top, x + w / 2, y + 10, 13, G.cream, 'center', SANS, w - 14)
  p.glow(x + w / 2, y + 46, w * 0.8, G.light, 0.28)
}

function slotMachine(p: Pen, x: number, y: number, color: string, symbols: string) {
  p.rr(x + 68, y + 44, 7, 34, 3, '#b8b8c4', 1.2)
  p.el(x + 71.5, y + 42, 7, 7, '#e0403c', 1.2)
  machine(p, x, y, 68, 122, color, '777')
  p.rr(x + 7, y + 28, 54, 36, 4, G.gold, 1.4)
  for (let i = 0; i < 3; i++) {
    p.rr(x + 10 + i * 17, y + 31, 15, 30, 2, '#fffdf4', 0.8)
    p.text(symbols[i], x + 17.5 + i * 17, y + 46, 13, [G.red, '#2a7a4a', '#c88a1a'][i])
  }
  p.rr(x + 3, y + 70, 62, 14, 3, mix(color, '#ffffff', 0.25), 1.2)
  for (let i = 0; i < 4; i++) p.el(x + 13 + i * 14, y + 77, 4, 3.2, ['#ffd95a', '#ff7a6a', '#7ae0a0', '#7ac8ff'][i], 1)
  p.rr(x + 14, y + 94, 40, 14, 3, G.ink, 1)
  for (const k of [26, 36]) p.el(x + k, y + 103, 5, 3, '#ffd35a', 0.8)
}

/** 立式展示板：看板類遊戲共用的外框。 */
function board(p: Pen, w: number, color: string, draw: () => void) {
  p.shadow(w / 2, 132, w * 0.5, 16)
  for (const x of [22, w - 36]) p.rr(x, 92, 14, 38, 4, G.wood, 1.8)
  p.rr(0, -52, w, 160, 12, G.gold, 2.2)
  p.rr(6, -46, w - 12, 148, 8, color, 1.4)
  draw()
}

export function drawWheel(p: Pen, x: number, y: number, r: number, labels: (string | number)[], rot = 0, palette = ['#c8323a', '#f0b93a', '#2f8f63', '#3a6fc4', '#8a4ab4', '#e8783a']) {
  p.el(x, y, r * 1.14, r * 1.14, G.gold, 2.4)
  labels.forEach((l, i) => {
    const a = rot + (i / labels.length) * TAU
    p.c.beginPath()
    p.c.moveTo(x, y)
    p.c.arc(x, y, r, a, a + TAU / labels.length)
    p.c.closePath()
    p.fill(palette[i % palette.length], x - r, y - r, r * 2, r * 2, 1)
    p.at(x, y, () => p.text(l, r * 0.76, 0, r * 0.2, '#ffffff'), a + TAU / labels.length / 2)
  })
  p.el(x, y, r * 0.22, r * 0.22, G.gold, 1.6)
}

/** 每款遊戲在地圖上的桌子；原點是碰撞範圍的左上角，會往上超出。 */
const ART: Record<GameId, (p: Pen, w: number, h: number) => void> = {
  slots: (p, w) => {
    const syms = ['7★♣', '♦7♥', '★★7']
    for (let i = 0; i < 3; i++) slotMachine(p, w / 2 - 134 + i * 94, 8, ['#a82a32', '#1f6b5a', '#a86c1c'][i], syms[i])
  },
  wheel: (p, w) => {
    p.shadow(w / 2, 130, 90, 16)
    p.rr(w / 2 - 46, 102, 92, 28, 6, G.wood, 2)
    p.rr(w / 2 - 8, 70, 16, 40, 3, G.woodHi, 1.5)
    drawWheel(p, w / 2, 20, 74, ['×1', '×3', '×1', '×5', '×1', '×10', '×3', '×1', '×5', '×28', '×1', '×3'])
    p.poly([w / 2 - 10, -76, w / 2 + 10, -76, w / 2, -54], '#fff3d0')
    for (const s of [-1, 1]) for (let i = 0; i < 3; i++) p.chip(w / 2 + s * (78 + i * 18), 116, CHIPS[(i + (s > 0 ? 2 : 0)) % 5], 3 + i, 0.9)
  },
  scratch: (p, w) => {
    p.shadow(w / 2, 130, w * 0.5, 16)
    for (let i = 0; i < 6; i++) p.poly([10 + i * 43.3, -40, 53.3 + i * 43.3, -40, 50 + i * 43.3, -14, 13.3 + i * 43.3, -14], i % 2 ? '#fff3d6' : G.red, 1.4)
    p.rr(18, -16, 10, 70, 2, G.wood, 1.5)
    p.rr(w - 28, -16, 10, 70, 2, G.wood, 1.5)
    drawPerson(p, w / 2, 58, '#000000', undefined, true)
    p.rr(4, 48, w - 8, 82, 8, G.wood, 2)
    p.rr(4, 44, w - 8, 14, 4, G.woodHi, 1.4)
    ;['#d8465a', '#e0a020', '#3a8a6a'].forEach((q, i) => {
      p.rr(34 + i * 76, 68, 60, 46, 5, q, 1.4)
      p.rr(40 + i * 76, 86, 48, 22, 3, '#c9c9d2', 1)
      p.text(['三同', '幸運號', '發財金'][i], 64 + i * 76, 77, 11, '#ffffff')
      for (let k = 0; k < 3; k++) p.el(50 + i * 76 + k * 14, 97, 5, 5, k === 1 ? '#ffd95a' : '#9a9aa6', 0.8)
    })
  },
  race: (p, w) =>
    board(p, w, '#2f6b3f', () => {
      for (let i = 0; i < 4; i++) {
        p.rr(16, -32 + i * 31, w - 32, 27, 4, i % 2 ? '#b98a55' : '#c79a64', 1)
        const x = 60 + [120, 60, 150, 90][i]
        p.el(x, -20 + i * 31, 13, 7, ['#f4efe6', '#e08a3a', '#8a8a98', '#7a4a2a'][i], 1.2)
        p.el(x + 12, -26 + i * 31, 6, 5.5, ['#f4efe6', '#e08a3a', '#8a8a98', '#7a4a2a'][i], 1.2)
        p.line([x - 7, -14 + i * 31, x - 9, -8 + i * 31], '#3a2a24', 2)
        p.line([x + 6, -14 + i * 31, x + 8, -8 + i * 31], '#3a2a24', 2)
      }
      for (let i = 0; i < 12; i++) p.rr(w - 40 + (i % 2) * 6, -34 + i * 10.3, 6, 10, 0, '#ffffff', 0)
    }),
  roulette: (p, w, h) => {
    table(p, w, h, [70, 34, 34, 70])
    drawPerson(p, w - 40, 14, '#000000', undefined, true)
    p.rr(w - 90, 1, 80, 9, 2, G.woodHi, 0)
    drawRouletteWheel(p, 70, 72, 52, 0)
    for (let i = 0; i < 12; i++)
      for (let j = 0; j < 3; j++) {
        const n = i * 3 + 3 - j
        p.rr(138 + i * 13.6, 30 + j * 21, 13.6, 21, 0, REDS.includes(n) ? '#c22a32' : '#1d1a22', 0)
        p.box(138 + i * 13.6, 30 + j * 21, 13.6, 21, 0, '#f6efdc', 0.8)
        p.text(n, 145 + i * 13.6, 41 + j * 21, 8, '#ffffff')
      }
    ;['小', '雙', '紅', '黑', '單', '大'].forEach((s, i) => {
      p.box(138 + i * 27.2, 93, 27.2, 22, 0, '#f6efdc', 0.8)
      p.text(s, 151.6 + i * 27.2, 104, 11, '#fff8e4')
    })
    p.chip(172, 60, CHIPS[1], 3, 0.8)
    p.chip(240, 80, CHIPS[2], 2, 0.8)
    p.chip(206, 104, CHIPS[0], 4, 0.8)
  },
  sicbo: (p, w, h) => {
    table(p, w, h, 30)
    drawPerson(p, w / 2, 14, '#000000', undefined, true)
    p.rr(w / 2 - 40, 1, 80, 9, 2, G.woodHi, 0)
    ;[['大', '#c22a32', 32], ['小', '#1d3a7a', w - 96]].forEach(([s, q, x]) => {
      p.rr(x as number, 30, 64, 62, 5, q as string, 1.2)
      p.title(s as string, (x as number) + 32, 62, 34)
    })
    p.el(w / 2, 68, 48, 34, mix(G.wood, '#000000', 0.2), 1.6)
    p.die(w / 2 - 20, 62, 5, 24, 0.2)
    p.die(w / 2 + 14, 58, 1, 24, -0.3)
    p.die(w / 2 + 2, 80, 3, 24, 0.5)
    for (let i = 0; i < 6; i++) p.die(62 + i * 39, 114, i + 1, 19)
  },
  'hi-lo': (p, w, h) => {
    halfMoon(p, w, h, '')
    cards(p, [[w / 2 - 26, 58, 7, 1], [w / 2 + 26, 58, 0, 0]], 0.86)
    p.poly([84, 66, 106, 34, 128, 66], '#e8c04a', 1.4)
    p.poly([w - 84, 40, w - 106, 72, w - 128, 40], '#5a9ae0', 1.4)
    p.title('大', 106, 82, 15)
    p.title('小', w - 106, 86, 15)
  },
  'dragon-tiger': (p, w, h) => {
    halfMoon(p, w, h, '')
    p.rr(66, 38, 70, 54, 6, '#a82430', 1.3)
    p.rr(w - 136, 38, 70, 54, 6, '#2a4a8a', 1.3)
    p.title('龍', 90, 66, 30)
    p.title('虎', w - 90, 66, 30)
    cards(p, [[w / 2 - 20, 62, 13, 0], [w / 2 + 20, 62, 6, 2]], 0.7)
    p.title('和', w / 2, 106, 15)
  },
  'fish-prawn-crab': (p, w, h) => {
    table(p, w, h, 26, '#7a2430')
    drawPerson(p, w / 2, 14, '#000000', undefined, true)
    p.rr(w / 2 - 40, 1, 80, 9, 2, G.woodHi, 0)
    ;['魚', '蝦', '蟹', '雞', '錢', '葫'].forEach((s, i) => {
      const x = 32 + (i % 3) * 64
      const y = 26 + Math.floor(i / 3) * 48
      p.rr(x, y, 58, 42, 5, ['#2f6fb4', '#d8703a', '#c0392f', '#d9a020', '#7a9a2a', '#3a8a5a'][i], 1.2)
      p.title(s, x + 29, y + 22, 23, '#ffffff')
    })
    p.el(w - 62, 70, 40, 32, mix(G.wood, '#000000', 0.2), 1.6)
    ;['魚', '蟹', '錢'].forEach((s, i) => {
      p.rr(w - 90 + i * 20, 54 + (i % 2) * 16, 20, 20, 4, '#fffaf0', 1)
      p.title(s, w - 80 + i * 20, 65 + (i % 2) * 16, 13, G.red)
    })
  },
  plinko: (p, w) =>
    board(p, w, '#2a2350', () => {
      for (let r = 0; r < 7; r++) for (let i = 0; i <= r + 2; i++) p.el(w / 2 + (i - (r + 2) / 2) * 22, -30 + r * 15, 3, 3, G.goldHi, 0)
      ;['10', '3', '1.4', '1', '.5', '1', '1.4', '3', '10'].forEach((s, i) => {
        p.rr(23 + i * 26, 78, 24, 18, 3, ['#d8323a', '#e0702a', '#e0a020', '#8aa030', '#3a8a5a', '#8aa030', '#e0a020', '#e0702a', '#d8323a'][i], 1)
        p.text(s, 35 + i * 26, 87, 10, '#ffffff')
      })
      p.el(w / 2 + 16, 22, 6, 6, '#ff6a8a', 1.2)
    }),
  pachinko: (p, w) => {
    for (let i = 0; i < 3; i++) {
      const x = w / 2 - 134 + i * 94
      const q = ['#8a3a9a', '#2a6a9a', '#b04a3a'][i]
      machine(p, x, 0, 78, 130, q, '柏青哥')
      p.el(x + 39, 58, 32, 34, '#f8e8c8', 1.6)
      for (let k = 0; k < 9; k++) p.el(x + 20 + (k % 3) * 19 + (Math.floor(k / 3) % 2) * 4, 42 + Math.floor(k / 3) * 13, 1.8, 1.8, '#8a6a3a', 0)
      p.rr(x + 30, 78, 18, 9, 3, G.red, 1)
      p.el(x + 60, 108, 9, 9, '#c8c8d4', 1.4)
      p.rr(x + 10, 102, 38, 13, 5, G.ink, 1)
      for (let k = 0; k < 4; k++) p.el(x + 17 + k * 8, 108, 3.4, 3.4, '#e4e4ee', 0.8)
    }
  },
  keno: (p, w) =>
    board(p, w, '#1f3a5a', () => {
      for (let i = 0; i < 40; i++) {
        const x = 24 + (i % 10) * 24
        const y = -36 + Math.floor(i / 10) * 32
        const hit = [3, 11, 16, 24, 27, 38].includes(i)
        p.rr(x, y, 21, 27, 4, hit ? '#e8b430' : '#33557f', 1)
        p.text(i + 1, x + 10.5, y + 14, 11, hit ? G.ink : '#dbe8f8')
      }
    }),
  bingo: (p, w) => {
    p.shadow(w / 2, 130, w * 0.5, 16)
    p.rr(6, 62, w - 12, 68, 8, G.wood, 2)
    p.rr(6, 56, w - 12, 14, 4, G.woodHi, 1.4)
    p.line([82, 60, 82, 4], G.gold, 5)
    p.line([198, 60, 198, 4], G.gold, 5)
    p.el(w / 2, 6, 56, 56, 'rgba(255,240,200,.18)', 2)
    for (let i = 0; i < 8; i++) p.line([w / 2, -50, w / 2 + Math.cos((i / 8) * TAU) * 56, 6 + Math.sin((i / 8) * TAU) * 40, w / 2, 62], 'rgba(217,169,74,.6)', 1)
    for (let i = 0; i < 11; i++) {
      const x = w / 2 - 36 + (i % 5) * 18 + (i > 4 ? 6 : 0)
      const y = 42 - Math.floor(i / 5) * 15
      p.el(x, y, 9, 9, CHIPS[i % 5], 1.2)
      p.el(x, y, 5, 5, '#ffffff', 0)
    }
    ;[...'BINGO'].forEach((s, i) => {
      p.el(56 + i * 42, 98, 17, 17, CHIPS[i], 1.5)
      p.text(s, 56 + i * 42, 99, 18, '#ffffff')
    })
  },
  blackjack: (p, w, h) => {
    halfMoon(p, w, h, 'BLACKJACK 3:2')
    cards(p, [[w / 2 - 15, 42, 1, 0], [w / 2 + 13, 42, 13, 1]])
    ;[[62, 62], [112, 104], [w - 112, 104], [w - 62, 62]].forEach(([x, y], i) => p.chip(x, y, CHIPS[i], 2 + (i % 3), 0.9))
  },
  'ten-half': (p, w, h) => {
    halfMoon(p, w, h, '十 點 半')
    cards(p, [[w / 2 - 28, 42, 10, 3], [w / 2, 42, 12, 1], [w / 2 + 28, 42, 0, 0]])
    ;[[70, 64], [w - 70, 64]].forEach(([x, y], i) => p.chip(x, y, CHIPS[i + 1], 3, 0.9))
  },
  sangong: (p, w, h) => {
    halfMoon(p, w, h, '三 公')
    cards(p, [[w / 2 - 28, 42, 11, 0], [w / 2, 42, 12, 1], [w / 2 + 28, 42, 13, 2]])
    ;[[70, 64], [w - 70, 64]].forEach(([x, y], i) => p.chip(x, y, CHIPS[i + 3], 4, 0.9))
  },
  'dragon-gate': (p, w, h) => {
    halfMoon(p, w, h, '射 龍 門')
    for (const x of [w / 2 - 62, w / 2 + 62]) {
      p.rr(x - 21, 20, 42, 6, 2, G.red, 1)
      cards(p, [[x, 50, x < w / 2 ? 3 : 12, x < w / 2 ? 1 : 3]], 0.76)
    }
    p.line([w / 2 - 34, 50, w / 2 + 30, 50], G.gold, 3)
    p.poly([w / 2 + 28, 42, w / 2 + 40, 50, w / 2 + 28, 58], G.gold, 1)
  },
  'video-poker': (p, w) => {
    for (let i = 0; i < 3; i++) {
      const x = w / 2 - 134 + i * 94
      machine(p, x, 0, 78, 130, ['#24507a', '#7a2a4a', '#3a6a3a'][i], 'POKER')
      p.rr(x + 7, 28, 64, 42, 4, '#101a30', 1.4)
      for (let k = 0; k < 5; k++) p.card(x + 14 + k * 12.5, 49, k === i + 1 ? null : {r: [10, 11, 12, 13, 1][k], s: i}, 0.27)
      for (let k = 0; k < 5; k++) p.rr(x + 9 + k * 12.5, 78, 10, 8, 2, k % 2 ? '#e8b430' : '#e0524a', 1)
      p.rr(x + 18, 100, 42, 14, 3, G.ink, 1)
    }
  },
  crash: (p, w) =>
    board(p, w, '#141a34', () => {
      for (let i = 1; i < 5; i++) p.line([18, -44 + i * 29, w - 18, -44 + i * 29], '#2c3560', 1)
      const {c} = p
      c.beginPath()
      c.moveTo(24, 88)
      c.quadraticCurveTo(170, 84, 214, -14)
      c.strokeStyle = '#ffcf4a'
      c.lineWidth = 5
      c.stroke()
      p.at(218, -20, () => {
        p.poly([0, -18, 9, -2, 9, 12, -9, 12, -9, -2], '#f4efe6', 1.5)
        p.poly([-9, 4, -16, 15, -9, 12], G.red, 1)
        p.poly([9, 4, 16, 15, 9, 12], G.red, 1)
        p.poly([-5, 13, 5, 13, 0, 25], '#ff9a3a', 0)
        p.el(0, -2, 3.4, 3.4, '#5ab0e8', 1)
      }, 0.45)
      p.num('×7.42', 86, -8, 32)
    }),
  tower: (p, w) => {
    p.shadow(w / 2, 130, 90, 16)
    for (let i = 0; i < 7; i++) {
      const ww = 176 - i * 15
      p.rr(w / 2 - ww / 2, 106 - i * 26, ww, 24, 4, i % 2 ? '#8a4a2a' : '#a8683a', 1.7)
      const n = 4
      for (let k = 0; k < n; k++) p.rr(w / 2 - ww / 2 + 7 + (k * (ww - 12)) / n, 111 - i * 26, (ww - 12) / n - 4, 14, 3, (k + i) % 3 === 0 ? '#ffd95a' : '#4a2a1c', 0.9)
    }
    p.poly([w / 2 - 42, -50, w / 2 + 42, -50, w / 2, -84], G.red, 1.8)
    p.el(w / 2, -86, 5, 5, G.gold, 1.2)
  },
  mines: (p, w) =>
    board(p, w, '#274a3c', () => {
      for (let i = 0; i < 25; i++) {
        const x = 66 + (i % 5) * 30
        const y = -38 + Math.floor(i / 5) * 27
        const open = [6, 7, 12, 18].includes(i)
        p.rr(x, y, 27, 24, 4, open ? '#e8dcc0' : '#4f8a6e', 1.1)
        if (open && i !== 18) p.poly([x + 13.5, y + 4, x + 21, y + 12, x + 13.5, y + 20, x + 6, y + 12], '#4ac0e8', 1)
        if (i === 18) p.el(x + 13.5, y + 12, 7, 7, '#2a2430', 1)
      }
    }),
  baccarat: (p, w, h) => {
    table(p, w, h, [40, 40, 75, 75], '#1d5a6b')
    drawPerson(p, w / 2, 14, '#000000', undefined, true)
    p.rr(w / 2 - 40, 1, 80, 9, 2, G.woodHi, 0)
    ;[['閒', '#2f62b4', 56], ['和', '#2f8f5a', w / 2 - 26], ['莊', '#b42a34', w - 108]].forEach(([s, q, x]) => {
      p.rr(x as number, 74, 52, 38, 6, q as string, 1.2)
      p.title(s as string, (x as number) + 26, 94, 22)
    })
    cards(p, [[w / 2 - 56, 44, 9, 0], [w / 2 - 28, 44, 12, 2], [w / 2 + 28, 44, 3, 3], [w / 2 + 56, 44, 5, 1]])
  },
  craps: (p, w, h) => {
    table(p, w, h, 40)
    p.box(24, 24, w - 48, h - 50, 28, '#f6efdc', 1.5)
    p.box(40, 38, w - 80, h - 78, 18, '#f6efdc', 1)
    p.title('PASS LINE', w / 2, h - 35, 12, '#fff8e4')
    ;['4', '5', '6', '8', '9', '10'].forEach((s, i) => {
      p.box(54 + i * 36, 44, 32, 28, 3, G.gold, 1.2)
      p.num(s, 70 + i * 36, 59, 16)
    })
    p.title('COME', 108, 92, 17, '#ff9a8a')
    p.die(w - 114, 92, 4, 24, 0.3, '#d8323a')
    p.die(w - 82, 88, 3, 24, -0.25, '#d8323a')
    p.chip(70, 58, CHIPS[1], 3, 0.8)
  },
  niuniu: (p, w, h) => {
    halfMoon(p, w, h, '', '#6b2a4a')
    p.at(w / 2, 104, () => {
      for (const s of [-1, 1]) {
        p.poly([s * 14, -10, s * 28, -24, s * 24, -4], '#f4e8d0', 1.3)
        p.el(s * 20, 0, 8, 5, '#8a5a34', 1.2)
      }
      p.el(0, 0, 18, 17, '#a86c3c', 1.6)
      p.el(0, 9, 12, 8, '#e8c8a0', 1.2)
      for (const s of [-1, 1]) p.el(s * 4, 9, 1.8, 2.2, '#5a3a24', 0)
    })
    cards(p, [0, 1, 2, 3, 4].map(i => [w / 2 - 52 + i * 26, 48, [10, 4, 6, 13, 12][i], i % 4] as [number, number, number, number]))
  },
  crossing: (p, w, h) => {
    p.shadow(w / 2, h + 8, w * 0.53, 22)
    p.rr(0, 0, w, h + 8, 14, G.wood, 2.2)
    p.rr(8, 7, w - 16, h - 8, 9, '#4d8a4a', 1.4)
    for (let i = 0; i < 4; i++) {
      p.rr(66 + i * 50, 9, 42, h - 12, 0, '#4a4a56', 1)
      for (let k = 0; k < 4; k++) p.rr(86 + i * 50, 18 + k * 34, 3, 16, 1, '#f0e8d0', 0)
      p.rr(73 + i * 50, [30, 86, 50, 98][i], 28, 38, 7, CHIPS[i], 1.4)
      p.rr(77 + i * 50, [38, 94, 58, 106][i], 20, 9, 3, '#bfe0f0', 0.9)
    }
    p.at(36, 84, () => {
      p.el(0, 0, 13, 12, '#fffaf0', 1.5)
      p.el(7, -13, 8, 8, '#fffaf0', 1.4)
      p.poly([14, -14, 21, -11, 14, -9], '#f0a030', 1)
      p.poly([4, -20, 8, -26, 11, -20], G.red, 1)
    })
    p.title('終', w - 32, h / 2, 22)
  }
}

export function drawRouletteWheel(p: Pen, x: number, y: number, r: number, rot: number) {
  const order = [0, 32, 15, 19, 4, 21, 2, 25, 17, 34, 6, 27, 13, 36, 11, 30, 8, 23, 10, 5, 24, 16, 33, 1, 20, 14, 31, 9, 22, 18, 29, 7, 28, 12, 35, 3, 26]
  p.el(x, y + r * 0.08, r * 1.16, r * 1.16, mix(G.wood, '#000000', 0.3), 0)
  p.el(x, y, r * 1.16, r * 1.16, G.wood, 2)
  p.el(x, y, r * 1.04, r * 1.04, G.gold, 1)
  order.forEach((n, i) => {
    const a = rot + ((i - 0.5) / 37) * TAU
    p.c.beginPath()
    p.c.moveTo(x, y)
    p.c.arc(x, y, r, a, a + TAU / 37)
    p.c.closePath()
    p.c.fillStyle = n === 0 ? '#1f9a5a' : REDS.includes(n) ? '#c22a32' : '#1d1a22'
    p.c.fill()
    if (r > 90) p.at(x, y, () => p.text(n, r * 0.9, 0, r * 0.085, '#ffffff'), a + TAU / 74)
  })
  p.el(x, y, r * 0.7, r * 0.7, G.woodHi, 1.2)
  for (let i = 0; i < 8; i++) p.line([x, y, x + Math.cos(rot + (i * TAU) / 8) * r * 0.68, y + Math.sin(rot + (i * TAU) / 8) * r * 0.68], mix(G.wood, '#000000', 0.2), 1)
  p.el(x, y, r * 0.2, r * 0.2, G.gold, 1.4)
  p.el(x, y - r * 0.05, r * 0.09, r * 0.09, '#fff2c0', 1)
}

export function drawTableArt(p: Pen, t: TableSpot, name: string, built: boolean) {
  ART[t.id](p, t.box.w, t.box.h)
  p.plaque(name, t.box.w / 2, t.box.h + 4, 15)
  if (built) return
  // 還沒完成的桌子圍上施工帶
  const {w, h} = t.box
  p.at(w / 2, h * 0.42, () => {
    p.clip(-w / 2, -14, w, 28, 3, () => {
      p.rr(-w / 2, -14, w, 28, 0, '#f0c030', 0)
      for (let x = -w / 2 - 20; x < w / 2 + 20; x += 34) p.poly([x, 14, x + 14, 14, x + 30, -14, x + 16, -14], '#2a2430', 0)
    })
    p.rr(-46, -15, 92, 30, 4, '#f0c030', 1.5)
    p.title('施工中', 0, 1, 19, '#2a1210')
  }, -0.05)
}
