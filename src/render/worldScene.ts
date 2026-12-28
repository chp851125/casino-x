import {gameInfo, type GameId} from '../config/games'
import {DECOR, FLOOR_H, floorTop, gateRect, nearGate, nearTable, step, TABLES, WORLD, type TableSpot} from '../core/map'
import {Pen, TAU, type Ctx2D} from './pen'
import {drawPerson} from './person'
import {drawDecor, drawFloor} from './room'
import {drawTableArt} from './tableArt'
import {G, PLAYER_COLORS} from './theme'

export interface Walker {
  slot: number
  name: string
  x: number
  y: number
  /** 對方傳來的目標位置，畫面上平滑追過去 */
  tx: number
  ty: number
  walk: number
  face: number
  moving: boolean
}

interface Sprite {
  img: HTMLCanvasElement
  ox: number
  oy: number
}
interface Floating {
  slot: number
  text: string
  color: string
  at: number
}

const KEYS: Record<string, [number, number]> = {
  KeyW: [0, -1], ArrowUp: [0, -1], KeyS: [0, 1], ArrowDown: [0, 1],
  KeyA: [-1, 0], ArrowLeft: [-1, 0], KeyD: [1, 0], ArrowRight: [1, 0]
}

/** 大地圖：鏡頭只平移跟隨，不縮放也不旋轉。 */
export class WorldScene {
  readonly walkers = new Map<number, Walker>()
  me = 0
  unlocked = 1
  /** 沒有開著遊戲或選單時才能走動 */
  active = true
  near: TableSpot | null = null
  /** 身邊還沒開放的樓層 */
  gateNear: 2 | 3 | null = null
  seats: (GameId | null)[] = []
  built: (id: GameId) => boolean = () => false
  onOpen: (id: GameId) => void = () => {}
  onFar: () => void = () => {}
  /** 畫在人物頭上的額外內容（表情） */
  overhead: (p: Pen, w: Walker, now: number) => void = () => {}
  private keys = new Set<string>()
  private cam: {x: number; y: number} | null = null
  private floors = new Map<number, HTMLCanvasElement>()
  private sprites = new Map<string, Sprite>()
  private floats: Floating[] = []
  private pen: Pen
  private dpr = 1
  private view = {w: 0, h: 0}

  constructor(readonly canvas: HTMLCanvasElement) {
    this.pen = new Pen(canvas.getContext('2d') as Ctx2D)
    window.addEventListener('keydown', e => {
      if (e.target instanceof HTMLInputElement) return
      if (KEYS[e.code]) this.keys.add(e.code)
    })
    window.addEventListener('keyup', e => this.keys.delete(e.code))
    window.addEventListener('blur', () => this.keys.clear())
    canvas.addEventListener('click', e => this.click(e.offsetX, e.offsetY))
    new ResizeObserver(() => this.resize()).observe(canvas)
    this.resize()
  }

  private resize() {
    this.dpr = Math.min(2, window.devicePixelRatio || 1)
    this.view = {w: this.canvas.clientWidth, h: this.canvas.clientHeight}
    this.canvas.width = this.view.w * this.dpr
    this.canvas.height = this.view.h * this.dpr
    // 視窗大小改變時鏡頭直接到位，邊緣才不會露出空白
    this.cam = null
  }

  get mine() {
    return this.walkers.get(this.me)
  }

  private click(sx: number, sy: number) {
    if (!this.active || !this.cam || !this.mine) return
    const x = sx + this.cam.x
    const y = sy + this.cam.y
    const t = TABLES.find(({box: b}) => x > b.x && x < b.x + b.w && y > b.y - 80 && y < b.y + b.h + 20)
    if (!t) return
    if (this.near?.id === t.id) this.onOpen(t.id)
    else this.onFar()
  }

  float(slot: number, text: string, color: string) {
    this.floats.push({slot, text, color, at: performance.now()})
  }

