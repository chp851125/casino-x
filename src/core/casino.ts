import {DAY_MS, FLOORS, goalOf, HOT, limitOf, type Limit, NORMAL_DAYS, START_CHIPS, TICKETS, TIMING, WALLET_MAX} from '../config/balance'
import {BIG_WIN, CHALLENGES, CHALLENGES_PER_DAY, UNDERDOG, type ChallengeId} from '../config/challenges'
import {gameInfo, type GameId} from '../config/games'
import {chipPrice, FX, itemInfo, ITEMS, type ItemId} from '../config/items'
import type {Ctx, GameRules} from '../games/types'
import {applyItems, type Bag} from './items'
import {fmt, range} from './money'
import {cryptoRng, shuffle, type Rng} from './rng'
import {Meter, type PlayerStats} from './stats'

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
/** lobby 選模式、day 營業中、night 結算與商店、over 沒達標、won 過關 */
export type Phase = 'lobby' | 'day' | 'night' | 'over' | 'won'

/** 一天結束時的結算單。 */
export interface Report {
  day: number
  rows: {slot: number; name: string; won: number; lost: number}[]
  net: number
  /** 收工時的錢包 */
  before: number
  goal: number
  met: boolean
  tickets: number
  /** 今天營業多久（毫秒） */
  span: number
  /** 所有下過注的人，包含已離開的 */
  stats: PlayerStats[]
}
export interface Challenge {
  id: ChallengeId
  have: number
  need: number
  done: boolean
}
export interface LogEntry {
  id: number
  /** -1 是系統訊息 */
  slot: number
  game?: GameId
  stake?: number
  /** 淨輸贏；還沒開獎時沒有這一欄 */
  net?: number
  /** 高倍加碼與道具加減的部分，已經算在 net 裡 */
  bonus?: string
  text?: string
}
/** 同步給所有人的共用狀態。 */
export interface Shared {
  phase: Phase
  mode: Mode
  day: number
  /** 房主按暫停的時間（房主時鐘）；沒暫停是 null */
  paused: number | null
  /** 這間房累計暫停多久，遊戲時間要扣掉它 */
  idle: number
  /** 今天結束的時間（遊戲時間）；無限模式沒有 */
  endsAt: number | null
  goal: number
  /** 已開放的最高樓層，開了就不會再關 */
  floor: number
  /** 已達門檻、明天開工要開放的最高樓層（無限模式用） */
  booked: number
  /** 按了「結束今天」或「準備好了」的人 */
  ready: number[]
  tickets: number
  bag: Bag
  challenges: Challenge[]
  /** 分期付款延到明天的金額 */
  owed: number
  report: Report | null
  wallet: number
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
  open: Map<number, {stake: number; entry: LogEntry; allIn: boolean}>
}

export interface CasinoOptions {
  games: Partial<Record<GameId, GameRules>>
  rng?: Rng
  clock?: () => number
  /** 每桌的下注範圍，預設照樓層；測試可以換掉 */
  limit?: (id: GameId) => Limit
}

const LOG_MAX = 40
const PAUSED = '遊戲暫停中，等房主繼續'
/** 每人今天的手氣，只有房主端需要 */
interface Luck {
  wins: number
  losses: number
  won: boolean
  games: Set<GameId>
  /** 今天最後一次輸掉的淨額，後悔藥用過就清掉 */
  regret: number
}
const newLuck = (): Luck => ({wins: 0, losses: 0, won: false, games: new Set(), regret: 0})
const newTally = (): Tally => ({won: 0, lost: 0})

/** 遊戲時間：房主時鐘扣掉暫停，暫停中停在原地。所有倒數與動畫都用它。 */
export const gameTime = (s: Pick<Shared, 'paused' | 'idle'>, wall: number) => (s.paused ?? wall) - s.idle

