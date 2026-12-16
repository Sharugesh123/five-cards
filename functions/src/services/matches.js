import { E, AppError } from "../lib/errors.js";
import { ABORT } from "../lib/store.js";
import { REACTION_EMOJI, REACTION_PHRASES } from "../lib/validate.js";
import { createMatch, applyMove, applyAdvance, applyTimeout, forfeit, projectPublic, projectHands, placements } from "../engine/game.js";
import { EngineError } from "../engine/errors.js";
import { ratingDeltas, tierOf, START_RATING } from "../ranking.js";
import { COIN_CAPS } from "../catalog.js";
import { notify } from "./context.js";
import { evaluateAchievements, levelOf } from "./users.js";

export const BOT_NAMES = ["Anu", "Priya", "Rajan", "Kumar", "Devi", "Siva", "Mani", "Arun", "Lakshmi", "Vikram", "Nisha", "Rahul", "Sunita", "Amit", "Kavya", "Rohit", "Meera", "Sanjay", "Pooja", "Vishal", "Sneha"];
const dayKey = (ms) => new Date(ms).toISOString().slice(0, 10);
const engCtx = (ctx) => ({ now: ctx.now(), int: ctx.int });

/** Create a match. seats: [{uid, name, avatar, bot?, difficulty?, rating?}]. Returns matchId. */
export async function startMatch(ctx, { seats, settings, mode, roomId = null }) {
  const st = createMatch(seats.map((s) => ({ uid: s.uid, bot: !!s.bot, difficulty: s.difficulty })), settings, engCtx(ctx));
  const id = ctx.store.push("matches");
  const humans = seats.filter((s) => !s.bot);
  const upd = {
    [`matches/${id}/secret`]: JSON.stringify(st),
    [`matches/${id}/meta`]: {
      mode, roomId, createdAt: ctx.now(), status: "playing",
      players: Object.fromEntries(humans.map((s) => [s.uid, true])),
      seats: Object.fromEntries(seats.map((s) => [s.uid, { name: s.name, avatar: s.avatar || "a01", bot: !!s.bot, difficulty: s.difficulty || null, cardSkin: s.cardSkin || "skin-classic" }])),
      ranked: mode === "ranked",
      startRating: Object.fromEntries(humans.map((s) => [s.uid, s.rating ?? START_RATING])),
    },
    [`activeMatches/${id}`]: ctx.now(),
  };
  for (const s of humans) upd[`users/${s.uid}/private/activeMatch`] = id;
  await ctx.store.update(upd);
  await project(ctx, id, st);
  return id;
}

export function botSeats(ctx, count, difficulty, taken = new Set()) {
  const pool = BOT_NAMES.filter((n) => !taken.has(n));
  const out = [];
  for (let i = 0; i < count; i++) {
    const name = pool.splice(ctx.int(pool.length), 1)[0];
    out.push({ uid: `bot_${i + 1}`, name, avatar: `a${String(1 + ctx.int(16)).padStart(2, "0")}`, bot: true, difficulty });
  }
  return out;
}

/** Write what each audience may see. Version-guarded so out-of-order writes can't roll the table back. */
export async function project(ctx, id, st) {
  const pub = projectPublic(st);
  await ctx.store.tx(`matches/${id}/pub`, (cur) => {
    if (cur && JSON.parse(cur).v > pub.v) return ABORT;
    return JSON.stringify(pub);
  });
  const hands = projectHands(st);
  const humans = st.players.filter((u) => !st.bots[u]);
  for (const u of humans) {
    const path = `matches/${id}/hands/${u}`;
    if (!hands[u]) { await ctx.store.set(path, JSON.stringify({ v: st.v, cards: [] })); continue; }
    await ctx.store.tx(path, (cur) => (cur && JSON.parse(cur).v > st.v ? ABORT : JSON.stringify({ v: st.v, cards: hands[u] })));
  }
}

async function assertMember(ctx, id, uid) {
  if (!(await ctx.store.get(`matches/${id}/meta/players/${uid}`))) throw E.denied("You are not part of this match");
}

