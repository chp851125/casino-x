import {TIMING} from '../../config/balance'
import {CRAPS as O} from '../../config/odds/craps'
import {times} from '../../core/money'
import {int} from '../../core/rng'
import type {Ctx, GameRules} from '../types'

export const ROLL_MS = 3000
export interface CrapsBet {
  slot: number
  key: string
  amt: number
  /** Come、Don't Come 走到的點數 */
  at: number | null
  /** 已經擲過至少一次 */
  old: boolean
}
export interface CrapsState {
  phase: 'bet' | 'reveal'
  until: number | null
  ready: number[]
  bets: CrapsBet[]
  /** 目前的點；null 代表第一擲 */
  point: number | null
  dice: [number, number] | null
  n: number
  hist: number[]
  last: Record<number, [string, number][]>
  /** 上一擲各注的輸贏，給畫面顯示 */
  hits: {slot: number; key: string; amt: number; back: number}[]
  closing: boolean
  timer: number
}
const POINTS = [4, 5, 6, 8, 9, 10]
const KEYS = new Set(['pass', 'dont', 'come', 'dcome', 'field', 'any7', 'craps', 'yo', ...POINTS.map(n => `p${n}`), 'h4', 'h6', 'h8', 'h10'])

/** 一注在這一擲的結果：null 還沒分出勝負，數字是拿回的倍率。at 是這注自己的點。 */
export function resolve(key: string, a: number, b: number, at: number | null): number | null {
  const t = a + b
  switch (key) {
    case 'pass':
    case 'come':
      if (at === null) return t === 7 || t === 11 ? O.line : t === 2 || t === 3 || t === 12 ? 0 : null
      return t === at ? O.line : t === 7 ? 0 : null
    case 'dont':
    case 'dcome':
      // 第一擲 12 點退回，莊家優勢就在這裡
      if (at === null) return t === 2 || t === 3 ? O.line : t === 12 ? 1 : t === 7 || t === 11 ? 0 : null
      return t === 7 ? O.line : t === at ? 0 : null
    case 'field':
      return t === 2 ? O.field2 : t === 12 ? O.field12 : [3, 4, 9, 10, 11].includes(t) ? O.field : 0
    case 'any7': return t === 7 ? O.seven : 0
    case 'craps': return t === 2 || t === 3 || t === 12 ? O.craps : 0
    case 'yo': return t === 11 ? O.eleven : 0
  }
  const n = Number(key.slice(1))
  if (key[0] === 'p') return t === n ? O.place[n] : t === 7 ? 0 : null
  // 雙骰同點：出現同總和但不同骰，或 7 點就輸
  return t === n ? (a === b ? O.hard[n] : 0) : t === 7 ? 0 : null
}
/** 走線的注擲過就不能收回，其他還沒分勝負的可以。 */
export const locked = (b: CrapsBet) => b.old && ['pass', 'dont', 'come', 'dcome'].includes(b.key)

function land(c: Ctx, s: CrapsState) {
  const [a, b] = s.dice!
  const t = a + b
  const sum = new Map<number, [number, number]>()
  s.hits = []
  s.bets = s.bets.filter(q => {
    const line = q.key === 'pass' || q.key === 'dont'
    const m = resolve(q.key, a, b, line ? s.point : q.at)
    q.old = true
    if (m === null) {
      if (q.at === null && (q.key === 'come' || q.key === 'dcome')) q.at = t
      return true
    }
    const back = times(q.amt, m)
    const [x, y] = sum.get(q.slot) ?? [0, 0]
    sum.set(q.slot, [x + q.amt, y + back])
    s.hits.push({slot: q.slot, key: q.key, amt: q.amt, back})
    return false
  })
  // Come 走到同一個點的注合在一起
  const merged: CrapsBet[] = []
  for (const q of s.bets) {
    const same = merged.find(x => x.slot === q.slot && x.key === q.key && x.at === q.at)
    if (same) same.amt += q.amt
    else merged.push(q)
  }
  s.bets = merged
  if (s.point === null) s.point = POINTS.includes(t) ? t : null
  else if (t === s.point || t === 7) s.point = null
  s.hist = [...s.hist, t].slice(-14)
  s.phase = 'bet'
  s.until = null
  for (const [slot, [x, y]] of sum) c.settle(slot, x, y)
}
function throwDice(c: Ctx, s: CrapsState) {
  c.cancel(s.timer)
  if (s.phase !== 'bet') return
  s.phase = 'reveal'
  s.ready = []
  s.n++
  s.dice = [1 + int(c.rng, 6), 1 + int(c.rng, 6)]
  s.until = c.now + ROLL_MS
  s.timer = c.later(ROLL_MS, () => {
    land(c, s)
    if (s.closing) return runOut(c, s)
    if (s.bets.length) wait(c, s, c.seated().some(p => s.bets.some(b => b.slot === p)) ? TIMING.betMs : TIMING.hurryMs)
  })
}
/** 收工：一直擲到檯面上沒有注。 */
function runOut(c: Ctx, s: CrapsState) {
  while (s.bets.length) {
    s.dice = [1 + int(c.rng, 6), 1 + int(c.rng, 6)]
    s.n++
    land(c, s)
  }
  s.closing = false
}
function wait(c: Ctx, s: CrapsState, ms: number) {
  c.cancel(s.timer)
  s.until = c.now + ms
  s.timer = c.later(ms, () => throwDice(c, s))
}
function check(c: Ctx, s: CrapsState) {
  if (s.phase !== 'bet' || !s.bets.length) return
  const seated = c.seated()
  if (s.bets.some(b => seated.includes(b.slot) && !s.ready.includes(b.slot))) return
  if (seated.every(p => s.ready.includes(p))) return throwDice(c, s)
  if (s.until === null || s.until > c.now + TIMING.hurryMs) wait(c, s, TIMING.hurryMs)
}
function place(c: Ctx, s: CrapsState, slot: number, key: string, amt: unknown): string | null {
  if (typeof key !== 'string' || !KEYS.has(key)) return '這裡不能下注'
  if ((key === 'pass' || key === 'dont') && s.point !== null) return '已經有點了，改押 Come 或 Don\'t Come'
  if ((key === 'come' || key === 'dcome') && s.point === null) return '第一擲請押 Pass 或 Don\'t Pass'
  const error = c.wager(slot, amt)
  if (error) return error
  const same = s.bets.find(b => b.slot === slot && b.key === key && b.at === null && (!b.old || !locked(b)))
  if (same) same.amt += amt as number
  else s.bets.push({slot, key, amt: amt as number, at: null, old: false})
  s.ready = s.ready.filter(p => p !== slot)
  if (s.until === null) wait(c, s, TIMING.betMs)
  return null
}

