import './ui/style.css'
import {FLOORS, limitOf} from './config/balance'
import {gameInfo} from './config/games'
import type {Shared} from './core/casino'
import {floorTop, spawnPoint} from './core/map'
import {fmt, range, signed} from './core/money'
import {Client} from './game/client'
import {CLOSE_TEXT} from './net/session'
import {connectTrystero} from './net/trysteroTransport'
import {WorldScene} from './render/worldScene'
import {G, PLAYER_NAMES} from './render/theme'
import {EMOTE_MS, emoteBubble, EMOTES} from './render/emotes'
import {sound} from './audio/sound'
import {Confirm} from './ui/confirm'
import {h} from './ui/dom'
import {UIS} from './ui/games'
import {clockText, Hud} from './ui/hud'
import {Menu} from './ui/menu'
import {Overlay} from './ui/overlay'
import {Panel} from './ui/panel'

const app = document.querySelector<HTMLElement>('#app')!
const canvas = h('canvas', {id: 'world'})
const prompt = h('div', {id: 'prompt', class: 'card', hidden: true})
const toasts = h('div', {id: 'toasts', role: 'status'})
const world = new WorldScene(canvas)
const panel = new Panel()
const asking = new Confirm()
const overlay = new Overlay({onStart: mode => client?.start(mode), onReady: () => client?.ready(), onBuy: (id, pay) => {
  sound.play('coin')
  client?.buy(id, pay)
}})
/** 房主暫停時蓋住整個畫面，只有房主能按繼續 */
const resume = h('button', {type: 'button', class: 'primary', onClick: () => client?.pause()}, '繼續遊戲')
const waitHost = h('p', {}, '等房主按繼續。')
const pauseView = h('div', {id: 'pause', hidden: true}, h('div', {class: 'card'}, h('h2', {}, '遊戲暫停'), h('p', {class: 'hint'}, '時間、開獎與下注都先停住。'), waitHost,
  h('div', {class: 'buttons'}, resume, h('button', {type: 'button', onClick: () => confirmLeave('menu')}, '離開房間'))))
let client: Client | null = null
let hosting = false
let hud: Hud | null = null
/** 看過的最後一筆輸贏，用來決定哪些要冒浮字 */
let seenLog = -1
let sentAt = 0
/** 目前是第幾天，用來判斷換日 */
let day = 0
let sent = {x: 0, y: 0}

function toast(text: string) {
  while (toasts.children.length > 2) toasts.firstChild!.remove()
  const el = h('div', {class: 'card'}, text)
  toasts.append(el)
  setTimeout(() => el.remove(), 2800)
}

/** 每個分頁是一位玩家；重新整理後靠它坐回原位。 */
function clientId() {
  try {
    const id = sessionStorage.getItem('cx-client') ?? crypto.randomUUID()
    sessionStorage.setItem('cx-client', id)
    return id
  } catch {
    return crypto.randomUUID()
  }
}

const nameOf = (slot: number) => client?.shared?.players.find(p => p.slot === slot)?.name || `玩家${PLAYER_NAMES[slot]}`

