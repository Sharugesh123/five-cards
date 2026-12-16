import { advanceInternal } from "./matches.js";

const DAY = 86_400_000;

/** Safety net run by Cloud Scheduler: clients normally drive progression, this handles abandoned tables. */
export async function sweep(ctx) {
  const now = ctx.now();
  const active = (await ctx.store.get("activeMatches")) || {};
  let advanced = 0, failed = 0;
  for (const id of Object.keys(active)) {
    try {
      const raw = await ctx.store.get(`matches/${id}/secret`);
      if (!raw) { await ctx.store.set(`activeMatches/${id}`, null); continue; }
      const s = JSON.parse(raw);
      const due = s.phase === "roundEnd" ? s.nextAt : s.phase === "playing" ? (s.botAt ?? s.deadline) : null;
      if (due != null && now >= due + 5_000) { const r = await advanceInternal(ctx, id); if (r.changed) advanced++; }
      if (s.phase === "finished") await ctx.store.set(`activeMatches/${id}`, null);
    } catch (e) { failed++; ctx.log?.error?.("sweep match failed", { id, err: String(e) }); }
  }
  // purge stale queue entries and old finished matches / lobby rooms
  for (const size of [2, 3, 4]) {
    const q = await ctx.store.get(`matchmaking/q${size}`);
    if (q) {
      const fresh = Object.fromEntries(Object.entries(q).filter(([, e]) => now - e.ts < 90_000));
      if (Object.keys(fresh).length !== Object.keys(q).length) await ctx.store.set(`matchmaking/q${size}`, Object.keys(fresh).length ? fresh : null);
    }
  }
  const rooms = (await ctx.store.get("rooms")) || {};
  for (const [id, r] of Object.entries(rooms)) {
    if (now - r.createdAt > 2 * 3_600_000 && r.status !== "playing") await ctx.store.update({ [`rooms/${id}`]: null, [`roomCodes/${r.code}`]: null });
  }
  return { advanced, failed };
}

/** Daily retention job: match records older than 30 days, expired announcements, stale rate-limit counters. */
export async function retention(ctx) {
  const now = ctx.now();
  const matches = (await ctx.store.get("matches")) || {};
  let removed = 0;
  for (const [id, m] of Object.entries(matches)) {
    if (m.meta?.status === "finished" && now - m.meta.createdAt > 30 * DAY) { await ctx.store.set(`matches/${id}`, null); removed++; }
  }
  const ann = (await ctx.store.get("system/public/announcements")) || {};
  for (const [id, a] of Object.entries(ann)) if (a.expires < now) await ctx.store.set(`system/public/announcements/${id}`, null);
  await ctx.store.set("rateLimits", null);
  return { removed };
}
