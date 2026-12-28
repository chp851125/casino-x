/** 亂數來源：正式使用瀏覽器的密碼學亂數，測試用固定種子。 */
export interface Rng {
  /** 0 以上、小於 1 */
  next(): number
}

export const cryptoRng: Rng = {
  next() {
    const [a, b] = crypto.getRandomValues(new Uint32Array(2))
    return ((a >>> 5) * 67108864 + (b >>> 6)) / 9007199254740992
  }
}

export function seeded(seed: number): Rng {
  let a = seed >>> 0
  return {
    next() {
      a = (a + 0x6d2b79f5) >>> 0
      let t = a
      t = Math.imul(t ^ (t >>> 15), t | 1)
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296
    }
  }
}

/** 0 到 n-1 的整數 */
export const int = (r: Rng, n: number) => Math.floor(r.next() * n)
export const pick = <T>(r: Rng, list: readonly T[]): T => list[int(r, list.length)]

export function shuffle<T>(r: Rng, list: T[]): T[] {
  for (let i = list.length - 1; i > 0; i--) {
    const j = int(r, i + 1)
    ;[list[i], list[j]] = [list[j], list[i]]
  }
  return list
}

/** 依權重抽一個，回傳索引。 */
export function weighted(r: Rng, weights: readonly number[]): number {
  let x = r.next() * weights.reduce((a, b) => a + b, 0)
  for (let i = 0; i < weights.length; i++) if ((x -= weights[i]) < 0) return i
  return weights.length - 1
}
