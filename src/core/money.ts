/** 下注範圍，例如「50～10,000」。 */
export const range = (l: {min: number; max: number}) => (l.max === Infinity ? `${fmt(l.min)} 起，沒有上限` : `${fmt(l.min)}～${fmt(l.max)}`)
export const fmt = (n: number) => (n < 0 ? '−' : '') + Math.abs(n).toLocaleString('en-US')
/** 帶正負號 */
export const signed = (n: number) => (n > 0 ? '+' : '') + fmt(n)
/** 籌碼上的短寫 */
export function short(n: number): string {
  if (n >= 1e8) return `${+(n / 1e8).toFixed(1)}億`
  if (n >= 1e4) return `${+(n / 1e4).toFixed(1)}萬`
  return String(n)
}
/** 乘上倍率後取整數；先補一點點，避免 2.3 × 100 變成 229。 */
export const times = (stake: number, mult: number) => Math.floor(stake * mult + 1e-6)
