import {DRAGON_TIGER as O} from '../../config/odds/dragon-tiger'
import {deck, type Card} from '../../core/cards'
import {roundGame} from '../round'

export interface Duel {
  dragon: Card
  tiger: Card
}
export const DEAL_MS = 3600
export const winner = (d: Duel) => (d.dragon.r > d.tiger.r ? 'dragon' : d.dragon.r < d.tiger.r ? 'tiger' : 'tie')

export function dtPay(key: string, d: Duel): number {
  const w = winner(d)
  if (key === w) return w === 'tie' ? O.tie : O.side
  return w === 'tie' && key !== 'tie' ? O.half : 0
}

export default roundGame<Duel>({
  id: 'dragon-tiger',
  rules: ['龍、虎各發一張牌，點數大的贏。', 'K 最大、A 最小，不比花色。', '開和時，押龍或虎的退回一半。'],
  odds: [['龍、虎', '1 : 1'], ['和', '11 : 1'], ['開和時押龍虎', '退回一半']],
  revealMs: DEAL_MS,
  valid: k => ['dragon', 'tiger', 'tie'].includes(k),
  roll(rng) {
    const [dragon, tiger] = deck(rng, O.packs)
    return {dragon, tiger}
  },
  pay: (b, d) => dtPay(b.key, d),
  hist: winner
})
