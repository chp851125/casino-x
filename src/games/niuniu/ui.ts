import type {Card} from '../../core/cards'
import {times} from '../../core/money'
import {G} from '../../render/theme'
import {hand, outcome, shoe, tag, waiting} from '../../ui/cards'
import {mates} from '../../ui/mates'
import {betZone, felt, once, progress, roundBar, type GameUI, type Stage} from '../../ui/stage'
import type {Bet, RoundState} from '../round'
import {NN_MS, nnPay, ox, type NnRound} from './rules'

/** 湊成牛的三張往上移，一眼看出怎麼湊的 */
function five(u: Stage, id: string, cards: (Card | null)[], real: Card[], x: number, y: number, s: number, gap: number, done: boolean) {
  const o = ox(real)
  const three = done && o.rank > 0 && o.rank < 11 ? o.three : []
  const order = three.length ? [...three, ...[0, 1, 2, 3, 4].filter(i => !three.includes(i))] : [0, 1, 2, 3, 4]
  if (!three.length) return hand(u, id, cards, x, y, s, {gap})
  order.forEach((c, i) => u.p.card(x + (i - 2) * gap + (i < 3 ? -10 : 14), y - (i < 3 ? 10 * s : 0), real[c], s))
}

const ui: GameUI<RoundState<NnRound>> = {
  draw(u, v) {
    const {p} = u
    felt(u, '#5a3a1a')
    shoe(u)
    const r = v.result
    const at = r ? progress(u, v, NN_MS) * NN_MS : 0
    const all = v.phase !== 'reveal'
    const open = (h: Card[], from: number) => h.map((c, i) => (all || at > from + i * 380 ? c : null))
    const mineDone = all || at > 3400
    const done = !!r && (all || at > 5900)
    const mine = r?.seats[u.me]
    if (r) p.alpha(v.phase === 'bet' ? 0.75 : 1, () => {
      five(u, `${v.n}d`, open(r.dealer, 3700), r.dealer, 385, 88, 1.3, 66, done)
      tag(u, done ? `莊家 ${ox(r.dealer).name}` : '莊家', 385, 150)
      if (!mine) return
      const o = ox(mine)
      if (mineDone && o.rank >= 10) p.glow(385, 270, 240, '#ffe08a', 0.6)
      five(u, `${v.n}p`, open(mine, 1300), mine, 385, 268, 1.65, 86, mineDone)
      const bets = v.phase === 'bet' ? (v.last[u.me] ?? []) : v.bets.filter(b => b.slot === u.me).map(b => [b.key, b.amt] as [string, number])
      const stake = bets.reduce((a, b) => a + b[1], 0)
      const [msg, color] = done && stake ? outcome(stake, bets.reduce((a, [k, n]) => a + times(n, nnPay(k, mine, r.dealer)), 0)) : ['', G.goldHi]
      tag(u, mineDone ? `${o.name}${o.mult > 1 ? `（${o.mult} 倍）` : ''}${msg && '　' + msg}` : '開牌中…', 385, 348, color, 20)
      if (v.phase === 'reveal') once(u, 'ox', mineDone ? v.n : -v.n, () => mineDone && u.sfx(o.rank >= 10 ? 'bell' : 'chip'))
    })
    else {
      p.title('妞　妞', 385, 120, 64)
      p.text('三張湊整十，剩下兩張比大小', 385, 180, 17)
      ;[[10, 0], [6, 1], [4, 2], [13, 3], [8, 1]].forEach(([c, s], i) => p.card(385 + (i - 2) * 86 + (i < 3 ? -10 : 14), i < 3 ? 256 : 272, {r: c, s}, 1.5))
      p.text('10＋6＋4＝20　　K＋8 → 牛八', 385, 342, 15, '#ffe9b0')
    }
    betZone(u, v, 'flat', 40, 378, 330, 92, {label: '平倍', sub: '輸贏一倍，贏抽 5%', size: 26, color: '#1f6a4acc', chips: [325, 415]})
    betZone(u, v, 'double', 390, 378, 330, 92, {label: '翻倍', sub: '依牌型輸贏 1～5 份押金', size: 26, color: '#a03038cc', chips: [675, 415]})
    if (v.phase === 'bet') mates(u, waiting(v), () => '已下注')
    else {
      const seats: Record<number, {stake: number; cards: Card[]; bets: Bet[]}> = {}
      for (const b of v.bets) {
        const q = (seats[b.slot] ??= {stake: 0, cards: r!.seats[b.slot], bets: []})
        q.stake += b.amt
        q.bets.push(b)
      }
      mates(u, seats, q => (done ? outcome(q.stake, q.bets.reduce((a, b) => a + times(b.amt, nnPay(b.key, q.cards, r!.dealer)), 0))[0] : mineDone ? ox(q.cards).name : '開牌中…'),
        (q, x, y) => open(q.cards, 1300).forEach((c, i) => p.card(x + (i - 2) * 25, y, c, 0.42)))
    }
    roundBar(u, v, {go: '發牌', busy: done ? '結算' : '開牌中…'})
  }
}
export default ui
