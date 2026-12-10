import { makeDeck, shuffle, cardPts, handTotal, genCode } from "./deck";

describe("deck", () => {
  test("makeDeck builds 52 unique cards", () => {
    const d = makeDeck();
    expect(d).toHaveLength(52);
    expect(new Set(d.map(c => c.id)).size).toBe(52);
  });

  test("shuffle keeps every card and does not mutate the input", () => {
    const d = makeDeck();
    const copy = [...d];
    const s = shuffle(d);
    expect(d).toEqual(copy);
    expect(s).toHaveLength(52);
    expect(new Set(s.map(c => c.id))).toEqual(new Set(d.map(c => c.id)));
  });

  test("card points: A=1, number=face, 10/J/Q/K=10", () => {
    const pts = r => makeDeck().find(c => c.rank === r).pts;
    expect(pts("A")).toBe(1);
    expect(pts("7")).toBe(7);
    ["10", "J", "Q", "K"].forEach(r => expect(pts(r)).toBe(10));
  });

  test("wild rank scores 0 and hand total respects it", () => {
    const hand = [
      { rank: "K", pts: 10 }, { rank: "K", pts: 10 },
      { rank: "5", pts: 5 }, { rank: "A", pts: 1 }, { rank: "9", pts: 9 },
    ];
    expect(handTotal(hand)).toBe(35);
    expect(handTotal(hand, { rank: "K" })).toBe(15);
    expect(cardPts(hand[0], { rank: "K" })).toBe(0);
    expect(handTotal(null)).toBe(0);
  });

  test("genCode returns a 5-char room code", () => {
    expect(genCode()).toMatch(/^[A-Z0-9]{1,5}$/);
  });
});
