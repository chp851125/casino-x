import {G} from '../../render/theme'
import {betZone, felt, once, progress, roundBar, type GameUI} from '../../ui/stage'
import type {RoundState} from '../round'
import {DEAL_MS, winner, type Duel} from './rules'

const ui: GameUI<RoundState<Duel>> = {
  draw(u, v) {
    const {p} = u
    felt(u)
    const k = progress(u, v, DEAL_MS)
    const d = v.result
    const done = !!d && k > 0.78
    const w = d && done ? winner(d) : null
    p.glow(250, 160, 240, '#e0404a', w === 'dragon' ? 0.7 : 0.25)
    p.glow(710, 160, 240, '#4080e0', w === 'tiger' ? 0.7 : 0.25)
    p.title('龍', 118, 160, 120, w === 'dragon' ? G.win : '#e8707a')
    p.title('虎', 842, 160, 120, w === 'tiger' ? G.win : '#80a8f0')
    p.title('VS', 480, 160, 44)
    const cards = [[330, d?.dragon, 0.12], [630, d?.tiger, 0.48]] as const
    cards.forEach(([x, card, from], i) => {
      p.box(x - 58, 74, 116, 164, 10, '#ffe9b066', 2)
      if (!card) return
      const f = Math.min(1, Math.max(0, (k - from) / 0.22))
      if (v.phase === 'reveal') once(u, `c${i}`, f > 0.4 ? v.n : -v.n, () => f > 0.4 && u.sfx('card'))
      p.card(x, 156, card, 2.5, f)
    })
    if (w) p.bold(w === 'tie' ? '和局' : w === 'dragon' ? '龍贏' : '虎贏', 480, 218, 32, G.win, 6)
    const win = (key: string) => w === key && v.phase === 'reveal'
    betZone(u, v, 'dragon', 60, 270, 300, 150, {label: '龍', sub: '1 : 1', size: 46, color: '#a02632cc', win: win('dragon')})
    betZone(u, v, 'tie', 376, 270, 208, 150, {label: '和', sub: '11 : 1', size: 46, color: '#1f7a4acc', win: win('tie')})
    betZone(u, v, 'tiger', 600, 270, 300, 150, {label: '虎', sub: '1 : 1', size: 46, color: '#244a8ecc', win: win('tiger')})
    p.text('最近', 60, 453, 14, G.text, 'left')
    v.hist.forEach((h: string, i) => {
      p.el(116 + i * 34, 453, 14, 14, h === 'dragon' ? '#c22a32' : h === 'tiger' ? '#3a6fc4' : '#2f9a5a', 1)
      p.title(h === 'dragon' ? '龍' : h === 'tiger' ? '虎' : '和', 116 + i * 34, 454, 15, '#ffffff')
    })
    roundBar(u, v, {go: '發牌', busy: '翻牌中…'})
  }
}
export default ui
