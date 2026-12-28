import {DAY_MS, FLOORS, goalOf, NORMAL_DAYS, START_CHIPS, TICKETS, TIMING, WALLET_MAX} from '../config/balance'
import type {GameId} from '../config/games'
import type {Ctx, GameRules} from '../games/types'
import {fmt} from './money'
import {cryptoRng, type Rng} from './rng'

export interface Tally {
  won: number
  lost: number
}
export interface PlayerInfo {
  slot: number
  name: string
  on: boolean
  today: Tally
  total: Tally
}
export type Mode = 'normal' | 'endless'
/** lobby 選模式、day 營業中、night 結算與商店、over 還不出錢、won 過關 */
export type Phase = 'lobby' | 'day' | 'night' | 'over' | 'won'

/** 一天結束時的結算單。 */
export interface Report {
  day: number
  rows: {slot: number; name: string; won: number; lost: number}[]
  net: number
  /** 扣掉目標金額之前的錢包 */
  before: number
  goal: number
  met: boolean
  tickets: number
  left: number
}
export interface LogEntry {
  id: number
  /** -1 是系統訊息 */
  slot: number
  game?: GameId
  stake?: number
  /** 淨輸贏；還沒開獎時沒有這一欄 */
  net?: number
  text?: string
}
/** 同步給所有人的共用狀態。 */
export interface Shared {
  phase: Phase
  mode: Mode
  day: number
  /** 今天結束的時間（房主時鐘）；無限模式沒有 */
  endsAt: number | null
  goal: number
  /** 已解鎖的最高樓層 */
  floor: number
  /** 按了「結束今天」或「準備好了」的人 */
  ready: number[]
  tickets: number
  report: Report | null
  wallet: number
  minBet: number
  players: PlayerInfo[]
  /** 座位已經讓給別人的前隊友，最後統計時一起列出 */
  past: PlayerInfo[]
  /** 每個座位正在玩哪一桌 */
  seats: (GameId | null)[]
  log: LogEntry[]
}

interface Timer {
  id: number
  at: number
  fn: () => void
}
interface Table {
  rules: GameRules
  state: any
  ctx: Ctx
  timers: Timer[]
  /** 各玩家已扣款、還沒結算的金額 */
  open: Map<number, {stake: number; entry: LogEntry}>
}

export interface CasinoOptions {
  games: Partial<Record<GameId, GameRules>>
  rng?: Rng
  clock?: () => number
}

const LOG_MAX = 40
const newTally = (): Tally => ({won: 0, lost: 0})

/** 房主端的莊家兼帳房：唯一能改動共用錢包的地方。 */
export class Casino {
  readonly s: Shared = {
    phase: 'lobby',
    mode: 'normal',
    day: 0,
    endsAt: null,
    goal: 0,
    floor: 1,
    ready: [],
    tickets: 0,
    report: null,
    wallet: START_CHIPS,
    minBet: FLOORS[0].min,
    players: [],
    past: [],
    seats: Array(6).fill(null),
    log: []
  }
  private tables = new Map<GameId, Table>()
  private dirty = new Set<GameId | 'shared'>()
  private ids = 0
  private rng: Rng
  private clock: () => number
  /** 收工趕進度時使用的虛擬時間 */
  private virtual: number | null = null
  private cids = new Map<number, string>()
  private brokeAt: number | null = null

  constructor(private opt: CasinoOptions) {
    this.rng = opt.rng ?? cryptoRng
    this.clock = opt.clock ?? Date.now
    this.openTables()
  }

  get now() {
    return this.virtual ?? this.clock()
  }

  private openTables() {
    this.tables.clear()
    for (const rules of Object.values(this.opt.games)) {
      const t: Table = {rules, state: rules.create(), timers: [], open: new Map(), ctx: null!}
      t.ctx = this.context(rules.id, t)
      this.tables.set(rules.id, t)
      this.dirty.add(rules.id)
    }
    this.dirty.add('shared')
  }

  private context(id: GameId, t: Table): Ctx {
    const self = this
    return {
      get rng() {
        return self.rng
      },
      get now() {
        return self.now
      },
      wager: (slot, amount, follow) => this.wager(id, t, slot, amount, follow),
      refund: (slot, amount) => this.refund(t, slot, amount),
      settle: (slot, stake, back) => this.settle(id, t, slot, stake, back),
      later: (ms, fn) => {
        const timer = {id: ++this.ids, at: this.now + ms, fn}
        t.timers.push(timer)
        return timer.id
      },
      cancel: tid => {
        t.timers = t.timers.filter(x => x.id !== tid)
      },
      seated: () => this.s.players.filter(p => p.on && this.s.seats[p.slot] === id).map(p => p.slot)
    }
  }

  // ── 錢 ──────────────────────────────────────────

