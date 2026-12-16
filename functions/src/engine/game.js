// Authoritative, pure game engine. No I/O, no clock, no global randomness: callers inject ctx = { now, int }.
// Every exported transition clones state, validates, and returns a NEW state. It throws EngineError on any
// illegal input, so a malicious client can never put the game into an invalid state.
import { HAND_SIZE, MIN_PLAYERS, MAX_PLAYERS, DEFAULTS, LIMITS, MAX_CONSECUTIVE_TIMEOUTS, BOT_THINK_MS } from "./constants.js";
import { makeDeck, handTotal } from "./deck.js";
import { shuffle, secureInt } from "./rng.js";
import { EngineError } from "./errors.js";
import { chooseBotMove } from "./bot.js";

const ROUND_END_MS = 9000;
const clone = (o) => structuredClone(o);
const defCtx = (ctx = {}) => ({ now: ctx.now ?? Date.now(), int: ctx.int ?? secureInt });

export function normaliseSettings(s = {}) {
  const out = { ...DEFAULTS, ...s };
  for (const k of Object.keys(LIMITS)) {
    const [lo, hi] = LIMITS[k];
    if (!Number.isInteger(out[k]) || out[k] < lo || out[k] > hi) throw new EngineError("bad-settings", `${k} out of range`);
  }
  return { scoreLimit: out.scoreLimit, penalty: out.penalty, turnSeconds: out.turnSeconds };
}

/** players: [{ uid, bot?: boolean, difficulty?: 'easy'|'medium'|'hard' }] in seat order. */
export function createMatch(players, settings, ctx) {
  const c = defCtx(ctx);
  if (!Array.isArray(players) || players.length < MIN_PLAYERS || players.length > MAX_PLAYERS)
    throw new EngineError("bad-players", `need ${MIN_PLAYERS}-${MAX_PLAYERS} players`);
  const uids = players.map((p) => p.uid);
  if (new Set(uids).size !== uids.length) throw new EngineError("bad-players", "duplicate player");
  const st = {
    v: 0,
    settings: normaliseSettings(settings),
    players: uids,
    bots: Object.fromEntries(players.filter((p) => p.bot).map((p) => [p.uid, { difficulty: p.difficulty || "medium" }])),
    phase: "playing",
    round: 0,
    active: [...uids],
    eliminated: [],
    scores: Object.fromEntries(uids.map((u) => [u, 0])),
    timeouts: Object.fromEntries(uids.map((u) => [u, 0])),
    history: [],
    roundResult: null,
    winner: null,
    seq: 0,
    lastMove: null,
    stock: [], pile: [], hands: {}, wild: null, turnIdx: 0, deadline: 0, botAt: null, nextAt: null,
  };
  return dealRound(st, c, 1);
}

function setTurn(st, c) {
  const cur = st.active[st.turnIdx];
  st.deadline = c.now + st.settings.turnSeconds * 1000;
  st.botAt = st.bots[cur] ? c.now + BOT_THINK_MS : null;
}

function dealRound(prev, c, roundNo) {
  const st = clone(prev);
  const a = st.active;
  const deck = shuffle(makeDeck(), c.int);
  const wild = deck[0];                     // revealed, out of play (as in 1.x)
  const rest = deck.slice(1);
  const hands = {};
  let cur = 0;
  for (const u of a) { hands[u] = rest.slice(cur, cur + HAND_SIZE); cur += HAND_SIZE; }
  st.round = roundNo;
  st.wild = wild;
  st.pile = [rest[cur]];
  st.stock = rest.slice(cur + 1);
  st.hands = hands;
  st.phase = "playing";
  st.roundResult = null;
  st.nextAt = null;
  st.roundMoves = 0;
  st.turnIdx = roundNo % a.length;          // same start-seat rule as 1.x
  st.v += 1;
  setTurn(st, c);
  return st;
}

const assertPlaying = (st) => { if (st.phase !== "playing") throw new EngineError("not-playing", "no round in progress"); };
const curUid = (st) => st.active[st.turnIdx];

function advanceTurn(st, c) {
  st.turnIdx = (st.turnIdx + 1) % st.active.length;
  setTurn(st, c);
}

function drawFromStock(st, c) {
  if (!st.stock.length) {
    if (st.pile.length <= 1) throw new EngineError("stock-empty", "no cards left to draw");
    const top = st.pile[st.pile.length - 1];
    st.stock = shuffle(st.pile.slice(0, -1), c.int);
    st.pile = [top];
  }
  return st.stock.shift();
}

