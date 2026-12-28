import {gameInfo, type GameId} from '../config/games'
import {Pen, type Ctx2D} from '../render/pen'
import {G} from '../render/theme'
import {h} from './dom'

/** 遊戲畫面的外框；開著時蓋住地圖，隨時可以離開。 */
export class Panel {
  readonly root = h('div', {id: 'panel', hidden: true})
  game: GameId | null = null
  onClose: () => void = () => {}
  private title = h('h2')
  private canvas = h('canvas', {class: 'stage', width: 960, height: 540})

  constructor() {
    this.root.append(
      h('div', {class: 'card'}, h('header', {}, this.title, h('button', {type: 'button', onClick: () => this.close()}, '離開 Esc')), this.canvas)
    )
  }

  open(id: GameId) {
    this.game = id
    this.title.textContent = gameInfo(id).name
    this.root.hidden = false
    const p = new Pen(this.canvas.getContext('2d') as Ctx2D)
    p.rr(0, 0, 960, 540, 0, G.felt, 0)
    p.title('施工中', 480, 250, 64)
    p.text('這張桌子還沒開張，先去別桌看看吧', 480, 320, 20)
  }

  close() {
    if (!this.game) return
    this.game = null
    this.root.hidden = true
    this.onClose()
  }
}