export default {
  id: 'craps',
  rules: [
    '新手先押「Pass 過關」就好：第一擲 7、11 贏，2、3、12 輸；擲出其他數字，那個數字就成為「點」。',
    '有點之後會一直擲：先擲到點就贏，先擲到 7 就輸。',
    '「Don\'t Pass 不過關」剛好相反，但第一擲 12 點算平手退回。',
    'Come、Don\'t Come 是有點之後才能押的 Pass、Don\'t Pass，下一擲就是它的第一擲。',
    '押數字（4、5、6、8、9、10）：在 7 之前先擲到就贏。',
    '一擲定勝負：Field、任意 7、任意 Craps、11 點。',
    '雙骰同點：例如 3＋3 的「硬 6」，要在 7 點或其他湊法之前出現。',
    '收回下注會退回還沒擲過、以及押數字和雙骰的注；收工時會一直擲到全部分出勝負。'
  ],
  odds: [['Pass、Don\'t Pass、Come', '1 : 1'], ['Field：3 4 9 10 11', '1 : 1'], ['Field：2 點', '2 : 1'], ['Field：12 點', '3 : 1'], ['押 4、10', '9 : 5'], ['押 5、9', '7 : 5'], ['押 6、8', '7 : 6'], ['任意 7', '4 : 1'], ['任意 Craps（2、3、12）', '7 : 1'], ['11 點', '15 : 1'], ['硬 4、硬 10', '7 : 1'], ['硬 6、硬 8', '9 : 1']],
  create: () => ({phase: 'bet', until: null, ready: [], bets: [], point: null, dice: null, n: 0, hist: [], last: {}, hits: [], closing: false, timer: 0}),
  act(c, s, slot, a) {
    if (s.phase !== 'bet') return '骰子還在滾'
    if (a.a === 'bet') return place(c, s, slot, a.k, a.n)
    if (a.a === 'undo') {
      const mine = s.bets.filter(b => b.slot === slot && !locked(b))
      if (!mine.length) return '走線的注擲過就不能收回'
      for (const b of mine) c.refund(slot, b.amt)
      s.bets = s.bets.filter(b => !mine.includes(b))
      s.ready = s.ready.filter(p => p !== slot)
      if (!s.bets.length) {
        c.cancel(s.timer)
        s.until = null
      } else check(c, s)
      return
    }
    if (a.a === 'again') {
      for (const [k, n] of s.last[slot] ?? []) {
        const error = place(c, s, slot, k, n)
        if (error) return error
      }
      return
    }
    if (a.a === 'go') {
      const mine = s.bets.filter(b => b.slot === slot)
      if (!mine.length) return '先下注再擲骰'
      const fresh = mine.filter(b => !b.old)
      if (fresh.length) s.last[slot] = fresh.map(b => [b.key, b.amt])
      if (!s.ready.includes(slot)) s.ready.push(slot)
      check(c, s)
      return
    }
    return '不認得的動作'
  },
  view: ({timer: _, closing: __, ...s}) => s,
  finish(c, s) {
    s.closing = true
    if (s.phase === 'bet') {
      c.cancel(s.timer)
      s.until = null
      runOut(c, s)
    }
  },
  drop: (c, s) => check(c, s)
} satisfies GameRules<CrapsState>
