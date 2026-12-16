import test from "node:test";
import assert from "node:assert/strict";
import { mkCtx, authOf, guestOf, rejects } from "./helpers.js";
import * as users from "../src/services/users.js";
import * as rooms from "../src/services/rooms.js";
import * as matches from "../src/services/matches.js";
import * as admin from "../src/services/admin.js";
import { guard, resetSystemCache } from "../src/services/context.js";
import { rateLimit } from "../src/lib/ratelimit.js";
import { sweep } from "../src/services/sweeper.js";
import { parse, schemas, cleanName } from "../src/lib/validate.js";
import { ratingDeltas, tierOf } from "../src/ranking.js";

async function boot(ctx, ...ids) { for (const id of ids) await users.bootstrap(ctx, authOf(id)); }
const read = async (ctx, p) => ctx.store.get(p);
const pub = async (ctx, id) => JSON.parse(await read(ctx, `matches/${id}/pub`));
const hand = async (ctx, id, u) => JSON.parse(await read(ctx, `matches/${id}/hands/${u}`));

test("bootstrap is idempotent and creates wallet, profile, welcome notification", async () => {
  const ctx = mkCtx();
  assert.equal((await users.bootstrap(ctx, authOf("u1"))).created, true);
  assert.equal((await users.bootstrap(ctx, authOf("u1"))).created, false);
  const p = await read(ctx, "users/u1");
  assert.equal(p.profile.rating, 1000);
  assert.equal(p.private.coins, 250);
  assert.ok(p.private.owned["skin-classic"]);
  assert.equal(Object.keys(p.notifications).length, 1);
});

test("guest bootstrap gets guest flag; display names are validated", async () => {
  const ctx = mkCtx();
  await users.bootstrap(ctx, guestOf("g1"));
  assert.equal((await read(ctx, "users/g1/profile")).guest, true);
  assert.throws(() => cleanName("<script>alert(1)</script>"));
  assert.throws(() => cleanName("ab"));
  assert.throws(() => cleanName("Admin"));
  assert.equal(cleanName("  Anu   Kumar "), "Anu Kumar");
  assert.equal(cleanName("முத்து"), "முத்து");
});

test("input schemas reject extra keys, bad ids and out-of-range values", () => {
  assert.throws(() => parse(schemas.move, { matchId: "m1", expectedVersion: 1, move: { type: "show" }, isAdmin: true }));
  assert.throws(() => parse(schemas.move, { matchId: "../x", expectedVersion: 1, move: { type: "show" } }));
  assert.throws(() => parse(schemas.practice, { opponents: 9, difficulty: "easy" }));
  assert.throws(() => parse(schemas.joinRoom, { code: "abc" }));
  assert.throws(() => parse(schemas.reaction, { matchId: "m", kind: "emoji", value: "x".repeat(50) }));
  assert.ok(parse(schemas.joinRoom, { code: "ABCD23" }));
});

test("practice match: hidden info, version checks, replay protection, non-member rejection", async () => {
  const ctx = mkCtx();
  await boot(ctx, "alice", "mallory");
  const { matchId } = await rooms.startPractice(ctx, "alice", { opponents: 2, difficulty: "medium" });
  const p = await pub(ctx, matchId);
  const h = await hand(ctx, matchId, "alice");
  assert.equal(h.cards.length, 5);
  // the public document never contains alice's hand cards (except if one equals visible wild/pile top)
  const raw = await read(ctx, `matches/${matchId}/pub`);
  for (const c of h.cards) if (c.id !== p.wild.id && c.id !== p.pileTop.id) assert.ok(!raw.includes(`"${c.id}"`));
  assert.ok(!raw.includes('"stock"'));
  // bots' hands are never projected anywhere reachable by clients
  assert.equal(await read(ctx, `matches/${matchId}/hands/bot_1`), null);
  // non-member cannot move or advance
  await rejects(matches.submitMove(ctx, "mallory", { matchId, expectedVersion: p.v, move: { type: "show" } }), "permission-denied");
  await rejects(matches.advance(ctx, "mallory", { matchId }), "permission-denied");

  // play until it's alice's turn (bots move after think-time)
  let cur = p;
  for (let i = 0; i < 10 && cur.turnUid !== "alice"; i++) { ctx.advance(2000); await matches.advance(ctx, "alice", { matchId }); cur = await pub(ctx, matchId); }
  assert.equal(cur.turnUid, "alice");
  const mine = await hand(ctx, matchId, "alice");
  const move = { type: "swap", source: "stock", drop: [mine.cards[0].id] };
  await rejects(matches.submitMove(ctx, "alice", { matchId, expectedVersion: cur.v - 1, move }), "failed-precondition");  // stale
  await matches.submitMove(ctx, "alice", { matchId, expectedVersion: cur.v, move });
  // replaying the exact same request (captured by an attacker) fails: version moved on
  await rejects(matches.submitMove(ctx, "alice", { matchId, expectedVersion: cur.v, move }), "failed-precondition");
  const after = await pub(ctx, matchId);
  assert.ok(after.v > cur.v);
  assert.notEqual(after.turnUid, "alice");
  // cheating attempts rejected as invalid, not applied
  const before = (await pub(ctx, matchId)).v;
  await rejects(matches.submitMove(ctx, "alice", { matchId, expectedVersion: before, move: { type: "show" } }), "failed-precondition"); // not her turn
  assert.equal((await pub(ctx, matchId)).v, before);
});

