import {expect, it} from 'vitest'
import rules, {chance, FLIP_MS, mineMult} from '../../src/games/mines/rules'
import {riskSuite} from '../risk'
import {openTable} from '../table'

riskSuite('踩地雷', rules, FLIP_MS, Array.from({length: 24}, (_, i) => i + 1), m => 25 - m, chance, mineMult)
it('踩地雷：地雷位置結束前不外流，數量正確，翻完自動收手', () => {
  const t = openTable(rules, {seed: 5})
  t.act({a: 'start', k: 5, n: 100})
  expect(t.view().p[0].data.mines).toEqual([])
  for (let i = 0; t.view().p[0].phase !== 'end'; i++) {
    t.act({a: 'pick', i})
    t.wait(FLIP_MS)
  }
  expect(new Set(t.view().p[0].data.mines).size).toBe(5)
  for (let i = 0; i < 400 && t.view().p[0].last !== 'cash'; i++) {
    t.act({a: 'start', k: 24, n: 100})
    t.act({a: 'pick', i: 7})
    t.wait(FLIP_MS)
  }
  expect(t.view().p[0]).toMatchObject({last: 'cash', mult: 24.25})
})
