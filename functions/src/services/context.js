import { E } from "../lib/errors.js";
import { limit } from "../lib/ratelimit.js";
import { semverLt } from "../lib/validate.js";

/** ctx = { store, authAdmin, now(): ms, int(n): CSPRNG int, log }. Everything is injected, so services are unit-testable. */
export const isStaff = (auth) => ["admin", "moderator", "support"].includes(auth?.token?.role);
export const isAdmin = (auth) => auth?.token?.role === "admin";
export const isGuest = (auth) => auth?.token?.firebase?.sign_in_provider === "anonymous";
export const isVerified = (auth) =>
  isGuest(auth) ? false : auth?.token?.email_verified === true || auth?.token?.firebase?.sign_in_provider === "google.com";

let sysCache = { at: 0, v: null };
export async function getSystem(ctx) {
  if (ctx.now() - sysCache.at < 10_000 && sysCache.v) return sysCache.v;
  const v = (await ctx.store.get("system/public")) || {};
  sysCache = { at: ctx.now(), v };
  return v;
}
export const resetSystemCache = () => { sysCache = { at: 0, v: null }; };

/**
 * Every callable passes through here: authentication, maintenance mode, minimum client version,
 * suspension check (authoritative, DB-backed, so it also covers still-valid ID tokens) and rate limiting.
 */
export async function guard(ctx, auth, { bucket, clientVersion, allowGuest = true, needVerified = false, staff = false, admin = false, skipMaintenance = false } = {}) {
  if (!auth?.uid) throw E.unauth();
  const uid = auth.uid;
  const sys = await getSystem(ctx);
  if (sys.maintenance?.on && !isStaff(auth) && !skipMaintenance) throw E.down(sys.maintenance.message || "Maintenance in progress");
  if (clientVersion && sys.minClientVersion && semverLt(clientVersion, sys.minClientVersion)) throw E.down("Please update the game to continue");
  if (admin && !isAdmin(auth)) throw E.denied();
  if (staff && !isStaff(auth)) throw E.denied();
  if (!allowGuest && isGuest(auth)) throw E.denied("Create an account to use this feature");
  if (needVerified && !isVerified(auth)) throw E.denied("Verify your email to use this feature");
  const status = await ctx.store.get(`users/${uid}/private/status`);
  if (status?.suspended && (!status.until || status.until > ctx.now())) throw E.denied("Account suspended");
  if (bucket) await limit(ctx.store, ctx.now(), uid, bucket);
  return uid;
}

export async function audit(ctx, actorUid, action, detail = {}) {
  const key = ctx.store.push("auditLogs");
  await ctx.store.set(`auditLogs/${key}`, { at: ctx.now(), actor: actorUid, action, detail });
}

export async function notify(ctx, uid, { type, title, body }) {
  const key = ctx.store.push(`users/${uid}/notifications`);
  await ctx.store.set(`users/${uid}/notifications/${key}`, { at: ctx.now(), type, title: String(title).slice(0, 80), body: String(body).slice(0, 200), read: false });
}
