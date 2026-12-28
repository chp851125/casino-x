import {REDS, WHEEL_ORDER} from '../../config/odds/roulette'
import {TAU} from '../../render/pen'
import {drawRouletteWheel} from '../../render/tableArt'
import {betChips, betZone, easeOut, felt, inside, once, progress, roundBar, zone, type GameUI, type Stage} from '../../ui/stage'
import type {RoundState} from '../round'
import {COVER, INSIDE, SPIN_MS} from './rules'

const X = 388
const Y = 70
const CW = 42
const CH = 66
const colOf = (n: number) => Math.floor((n - 1) / 3)
const rowOf = (n: number) => 2 - ((n - 1) % 3)
const cx = (n: number) => (n ? X + colOf(n) * CW + CW / 2 : X - 22)
const cy = (n: number) => (n ? Y + rowOf(n) * CH + CH / 2 : Y + CH * 1.5)

/** 每個內圍注點在桌面上的位置 */
const SPOTS = INSIDE.map(set => {
  const key = `in:${set.join('-')}`
  const real = set.filter(Boolean)
  if (set.includes(0) && real.length) return {key, x: X, y: real.length === 3 ? Y + CH * 3 : real.reduce((a, n) => a + cy(n), 0) / real.length}
  const x = set.reduce((a, n) => a + cx(n), 0) / set.length
  return {key, x, y: set.length === 3 || set.length === 6 ? Y + CH * 3 : set.reduce((a, n) => a + cy(n), 0) / set.length}
})
const nearest = (x: number, y: number) => SPOTS.reduce((a, b) => (Math.hypot(b.x - x, b.y - y) < Math.hypot(a.x - x, a.y - y) ? b : a))

function wheel(u: Stage, v: RoundState<number>) {
  const k = progress(u, v, SPIN_MS)
  const spinning = v.phase === 'reveal'
  const r = 128
  const [x, y] = [172, 224]
  // 停下的時間固定，球才會剛好落在開出的號碼上
  const end = v.until ?? 0
  const rot = spinning ? ((end - u.now) / 1000) * -0.7 : 0
  drawRouletteWheel(u.p, x, y, r, rot)
  if (v.result === null) return k
  const at = rot + (WHEEL_ORDER.indexOf(v.result) / 37) * TAU
  const e = easeOut(Math.min(1, k * 1.12))
  const a = at - (1 - e) * TAU * 7
  const fall = Math.min(1, Math.max(0, (k - 0.55) / 0.33))
  const rr = r * (1.09 - 0.31 * easeOut(fall)) + (fall > 0 && fall < 1 ? Math.abs(Math.sin(fall * 14)) * 7 * (1 - fall) : 0)
  u.p.el(x + Math.cos(a) * rr, y + Math.sin(a) * rr, 7, 7, '#ffffff', 1.4)
  if (spinning) {
    once(u, 'spin', v.n, () => u.sfx('spin'))
    once(u, 'tick', Math.floor(e * 7 * 9), () => u.sfx('tick', 40))
  }
  return k
}

const color = (n: number) => (n === 0 ? '#1f9a5a' : REDS.includes(n) ? '#c22a32' : '#1d1a22')

const ui: GameUI<RoundState<number>> = {
  draw(u, v) {
    const {p} = u
    felt(u)
    const k = wheel(u, v)
    const shown = v.phase === 'bet' ? v.result : k > 0.94 ? v.result : null
    if (shown !== null) {
      p.rr(132, 386, 80, 54, 9, color(shown), 2)
      p.num(shown, 172, 414, 34, '#ffffff')
    }
    p.text('最近開出', 30, 460, 13, '#d8e8d0', 'left')
    v.hist.slice(-11).forEach((n: number, i) => {
      p.rr(94 + i * 26, 449, 23, 22, 4, color(n), 0.8)
      p.text(n, 105.5 + i * 26, 461, 12, '#ffffff')
    })
    // 外圍先畫，內圍的點擊範圍蓋在上面
    const hit = (key: string) => shown !== null && v.phase !== 'bet' && COVER[key].includes(shown)
    ;['c3', 'c2', 'c1'].forEach((key, i) => betZone(u, v, key, X + CW * 12, Y + i * CH, 52, CH, {label: '2:1', size: 15, win: hit(key), chips: [X + CW * 12 + 26, Y + i * CH + 42]}))
    ;[['d1', '第一打 1–12'], ['d2', '第二打 13–24'], ['d3', '第三打 25–36']].forEach(([key, label], i) =>
      betZone(u, v, key, X + i * CW * 4, Y + CH * 3 + 10, CW * 4, 48, {label, size: 16, win: hit(key), chips: [X + i * CW * 4 + CW * 3.4, Y + CH * 3 + 36]})
    )
    ;[['low', '小 1–18', ''], ['even', '雙', ''], ['red', '紅', '#c22a32'], ['black', '黑', '#1d1a22'], ['odd', '單', ''], ['high', '大 19–36', '']].forEach(([key, label, c], i) =>
      betZone(u, v, key, X + i * CW * 2, Y + CH * 3 + 62, CW * 2, 60, {label, size: 17, win: hit(key), ...(c ? {color: c} : {}), chips: [X + i * CW * 2 + CW, Y + CH * 3 + 104]})
    )
    p.title('歐式輪盤', X + CW * 6, 42, 24)
    p.rr(X - 44, Y, 44, CH * 3, [22, 0, 0, 22], '#1f9a5a', 1)
    p.box(X - 44, Y, 44, CH * 3, 12, '#f6efdc', 1.4)
    p.num(0, X - 22, Y + CH * 1.5, 24, '#ffffff')
    for (let n = 1; n <= 36; n++) {
      const x = X + colOf(n) * CW
      const y = Y + rowOf(n) * CH
      p.rr(x, y, CW, CH, 0, color(n), 0)
      p.box(x, y, CW, CH, 0, '#f6efdc', 1.2)
      p.num(n, x + CW / 2, y + CH / 2, 19, '#ffffff')
    }
    const area = [X - 44, Y, CW * 12 + 44, CH * 3 + 9] as const
    let glow: number[] = []
    if (v.phase === 'bet') {
      zone(u, ...area, (x, y) => u.act({a: 'bet', k: nearest(x, y).key, n: u.amount}))
      if (inside(u.mouse, ...area)) glow = COVER[nearest(u.mouse.x, u.mouse.y).key]
    } else if (shown !== null && Math.floor(u.now / 200) % 2) glow = [shown]
    for (const n of glow) p.rr(n ? cx(n) - CW / 2 : X - 44, n ? cy(n) - CH / 2 : Y, n ? CW : 44, n ? CH : CH * 3, 0, 'rgba(255,240,150,.45)', 0)
    for (const s of SPOTS) {
      const bets = v.bets.filter(b => b.key === s.key)
      if (bets.length) betChips(u, bets, s.x, s.y, 0.95)
    }
    p.text(glow.length && v.phase === 'bet' ? `涵蓋 ${glow.length} 個號碼` : '點號碼、交界線或交叉點都能下注', X + CW * 6, 424, 14, '#ffe9b0')
    roundBar(u, v, {go: '轉動', busy: '球在轉動…'})
  }
}
export default ui
