import {gameInfo} from '../config/games'
import {sound} from '../audio/sound'
import type {Shared} from '../core/casino'
import {fmt, signed} from '../core/money'
import {PLAYER_COLORS} from '../render/theme'
import {h} from './dom'

export interface HudActions {
  onLeave(): void
}

/** 地圖上的固定資訊：錢包、隊友、即時紀錄、房號。 */
export class Hud {
  readonly root = h('div', {id: 'hud', hidden: true})
  private wallet = h('b', {class: 'wallet'})
  private info = h('div', {class: 'info'})
  private players = h('div', {class: 'players'})
  private feed = h('ol', {class: 'feed'})
  private mute = h('button', {type: 'button', onClick: () => {
    sound.toggle()
    this.paintMute()
  }})

  constructor(roomId: string, actions: HudActions) {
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
    this.root.append(
      h('div', {class: 'card purse'}, h('i', {class: 'coin-icon'}), h('div', {}, h('small', {}, '共用錢包'), this.wallet), this.info),
      h('div', {class: 'corner'}, copy, this.mute, h('button', {type: 'button', onClick: () => actions.onLeave()}, '離開')),
      this.players,
      h('div', {class: 'card log'}, h('h3', {}, '即時紀錄'), this.feed)
    )
  }

  private paintMute() {
    this.mute.textContent = sound.muted ? '音效：關' : '音效：開'
  }

  update(s: Shared, name: (slot: number) => string) {
    this.wallet.textContent = fmt(s.wallet)
    this.info.replaceChildren(h('span', {}, `最低下注 ${fmt(s.minBet)}`))
    this.players.replaceChildren(
      ...s.players.map(p =>
        h('div', {class: `card${p.on ? '' : ' off'}`}, h('b', {style: `color:${PLAYER_COLORS[p.slot]}`}, name(p.slot)), h('small', {}, !p.on ? '斷線' : s.seats[p.slot] ? `在玩${gameInfo(s.seats[p.slot]!).name}` : '在大廳'))
      )
    )
    this.feed.replaceChildren(
      ...s.log.slice(-7).map(e =>
        e.slot < 0
          ? h('li', {class: 'sys'}, e.text ?? '')
          : h('li', {},
              h('b', {style: `color:${PLAYER_COLORS[e.slot]}`}, name(e.slot)),
              ` ${gameInfo(e.game!).name} 押 ${fmt(e.stake!)}`,
              e.net === undefined ? h('i', {}, '　等開獎') : h('span', {class: e.net > 0 ? 'win' : e.net < 0 ? 'lose' : ''}, `　${e.net > 0 ? '贏' : e.net < 0 ? '輸' : '平手'} ${signed(e.net)}`))
      )
    )
  }
}
