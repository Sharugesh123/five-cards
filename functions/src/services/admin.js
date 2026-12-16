import { E } from "../lib/errors.js";
import { audit, resetSystemCache, notify } from "./context.js";
import { forfeit } from "../engine/game.js";

export async function searchPlayers(ctx, actor, { query }) {
  const q = query.trim();
  // Lookup by exact uid, exact email, or name prefix (indexed on profile/name).
  const out = [];
  const direct = await ctx.store.get(`users/${q}/profile`);
  if (direct) out.push({ uid: q, ...direct });
  if (q.includes("@")) {
    try { const u = await ctx.authAdmin.getUserByEmail(q); const p = await ctx.store.get(`users/${u.uid}/profile`); if (p && !out.length) out.push({ uid: u.uid, ...p }); } catch { /* not found */ }
  }
  if (!out.length) {
    const hits = await ctx.store.queryPrefix("users", "profile/name", q, 20);
    for (const [uid, v] of Object.entries(hits)) out.push({ uid, ...v.profile });
  }
  return { players: out.slice(0, 20) };
}

export async function playerDetail(ctx, actor, { uid }) {
  const [profile, priv, history, authUser] = await Promise.all([
    ctx.store.get(`users/${uid}/profile`), ctx.store.get(`users/${uid}/private`), ctx.store.get(`users/${uid}/history`),
    ctx.authAdmin.getUser(uid).catch(() => null),
  ]);
  if (!profile) throw E.nf("Player not found");
  const { activeMatch, ...safe } = priv || {};
  return { uid, profile, private: safe, history: history || {}, email: authUser?.email || null, disabled: !!authUser?.disabled, created: authUser?.metadata?.creationTime || null };
}

export async function suspend(ctx, actor, { uid, suspend: on, reason, days }) {
  if (uid === actor.uid) throw E.bad("You can't suspend yourself");
  const target = await ctx.authAdmin.getUser(uid).catch(() => null);
  if (!target) throw E.nf("Player not found");
  if (target.customClaims?.role) throw E.denied("Staff accounts must be changed by an administrator via the CLI");
  const until = on && days ? ctx.now() + days * 86_400_000 : null;
  await ctx.store.set(`users/${uid}/private/status`, on ? { suspended: true, reason: reason || "Community guidelines", until, at: ctx.now(), by: actor.uid } : null);
  if (on) {
    await ctx.authAdmin.updateUser(uid, { disabled: !days });   // permanent bans also disable sign-in
    await ctx.authAdmin.revokeRefreshTokens(uid);
    const active = await ctx.store.get(`users/${uid}/private/activeMatch`);
    if (active) await forceForfeit(ctx, active, uid);
    await ctx.store.set(`leaderboard/${uid}`, null);      // after the forfeit, which may finalize a ranked result
  } else {
    await ctx.authAdmin.updateUser(uid, { disabled: false });
    await notify(ctx, uid, { type: "account", title: "Account restored", body: "Your suspension has been lifted." });
  }
  await audit(ctx, actor.uid, on ? "user.suspend" : "user.unsuspend", { uid, reason, days });
  return { ok: true };
}

async function forceForfeit(ctx, matchId, uid) {
  const raw = await ctx.store.get(`matches/${matchId}/secret`);
  if (!raw) return;
  const s = JSON.parse(raw);
  if (s.phase === "finished" || !s.active.includes(uid)) return;
  const { project, finalize } = await import("./matches.js");
  const next = forfeit(s, uid, { now: ctx.now(), int: ctx.int });
  await ctx.store.set(`matches/${matchId}/secret`, JSON.stringify(next));
  await project(ctx, matchId, next);
  if (next.phase === "finished") await finalize(ctx, matchId, next);
}

export async function listReports(ctx) {
  const r = (await ctx.store.get("reports")) || {};
  return { reports: Object.entries(r).map(([id, v]) => ({ id, ...v })).sort((a, b) => b.at - a.at).slice(0, 100) };
}
export async function resolveReport(ctx, actor, { reportId, status, note }) {
  if (!(await ctx.store.get(`reports/${reportId}`))) throw E.nf("Report not found");
  await ctx.store.update({ [`reports/${reportId}/status`]: status, [`reports/${reportId}/resolvedBy`]: actor.uid, [`reports/${reportId}/resolution`]: note || null });
  await audit(ctx, actor.uid, "report.resolve", { reportId, status });
  return { ok: true };
}

export async function announce(ctx, actor, { title, body, expiresInHours }) {
  const id = ctx.store.push("system/public/announcements");
  await ctx.store.set(`system/public/announcements/${id}`, { title, body, at: ctx.now(), expires: ctx.now() + (expiresInHours || 72) * 3_600_000 });
  resetSystemCache();
  await audit(ctx, actor.uid, "announce", { title });
  return { id };
}

export async function setMaintenance(ctx, actor, { on, message }) {
  await ctx.store.set("system/public/maintenance", { on, message: message || "We'll be back shortly." });
  resetSystemCache();
  await audit(ctx, actor.uid, "maintenance", { on });
  return { ok: true };
}

export async function setConfig(ctx, actor, { minClientVersion, features }) {
  const upd = {};
  if (minClientVersion) upd["system/public/minClientVersion"] = minClientVersion;
  if (features) upd["system/public/features"] = features;
  await ctx.store.update(upd);
  resetSystemCache();
  await audit(ctx, actor.uid, "config", { minClientVersion, features });
  return { ok: true };
}

export async function grantCoins(ctx, actor, { uid, amount, reason }) {
  await ctx.store.tx(`users/${uid}/private`, (p) => {
    const coins = (p.coins || 0) + amount;
    if (coins < 0) throw E.bad("Would make balance negative");
    return { ...p, coins };
  }, { must: true });
  await audit(ctx, actor.uid, "coins.adjust", { uid, amount, reason });
  return { ok: true };
}

export async function stats(ctx) {
  const [active, q2, q3, q4, reports, tickets] = await Promise.all([
    ctx.store.get("activeMatches"), ctx.store.get("matchmaking/q2"), ctx.store.get("matchmaking/q3"), ctx.store.get("matchmaking/q4"),
    ctx.store.get("reports"), ctx.store.get("support"),
  ]);
  const n = (o) => Object.keys(o || {}).length;
  return {
    activeMatches: n(active), queued: n(q2) + n(q3) + n(q4),
    openReports: Object.values(reports || {}).filter((r) => r.status === "open").length,
    openTickets: Object.values(tickets || {}).filter((t) => t.status === "open").length,
    at: ctx.now(),
  };
}

export async function listSupport(ctx) {
  const t = (await ctx.store.get("support")) || {};
  return { tickets: Object.entries(t).map(([id, v]) => ({ id, ...v })).sort((a, b) => b.at - a.at).slice(0, 100) };
}
export async function listAudit(ctx) {
  const t = (await ctx.store.get("auditLogs")) || {};
  return { logs: Object.entries(t).map(([id, v]) => ({ id, ...v })).sort((a, b) => b.at - a.at).slice(0, 100) };
}
