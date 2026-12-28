import {times} from '../../core/money'
import {G} from '../../render/theme'
import {hand, myBet, outcome, shoe, tag, waiting} from '../../ui/cards'
import {mates} from '../../ui/mates'
import {button, felt, progress, roundBar, type GameUI} from '../../ui/stage'
import type {RoundState} from '../round'
import {label, points, revealMs, seatPay, type Seat10, type ThRound} from './rules'

const ui: GameUI<RoundState<ThRound>> = {
  draw(u, v) {
    const {p} = u
    felt(u, '#1f4a5c')
    shoe(u)
    p.text('同點莊家贏　十點半賠 2 : 1　五小賠 3 : 1', 385, 180, 14, '#ffe9b088')
    const r = v.result
    const at = r ? progress(u, v, revealMs(r)) * revealMs(r) : 0
    const shown = r ? (v.phase === 'reveal' ? r.dealer.slice(0, 1 + Math.max(0, Math.floor((at - 600) / 700))) : r.dealer) : []
    const done = !!r && v.phase !== 'play' && shown.length === r.dealer.length && (v.phase === 'bet' || at > 900)
    const seat = r?.seats[u.me]
    if (r) p.alpha(v.phase === 'bet' ? 0.75 : 1, () => {
      hand(u, `${v.n}d`, shown, 385, 84, 1.35, {gap: 62})
      tag(u, `莊家 ${shown[0] ? label(shown) : '？'}`, 385, 152)
      if (!seat) return
      if (v.phase === 'play' && !seat.done) p.glow(385, 280, 170, '#ffe08a', 0.3)
      hand(u, `${v.n}p`, seat.cards, 385, 270, 1.6, {gap: 80})
      const bet = v.bets.find(b => b.slot === u.me)?.amt ?? v.last[u.me]?.[0]?.[1] ?? 0
      const [msg, color] = done ? outcome(bet, times(bet, seatPay(seat.cards, r.dealer))) : ['', points(seat.cards) >= 10 ? G.goldHi : G.cream]
      tag(u, `${label(seat.cards)}${msg && '　' + msg}`, 385, 358, color, 19)
    })
    if (v.phase === 'play') {
      if (seat && !seat.done) {
        // 目前點數離爆掉還有多遠
        const n = points(seat.cards)
        p.rr(214, 384, 342, 10, 5, 'rgba(0,0,0,.45)', 0)
        p.rr(214, 384, (342 * n) / 10.5, 10, 5, n > 8 ? '#e8a040' : '#6ac46a', 0)
        button(u, 200, 408, 175, 60, '補牌', () => u.act({a: 'hit'}), {primary: true, size: 24})
        button(u, 395, 408, 175, 60, '停牌', () => u.act({a: 'stand'}), {color: '#a83038', size: 24})
      } else p.title(seat ? '等其他人決定…' : '這局已經開始，下一局再加入', 385, 440, 20)
    } else if (v.phase === 'bet') myBet(u, v, 'main', 215, 392, 340, 76, '點這裡下注')
    if (v.phase === 'bet') mates(u, waiting(v), () => '已下注')
    else mates(u, Object.fromEntries(v.bets.map(b => [b.slot, {stake: b.amt, seat: r!.seats[b.slot]}])) as Record<number, {stake: number; seat: Seat10}>,
      q => (done ? outcome(q.stake, times(q.stake, seatPay(q.seat.cards, r!.dealer)))[0] : label(q.seat.cards) + (q.seat.done ? ' 停' : '…')),
      (q, x, y) => q.seat.cards.forEach((c, i, a) => p.card(x + (i - (a.length - 1) / 2) * 24, y, c, 0.4)))
    roundBar(u, v, {go: '發牌', busy: done ? '結算' : '莊家補牌…'})
  }
}
export default ui