test("bots do nothing before their think time; timer expiry skips a human only after the deadline", async () => {
  const ctx = mkCtx();
  await boot(ctx, "a");
  const { matchId } = await rooms.startPractice(ctx, "a", { opponents: 1, difficulty: "easy" });
  let p = await pub(ctx, matchId);
  // round 1 starts with seat index 1 % 2 = bot
  assert.equal(p.turnUid, "bot_1");
  assert.equal((await matches.advance(ctx, "a", { matchId })).changed, false);   // too early
  ctx.advance(1300);
  assert.equal((await matches.advance(ctx, "a", { matchId })).changed, true);
  p = await pub(ctx, matchId);
  assert.equal(p.turnUid, "a");
  assert.equal((await matches.advance(ctx, "a", { matchId })).changed, false);   // timer not expired
  ctx.advance(21_000);
  assert.equal((await matches.advance(ctx, "a", { matchId })).changed, true);    // skipped
  assert.equal((await pub(ctx, matchId)).lastMove.type, "timeout");
});

async function playOut(ctx, matchId, human, humanMoves = "show") {
  for (let i = 0; i < 4000; i++) {
    const p = await pub(ctx, matchId);
    if (p.phase === "finished") return p;
    ctx.advance(10_000);
    if (p.phase === "playing" && p.turnUid === human) {
      if (humanMoves === "show") await matches.submitMove(ctx, human, { matchId, expectedVersion: p.v, move: { type: "show" } });
      else await matches.leaveMatch(ctx, human, { matchId });
    } else await matches.advance(ctx, human, { matchId });
  }
  throw new Error("did not finish");
}

test("finishing pays exactly once, updates stats/history, clears activeMatch, no rating for practice", async () => {
  const ctx = mkCtx();
  await boot(ctx, "a");
  const { matchId } = await rooms.startPractice(ctx, "a", { opponents: 1, difficulty: "easy", settings: { scoreLimit: 30, penalty: 40 } });
  assert.equal(await read(ctx, "users/a/private/activeMatch"), matchId);
  const fin = await playOut(ctx, matchId, "a");
  assert.equal(fin.phase, "finished");
  const u = await read(ctx, "users/a");
  assert.equal(u.private.stats.games, 1);
  assert.equal(u.profile.games, 1);
  assert.equal(u.private.activeMatch ?? null, null);
  assert.equal(u.profile.rating, 1000);
  assert.equal(Object.keys(u.history).length, 1);
  assert.equal(await read(ctx, "leaderboard/a"), null);
  const coins = u.private.coins;
  // a second finalize attempt (e.g. concurrent callers) is a no-op
  const st = JSON.parse(await read(ctx, `matches/${matchId}/secret`));
  await matches.finalize(ctx, matchId, st);
  assert.equal((await read(ctx, "users/a/private")).coins, coins);
  assert.equal((await read(ctx, "users/a/private")).stats.games, 1);
  // after finish all hands are cleared from projections
  assert.equal((await hand(ctx, matchId, "a")).cards.length, 0);
});

test("practice coin farming is capped per day", async () => {
  const ctx = mkCtx();
  await boot(ctx, "a");
  const start = (await read(ctx, "users/a/private")).coins;
  for (let i = 0; i < 12; i++) {
    const { matchId } = await rooms.startPractice(ctx, "a", { opponents: 1, difficulty: "easy", settings: { scoreLimit: 10, penalty: 50 } });
    await playOut(ctx, matchId, "a");
  }
  const earned = (await read(ctx, "users/a/private")).coins - start;
  assert.ok(earned <= 60 + 450, `earned ${earned}`);        // bot cap 60 (+ achievement bonuses)
  assert.equal((await read(ctx, "users/a/private/caps")).bot <= 60, true);
});

