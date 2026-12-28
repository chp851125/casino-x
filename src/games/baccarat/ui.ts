import {G} from '../../render/theme'
import {hand, tag} from '../../ui/cards'
import {betZone, felt, once, progress, roundBar, type GameUI} from '../../ui/stage'
import type {RoundState} from '../round'
import {bacPay, CARD_MS, points, revealMs, winner, type Coup} from './rules'

const ui: GameUI<RoundState<Coup>> = {
  draw(u, v) {
    const {p} = u
    felt(u, '#14523c')
    const r = v.result
    const at = r ? progress(u, v, revealMs(r)) * revealMs(r) : 0
    // 順序：閒、莊、閒、莊、閒補、莊補
    const count = v.phase === 'reveal' ? Math.floor((at - 200) / CARD_MS) + 1 : 9
    const order = r ? (['player', 'banker', 'player', 'banker', ...(r.player[2] ? ['player'] : []), ...(r.banker[2] ? ['banker'] : [])] as ('player' | 'banker')[]).slice(0, Math.max(0, count)) : []
    const cards = {player: r?.player.slice(0, order.filter(x => x === 'player').length) ?? [], banker: r?.banker.slice(0, order.filter(x => x === 'banker').length) ?? []}
    const done = !!r && order.length === r.player.length + r.banker.length && (v.phase === 'bet' || at > 200 + order.length * CARD_MS)
    const w = r && done ? winner(r) : null
    for (const [side, cx, name, color] of [['player', 255, '閒', '#3a78d0'], ['banker', 705, '莊', '#d03a48']] as const) {
      p.glow(cx, 130, 220, color, w === side ? 0.75 : 0.25)
      p.rr(cx - 205, 24, 410, 190, 14, 'rgba(0,0,0,.22)', 0)
      p.box(cx - 205, 24, 410, 190, 14, w === side ? G.goldHi : '#e8d8b055', w === side ? 3 : 1.4)
      p.title(name, cx - 164, 84, 62, w === side ? G.win : color)
      hand(u, `${v.n}${side}`, cards[side], cx + 34, 106, 1.7, {gap: 86, from: [480, 20]})
      if (cards[side].length) p.num(points(cards[side]), cx - 164, 158, 48)
    }
    if (w) {
      tag(u, w === 'tie' ? '和局' : w === 'player' ? '閒贏' : '莊贏', 480, 198, G.win, 26)
      if (v.phase === 'reveal') once(u, 'bell', v.n, () => u.sfx('bell'))
    }
    const win = (key: string) => done && v.phase === 'reveal' && bacPay(key, r!) > 1
    betZone(u, v, 'pp', 30, 232, 150, 88, {label: '閒對', sub: '11 : 1', size: 24, color: '#244a8ecc', win: win('pp'), chips: [150, 292]})
    betZone(u, v, 'player', 30, 328, 320, 108, {label: '閒', sub: '1 : 1', size: 40, color: '#2f62b8cc', win: win('player'), chips: [270, 384]})
    betZone(u, v, 'tie', 190, 232, 580, 88, {label: '和', sub: '8 : 1', size: 32, color: '#1f7a4acc', win: win('tie'), chips: [650, 272]})
    betZone(u, v, 'banker', 610, 328, 320, 108, {label: '莊', sub: '0.95 : 1', size: 40, color: '#b02a38cc', win: win('banker'), chips: [850, 384]})
    betZone(u, v, 'bp', 780, 232, 150, 88, {label: '莊對', sub: '11 : 1', size: 24, color: '#8e2432cc', win: win('bp'), chips: [900, 292]})
    // 珠盤路
    p.rr(362, 328, 236, 108, 8, 'rgba(250,240,215,.92)', 1)
    p.text('路單', 480, 342, 12, '#6a4a2a')
    v.hist.forEach((h: string, i) => {
      const x = 380 + Math.floor(i / 3) * 40
      const y = 364 + (i % 3) * 27
      p.el(x, y, 12, 12, h === 'player' ? '#3a78d0' : h === 'banker' ? '#d03a48' : '#2f9a5a', 0.8)
      p.title(h === 'player' ? '閒' : h === 'banker' ? '莊' : '和', x, y + 1, 13, '#ffffff')
    })
    p.text('8 副牌　莊贏抽 5%　開和時莊、閒退回', 480, 458, 14, '#ffe9b099')
    roundBar(u, v, {go: '發牌', busy: done ? '結算' : '發牌中…'})
  }
}
export default ui
