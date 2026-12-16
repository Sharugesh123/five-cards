import { E } from "../lib/errors.js";
import { ABORT } from "../lib/store.js";
import { normaliseSettings } from "../engine/game.js";
import { EngineError } from "../engine/errors.js";
import { startMatch, botSeats, getActive } from "./matches.js";

const CODE_CHARS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // no 0/O/1/I
const newCode = (ctx) => Array.from({ length: 6 }, () => CODE_CHARS[ctx.int(CODE_CHARS.length)]).join("");

async function seatFor(ctx, uid) {
  const p = await ctx.store.get(`users/${uid}/profile`);
  if (!p) throw E.nf("Profile missing — reload the game");
  return { uid, name: p.name, avatar: p.avatar, rating: p.rating, cardSkin: p.equipped?.cardSkin };
}

const settingsOrThrow = (s) => { try { return normaliseSettings(s); } catch (e) { if (e instanceof EngineError) throw E.bad(e.message); throw e; } };

async function assertFree(ctx, uid) {
  const { matchId } = await getActive(ctx, uid);
  if (matchId) throw E.conflict("You are already in a match");
}

export async function startPractice(ctx, uid, { opponents, difficulty, settings }) {
  await assertFree(ctx, uid);
  const me = await seatFor(ctx, uid);
  const st = settingsOrThrow(settings);
  const bots = botSeats(ctx, opponents, difficulty, new Set([me.name]));
  const matchId = await startMatch(ctx, { seats: [me, ...bots], settings: st, mode: "practice" });
  return { matchId };
}

export async function createRoom(ctx, uid, { maxPlayers, settings, bots }) {
  await assertFree(ctx, uid);
  await leaveRoomIfAny(ctx, uid);
  const me = await seatFor(ctx, uid);
  const st = settingsOrThrow(settings);
  const botCount = bots?.count ?? 0;
  if (botCount > maxPlayers - 1) throw E.bad("Too many bots for this room size");
  let code = "";
  const roomId = ctx.store.push("rooms");
  for (let i = 0; i < 8; i++) {
    const c = newCode(ctx);
    const r = await ctx.store.tx(`roomCodes/${c}`, (cur) => (cur ? ABORT : roomId));
    if (r.committed) { code = c; break; }
  }
  if (!code) throw E.down("Could not allocate a room code, try again");
  await ctx.store.update({
    [`rooms/${roomId}`]: {
      code, hostUid: uid, status: "lobby", maxPlayers, settings: st, bots: botCount ? { count: botCount, difficulty: bots.difficulty } : null,
      createdAt: ctx.now(), members: { [uid]: true }, seats: { [uid]: { name: me.name, avatar: me.avatar } },
    },
    [`users/${uid}/private/roomId`]: roomId,
  });
  return { roomId, code };
}

export async function joinRoom(ctx, uid, { code }) {
  await assertFree(ctx, uid);
  const roomId = await ctx.store.get(`roomCodes/${code}`);
  if (!roomId) throw E.nf("No room with that code");
  await leaveRoomIfAny(ctx, uid, roomId);
  const me = await seatFor(ctx, uid);
  await ctx.store.tx(`rooms/${roomId}`, (r) => {
    if (r.status !== "lobby") throw E.conflict("That game has already started");
    const humans = Object.keys(r.members || {});
    if (humans.includes(uid)) return ABORT;
    if (humans.length + (r.bots?.count || 0) >= r.maxPlayers) throw E.conflict("Room is full");
    return { ...r, members: { ...r.members, [uid]: true }, seats: { ...r.seats, [uid]: { name: me.name, avatar: me.avatar } } };
  }, { must: true });
  await ctx.store.set(`users/${uid}/private/roomId`, roomId);
  return { roomId };
}

async function leaveRoomIfAny(ctx, uid, except = null) {
  const rid = await ctx.store.get(`users/${uid}/private/roomId`);
  if (rid && rid !== except) await leaveRoom(ctx, uid, { roomId: rid }).catch(() => {});
}

