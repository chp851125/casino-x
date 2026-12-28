import type {SoundName} from '../audio/sound'
import {fmt, short} from '../core/money'
import type {RoundState} from '../games/round'
import {mix, type Pen} from '../render/pen'
import {G, PLAYER_COLORS} from '../render/theme'

export const W = 960
export const H = 540

interface Zone {
  x: number
  y: number
  w: number
  h: number
  fn: (x: number, y: number) => void
}
export interface Mouse {
  x: number
  y: number
  down: boolean
}

/** 遊戲畫面每一幀的繪圖環境；按鈕與注區邊畫邊登記，點擊時找最上面那個。 */
export interface Stage {
  p: Pen
  /** 對齊房主時鐘的現在時間（毫秒） */
  now: number
  me: number
  /** 下注列目前選的金額 */
  amount: number
  wallet: number
  minBet: number
  mouse: Mouse
  /** 開著這個畫面期間保留的暫存資料 */
  mem: Record<string, any>
  zones: Zone[]
  act(action: object): void
  sfx(name: SoundName, gap?: number): void
  name(slot: number): string
}

export const inside = (m: Mouse, x: number, y: number, w: number, h: number) => m.x >= x && m.x < x + w && m.y >= y && m.y < y + h

/** 登記可點的範圍，回傳滑鼠是否在上面。 */
export function zone(u: Stage, x: number, y: number, w: number, h: number, fn: (x: number, y: number) => void): boolean {
  u.zones.push({x, y, w, h, fn})
  return inside(u.mouse, x, y, w, h)
}

export function button(u: Stage, x: number, y: number, w: number, h: number, label: string, fn: () => void, {on = true, primary = false, size = 17, color = ''} = {}) {
  const hover = on && zone(u, x, y, w, h, fn)
  u.p.alpha(on ? 1 : 0.4, () => {
    u.p.rr(x, y, w, h, 9, mix(color || (primary ? '#e0b252' : G.ui2), '#ffffff', hover ? 0.18 : 0), 1.6)
    u.p.box(x, y, w, h, 9, hover ? G.goldHi : '#8a6232', 1.6)
    u.p.title(label, x + w / 2, y + h / 2 + 1, size, primary && !color ? G.ink : G.cream)
  })
}

/** 每個 key 只執行一次；剛打開畫面時已經發生過的事不補放。 */
export function once(u: Stage, group: string, value: unknown, fn: () => void) {
  const k = `once-${group}`
  if (u.mem[k] === value) return
  const first = !(k in u.mem)
  u.mem[k] = value
  if (!first) fn()
}

/** 墨綠絨布背景。 */
export function felt(u: Stage, color: string = G.felt) {
  const {p} = u
  p.rr(0, 0, W, H, 0, color, 0)
  p.glow(W / 2, 200, 560, '#ffffff', 0.09, 0.6)
  p.box(9, 9, W - 18, H - 18, 12, '#d9a94a77', 2)
}

/** 在注區上畫出每個人押的籌碼。 */
export function betChips(u: Stage, bets: {slot: number; amt: number}[], x: number, y: number, s = 1, label = true, room = 0) {
  const gap = Math.min(34 * s, Math.max(19 * s, (room - 26 * s) / Math.max(1, bets.length - 1)))
  bets.forEach((b, i) => {
    const bx = x + (i - (bets.length - 1) / 2) * gap
    u.p.chip(bx, y, PLAYER_COLORS[b.slot], Math.min(5, 1 + Math.floor(Math.log10(b.amt / u.minBet + 1) * 3)), s)
    // 太擠時數字上下錯開
    const up = gap < 27 * s && i % 2
    if (label) u.p.bold(short(b.amt), bx, y + (up ? 3 : 15) * s, 11 * Math.max(0.85, s), '#ffffff', 3)
  })
}

