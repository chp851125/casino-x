import {KENO, KENO_BALLS, KENO_DRAW} from '../../config/odds/keno'
import {fmt} from '../../core/money'
import {G} from '../../render/theme'
import {mates} from '../../ui/mates'
import {button, felt, once, progress, roundBar, zone, type GameUI} from '../../ui/stage'
import type {Bet, RoundState} from '../round'
import {DRAW_MS, hits, picksOf} from './rules'

const ui: GameUI<RoundState<number[]>> = {
  draw(u, v) {
    const {p} = u
    const m = u.mem
    felt(u, '#1a3f5a')
    const picks: number[] = (m.picks ??= [])
    const count = v.phase === 'reveal' ? Math.min(KENO_DRAW, Math.floor((progress(u, v, DRAW_MS) * DRAW_MS - 300) / 620) + 1) : KENO_DRAW
    const drawn = (v.result ?? []).slice(0, Math.max(0, count))
    if (v.phase === 'reveal') once(u, 'ball', `${v.n}/${drawn.length}`, () => u.sfx(picks.includes(drawn.at(-1)!) ? 'win' : 'pop'))
    const open = v.phase === 'bet'
    // 開出的球
    p.rr(24, 18, 540, 54, 27, '#10263a', 1.6)
    for (let i = 0; i < KENO_DRAW; i++) {
      const x = 52 + i * 53.8
      if (i < drawn.length) {
        p.el(x, 45, 21, 21, picks.includes(drawn[i]) ? '#f0bc3c' : '#e8ecf4', 1.4)
        p.num(drawn[i], x, 46, 20, '#22202a')
      } else p.ring(x, 45, 19, 19, '#ffffff2a', 1.5)
    }
    // 號碼板
    for (let n = 1; n <= KENO_BALLS; n++) {
      const x = 26 + ((n - 1) % 8) * 68
      const y = 84 + Math.floor((n - 1) / 8) * 58
      const mine = picks.includes(n)
      const hit = drawn.includes(n)
      const over = open && zone(u, x, y, 62, 52, () => {
        if (mine) m.picks = picks.filter(q => q !== n)
        else if (picks.length < 10) m.picks = [...picks, n].sort((a, b) => a - b)
        u.sfx('click')
      })
      p.rr(x, y, 62, 52, 8, mine && hit ? '#e8a820' : mine ? '#a83038' : hit ? '#5a86a8' : '#24557a', 1.4)
      if (over) p.rr(x, y, 62, 52, 8, 'rgba(255,255,255,.18)', 0)
      if (mine) p.box(x, y, 62, 52, 8, G.goldHi, 2.4)
      p.num(n, x + 31, y + 27, 25, '#ffffff')
    }
    // 賠率表與票
    const table = KENO[picks.length] ?? []
    const now = hits(picks, drawn)
    p.rr(584, 16, 186, 258, 10, 'rgba(8,16,26,.6)', 0)
    p.title(picks.length ? `選 ${picks.length} 個` : '選 1～10 個號碼', 677, 38, 18)
    table.map((x, k) => [x, k]).filter(([x]) => x).reverse().forEach(([x, k], i) => {
      const y = 66 + i * 27
      if (v.result && k === now) p.rr(592, y - 13, 170, 26, 6, '#c8862a', 0)
      p.text(`中 ${k} 個`, 604, y, 16, G.cream, 'left')
      p.num(`×${x.toLocaleString('en-US')}`, 756, y, 17, G.goldHi, 'right')
    })
    const mine = v.bets.filter(b => b.slot === u.me)
    button(u, 584, 284, 90, 40, '快選', () => {
      const all = Array.from({length: KENO_BALLS}, (_, i) => i + 1).sort(() => Math.random() - 0.5)
      m.picks = all.slice(0, picks.length || 5).sort((a, b) => a - b)
    }, {on: open})
    button(u, 680, 284, 90, 40, '清除', () => (m.picks = []), {on: open && picks.length > 0})
    const key = picks.join(',')
    const full = mine.length >= 3 && !mine.some(b => b.key === key)
    button(u, 584, 330, 186, 46, full ? '最多 3 張' : '買這張票', () => u.act({a: 'bet', k: key, n: u.amount}), {on: open && picks.length > 0 && u.wallet > 0 && !full, primary: true, size: 20})
    const shown = mine.length ? mine.map(b => [b.key, b.amt] as [string, number]) : (v.last[u.me] ?? [])
    shown.forEach(([k, amt], i) => {
      const q = picksOf(k)
      const y = 382 + i * 32
      p.rr(584, y, 186, 29, 6, k === key ? '#7a2430' : 'rgba(8,16,26,.6)', 0)
      zone(u, 584, y, 186, 29, () => (m.picks = q))
      p.text(q.join(' '), 592, y + 15, 12, G.cream, 'left', undefined, 108)
      p.text(v.result && (v.phase === 'reveal' || !mine.length) ? `中 ${hits(q, drawn)}` : fmt(amt), 764, y + 15, 13, G.goldHi, 'right', undefined, 58)
    })
    p.text(open ? '點號碼選號；右邊是你買的票' : `已開出 ${drawn.length} / ${KENO_DRAW}`, 290, 392, 16, '#ffe9b0')
    v.hist.slice(-3).reverse().forEach((h: number[], i) => p.text(`${i ? '　　' : '最近'}　${[...h].sort((a, b) => a - b).join('　')}`, 40, 418 + i * 21, 14, '#b8d4e8', 'left'))
    const seats: Record<number, {stake: number; bets: Bet[]}> = {}
    for (const b of v.bets) {
      const q = (seats[b.slot] ??= {stake: 0, bets: []})
      q.stake += b.amt
      q.bets.push(b)
    }
    mates(u, seats, q => (v.phase === 'reveal' ? `中 ${q.bets.map(b => hits(picksOf(b.key), drawn)).join('、')} 個` : `買了 ${q.bets.length} 張`), (q, x, y) => p.text(q.bets[0].key.replaceAll(',', ' '), x, y, 12, '#b8d4e8', 'center', undefined, 138))
    roundBar(u, v, {go: '開獎', idle: '選號後按「買這張票」', busy: '開球中…'})
  }
}
export default ui