/** Atomically read-modify-write the secret state. fn returns a new state, or null for "nothing to do". */
async function mutate(ctx, id, fn) {
  let next = null;
  const r = await ctx.store.tx(`matches/${id}/secret`, (cur) => {
    const out = fn(JSON.parse(cur));
    if (!out) return ABORT;
    next = out;
    return JSON.stringify(out);
  }, { must: true });
  if (!next) return { st: JSON.parse(r.value), changed: false };
  await project(ctx, id, next);
  if (next.phase === "finished") await finalize(ctx, id, next);
  return { st: next, changed: true };
}

const mapEngine = (e) => (e instanceof EngineError ? new AppError(e.code === "not-your-turn" ? "failed-precondition" : "invalid-argument", e.message) : e);

export async function submitMove(ctx, uid, { matchId, expectedVersion, move }) {
  await assertMember(ctx, matchId, uid);
  try {
    const { st } = await mutate(ctx, matchId, (s) => {
      if (s.bots[uid] || !s.players.includes(uid)) throw E.denied();
      if (s.v !== expectedVersion) throw E.stale("The table changed — your move was not applied");
      return applyMove(s, uid, move, engCtx(ctx));
    });
    return { v: st.v };
  } catch (e) { throw mapEngine(e); }
}

/** Anyone at the table may call this; the server only acts if something is genuinely due (bot move, expired timer, next round). */
export async function advance(ctx, uid, { matchId }) {
  await assertMember(ctx, matchId, uid);
  return advanceInternal(ctx, matchId);
}

export async function advanceInternal(ctx, matchId) {
  try {
    const { changed, st } = await mutate(ctx, matchId, (s) => {
      const c = engCtx(ctx);
      if (s.phase === "finished") return null;
      try {
        if (s.phase === "roundEnd") return applyAdvance(s, c);
        const cur = s.active[s.turnIdx];
        if (s.bots[cur]) return applyAdvance(s, c);
        return applyTimeout(s, c);
      } catch (e) {
        if (e instanceof EngineError && (e.code === "too-early" || e.code === "not-bot")) return null;
        throw e;
      }
    });
    return { changed, v: st.v };
  } catch (e) { throw mapEngine(e); }
}

export async function leaveMatch(ctx, uid, { matchId }) {
  await assertMember(ctx, matchId, uid);
  try {
    const { st } = await mutate(ctx, matchId, (s) => {
      if (s.phase === "finished" || !s.active.includes(uid)) return null;
      return forfeit(s, uid, engCtx(ctx));
    });
    await ctx.store.set(`users/${uid}/private/activeMatch`, null);
    return { v: st.v };
  } catch (e) { throw mapEngine(e); }
}

export async function sendReaction(ctx, uid, { matchId, kind, value }) {
  await assertMember(ctx, matchId, uid);
  const ok = kind === "emoji" ? REACTION_EMOJI.includes(value) : REACTION_PHRASES.includes(value);
  if (!ok) throw E.bad("Unknown reaction");
  await ctx.store.set(`matches/${matchId}/reactions/${uid}`, { kind, value, at: ctx.now(), n: ctx.int(1e9) });
  return { ok: true };
}

