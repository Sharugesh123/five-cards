import test from "node:test";
import assert from "node:assert/strict";
import { createMatch, applyMove, applyTimeout, applyAdvance, forfeit, projectPublic, projectHands, placements } from "../src/engine/game.js";
import { makeDeck, handTotal } from "../src/engine/deck.js";
import { shuffle } from "../src/engine/rng.js";
import { MAX_CONSECUTIVE_TIMEOUTS } from "../src/engine/constants.js";

// deterministic LCG for reproducible tests
const lcg = (seed = 1) => (n) => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed % n; };
const P = (...u) => u.map((uid) => ({ uid }));
const total = (st) => st.stock.length + st.pile.length + Object.values(st.hands).flat().length + 1; // +1 wild
const mk = (n = 3, seed = 7, settings = {}) => createMatch(P(...["a", "b", "c", "d", "e", "f"].slice(0, n)), settings, { now: 0, int: lcg(seed) });

test("deck has 52 unique cards", () => {
  const d = makeDeck();
  assert.equal(d.length, 52);
  assert.equal(new Set(d.map((c) => c.id)).size, 52);
});

test("shuffle is a permutation and uses injected rng", () => {
  const d = makeDeck();
  const a = shuffle(d, lcg(3)), b = shuffle(d, lcg(3));
  assert.deepEqual(a, b);
  assert.equal(new Set(a.map((c) => c.id)).size, 52);
  assert.notDeepEqual(a, d);
});

test("secure shuffle is statistically sane (first card position uniform-ish)", () => {
  const counts = new Array(4).fill(0);
  const small = [0, 1, 2, 3];
  for (let i = 0; i < 4000; i++) counts[shuffle(small)[0]]++;
  for (const c of counts) assert.ok(c > 800 && c < 1200, `bucket ${c}`);
});

test("deal: 5 cards each, wild out of play, all 52 accounted for", () => {
  const st = mk(4);
  for (const u of st.active) assert.equal(st.hands[u].length, 5);
  assert.equal(total(st), 52);
  assert.equal(st.pile.length, 1);
  assert.equal(st.turnIdx, 1 % 4);               // same start seat rule as 1.x
});

test("rejects bad player counts, duplicates, bad settings", () => {
  assert.throws(() => createMatch(P("a"), {}), /need/);
  assert.throws(() => createMatch(P("a", "a"), {}), /duplicate/);
  assert.throws(() => createMatch(P("a", "b"), { scoreLimit: 3 }), /out of range/);
  assert.throws(() => createMatch(P("a", "b"), { penalty: 1.5 }), /out of range/);
});

test("only the current player may move", () => {
  const st = mk(3);
  const other = st.active.find((u) => u !== st.active[st.turnIdx]);
  assert.throws(() => applyMove(st, other, { type: "show" }), /not your turn/);
});

test("swap: draw from stock, drop chosen card, turn advances, cards conserved, version bumps", () => {
  const st = mk(3);
  const u = st.active[st.turnIdx];
  const card = st.hands[u][0];
  const top = st.stock[0];
  const n = applyMove(st, u, { type: "swap", source: "stock", drop: [card.id] }, { now: 1, int: lcg() });
  assert.equal(n.hands[u].length, 5);
  assert.ok(n.hands[u].some((c) => c.id === top.id));
  assert.ok(!n.hands[u].some((c) => c.id === card.id));
  assert.equal(n.pile[n.pile.length - 1].id, card.id);
  assert.equal(total(n), 52);
  assert.equal(n.v, st.v + 1);
  assert.notEqual(n.active[n.turnIdx], u);
  assert.equal(st.hands[u].length, 5, "input state must not be mutated");
});

test("swap from pile takes the top before the discard lands", () => {
  const st = mk(2);
  const u = st.active[st.turnIdx];
  const pileTop = st.pile[st.pile.length - 1];
  const card = st.hands[u][2];
  const n = applyMove(st, u, { type: "swap", source: "pile", drop: [card.id] });
  assert.ok(n.hands[u].some((c) => c.id === pileTop.id));
  assert.equal(n.pile[n.pile.length - 1].id, card.id);
});

