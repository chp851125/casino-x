import type {Report} from '../core/casino'
import {fmt, short, signed} from '../core/money'
import {netOf, type PlayerStats, type Point} from '../core/stats'
import {titlesOf} from '../core/titles'
import {gameInfo, type GameId} from '../config/games'
import {PLAYER_COLORS} from '../render/theme'
import {h} from './dom'

type View = 'rank' | 'line' | 'title' | 'table'
type Scope = 'today' | 'total'
const VIEWS: [View, string][] = [['rank', '輸贏排行'], ['line', '走勢圖'], ['title', '稱號'], ['table', '明細']]
const NS = 'http://www.w3.org/2000/svg'
const [W, H, L, R, T, B] = [640, 330, 58, 112, 14, 28]

const tone = (n: number) => (n > 0 ? 'win' : n < 0 ? 'lose' : '')
const brief = (n: number) => (n < 0 ? '−' : '') + short(Math.abs(n))
const minutes = (ms: number) => `${Math.floor(ms / 60_000)}:${String(Math.floor(ms / 1000) % 60).padStart(2, '0')}`

function svg(tag: string, props: Record<string, string | number>, ...children: (Node | string)[]) {
  const el = document.createElementNS(NS, tag)
  for (const [k, v] of Object.entries(props)) el.setAttribute(k, String(v))
  el.append(...children)
  return el
}

/** 取好讀的刻度，一定包含 0。 */
export function ticks(low: number, high: number, count = 5): number[] {
  const raw = (high - low || 1) / count
  const base = 10 ** Math.floor(Math.log10(raw))
  const step = Math.max(1, [1, 2, 5, 10].map(k => k * base).find(k => k >= raw)!)
  const out = []
  for (let i = Math.floor(low / step); i <= Math.ceil(high / step); i++) out.push(i * step)
  return out
}

/** 某個時間點的累計；還沒開始時是 0。 */
export const valueAt = (points: Point[], x: number) => points.findLast(p => p[0] <= x)?.[1] ?? 0

/** 結算旁邊的統計：今天／累計、四種看法切換。 */
export class StatsView {
  readonly root = h('section', {class: 'card stats'})
  private view: View = 'rank'
  private hidden = new Set<PlayerStats>()

  constructor(private r: Report, private label: (p: PlayerStats) => string, private scope: Scope = 'today') {
    this.paint()
  }

  private get people() {
    return this.r.stats.filter(p => p.on || p[this.scope].bets)
  }

  private name(p: PlayerStats) {
    return h('b', {class: 'who'}, h('i', {style: `background:${PLAYER_COLORS[p.slot]}`}), h('span', {}, this.label(p)))
  }

  private paint() {
    const tabs = <T extends string>(label: string, list: [T, string][], now: T, pick: (v: T) => void) =>
      h('div', {class: 'tabs', role: 'group', 'aria-label': label}, ...list.map(([id, text]) =>
        h('button', {type: 'button', 'aria-pressed': String(id === now), onClick: () => {
          pick(id)
          this.paint()
          ;[...this.root.querySelectorAll('button')].find(b => b.textContent === text)?.focus()
        }}, text)))
    this.root.replaceChildren(
      h('header', {},
        tabs('統計方式', VIEWS, this.view, v => (this.view = v)),
        tabs('期間', [['today', '今天'], ['total', '累計']], this.scope, v => (this.scope = v))),
      this[this.view]()
    )
  }

