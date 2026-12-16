import { T } from "../theme";
export function RulesBody({ limit = 300, penalty = 50, turnSeconds = 20 }) {
  const rules = [
    ["Goal", `Have the lowest hand total when someone calls SHOW. Reach ${limit} points and you are eliminated. Last player standing wins.`],
    ["Points", "A = 1 · 2–9 = face value · 10, J, Q, K = 10"],
    ["Wild card", "One rank is revealed each round. Every card of that rank in your hand is worth 0 and is marked with a gold ★."],
    ["Your turn", "Tap the Stock or the Discard pile to choose where to draw from, tap the card(s) to drop from your hand, then tap SWAP."],
    ["Multi-drop", "You may drop several cards of the same rank in one move."],
    ["Show", `If your total is the lowest (ties count for you), you score 0 and everyone else adds their totals. If not, you take +${penalty} penalty points.`],
    ["Timer", `${turnSeconds} seconds per turn. If time runs out your turn is skipped; three skipped turns in a row forfeits the match.`],
    ["Fair play", "The server deals and checks every move. Opponents' cards stay hidden until a round ends."],
  ];
  return <div>{rules.map(([t, b]) => <div key={t} style={{ marginBottom: 12 }}><div style={{ fontWeight: 700, fontSize: 11, marginBottom: 3, color: T.accent, letterSpacing: 1.6, textTransform: "uppercase" }}>{t}</div><div style={{ fontSize: 13, color: T.muted, lineHeight: 1.6 }}>{b}</div></div>)}</div>;
}
