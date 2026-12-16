import { SUITS, RANKS, RANK_PTS } from "./constants.js";

export function makeDeck() {
  const d = [];
  for (const s of SUITS) for (const r of RANKS) d.push({ id: `${r}${s}`, suit: s, rank: r, pts: RANK_PTS[r] });
  return d;
}

// A card of the wild rank is worth 0.
export const cardPts = (c, wildRank) => (wildRank && c.rank === wildRank ? 0 : c.pts);
export const handTotal = (cards, wildRank) => (cards || []).reduce((s, c) => s + cardPts(c, wildRank), 0);
