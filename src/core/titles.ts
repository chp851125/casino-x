import {gameInfo, type GameId} from '../config/games'
import {fmt} from './money'
import {netOf, type Stat} from './stats'

export interface Title {
  name: string
  why: string
}
interface Rule {
  name: string
  /** 分數最高的人拿到；0 以下代表不符合資格 */
  score(s: Stat): number
  why(s: Stat): string
}
const kinds = (s: Stat) => Object.keys(s.games).length
const favourite = (s: Stat) => Object.entries(s.games).sort((a, b) => b[1] - a[1])[0] as [GameId, number]
const rate = (s: Stat) => (s.bets ? s.wins / s.bets : 0)

/** 由上往下發，每個稱號只給一人，每人只拿一個。 */
const RULES: Rule[] = [
  {name: '賭神', score: netOf, why: s => `淨贏 ${fmt(netOf(s))}，全隊最會賺`},
  {name: '散財童子', score: s => -netOf(s), why: s => `淨輸 ${fmt(-netOf(s))}，莊家感謝你`},
  {name: '梭哈戰神', score: s => s.allIns, why: s => `把錢包全押了 ${s.allIns} 次`},
  {name: '連勝快手', score: s => (s.streak >= 3 ? s.streak : 0), why: s => `最長連贏 ${s.streak} 注`},
  {name: '越挫越勇', score: s => (s.slump >= 4 ? s.slump : 0), why: s => `連輸 ${s.slump} 注還是繼續下`},
  {name: '神準鐵口', score: s => (s.bets >= 5 && rate(s) >= 0.5 ? rate(s) : 0), why: s => `勝率 ${Math.round(rate(s) * 100)}%`},
  {name: '花蝴蝶', score: s => (kinds(s) >= 4 ? kinds(s) : 0), why: s => `一共玩了 ${kinds(s)} 款遊戲`},
  {name: '一桌到底', score: s => (s.bets >= 5 && kinds(s) === 1 ? s.bets : 0), why: s => `只玩${gameInfo(favourite(s)[0]).name}，下了 ${s.bets} 注`},
  {name: '一擊入魂', score: s => s.best, why: s => `單注最多贏 ${fmt(s.best)}`},
  {name: '豪氣干雲', score: s => s.staked, why: s => `總共押了 ${fmt(s.staked)}`}
]

export function titlesOf(stats: Stat[]): Title[] {
  const out: (Title | null)[] = stats.map(s => (s.bets ? null : {name: '圍觀群眾', why: '一注都沒下，純欣賞'}))
  for (const r of RULES) {
    let top = -1
    let high = 0
    stats.forEach((s, i) => {
      const n = r.score(s)
      if (!out[i] && n > high) [top, high] = [i, n]
    })
    if (top >= 0) out[top] = {name: r.name, why: r.why(stats[top])}
  }
  return out.map((t, i) => t ?? {name: '細水長流', why: `穩穩下了 ${stats[i].bets} 注`})
}
