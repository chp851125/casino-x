import {SICBO} from '../../config/odds/sicbo'
import {G} from '../../render/theme'
import {rollingDice} from '../../ui/dice'
import {betZone, felt, progress, roundBar, type GameUI} from '../../ui/stage'
import type {RoundState} from '../round'
import {isTriple, ROLL_MS, sicboPay, sum, type Dice} from './rules'

const ui: GameUI<RoundState<Dice>> = {
  draw(u, v) {
    const {p} = u
    felt(u)
    const k = progress(u, v, ROLL_MS)
    const d = v.result
    const known = !!d && k >= 0.68
    const win = (key: string) => known && v.phase === 'reveal' && sicboPay(key, d!) > 0
    const put = (key: string, x: number, y: number, w: number, h: number, label: string, sub: string, color?: string, size = 26, right = false) =>
      betZone(u, v, key, x, y, w, h, {label, sub, size, win: win(key), ...(color ? {color} : {}), ...(right ? {chips: [x + w - 28, y + h / 2] as [number, number]} : {})})

    put('small', 20, 18, 148, 122, '小', '4～10　1:1', '#1d3a7acc', 44)
    put('odd', 176, 18, 92, 122, '單', '1:1', undefined, 34)
    put('even', 692, 18, 92, 122, '雙', '1:1', undefined, 34)
    put('big', 792, 18, 148, 122, '大', '11～17　1:1', '#a82430cc', 44)
    // 骰盅
    p.el(480, 84, 196, 66, '#4a2414', 2)
    p.el(480, 80, 182, 57, '#2f7a5a', 1.4)
    if (d) rollingDice(u, d, 480, 78, k, {size: 52, gap: 74})
    else [1, 2, 3].forEach((n, i) => p.die(406 + i * 74, 78, n, 52))
    if (known) p.bold(`${sum(d!)} 點　${isTriple(d!) ? '圍骰' : `${sum(d!) >= 11 ? '大' : '小'}・${sum(d!) % 2 ? '單' : '雙'}`}`, 480, 133, 20, G.goldHi, 5)

    Object.entries(SICBO.total).forEach(([n, m], i) => put(`n${n}`, 20 + i * 65.8, 150, 64, 78, n, `${m - 1}:1`, undefined, 26))
    for (let n = 1; n <= 6; n++) {
      const x = 20 + (n - 1) * 153.4
      put(`s${n}`, x, 238, 150, 66, '', '', undefined, 20, true)
      p.die(x + 34, 271, n, 40)
      p.text('1、2、3:1', x + 88, 271, 12, '#ffe9b0')
      put(`d${n}`, x, 314, 150, 66, '', '', undefined, 20, true)
      p.die(x + 28, 347, n, 34)
      p.die(x + 66, 347, n, 34)
      p.text('11:1', x + 104, 334, 12, '#ffe9b0')
      const tx = 20 + (n - 1) * 122
      put(`t${n}`, tx, 390, 118, 82, '', '', '#3a1a4acc', 20)
      for (let i = 0; i < 3; i++) p.die(tx + 26 + i * 33, 412, n, 28)
      p.text('200:1', tx + 59, 434, 12, '#ffe9b0')
    }
    put('any', 752, 390, 188, 82, '任意圍骰', '32:1', '#3a1a4acc', 22)
    roundBar(u, v, {go: '搖骰', busy: known ? '開獎！' : '搖骰中…'})
  }
}
export default ui
