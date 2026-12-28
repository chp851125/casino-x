import {HOT, limitOf} from '../config/balance'
import {gameInfo, type GameId} from '../config/games'
import {sound} from '../audio/sound'
import {fmt, short, signed} from '../core/money'
import type {ItemId} from '../config/items'
import type {LogEntry, Shared} from '../core/casino'
import {RULES} from '../games/registry'
import {Pen, type Ctx2D} from '../render/pen'
import {G, PLAYER_COLORS} from '../render/theme'
import {h} from './dom'
import {UIS} from './games'
import {bagView} from './shop'
import {H, W, inside, type Stage} from './stage'
import {EMOTE_MS, emoteBubble} from '../render/emotes'

const COIN_COLORS = ['#7d7d8c', '#d8465a', '#3a78d4', '#3aa86a', '#9a5ad0']
const SIDE = 268

export interface PanelData {
  now: number
  me: number
  wallet: number
  view: unknown
  /** 這一桌的人 */
  seated: number[]
  log: LogEntry[]
  name(slot: number): string
  status: string
  shared: Shared
}

/** 遊戲畫面的外框：左邊桌面、右邊規則與同桌紀錄、下面選金額。 */
export class Panel {
  readonly root = h('div', {id: 'panel', hidden: true})
  game: GameId | null = null
  onOpen: (id: GameId) => void = () => {}
  onClose: () => void = () => {}
  onPause: () => void = () => {}
  /** 房主才看得到暫停鈕 */
  readonly pauseBtn = h('button', {type: 'button', hidden: true, onClick: () => this.onPause()}, '暫停')
  onAct: (game: GameId, action: object) => void = () => {}
  private title = h('h2')
  private status = h('span', {class: 'status'})
  private canvas = h('canvas', {class: 'stage'})
  private pen = new Pen(this.canvas.getContext('2d') as Ctx2D)
  private side = h('aside')
  private people = h('div', {class: 'people'})
  private feed = h('ol', {class: 'feed'})
  private tools = h('div', {class: 'tools'})
  onUse: (id: ItemId) => void = () => {}
  private coins = h('div', {class: 'coins'})
  private input = h('input', {type: 'text', inputmode: 'numeric', 'aria-label': '下注金額', maxlength: 20})
  private amount = 10
  private min = 0
  private max = Infinity
  private wallet = 0
  private stage: Stage
  private scale = 1
  private pops: {slot: number; net: number; at: number}[] = []
  /** 大贏時從上面落下的金幣 */
  private rain = 0
  private emotes = new Map<number, {i: number; at: number}>()
  private seen = 0
  private keys: Record<string, string> = {}

  constructor() {
    const half = h('button', {type: 'button', onClick: () => this.setAmount(Math.floor(this.amount / 2))}, '½')
    const twice = h('button', {type: 'button', onClick: () => this.setAmount(this.amount * 2)}, '×2')
    const all = h('button', {type: 'button', class: 'allin', onClick: () => this.setAmount(this.wallet)}, '押滿')
    this.input.addEventListener('change', () => this.setAmount(Number(this.input.value.replace(/[^\d]/g, ''))))
    this.input.addEventListener('focus', () => this.input.select())
    this.input.addEventListener('keydown', e => e.key === 'Enter' && this.input.blur())
    this.root.append(
      h(
        'div',
        {class: 'card'},
        h('header', {}, this.title, this.status, h('span', {class: 'gap'}), this.pauseBtn, h('button', {type: 'button', onClick: () => this.close()}, '回大廳 Esc')),
        h('div', {class: 'row'}, this.canvas, this.side),
        h('div', {class: 'betbar'}, h('span', {}, '每注金額'), this.coins, this.input, half, twice, all, this.tools)
      )
    )
    const move = (e: PointerEvent) => {
      this.stage.mouse.x = e.offsetX / this.scale
      this.stage.mouse.y = e.offsetY / this.scale
    }
    this.canvas.addEventListener('pointermove', move)
    this.canvas.addEventListener('pointerdown', e => {
      move(e)
      this.stage.mouse.down = true
      this.canvas.setPointerCapture(e.pointerId)
      const {x, y} = this.stage.mouse
      const hit = this.stage.zones.findLast(z => inside(this.stage.mouse, z.x, z.y, z.w, z.h))
      if (!hit) return
      sound.play('click')
      hit.fn(x, y)
    })
    const up = () => (this.stage.mouse.down = false)
    this.canvas.addEventListener('pointerup', up)
    this.canvas.addEventListener('pointercancel', up)
    this.canvas.addEventListener('pointerleave', () => (this.stage.mouse.x = -99))
    this.stage = {
      p: this.pen, now: 0, me: 0, amount: 10, wallet: 0, minBet: 10, mouse: {x: -99, y: -99, down: false}, mem: {}, zones: [],
      act: a => this.game && this.onAct(this.game, a),
      sfx: (n, gap) => sound.play(n, gap),
      name: () => ''
    }
    window.addEventListener('resize', () => this.layout())
  }

