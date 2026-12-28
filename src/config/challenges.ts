/** 每天抽 3 個小挑戰，完成就拿票券。 */
export type ChallengeId = 'wins' | 'games' | 'bigwin' | 'streak' | 'volume' | 'everyone' | 'together' | 'underdog'
export interface ChallengeInfo {
  id: ChallengeId
  need: number
  tickets: number
  text: string
  /** 至少要幾個人在線上才會抽到 */
  players?: number
}
export const CHALLENGES: ChallengeInfo[] = [
  {id: 'wins', need: 8, tickets: 1, text: '全隊合計贏 8 次'},
  {id: 'games', need: 4, tickets: 1, text: '全隊玩過 4 款不同的遊戲'},
  {id: 'bigwin', need: 1, tickets: 1, text: '一次淨賺今天目標的 20% 以上'},
  {id: 'streak', need: 3, tickets: 1, text: '有人連贏 3 次'},
  {id: 'volume', need: 2, tickets: 1, text: '全隊下注總額達到今天目標的 2 倍'},
  {id: 'underdog', need: 1, tickets: 1, text: '贏一次賠率 5 倍以上的注'},
  {id: 'everyone', need: 1, tickets: 1, text: '每位隊友今天都贏過一次', players: 2},
  {id: 'together', need: 5, tickets: 1, text: '和隊友同桌時贏 5 次', players: 2}
]
export const CHALLENGES_PER_DAY = 3
/** 一次大贏：淨賺今天目標的幾成 */
export const BIG_WIN = 0.2
export const UNDERDOG = 5
