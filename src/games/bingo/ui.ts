import {BINGO, BINGO_DRAW} from '../../config/odds/bingo'
import {fmt} from '../../core/money'
import type {Pen} from '../../render/pen'
import {G} from '../../render/theme'
import {mates} from '../../ui/mates'
import {button, felt, once, progress, roundBar, type GameUI} from '../../ui/stage'
import type {Bet, RoundState} from '../round'
import {BINGO_MS, bingoPay, CALL_MS, lines} from './rules'

const COLS = ['#d8404e', '#e0902a', '#3aa06a', '#3a78d0', '#8a50c8']

function card(p: Pen, nums: number[], drawn: Set<number>, x: number, y: number, s: number) {
  const w = 5 * s
  const list = [...drawn]
  const won = new Set(lines(nums, list).flat())
  p.rr(x - 5, y - s * 0.75 - 5, w + 10, w + s * 0.75 + 10, 7, '#fff6df', 1.5)
  for (let c = 0; c < 5; c++) {
    p.rr(x + c * s + 1, y - s * 0.75, s - 2, s * 0.68, 3, COLS[c], 0)
    p.title('BINGO'[c], x + c * s + s / 2, y - s * 0.4, s * 0.55, '#ffffff')
  }
  nums.forEach((n, i) => {
    const cx = x + (i % 5) * s + s / 2
    const cy = y + Math.floor(i / 5) * s + s / 2
    p.rr(cx - s / 2 + 1, cy - s / 2 + 1, s - 2, s - 2, 3, won.has(i) ? '#ffdc70' : '#ffffff', 0.7)
    if (n) p.num(n, cx, cy + 0.5, s * 0.52, '#3a2a28')
    else p.text('★', cx, cy, s * 0.7, '#e0a020')
    if (!n || drawn.has(n)) p.el(cx, cy, s * 0.4, s * 0.4, 'rgba(216,64,78,.5)', 0)
  })
}

const ui: GameUI<RoundState<number[]>> = {
  draw(u, v) {
    const {p} = u
    felt(u, '#4a2a5a')
    const shown = v.phase === 'reveal' ? Math.max(0, Math.min(BINGO_DRAW, Math.floor((progress(u, v, BINGO_MS) * BINGO_MS) / CALL_MS))) : BINGO_DRAW
    const drawn = v.phase === 'reveal' ? v.result!.slice(0, shown) : []
    if (v.phase === 'reveal') once(u, 'ball', `${v.n}/${shown}`, () => u.sfx('tick', 60))
    const set = new Set(drawn)
    const mine = v.bets.filter(b => b.slot === u.me)
    // 大球與開號板
    const now = drawn.at(-1)
    p.rr(18, 16, 176, 460, 10, 'rgba(12,6,20,.55)', 0)
    if (now) {
      const c = COLS[Math.floor((now - 1) / 15)]
      p.el(106, 78, 48, 48, c, 2)
      p.el(106, 78, 32, 32, '#ffffff', 0)
      p.text('BINGO'[Math.floor((now - 1) / 15)], 106, 60, 15, c)
      p.num(now, 106, 84, 32, '#22202a')
    } else p.title(v.phase === 'reveal' ? '開球！' : '買卡等開號', 106, 78, 22)
    for (let n = 1; n <= 75; n++) {
      const x = 38 + Math.floor((n - 1) / 15) * 34
      const y = 146 + ((n - 1) % 15) * 21.6
      const on = set.has(n)
      p.rr(x - 15, y - 9.5, 30, 19, 4, on ? COLS[Math.floor((n - 1) / 15)] : '#ffffff14', 0)
      p.text(n, x, y + 0.5, 13, on ? '#ffffff' : '#ffffff66')
    }
    // 我的卡：一張放大，多張排兩列
    const s = mine.length <= 1 ? 58 : 34
    mine.forEach((b, i) => {
      const x = mine.length === 1 ? 246 : 222 + (i % 2) * 192
      const y = mine.length === 1 ? 82 : mine.length === 2 ? 150 : 48 + Math.floor(i / 2) * 226
      card(p, b.data, set, x, y, s)
      const n = lines(b.data, drawn).length
      if (n) p.bold(`${n} 線 ×${bingoPay(n)}`, x + s * 2.5, y + s * 2.5, mine.length === 1 ? 40 : 25, G.win, 7)
      if (v.phase === 'reveal') once(u, `line${i}`, `${v.n}/${n}`, () => n && u.sfx('bell'))
    })
    if (!mine.length) {
      p.title('賓　果', 392, 150, 64)
      p.text('按右邊「買一張卡」，最多四張', 392, 222, 18, '#ffe9b0')
      const last = v.last[u.me]
      if (last) p.text(`上一局買了 ${last.length} 張`, 392, 256, 15)
    }
    // 右側：買卡與賠率
    const x = 616
    button(u, x, 20, 156, 56, '買一張卡', () => u.act({a: 'bet', k: 'card', n: u.amount}), {on: v.phase === 'bet' && mine.length < 4 && u.wallet > 0, primary: true, size: 21})
    p.text(`每張 ${fmt(u.amount)}　${mine.length} / 4`, x + 78, 90, 13)
    p.rr(x, 108, 156, 196, 9, 'rgba(12,6,20,.55)', 0)
    const best = Math.max(0, ...mine.map(b => lines(b.data, drawn).length))
    BINGO.slice(1).map((m, i) => [m, i + 1]).reverse().forEach(([m, n], i) => {
      const y = 130 + i * 38
      if (best && Math.min(best, 5) === n) p.rr(x + 6, y - 16, 144, 32, 6, '#c8862a', 0)
      p.text(`${n} 條線${n === 5 ? '↑' : ''}`, x + 14, y, 16, G.cream, 'left')
      p.num(`×${m}`, x + 144, y, 19, G.goldHi, 'right')
    })
    const seats: Record<number, {stake: number; bets: Bet[]}> = {}
    for (const b of v.bets) {
      const q = (seats[b.slot] ??= {stake: 0, bets: []})
      q.stake += b.amt
      q.bets.push(b)
    }
    mates(u, seats, q => {
      const n = Math.max(...q.bets.map(b => lines(b.data, drawn).length))
      return v.phase === 'reveal' ? (n ? `最多 ${n} 條線` : '還沒連線') : `買了 ${q.bets.length} 張`
    }, (q, mx, y) => q.bets.forEach((b, i) => {
      const ox = mx + (i - (q.bets.length - 1) / 2) * 34 - 13
      b.data.forEach((n: number, k: number) => p.rr(ox + (k % 5) * 5.4, y - 13 + Math.floor(k / 5) * 5.4, 4.8, 4.8, 1, !n || set.has(n) ? '#f0bc3c' : '#ffffff40', 0))
    }))
    roundBar(u, v, {go: '開號', idle: '先買卡，再按開號', busy: `開號中 ${shown} / ${BINGO_DRAW}`})
  }
}
export default ui