  /** 由賺最多排到賠最多，中線是 0。 */
  private rank() {
    const list = this.people.map(p => ({p, s: p[this.scope], net: netOf(p[this.scope])})).sort((a, b) => b.net - a.net)
    const low = Math.min(0, ...list.map(q => q.net))
    const span = Math.max(0, ...list.map(q => q.net)) - low || 1
    const zero = (-low / span) * 100
    return h('div', {class: 'rank'}, ...list.map(({p, s, net}, i) => {
      const note = i === 0 && net > 0 ? '賺最多' : i === list.length - 1 && net < 0 ? '賠最多' : ''
      const wide = (Math.abs(net) / span) * 100
      return h('div', {class: 'bar', title: `${this.label(p)}：贏 ${fmt(s.won)}、輸 ${fmt(s.lost)}、下了 ${s.bets} 注`},
        this.name(p), h('small', {}, note),
        h('div', {class: 'track'},
          h('i', {class: net < 0 ? 'neg' : 'pos', style: `left:${net < 0 ? zero - wide : zero}%;width:${wide}%;background:${PLAYER_COLORS[p.slot]}`}),
          h('u', {style: `left:${zero}%`})),
        h('strong', {class: tone(net)}, signed(net)),
        h('small', {class: 'sum'}, `贏 ${fmt(s.won)}　輸 ${fmt(s.lost)}`))
    }))
  }

  private title() {
    const list = this.people
    const got = titlesOf(list.map(p => p[this.scope]))
    return h('div', {class: 'titles'}, ...list.map((p, i) => h('div', {}, this.name(p), h('strong', {}, got[i].name), h('p', {}, h('b', {}, '原因'), got[i].why))))
  }

  private table() {
    const cell = (text: string, cls = '') => h('td', {class: cls}, text)
    return h('div', {class: 'scroll'}, h('table', {},
      h('tr', {}, ...['玩家', '贏', '輸', '淨額', '注數', '勝率', '單注最多贏', '單注最多輸', '最常玩'].map(t => h('th', {}, t))),
      ...this.people.map(p => {
        const s = p[this.scope]
        const top = Object.entries(s.games).sort((a, b) => b[1] - a[1])[0]
        return h('tr', {}, h('td', {}, this.name(p)), cell(fmt(s.won)), cell(fmt(s.lost)), cell(signed(netOf(s)), tone(netOf(s))), cell(String(s.bets)),
          cell(s.bets ? `${Math.round((s.wins / s.bets) * 100)}%` : '—'), cell(fmt(s.best)), cell(fmt(s.worst)), cell(top ? gameInfo(top[0] as GameId).name : '—'))
      })))
  }

