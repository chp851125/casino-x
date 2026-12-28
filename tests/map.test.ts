import {describe, expect, it} from 'vitest'
import {GAMES} from '../src/config/games'
import {blocked, DECOR, floorAt, floorTop, gateRect, nearGate, nearTable, spawnPoint, step, TABLES, WORLD} from '../src/core/map'

/** 用格子搜尋從出生點走得到的地方。 */
function reachable(unlocked: number) {
  const S = 16
  const key = (i: number, j: number) => i * 1000 + j
  const start = spawnPoint(0)
  const queue = [[Math.round(start.x / S), Math.round(start.y / S)]]
  const seen = new Set([key(queue[0][0], queue[0][1])])
  const near = new Set<string>()
  while (queue.length) {
    const [i, j] = queue.pop()!
    const t = nearTable(i * S, j * S)
    if (t) near.add(t.id)
    for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const k = key(i + a, j + b)
      if (seen.has(k) || blocked((i + a) * S, (j + b) * S, unlocked)) continue
      seen.add(k)
      queue.push([i + a, j + b])
    }
  }
  return near
}

describe('大地圖', () => {
  it('25 款遊戲都有桌子，樓層分配符合規格', () => {
    expect(TABLES).toHaveLength(25)
    expect(new Set(TABLES.map(t => t.id)).size).toBe(25)
    expect([1, 2, 3].map(f => GAMES.filter(g => g.floor === f).length)).toEqual([9, 8, 8])
    for (const t of TABLES) expect(floorAt(t.box.y)).toBe(t.floor)
  })

  it('桌子與家具互不重疊', () => {
    const all = [...TABLES, ...DECOR].map(t => t.box)
    all.forEach((a, i) =>
      all.slice(i + 1).forEach(b => expect(a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h).toBe(false))
    )
  })

  it('解鎖幾樓就走得到幾樓的所有桌子', () => {
    for (const f of [1, 2, 3])
      expect([...reachable(f)].sort()).toEqual(GAMES.filter(g => g.floor <= f).map(g => g.id).sort())
  })

  it('走到上鎖的門前會認出是哪一層，開放後就不提示', () => {
    for (const f of [2, 3] as const) {
      const g = gateRect(f)
      const [x, y] = [g.x + g.w / 2, g.y + g.h + 20]
      expect(blocked(x, y, f - 1)).toBe(false)
      expect([nearGate(x, y, f - 1), nearGate(x, y, f)]).toEqual([f, null])
    }
    expect(nearGate(spawnPoint(0).x, spawnPoint(0).y, 1)).toBeNull()
  })

  it('六個出生點都站得住，往牆走不會穿過去', () => {
    for (let s = 0; s < 6; s++) expect(blocked(spawnPoint(s).x, spawnPoint(s).y, 1)).toBe(false)
    let p = {x: 600, y: floorTop(1) + 400}
    for (let i = 0; i < 100; i++) p = step(p, 0, -1, 0.1, 1)
    expect(p.y).toBeGreaterThan(floorTop(1))
    for (let i = 0; i < 200; i++) p = step(p, 0, 1, 0.1, 1)
    expect(p.y).toBeLessThan(WORLD.h)
  })
})
