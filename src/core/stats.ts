import type {GameId} from '../config/games'

/** 一位玩家在一段期間內的統計。 */
export interface Stat {
  won: number
  lost: number
  /** 開過獎的注數 */
  bets: number
  wins: number
  staked: number
  /** 單注最多贏多少、輸多少，都是正數 */
  best: number
  worst: number
  /** 最長連勝與連敗 */
  streak: number
  slump: number
  allIns: number
  /** 平手、有隊友同桌的注數 */
  ties: number
  mates: number
  /** 累計淨額到過的最低與最高點，包含 0 */
  low: number
  high: number
  games: Partial<Record<GameId, number>>
}
/** [x, 累計淨輸贏] */
export type Point = [number, number]
/** 結算時傳給大家的個人統計。 */
export interface PlayerStats {
  slot: number
  name: string
  on: boolean
  today: Stat
  total: Stat
  /** 今天的走勢，x 是開店後幾毫秒 */
  trail: Point[]
  /** 每天收工時的累計，x 是第幾天 */
  days: Point[]
}

const TRAIL_MAX = 120
export const newStat = (): Stat => ({won: 0, lost: 0, bets: 0, wins: 0, staked: 0, best: 0, worst: 0, streak: 0, slump: 0, allIns: 0, ties: 0, mates: 0, low: 0, high: 0, games: {}})
export const netOf = (s: Stat) => s.won - s.lost

/** 記錄一位玩家的輸贏；只存在房主端，收工才傳出去。 */
export class Meter {
  today = newStat()
  total = newStat()
  trail: Point[] = []
  days: Point[] = []
  private run = 0

  newDay() {
    this.today = newStat()
    this.trail = []
    this.run = 0
  }

  /** 淨額變動，包含後悔藥退回的錢。 */
  money(net: number, at: number) {
    for (const s of [this.today, this.total]) {
      if (net > 0) s.won += net
      else s.lost -= net
      s.low = Math.min(s.low, netOf(s))
      s.high = Math.max(s.high, netOf(s))
    }
    this.trail.push([Math.round(at), netOf(this.today)])
    // 點太多時隔一個拿掉一個，最後一點一定留著
    if (this.trail.length > TRAIL_MAX) this.trail = this.trail.filter((_, i, a) => (a.length - 1 - i) % 2 === 0)
  }

  /** 一注開獎；base 是不含道具加成的輸贏，用來算勝負。 */
  bet(game: GameId, stake: number, base: number, net: number, allIn: boolean, mates: boolean) {
    if (base) this.run = base > 0 ? Math.max(0, this.run) + 1 : Math.min(0, this.run) - 1
    for (const s of [this.today, this.total]) {
      s.bets++
      s.staked += stake
      if (base > 0) s.wins++
      if (!base) s.ties++
      if (allIn) s.allIns++
      if (mates) s.mates++
      s.best = Math.max(s.best, net)
      s.worst = Math.max(s.worst, -net)
      s.streak = Math.max(s.streak, this.run)
      s.slump = Math.max(s.slump, -this.run)
      s.games[game] = (s.games[game] ?? 0) + 1
    }
  }

  endDay(day: number) {
    this.days.push([day, netOf(this.total)])
  }
}
