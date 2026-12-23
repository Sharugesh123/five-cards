const { test } = require("node:test");
const assert = require("node:assert/strict");
const { start, view, tick, move, bot } = require("./src/game/match");
test("each seat sees only its own hand, and no stock order", () => {
  const g = start(["A", "B", "C"], 100, 50);
  const v = view(g, "A");
  assert.deepEqual(v.hand, g.hands.A);
  for (const k of ["hands", "stock", "pile"]) assert.equal(k in v, false);
  assert.equal(v.stockCount, 35);
});
test("turn ownership, rank, source, replay and index checks", () => {
  const g = start(["A", "B"], 100, 50);
  const swap = { type: "swap", rev: 1, source: "stock", drop: [0] };
  assert.throws(() => move(g, "A", swap));
  const i = g.hands.B.findIndex((c) => c.rank !== g.hands.B[0].rank);
  for (const drop of [[0, i], [1, 1], [], [-1], [9], ["1"]])
    assert.throws(() => move(g, "B", { ...swap, drop }));
  assert.throws(() => move(g, "B", { ...swap, source: "hands" }));
  move(g, "B", swap);
  assert.throws(() => move(g, "A", swap));
  g.deadline = 0;
  tick(g);
  assert.equal(g.turn, "B");
});
test("tied low wins and incorrect show gets only the chosen penalty", () => {
  const g = start(["A", "B"], 50, 50);
  g.hands.A = g.hands.B = [g.wildCard];
  move(g, "B", { type: "show", rev: 1 });
  assert.equal(g.roundResult.claimerWon, true);
  move(g, "B", { type: "next", rev: 2 });
  g.hands.B = [g.wildCard];
  g.hands.A = g.stock.filter((c) => c.rank !== g.wildCard.rank).slice(0, 3);
  move(g, "A", { type: "show", rev: 3 });
  assert.deepEqual(g.scores, { A: 50, B: 0 });
  assert.equal(g.winner, "B");
});
test("all 52 cards survive stock recycling and multi-drop", () => {
  const g = start(["A", "B", "C", "D", "E", "F"], 100, 50);
  for (let i = 0; i < 100; i++) {
    const h = g.hands[g.turn];
    move(g, g.turn, {
      type: "swap",
      rev: g.rev,
      source: "stock",
      drop: h.flatMap((c, j) => (c.rank === h[0].rank ? [j] : [])),
    });
    assert.equal(
      new Set(
        [
          g.wildCard,
          ...g.stock,
          ...g.pile,
          ...Object.values(g.hands).flat(),
        ].map((c) => c.id),
      ).size,
      52,
    );
  }
});
test("both AI styles make legal plays", () => {
  for (const style of [true, false]) {
    const g = start(["A", "B", "C"], 100, 50);
    for (let i = 0; i < 300 && !g.winner; i++) {
      if (g.roundResult) move(g, "A", { type: "next", rev: g.rev });
      else bot(g, style);
    }
    assert.ok(g.history.length > 0);
  }
});
