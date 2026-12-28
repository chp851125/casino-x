import type {GameId} from '../src/config/games'
import {Casino} from '../src/core/casino'
import {seeded, type Rng} from '../src/core/rng'
import type {GameRules} from '../src/games/types'

/** 測試用的單桌賭場，時間由測試控制。 */
export function openTable(rules: GameRules, {seed = 1, wallet = 1_000_000, players = 1, rng}: {seed?: number; wallet?: number; players?: number; rng?: Rng} = {}) {
  let now = 1000
  const casino = new Casino({games: {[rules.id]: rules}, rng: rng ?? seeded(seed), clock: () => now, limit: () => ({min: 10, max: Infinity, chips: []})})
  for (let i = 0; i < players; i++) {
    casino.join(i, `玩家${i}`, `c${i}`)
  }
  // 用無限模式，時間不會自己到
  casino.start('endless')
  for (let i = 0; i < players; i++) casino.sit(i, rules.id)
  casino.s.log = []
  casino.s.wallet = wallet
  casino.s.floor = 3
  const id: GameId = rules.id
  return {
    casino,
    act: (a: object, slot = 0) => casino.act(slot, id, a),
    wait(ms: number) {
      now += ms
      casino.tick()
    },
    view: <T = any>() => casino.view(id) as T,
    get wallet() {
      return casino.s.wallet
    }
  }
}

/** 列出所有結果與機率，算出每個注區的期望值。 */
export function expected<T>(outcomes: Iterable<[T, number]>, pay: (r: T) => number): number {
  let ev = 0
  let total = 0
  for (const [r, p] of outcomes) {
    ev += p * pay(r)
    total += p
  }
  return ev / total
}