test("multi-drop requires same rank", () => {
  let st = mk(2);
  const u = st.active[st.turnIdx];
  st.hands[u] = [
    { id: "5♠", suit: "♠", rank: "5", pts: 5 }, { id: "5♥", suit: "♥", rank: "5", pts: 5 },
    { id: "9♦", suit: "♦", rank: "9", pts: 9 }, { id: "2♣", suit: "♣", rank: "2", pts: 2 }, { id: "3♣", suit: "♣", rank: "3", pts: 3 },
  ];
  assert.throws(() => applyMove(st, u, { type: "swap", source: "stock", drop: ["5♠", "9♦"] }), /share a rank/);
  const n = applyMove(st, u, { type: "swap", source: "stock", drop: ["5♠", "5♥"] });
  assert.equal(n.hands[u].length, 4);
  assert.equal(n.pile.slice(-2).map((c) => c.id).join(), "5♠,5♥");
});

test("rejects malformed and cheating moves", () => {
  const st = mk(2);
  const u = st.active[st.turnIdx], o = st.active.find((x) => x !== u);
  const foreign = st.hands[o][0].id;
  for (const bad of [null, {}, { type: "swap" }, { type: "swap", source: "deck", drop: ["x"] },
    { type: "swap", source: "stock", drop: [] }, { type: "swap", source: "stock", drop: [foreign] },
    { type: "swap", source: "stock", drop: [st.hands[u][0].id, st.hands[u][0].id] },
    { type: "swap", source: "stock", drop: "A♠" }, { type: "teleport" }]) {
    assert.throws(() => applyMove(st, u, bad), /./, JSON.stringify(bad));
  }
});

function setHands(st, hands, wildRank = "K") {
  const s = structuredClone(st);
  s.wild = { id: `${wildRank}♠`, suit: "♠", rank: wildRank, pts: 10 };
  const mkc = (r, i) => ({ id: `${r}#${i}`, suit: "♠", rank: r, pts: { A: 1, J: 10, Q: 10, K: 10 }[r] ?? Number(r) });
  for (const [u, ranks] of Object.entries(hands)) s.hands[u] = ranks.map((r, i) => mkc(r, u + i));
  return s;
}

test("show: claimer with lowest total scores 0, others add totals", () => {
  const st = setHands(mk(3, 7, { scoreLimit: 300 }), { a: ["A", "A", "2", "3", "4"], b: ["9", "9", "9", "9", "9"], c: ["10", "J", "Q", "5", "5"] }, "K");
  const claimer = st.active[st.turnIdx];
  const s2 = { ...st, active: st.active, hands: { ...st.hands } };
  // force claimer to be 'a' by rotating the turn
  s2.turnIdx = s2.active.indexOf("a");
  const n = applyMove(s2, "a", { type: "show" }, { now: 5 });
  assert.equal(n.roundResult.won, true);
  assert.equal(n.scores.a, 0);
  assert.equal(n.scores.b, 45);
  assert.equal(n.scores.c, 40);
  assert.equal(n.phase, "roundEnd");
  assert.ok(claimer);
});

test("show: wild rank counts as zero", () => {
  const st = setHands(mk(2), { a: ["K", "K", "K", "K", "K"], b: ["A", "A", "A", "A", "A"] }, "K");
  st.turnIdx = st.active.indexOf("a");
  const n = applyMove(st, "a", { type: "show" });
  assert.equal(n.roundResult.claimerPts, 0);
  assert.equal(n.scores.b, 5);
});