  private wager(id: GameId, t: Table, slot: number, amount: unknown, follow = false): string | null {
    const {s} = this
    if (s.phase !== 'day') return '今天已經收工了'
    if (typeof amount !== 'number' || !Number.isSafeInteger(amount) || amount <= 0) return '下注金額不正確'
    if (s.wallet <= 0) return '共用錢包已經空了'
    if (amount > s.wallet) return `錢包只剩 ${fmt(s.wallet)}`
    if (!follow && amount < s.minBet && amount !== s.wallet) return s.wallet < s.minBet ? `錢包低於最低下注，只能全下 ${fmt(s.wallet)}` : `最低下注是 ${fmt(s.minBet)}`
    s.wallet -= amount
    const open = t.open.get(slot)
    if (open) {
      open.stake += amount
      open.entry.stake = open.stake
    } else {
      const entry = this.log({slot, game: id, stake: amount})
      t.open.set(slot, {stake: amount, entry})
    }
    this.dirty.add('shared')
    return null
  }

  private refund(t: Table, slot: number, amount: number) {
    const open = t.open.get(slot)
    if (!open) return
    const n = Math.min(amount, open.stake)
    this.s.wallet += n
    this.reduce(t, slot, n)
    this.dirty.add('shared')
  }

  /** 從未結算的注扣掉一部分；扣完就把「下注」那筆紀錄拿掉。 */
  private reduce(t: Table, slot: number, n: number) {
    const open = t.open.get(slot)!
    open.stake -= n
    open.entry.stake = open.stake
    if (open.stake > 0) return
    t.open.delete(slot)
    this.s.log = this.s.log.filter(e => e !== open.entry)
  }

  private settle(id: GameId, t: Table, slot: number, stake: number, back: number) {
    const {s} = this
    const open = t.open.get(slot)
    // 沒有扣過款的注不能結算，避免規則寫錯時憑空生錢
    if (!open || stake > open.stake) throw new Error(`${id} 結算金額超過下注：${stake}`)
    this.reduce(t, slot, stake)
    const total = Math.max(0, Math.floor(back + 1e-6))
    s.wallet = Math.min(WALLET_MAX, s.wallet + total)
    const net = total - stake
    this.count(slot, net)
    this.log({slot, game: id, stake, net})
    this.unlock()
    this.dirty.add('shared')
  }

  private count(slot: number, net: number) {
    const p = this.s.players.find(q => q.slot === slot)
    if (!p) return
    for (const t of [p.today, p.total])
      if (net > 0) t.won += net
      else t.lost -= net
  }

  /** 錢包一達門檻就解鎖樓層；只升不降，最低下注跟著提高。 */
  private unlock() {
    const {s} = this
    for (const f of FLOORS)
      if (f.floor > s.floor && s.wallet >= f.unlock) {
        s.floor = f.floor
        s.minBet = f.min
        this.log({slot: -1, text: `${f.floor}F 解鎖！最低下注提高到 ${fmt(f.min)}`})
      }
  }

  private log(e: Omit<LogEntry, 'id'>): LogEntry {
    const entry = {id: ++this.ids, ...e}
    this.s.log.push(entry)
    if (this.s.log.length > LOG_MAX) this.s.log.shift()
    this.dirty.add('shared')
    return entry
  }

  // ── 玩家 ────────────────────────────────────────

  join(slot: number, name: string, cid: string) {
    const old = this.s.players.find(p => p.slot === slot)
    if (old && this.cids.get(slot) === cid) {
      old.on = true
      old.name = name
    } else {
      // 座位換了人：前一位的輸贏不能算到新玩家頭上
      if (old && (old.total.won || old.total.lost)) this.s.past.push(old)
      this.s.players = this.s.players.filter(p => p !== old)
      this.s.players.push({slot, name, on: true, today: newTally(), total: newTally()})
      this.s.players.sort((a, b) => a.slot - b.slot)
    }
    this.cids.set(slot, cid)
    this.dirty.add('shared')
  }

  /** 斷線：座位先保留，已下的注照常開獎，等他決定的注由各遊戲自動處理。 */
  leave(slot: number) {
    const p = this.s.players.find(q => q.slot === slot)
    if (!p?.on) return
    p.on = false
    this.s.seats[slot] = null
    for (const [id, t] of this.tables) {
      t.rules.drop?.(t.ctx, t.state, slot)
      this.dirty.add(id)
    }
    this.s.ready = this.s.ready.filter(r => r !== slot)
    this.dirty.add('shared')
    this.checkReady()
  }

  sit(slot: number, game: unknown) {
    this.s.seats[slot] = this.tables.has(game as GameId) ? (game as GameId) : null
    this.dirty.add('shared')
  }

  /** 玩家在某桌做動作；回傳文字代表失敗原因。 */
  act(slot: number, game: unknown, action: unknown): string | null {
    const t = this.tables.get(game as GameId)
    const p = this.s.players.find(q => q.slot === slot)
    if (!t || !p?.on || !action || typeof action !== 'object') return '這張桌子還沒開張'
    if (this.s.phase !== 'day') return '現在不是營業時間'
    const error = t.rules.act(t.ctx, t.state, slot, action) ?? null
    this.dirty.add(t.rules.id)
    return error
  }

  // ── 一天的流程 ──────────────────────────────────

