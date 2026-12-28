/** 25 款遊戲的清單；順序就是地圖上的擺放順序。 */
export const GAMES = [
  {id: 'slots', name: '拉霸機', floor: 1, kind: 'machine'},
  {id: 'wheel', name: '幸運大轉盤', floor: 1, kind: 'machine'},
  {id: 'scratch', name: '刮刮樂', floor: 1, kind: 'machine'},
  {id: 'race', name: '動物賽跑', floor: 1, kind: 'machine'},
  {id: 'roulette', name: '輪盤', floor: 1, kind: 'machine'},
  {id: 'sicbo', name: '骰寶', floor: 1, kind: 'dice'},
  {id: 'hi-lo', name: '猜大小連莊', floor: 1, kind: 'card'},
  {id: 'dragon-tiger', name: '龍虎', floor: 1, kind: 'card'},
  {id: 'fish-prawn-crab', name: '魚蝦蟹', floor: 1, kind: 'dice'},
  {id: 'plinko', name: '彈珠落球', floor: 2, kind: 'machine'},
  {id: 'pachinko', name: '柏青哥', floor: 2, kind: 'machine'},
  {id: 'keno', name: '基諾', floor: 2, kind: 'machine'},
  {id: 'bingo', name: '賓果', floor: 2, kind: 'machine'},
  {id: 'blackjack', name: '21 點', floor: 2, kind: 'card'},
  {id: 'ten-half', name: '十點半', floor: 2, kind: 'card'},
  {id: 'sangong', name: '三公', floor: 2, kind: 'card'},
  {id: 'dragon-gate', name: '射龍門', floor: 2, kind: 'card'},
  {id: 'video-poker', name: '撲克機', floor: 3, kind: 'card'},
  {id: 'crash', name: '爆點', floor: 3, kind: 'machine'},
  {id: 'tower', name: '爬塔', floor: 3, kind: 'machine'},
  {id: 'mines', name: '踩地雷', floor: 3, kind: 'machine'},
  {id: 'baccarat', name: '百家樂', floor: 3, kind: 'card'},
  {id: 'craps', name: '花旗骰', floor: 3, kind: 'dice'},
  {id: 'niuniu', name: '妞妞', floor: 3, kind: 'card'},
  {id: 'crossing', name: '動物過馬路', floor: 3, kind: 'machine'}
] as const

export type GameId = (typeof GAMES)[number]['id']
/** 道具會依種類加成：紙牌、骰子、機台。 */
export type GameKind = 'machine' | 'dice' | 'card'
export interface GameInfo {
  id: GameId
  name: string
  floor: 1 | 2 | 3
  kind: GameKind
}
export const gameInfo = (id: GameId): GameInfo => GAMES.find(g => g.id === id)!