const menu = new Menu({
  onCancel: () => client?.leave(),
  onStart(isHost, config, name) {
    menu.setBusy(true, isHost ? '開房中…' : '尋找房間中，最多等 30 秒…')
    let entered = false
    const enter = () => {
      if (entered) return
      entered = true
      menu.hide()
      // 多墊一筆瀏覽紀錄，按上一頁時才攔得到
      if (!history.state?.cx) history.pushState({cx: 1}, '')
      hud = new Hud(config.roomId, {onEnd: () => client?.ready(), onPause: isHost ? () => client?.pause() : undefined, onUse: id => client?.use(id), onLeave: () => confirmLeave('menu'), onEmote: sendEmote})
      hud.root.hidden = false
      panel.pauseBtn.hidden = resume.hidden = !isHost
      waitHost.hidden = isHost
      app.append(hud.root)
      world.reset()
      world.me = c.slot
      const at = spawnPoint(c.slot)
      world.put(c.slot, nameOf(c.slot), at.x, at.y)
      c.move(at.x, at.y)
    }
    const c = new Client(isHost, config, name, clientId(), connectTrystero, {
      onState(state, reason) {
        if (state === 'playing') enter()
        if (state === 'reconnecting') toast('和房主斷線了，正在重新連線…')
        if (state === 'closed') close(reason ? CLOSE_TEXT[reason] : '')
      },
      onRoster() {
        // 有新人時報上自己的位置，他才看得到不動的人
        const me = world.mine
        if (me) c.move(me.x, me.y)
      },
      onShared(s) {
        if (!entered) return
        for (const p of s.players) {
          const at = spawnPoint(p.slot)
          if (p.on) world.put(p.slot, nameOf(p.slot), at.x, at.y)
          else if (p.slot !== world.me) world.walkers.delete(p.slot)
        }
        world.seats = s.seats
        if (s.floor > world.unlocked) sound.play('gate')
        world.unlocked = s.floor
        if (s.phase !== 'day') panel.close()
        hud?.update(s, c.slot, nameOf)
        overlay.update(s, c.slot, nameOf)
        const wasPaused = !pauseView.hidden
        pauseView.hidden = s.paused === null
        if (!wasPaused && s.paused !== null && hosting) resume.focus()
        // 新的一天大家回到門口集合
        if (s.phase === 'day' && s.day !== day) {
          day = s.day
          const at = spawnPoint(c.slot)
          if (world.mine) Object.assign(world.mine, at)
        } else if (s.phase !== 'day' && s.phase !== 'night') day = 0
        const news = s.log.filter(e => e.net !== undefined)
        const top = news.at(-1)?.id ?? 0
        if (seenLog < 0) seenLog = top
        for (const e of news)
          if (e.id > seenLog) {
            if (e.net) world.float(e.slot, signed(e.net), e.net > 0 ? G.win : G.lose)
            if (e.slot === c.slot) sound.play(e.net! > e.stake! * 5 ? 'bigwin' : e.net! > 0 ? 'win' : e.net! < 0 ? 'lose' : 'click')
          }
        seenLog = Math.max(seenLog, top)
      },
      onError: toast,
      onMove(slot, x, y) {
        const w = world.walkers.get(slot)
        if (w && slot !== world.me) [w.tx, w.ty] = [x, y]
      },
      onEmote: showEmote,
      onStranger: () => toast('有人用錯的密碼想加入，請他確認密碼')
    })
    client = c
    hosting = isHost
    if (isHost) enter()
    if (isHost) queueMicrotask(() => c.sit(null))
  }
})

/** 表情：地圖上在頭頂，同桌時在桌面下緣也看得到。 */
const emotes = new Map<number, {i: number; at: number}>()
function showEmote(slot: number, i: number) {
  if (!EMOTES[i]) return
  emotes.set(slot, {i, at: performance.now()})
  panel.emote(slot, i)
  sound.play('emote', 120)
}
world.overhead = (p, w) => {
  const e = emotes.get(w.slot)
  const age = e ? performance.now() - e.at : 0
  if (e && age < EMOTE_MS) emoteBubble(p, e.i, w.x, w.y - 122, age, 1.15)
}
let emoteAt = 0
function sendEmote(i: number) {
  // 避免一直按洗版
  if (!client || !EMOTES[i] || performance.now() - emoteAt < 500) return
  emoteAt = performance.now()
  client.emote(i)
  showEmote(client.slot, i)
}

const inRoom = () => !!client && menu.root.hidden

/** 離開前先問；menu 回首頁、reload 重新整理、back 回上一個網站。 */
function confirmLeave(to: 'menu' | 'reload' | 'back') {
  const reload = to === 'reload'
  asking.ask({
    title: reload ? '要重新整理嗎？' : '要離開房間嗎？',
    body: hosting ? '你是房主，離開後房間會關閉，所有人的這一局都會結束，而且沒有存檔。' : reload ? '重新整理會先離開房間，要再輸入一次密碼才能回來。' : '離開後，已經下的注會照常開獎，隊友可以繼續玩。',
    ok: reload ? '重新整理' : '離開',
    no: '留下來'
  }, () => {
    client?.leave()
    if (reload) location.reload()
    else if (history.state?.cx) history.go(to === 'back' ? -2 : -1)
  })
}

function close(message: string) {
  asking.close()
  panel.close()
  client = null
  hud?.root.remove()
  hud = null
  overlay.hide()
  pauseView.hidden = true
  seenLog = -1
  day = 0
  lobbyView()
  menu.show(message)
}

/** 首頁背景：停在一樓大廳的畫面。 */
function lobbyView() {
  world.reset()
  world.unlocked = 1
  world.me = 0
  world.put(0, '', 1280, floorTop(1) + 600)
  ;[[850, 660], [420, 650], [1710, 660], [1560, 400], [1010, 420]].forEach(([x, y], i) => world.put(i + 1, '', x, floorTop(1) + y))
}