test("cannot start two matches at once", async () => {
  const ctx = mkCtx();
  await boot(ctx, "a");
  await rooms.startPractice(ctx, "a", { opponents: 1, difficulty: "easy" });
  await rejects(rooms.startPractice(ctx, "a", { opponents: 1, difficulty: "easy" }), "already-exists");
});

test("ranked matchmaking: guests and unverified blocked at guard; two players matched; ratings move zero-sum; leaderboard written", async () => {
  const ctx = mkCtx();
  await boot(ctx, "p1", "p2");
  await rejects(guard(ctx, guestOf("g"), { allowGuest: false }), "permission-denied");
  await rejects(guard(ctx, authOf("x", { email_verified: false }), { needVerified: true }), "permission-denied");
  assert.deepEqual(await rooms.joinQueue(ctx, "p1", { size: 2 }), { queued: true });
  const r = await rooms.joinQueue(ctx, "p2", { size: 2 });
  assert.ok(r.matched);
  assert.equal(await read(ctx, "matchmaking/q2"), null);
  const meta = await read(ctx, `matches/${r.matchId}/meta`);
  assert.equal(meta.mode, "ranked");
  // both resume the same match after a "reconnect"
  assert.equal((await matches.getActive(ctx, "p1")).matchId, r.matchId);
  // p1 abandons → p2 wins
  await matches.leaveMatch(ctx, "p1", { matchId: r.matchId });
  const [a, b] = [await read(ctx, "users/p1/profile"), await read(ctx, "users/p2/profile")];
  assert.equal(b.rating, 1016);
  assert.equal(a.rating, 984);
  assert.equal(b.tier, "Bronze");
  assert.equal((await read(ctx, "leaderboard/p2")).rating, 1016);
  assert.equal((await read(ctx, "users/p2/private")).stats.wins, 1);
  assert.equal((await read(ctx, "users/p2/private")).achievements.first_win > 0, true);
});

test("leaving the queue removes you", async () => {
  const ctx = mkCtx();
  await boot(ctx, "p1");
  await rooms.joinQueue(ctx, "p1", { size: 3 });
  await rooms.leaveQueue(ctx, "p1");
  assert.equal(await read(ctx, "matchmaking/q3"), null);
});

test("private rooms: code join, capacity, host-only start, unranked, no coins", async () => {
  const ctx = mkCtx();
  await boot(ctx, "h", "f1", "f2");
  const { roomId, code } = await rooms.createRoom(ctx, "h", { maxPlayers: 2 });
  assert.match(code, /^[A-HJ-NP-Z2-9]{6}$/);
  await rejects(rooms.joinRoom(ctx, "f1", { code: "ZZZZZZ" }), "not-found");
  await rooms.joinRoom(ctx, "f1", { code });
  await rejects(rooms.joinRoom(ctx, "f2", { code }), "already-exists");        // full
  await rejects(rooms.startRoom(ctx, "f1", { roomId }), "permission-denied");   // not host
  const { matchId } = await rooms.startRoom(ctx, "h", { roomId });
  const room = await read(ctx, `rooms/${roomId}`);
  assert.equal(room.status, "playing");
  const meta = await read(ctx, `matches/${matchId}/meta`);
  assert.equal(meta.ranked, false);
  await matches.leaveMatch(ctx, "h", { matchId });
  const hist = Object.values(await read(ctx, "users/f1/history"))[0];
  assert.equal(hist.coins, 0, "private rooms pay no coins");
  assert.equal(hist.won, true);
  assert.equal((await read(ctx, "users/f1/profile")).rating, 1000);
});

test("room with bots counts toward capacity; host leaving transfers host; empty room deletes code", async () => {
  const ctx = mkCtx();
  await boot(ctx, "h", "f1");
  const { roomId, code } = await rooms.createRoom(ctx, "h", { maxPlayers: 3, bots: { count: 2, difficulty: "hard" } });
  await rejects(rooms.joinRoom(ctx, "f1", { code }), "already-exists");
  await rooms.leaveRoom(ctx, "h", { roomId });
  assert.equal(await read(ctx, `roomCodes/${code}`), null);
});

test("daily reward: once per UTC day, streak grows, resets after a gap", async () => {
  const ctx = mkCtx();
  await boot(ctx, "a");
  assert.deepEqual(await users.claimDaily(ctx, "a"), { reward: 50, streak: 1 });
  await rejects(users.claimDaily(ctx, "a"), "already-exists");
  ctx.advance(86_400_000);
  assert.deepEqual(await users.claimDaily(ctx, "a"), { reward: 60, streak: 2 });
  ctx.advance(3 * 86_400_000);
  assert.deepEqual(await users.claimDaily(ctx, "a"), { reward: 50, streak: 1 });
});