test("wrong show: only claimer takes the penalty", () => {
  const st = setHands(mk(2, 3, { penalty: 40 }), { a: ["10", "10", "10", "10", "10"], b: ["A", "A", "A", "A", "A"] }, "7");
  st.turnIdx = st.active.indexOf("a");
  const n = applyMove(st, "a", { type: "show" });
  assert.equal(n.roundResult.won, false);
  assert.equal(n.scores.a, 40);
  assert.equal(n.scores.b, 0);
});

test("tie goes to the claimer", () => {
  const st = setHands(mk(2), { a: ["2", "2", "2", "2", "2"], b: ["5", "5", "A", "A", "A"] }, "7");
  st.turnIdx = st.active.indexOf("a");
  const n = applyMove(st, "a", { type: "show" });
  assert.equal(n.roundResult.won, true);
});

test("elimination at score limit, last player standing wins, hands cleared", () => {
  const st = setHands(mk(2, 5, { scoreLimit: 40, penalty: 50 }), { a: ["10", "10", "10", "10", "10"], b: ["A", "A", "A", "A", "A"] }, "7");
  st.turnIdx = st.active.indexOf("a");
  const n = applyMove(st, "a", { type: "show" });   // wrong show, a gets 50 ≥ 40
  assert.equal(n.phase, "finished");
  assert.equal(n.winner, "b");
  assert.deepEqual(n.hands, {});
  assert.deepEqual(placements(n), ["b", "a"]);
});

test("round end → next round after timer, start seat rotates", () => {
  const st = setHands(mk(3, 9), { a: ["A", "A", "A", "A", "A"], b: ["9", "9", "9", "9", "9"], c: ["8", "8", "8", "8", "8"] }, "K");
  st.turnIdx = st.active.indexOf("a");
  const re = applyMove(st, "a", { type: "show" }, { now: 1000 });
  assert.throws(() => applyAdvance(re, { now: 1001 }), /not yet/);
  const nx = applyAdvance(re, { now: re.nextAt, int: lcg(2) });
  assert.equal(nx.round, 2);
  assert.equal(nx.phase, "playing");
  assert.equal(nx.turnIdx, 2 % 3);
  assert.equal(total(nx), 52);
});

test("timeout: too early rejected; then turn skipped; consecutive timeouts forfeit", () => {
  let st = mk(3, 11);
  assert.throws(() => applyTimeout(st, { now: 1000 }), /not expired/);
  const first = st.active[st.turnIdx];
  st = applyTimeout(st, { now: st.deadline });
  assert.notEqual(st.active[st.turnIdx], first);
  assert.equal(st.timeouts[first], 1);
  // make `first` time out repeatedly
  for (let i = 1; i < MAX_CONSECUTIVE_TIMEOUTS; i++) {
    while (st.active[st.turnIdx] !== first) st = applyTimeout(st, { now: st.deadline });
    st = applyTimeout(st, { now: st.deadline });
  }
  assert.ok(!st.active.includes(first), "AFK player forfeited");
  assert.equal(total({ ...st, hands: st.hands }) >= 51, true);
});

test("forfeit: hand returns beneath discard top; game ends when one left", () => {
  let st = mk(3, 4);
  const leaver = st.active[(st.turnIdx + 1) % 3];
  const hand = st.hands[leaver];
  const top = st.pile[st.pile.length - 1];
  st = forfeit(st, leaver, { now: 1 });
  assert.equal(st.pile[st.pile.length - 1].id, top.id);
  assert.ok(hand.every((c) => st.pile.some((p) => p.id === c.id)));
  assert.equal(st.active.length, 2);
  assert.ok(st.turnIdx >= 0 && st.turnIdx < 2);
  const u = st.active[0];
  st = forfeit(st, u, { now: 2 });
  assert.equal(st.phase, "finished");
  assert.equal(st.winner, st.active[0]);
});

test("forfeit of the current player hands the turn on with a fresh timer", () => {
  let st = mk(3, 4);
  const cur = st.active[st.turnIdx];
  st = forfeit(st, cur, { now: 5000 });
  assert.equal(st.phase, "playing");
  assert.equal(st.deadline, 5000 + st.settings.turnSeconds * 1000);
});

