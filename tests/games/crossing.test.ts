import {CROSSING, LANES} from '../../src/config/odds/crossing'
import rules, {crossMult, HOP_MS} from '../../src/games/crossing/rules'
import {riskSuite} from '../risk'

riskSuite('動物過馬路', rules, HOP_MS, CROSSING.map((_, i) => i), () => LANES, (l, k) => CROSSING[l].safe ** k, crossMult)
