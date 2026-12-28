import {times} from '../../core/money'
import type {Card} from '../../core/cards'
import {G} from '../../render/theme'
import {hand, myBet, outcome, shoe, tag, waiting} from '../../ui/cards'
import {mates} from '../../ui/mates'
import {felt, once, progress, roundBar, type GameUI} from '../../ui/stage'
import type {RoundState} from '../round'
import {rank, SG_MS, sgPay, type SgRound} from './rules'

const ui: GameUI<RoundState<SgRound>> = {
  draw(u, v) {
    const {p} = u
    felt(u, '#5a2a3a')
    shoe(u)
    const r = v.result
    const at = r ? progress(u, v, SG_MS) * SG_MS : 0
    // 先蓋著發，自己的牌一張張翻，最後翻莊家
    const open = (cards: Card[], from: number) => cards.map((c, i) => (v.phase !== 'reveal' || at > from + i * 550 ? c : null))
    const mineDone = v.phase !== 'reveal' || at > 2700
    const done = !!r && (v.phase !== 'reveal' || at > 4700)
    const mine = r?.seats[u.me]
    if (r) p.alpha(v.phase === 'bet' ? 0.75 : 1, () => {
      hand(u, `${v.n}d`, open(r.dealer, 3300), 385, 86, 1.4, {gap: 72})
      tag(u, done ? `莊家 ${rank(r.dealer).name}` : '莊家', 385, 156)
      if (!mine) return
      const type = rank(mine)
      if (mineDone && type.type !== 'point') p.glow(385, 280, 200, '#ffe08a', 0.6)
      hand(u, `${v.n}p`, open(mine, 1300), 385, 276, 1.75, {gap: 92})
      const bet = v.bets.find(b => b.slot === u.me)?.amt ?? v.last[u.me]?.[0]?.[1] ?? 0
      const [msg, color] = done ? outcome(bet, times(bet, sgPay(mine, r.dealer))) : ['', G.goldHi]
      tag(u, mineDone ? `${type.name}${msg && '　' + msg}` : '開牌中…', 385, 366, color, 20)
      if (v.phase === 'reveal' && type.type !== 'point') once(u, 'big', mineDone ? v.n : -v.n, () => mineDone && u.sfx('bell'))
    })
    else {
      p.title('三公', 385, 110, 56)
      p.text('三張比點數，三張公牌最威風', 385, 165, 16)
      ;[11, 12, 13].forEach((c, i) => p.card(385 + (i - 1) * 92, 270, {r: c, s: i}, 1.6))
    }
    if (v.phase === 'bet') myBet(u, v, 'main', 215, 392, 340, 76, '點這裡下注')
    else p.text('點數 1 : 1　三公 3 : 1　三條 4 : 1　爆玖 5 : 1', 385, 430, 16, '#ffe9b0')
    if (v.phase === 'bet') mates(u, waiting(v), () => '已下注')
    else mates(u, Object.fromEntries(v.bets.map(b => [b.slot, {stake: b.amt, cards: r!.seats[b.slot]}])) as Record<number, {stake: number; cards: Card[]}>,
      q => (done ? outcome(q.stake, times(q.stake, sgPay(q.cards, r!.dealer)))[0] : mineDone ? rank(q.cards).name : '開牌中…'),
      (q, x, y) => open(q.cards, 1300).forEach((c, i) => p.card(x + (i - 1) * 32, y, c, 0.42)))
    roundBar(u, v, {go: '發牌', busy: done ? '結算' : '開牌中…'})
  }
}
export default ui
