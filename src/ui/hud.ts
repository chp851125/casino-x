import {NORMAL_DAYS} from '../config/balance'
import {gameInfo} from '../config/games'
import {sound} from '../audio/sound'
import type {Shared} from '../core/casino'
import {fmt, signed} from '../core/money'
import {PLAYER_COLORS} from '../render/theme'
import {CHALLENGES} from '../config/challenges'
import type {ItemId} from '../config/items'
import {h} from './dom'
import {bagView} from './shop'
import {Pen, type Ctx2D} from '../render/pen'
import {drawEmote, EMOTES} from '../render/emotes'

export interface HudActions {
  onEnd(): void
  /** 只有房主有；沒給就不顯示暫停鈕 */
  onPause?(): void
  onUse(id: ItemId): void
  onLeave(): void
  onEmote(i: number): void
}

/** 八個表情按鈕，圖案和頭上的泡泡相同。 */
export function emoteBar(send: (i: number) => void) {
  return h('div', {class: 'emotes', role: 'group', 'aria-label': '表情'}, ...EMOTES.map((name, i) => {
    const icon = h('canvas', {width: 68, height: 68})
    const p = new Pen(icon.getContext('2d') as Ctx2D)
    p.c.lineJoin = p.c.lineCap = 'round'
    drawEmote(p, i, 34, 34, 1.9)
    return h('button', {type: 'button', title: `${name}（按 ${i + 1}）`, 'aria-label': name, onClick: (e: Event) => {
      send(i)
      ;(e.currentTarget as HTMLElement).blur()
    }}, icon, h('kbd', {}, String(i + 1)))
  }))
}

export function clockText(s: Shared, now: number): string {
  if (s.phase !== 'day') return '--:--'
  if (s.endsAt === null) return '不限時'
  const left = Math.max(0, Math.ceil((s.endsAt - now) / 1000))
  return `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`
}

/** 地圖上的固定資訊：錢包、隊友、即時紀錄、房號。 */
export class Hud {
  readonly root = h('div', {id: 'hud', hidden: true})
  private wallet = h('b', {class: 'wallet'})
  private info = h('div', {class: 'info'})
  private clock = h('b', {class: 'clock'})
  private end = h('button', {type: 'button', class: 'end'})
  private pause = h('button', {type: 'button', hidden: true, onClick: () => this.actions.onPause?.()}, '暫停')
  private players = h('div', {class: 'players'})
  private feed = h('ol', {class: 'feed'})
  private quests = h('div', {class: 'card quests'})
  private bag = h('div', {class: 'bag'})
  private mute = h('button', {type: 'button', onClick: () => {
    sound.toggle()
    this.paintMute()
  }})

  constructor(roomId: string, private actions: HudActions) {
    const copy = h('button', {type: 'button', title: '複製加入連結', onClick: async () => {
      try {
        await navigator.clipboard.writeText(`${location.origin}${location.pathname}#${roomId}`)
        copy.textContent = '已複製連結'
      } catch {
        copy.textContent = '複製失敗'
      }
      setTimeout(() => (copy.textContent = `房號 ${roomId}`), 1500)
    }}, `房號 ${roomId}`)
    this.paintMute()
    this.end.addEventListener('click', () => actions.onEnd())
    this.root.append(
      h('div', {class: 'card purse'}, h('i', {class: 'coin-icon'}), h('div', {}, h('small', {}, '共用錢包'), this.wallet), this.info, h('div', {class: 'timer'}, this.clock, this.end)),
      h('div', {class: 'corner'}, copy, this.mute, this.pause, h('button', {type: 'button', onClick: () => actions.onLeave()}, '離開')),
      h('div', {class: 'side'}, this.players, this.quests),
      this.bag,
      emoteBar(i => actions.onEmote(i)),
      h('div', {class: 'card log'}, h('h3', {}, '即時紀錄'), this.feed)
    )
  }

  private paintMute() {
    this.mute.textContent = sound.muted ? '音效：關' : '音效：開'
  }

  /** 每幀呼叫，只更新剩餘時間。 */
  tick(s: Shared, now: number) {
    const text = clockText(s, now)
    if (this.clock.textContent === text) return
    this.clock.textContent = text
    const left = s.endsAt === null ? Infinity : s.endsAt - now
    this.clock.classList.toggle('hurry', left < 31_000)
    if (s.phase === 'day' && left > 29_000 && left < 30_000) sound.play('bell', 5000)
    if (s.phase === 'day' && left < 10_000) sound.play('tick')
  }

  update(s: Shared, me: number, name: (slot: number) => string) {
    this.wallet.textContent = fmt(s.wallet)
    const open = s.phase === 'day'
    const online = s.players.filter(p => p.on).length
    this.info.replaceChildren(
      h('span', {}, s.day ? `第 ${s.day} 天${s.mode === 'normal' ? `／${NORMAL_DAYS}` : '・無限'}` : '尚未開始'),
      h('span', {class: s.wallet >= s.goal ? 'win' : ''}, `今天目標 ${fmt(s.goal)}`),
      h('span', {}, s.floor > 1 ? `已開放 1F～${s.floor}F` : '目前只開放 1F')
    )
    this.end.hidden = !open
    this.pause.hidden = !open || !this.actions.onPause
    this.end.textContent = `${s.ready.includes(me) ? '取消' : '結束今天'}${online > 1 ? ` ${s.ready.length}/${online}` : ''}`
    this.players.replaceChildren(
      ...s.players.map(p =>
        h('div', {class: `card${p.on ? '' : ' off'}`}, h('b', {style: `color:${PLAYER_COLORS[p.slot]}`}, name(p.slot)), h('small', {}, !p.on ? '斷線' : open && s.ready.includes(p.slot) ? '想結束今天' : s.seats[p.slot] ? `在玩${gameInfo(s.seats[p.slot]!).name}` : '在大廳'))
      )
    )
    this.quests.hidden = !open
    this.quests.replaceChildren(
      h('h3', {}, '今日挑戰', h('small', {}, `票券 ${s.tickets} 張`)),
      ...s.challenges.map(q => h('div', {class: q.done ? 'win' : ''}, h('span', {}, CHALLENGES.find(c => c.id === q.id)!.text), h('b', {}, q.done ? '完成' : `${Math.floor(q.have)}/${q.need}`)))
    )
    this.bag.replaceChildren(...(open ? bagView(s, this.actions.onUse) : []))
    this.feed.replaceChildren(
      ...s.log.slice(-7).map(e =>
        e.slot < 0
          ? h('li', {class: 'sys'}, e.text ?? '')
          : h('li', {},
              h('b', {style: `color:${PLAYER_COLORS[e.slot]}`}, name(e.slot)),
              ` ${gameInfo(e.game!).name} 押 ${fmt(e.stake!)}`,
              e.net === undefined ? h('i', {}, '　等開獎') : h('span', {class: e.net > 0 ? 'win' : e.net < 0 ? 'lose' : ''}, `　${e.net > 0 ? '贏' : e.net < 0 ? '輸' : '平手'} ${signed(e.net)}`),
              e.bonus ? h('i', {title: e.bonus}, `（${e.bonus}）`) : null)
      )
    )
  }
}