test("stock exhaustion reshuffles the discard pile under the top card", () => {
  let st = mk(2, 8);
  st.pile.push(...st.stock);
  st.stock = [];
  const u = st.active[st.turnIdx];
  const topId = st.pile[st.pile.length - 1].id;
  const n = applyMove(st, u, { type: "swap", source: "stock", drop: [st.hands[u][0].id] }, { int: lcg(1) });
  assert.equal(total(n), 52);
  assert.ok(n.pile.some((c) => c.id === topId));
});

test("PUBLIC projection never exposes any live hand or the stock", () => {
  const st = mk(4, 21);
  const pub = JSON.stringify(projectPublic(st));
  for (const u of st.active) for (const c of st.hands[u]) {
    // a card id may legitimately appear if it is the wild card or pile top; otherwise it must not
    const legit = c.id === st.wild.id || c.id === st.pile[st.pile.length - 1].id;
    if (!legit) assert.ok(!pub.includes(`"id":"${c.id}"`), `leaked ${c.id}`);
  }
  for (const c of st.stock) {
    const legit = c.id === st.wild.id || c.id === st.pile[st.pile.length - 1].id;
    if (!legit) assert.ok(!pub.includes(`"id":"${c.id}"`), `stock leaked ${c.id}`);
  }
  assert.ok(!("stock" in projectPublic(st)) && !("hands" in projectPublic(st)));
});

test("hands projection is per-player and excludes bots", () => {
  const st = createMatch([{ uid: "h1" }, { uid: "bot1", bot: true, difficulty: "easy" }], {}, { now: 0, int: lcg() });
  const h = projectHands(st);
  assert.deepEqual(Object.keys(h), ["h1"]);
});

test("revealed only after the round: roundResult carries hands, playing phase hides it", () => {
  const st = mk(2);
  assert.equal(projectPublic(st).roundResult, null);
  const u = st.active[st.turnIdx];
  const n = applyMove(st, u, { type: "show" }, { now: 2 });
  const pub = projectPublic(n);
  assert.ok(pub.roundResult.results.every((r) => r.hand.length === 5));
});

for (const diff of ["easy", "medium", "hard"]) {
  test(`bot simulation (${diff}): full games always terminate legally, cards always conserved`, () => {
    for (let seed = 1; seed <= 25; seed++) {
      const int = lcg(seed * 97);
      let t = 0;
      let st = createMatch([{ uid: "x", bot: true, difficulty: diff }, { uid: "y", bot: true, difficulty: diff }, { uid: "z", bot: true, difficulty: "medium" }], { scoreLimit: 60, penalty: 20 }, { now: t, int });
      let guard = 0;
      while (st.phase !== "finished") {
        if (++guard > 20000) assert.fail("game did not terminate");
        t += 10000;
        st = applyAdvance(st, { now: t, int });
        if (st.phase === "playing") assert.equal(total(st), 52);
      }
      assert.ok(st.winner);
      assert.equal(placements(st).length, 3);
    }
  });
}

test("hard bot beats easy bot clearly over many games", () => {
  let hardWins = 0, games = 60;
  for (let g = 0; g < games; g++) {
    const int = lcg(g * 31 + 5);
    let t = 0;
    let st = createMatch([{ uid: "hard", bot: true, difficulty: "hard" }, { uid: "easy", bot: true, difficulty: "easy" }], { scoreLimit: 100, penalty: 30 }, { now: 0, int });
    let guard = 0;
    while (st.phase !== "finished" && guard++ < 20000) { t += 10000; st = applyAdvance(st, { now: t, int }); }
    if (st.winner === "hard") hardWins++;
  }
  assert.ok(hardWins / games > 0.6, `hard won ${hardWins}/${games}`);
});

test("hand totals", () => {
  assert.equal(handTotal([{ rank: "A", pts: 1 }, { rank: "K", pts: 10 }], "K"), 1);
});