  /** dt 為秒；回傳自己是否移動過。 */
  update(dt: number) {
    const me = this.mine
    if (me) {
      let dx = 0
      let dy = 0
      if (this.active)
        for (const k of this.keys) {
          dx += KEYS[k][0]
          dy += KEYS[k][1]
        }
      const p = step(me, Math.sign(dx), Math.sign(dy), dt, this.unlocked)
      me.moving = p.x !== me.x || p.y !== me.y
      if (dx) me.face = Math.sign(dx)
      ;({x: me.x, y: me.y} = p)
      this.near = nearTable(me.x, me.y)
      this.gateNear = nearGate(me.x, me.y, this.unlocked)
    }
    for (const w of this.walkers.values()) {
      if (w !== me) {
        const dx = w.tx - w.x
        const dy = w.ty - w.y
        const d = Math.hypot(dx, dy)
        w.moving = d > 1.5
        if (Math.abs(dx) > 1.5) w.face = Math.sign(dx)
        // 差太遠代表換樓層或剛加入，直接跳過去
        const k = d > 500 ? 1 : 1 - Math.exp(-dt * 12)
        w.x += dx * k
        w.y += dy * k
      }
      w.walk = w.moving ? w.walk + dt * 11 : 0
    }
    if (me) {
      const {w, h} = this.view
      const want = {
        x: w >= WORLD.w ? (WORLD.w - w) / 2 : Math.max(0, Math.min(WORLD.w - w, me.x - w / 2)),
        y: Math.max(0, Math.min(WORLD.h - h, me.y - 40 - h / 2))
      }
      if (!this.cam) this.cam = want
      const k = 1 - Math.exp(-dt * 7)
      this.cam = {x: this.cam.x + (want.x - this.cam.x) * k, y: this.cam.y + (want.y - this.cam.y) * k}
    }
  }

  private floor(f: number) {
    let img = this.floors.get(f)
    if (!img) {
      const s = Math.min(1.5, this.dpr)
      img = document.createElement('canvas')
      img.width = WORLD.w * s
      img.height = FLOOR_H * s
      const c = img.getContext('2d') as Ctx2D
      c.scale(s, s)
      drawFloor(new Pen(c), f)
      this.floors.set(f, img)
    }
    return img
  }

  /** 桌子與家具先畫成貼圖，之後每幀只要貼上。 */
  private sprite(key: string, w: number, h: number, draw: (p: Pen) => void): Sprite {
    let s = this.sprites.get(key)
    if (!s) {
      const [ox, oy] = [60, 130]
      const img = document.createElement('canvas')
      img.width = (w + ox * 2) * this.dpr
      img.height = (h + oy + 60) * this.dpr
      const c = img.getContext('2d') as Ctx2D
      c.scale(this.dpr, this.dpr)
      c.translate(ox, oy)
      draw(new Pen(c))
      s = {img, ox, oy}
      this.sprites.set(key, s)
    }
    return s
  }