  open(id: GameId) {
    if (!UIS[id] || !RULES[id]) return false
    this.game = id
    this.title.textContent = gameInfo(id).name
    this.stage.mem = {}
    this.stage.zones = []
    this.pops = []
    this.rain = 0
    this.emotes.clear()
    this.seen = -1
    this.keys = {}
    const {rules, odds} = RULES[id]
    this.side.replaceChildren(
      h('section', {}, h('h3', {}, '同桌', h('small', {}, '　按 1～8 做表情')), this.people),
      h('section', {class: 'grow'}, h('p', {class: 'hot'}, `淨贏達下注 ${HOT.odds} 倍以上，再加碼 ${HOT.rate * 100}%`), h('h3', {}, '怎麼玩'), h('ul', {}, ...rules.map(r => h('li', {}, r))), h('h3', {}, '賠率'), h('table', {}, ...odds.map(([a, b]) => h('tr', {}, h('td', {}, a), h('td', {}, b))))),
      h('section', {}, h('h3', {}, '這桌的輸贏'), this.feed)
    )
    this.root.hidden = false
    this.layout()
    this.onOpen(id)
    return true
  }

  /** 同桌的人做表情時，泡泡出現在桌面下緣。 */
  emote(slot: number, i: number) {
    this.emotes.set(slot, {i, at: performance.now()})
  }

  close() {
    if (!this.game) return
    this.game = null
    this.root.hidden = true
    this.input.blur()
    this.onClose()
  }

  /** 依視窗大小決定畫面尺寸，桌面比例固定。 */
  private layout() {
    if (!this.game) return
    const w = Math.max(560, Math.min(1100, window.innerWidth - SIDE - 70, ((window.innerHeight - 158) * W) / H))
    this.scale = w / W
    const dpr = Math.min(2, window.devicePixelRatio || 1)
    this.canvas.style.width = `${w}px`
    this.canvas.style.height = `${w * (H / W)}px`
    this.side.style.height = this.canvas.style.height
    this.canvas.width = w * dpr
    this.canvas.height = w * (H / W) * dpr
    this.pen.c.setTransform(this.scale * dpr, 0, 0, this.scale * dpr, 0, 0)
    this.pen.c.lineJoin = this.pen.c.lineCap = 'round'
  }

  private setAmount(n: number) {
    // 錢包不夠最低下注時只能全下
    const low = Math.min(this.min, this.wallet)
    const high = Math.max(low, Math.min(this.wallet, this.max))
    this.amount = Math.max(low, Math.min(Number.isFinite(n) ? Math.floor(n) : low, high))
    this.input.value = fmt(this.amount)
    for (const c of this.coins.children) c.classList.toggle('on', Number((c as HTMLElement).dataset.n) === this.amount)
  }

  /** 內容有變才更新，避免每幀重建元素。 */
  private changed(key: string, value: string) {
    if (this.keys[key] === value) return false
    this.keys[key] = value
    return true
  }

  draw(d: PanelData) {
    if (!this.game) return
    const {stage: u, pen: p} = this
    const limit = limitOf(gameInfo(this.game).floor, d.shared.goal)
    if (this.changed('limit', `${this.game}${limit.max}`)) {
      ;({min: this.min, max: this.max} = limit)
      this.wallet = d.wallet
      this.coins.replaceChildren(
        ...limit.chips.map((n, i) =>
          h('button', {type: 'button', class: 'coin', style: `--c:${COIN_COLORS[i]}`, 'data-n': n, onClick: () => {
            sound.play('chip')
            this.setAmount(n)
          }}, short(n))
        )
      )
      this.setAmount(this.amount)
    }
    if (this.wallet !== d.wallet) {
      // 原本選全下時，錢包變動後不跟著變大；不夠時才縮小
      this.wallet = d.wallet
      if (document.activeElement !== this.input) this.setAmount(this.amount)
    }
    this.status.textContent = d.status
    if (this.changed('people', d.seated.map(s => s + d.name(s)).join()))
      this.people.replaceChildren(...d.seated.map(s => h('b', {style: `color:${PLAYER_COLORS[s]}`}, d.name(s))))
    if (this.changed('tools', JSON.stringify(d.shared.bag))) this.tools.replaceChildren(...bagView(d.shared, this.onUse, true))
    this.feedLog(d)

    u.now = d.now
    u.me = d.me
    u.amount = this.amount
    u.wallet = d.wallet
    u.minBet = limit.min
    u.name = d.name
    u.zones = []
    p.c.clearRect(0, 0, W, H)
    if (d.view) UIS[this.game]!.draw(u, d.view)
    this.drawRain()
    this.drawPops(d)
    this.drawEmotes(d)
    this.canvas.style.cursor = u.zones.some(z => inside(u.mouse, z.x, z.y, z.w, z.h)) ? 'pointer' : 'default'
  }