/** Rewards, ranking, history. Exactly-once via a compare-and-set flag. */
export async function finalize(ctx, id, st) {
  const claim = await ctx.store.tx(`matches/${id}/meta/finalized`, (cur) => (cur ? ABORT : ctx.now()));
  if (!claim.committed) return;
  const meta = await ctx.store.get(`matches/${id}/meta`);
  const order = placements(st);
  const humans = order.filter((u) => !st.bots[u]);
  const n = order.length;
  const today = dayKey(ctx.now());
  const hardBot = Object.values(st.bots).some((b) => b.difficulty === "hard");
  const rankedOk = meta.ranked && humans.length === n && n >= 2;
  const ratings = {};
  for (const u of humans) ratings[u] = (await ctx.store.get(`users/${u}/profile/rating`)) ?? START_RATING;
  const deltas = rankedOk ? ratingDeltas(humans.map((u) => ({ uid: u, rating: ratings[u] })), order) : {};

  for (const u of humans) {
    const place = order.indexOf(u) + 1, won = u === st.winner;
    const mode = meta.mode;
    const base = mode === "ranked" ? (won ? 80 : place === 2 ? 30 : 15) : mode === "practice" ? (won ? 15 : 5) : 0;
    const xp = mode === "private" ? (won ? 20 : 10) : won ? 50 : 25;
    let paid = 0;
    await ctx.store.tx(`users/${u}/private`, (p) => {
      if (!p) return ABORT;
      const caps = p.caps?.day === today ? { ...p.caps } : { day: today, match: 0, bot: 0 };
      let coins = base;
      if (mode === "practice") coins = Math.min(coins, COIN_CAPS.botPerDay - caps.bot);
      coins = Math.max(0, Math.min(coins, COIN_CAPS.matchesPerDay - caps.match));
      if (mode === "practice") caps.bot += coins;
      caps.match += coins;
      paid = coins;
      const s = p.stats || {};
      const mine = st.history.filter((h) => h.claimer === u);
      const curStreak = won ? (s.curStreak || 0) + 1 : 0;
      return {
        ...p, coins: (p.coins || 0) + coins, xp: (p.xp || 0) + xp, caps,
        stats: {
          games: (s.games || 0) + 1, wins: (s.wins || 0) + (won ? 1 : 0), curStreak, bestStreak: Math.max(s.bestStreak || 0, curStreak),
          correctShows: (s.correctShows || 0) + mine.filter((h) => h.won).length, wrongShows: (s.wrongShows || 0) + mine.filter((h) => !h.won).length,
          hardBotWins: (s.hardBotWins || 0) + (won && hardBot ? 1 : 0),
        },
        activeMatch: null,
      };
    }, { must: true });
    const prof = (await ctx.store.get(`users/${u}/profile`)) || {};
    const priv = (await ctx.store.get(`users/${u}/private`)) || {};
    const rating = ratings[u] + (deltas[u] || 0);
    const profPatch = { games: (prof.games || 0) + 1, wins: (prof.wins || 0) + (won ? 1 : 0), level: levelOf(priv.xp || 0) };
    if (rankedOk) { profPatch.rating = rating; profPatch.tier = tierOf(rating); }
    const upd = { [`users/${u}/profile`]: { ...prof, ...profPatch } };
    upd[`users/${u}/history/${id}`] = {
      at: ctx.now(), mode, place, of: n, won, ratingDelta: deltas[u] ?? 0, coins: paid, xp,
      rounds: st.round, finalScore: st.scores[u], opponents: order.filter((o) => o !== u).map((o) => meta.seats[o].name),
    };
    const suspended = (await ctx.store.get(`users/${u}/private/status/suspended`)) === true;
    if (rankedOk && !prof.guest && !suspended) upd[`leaderboard/${u}`] = { name: prof.name, avatar: prof.avatar, rating, tier: tierOf(rating), wins: profPatch.wins, games: profPatch.games };
    await ctx.store.update(upd);
    await notify(ctx, u, { type: "match", title: won ? "Victory!" : `Finished #${place}`, body: `+${paid} coins · +${xp} XP${rankedOk ? ` · ${deltas[u] >= 0 ? "+" : ""}${deltas[u]} rating` : ""}` });
    await evaluateAchievements(ctx, u);
  }
  await ctx.store.update({ [`matches/${id}/meta/status`]: "finished", [`activeMatches/${id}`]: null });
}

/** Called on login/reconnect so the client can resume a match; clears stale pointers. */
export async function getActive(ctx, uid) {
  const id = await ctx.store.get(`users/${uid}/private/activeMatch`);
  if (!id) return { matchId: null };
  const status = await ctx.store.get(`matches/${id}/meta/status`);
  if (status !== "playing") { await ctx.store.set(`users/${uid}/private/activeMatch`, null); return { matchId: null }; }
  return { matchId: id };
}
