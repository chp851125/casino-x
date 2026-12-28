import {describe, expect, it} from 'vitest'
import {POKER} from '../../src/config/odds/video-poker'
import {deck, type Card} from '../../src/core/cards'
import {seeded} from '../../src/core/rng'
import rules, {DRAW_MS, grade, pokerPay} from '../../src/games/video-poker/rules'
import {openTable} from '../table'

const h = (text: string): Card[] => text.split(' ').map(x => ({r: Number(x.slice(0, -1)), s: Number(x.at(-1))}))
/** 夠好的簡單打法：留成牌、對子、同花或順子缺一張、大牌 */
function strategy(c: Card[]): boolean[] {
  const g = grade(c)
  if (g >= 0 && g <= 5 && g !== 2) return Array(5).fill(true)
  const same = (x: Card) => c.filter(y => y.r === x.r).length
  if (g === 2 || g === 6 || g === 7 || g === 8) return c.map(x => same(x) > 1)
  const suit = [0, 1, 2, 3].find(s => c.filter(x => x.s === s).length === 4)
  if (suit !== undefined) return c.map(x => x.s === suit)
  if (c.some(x => same(x) > 1)) return c.map(x => same(x) > 1)
  for (let lo = 2; lo <= 9; lo++) if (c.filter(x => x.r >= lo && x.r < lo + 4).length === 4) return c.map(x => x.r >= lo && x.r < lo + 4)
  const big = c.filter(x => x.r === 1 || x.r > 10).slice(0, 2)
  return c.map(x => big.includes(x))
}
describe('撲克機', () => {
  it('九種牌型', () => {
    const hands = ['10 130 120 110 100', '50 60 70 80 90', '50 51 52 53 90', '50 51 52 90 91', '20 50 70 90 120', '11 20 30 40 50', '50 51 52 90 80', '50 51 90 91 20', '111 112 20 50 90', '101 102 20 50 90']
    expect(hands.map(x => grade(h(x)))).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8, -1])
    expect(grade(h('10 21 122 133 110'))).toBe(-1)
  })
  it('用簡單打法的長期期望值略低於 1', () => {
    const rng = seeded(21)
    const n = 60000
    let back = 0
    for (let i = 0; i < n; i++) {
      const d = deck(rng)
      const cards = d.splice(0, 5)
      const keep = strategy(cards)
      back += pokerPay(cards.map((c, k) => (keep[k] ? c : d.pop()!)))
    }
    expect(back / n).toBeGreaterThan(0.88)
    expect(back / n).toBeLessThan(1)
  }, 30_000)
  it('保留的牌不變、其他換新，牌堆不外流', () => {
    const t = openTable(rules, {wallet: 10_000})
    t.act({a: 'deal', n: 100})
    const a = t.view().p[0]
    expect(a.deck).toBeUndefined()
    t.act({a: 'draw', h: [true, false, true, false, false]})
    const b = t.view().p[0]
    expect([b.cards[0], b.cards[2]]).toEqual([a.cards[0], a.cards[2]])
    expect(new Set([...a.cards, ...b.cards].map((c: Card) => c.r * 4 + c.s)).size).toBe(8)
    t.wait(DRAW_MS)
    expect(t.wallet).toBe(9900 + 100 * pokerPay(b.cards))
    expect(POKER).toHaveLength(9)
  })
  it('換牌前收工或斷線，以手上五張計算', () => {
    const t = openTable(rules, {wallet: 10_000})
    t.act({a: 'deal', n: 100})
    const pays = pokerPay(t.view().p[0].cards)
    t.casino.leave(0)
    expect(t.wallet).toBe(9900 + 100 * pays)
  })
})
