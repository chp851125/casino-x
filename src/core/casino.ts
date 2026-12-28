import {FLOORS, START_CHIPS, WALLET_MAX} from '../config/balance'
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
  total: Tally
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
  wallet: number
  minBet: number
  players: PlayerInfo[]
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
    wallet: START_CHIPS,
    minBet: FLOORS[0].min,
    players: [],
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
    this.dirty.add('shared')
  }

  private count(slot: number, net: number) {
    const p = this.s.players.find(q => q.slot === slot)
    if (!p) return
    if (net > 0) p.total.won += net
    else p.total.lost -= net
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
      this.s.players = this.s.players.filter(p => p !== old)
      this.s.players.push({slot, name, on: true, total: newTally()})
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
    this.dirty.add('shared')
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
    const error = t.rules.act(t.ctx, t.state, slot, action) ?? null
    this.dirty.add(t.rules.id)
    return error
  }

  // ── 時間 ────────────────────────────────────────

  /** 定時呼叫：執行到期的開獎與時限。 */
  tick() {
    const now = this.now
    for (const [id, t] of this.tables)
      for (;;) {
        const due = t.timers.filter(x => x.at <= now).sort((a, b) => a.at - b.at)[0]
        if (!due) break
        t.timers = t.timers.filter(x => x !== due)
        due.fn()
        this.dirty.add(id)
      }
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
