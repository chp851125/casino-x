import {G} from '../../render/theme'
import {hand, myBet, outcome, shoe, tag, waiting} from '../../ui/cards'
import {mates} from '../../ui/mates'
import {button, felt, progress, roundBar, type GameUI} from '../../ui/stage'
import type {RoundState} from '../round'
import {natural, options, points, revealMs, settleSeat, type BjRound, type Seat} from './rules'

const text = (cards: any[]) => {
  const {n, soft} = points(cards)
  return n > 21 ? `${n} 爆了` : soft && n < 21 ? `${n - 10} / ${n}` : `${n}`
}
const ui: GameUI<RoundState<BjRound>> = {
  draw(u, v) {
    const {p} = u
    felt(u)
    shoe(u)
    p.text('BLACKJACK 賠 3 : 2　莊家 17 點停牌　保險 2 : 1', 385, 178, 14, '#ffe9b088')
    const r = v.result
    const k = r ? progress(u, v, revealMs(r)) : 1
    const at = r ? k * revealMs(r) : 0
    const shown = r ? (v.phase === 'reveal' ? r.dealer.slice(0, Math.min(r.dealer.length, 2 + Math.max(0, Math.floor((at - 700) / 650)))) : r.dealer) : []
    const done = !!r && v.phase !== 'play' && shown.length === r.dealer.length && (v.phase === 'bet' || at > 900)
    const seat = r?.seats[u.me]
    p.alpha(v.phase === 'bet' && r ? 0.75 : 1, () => {
      if (!r) return
      hand(u, `${v.n}d`, shown, 385, 84, 1.35, {gap: 62})
      tag(u, `莊家 ${text(shown)}${natural(shown) ? ' Blackjack' : ''}`, 385, 152)
      if (!seat) return
      const live = seat.hands.findIndex(h => !h.done)
      const w = Math.min(330, 700 / seat.hands.length)
      seat.hands.forEach((h, i) => {
        const x = 385 + (i - (seat.hands.length - 1) / 2) * w
        const on = v.phase === 'play' && i === live && r.stage === 'play'
        if (on) p.glow(x, 280, 130, '#ffe08a', 0.35)
        hand(u, `${v.n}p${i}`, h.cards, x, 268, seat.hands.length > 2 ? 1.15 : 1.5, {gap: Math.min(66, (w - 80) / Math.max(1, h.cards.length - 1))})
        const [msg, color] = done ? outcome(...settleSeat({...seat, ins: 0, hands: [h]}, r.dealer)) : [natural(h.cards) && !seat.split ? 'Blackjack' : text(h.cards), on ? G.goldHi : G.cream]
        tag(u, `${done ? `${text(h.cards)}　` : ''}${msg}`, x, 352, color, seat.hands.length > 2 ? 14 : 17)
        if (h.doubled) p.bold('加倍', x + 52, 206, 14, G.goldHi)
      })
      if (seat.ins) tag(u, `保險 ${seat.ins}${done ? (natural(r.dealer) ? '　賠 2 : 1' : '　沒中') : ''}`, 120, 152, G.cream, 14)
    })
    if (v.phase === 'play') {
      const can = options(seat, r!.stage)
      const act = (a: string) => () => u.act({a})
      if (can.ins) {
        p.title('莊家明牌是 A，要買保險嗎？', 385, 398, 20)
        button(u, 190, 420, 180, 50, '買保險（押一半）', act('ins'), {primary: true})
        button(u, 400, 420, 180, 50, '不用', act('noins'))
      } else if (can.hit) {
        button(u, 70, 412, 150, 56, '要牌', act('hit'), {primary: true, size: 22})
        button(u, 230, 412, 150, 56, '停牌', act('stand'), {color: '#a83038', size: 22})
        button(u, 390, 412, 150, 56, '加倍', act('double'), {on: can.double && u.wallet > 0, size: 22})
        button(u, 550, 412, 150, 56, '分牌', act('split'), {on: can.split && u.wallet > 0, size: 22})
      } else p.title(seat ? '等其他人決定…' : '這局已經開始，下一局再加入', 385, 440, 20)
    } else if (v.phase === 'bet') myBet(u, v, 'main', 215, 392, 340, 76, '點這裡下注', '')
    if (v.phase === 'bet') mates(u, waiting(v), () => '已下注')
    else mates(u, Object.fromEntries(v.bets.map(b => [b.slot, {stake: b.amt, seat: r!.seats[b.slot]}])) as Record<number, {stake: number; seat: Seat}>,
      ({seat: s}) => (done ? outcome(...settleSeat(s, r!.dealer))[0] : s.hands.map(h => text(h.cards)).join('、') + (r!.stage === 'ins' ? '' : s.hands.every(h => h.done) ? ' 停' : '…')),
      ({seat: s}, x, y) => {
        const all = s.hands.flatMap((h, i) => h.cards.map((c, j) => ({c, x: j * 15 + i * 6})))
        const gap = Math.min(19, 118 / all.length)
        all.forEach((q, i) => p.card(x + (i - (all.length - 1) / 2) * gap, y, q.c, 0.4))
      })
    roundBar(u, v, {go: '發牌', busy: done ? '結算' : '莊家翻牌…'})
  }
}
export default ui