/** 房主端的莊家兼帳房：唯一能改動共用錢包的地方。 */
export class Casino {
  readonly s: Shared = {
    phase: 'lobby',
    mode: 'normal',
    day: 0,
    paused: null,
    idle: 0,
    endsAt: null,
    goal: 0,
    floor: 1,
    booked: 1,
    ready: [],
    tickets: 0,
    bag: {},
    challenges: [],
    owed: 0,
    report: null,
    wallet: START_CHIPS,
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
  private luck = new Map<number, Luck>()
  private played = new Set<GameId>()
  private meters = new Map<PlayerInfo, Meter>()
  private openedAt = 0

  constructor(private opt: CasinoOptions) {
    this.rng = opt.rng ?? cryptoRng
    this.clock = opt.clock ?? Date.now
    this.openTables()
  }

  get now() {
    return this.virtual ?? this.time
  }

  /** 真正的遊戲時間，不受收工趕進度影響 */
  private get time() {
    return gameTime(this.s, this.clock())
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
    const open = t.open.get(slot)
    const {min, max} = this.limit(id)
    const total = (open?.stake ?? 0) + amount
    if (!follow) {
      if (amount < min && amount !== s.wallet) return s.wallet < min ? `錢包低於這桌的最低下注，只能全下 ${fmt(s.wallet)}` : `這桌最低下注是 ${fmt(min)}`
      if (total > max) return `這桌每人最多押 ${fmt(max)}${gameInfo(id).floor < 3 ? '，想押更大請往樓上走' : ''}`
    }
    s.wallet -= amount
    // 押滿上限或把錢包押光都算
    const allIn = s.wallet === 0 || total >= max
    if (open) {
      open.stake = total
      open.entry.stake = total
      open.allIn ||= allIn
    } else {
      const entry = this.log({slot, game: id, stake: amount})
      t.open.set(slot, {stake: amount, entry, allIn})
    }
    this.dirty.add('shared')
    return null
  }

  private limit(id: GameId): Limit {
    return this.opt.limit?.(id) ?? limitOf(gameInfo(id).floor, this.s.goal)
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
    const allIn = !!open?.allIn
    // 沒有扣過款的注不能結算，避免規則寫錯時憑空生錢
    if (!open || stake > open.stake) throw new Error(`${id} 結算金額超過下注：${stake}`)
    this.reduce(t, slot, stake)
    const total = Math.max(0, Math.floor(back + 1e-6))
    s.wallet = Math.min(WALLET_MAX, s.wallet + total)
    const base = total - stake
    const luck = this.luckOf(slot)
    const mates = s.seats.filter((g, i) => g === id && i !== slot).length > 0
    const effects = applyItems(s.bag, {
      stake, net: base, kind: gameInfo(id).kind, allIn, wins: luck.wins, losses: luck.losses, mates, first: !luck.games.has(id), goal: s.goal
    })
    const hot = base >= stake * HOT.odds ? Math.floor(base * HOT.rate + 1e-6) : 0
    const extra = hot + effects.reduce((a, e) => a + e.amount, 0)
    s.wallet = Math.min(WALLET_MAX, s.wallet + extra)
    const net = base + extra
    luck.games.add(id)
    // 開獎後才算進度，下注再收回不能刷挑戰
    this.progress('volume', stake / s.goal)
    this.played.add(id)
    this.progress('games', this.played.size, true)
    if (base > 0) {
      luck.wins++
      luck.losses = 0
      luck.won = true
      this.progress('wins', 1)
      this.progress('streak', luck.wins, true)
      if (mates) this.progress('together', 1)
      if (base >= s.goal * BIG_WIN) this.progress('bigwin', 1)
      if (base >= stake * UNDERDOG) this.progress('underdog', 1)
      if (s.players.every(p => !p.on || this.luckOf(p.slot).won)) this.progress('everyone', 1)
    } else if (base < 0) {
      luck.losses++
      luck.wins = 0
      luck.regret = -net
    }
    this.count(slot, net)
    this.meterOf(slot)?.bet(id, stake, base, net, allIn, mates)
    this.log({slot, game: id, stake, net, ...(extra ? {bonus: [...(hot ? [`高倍加碼 +${fmt(hot)}`] : []), ...effects.map(e => `${itemInfo(e.id).name} +${fmt(e.amount)}`)].join('、')} : {})})
    this.unlock()
    this.dirty.add('shared')
  }

  private count(slot: number, net: number) {
    const p = this.s.players.find(q => q.slot === slot)
    if (!p) return
    for (const t of [p.today, p.total])
      if (net > 0) t.won += net
      else t.lost -= net
    // 收工趕進度時用真正的時間，走勢才不會超出今天
    this.meterOf(slot)?.money(net, this.time - this.openedAt)
  }

  private meterOf(slot: number): Meter | undefined {
    const p = this.s.players.find(q => q.slot === slot)
    if (!p) return
    let m = this.meters.get(p)
    if (!m) this.meters.set(p, (m = new Meter()))
    return m
  }

  private luckOf(slot: number): Luck {
    let l = this.luck.get(slot)
    if (!l) this.luck.set(slot, (l = newLuck()))
    return l
  }

  // ── 挑戰與道具 ──────────────────────────────────

  /** 推進挑戰；absolute 代表 n 是目前累計值，而不是增加量。 */
  private progress(id: ChallengeId, n: number, absolute = false) {
    const q = this.s.challenges.find(x => x.id === id && !x.done)
    if (!q) return
    q.have = Math.min(q.need, absolute ? Math.max(q.have, n) : q.have + n)
    // 容許小數累加的誤差
    if (q.have < q.need - 1e-9) return
    q.done = true
    const info = CHALLENGES.find(x => x.id === id)!
    const twice = this.spend('double')
    const got = info.tickets * (twice ? 2 : 1)
    this.s.tickets += got
    this.log({slot: -1, text: `挑戰完成：${info.text}，票券 +${got}`})
  }

  /** 用掉一次道具；沒有就回傳 false。 */
  private spend(id: ItemId): boolean {
    const {bag} = this.s
    if (!bag[id]) return false
    if (!--bag[id]!) delete bag[id]
    return true
  }

  /** 商店：任何人都能買，用共用票券或共用籌碼。 */
  buy(slot: number, id: unknown, pay: unknown): string | null {
    const {s} = this
    if (s.phase !== 'night') return '商店在每天結算後才開'
    const item = ITEMS.find(i => i.id === id)
    if (!item || (item.timed && s.mode !== 'normal')) return '沒有這個道具'
    if ((s.bag[item.id] ?? 0) + item.uses > item.max) return `最多只能帶 ${item.max} 次`
    if (pay === 'tickets') {
      if (s.tickets < item.tickets) return '票券不夠'
      s.tickets -= item.tickets
    } else {
      const price = chipPrice(item, goalOf(s.day + 1))
      if (s.wallet < price) return '籌碼不夠'
      if (s.wallet - price < FLOORS[0].min) return `錢包至少要留 ${fmt(FLOORS[0].min)}，不然明天沒辦法下注`
      s.wallet -= price
    }
    s.bag[item.id] = (s.bag[item.id] ?? 0) + item.uses
    this.log({slot: -1, text: `${this.nameOf(slot)} 買了${item.name}`})
    return null
  }

  /** 使用要自己按的道具。 */
  use(slot: number, id: unknown): string | null {
    const {s} = this
    if (s.phase !== 'day') return '營業時間才能使用'
    if (s.paused !== null) return PAUSED
    const item = ITEMS.find(i => i.id === id)
    if (!item || item.kind !== 'use' || !s.bag[item.id]) return '沒有這個道具'
    let text = ''
    if (item.id === 'regret') {
      const luck = this.luckOf(slot)
      if (!luck.regret) return '你今天還沒有輸掉的注可以退'
      const back = Math.min(luck.regret, Math.floor(s.goal * FX.cap))
      luck.regret = 0
      s.wallet = Math.min(WALLET_MAX, s.wallet + back)
      this.count(slot, back)
      this.unlock()
      text = `退回 ${fmt(back)}`
    } else if (item.id === 'hourglass') {
      if (s.endsAt === null) return '無限模式不需要延長'
      s.endsAt += FX.hourglassMs
      text = `今天延長 ${FX.hourglassMs / 1000} 秒`
    } else {
      const cut = Math.floor(goalOf(s.day) * (item.id === 'coupon' ? FX.coupon : FX.installment))
      if (s.goal <= cut) return '今天的目標已經不能再少了'
      s.goal -= cut
      if (item.id === 'installment') s.owed += cut
      text = `今天的目標少 ${fmt(cut)}`
    }
    this.spend(item.id)
    this.log({slot: -1, text: `${this.nameOf(slot)} 使用${item.name}，${text}`})
    return null
  }

  private nameOf(slot: number) {
    return this.s.players.find(p => p.slot === slot)?.name || `${slot + 1} 號玩家`
  }

  /**
   * 錢包一達門檻就登記樓層，之後輸掉也算數。
   * 一般模式立刻開放；無限模式不限時，要等隔天開工，才不會第一天就全開。
   */
  private unlock() {
    const {s} = this
    for (const f of FLOORS)
      if (f.floor > s.booked && s.wallet >= f.unlock) {
        s.booked = f.floor
        if (s.mode === 'endless') this.log({slot: -1, text: `達到 ${f.floor}F 門檻！明天開工開放`})
      }
    if (s.mode === 'normal') this.openFloors()
  }

  /** 開放登記好的樓層；只升不降。 */
  private openFloors() {
    const {s} = this
    for (const f of FLOORS)
      if (f.floor > s.floor && f.floor <= s.booked) {
        s.floor = f.floor
        this.log({slot: -1, text: `${f.floor}F 開放！每注 ${range(limitOf(f.floor, s.goal))}`})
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
      this.luck.delete(slot)
      if (old && (old.total.won || old.total.lost)) this.s.past.push(old)
      this.s.players = this.s.players.filter(p => p !== old)
      this.s.players.push({slot, name, on: true, today: newTally(), total: newTally()})
      this.s.players.sort((a, b) => a.slot - b.slot)
    }
    this.cids.set(slot, cid)
    this.dirty.add('shared')
  }

  /** 能不能入座：開局後只收原本就在這一局的人（斷線重連）。 */
  admits(cid: string): boolean {
    const {phase, players} = this.s
    return (phase !== 'day' && phase !== 'night') || players.some(p => this.cids.get(p.slot) === cid)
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
    if (this.s.paused !== null) return PAUSED
    const error = t.rules.act(t.ctx, t.state, slot, action) ?? null
    this.dirty.add(t.rules.id)
    return error
  }

  // ── 一天的流程 ──────────────────────────────────

  /** 房主選好模式開始新的一局；結束後也用它重開。 */
  start(mode: unknown): string | null {
    const {s} = this
    if (s.phase === 'day' || s.phase === 'night') return '這一局還沒結束'
    Object.assign(s, {mode: mode === 'endless' ? 'endless' : 'normal', day: 0, wallet: START_CHIPS, floor: 1, booked: 1, tickets: 0, bag: {}, owed: 0, log: [], past: [], report: null})
    this.meters.clear()
    s.players = s.players.filter(p => p.on).map(p => ({...p, total: newTally()}))
    this.nextDay()
    return null
  }

  private nextDay() {
    const {s} = this
    s.day++
    s.phase = 'day'
    s.goal = goalOf(s.day) + s.owed
    s.owed = 0
    s.endsAt = s.mode === 'normal' ? this.now + DAY_MS : null
    s.ready = []
    s.seats.fill(null)
    for (const p of s.players) p.today = newTally()
    this.openedAt = this.time
    for (const m of this.meters.values()) m.newDay()
    this.brokeAt = null
    this.luck.clear()
    this.played.clear()
    const online = s.players.filter(p => p.on).length
    s.challenges = shuffle(this.rng, CHALLENGES.filter(q => online >= (q.players ?? 1)))
      .slice(0, CHALLENGES_PER_DAY)
      .map(q => ({id: q.id, have: 0, need: q.need, done: false}))
    this.openTables()
    this.log({slot: -1, text: `第 ${s.day} 天開始，今天目標 ${fmt(s.goal)}`})
    if (this.spend('deposit')) {
      const back = Math.floor(goalOf(s.day) * FX.deposit)
      s.wallet = Math.min(WALLET_MAX, s.wallet + back)
      this.log({slot: -1, text: `定存到期，入帳 ${fmt(back)}`})
      this.unlock()
    }
    this.openFloors()
  }

  /** 白天代表想提早收工，結算後代表準備好進下一天；再按一次取消。 */
  toggleReady(slot: number): string | null {
    const {s} = this
    if (s.phase !== 'day' && s.phase !== 'night') return '現在不能這樣做'
    if (s.paused !== null) return PAUSED
    s.ready = s.ready.includes(slot) ? s.ready.filter(r => r !== slot) : [...s.ready, slot]
    this.dirty.add('shared')
    this.checkReady()
    return null
  }

  /** 房主暫停或繼續；暫停時倒數、開獎與下注全部停住。 */
  pause(): string | null {
    const {s} = this
    if (s.phase !== 'day') return '營業時間才能暫停'
    if (s.paused === null) s.paused = this.clock()
    else {
      s.idle += this.clock() - s.paused
      s.paused = null
    }
    this.dirty.add('shared')
    // 暫停時有人斷線，可能剩下的人都已經按了結束
    this.checkReady()
    return null
  }

  private checkReady() {
    const {s} = this
    if (s.paused !== null) return
    const online = s.players.filter(p => p.on)
    if (!online.length || !online.every(p => s.ready.includes(p.slot))) return
    if (s.phase === 'day') this.endDay()
    else if (s.phase === 'night') this.nextDay()
  }

  /** 收工：先處理完未結算的注，再看錢包有沒有達標；達標不扣錢。 */
  private endDay() {
    const {s} = this
    this.settleAll()
    if (s.wallet <= 0) this.rescue()
    const met = s.wallet >= s.goal
    const tickets = met ? TICKETS.base + (s.wallet >= s.goal * TICKETS.rich ? 1 : 0) + (this.spend('clip') ? 1 : 0) : 0
    const rows = [...s.past.filter(p => p.today.won || p.today.lost), ...s.players]
      .filter(p => p.on || p.today.won || p.today.lost)
      .map(p => ({slot: p.slot, name: p.name, ...p.today}))
    const before = s.wallet
    const stats = [...s.past, ...s.players].flatMap(p => {
      const m = p.on ? this.meterOf(p.slot)! : this.meters.get(p)
      if (!m) return []
      m.endDay(s.day)
      return [{slot: p.slot, name: p.name, on: p.on, today: m.today, total: m.total, trail: m.trail, days: m.days}]
    })
    s.phase = !met ? 'over' : s.mode === 'normal' && s.day >= NORMAL_DAYS ? 'won' : 'night'
    s.tickets += tickets
    s.report = {day: s.day, rows, net: rows.reduce((a, r) => a + r.won - r.lost, 0), before, goal: s.goal, met, tickets, span: this.time - this.openedAt, stats}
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
    if (s.phase !== 'day' || s.paused !== null) return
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
    else if (!this.rescue() && this.brokeAt === null) {
      this.brokeAt = now + TIMING.brokeMs
      this.log({slot: -1, text: '籌碼全部輸光了，準備收工…'})
    }
    if ((s.endsAt !== null && now >= s.endsAt) || (this.brokeAt !== null && now >= this.brokeAt)) this.endDay()
  }

  /** 籌碼輸光時用掉保底護符。 */
  private rescue(): boolean {
    const {s} = this
    if (!this.spend('amulet')) return false
    s.wallet = Math.floor(s.goal * FX.amulet)
    this.log({slot: -1, text: `保底護符生效，補回 ${fmt(s.wallet)}`})
    return true
  }

  /** 收工：不等時間，把每一桌未結算的注立刻處理完。 */
  settleAll() {
    for (const [id, t] of this.tables) {
      this.virtual = this.time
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