export async function leaveRoom(ctx, uid, { roomId }) {
  const r = await ctx.store.get(`rooms/${roomId}`);
  await ctx.store.set(`users/${uid}/private/roomId`, null);
  if (!r || !r.members?.[uid]) return { ok: true };
  const rest = Object.keys(r.members).filter((u) => u !== uid);
  if (r.status !== "lobby") return { ok: true };
  if (!rest.length) { await ctx.store.update({ [`rooms/${roomId}`]: null, [`roomCodes/${r.code}`]: null }); return { ok: true }; }
  const upd = { [`rooms/${roomId}/members/${uid}`]: null, [`rooms/${roomId}/seats/${uid}`]: null };
  if (r.hostUid === uid) upd[`rooms/${roomId}/hostUid`] = rest[0];
  await ctx.store.update(upd);
  return { ok: true };
}

export async function startRoom(ctx, uid, { roomId }) {
  const claim = await ctx.store.tx(`rooms/${roomId}`, (r) => {
    if (r.hostUid !== uid) throw E.denied("Only the host can start the game");
    if (r.status !== "lobby") throw E.conflict("Already started");
    const humans = Object.keys(r.members || {}).length;
    if (humans + (r.bots?.count || 0) < 2) throw E.bad("Need at least 2 players");
    return { ...r, status: "starting" };
  }, { must: true });
  const r = claim.value;
  try {
    const humans = await Promise.all(Object.keys(r.members).map((u) => seatFor(ctx, u)));
    for (const h of humans) await assertFree(ctx, h.uid);
    const taken = new Set(humans.map((h) => h.name));
    const bots = r.bots ? botSeats(ctx, r.bots.count, r.bots.difficulty, taken) : [];
    const matchId = await startMatch(ctx, { seats: [...humans, ...bots], settings: r.settings, mode: "private", roomId });
    const upd = { [`rooms/${roomId}/status`]: "playing", [`rooms/${roomId}/matchId`]: matchId };
    for (const h of humans) upd[`users/${h.uid}/private/roomId`] = null;
    await ctx.store.update(upd);
    return { matchId };
  } catch (e) {
    await ctx.store.set(`rooms/${roomId}/status`, "lobby");
    throw e;
  }
}

// ── Ranked matchmaking ──────────────────────────────────────────────────────────────────────────
const QUEUE_TTL = 90_000;

export async function joinQueue(ctx, uid, { size }) {
  await assertFree(ctx, uid);
  const me = await seatFor(ctx, uid);
  let group = null;
  await ctx.store.tx(`matchmaking/q${size}`, (q) => {
    const now = ctx.now();
    const fresh = Object.fromEntries(Object.entries(q || {}).filter(([, e]) => now - e.ts < QUEUE_TTL));
    fresh[uid] = { ts: now, rating: me.rating };
    group = null;
    if (Object.keys(fresh).length < size) return fresh;
    // closest ratings to the joiner
    const picked = Object.entries(fresh).sort((a, b) => Math.abs(a[1].rating - me.rating) - Math.abs(b[1].rating - me.rating)).slice(0, size).map(([u]) => u);
    group = picked;
    for (const u of picked) delete fresh[u];
    return Object.keys(fresh).length ? fresh : null;
  });
  if (!group) return { queued: true };
  try {
    const seats = await Promise.all(group.map((u) => seatFor(ctx, u)));
    const matchId = await startMatch(ctx, { seats, settings: normaliseSettings({}), mode: "ranked" });
    return { matched: true, matchId };
  } catch (e) {
    // put everyone back rather than losing them
    await ctx.store.tx(`matchmaking/q${size}`, (q) => ({ ...(q || {}), ...Object.fromEntries(group.map((u) => [u, { ts: ctx.now(), rating: 1000 }])) }));
    throw e;
  }
}

export async function leaveQueue(ctx, uid) {
  for (const size of [2, 3, 4]) {
    await ctx.store.tx(`matchmaking/q${size}`, (q) => {
      if (!q || !q[uid]) return ABORT;
      const { [uid]: _drop, ...rest } = q;
      return Object.keys(rest).length ? rest : null;
    });
  }
  return { ok: true };
}