  private line() {
    const today = this.scope === 'today'
    const people = this.people
    const shown = people.filter(p => !this.hidden.has(p))
    const end = today ? Math.max(1000, this.r.span) : this.r.day
    const series = shown.map(p => {
      const start: Point = today ? [0, 0] : [(p.days[0]?.[0] ?? this.r.day) - 1, 0]
      const points: Point[] = [start, ...(today ? p.trail : p.days)]
      return {p, points, last: points.at(-1)![1]}
    })
    const values = series.flatMap(s => s.points.map(q => q[1]))
    const ys = ticks(Math.min(0, ...values), Math.max(0, ...values))
    const [low, high] = [ys[0], ys.at(-1)! > ys[0] ? ys.at(-1)! : ys[0] + 1]
    const px = (x: number) => L + (Math.min(x, end) / end) * (W - L - R)
    const py = (y: number) => T + ((high - y) / (high - low)) * (H - T - B)

    const xs = today ? [0, 1, 2, 3, 4].map(i => (end * i) / 4) : ticks(0, end).filter(d => d <= end)
    const plot = svg('svg', {viewBox: `0 0 ${W} ${H}`, role: 'img', 'aria-label': `每個人的${today ? '今天' : '累計'}淨輸贏走勢，數字可看明細`},
      ...ys.map(y => svg('g', {}, svg('line', {x1: L, x2: W - R, y1: py(y), y2: py(y), class: y ? 'grid' : 'zero'}), svg('text', {x: L - 8, y: py(y) + 4, 'text-anchor': 'end'}, brief(y)))),
      ...xs.map(x => svg('text', {x: px(x), y: H - 7, 'text-anchor': 'middle'}, today ? minutes(x) : x ? `第 ${x} 天` : '開局')))
    for (const {p, points, last} of series) {
      // 今天的錢是一注一注跳的，所以畫階梯；跨天則直接連線
      const d = points.map(([x, y], i) => (i ? (today ? `H${px(x)}V${py(y)}` : `L${px(x)} ${py(y)}`) : `M${px(x)} ${py(y)}`)).join('') + (today ? `H${px(end)}` : '')
      const color = PLAYER_COLORS[p.slot]
      plot.append(svg('path', {d, class: 'halo'}), svg('path', {d, class: 'series', stroke: color}))
      const x = today ? px(end) : px(points.at(-1)![0])
      plot.append(svg('circle', {cx: x, cy: py(last), r: 4.5, fill: color, class: 'dot'}))
    }
    // 右側名字往下推開，不互相蓋住
    const tags = series.map(s => ({...s, y: py(s.last)})).sort((a, b) => a.y - b.y)
    tags.forEach((t, i) => (t.y = Math.max(t.y, i ? tags[i - 1].y + 17 : T + 4)))
    for (let i = tags.length - 1, floor = H - B; i >= 0; i--, floor -= 17) tags[i].y = Math.min(tags[i].y, floor)
    for (const t of tags) {
      const text = this.label(t.p)
      plot.append(
        svg('line', {x1: W - R + 6, x2: W - R + 16, y1: py(t.last), y2: t.y, stroke: PLAYER_COLORS[t.p.slot], 'stroke-width': 1.5}),
        svg('text', {x: W - R + 20, y: t.y + 4, class: 'tag'}, text.length > 6 ? text.slice(0, 5) + '…' : text))
    }

    const cross = svg('line', {y1: T, y2: H - B, class: 'cross', visibility: 'hidden'})
    plot.append(cross)
    const tip = h('div', {class: 'tip card', hidden: true})
    const stops = today ? [0, ...new Set(series.flatMap(s => s.points.map(q => q[0]))), end].sort((a, b) => a - b) : Array.from({length: end + 1}, (_, i) => i)
    const box = h('div', {class: 'plot'}, plot, tip)
    box.addEventListener('pointermove', e => {
      const r = plot.getBoundingClientRect()
      const at = (((e.clientX - r.left) / r.width) * W - L) / (W - L - R) * end
      const x = stops.reduce((a, b) => (Math.abs(b - at) < Math.abs(a - at) ? b : a))
      cross.setAttribute('x1', String(px(x)))
      cross.setAttribute('x2', String(px(x)))
      cross.setAttribute('visibility', 'visible')
      tip.hidden = !series.length
      tip.replaceChildren(h('small', {}, today ? `開店後 ${minutes(x)}` : x ? `第 ${x} 天收工` : '開局'),
        ...series.map(s => ({s, v: valueAt(s.points, x)})).sort((a, b) => b.v - a.v).map(({s, v}) => h('div', {}, this.name(s.p), h('strong', {}, signed(v)))))
      const left = (px(x) / W) * 100
      tip.style.left = left > 50 ? 'auto' : `calc(${left}% + 12px)`
      tip.style.right = left > 50 ? `calc(${100 - left}% + 12px)` : 'auto'
    })
    box.addEventListener('pointerleave', () => {
      tip.hidden = true
      cross.setAttribute('visibility', 'hidden')
    })
    return h('div', {},
      h('div', {class: 'legend', role: 'group', 'aria-label': '選擇要顯示的玩家'}, ...people.map((p, i) =>
        h('button', {type: 'button', 'aria-pressed': String(!this.hidden.has(p)), title: '點一下顯示或隱藏', onClick: () => {
          if (!this.hidden.delete(p)) this.hidden.add(p)
          this.paint()
          this.root.querySelectorAll<HTMLElement>('.legend button')[i]?.focus()
        }}, this.name(p)))),
      box)
  }
}
