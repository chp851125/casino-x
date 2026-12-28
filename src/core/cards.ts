import {shuffle, type Rng} from './rng'

export interface Card {
  /** 1–13，A 是 1 */
  r: number
  /** 0 黑桃、1 紅心、2 方塊、3 梅花 */
  s: number
}

export function deck(rng: Rng, packs = 1): Card[] {
  const cards: Card[] = []
  for (let k = 0; k < packs; k++) for (let s = 0; s < 4; s++) for (let r = 1; r <= 13; r++) cards.push({r, s})
  return shuffle(rng, cards)
}

export const RANK_TEXT = ['', 'A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K']
export const SUIT_TEXT = ['♠', '♥', '♦', '♣']
export const cardText = (c: Card) => SUIT_TEXT[c.s] + RANK_TEXT[c.r]
