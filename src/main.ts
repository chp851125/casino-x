import './ui/style.css'
import {spawnPoint} from './core/map'
import {gameInfo} from './config/games'
import {WorldScene} from './render/worldScene'
import {PLAYER_NAMES} from './render/theme'
import {h} from './ui/dom'
import {Panel} from './ui/panel'

const app = document.querySelector<HTMLElement>('#app')!
const canvas = h('canvas', {id: 'world'})
const prompt = h('div', {id: 'prompt', class: 'card', hidden: true})
const toasts = h('div', {id: 'toasts', role: 'status'})
app.append(canvas, prompt, toasts)

function toast(text: string) {
  const el = h('div', {class: 'card'}, text)
  toasts.append(el)
  setTimeout(() => el.remove(), 2600)
}

const world = new WorldScene(canvas)
const panel = new Panel()
app.append(panel.root)
const start = spawnPoint(0)
world.put(0, PLAYER_NAMES[0], start.x, start.y)
world.onOpen = id => panel.open(id)
world.onFar = () => toast('走近一點才能玩')

window.addEventListener('keydown', e => {
  if (e.target instanceof HTMLInputElement) return
  if (e.code === 'Escape') panel.close()
  else if ((e.code === 'KeyE' || e.code === 'Enter') && !panel.game && world.near) panel.open(world.near.id)
})

let last = performance.now()
function frame(now: number) {
  const dt = Math.min(0.1, (now - last) / 1000)
  last = now
  world.active = !panel.game
  world.update(dt)
  if (!panel.game) world.draw(now)
  const near = world.active ? world.near : null
  prompt.hidden = !near
  if (near && prompt.dataset.id !== near.id) {
    prompt.dataset.id = near.id
    prompt.replaceChildren(h('kbd', {}, 'E'), `玩${gameInfo(near.id).name}`)
  }
  requestAnimationFrame(frame)
}
requestAnimationFrame(frame)
Object.assign(window, import.meta.env.DEV ? {world, panel} : {})