/** 一塊可以押注的區域。 */
export function betZone(u: Stage, v: RoundState, key: string, x: number, y: number, w: number, h: number, {color = '#00000033', label = '', sub = '', size = 20, win = false, chips = [x + w / 2, y + h - 18] as [number, number]} = {}) {
  const open = v.phase === 'bet'
  const hover = open && zone(u, x, y, w, h, () => u.act({a: 'bet', k: key, n: u.amount}))
  u.p.rr(x, y, w, h, 7, color, 0)
  if (hover) u.p.rr(x, y, w, h, 7, 'rgba(255,255,255,.16)', 0)
  if (win && Math.floor(u.now / 220) % 2) u.p.rr(x, y, w, h, 7, 'rgba(255,220,90,.45)', 0)
  u.p.box(x, y, w, h, 7, win ? G.goldHi : '#e8d8b0aa', win ? 3 : 1.3)
  if (label) u.p.title(label, x + w / 2, y + (sub ? h * 0.32 : h * 0.42), size, G.cream)
  if (sub) u.p.text(sub, x + w / 2, y + h * 0.32 + size * 0.95, 12, '#ffe9b0')
  // 多人押同一格時往框內挪，籌碼不超出注區
  const here = v.bets.filter(b => b.key === key)
  const half = Math.min(w / 2, ((here.length - 1) * 19 + 26) / 2)
  const cx = Math.max(x + half, Math.min(x + w - half, chips[0]))
  betChips(u, here, cx, chips[1], 1, true, 2 * Math.min(cx - x, x + w - cx))
}

/** 押注遊戲共用的底列：狀態、倒數、重押、收回、開獎。 */
export function roundBar(u: Stage, v: RoundState, {go = '開獎', idle = '選好金額，點注區下注', busy = '開獎中…'} = {}) {
  const {p} = u
  const y = 490
  p.rr(16, y - 6, W - 32, 48, 10, 'rgba(20,8,8,.72)', 0)
  const mine = v.bets.filter(b => b.slot === u.me)
  const total = mine.reduce((a, b) => a + b.amt, 0)
  const left = v.until === null ? 0 : Math.max(0, Math.ceil((v.until - u.now) / 1000))
  const betting = v.phase === 'bet'
  const text = v.phase === 'play' ? `還有 ${left} 秒決定` : !betting ? busy : v.until === null ? idle : `${left} 秒後${go}`
  p.text(text, 34, y + 18, 16, betting && left && left <= 5 ? '#ffb08a' : G.text, 'left')
  if (v.phase !== 'reveal' && v.until !== null) once(u, 'count', left, () => left <= 5 && left > 0 && u.sfx('tick'))
  if (total) p.text(`我押 ${fmt(total)}`, 330, y + 18, 16, G.goldHi, 'left')
  const ready = v.ready.includes(u.me)
  const last = v.last[u.me]
  button(u, 566, y, 104, 36, '重押上局', () => u.act({a: 'again'}), {on: betting && !mine.length && !!last && last.reduce((a, b) => a + b[1], 0) <= u.wallet, size: 15})
  button(u, 680, y, 104, 36, '收回下注', () => u.act({a: 'undo'}), {on: betting && mine.length > 0, size: 15})
  button(u, 794, y, 138, 36, ready ? '等其他人…' : go, () => u.act({a: 'go'}), {on: betting && mine.length > 0 && !ready, primary: true})
}

/** 開獎動畫進度 0–1；不在開獎時為 1。 */
export const progress = (u: Stage, v: {phase: string; until: number | null}, ms: number) =>
  v.phase === 'reveal' && v.until !== null ? Math.min(1, Math.max(0, 1 - (v.until - u.now) / ms)) : 1

export const easeOut = (k: number) => 1 - (1 - k) ** 3

/** 遊戲畫面模組。 */
export interface GameUI<V = any> {
  draw(u: Stage, v: V): void
  /** 下注列說明；不寫就用預設 */
  hint?: string
}
