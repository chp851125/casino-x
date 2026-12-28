import {GAMES, type GameId} from '../config/games'

/**
 * 一張大地圖，由下往上是 1F、2F、3F，中間以樓梯相連。
 * 座標單位是畫素；y 越小越靠近頂樓。
 */
export const FLOOR_H = 960
export const WALL_H = 150
export const WORLD = {w: 2560, h: FLOOR_H * 3}
export const STAIR = {x: 1170, w: 220}
export const PLAYER_R = 15
export const SPEED = 290
/** 腳的位置離桌子多近可以開始玩 */
const REACH = 62
/** 離上鎖的門多近會看到開放條件 */
const GATE_REACH = 150

export interface Rect {
  x: number
  y: number
  w: number
  h: number
}
export interface TableSpot {
  id: GameId
  floor: 1 | 2 | 3
  /** 桌子的碰撞範圍，也是畫圖的範圍 */
  box: Rect
}

export const floorTop = (floor: number) => (3 - floor) * FLOOR_H
export const floorAt = (y: number) => 3 - Math.min(2, Math.max(0, Math.floor(y / FLOOR_H)))

const COLS = [330, 850, 1710, 2230]
/** 每層的擺放格：靠牆一排、中間一排、入口一排 */
const ROWS = [235, 520, 790]

export const TABLES: TableSpot[] = GAMES.map(g => {
  const n = GAMES.filter(o => o.floor === g.floor).indexOf(g)
  const row = Math.floor(n / 4)
  // 第三排只有一桌，放在左側，不擋住中央走道
  const cx = COLS[n % 4]
  const [w, h] = row === 0 ? [280, 130] : [320, 150]
  return {id: g.id, floor: g.floor, box: {x: cx - w / 2, y: floorTop(g.floor) + ROWS[row] - h / 2, w, h}}
})

/** 裝飾家具，同樣會擋路。 */
export const DECOR: {kind: 'bar' | 'fountain' | 'sofa' | 'plant' | 'statue'; floor: number; box: Rect}[] = [
  {kind: 'bar', floor: 1, box: {x: 1990, y: floorTop(1) + 740, w: 420, h: 90}},
  {kind: 'sofa', floor: 1, box: {x: 760, y: floorTop(1) + 770, w: 200, h: 60}},
  {kind: 'fountain', floor: 1, box: {x: 1200, y: floorTop(1) + 420, w: 160, h: 90}},
  {kind: 'bar', floor: 2, box: {x: 150, y: floorTop(2) + 750, w: 420, h: 90}},
  {kind: 'sofa', floor: 2, box: {x: 760, y: floorTop(2) + 770, w: 200, h: 60}},
  {kind: 'sofa', floor: 2, box: {x: 1620, y: floorTop(2) + 770, w: 200, h: 60}},
  {kind: 'statue', floor: 2, box: {x: 2180, y: floorTop(2) + 760, w: 100, h: 50}},
  {kind: 'fountain', floor: 3, box: {x: 1200, y: floorTop(3) + 420, w: 160, h: 90}},
  {kind: 'bar', floor: 3, box: {x: 1990, y: floorTop(3) + 750, w: 420, h: 90}},
  {kind: 'sofa', floor: 3, box: {x: 760, y: floorTop(3) + 770, w: 200, h: 60}},
  {kind: 'statue', floor: 3, box: {x: 280, y: floorTop(3) + 760, w: 100, h: 50}},
  ...[1, 2, 3].flatMap(f =>
    [60, 590, 1110, 1450, 1970, 2500].map(x => ({kind: 'plant' as const, floor: f, box: {x: x - 18, y: floorTop(f) + (x === 60 || x === 2500 ? 380 : 175), w: 36, h: 24}}))
  )
]

const SOLIDS: Rect[] = [...TABLES.map(t => t.box), ...DECOR.map(d => d.box)]

/** 各層上方的牆，只有樓梯口能通過。 */
const WALLS: Rect[] = [1, 2, 3].flatMap(f => {
  const y = floorTop(f)
  if (f === 3) return [{x: 0, y, w: WORLD.w, h: WALL_H}]
  return [
    {x: 0, y, w: STAIR.x, h: WALL_H},
    {x: STAIR.x + STAIR.w, y, w: WORLD.w - STAIR.x - STAIR.w, h: WALL_H}
  ]
})

const hits = (r: Rect, x: number, y: number) =>
  x > r.x - PLAYER_R && x < r.x + r.w + PLAYER_R && y > r.y - 6 && y < r.y + r.h + 12

/** 通往上一層的門；還沒解鎖就擋住。 */
export const gateRect = (toFloor: number): Rect => ({x: STAIR.x, y: floorTop(toFloor - 1) + WALL_H - 40, w: STAIR.w, h: 20})

/** 站在還沒開放的樓梯門前時，是哪一層的門。 */
export function nearGate(x: number, y: number, unlocked: number): 2 | 3 | null {
  for (const f of [2, 3] as const) {
    const g = gateRect(f)
    if (unlocked < f && Math.hypot(Math.max(g.x - x, 0, x - g.x - g.w), y - g.y - g.h) < GATE_REACH) return f
  }
  return null
}

export function blocked(x: number, y: number, unlocked: number): boolean {
  if (x < PLAYER_R || x > WORLD.w - PLAYER_R || y < WALL_H + 8 || y > WORLD.h - 14) return true
  if (unlocked < 2 && hits(gateRect(2), x, y)) return true
  if (unlocked < 3 && hits(gateRect(3), x, y)) return true
  return WALLS.some(r => hits(r, x, y)) || SOLIDS.some(r => hits(r, x, y))
}

/** 走一步：斜著撞到東西時沿著邊滑動。 */
export function step(p: {x: number; y: number}, dx: number, dy: number, dt: number, unlocked: number) {
  const len = Math.hypot(dx, dy)
  if (!len) return p
  // 分成小段走，避免一次跨過薄的障礙物
  const total = SPEED * Math.min(dt, 0.1)
  const n = Math.ceil(total / 6)
  let {x, y} = p
  for (let i = 0; i < n; i++) {
    const sx = ((dx / len) * total) / n
    const sy = ((dy / len) * total) / n
    if (!blocked(x + sx, y, unlocked)) x += sx
    if (!blocked(x, y + sy, unlocked)) y += sy
  }
  return {x, y}
}

/** 身邊最近、可以開始玩的桌子。 */
export function nearTable(x: number, y: number): TableSpot | null {
  let best: TableSpot | null = null
  let min = REACH
  for (const t of TABLES) {
    const {box: b} = t
    const d = Math.hypot(Math.max(b.x - x, 0, x - b.x - b.w), Math.max(b.y - y, 0, y - b.y - b.h))
    if (d < min) [best, min] = [t, d]
  }
  return best
}

export const spawnPoint = (slot: number) => ({x: 1155 + slot * 50, y: WORLD.h - 130})