  private feedLog(d: PanelData) {
    const mine = d.log.filter(e => e.game === this.game && e.net !== undefined)
    const top = mine.at(-1)?.id ?? 0
    // 剛打開時不補放之前的輸贏
    if (this.seen < 0) this.seen = top
    for (const e of mine)
      if (e.id > this.seen) {
        this.pops.push({slot: e.slot, net: e.net!, at: performance.now()})
        if (e.slot === d.me && e.net! >= e.stake! * 5) this.rain = performance.now()
      }
    this.seen = Math.max(this.seen, top)
    if (this.changed('feed', String(top)))
      this.feed.replaceChildren(
        ...mine.slice(-5).reverse().map(e => h('li', {}, h('b', {style: `color:${PLAYER_COLORS[e.slot]}`}, d.name(e.slot)), h('span', {class: e.net! > 0 ? 'win' : e.net! < 0 ? 'lose' : ''}, signed(e.net!))))
      )
  }

  private drawRain() {
    const t = performance.now() - this.rain
    if (!this.rain || t > 2600 || matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const {pen: p} = this
    p.alpha(Math.min(1, (2600 - t) / 500), () => {
      for (let i = 0; i < 46; i++) {
        const y = -30 + (t - (i % 9) * 70) * (0.28 + (i % 5) * 0.05)
        if (y > -30 && y < H + 20) p.at(((i * 211) % W) + Math.sin(t / 240 + i) * 14, y, () => {
          p.el(0, 0, 11, 11, '#e0a828', 1.4)
          p.el(0, 0, 7, 7, '#ffe080', 0)
        }, 0, Math.abs(Math.cos(t / 130 + i)) * 0.9 + 0.1, 1)
      }
    })
  }

  private drawEmotes(d: PanelData) {
    const now = performance.now()
    let n = 0
    for (const [slot, e] of this.emotes) {
      if (now - e.at > EMOTE_MS) this.emotes.delete(slot)
      else if (d.seated.includes(slot)) {
        const x = 90 + n++ * 100
        emoteBubble(this.pen, e.i, x, H - 92, now - e.at, 1.25)
        this.pen.bold(d.name(slot), x, H - 44, 15, PLAYER_COLORS[slot], 4)
      }
    }
  }

  /** 自己的輸贏用大字，同桌其他人的疊在旁邊。 */
  private drawPops(d: PanelData) {
    const t = performance.now()
    this.pops = this.pops.filter(q => t - q.at < 2300)
    const {pen: p} = this
    const mine = this.pops.findLast(q => q.slot === d.me)
    if (mine) {
      const k = (t - mine.at) / 2300
      const s = Math.min(1, k * 9)
      p.alpha(Math.min(1, (1 - k) * 4), () => {
        const text = mine.net > 0 ? `贏 ${signed(mine.net)}` : mine.net < 0 ? `輸 ${signed(mine.net)}` : '平手，退回下注'
        p.at(W / 2, 46, () => {
          p.rr(-210, -30, 420, 60, 14, 'rgba(24,8,8,.88)', 0)
          p.box(-210, -30, 420, 60, 14, mine.net > 0 ? G.gold : '#8a6232', 2.5)
          p.title(text, 0, 2, 30, mine.net > 0 ? G.win : mine.net < 0 ? G.lose : G.text)
        }, 0, 0.8 + s * 0.2)
      })
    }
    this.pops.filter(q => q.slot !== d.me).slice(-4).forEach((q, i) => {
      p.alpha(Math.min(1, (1 - (t - q.at) / 2300) * 4), () => p.bold(`${d.name(q.slot)} ${signed(q.net)}`, W - 24, 28 + i * 23, 16, q.net >= 0 ? G.win : G.lose, 4, 'right'))
    })
  }
}
