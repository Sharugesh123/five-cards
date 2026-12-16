import { E } from "../lib/errors.js";
import { ABORT } from "../lib/store.js";
import { cleanName, AVATARS } from "../lib/validate.js";
import { CATALOG, DEFAULT_OWNED, DAILY, ACHIEVEMENTS } from "../catalog.js";
import { START_RATING, tierOf } from "../ranking.js";
import { isGuest, notify, audit } from "./context.js";

const dayKey = (ms) => new Date(ms).toISOString().slice(0, 10);
const prevDay = (ms) => dayKey(ms - 86_400_000);
export const levelOf = (xp) => 1 + Math.floor(Math.sqrt(xp / 50));

const emptyStats = () => ({ games: 0, wins: 0, curStreak: 0, bestStreak: 0, correctShows: 0, wrongShows: 0, hardBotWins: 0 });

/** Idempotent. Creates profile + private records on first sign-in; keeps `guest` in sync after account linking. */
export async function bootstrap(ctx, auth) {
  const uid = auth.uid, guest = isGuest(auth);
  const existing = await ctx.store.get(`users/${uid}/profile`);
  if (existing) {
    if (existing.guest !== guest) await ctx.store.set(`users/${uid}/profile/guest`, guest);
    return { created: false };
  }
  let name;
  try { name = cleanName(auth.token.name); } catch { name = `${guest ? "Guest" : "Player"}${1000 + ctx.int(9000)}`; }
  const now = ctx.now();
  await ctx.store.update({
    [`users/${uid}/profile`]: {
      name, avatar: AVATARS[ctx.int(AVATARS.length)], rating: START_RATING, tier: tierOf(START_RATING), games: 0, wins: 0, level: 1,
      equipped: { cardSkin: "skin-classic", theme: "theme-felt" }, guest, createdAt: now,
    },
    [`users/${uid}/private`]: {
      coins: guest ? 100 : 250, xp: 0, owned: Object.fromEntries(DEFAULT_OWNED.map((i) => [i, true])),
      achievements: null, daily: { lastDay: "", streak: 0 }, stats: emptyStats(), caps: { day: "", match: 0, bot: 0 },
    },
  });
  await notify(ctx, uid, { type: "welcome", title: "Welcome to Five Cards 2.0", body: "Play the tutorial, then claim your daily reward." });
  return { created: true };
}

export async function updateProfile(ctx, uid, { name, avatar }) {
  const patch = {};
  if (name !== undefined) patch[`users/${uid}/profile/name`] = cleanName(name);
  if (avatar !== undefined) patch[`users/${uid}/profile/avatar`] = avatar;
  if (!Object.keys(patch).length) throw E.bad("Nothing to update");
  if (patch[`users/${uid}/profile/name`] && (await ctx.store.get(`leaderboard/${uid}`))) {
    patch[`leaderboard/${uid}/name`] = patch[`users/${uid}/profile/name`];
  }
  if (avatar && (await ctx.store.get(`leaderboard/${uid}`))) patch[`leaderboard/${uid}/avatar`] = avatar;
  await ctx.store.update(patch);
  return { ok: true };
}

export async function claimDaily(ctx, uid) {
  const now = ctx.now(), today = dayKey(now);
  let reward = 0, streak = 0, already = false;
  await ctx.store.tx(`users/${uid}/private`, (p) => {
    if (!p) throw E.nf("Profile missing");
    const d = p.daily || { lastDay: "", streak: 0 };
    if (d.lastDay === today) { already = true; return ABORT; }
    streak = d.lastDay === prevDay(now) ? d.streak + 1 : 1;
    reward = DAILY.base + Math.min(streak - 1, DAILY.maxStreak - 1) * DAILY.perStreak;
    return { ...p, coins: (p.coins || 0) + reward, daily: { lastDay: today, streak } };
  }, { must: true });
  if (already) throw E.conflict("Already claimed today");
  await evaluateAchievements(ctx, uid);
  return { reward, streak };
}

export async function buyItem(ctx, uid, itemId) {
  const item = CATALOG[itemId];
  if (!item) throw E.nf("Unknown item");
  await ctx.store.tx(`users/${uid}/private`, (p) => {
    if (!p) throw E.nf("Profile missing");
    if (p.owned?.[itemId]) throw E.conflict("Already owned");
    if ((p.coins || 0) < item.price) throw E.bad("Not enough coins");
    return { ...p, coins: p.coins - item.price, owned: { ...(p.owned || {}), [itemId]: true } };
  }, { must: true });
  await evaluateAchievements(ctx, uid);
  return { ok: true };
}

export async function equipItem(ctx, uid, itemId) {
  const item = CATALOG[itemId];
  if (!item) throw E.nf("Unknown item");
  if (!(await ctx.store.get(`users/${uid}/private/owned/${itemId}`))) throw E.denied("You don't own that item");
  await ctx.store.set(`users/${uid}/profile/equipped/${item.type}`, itemId);
  return { ok: true };
}

/** Unlocks any newly-satisfied achievements and pays their coin reward. Safe to call repeatedly. */
export async function evaluateAchievements(ctx, uid) {
  const unlocked = [];
  await ctx.store.tx(`users/${uid}/private`, (p) => {
    if (!p) return ABORT;
    const have = p.achievements || {};
    const s = { ...emptyStats(), ...(p.stats || {}), owned: Object.keys(p.owned || {}).length, dailyStreak: p.daily?.streak || 0 };
    const gained = Object.entries(ACHIEVEMENTS).filter(([id, a]) => !have[id] && a.test(s));
    if (!gained.length) return ABORT;
    unlocked.length = 0;
    const ach = { ...have }; let coins = p.coins || 0;
    for (const [id, a] of gained) { ach[id] = ctx.now(); coins += a.coins; unlocked.push(id); }
    return { ...p, achievements: ach, coins };
  }, { must: true });
  for (const id of unlocked) await notify(ctx, uid, { type: "achievement", title: "Achievement unlocked", body: id.replace(/_/g, " ") });
  return unlocked;
}

export async function reportPlayer(ctx, uid, { targetUid, reason, matchId, note }) {
  if (targetUid === uid) throw E.bad("You can't report yourself");
  if (!(await ctx.store.get(`users/${targetUid}/profile`))) throw E.nf("Player not found");
  if (matchId) {
    const meta = await ctx.store.get(`matches/${matchId}/meta/players`);
    if (!meta?.[uid] || !meta?.[targetUid]) throw E.denied("You can only report players you played with");
  }
  const id = ctx.store.push("reports");
  await ctx.store.set(`reports/${id}`, { at: ctx.now(), reporter: uid, target: targetUid, reason, matchId: matchId || null, note: (note || "").slice(0, 300), status: "open" });
  return { ok: true };
}

export async function createTicket(ctx, uid, { subject, message, email }) {
  const id = ctx.store.push("support");
  await ctx.store.set(`support/${id}`, { at: ctx.now(), uid, subject, message, email: email || null, status: "open" });
  return { ok: true, id };
}

/** GDPR-style erasure. Match history rows owned by others keep only an anonymised seat label. */
export async function deleteAccount(ctx, uid) {
  const priv = await ctx.store.get(`users/${uid}/private`);
  if (priv?.activeMatch) throw E.conflict("Finish or leave your current match first");
  await ctx.store.update({
    [`users/${uid}`]: null, [`leaderboard/${uid}`]: null, [`rateLimits/${uid}`]: null,
  });
  await ctx.authAdmin.deleteUser(uid);
  await audit(ctx, uid, "account.delete", {});
  return { ok: true };
}