/** move: { type:'swap', source:'stock'|'pile', drop:[cardId,...] } | { type:'show' } */
export function applyMove(prev, uid, move, ctx) {
  const c = defCtx(ctx);
  assertPlaying(prev);
  if (curUid(prev) !== uid) throw new EngineError("not-your-turn", "not your turn");
  const st = clone(prev);
  if (move?.type === "show") return resolveShow(st, uid, c);
  if (move?.type !== "swap") throw new EngineError("bad-move", "unknown move");
  if (move.source !== "stock" && move.source !== "pile") throw new EngineError("bad-move", "bad source");
  const ids = move.drop;
  if (!Array.isArray(ids) || ids.length < 1 || ids.length > HAND_SIZE || new Set(ids).size !== ids.length)
    throw new EngineError("bad-move", "bad drop selection");
  const hand = st.hands[uid];
  const dropping = ids.map((id) => hand.find((h) => h.id === id));
  if (dropping.some((x) => !x)) throw new EngineError("bad-move", "card not in hand");
  if (new Set(dropping.map((x) => x.rank)).size !== 1) throw new EngineError("bad-move", "drops must share a rank");

  let drew;
  if (move.source === "stock") drew = drawFromStock(st, c);
  else {
    if (!st.pile.length) throw new EngineError("pile-empty", "discard pile is empty");
    drew = st.pile.pop();
  }
  const dropSet = new Set(ids);
  st.hands[uid] = [...hand.filter((h) => !dropSet.has(h.id)), drew];
  st.pile.push(...dropping);                // draw happens before discard, exactly as in 1.x
  st.timeouts[uid] = 0;
  st.roundMoves += 1;
  st.seq += 1;
  st.lastMove = { seq: st.seq, uid, type: "swap", source: move.source, dropCount: dropping.length, ts: c.now };
  st.v += 1;
  advanceTurn(st, c);
  return st;
}

function resolveShow(st, claimer, c) {
  const wr = st.wild.rank;
  const results = st.active.map((u) => ({ uid: u, hand: st.hands[u], pts: handTotal(st.hands[u], wr) }));
  const low = Math.min(...results.map((r) => r.pts));
  const claimerPts = results.find((r) => r.uid === claimer).pts;
  const won = claimerPts === low;           // ties go to the claimer, as in 1.x
  const gained = Object.fromEntries(st.players.map((u) => [u, 0]));
  if (won) results.forEach((r) => { if (r.uid !== claimer) gained[r.uid] = r.pts; });
  else gained[claimer] = st.settings.penalty;
  for (const u of st.players) st.scores[u] += gained[u];

  const justElim = st.active.filter((u) => st.scores[u] >= st.settings.scoreLimit);
  st.history.push({ round: st.round, claimer, won, gained });
  st.timeouts[claimer] = 0;
  st.seq += 1;
  st.lastMove = { seq: st.seq, uid: claimer, type: "show", ts: c.now };
  st.roundResult = { round: st.round, claimer, won, claimerPts, lowestPts: low, results, gained, justElim, scores: { ...st.scores } };
  for (const u of justElim) st.eliminated.push({ uid: u, round: st.round });
  st.active = st.active.filter((u) => !justElim.includes(u));
  st.v += 1;
  st.botAt = null;
  if (st.active.length <= 1) return finish(st, c, st.active[0] ?? lowestScorer(st));
  st.phase = "roundEnd";
  st.nextAt = c.now + ROUND_END_MS;
  return st;
}

const lowestScorer = (st) => [...st.players].sort((a, b) => st.scores[a] - st.scores[b])[0];

function finish(st, c, winner) {
  st.phase = "finished";
  st.winner = winner;
  st.botAt = null; st.nextAt = null; st.deadline = 0;
  st.hands = {};                               // never keep hidden hands around after the match
  st.v += 1;
  return st;
}

/** Final standings best→worst: winner, then later eliminations, ties broken by lower score. */
export function placements(st) {
  const elimRound = Object.fromEntries(st.eliminated.map((e) => [e.uid, e.round]));
  const key = (u) => (u === st.winner ? Infinity : elimRound[u] ?? st.round);
  return [...st.players].sort((a, b) => key(b) - key(a) || st.scores[a] - st.scores[b]);
}

