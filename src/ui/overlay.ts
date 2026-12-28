import {HOT, NORMAL_DAYS} from '../config/balance'
import {MAX_PLAYERS} from '../config/app'
import {sound} from '../audio/sound'
import type {Mode, Report, Shared} from '../core/casino'
import {fmt, signed} from '../core/money'
import {PLAYER_COLORS} from '../render/theme'
import type {ItemId} from '../config/items'
import {h} from './dom'
import {shopView} from './shop'
import {StatsView} from './stats'

export interface OverlayActions {
  onStart(mode: Mode): void
  onReady(): void
  onBuy(id: ItemId, pay: 'tickets' | 'chips'): void
}
/** 結算每一行出現的間隔（毫秒） */
const LINE_MS = 650

/** 營業時間以外的全螢幕畫面：選模式、黑屏結算、結束統計。 */
export class Overlay {
  readonly root = h('div', {id: 'overlay', hidden: true})
  private shown = ''
  private readyBtn: HTMLButtonElement | null = null
  /** 誰準備好、誰還沒；結算與商店畫面都看得到 */
  private crew = h('div', {class: 'crew', role: 'status'})
  /** 結算看完後自己切到商店，不必等別人 */
  private inShop = false
  private goods = ''
  private last: Shared | null = null
  private shop = h('div')

  constructor(private actions: OverlayActions) {}

  hide() {
    this.root.hidden = true
    this.shown = ''
    this.inShop = false
    this.goods = ''
  }

  update(s: Shared, me: number, name: (slot: number) => string) {
    this.last = s
    if (s.phase === 'day') return this.hide()
    this.root.hidden = false
    const key = `${s.phase}-${s.day}-${me}-${this.inShop}${s.phase === 'lobby' ? s.players.map(p => `-${p.slot}${p.on}${p.name}`).join('') : ''}`
    if (this.shown !== key) {
      this.shown = key
      this.readyBtn = null
      this.root.className = s.phase === 'lobby' ? '' : 'dark'
      if (s.phase === 'lobby') this.root.replaceChildren(this.lobby(s, me === 0, name))
      else if (this.inShop) this.root.replaceChildren(h('div', {class: 'night'}, this.shop, this.next()))
      else this.root.replaceChildren(this.report(s, me, name))
    }
    // 有人買東西才重畫，捲動位置與焦點不會一直跳
    const goods = JSON.stringify([s.tickets, s.wallet, s.bag])
    if (this.inShop && goods !== this.goods) {
      this.goods = goods
      this.shop.replaceChildren(shopView(s, this.actions.onBuy))
    }
    const online = s.players.filter(p => p.on)
    if (this.readyBtn) {
      const mine = s.ready.includes(me)
      this.readyBtn.textContent = mine ? '取消準備' : '準備好了，進下一天'
    }
    this.crew.hidden = s.players.length < 2
    this.crew.replaceChildren(
      h('b', {}, `已準備 ${s.ready.length}／${online.length}`),
      ...s.players.map(p => {
        const ok = s.ready.includes(p.slot)
        return h('span', {class: !p.on ? 'off' : ok ? 'ok' : ''}, h('b', {style: `color:${PLAYER_COLORS[p.slot]}`}, name(p.slot)), !p.on ? '斷線，不用等' : ok ? '✓ 準備好了' : '還沒準備')
      })
    )
  }

  private modeButtons() {
    return h(
      'div',
      {class: 'modes'},
      h('button', {type: 'button', class: 'primary', onClick: () => this.actions.onStart('normal')}, h('b', {}, '一般模式'), h('span', {}, `每天 5 分鐘，撐過 ${NORMAL_DAYS} 天過關`)),
      h('button', {type: 'button', onClick: () => this.actions.onStart('endless')}, h('b', {}, '無限模式'), h('span', {}, '不限時，全員按結束才結算，看能撐幾天'))
    )
  }