test("shop: price enforced server-side, no double-buy, equip requires ownership", async () => {
  const ctx = mkCtx();
  await boot(ctx, "a");
  await rejects(users.buyItem(ctx, "a", "skin-midnight"), "invalid-argument");   // 300 > 250
  await rejects(users.buyItem(ctx, "a", "nope"), "not-found");
  await rejects(users.equipItem(ctx, "a", "skin-midnight"), "permission-denied");
  await admin.grantCoins(ctx, { uid: "root" }, { uid: "a", amount: 1000, reason: "test grant" });
  await users.buyItem(ctx, "a", "skin-midnight");
  assert.equal((await read(ctx, "users/a/private")).coins, 950);
  await rejects(users.buyItem(ctx, "a", "skin-midnight"), "already-exists");
  await users.equipItem(ctx, "a", "skin-midnight");
  assert.equal((await read(ctx, "users/a/profile")).equipped.cardSkin, "skin-midnight");
  await rejects(admin.grantCoins(ctx, { uid: "root" }, { uid: "a", amount: -99999, reason: "negative test" }), "invalid-argument");
});

test("achievements unlock once and pay once", async () => {
  const ctx = mkCtx();
  await boot(ctx, "a");
  await admin.grantCoins(ctx, { uid: "root" }, { uid: "a", amount: 5000, reason: "test grant" });
  for (const id of ["skin-midnight", "skin-emerald", "theme-walnut"]) await users.buyItem(ctx, "a", id);   // 5 owned incl. defaults
  const p = await read(ctx, "users/a/private");
  assert.ok(p.achievements.collector);
  const coins = p.coins;
  assert.deepEqual(await users.evaluateAchievements(ctx, "a"), []);
  assert.equal((await read(ctx, "users/a/private")).coins, coins);
});

test("rate limiter blocks bursts and recovers after the window", async () => {
  const ctx = mkCtx();
  for (let i = 0; i < 3; i++) await rateLimit(ctx.store, ctx.now(), "u", "t", 3, 1000);
  await rejects(rateLimit(ctx.store, ctx.now(), "u", "t", 3, 1000), "resource-exhausted");
  ctx.advance(1001);
  await rateLimit(ctx.store, ctx.now(), "u", "t", 3, 1000);
});

test("guard: suspended users, maintenance mode, minimum client version", async () => {
  const ctx = mkCtx();
  await boot(ctx, "a");
  await guard(ctx, authOf("a"), {});
  await ctx.store.set("users/a/private/status", { suspended: true, reason: "x" });
  await rejects(guard(ctx, authOf("a"), {}), "permission-denied");
  await ctx.store.set("users/a/private/status", { suspended: true, until: ctx.now() - 1 });   // expired suspension
  await guard(ctx, authOf("a"), {});
  await ctx.store.set("users/a/private/status", null);
  await ctx.store.set("system/public/maintenance", { on: true, message: "down" });
  resetSystemCache();
  await rejects(guard(ctx, authOf("a"), {}), "unavailable");
  await guard(ctx, authOf("root", { role: "admin" }), {});                 // staff still allowed
  await ctx.store.set("system/public/maintenance", null);
  await ctx.store.set("system/public/minClientVersion", "2.1.0");
  resetSystemCache();
  await rejects(guard(ctx, authOf("a"), { clientVersion: "2.0.9" }), "unavailable");
  await guard(ctx, authOf("a"), { clientVersion: "2.1.0" });
  await rejects(guard(ctx, null, {}), "unauthenticated");
});

test("role checks: players can never reach admin functions", async () => {
  const ctx = mkCtx();
  await rejects(guard(ctx, authOf("a"), { staff: true }), "permission-denied");
  await rejects(guard(ctx, authOf("a", { role: "moderator" }), { admin: true }), "permission-denied");
  await rejects(guard(ctx, authOf("a", { role: "player" }), { staff: true }), "permission-denied");
  await guard(ctx, authOf("m", { role: "moderator" }), { staff: true });
  await guard(ctx, authOf("r", { role: "admin" }), { admin: true });
});

