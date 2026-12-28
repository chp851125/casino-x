import {fmt} from '../../core/money'
import {G} from '../../render/theme'
import {tag} from '../../ui/cards'
import {rollingDice} from '../../ui/dice'
import {betChips, betZone, felt, once, progress, roundBar, type GameUI} from '../../ui/stage'
import type {RoundState} from '../round'
import {locked, ROLL_MS, type CrapsState} from './rules'

const NAMES: Record<number, string> = {4: '4', 5: '5', 6: '6', 8: '8', 9: '9', 10: '10'}
const PLACE: Record<number, string> = {4: '9 : 5', 5: '7 : 5', 6: '7 : 6', 8: '7 : 6', 9: '7 : 5', 10: '9 : 5'}

const ui: GameUI<CrapsState> = {
  draw(u, s) {
    const {p} = u
    const v = s as unknown as RoundState
    felt(u, '#17503a')
    const k = progress(u, v, ROLL_MS)
    const known = !!s.dice && k >= 0.68
    const rolling = s.phase === 'reveal'
    // 骰子
    p.rr(18, 16, 284, 120, 12, '#0f3a28', 1.6)
    p.box(18, 16, 284, 120, 12, '#d9a94a88', 1.5)
    rollingDice(u, s.dice ?? [3, 4], 160, 78, s.dice ? k : 1, {size: 62, gap: 88})
    if (s.dice && known) p.num(s.dice[0] + s.dice[1], 278, 116, 24)
    if (rolling) once(u, 'land', known ? s.n : -s.n, () => known && u.sfx('chip'))
    // 新手提示
    const on = s.point !== null
    p.rr(312, 16, 630, 58, 10, 'rgba(8,20,14,.6)', 0)
    p.el(342, 45, 21, 21, on ? '#ffffff' : '#22202a', 2)
    p.text(on ? 'ON' : 'OFF', 342, 46, 14, on ? '#22202a' : '#ffffff')
    p.title(on ? `點是 ${s.point}：先擲到 ${s.point}，Pass 贏；先擲到 7，Pass 輸` : '第一擲：7、11 是 Pass 贏；2、3、12 是 Pass 輸', 374, 37, 18, G.goldHi, 'left')
    p.text(on ? '現在可以押 Come、數字或一擲定勝負的注' : '不知道押哪裡？先押下面的「Pass 過關」', 374, 60, 13, '#cfe8d8', 'left')
    s.hist.forEach((n, i) => {
      p.rr(312 + i * 45, 84, 41, 30, 6, n === 7 ? '#a82a38' : '#0f3a28', 0)
      p.num(n, 332.5 + i * 45, 100, 18, '#ffffff')
    })
    if (!s.hist.length) p.text('擲骰紀錄會出現在這裡', 320, 100, 13, '#cfe8d8', 'left')

    const open = (key: string) => ((key === 'pass' || key === 'dont') === !on || !['pass', 'dont', 'come', 'dcome'].includes(key))
    const win = (key: string) => !rolling && u.now - (u.mem.at ?? 0) < 2500 && s.hits.some(h => h.key === key && h.back > h.amt)
    const zone = (key: string, x: number, y: number, w: number, h: number, o: object) => {
      const ok = open(key)
      // 不能押的區域仍顯示檯面上的注
      const at = {...v, bets: v.bets.filter((b: any) => b.at === null)} as RoundState
      p.alpha(ok ? 1 : 0.55, () => betZone(u, ok ? at : {...at, phase: 'reveal'}, key, x, y, w, h, {win: win(key), ...o}))
    }
    once(u, 'settle', `${s.n}/${s.phase}`, () => !rolling && (u.mem.at = u.now))

    // 押數字
    ;[4, 5, 6, 8, 9, 10].forEach((n, i) => {
      const x = 18 + i * 103
      zone(`p${n}`, x, 146, 98, 118, {color: s.point === n ? '#8a6a1acc' : '#1f6a4acc', chips: [x + 49, 228]})
      p.title(NAMES[n], x + 30, 176, 36, '#ffffff')
      p.text(PLACE[n], x + 72, 176, 13, '#ffe9b0')
      if (s.point === n) {
        p.el(x + 82, 156, 13, 13, '#ffffff', 1.6)
        p.text('ON', x + 82, 156.5, 10, '#22202a')
      }
      const come = s.bets.filter(b => b.at === n)
      if (come.length) {
        betChips(u, come, x + 49, 200, 0.62)
        p.text(come.some(b => b.key === 'dcome') ? 'Come／Don\'t' : 'Come', x + 49, 257, 10, '#cfe8d8')
      }
    })
    zone('come', 18, 270, 304, 58, {color: '#245a8acc', chips: [270, 290]})
    p.title('Come', 78, 292, 24, '#ffffff')
    p.text('有點之後的 Pass', 86, 314, 12, '#cfe8d8')
    zone('dcome', 328, 270, 303, 58, {color: '#5a2a4acc', chips: [580, 290]})
    p.title('Don\'t Come', 412, 292, 22, '#ffffff')
    p.text('有點之後的 Don\'t Pass', 412, 314, 12, '#cfe8d8')
    zone('field', 18, 334, 613, 58, {color: '#8a6a1acc', chips: [560, 354]})
    p.title('Field', 60, 364, 24, '#ffffff')
    p.text('3・4・9・10・11 賠 1 : 1　　2 賠 2 : 1　　12 賠 3 : 1', 285, 364, 15, '#ffe9b0')
    zone('pass', 18, 398, 400, 76, {color: '#1f8a4acc', chips: [350, 430]})
    p.title('Pass 過關', 122, 424, 30, '#ffffff')
    p.text('1 : 1　新手推薦', 122, 454, 14, '#ffe9b0')
    zone('dont', 424, 398, 207, 76, {color: '#a03038cc', chips: [527, 446]})
    p.title('Don\'t Pass', 436, 416, 20, '#ffffff', 'left')
    p.text('1 : 1　12 點退回', 544, 417, 12, '#ffe9b0', 'left')
    // 右側：雙骰同點與一擲定勝負
    p.title('雙骰同點', 788, 134, 16)
    ;([[4, '7 : 1'], [6, '9 : 1'], [8, '9 : 1'], [10, '7 : 1']] as const).forEach(([n, t], i) => {
      const x = 642 + (i % 2) * 152
      const y = 146 + Math.floor(i / 2) * 86
      zone(`h${n}`, x, y, 146, 80, {color: '#2a3a6acc', chips: [x + 112, y + 34]})
      p.die(x + 28, y + 28, n / 2, 32)
      p.die(x + 64, y + 28, n / 2, 32)
      p.text(`硬 ${n}　${t}`, x + 50, y + 64, 13, '#ffe9b0')
    })
    p.title('一擲定勝負', 788, 330, 16)
    ;([['any7', '任意 7', '4 : 1'], ['craps', 'Craps 2・3・12', '7 : 1'], ['yo', '11 點', '15 : 1']] as const).forEach(([key, t, o], i) => {
      const y = 342 + i * 45
      zone(key, 642, y, 298, 41, {color: '#6a2a2acc', chips: [890, y + 14]})
      p.title(t, 656, y + 21, 17, '#ffffff', 'left')
      p.text(o, 806, y + 21, 14, '#ffe9b0')
    })
    const mine = s.hits.filter(h => h.slot === u.me)
    if (!rolling && mine.length && u.now - (u.mem.at ?? 0) < 3000) {
      const net = mine.reduce((a, h) => a + h.back - h.amt, 0)
      tag(u, net > 0 ? `贏 ${fmt(net)}` : net < 0 ? `輸 ${fmt(-net)}` : '平手退回', 160, 28, net > 0 ? G.win : net < 0 ? G.lose : G.cream, 18)
    }
    const stuck = s.bets.some(b => b.slot === u.me && locked(b))
    roundBar(u, v, {go: '擲骰', idle: '選好金額，點注區下注', busy: known ? `${s.dice![0] + s.dice![1]} 點！` : '擲骰中…'})
    if (stuck && !rolling) p.text('已走線的注要等分出勝負', 330, 527, 11, '#cdb48a', 'left')
  }
}
export default ui
