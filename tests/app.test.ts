import {expect, it} from 'vitest'
import {APP_TITLE, MAX_PLAYERS} from '../src/config/app'

it('標題與人數上限符合規格', () => {
  expect(APP_TITLE).toBe('卡希諾 X')
  expect(MAX_PLAYERS).toBe(6)
})