app.append(canvas, prompt, panel.root, pauseView, overlay.root, menu.root, toasts, asking.root)
world.built = id => !!UIS[id]
world.onOpen = id => {
  if (!panel.open(id)) toast(`${gameInfo(id).name}還在施工，先去別桌看看吧`)
}
world.onFar = () => toast('走近一點才能玩')
panel.onOpen = id => client?.sit(id)
panel.onClose = () => client?.sit(null)
panel.onPause = () => client?.pause()
panel.onUse = id => client?.use(id)
panel.onAct = (g, a) => client?.act(g, a)
lobbyView()

window.addEventListener('keydown', e => {
  // 重新整理的快速鍵改跳自己的視窗
  if (inRoom() && (e.code === 'F5' || ((e.ctrlKey || e.metaKey) && e.code === 'KeyR'))) {
    e.preventDefault()
    if (!asking.isOpen) confirmLeave('reload')
    return
  }
  if (asking.isOpen) return
  if (e.target instanceof HTMLInputElement || !client || !menu.root.hidden) return
  if (client.shared && client.shared.paused !== null) return
  if (e.code === 'Escape') panel.close()
  else if (/^(Digit|Numpad)[1-8]$/.test(e.code) && !e.repeat) sendEmote(Number(e.code.at(-1)) - 1)
  else if ((e.code === 'KeyE' || e.code === 'Enter') && !panel.game && !e.repeat && world.near) {
    e.preventDefault()
    world.onOpen(world.near.id)
  }
})
// 不存檔：關掉或重新整理就等於離開，房主要讓其他人立刻知道
window.addEventListener('pagehide', () => client?.leave())
// 關分頁、按瀏覽器的重新整理鈕時，瀏覽器只准用它自己的提示，網頁無法換成別的視窗
window.addEventListener('beforeunload', e => inRoom() && e.preventDefault())
window.addEventListener('popstate', () => {
  if (!inRoom()) return
  history.pushState({cx: 1}, '')
  confirmLeave('back')
})

/** 站在上鎖的樓梯前，說明怎麼開放。 */
function gateText(s: Shared): string {
  const f = FLOORS.find(q => q.floor === world.gateNear)
  if (!f) return ''
  if (s.booked >= f.floor) return `${f.floor}F 已達標，明天開工開放，每注 ${range(limitOf(f.floor, s.goal))}`
  return `${f.floor}F 未開放：共用錢包達到 ${fmt(f.unlock)}${s.mode === 'endless' ? '，隔天開工' : ' '}就會開放（還差 ${fmt(f.unlock - s.wallet)}），每注 ${range(limitOf(f.floor, s.goal))}`
}

let last = performance.now()
function frame(now: number) {
  requestAnimationFrame(frame)
  const dt = Math.min(0.1, (now - last) / 1000)
  last = now
  const playing = inRoom()
  world.active = playing && !asking.isOpen && !panel.game && client?.shared?.phase === 'day' && client.shared.paused === null
  world.update(dt)
  const me = world.mine
  if (playing && me && now - sentAt > 100 && (me.x !== sent.x || me.y !== sent.y)) {
    sentAt = now
    sent = {x: me.x, y: me.y}
    client!.move(me.x, me.y)
  }
  const s = client?.shared
  if (s) hud?.tick(s, client!.now)
  if (panel.game && s)
    panel.draw({
      now: client!.now, me: client!.slot, wallet: s.wallet, shared: s, view: client!.tables.get(panel.game), log: s.log, name: nameOf,
      seated: s.players.filter(p => p.on && s.seats[p.slot] === panel.game).map(p => p.slot),
      status: `錢包 ${fmt(s.wallet)}　今天目標 ${fmt(s.goal)}　這桌每注 ${range(limitOf(gameInfo(panel.game).floor, s.goal))}　${clockText(s, client!.now)}`
    })
  else world.draw(now)
  const near = world.active ? world.near : null
  const gate = world.active && !near && s ? gateText(s) : ''
  prompt.hidden = !near && !gate
  const key = near?.id ?? gate
  if (key && prompt.dataset.id !== key) {
    prompt.dataset.id = key
    prompt.replaceChildren(...(near ? [h('kbd', {}, 'E'), `玩${gameInfo(near.id).name}（每注 ${range(limitOf(near.floor, s?.goal ?? 0))}）`] : [gate]))
  }
}
requestAnimationFrame(frame)
if (import.meta.env.DEV) Object.assign(window, {world, panel, client: () => client})
