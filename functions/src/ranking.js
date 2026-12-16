// Multiplayer Elo: every pair of players is a mini-duel; results are averaged so n-player games stay stable.
export const START_RATING = 1000;
export const K = 32;
export const TIERS = [
  ["Bronze", 0], ["Silver", 1100], ["Gold", 1250], ["Platinum", 1400], ["Diamond", 1600], ["Master", 1800],
];
export const tierOf = (r) => [...TIERS].reverse().find(([, min]) => r >= min)[0];

/** players: [{uid, rating}], order: uids best→worst. Returns { uid: delta } (integers, ≥ -K..K). */
export function ratingDeltas(players, order) {
  const n = players.length;
  const rating = Object.fromEntries(players.map((p) => [p.uid, p.rating]));
  const pos = Object.fromEntries(order.map((u, i) => [u, i]));
  const out = {};
  for (const a of order) {
    let s = 0;
    for (const b of order) {
      if (a === b) continue;
      const expected = 1 / (1 + 10 ** ((rating[b] - rating[a]) / 400));
      const actual = pos[a] < pos[b] ? 1 : pos[a] > pos[b] ? 0 : 0.5;
      s += actual - expected;
    }
    out[a] = Math.round((K * s) / Math.max(1, n - 1));
  }
  return out;
}