  draw(now: number) {
    const {c} = this.pen
    const {w, h} = this.view
    if (!this.cam || !w) return
    const {dpr} = this
    // 對齊實體畫素，走動時地毯花紋才不會閃
    const cx = Math.round(this.cam.x * dpr) / dpr
    const cy = Math.round(this.cam.y * dpr) / dpr
    c.setTransform(dpr, 0, 0, dpr, 0, 0)
    c.fillStyle = '#12060a'
    c.fillRect(0, 0, w, h)
    c.translate(-cx, -cy)
    for (const f of [1, 2, 3]) {
      const y = floorTop(f)
      if (y < cy + h && y + FLOOR_H > cy) c.drawImage(this.floor(f), 0, y, WORLD.w, FLOOR_H)
    }
    const seen = (x: number, y: number) => x > cx - 480 && x < cx + w + 100 && y > cy - 240 && y < cy + h + 160
    const items: [number, () => void][] = []
    const put = (key: string, b: {x: number; y: number; w: number; h: number}, draw: (p: Pen) => void) => {
      if (!seen(b.x, b.y)) return
      items.push([b.y + b.h, () => {
        const s = this.sprite(key, b.w, b.h, draw)
        c.drawImage(s.img, b.x - s.ox, b.y - s.oy, s.img.width / dpr, s.img.height / dpr)
      }])
    }
    for (const t of TABLES) {
      const built = this.built(t.id)
      if (this.near === t && this.active) items.push([t.box.y + t.box.h - 1, () => this.pen.glow(t.box.x + t.box.w / 2, t.box.y + t.box.h * 0.6, t.box.w * 0.75, G.goldHi, 0.5 + Math.sin(now / 260) * 0.1, 0.7)])
      put(`t-${t.id}-${built}`, t.box, p => drawTableArt(p, t, gameInfo(t.id).name, built))
    }
    DECOR.forEach((d, i) => put(`d-${d.kind === 'plant' ? 'plant' : i}`, d.box, p => drawDecor(p, d.kind, d.box.w, d.box.h)))
    for (const f of [2, 3])
      if (this.unlocked < f) {
        const g = gateRect(f)
        items.push([g.y + g.h, () => this.gate(g.x, g.y + g.h, g.w)])
      }
    for (const m of this.walkers.values()) items.push([m.y, () => drawPerson(this.pen, m.x, m.y, PLAYER_COLORS[m.slot], m)])
    items.sort((a, b) => a[0] - b[0])
    for (const [, draw] of items) draw()
    // 名字與浮字永遠在最上層
    for (const m of this.walkers.values()) {
      this.pen.bold(m.name, m.x, m.y + 13, 13, PLAYER_COLORS[m.slot], 3.5)
      const at = this.seats[m.slot]
      if (at && m.slot !== this.me) this.pen.bold(`在玩${gameInfo(at).name}`, m.x, m.y - 98, 12, G.goldHi, 3.5)
      this.overhead(this.pen, m, now)
    }
    this.floats = this.floats.filter(f => now - f.at < 1900)
    for (const f of this.floats) {
      const m = this.walkers.get(f.slot)
      if (!m) continue
      const k = (now - f.at) / 1900
      this.pen.alpha(Math.min(1, (1 - k) * 2.5), () => this.pen.bold(f.text, m.x, m.y - 104 - k * 46, 21, f.color, 5, 'center', 'Georgia,serif'))
    }
    const shade = c.createRadialGradient(cx + w / 2, cy + h / 2, Math.min(w, h) * 0.45, cx + w / 2, cy + h / 2, Math.max(w, h) * 0.72)
    shade.addColorStop(0, 'rgba(20,5,10,0)')
    shade.addColorStop(1, 'rgba(20,5,10,.45)')
    c.fillStyle = shade
    c.fillRect(cx, cy, w, h)
  }

  private gate(x: number, y: number, w: number) {
    const p = this.pen
    const n = 4
    for (let i = 0; i <= n; i++) {
      const px = x + 8 + (i * (w - 16)) / n
      p.shadow(px, y + 2, 10, 4)
      p.rr(px - 2.5, y - 40, 5, 40, 2, G.gold, 1)
      p.el(px, y, 10, 4, G.gold, 1)
      p.el(px, y - 43, 5, 5, G.gold, 1)
      if (!i) continue
      const prev = px - (w - 16) / n
      p.c.beginPath()
      p.c.moveTo(prev, y - 37)
      p.c.quadraticCurveTo((prev + px) / 2, y - 14, px, y - 37)
      p.c.strokeStyle = '#a01c2c'
      p.c.lineWidth = 5
      p.c.stroke()
    }
    p.at(x + w / 2, y - 66, () => {
      p.rr(-14, -4, 28, 22, 4, G.gold, 1.6)
      p.c.beginPath()
      p.c.arc(0, -5, 9, Math.PI, TAU)
      p.c.strokeStyle = G.goldHi
      p.c.lineWidth = 4
      p.c.stroke()
      p.el(0, 6, 3, 4, G.ink, 0)
    })
  }

  put(slot: number, name: string, x: number, y: number) {
    const old = this.walkers.get(slot)
    if (old) old.name = name
    else this.walkers.set(slot, {slot, name, x, y, tx: x, ty: y, walk: 0, face: 1, moving: false})
  }

  reset() {
    this.walkers.clear()
    this.floats = []
    this.cam = null
    this.near = null
    this.gateNear = null
    this.seats = []
  }
}

