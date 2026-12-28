import {gameInfo, type GameId, type GameKind} from '../config/games'
import {fmt} from './money'
import {seeded, shuffle} from './rng'
import {netOf, type Stat} from './stats'

export interface Title {
  name: string
  why: string
}
interface Rule {
  name: string
  /** 分數最高的人拿到；0 以下代表不符合資格 */
  score(s: Stat, all: Stat[]): number
  why(s: Stat): string
}
const kinds = (s: Stat) => Object.keys(s.games).length
const favourite = (s: Stat) => Object.entries(s.games).sort((a, b) => b[1] - a[1])[0] as [GameId, number]
const rate = (s: Stat) => (s.bets ? s.wins / s.bets : 0)
const percent = (s: Stat) => `${Math.round(rate(s) * 100)}%`
const mean = (s: Stat) => (s.bets ? s.staked / s.bets : 0)
/** 全隊平均每注多少 */
const teamMean = (all: Stat[]) => all.reduce((a, s) => a + s.staked, 0) / Math.max(1, all.reduce((a, s) => a + s.bets, 0))
/** 符合條件才給分 */
const when = (ok: boolean, n: number) => (ok ? n : 0)

/** 一定先發的兩個。 */
const MAIN: Rule[] = [
  {name: '賭神', score: netOf, why: s => `淨贏 ${fmt(netOf(s))}，全隊最會賺`},
  {name: '散財童子', score: s => -netOf(s), why: s => `淨輸 ${fmt(-netOf(s))}，莊家感謝你`}
]

/** 條件比較嚴、比較有故事的，優先發。 */
const RARE: Rule[] = [
  {name: '梭哈戰神', score: s => when(s.allIns >= 3, s.allIns), why: s => `押滿上限或全下 ${s.allIns} 次`},
  {name: '浴火鳳凰', score: s => when(netOf(s) > 0 && -s.low >= s.staked * 0.2, -s.low), why: s => `最慘輸到 ${fmt(-s.low)}，最後還倒贏`},
  {name: '煮熟的鴨子', score: s => when(netOf(s) < 0 && s.high >= s.staked * 0.2, s.high), why: s => `一度贏到 ${fmt(s.high)}，最後飛了`},
  {name: '雲霄飛車', score: s => when(s.bets >= 8 && s.high - s.low >= s.staked * 0.5, s.high - s.low), why: s => `最高和最低差了 ${fmt(s.high - s.low)}`},
  {name: '一路長紅', score: s => when(s.bets >= 5 && s.low >= 0 && netOf(s) > 0, s.bets), why: () => '從第一注到最後，淨額從來沒有變成負的'},
  {name: '一路向下', score: s => when(s.bets >= 5 && s.high <= 0 && netOf(s) < 0, s.bets), why: () => '從第一注到最後，淨額從來沒有變成正的'},
  {name: '勢不可擋', score: s => when(s.streak >= 6, s.streak), why: s => `一口氣連贏 ${s.streak} 注`},
  {name: '水逆代言人', score: s => when(s.slump >= 8, s.slump), why: s => `連輸 ${s.slump} 注，該去拜拜了`},
  {name: '百發百中', score: s => when(s.bets >= 3 && s.wins === s.bets, s.bets), why: s => `下了 ${s.bets} 注，全部都贏`},
  {name: '槓龜大師', score: s => when(s.bets >= 4 && !s.wins, s.bets), why: s => `下了 ${s.bets} 注，一次都沒贏`},
  {name: '一擊入魂', score: s => when(s.best >= mean(s) * 8, s.best), why: s => `單注贏了 ${fmt(s.best)}，是平均下注的 ${Math.floor(s.best / mean(s))} 倍`},
  {name: '心碎一注', score: s => when(s.bets >= 5 && s.worst >= mean(s) * 4, s.worst), why: s => `單注輸掉 ${fmt(s.worst)}，心在淌血`},
  {name: '以小博大', score: s => when(s.bets >= 5 && rate(s) <= 0.35 && netOf(s) > 0, netOf(s)), why: s => `勝率才 ${percent(s)}，結果還是賺`},
  {name: '贏了面子', score: s => when(s.bets >= 5 && rate(s) >= 0.5 && netOf(s) < 0, rate(s)), why: s => `勝率 ${percent(s)}，結果還是賠`},
  {name: '環遊賭場', score: s => when(kinds(s) >= 8, kinds(s)), why: s => `幾乎玩遍全場，一共 ${kinds(s)} 款遊戲`},
  {name: '蜻蜓點水', score: s => when(s.bets >= 4 && kinds(s) === s.bets, s.bets), why: s => `下了 ${s.bets} 注，每一注都在不同的遊戲`},
  {name: '白忙一場', score: s => when(s.bets >= 3 && netOf(s) === 0, s.bets), why: s => `下了 ${s.bets} 注，不賺也不賠`},
  {name: '和平大使', score: s => when(s.ties >= 3, s.ties), why: s => `和莊家平手 ${s.ties} 次`}
]