  private lobby(s: Shared, isHost: boolean, name: (slot: number) => string) {
    const here = s.players.filter(p => p.on)
    return h(
      'div',
      {class: 'card lobby'},
      h('h2', {}, isHost ? '選擇模式，開始營業' : '等房主選模式'),
      h('p', {}, '大家共用一個錢包，一起賭、一起輸。每天收工時錢包要達到目標金額，沒達到就結束；達標不會扣錢。'),
      h('p', {}, `目標每天大約成長三成五，只押一倍很難跟上。淨贏達下注 ${HOT.odds} 倍以上，會再加碼 ${HOT.rate * 100}%。`),
      h('p', {class: 'here'}, `已到 ${here.length}／${MAX_PLAYERS} 人：`, ...here.map(p => h('b', {style: `color:${PLAYER_COLORS[p.slot]}`}, name(p.slot)))),
      isHost ? this.modeButtons() : h('p', {class: 'hint'}, '房主選好後就會開始第 1 天。'),
      h('p', {class: 'hint'}, isHost ? '請等朋友到齊再開始，開始後就不能再加入了。' : '')
    )
  }

  /** 黑屏結算：一行一行淡入。 */
  private report(s: Shared, me: number, name: (slot: number) => string) {
    const r = s.report as Report
    const ended = s.phase !== 'night'
    const lines: Node[] = [
      h('h2', {}, `第 ${r.day} 天結算`),
      ...r.rows.map(q =>
        h('div', {class: 'line'}, h('b', {style: `color:${PLAYER_COLORS[q.slot]}`}, q.name || name(q.slot)), h('span', {class: 'win'}, `贏 ${fmt(q.won)}`), h('span', {class: 'lose'}, `輸 ${fmt(q.lost)}`), money(q.won - q.lost))
      ),
      h('div', {class: 'line total'}, h('b', {}, '全隊淨額'), money(r.net)),
      h('div', {class: 'line'}, h('b', {}, '收工時錢包'), h('strong', {}, fmt(r.before))),
      h('div', {class: 'line'}, h('b', {}, '目標金額'), h('strong', {}, fmt(r.goal))),
      h('div', {class: `verdict ${r.met ? 'win' : 'lose'}`}, r.met ? '達標！' : `還差 ${fmt(r.goal - r.before)}，沒有達標…`),
      ...(r.met ? [h('div', {class: 'line'}, h('b', {}, '獲得票券'), h('strong', {}, `${r.tickets} 張`))] : [])
    ]
    if (ended) lines.push(this.ending(s, me))
    else
      lines.push(h('div', {class: 'foot'}, this.crew, h('button', {type: 'button', class: 'primary big', onClick: () => {
        this.inShop = true
        this.update(this.last!, me, name)
      }}, '前往商店')))
    lines.forEach((el, i) => ((el as HTMLElement).style.animationDelay = `${300 + i * LINE_MS}ms`))
    setTimeout(() => sound.play(r.met ? 'bigwin' : 'boom'), 300 + lines.findIndex(l => (l as HTMLElement).classList.contains('verdict')) * LINE_MS)
    // 每個人的輸贏唸完後，旁邊才出現統計
    const stats = new StatsView(r, p => p.name || name(p.slot), ended ? 'total' : 'today').root
    stats.style.animationDelay = `${300 + (r.rows.length + 2) * LINE_MS}ms`
    return h('div', {class: 'closing'}, h('div', {class: 'report'}, ...lines), stats)
  }

  private next(): HTMLElement {
    this.readyBtn = h('button', {type: 'button', class: 'primary big', onClick: () => this.actions.onReady()})
    return h('div', {class: 'foot stick'}, this.crew, this.readyBtn)
  }

  private ending(s: Shared, me: number) {
    return h(
      'div',
      {class: 'foot'},
      h('h2', {class: s.phase === 'won' ? 'win' : 'lose'}, s.phase === 'won' ? `撐過 ${s.day} 天，恭喜過關！` : `遊戲結束，撐了 ${s.day} 天`),
      me === 0 ? h('div', {}, h('h3', {}, '同一間房再來一局'), this.modeButtons()) : h('p', {class: 'hint'}, '等房主決定要不要再來一局。')
    )
  }
}

const money = (n: number) => h('strong', {class: n > 0 ? 'win' : n < 0 ? 'lose' : ''}, signed(n))
