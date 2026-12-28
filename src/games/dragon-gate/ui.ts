import {fmt, times} from '../../core/money'
import {G} from '../../render/theme'
import {hand, tag} from '../../ui/cards'
import {mates} from '../../ui/mates'
import {button, easeOut, felt, once, type GameUI} from '../../ui/stage'
import {chances, gateBack, gateOdds, SHOT_MS, type GateRun, type GateState, type Shot} from './rules'

const ui: GameUI<GateState> = {
  draw(u, v) {
    const {p} = u
    felt(u, '#4a2020')
    const q = v.p[u.me]
    const cx = 385
    const y = 210
    // 兩根龍柱與門楣
    for (const d of [-1, 1]) {
      const x = cx + d * 292
      p.rr(x - 26, 70, 52, 290, 8, '#a83232', 2)
      for (let i = 0; i < 7; i++) p.el(x + Math.sin(i * 1.1) * 13, 92 + i * 40, 17, 13, i % 2 ? '#e0b040' : '#f0cc6a', 1.4)
      p.rr(x - 34, 352, 68, 18, 5, '#c99a3a', 1.6)
    }
    p.poly([36, 40, 80, 16, 690, 16, 734, 40], '#c99a3a', 2)
    p.rr(60, 34, 650, 40, 10, '#8a2430', 2)
    p.title('射　龍　門', cx, 55, 26)
    const k = q?.phase === 'shot' ? Math.min(1, 1 - (q.until - u.now) / SHOT_MS) : 1
    const same = q && q.gate[0].r === q.gate[1].r
    if (q) {
      p.glow(cx, y, 150, q.phase === 'end' ? (q.last === 'win' ? '#ffe08a' : '#e04040') : '#ffb060', 0.3)
      hand(u, `${q.n}a`, [q.gate[0]], cx - 165, y, 2)
      hand(u, `${q.n}b`, [q.gate[1]], cx + 165, y, 2)
      if (q.third) {
        const e = easeOut(Math.max(0, Math.min(1, k * 2)))
        p.card(cx, 460 + (y - 460) * e, q.third, 2, q.phase === 'shot' ? Math.max(0, (k - 0.55) / 0.3) : 1)
        once(u, 'shoot', q.phase === 'shot' ? q.n : -q.n, () => u.sfx(q.phase === 'shot' ? 'card' : q.last === 'post' ? 'boom' : 'click'))
      } else p.title(same ? '大？小？' : '？', cx, y, same ? 30 : 60, '#ffe9b066')
    }
    if (!q || q.phase === 'end') {
      if (q) {
        const back = times(q.stake, gateBack(q.last, q.mult))
        const [t, c] = q.last === 'win' ? [`射中！賺 ${fmt(back - q.stake)}`, G.win] : q.last === 'post' ? [`撞柱！賠雙倍，輸 ${fmt(q.stake)}`, G.lose] : [`沒射進，輸 ${fmt(q.stake - back)}`, G.lose]
        tag(u, t, cx, 330, c, 22)
      } else p.title('開門看牌，再決定要不要射', cx, 210, 26)
      button(u, cx - 120, 400, 240, 62, '開　門', () => u.act({a: 'gate'}), {primary: true, size: 26})
    } else if (q.phase === 'open') {
      const [a, b] = [q.gate[0].r, q.gate[1].r]
      const picks: [Shot, string][] = same ? [['hi', '▲ 猜大'], ['lo', '▼ 猜小']] : [['in', '射！']]
      const half = Math.floor(u.amount / 2)
      picks.forEach(([pick, t], i) => {
        const m = gateOdds(a, b, pick)
        const w = same ? 206 : 260
        const x = same ? cx - 212 + i * 218 : cx - w / 2
        const c = chances(a, b, pick)
        button(u, x, 392, w, 50, `${t}${m ? `　賺 ${fmt(Math.floor(half * m))}` : ''}`, () => u.act({a: 'shoot', k: pick, n: u.amount}), {primary: true, on: m > 0 && u.wallet > 0, size: 21})
        p.text(m ? `注的 ${m} 倍，射中機率 ${c.win * 2}%，撞柱 ${c.post * 2}%` : '不可能中', x + w / 2, 456, 13, '#ffe9b0', 'center', undefined, w + 60)
      })
      if (same) p.text('門牌同點，改猜大小', cx, 330, 16)
      button(u, 596, 396, 130, 42, '換一道門', () => u.act({a: 'gate'}), {size: 16})
    }
    p.text(`押 ${fmt(u.amount)}：注 ${fmt(Math.floor(u.amount / 2))}＋押柱金 ${fmt(u.amount - Math.floor(u.amount / 2))}（只有撞柱才會沒收）`, cx, 506, 15, '#ffe9b0')
    const text = (r: GateRun) => (r.phase === 'open' ? '看門中' : r.phase === 'shot' ? '射！' : r.last === 'win' ? '射中了' : r.last === 'post' ? '撞柱！' : '沒射進')
    mates(u, v.p, text, (r, x, my) => {
      p.card(x - 34, my, r.gate[0], 0.42)
      if (r.third) p.card(x, my, r.phase === 'shot' ? null : r.third, 0.42)
      p.card(x + 34, my, r.gate[1], 0.42)
    })
  }
}
export default ui