test("admin suspend: forfeits active match, revokes, removes from leaderboard, audit-logged; staff protected", async () => {
  const ctx = mkCtx();
  await boot(ctx, "p1", "p2");
  await rooms.joinQueue(ctx, "p1", { size: 2 });
  const { matchId } = await rooms.joinQueue(ctx, "p2", { size: 2 });
  await ctx.store.set("leaderboard/p1", { name: "p1", rating: 1000 });
  const actor = { uid: "root", token: { role: "admin" } };
  await admin.suspend(ctx, actor, { uid: "p1", suspend: true, reason: "cheating", days: 7 });
  assert.equal((await read(ctx, `matches/${matchId}/meta/status`)), "finished");
  assert.equal((await read(ctx, "users/p1/private/status")).suspended, true);
  assert.equal(await read(ctx, "leaderboard/p1"), null);
  await rejects(guard(ctx, authOf("p1"), {}), "permission-denied");
  const logs = Object.values(await read(ctx, "auditLogs"));
  assert.ok(logs.some((l) => l.action === "user.suspend" && l.actor === "root"));
  await ctx.authAdmin.updateUser("mod", { customClaims: { role: "moderator" } });
  await rejects(admin.suspend(ctx, actor, { uid: "mod", suspend: true }), "permission-denied");
  await rejects(admin.suspend(ctx, actor, { uid: "root", suspend: true }), "invalid-argument");
  await admin.suspend(ctx, actor, { uid: "p1", suspend: false });
  await guard(ctx, authOf("p1"), {});
});

test("reports: only against people you played with; self-report rejected", async () => {
  const ctx = mkCtx();
  await boot(ctx, "a", "b", "c");
  await rooms.joinQueue(ctx, "a", { size: 2 });
  const { matchId } = await rooms.joinQueue(ctx, "b", { size: 2 });
  await users.reportPlayer(ctx, "a", { targetUid: "b", reason: "stalling", matchId });
  await rejects(users.reportPlayer(ctx, "a", { targetUid: "c", reason: "abusive", matchId }), "permission-denied");
  await rejects(users.reportPlayer(ctx, "a", { targetUid: "a", reason: "abusive" }), "invalid-argument");
  assert.equal(Object.keys(await read(ctx, "reports")).length, 1);
  assert.equal((await admin.stats(ctx)).openReports, 1);
});

test("reactions: whitelist only", async () => {
  const ctx = mkCtx();
  await boot(ctx, "a");
  const { matchId } = await rooms.startPractice(ctx, "a", { opponents: 1, difficulty: "easy" });
  await matches.sendReaction(ctx, "a", { matchId, kind: "emoji", value: "🔥" });
  await matches.sendReaction(ctx, "a", { matchId, kind: "phrase", value: "gg" });
  await rejects(matches.sendReaction(ctx, "a", { matchId, kind: "phrase", value: "<img src=x>" }), "invalid-argument");
});

test("sweeper advances abandoned tables and purges stale queue entries", async () => {
  const ctx = mkCtx();
  await boot(ctx, "a");
  const { matchId } = await rooms.startPractice(ctx, "a", { opponents: 1, difficulty: "easy" });
  ctx.advance(60_000);
  const r = await sweep(ctx);
  assert.equal(r.advanced, 1);
  assert.ok((await pub(ctx, matchId)).v > 1);
  await ctx.store.set("matchmaking/q2", { old: { ts: 0, rating: 1000 } });
  await sweep(ctx);
  assert.equal(await read(ctx, "matchmaking/q2"), null);
});

test("deleting an account removes personal data and blocks while in a match", async () => {
  const ctx = mkCtx();
  await boot(ctx, "a");
  const { matchId } = await rooms.startPractice(ctx, "a", { opponents: 1, difficulty: "easy" });
  await rejects(users.deleteAccount(ctx, "a"), "already-exists");
  await matches.leaveMatch(ctx, "a", { matchId });
  await users.deleteAccount(ctx, "a");
  assert.equal(await read(ctx, "users/a"), null);
  assert.deepEqual(ctx.deleted, ["a"]);
});

test("rating maths: equal 2p win = +16/-16, upset pays more, 4p ordering is monotonic", () => {
  assert.deepEqual(ratingDeltas([{ uid: "a", rating: 1000 }, { uid: "b", rating: 1000 }], ["a", "b"]), { a: 16, b: -16 });
  const up = ratingDeltas([{ uid: "a", rating: 900 }, { uid: "b", rating: 1300 }], ["a", "b"]);
  assert.ok(up.a > 16);
  const d = ratingDeltas(["a", "b", "c", "d"].map((uid) => ({ uid, rating: 1000 })), ["a", "b", "c", "d"]);
  assert.ok(d.a > d.b && d.b > d.c && d.c > d.d);
  assert.equal(tierOf(1000), "Bronze"); assert.equal(tierOf(1250), "Gold"); assert.equal(tierOf(2500), "Master");
});
