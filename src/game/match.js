/* global globalThis */
// Identical rules for local matches and server-owned rooms.
const total = (g, h) => h.reduce((s, c) => s + points(g, c), 0);
const points = (g, c) => (c.rank === g.wildCard.rank ? 0 : c.pts);
function shuffle(cards) {
  for (let i = cards.length - 1; i > 0; i--) {
    const n = i + 1,
      limit = 2 ** 32 - (2 ** 32 % n);
    let x;
    do {
      x = globalThis.crypto.getRandomValues(new Uint32Array(1))[0];
    } while (x >= limit);
    const j = x % n;
    [cards[i], cards[j]] = [cards[j], cards[i]];
  }
  return cards;
}
function deal(g) {
  g.stock = shuffle(
    ["♣", "♦", "♥", "♠"].flatMap((suit) =>
      "A 2 3 4 5 6 7 8 9 10 J Q K"
        .split(" ")
        .map((rank, i) => ({
          rank,
          suit,
          id: rank + "-" + suit,
          pts: Math.min(i + 1, 10),
        })),
    ),
  );
  g.wildCard = g.stock.pop();
  g.pile = [g.stock.pop()];
  g.hands = Object.fromEntries(g.active.map((n) => [n, g.stock.splice(0, 5)]));
  g.turn = g.active[++g.round % g.active.length];
  g.roundResult = null;
  g.deadline = Date.now() + 20000;
  g.rev++;
  return g;
}
function start(players, limit, penalty) {
  return deal({
    players,
    active: [...players],
    scores: Object.fromEntries(players.map((n) => [n, 0])),
    limit,
    penalty,
    round: 0,
    rev: 0,
    history: [],
  });
}
function check(ok) {
  if (!ok) throw Error("Invalid or expired move");
}
function advance(g) {
  g.turn = g.active[(g.active.indexOf(g.turn) + 1) % g.active.length];
  g.deadline = Date.now() + 20000;
  g.rev++;
}
function tick(g) {
  if (g.roundResult) {
    if (!g.winner && Date.now() >= g.deadline) deal(g);
  } else if (Date.now() >= g.deadline) advance(g);
}
function move(g, n, { rev, type, source, drop }) {
  check(rev === g.rev && !g.winner);
  if (type === "next" && g.roundResult) {
    deal(g);
    return;
  }
  check(!g.roundResult && g.turn === n);
  if (type === "show") {
    const results = g.active.map((name) => ({
      name,
      hand: g.hands[name],
      pts: total(g, g.hands[name]),
    }));
    const lowestPts = Math.min(...results.map((r) => r.pts)),
      claimerPts = total(g, g.hands[n]),
      claimerWon = lowestPts === claimerPts;
    const gained = {};
    for (const r of results) {
      gained[r.name] = claimerWon
        ? r.name === n
          ? 0
          : r.pts
        : r.name === n
          ? g.penalty
          : 0;
      g.scores[r.name] += gained[r.name];
    }
    g.history.push({ round: g.round, winner: claimerWon ? n : "❌", gained });
    const justElim = g.active.filter((p) => g.scores[p] >= g.limit);
    g.active = g.active.filter((p) => !justElim.includes(p));
    g.roundResult = {
      results,
      claimerName: n,
      claimerWon,
      claimerPts,
      lowestPts,
      justElim,
      newScores: { ...g.scores },
    };
    if (g.active.length === 1) g.winner = g.active[0];
    g.deadline = Date.now() + 12000;
    g.rev++;
    return;
  }
  const hand = g.hands[n];
  check(
    type === "swap" &&
      ["stock", "pile"].includes(source) &&
      Array.isArray(drop) &&
      drop.length &&
      drop.length <= hand.length &&
      new Set(drop).size === drop.length,
  );
  check(
    drop.every(
      (i) =>
        Number.isInteger(i) && hand[i] && hand[i].rank === hand[drop[0]]?.rank,
    ),
  );
  const draw = g[source].pop();
  g.pile.push(...drop.map((i) => hand[i]));
  g.hands[n] = [...hand.filter((_, i) => !drop.includes(i)), draw];
  if (!g.stock.length) {
    const top = g.pile.pop();
    g.stock = shuffle(g.pile);
    g.pile = [top];
  }
  advance(g);
}
function view(g, n) {
  const { stock, pile, hands, ...rest } = g;
  return {
    ...rest,
    hand: hands[n] || [],
    counts: Object.fromEntries(g.active.map((p) => [p, hands[p].length])),
    stockCount: stock.length,
    pileTop: pile.at(-1),
    remaining: Math.max(0, Math.ceil((g.deadline - Date.now()) / 1000)),
  };
}
function bot(g, expert) {
  const hand = g.hands[g.turn],
    top = g.pile.at(-1);
  const groups = hand.map((c) =>
    hand.flatMap((d, i) => (d.rank === c.rank ? [i] : [])),
  );
  const value = (group) => group.length * points(g, hand[group[0]]);
  const drop = groups.sort((a, b) => value(b) - value(a))[0];
  const threat = g.active.some((n) => n !== g.turn && g.hands[n].length <= 2);
  const threshold = expert ? (threat ? 5 : 9) : 10;
  const pair = hand.some((c, i) => !drop.includes(i) && c.rank === top.rank);
  const take = expert
    ? points(g, top) <= (pair ? 7 : 4)
    : points(g, top) < points(g, hand[drop[0]]);
  move(g, g.turn, {
    rev: g.rev,
    type: total(g, hand) <= threshold ? "show" : "swap",
    drop,
    source: take ? "pile" : "stock",
  });
}
module.exports = { start, move, tick, view, bot };
