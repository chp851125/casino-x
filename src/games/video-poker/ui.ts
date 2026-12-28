import {POKER} from '../../config/odds/video-poker'
import {fmt} from '../../core/money'
import {G} from '../../render/theme'
import {hand, tag} from '../../ui/cards'
import {mates} from '../../ui/mates'
import {button, felt, zone, type GameUI} from '../../ui/stage'
import {grade, type PokerHand, type PokerState} from './rules'

const ui: GameUI<PokerState> = {
  draw(u, v) {
    const {p} = u
    const m = u.mem
    felt(u, '#1c2450')
    const q = v.p[u.me]
    if (m.n !== q?.n) {
      m.n = q?.n
      m.hold = Array(5).fill(false)
    }
    const holding = q?.phase === 'hold'
    const best = q ? grade(q.cards) : -1
    // 賠率表
    p.rr(24, 18, 740, 178, 12, '#0e1230', 2)
    p.box(24, 18, 740, 178, 12, '#d9a94a', 2)
    POKER.forEach((h, i) => {
      const x = 40 + Math.floor(i / 3) * 242
      const y = 34 + (i % 3) * 52
      const on = i === best && (holding || q?.phase === 'end')
      p.rr(x, y, 226, 44, 7, on ? (Math.floor(u.now / 250) % 2 && !holding ? '#ffd860' : '#c8862a') : '#1e2658', 0)
      p.title(h.name, x + 12, y + 22, 18, '#ffffff', 'left')
      p.num(`×${h.pays}`, x + 214, y + 23, 22, '#ffe9b0', 'right')
    })
    // 螢幕與五張牌
    p.rr(24, 208, 740, 210, 12, '#26408a', 2)
    p.glow(394, 310, 330, '#8ab0ff', 0.25)
    const xs = [0, 1, 2, 3, 4].map(i => 394 + (i - 2) * 142)
    if (q) {
      xs.forEach((x, i) => {
        const keep = holding ? m.hold[i] : q.hold[i]
        if (holding && zone(u, x - 54, 218, 108, 192, () => {
          m.hold[i] = !m.hold[i]
          u.sfx('click')
        })) p.rr(x - 54, 220, 108, 150, 10, 'rgba(255,255,255,.14)', 0)
        // 換掉的牌用新的編號，才會有發牌動畫
        hand(u, `${q.n}/${i}/${holding || q.hold[i] ? 'a' : 'b'}`, [q.cards[i]], x, 294 - (keep && holding ? 5 : 0), 2.15, {gap: 0})
        p.rr(x - 42, 374, 84, 30, 6, keep ? '#e0a020' : 'rgba(0,0,0,.35)', keep ? 1.4 : 0)
        p.title(keep ? '保留' : holding ? '點牌保留' : '—', x, 390, keep ? 17 : 14, keep ? '#2a1a08' : '#c8d0f0')
      })
      if (q.phase === 'end') {
        const w = POKER[q.win]
        tag(u, w ? `${w.name}！拿回 ${fmt(q.stake * w.pays)}` : '沒有中獎', 394, 232, w ? G.win : G.cream, 20)
      }
    } else {
      xs.forEach(x => p.card(x, 294, null, 2.15))
      tag(u, '下注發牌，留下好牌、換掉其他', 394, 390, G.cream, 18)
    }
    if (holding) button(u, 244, 430, 300, 62, m.hold.every(Boolean) ? '全部保留' : `換 ${m.hold.filter((x: boolean) => !x).length} 張`, () => u.act({a: 'draw', h: m.hold}), {primary: true, size: 25})
    else button(u, 244, 430, 300, 62, '發　牌', () => u.act({a: 'deal', n: u.amount}), {on: q?.phase !== 'draw' && u.wallet > 0, primary: true, size: 25})
    p.text(holding && best >= 0 ? `目前已有：${POKER[best].name}` : q && holding ? '目前還沒有牌型' : `每手 ${fmt(u.amount)}`, 394, 510, 15, '#ffe9b0')
    mates(u, v.p, (h: PokerHand) => (h.phase === 'hold' ? '考慮換牌…' : h.phase === 'draw' ? '換牌中' : h.win >= 0 ? POKER[h.win].name : '沒中'), (h, x, y) => h.cards.forEach((c, i) => p.card(x + (i - 2) * 25, y, c, 0.42)))
  }
}
export default ui
