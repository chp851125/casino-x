import {CRASH} from '../../config/odds/crash'
import {fmt, times} from '../../core/money'
import {G, PLAYER_COLORS} from '../../render/theme'
import {waiting} from '../../ui/cards'
import {mates} from '../../ui/mates'
import {betChips, button, felt, once, roundBar, type GameUI} from '../../ui/stage'
import type {Bet, RoundState} from '../round'
import {autoOf, multAt, type Flight} from './rules'

const X = 62
const Y = 24
const W = 700
const H = 330
const AUTOS = [1.2, 1.5, 2, 3, 5, 10, 25, 100]

const ui: GameUI<RoundState<Flight>> = {
  draw(u, v) {
    const {p} = u
    const m = u.mem
    felt(u, '#141a3c')
    const r = v.result
    const flying = v.phase === 'play' && !!r
    const boom = !flying && !!r
    const ms = r ? (flying ? Math.max(0, u.now - r.t0) : r.end! - r.t0) : 0
    const now = boom && !r!.bets.every(b => r!.cash[`${b.slot}/${b.key}`]) ? r!.crash! : multAt(ms)
    const exploded = boom && now >= r!.crash!

    // 夜空與座標
    p.rr(18, 14, 752, 356, 12, '#0c1230', 1.6)
    for (let i = 0; i < 46; i++) p.el(30 + ((i * 167) % 728), 24 + ((i * 89) % 330), 1 + (i % 3) * 0.5, 1 + (i % 3) * 0.5, `rgba(255,255,255,${0.25 + 0.3 * Math.abs(Math.sin(u.now / 900 + i))})`, 0)
    const span = Math.max(9000, ms * 1.12)
    const top = Math.max(2.2, now * 1.15)
    const px = (t: number) => X + (t / span) * W * 0.94
    const py = (x: number) => Y + H - ((x - 1) / (top - 1)) * H * 0.92
    const step = [0.2, 0.5, 1, 2, 5, 10, 25, 50, 100, 250].find(s => (top - 1) / s <= 6) ?? 500
    for (let x = 1; x <= top; x = Math.round((x + step) * 100) / 100) {
      if (py(x) < Y) break
      p.line([X, py(x), X + W, py(x)], '#ffffff18', 1)
      p.text(`×${x}`, X - 6, py(x), 12, '#9aa8d8', 'right')
    }
    if (r && ms > 0) {
      const pts: number[] = []
      for (let i = 0; i <= 60; i++) pts.push(px((ms * i) / 60), py(Math.exp(((ms * i) / 60) * CRASH.speed)))
      const color = exploded ? '#e8505a' : '#ffd060'
      p.c.save()
      p.c.beginPath()
      p.c.moveTo(X, py(1))
      for (let i = 0; i < pts.length; i += 2) p.c.lineTo(pts[i], pts[i + 1])
      p.c.lineTo(pts.at(-2)!, py(1))
      p.c.closePath()
      p.c.fillStyle = exploded ? 'rgba(232,80,90,.16)' : 'rgba(255,208,96,.16)'
      p.c.fill()
      p.c.restore()
      p.line(pts, color, 4)
      // 每個人收手的位置
      for (const [key, x] of Object.entries(r.cash)) {
        const slot = Number(key.split('/')[0])
        const t = Math.log(x) / CRASH.speed
        p.el(px(t), py(x), 7, 7, PLAYER_COLORS[slot], 1.4)
        p.bold(`×${x}`, px(t), py(x) + 18, 12, '#ffffff', 3)
      }
      const [ex, ey] = [pts.at(-2)!, pts.at(-1)!]
      if (exploded) {
        const q = Math.min(1, (u.now - r.end!) / 500)
        p.glow(ex, ey, 40 + q * 60, '#ff8040', 0.9 * (1 - q * 0.5))
        for (let i = 0; i < 12; i++) p.el(ex + Math.cos(i * 0.52) * q * 58, ey + Math.sin(i * 0.52) * q * 58, 7 * (1 - q) + 1.5, 7 * (1 - q) + 1.5, i % 2 ? '#ffb040' : '#e8505a', 0)
      } else {
        // 火箭
        p.at(ex, ey, () => {
          if (flying) p.poly([-20, -5, -34 - Math.random() * 12, 0, -20, 5], '#ff9030', 0)
          p.poly([-16, -7, -24, -15, -8, -8], '#c83040', 1.2)
          p.poly([-16, 7, -24, 15, -8, 8], '#c83040', 1.2)
          p.rr(-20, -8, 30, 16, 6, '#f4f0e4', 1.5)
          p.poly([9, -8, 25, 0, 9, 8], '#e04a54', 1.4)
          p.el(0, 0, 4.6, 4.6, '#58a8e8', 1.4)
        }, -Math.min(1.1, 0.25 + ms / 26000))
      }
    }
    if (r) {
      p.bold(`×${now.toFixed(2)}`, 390, 130, 84, exploded ? '#ff7078' : flying ? '#ffffff' : G.win, 10)
      if (boom) p.bold(exploded ? '爆炸了！' : `全員收手，本來會飛到 ×${r.crash!.toFixed(2)}`, 390, 196, 24, exploded ? '#ffb0a0' : G.cream, 6)
      if (flying) once(u, 'tick', Math.floor(Math.log2(now) * 4), () => u.sfx('tick'))
      once(u, 'end', `${v.n}/${boom}`, () => boom && u.sfx(exploded ? 'boom' : 'bell'))
    } else {
      p.title('爆　點', 390, 130, 64)
      p.text('倍率一直升，爆炸前收手', 390, 192, 18)
    }
    v.hist.slice(-12).forEach((x: number, i) => {
      p.rr(24 + i * 61, 376, 57, 24, 6, x >= 10 ? '#b8860b' : x >= 2 ? '#2f7a5a' : '#6a2a3a', 0)
      p.num(`×${x >= 100 ? Math.round(x) : x}`, 52.5 + i * 61, 389, 14, '#ffffff')
    })

    // 下方：下注或收手
    const mine = v.bets.filter(b => b.slot === u.me)
    if (v.phase === 'bet') {
      m.auto ??= 2
      const manual = mine.filter(b => b.key === 'main')
      const autos = mine.filter(b => b.key !== 'main')
      button(u, 24, 408, 232, 64, '', () => u.act({a: 'bet', k: 'main', n: u.amount}), {on: u.wallet > 0, primary: true})
      p.title('手動收手', manual.length ? 100 : 140, 432, 22, G.ink)
      p.text(`押 ${fmt(u.amount)}`, manual.length ? 100 : 140, 456, 13, G.ink)
      betChips(u, manual, 216, 432)
      button(u, 268, 408, 232, 64, '', () => u.act({a: 'bet', k: `a${m.auto}`, n: u.amount}), {on: u.wallet > 0, color: '#2f7a5a'})
      p.title(`自動 ×${m.auto} 收手`, autos.length ? 350 : 384, 432, 20, '#ffffff')
      p.text(autos.length ? autos.map(b => `×${autoOf(b.key)}`).join('、') + ' 已押' : `押 ${fmt(u.amount)}`, autos.length ? 350 : 384, 456, 13, '#dff4e4')
      betChips(u, autos, 470, 432)
      AUTOS.forEach((x, i) => button(u, 512 + (i % 4) * 65, 408 + Math.floor(i / 4) * 33, 60, 30, `×${x}`, () => (m.auto = x), {size: 15, color: m.auto === x ? '#2f7a5a' : ''}))
    } else {
      const live = flying ? mine.filter(b => !r!.cash[`${b.slot}/${b.key}`]) : []
      const stake = live.reduce((a, b) => a + b.amt, 0)
      const got = r ? mine.reduce((a, b) => a + times(b.amt, r.cash[`${b.slot}/${b.key}`] ?? 0), 0) : 0
      if (live.length) button(u, 150, 406, 480, 68, `收手　拿回 ${fmt(times(stake, now))}`, () => {
        u.act({a: 'cash'})
        u.sfx('coin')
      }, {primary: true, size: 28})
      else p.title(!mine.length ? '這局已經起飛，下一局再加入' : got ? `收手成功，拿回 ${fmt(got)}` : '來不及收手', 390, 440, 24, got ? G.win : G.cream)
    }
    if (v.phase === 'bet') mates(u, waiting(v), () => '已下注')
    else {
      const seats: Record<number, {stake: number; bets: Bet[]}> = {}
      for (const b of v.bets) {
        const q = (seats[b.slot] ??= {stake: 0, bets: []})
        q.stake += b.amt
        q.bets.push(b)
      }
      mates(u, seats, q => q.bets.map(b => (r!.cash[`${b.slot}/${b.key}`] ? `×${r!.cash[`${b.slot}/${b.key}`]} 收手` : flying ? '還在飛' : '爆掉')).join('、'))
    }
    roundBar(u, v.phase === 'play' ? {...v, phase: 'reveal'} : v, {go: '起飛', busy: flying ? '飛行中…' : '結算'})
  }
}
export default ui