/** Skip the current player when their timer has run out. Server-checked against the injected clock. */
export function applyTimeout(prev, ctx) {
  const c = defCtx(ctx);
  assertPlaying(prev);
  if (c.now < prev.deadline) throw new EngineError("too-early", "turn timer has not expired");
  const st = clone(prev);
  const u = curUid(st);
  st.timeouts[u] = (st.timeouts[u] || 0) + 1;
  st.seq += 1;
  st.lastMove = { seq: st.seq, uid: u, type: "timeout", ts: c.now };
  st.v += 1;
  if (st.timeouts[u] >= MAX_CONSECUTIVE_TIMEOUTS && !st.bots[u]) return forfeit(st, u, c, true);
  advanceTurn(st, c);
  return st;
}

/** Player leaves / is removed. Their hand goes under the discard top so no cards vanish. */
export function forfeit(prev, uid, ctx, alreadyCloned = false) {
  const c = defCtx(ctx);
  if (prev.phase === "finished") throw new EngineError("finished", "match is over");
  const st = alreadyCloned ? prev : clone(prev);
  const idx = st.active.indexOf(uid);
  if (idx === -1) throw new EngineError("not-active", "player is not active");
  const wasCurrent = idx === st.turnIdx;
  if (st.hands[uid]) { st.pile = [...st.hands[uid], ...st.pile]; delete st.hands[uid]; }
  st.active.splice(idx, 1);
  st.eliminated.push({ uid, round: st.round, forfeit: true });
  st.v += 1;
  if (st.active.length <= 1) return finish(st, c, st.active[0] ?? lowestScorer(st));
  if (idx < st.turnIdx) st.turnIdx -= 1;
  if (wasCurrent) { st.turnIdx = idx % st.active.length; if (st.phase === "playing") setTurn(st, c); }
  st.turnIdx %= st.active.length;
  return st;
}

/** Server-driven progression: bot move after its think-time, or next round after the results screen. */
export function applyAdvance(prev, ctx) {
  const c = defCtx(ctx);
  if (prev.phase === "roundEnd") {
    if (prev.nextAt == null || c.now < prev.nextAt) throw new EngineError("too-early", "not yet");
    return dealRound(prev, c, prev.round + 1);
  }
  assertPlaying(prev);
  const u = curUid(prev);
  if (!prev.bots[u]) throw new EngineError("not-bot", "current player is human");
  if (prev.botAt == null || c.now < prev.botAt) throw new EngineError("too-early", "bot is still thinking");
  const view = botView(prev, u);
  const mv = chooseBotMove(view, prev.bots[u].difficulty, c.int);
  if (mv.type === "swap" && mv.source === "stock" && !prev.stock.length && prev.pile.length <= 1) mv.source = "pile";
  return applyMove(prev, u, mv, c);
}

// Only information a human at the table could legally see.
function botView(st, uid) {
  return {
    hand: st.hands[uid], wild: st.wild, pileTop: st.pile[st.pile.length - 1] ?? null, pileSize: st.pile.length,
    stockSize: st.stock.length, scores: st.scores, limit: st.settings.scoreLimit, penalty: st.settings.penalty,
    me: uid, roundMoves: st.roundMoves, seats: st.active.length, handCounts: Object.fromEntries(st.active.map((p) => [p, st.hands[p].length])),
  };
}

// ── Projections: what is allowed to leave the server ────────────────────────────────────────────
export function projectPublic(st) {
  return {
    v: st.v, phase: st.phase, round: st.round, settings: st.settings, players: st.players,
    bots: Object.fromEntries(Object.keys(st.bots).map((u) => [u, true])),
    active: st.active, eliminated: st.eliminated, scores: st.scores, wild: st.wild,
    stockCount: st.stock.length, pileTop: st.pile[st.pile.length - 1] ?? null, pileCount: st.pile.length,
    handCounts: Object.fromEntries(st.active.map((u) => [u, st.hands[u]?.length ?? 0])),
    turnUid: st.phase === "playing" ? curUid(st) : null,
    deadline: st.phase === "playing" ? st.deadline : null,
    botAt: st.phase === "playing" ? st.botAt : null,
    nextAt: st.phase === "roundEnd" ? st.nextAt : null,
    lastMove: st.lastMove,
    // Opponent hands are revealed ONLY inside roundResult, i.e. after the round is over.
    roundResult: st.phase === "playing" ? null : st.roundResult,
    history: st.history, winner: st.winner,
  };
}

export function projectHands(st) {
  if (st.phase !== "playing") return {};
  return Object.fromEntries(st.active.filter((u) => !st.bots[u]).map((u) => [u, st.hands[u]]));
}
