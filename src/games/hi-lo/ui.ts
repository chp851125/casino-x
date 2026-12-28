import {fmt, times} from '../../core/money'
import {G} from '../../render/theme'
import {mates} from '../../ui/mates'
import {button, felt, once, type GameUI} from '../../ui/stage'
import {FLIP_MS, gain, type HiLoRun, type HiLoState} from './rules'

const ui: GameUI<HiLoState> = {
  draw(u, v) {
    const {p} = u
    felt(u)
    const r = v.p[u.me]
    const live = r?.phase === 'live'
    const cx = 390
    p.title('猜下一張是大還是小', cx, 82, 24)
    const flip = r?.phase === 'flip' ? Math.min(1, 1 - Math.max(0, r.until - u.now) / FLIP_MS) : 1
    if (r) {
      once(u, 'card', r.cards.length + r.step * 100 + r.stake * 1000 + (r.phase === 'flip' ? 0.5 : 0), () => u.sfx('card'))
      // 走過的牌排成一列
      const past = r.cards.slice(0, r.phase === 'flip' ? -2 : -1)
      past.slice(-7).forEach((card, i, a) => p.card(cx + (i - (a.length - 1) / 2) * 56, 146, card, 0.85))
      if (r.phase === 'flip') {
        p.card(cx - 74, 286, r.cards.at(-2), 2.1)
        p.card(cx + 74, 286, r.cards.at(-1), 2.1, flip)
      } else p.card(cx, 286, r.cards.at(-1), 2.1)
    } else {
      p.card(cx - 74, 286, {r: 7, s: 1}, 2.1)
      p.card(cx + 74, 286, null, 2.1)
    }
    const from = r?.cards.at(-1)?.r ?? 7
    ;(['hi', 'lo'] as const).forEach((g, i) => {
      const m = live ? gain(from, g) : 0
      const x = i ? 566 : 40
      button(u, x, 226, 176, 120, '', () => u.act({a: g}), {on: live && m > 0, color: i ? '#24508a' : '#a83038'})
      p.title(g === 'hi' ? '▲ 大' : '▼ 小', x + 88, 268, 32, '#ffffff')
      p.num(live ? (m ? `×${m}` : '不可能') : '—', x + 88, 312, 22)
    })
    const state = (q: HiLoRun) => (q.last === 'lose' ? '猜錯了' : q.phase === 'end' ? (q.last === 'cash' ? `收手 ×${q.mult}` : '已退回') : `第 ${q.step} 關 ×${q.mult}`)
    p.rr(196, 372, 388, 42, 9, 'rgba(20,8,8,.6)', 0)
    p.title(!r ? '選好金額，按「發牌」開始' : r.last === 'push' && live ? '同點！再猜一次' : r.phase === 'flip' ? '翻牌…' : `${state(r)}${r.phase === 'end' ? '' : `　可拿回 ${fmt(times(r.stake, r.mult))}`}`, cx, 394, 18, r?.last === 'lose' ? G.lose : G.goldHi)
    if (!r || r.phase === 'end') button(u, 270, 428, 240, 54, '發　牌', () => u.act({a: 'start', n: u.amount}), {on: u.wallet > 0, primary: true, size: 24})
    else button(u, 270, 428, 240, 54, `收手　${fmt(times(r.stake, r.mult))}`, () => u.act({a: 'cash'}), {on: live && r.step > 0, primary: true, size: 22})
    mates(u, v.p, state, (q, x, y) => q.cards.slice(-3).forEach((card, i) => p.card(x + (i - 1) * 30, y, q.phase === 'flip' && i === 2 ? null : card, 0.42)))
  }
}
export default ui