  /** 房主選好模式開始新的一局；結束後也用它重開。 */
  start(mode: unknown): string | null {
    const {s} = this
    if (s.phase === 'day' || s.phase === 'night') return '這一局還沒結束'
    Object.assign(s, {mode: mode === 'endless' ? 'endless' : 'normal', day: 0, wallet: START_CHIPS, floor: 1, minBet: FLOORS[0].min, tickets: 0, log: [], past: [], report: null})
    s.players = s.players.filter(p => p.on).map(p => ({...p, total: newTally()}))
    this.nextDay()
    return null
  }

  private nextDay() {
    const {s} = this
    s.day++
    s.phase = 'day'
    s.goal = goalOf(s.day)
    s.endsAt = s.mode === 'normal' ? this.now + DAY_MS : null
    s.ready = []
    s.seats.fill(null)
    for (const p of s.players) p.today = newTally()
    this.brokeAt = null
    this.openTables()
    this.log({slot: -1, text: `第 ${s.day} 天開始，今天要還 ${fmt(s.goal)}`})
  }

  /** 白天代表想提早收工，結算後代表準備好進下一天；再按一次取消。 */
  toggleReady(slot: number): string | null {
    const {s} = this
    if (s.phase !== 'day' && s.phase !== 'night') return '現在不能這樣做'
    s.ready = s.ready.includes(slot) ? s.ready.filter(r => r !== slot) : [...s.ready, slot]
    this.dirty.add('shared')
    this.checkReady()
    return null
  }

  private checkReady() {
    const {s} = this
    const online = s.players.filter(p => p.on)
    if (!online.length || !online.every(p => s.ready.includes(p.slot))) return
    if (s.phase === 'day') this.endDay()
    else if (s.phase === 'night') this.nextDay()
  }

  /** 收工：先處理完未結算的注，再扣目標金額。 */
  private endDay() {
    const {s} = this
    this.settleAll()
    const met = s.wallet >= s.goal
    const tickets = met ? TICKETS.base + (s.wallet >= s.goal * TICKETS.rich ? 1 : 0) : 0
    const rows = [...s.past.filter(p => p.today.won || p.today.lost), ...s.players]
      .filter(p => p.on || p.today.won || p.today.lost)
      .map(p => ({slot: p.slot, name: p.name, ...p.today}))
    const before = s.wallet
    if (met) s.wallet -= s.goal
    s.tickets += tickets
    s.report = {day: s.day, rows, net: rows.reduce((a, r) => a + r.won - r.lost, 0), before, goal: s.goal, met, tickets, left: s.wallet}
    s.phase = !met ? 'over' : s.mode === 'normal' && s.day >= NORMAL_DAYS ? 'won' : 'night'
    s.endsAt = null
    s.ready = []
    s.seats.fill(null)
    for (const p of s.past) p.today = newTally()
    this.dirty.add('shared')
  }

  // ── 時間 ────────────────────────────────────────

  /** 定時呼叫：執行到期的開獎與時限。 */
  tick() {
    const {s} = this
    if (s.phase !== 'day') return
    const now = this.now
    for (const [id, t] of this.tables)
      for (;;) {
        const due = t.timers.filter(x => x.at <= now).sort((a, b) => a.at - b.at)[0]
        if (!due) break
        t.timers = t.timers.filter(x => x !== due)
        due.fn()
        this.dirty.add(id)
      }
    if (s.wallet > 0 || this.atStake > 0) this.brokeAt = null
    else if (this.brokeAt === null) {
      this.brokeAt = now + TIMING.brokeMs
      this.log({slot: -1, text: '籌碼全部輸光了，準備收工…'})
    }
    if ((s.endsAt !== null && now >= s.endsAt) || (this.brokeAt !== null && now >= this.brokeAt)) this.endDay()
  }

  /** 收工：不等時間，把每一桌未結算的注立刻處理完。 */
  settleAll() {
    for (const [id, t] of this.tables) {
      this.virtual = this.clock()
      t.rules.finish?.(t.ctx, t.state)
      for (let n = 0; t.timers.length && n < 100_000; n++) {
        t.timers.sort((a, b) => a.at - b.at)
        const next = t.timers.shift()!
        this.virtual = Math.max(this.virtual!, next.at)
        next.fn()
      }
      this.virtual = null
      this.dirty.add(id)
    }
    this.dirty.add('shared')
  }

  /** 還有多少錢押在桌上 */
  get atStake() {
    let n = 0
    for (const t of this.tables.values()) for (const o of t.open.values()) n += o.stake
    return n
  }

  // ── 同步 ────────────────────────────────────────

  view(id: GameId): unknown {
    const t = this.tables.get(id)!
    return t.rules.view ? t.rules.view(t.state) : t.state
  }

  get games() {
    return [...this.tables.keys()]
  }

  /** 取出上次之後有變動的部分。 */
  take() {
    const shared = this.dirty.delete('shared')
    const games = [...this.dirty] as GameId[]
    this.dirty.clear()
    return {shared, games}
  }
}
