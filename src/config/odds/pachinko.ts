/** 柏青哥：洞口位置與進洞倍率。座標以 420×440 的盤面計算。 */
export interface Pocket {
  x: number
  y: number
  /** 洞口半寬 */
  w: number
  pays: number
  name: string
}
export const POCKETS: Pocket[] = [
  {x: 210, y: 150, w: 8, pays: 3, name: '天'},
  {x: 92, y: 235, w: 14, pays: 1.4, name: '左'},
  {x: 328, y: 235, w: 14, pays: 1.5, name: '右'},
  {x: 210, y: 330, w: 15, pays: 2, name: '中'},
  {x: 42, y: 350, w: 14, pays: 0.8, name: '角'},
  {x: 378, y: 350, w: 14, pays: 0.8, name: '角'}
]
