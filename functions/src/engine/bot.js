// Bots only receive a "view" containing legitimately visible information (never opponents' hands or the stock).
import { cardPts, handTotal } from "./deck.js";

function groupsOf(hand) {
  const g = {};
  for (const c of hand) (g[c.rank] = g[c.rank] || []).push(c);
  return Object.values(g);
}
const sum = (cards, wr) => cards.reduce((s, c) => s + cardPts(c, wr), 0);

function worstGroup(hand, wr) {
  let best = null, bp = -1;
  for (const g of groupsOf(hand)) { const p = sum(g, wr); if (p > bp) { bp = p; best = g; } }
  return best;
}

export function chooseBotMove(view, difficulty, int) {
  const { hand, wild, pileTop } = view;
  const wr = wild?.rank;
  const total = handTotal(hand, wr);
  const rnd = () => int(1000) / 1000;

  if (difficulty === "easy") {
    if (total <= 5 && rnd() < 0.6) return { type: "show" };
    const source = pileTop && rnd() < 0.35 ? "pile" : "stock";
    const sorted = [...hand].sort((a, b) => cardPts(b, wr) - cardPts(a, wr));
    const drop = rnd() < 0.3 ? hand[int(hand.length)] : sorted[0];     // sometimes a random (poor) discard
    return { type: "swap", source, drop: [drop.id] };
  }

  if (difficulty === "hard") {
    const nearLimit = view.scores[view.me] >= view.limit * 0.75;
    // grows as the round drags on, so a stalled table always resolves
    const drag = Math.floor((view.roundMoves || 0) / (4 * (view.seats || 2)));
    const threshold = (nearLimit ? 6 : 8) + drag;
    if (total <= threshold) return { type: "show" };
    const AVG_UNKNOWN = 6.3;
    const options = [];
    for (const g of groupsOf(hand)) {
      const full = g, one = [g[0]];
      for (const drop of g.length > 1 ? [full, one] : [full]) {
        const kept = sum(hand, wr) - sum(drop, wr);
        if (pileTop) options.push({ source: "pile", drop, expect: kept + cardPts(pileTop, wr) });
        options.push({ source: "stock", drop, expect: kept + (view.stockSize || view.pileSize > 1 ? AVG_UNKNOWN : 99) });
      }
    }
    options.sort((a, b) => a.expect - b.expect);
    const best = options[0];
    return { type: "swap", source: best.source, drop: best.drop.map((c) => c.id) };
  }

  // medium = the 1.x bot: show at ≤10, take pile top if it beats the worst card, drop the heaviest group
  if (total <= 10) return { type: "show" };
  const useTop = pileTop && cardPts(pileTop, wr) < Math.max(...hand.map((c) => cardPts(c, wr)));
  const g = worstGroup(hand, wr);
  return { type: "swap", source: useTop ? "pile" : "stock", drop: g.map((c) => c.id) };
}
