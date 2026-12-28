import {expect, it} from 'vitest'
import {TOWER, TOWER_FLOORS} from '../../src/config/odds/tower'
import rules, {STEP_MS, towerMult} from '../../src/games/tower/rules'
import {riskSuite} from '../risk'
import {openTable} from '../table'

riskSuite('爬塔', rules, STEP_MS, TOWER.map((_, i) => i), () => TOWER_FLOORS, (l, k) => (1 - TOWER[l].traps / TOWER[l].cols) ** k, towerMult)
it('爬塔：上面樓層的陷阱不外流，結束才公開', () => {
  const t = openTable(rules, {seed: 3})
  t.act({a: 'start', k: 0, n: 100})
  expect(t.view().p[0].data.traps).toEqual([])
  t.act({a: 'pick', i: 0})
  expect(t.view().p[0].data.traps).toEqual([])
  t.wait(STEP_MS)
  const r = t.view().p[0]
  expect(r.data.traps).toHaveLength(r.phase === 'end' ? TOWER_FLOORS : 1)
})