/** 特別愛玩某一款時的稱號 */
const GAME_TITLES: Record<GameId, string> = {
  slots: '拉霸成癮者', wheel: '轉盤催眠師', scratch: '刮到指甲黑', race: '賽場總教練', roulette: '輪盤詩人', sicbo: '搖骰俠', 'hi-lo': '大小通吃',
  'dragon-tiger': '降龍伏虎', 'fish-prawn-crab': '海鮮大廚', plinko: '彈珠物理學家', pachinko: '鋼珠浪人', keno: '號碼預言家', bingo: '賓果達人',
  blackjack: '廿一點紳士', 'ten-half': '半點不讓', sangong: '三公貴客', 'dragon-gate': '龍門射手', 'video-poker': '機台牌王', crash: '火箭飛行員',
  tower: '登塔勇者', mines: '拆彈專家', baccarat: '百家樂貴族', craps: '花旗浪子', niuniu: '牛魔王', crossing: '交通糾察隊'
}
const KIND_TITLES: [GameKind, string, string][] = [['card', '牌桌老手', '紙牌'], ['dice', '骰子收藏家', '骰子'], ['machine', '機台守護神', '機台']]
const ofKind = (s: Stat, kind: GameKind) => Object.entries(s.games).reduce((a, [id, n]) => a + (gameInfo(id as GameId).kind === kind ? n : 0), 0)

/** 比較容易拿到的。 */
const COMMON: Rule[] = [
  {name: '連勝快手', score: s => when(s.streak >= 3, s.streak), why: s => `最長連贏 ${s.streak} 注`},
  {name: '越挫越勇', score: s => when(s.slump >= 4, s.slump), why: s => `連輸 ${s.slump} 注還是繼續下`},
  {name: '神準鐵口', score: s => when(s.bets >= 5 && rate(s) >= 0.5, rate(s)), why: s => `猜得很準，勝率 ${percent(s)}`},
  {name: '花蝴蝶', score: s => when(kinds(s) >= 4, kinds(s)), why: s => `到處玩，一共換了 ${kinds(s)} 款遊戲`},
  {name: '一桌到底', score: s => when(s.bets >= 5 && kinds(s) === 1, s.bets), why: s => `只玩${gameInfo(favourite(s)[0]).name}，下了 ${s.bets} 注`},
  {name: '勞碌命', score: s => when(s.bets >= 30, s.bets), why: s => `手沒停過，下了 ${s.bets} 注`},
  {name: '惜籌如金', score: s => when(s.bets <= 2, 3 - s.bets), why: s => `只下了 ${s.bets} 注，非常克制`},
  {name: '豪氣干雲', score: (s, all) => when(all.every(o => o.staked <= s.staked), s.staked), why: s => `總共押了 ${fmt(s.staked)}，全隊最多`},
  {name: '大戶人家', score: (s, all) => when(s.bets >= 3 && mean(s) >= teamMean(all) * 1.8, mean(s)), why: s => `平均一注 ${fmt(Math.round(mean(s)))}，出手闊綽`},
  {name: '鐵公雞', score: (s, all) => when(s.bets >= 3 && mean(s) <= teamMean(all) * 0.5, 1 / mean(s)), why: s => `平均一注才 ${fmt(Math.round(mean(s)))}，一毛不拔`},
  {name: '形影不離', score: s => when(s.mates >= 5 && s.mates >= s.bets * 0.7, s.mates), why: s => `有 ${s.mates} 注是和隊友同桌下的`},
  {name: '獨行俠', score: (s, all) => when(all.length > 1 && s.bets >= 6 && !s.mates, s.bets), why: s => `${s.bets} 注都是自己一個人下的`},
  ...KIND_TITLES.map(([kind, name, text]): Rule => ({name, score: s => when(kinds(s) >= 2 && s.bets >= 6 && ofKind(s, kind) >= s.bets * 0.8, ofKind(s, kind)), why: s => `${s.bets} 注裡有 ${ofKind(s, kind)} 注是${text}遊戲`})),
  ...(Object.entries(GAME_TITLES) as [GameId, string][]).map(([id, name]): Rule => ({
    name,
    score: s => when((s.games[id] ?? 0) >= 4 && s.games[id]! >= s.bets * 0.4, s.games[id]!),
    why: s => `最愛${gameInfo(id).name}，${s.bets} 注裡有 ${s.games[id]} 注`
  }))
]
/** 一注都沒下、或什麼都沒輪到的人 */
const IDLE = ['圍觀群眾', '氣氛組', '人形立牌', '大廳散步王', '噴泉守護者', '精神股東']
const PLAIN = ['細水長流', '佛系賭客', '低調玩家', '穩健派', '順其自然', '平凡是福']

export const TITLE_COUNT = MAIN.length + RARE.length + COMMON.length + IDLE.length + PLAIN.length

/** 每人一個、不重複。同一份統計在每個人的畫面上結果都相同，不同天則換順序發，才不會老是那幾個。 */
export function titlesOf(stats: Stat[]): Title[] {
  const rng = seeded(stats.reduce((a, s, i) => (a * 31 + s.staked * 7 + s.won * 3 + s.bets + i) % 1_000_003, 7))
  const idle = shuffle(rng, [...IDLE])
  const plain = shuffle(rng, [...PLAIN])
  const out: (Title | null)[] = stats.map(s => (s.bets ? null : {name: idle.pop()!, why: '一注都沒下，純欣賞'}))
  for (const r of [...MAIN, ...shuffle(rng, [...RARE]), ...shuffle(rng, [...COMMON])]) {
    let top = -1
    let high = 0
    stats.forEach((s, i) => {
      const n = out[i] ? 0 : r.score(s, stats)
      if (n > high) [top, high] = [i, n]
    })
    if (top >= 0) out[top] = {name: r.name, why: r.why(stats[top])}
  }
  return out.map((t, i) => t ?? {name: plain.pop()!, why: `下了 ${stats[i].bets} 注，表現平穩，沒有特別突出的紀錄`})
}
