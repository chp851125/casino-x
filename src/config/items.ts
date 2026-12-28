/**
 * 商店道具。每個道具都能用票券或共用籌碼買，效果全隊共享。
 * 籌碼價是「明天目標金額」的百分比，才會跟著進度變貴。
 */
export type ItemId =
  | 'cushion' | 'cat' | 'regret' | 'hourglass' | 'coupon' | 'installment' | 'clip' | 'scarf' | 'deposit'
  | 'amulet' | 'allin' | 'streak' | 'comeback' | 'small' | 'team' | 'double' | 'taster' | 'dice' | 'glove' | 'oil'

export interface ItemInfo {
  id: ItemId
  name: string
  icon: string
  desc: string
  /** 票券價 */
  tickets: number
  /** 籌碼價：明天目標的百分比 */
  price: number
  /** 買一次得到幾次使用次數 */
  uses: number
  /** 最多持有幾次 */
  max: number
  /** auto 條件符合時自動生效；use 要自己按；next 隔天開工生效 */
  kind: 'auto' | 'use' | 'next'
  /** 只有一般模式才賣 */
  timed?: boolean
}

/** 道具效果的數值 */
export const FX = {
  /** 每一注的加成或減免，最多是當天目標的幾倍，避免全下時一次補太多 */
  cap: 1,
  cushion: 0.2,
  cat: 0.15,
  scarf: 0.5,
  allin: 0.25,
  streakNeed: 3,
  streak: 0.2,
  comebackNeed: 3,
  comeback: 0.4,
  /** 小額注：今天目標的幾成以內 */
  smallMax: 0.05,
  small: 0.35,
  team: 0.1,
  taster: 0.5,
  kind: 0.2,
  hourglassMs: 60_000,
  coupon: 0.1,
  installment: 0.3,
  /** 定存單隔天領回，是買價的幾倍（以目標百分比計） */
  deposit: 0.13,
  /** 補回今天目標的幾成 */
  amulet: 0.5
}

const pc = (n: number) => `${Math.round(n * 100)}%`
export const ITEMS: ItemInfo[] = [
  {id: 'cushion', name: '防滑坐墊', icon: '墊', desc: `接下來 5 次輸錢，每次退回 ${pc(FX.cushion)}`, tickets: 2, price: 12, uses: 5, max: 20, kind: 'auto'},
  {id: 'cat', name: '招財鈴鐺', icon: '鈴', desc: `接下來 5 次贏錢，獲利多 ${pc(FX.cat)}`, tickets: 2, price: 12, uses: 5, max: 20, kind: 'auto'},
  {id: 'regret', name: '後悔藥', icon: '悔', desc: '使用後，退回你自己今天最後輸掉的那一注', tickets: 3, price: 20, uses: 1, max: 3, kind: 'use'},
  {id: 'hourglass', name: '加班沙漏', icon: '漏', desc: '使用後，今天延長 60 秒', tickets: 1, price: 6, uses: 1, max: 5, kind: 'use', timed: true},
  {id: 'coupon', name: '目標折價券', icon: '折', desc: `使用後，今天的目標金額少 ${pc(FX.coupon)}`, tickets: 2, price: 9, uses: 1, max: 3, kind: 'use'},
  {id: 'installment', name: '目標分期單', icon: '期', desc: `使用後，今天的目標少 ${pc(FX.installment)}，少掉的加到明天`, tickets: 1, price: 5, uses: 1, max: 2, kind: 'use'},
  {id: 'clip', name: '黃銅票夾', icon: '夾', desc: '之後 3 次達標，每次多拿 1 張票券', tickets: 2, price: 14, uses: 3, max: 6, kind: 'auto'},
  {id: 'scarf', name: '幸運圍巾', icon: '巾', desc: `下 1 次贏錢，獲利多 ${pc(FX.scarf)}`, tickets: 1, price: 8, uses: 1, max: 5, kind: 'auto'},
  {id: 'deposit', name: '一日定存單', icon: '存', desc: `明天開工時，錢包入帳明天目標的 ${pc(FX.deposit)}`, tickets: 2, price: 10, uses: 1, max: 1, kind: 'next'},
  {id: 'amulet', name: '保底護符', icon: '符', desc: `籌碼全部輸光時，補回今天目標的 ${pc(FX.amulet)}`, tickets: 2, price: 10, uses: 1, max: 2, kind: 'auto'},
  {id: 'allin', name: '押滿保險箱', icon: '箱', desc: `下 1 次押滿上限或全下輸掉時，退回 ${pc(FX.allin)}`, tickets: 2, price: 12, uses: 1, max: 3, kind: 'auto'},
  {id: 'streak', name: '連勝獎章', icon: '勝', desc: `同一人連贏 ${FX.streakNeed} 次起，獲利多 ${pc(FX.streak)}，共 5 次`, tickets: 1, price: 8, uses: 5, max: 15, kind: 'auto'},
  {id: 'comeback', name: '逆轉手帕', icon: '逆', desc: `連輸 ${FX.comebackNeed} 次後的下一次贏錢，獲利多 ${pc(FX.comeback)}，共 3 次`, tickets: 1, price: 8, uses: 3, max: 9, kind: 'auto'},
  {id: 'small', name: '小賭怡情卡', icon: '怡', desc: `今天目標 ${pc(FX.smallMax)} 以內的注輸掉時，退回 ${pc(FX.small)}，共 10 次`, tickets: 1, price: 4, uses: 10, max: 30, kind: 'auto'},
  {id: 'team', name: '團隊應援旗', icon: '旗', desc: `有隊友同桌時贏錢，獲利多 ${pc(FX.team)}，共 8 次`, tickets: 1, price: 7, uses: 8, max: 24, kind: 'auto'},
  {id: 'double', name: '挑戰加倍券', icon: '倍', desc: '接下來完成的 3 個小挑戰，票券變兩倍', tickets: 1, price: 9, uses: 3, max: 6, kind: 'auto'},
  {id: 'taster', name: '嘗鮮券', icon: '鮮', desc: `每人每天第一次玩某款遊戲就輸錢，退回 ${pc(FX.taster)}，共 4 次`, tickets: 2, price: 11, uses: 4, max: 12, kind: 'auto'},
  {id: 'dice', name: '搖骰護腕', icon: '骰', desc: `骰子遊戲贏錢，獲利多 ${pc(FX.kind)}，共 5 次`, tickets: 1, price: 8, uses: 5, max: 15, kind: 'auto'},
  {id: 'glove', name: '絲絨牌手套', icon: '牌', desc: `紙牌遊戲贏錢，獲利多 ${pc(FX.kind)}，共 5 次`, tickets: 1, price: 8, uses: 5, max: 15, kind: 'auto'},
  {id: 'oil', name: '機台潤滑油', icon: '油', desc: `機台遊戲贏錢，獲利多 ${pc(FX.kind)}，共 5 次`, tickets: 1, price: 8, uses: 5, max: 15, kind: 'auto'}
]
export const itemInfo = (id: ItemId) => ITEMS.find(i => i.id === id)!
/** 今晚的籌碼價，依明天的目標計算。 */
export const chipPrice = (i: ItemInfo, nextGoal: number) => Math.max(10, Math.ceil((nextGoal * i.price) / 1000) * 10)
