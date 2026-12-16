import { initializeApp } from "firebase-admin/app";
import { getDatabase } from "firebase-admin/database";
import { getAuth } from "firebase-admin/auth";
import { setGlobalOptions } from "firebase-functions/v2";
import { onSchedule } from "firebase-functions/v2/scheduler";
import { defineSecret, defineString } from "firebase-functions/params";
import { logger } from "firebase-functions";
import { adminStore } from "./lib/store.js";
import { secureInt } from "./engine/rng.js";
import { schemas as S } from "./lib/validate.js";
import { makeCall } from "./handlers/wrap.js";
import * as users from "./services/users.js";
import * as matches from "./services/matches.js";
import * as rooms from "./services/rooms.js";
import * as admin from "./services/admin.js";
import { sweep, retention } from "./services/sweeper.js";

initializeApp();
setGlobalOptions({ region: process.env.FUNCTIONS_REGION || "us-central1" });

// Everything below talks to storage/auth only through `ctx`, which keeps services unit-testable.
const ctx = { store: adminStore(getDatabase()), authAdmin: getAuth(), now: () => Date.now(), int: secureInt, log: logger };
const R = (k) => ({ bucket: k });

// ── Account & economy ─────────────────────────────────────────────────────────────────────────────
export const bootstrap = makeCall(ctx, "bootstrap", { schema: S.empty, guard: R("read"), }, (c, _u, _i, req) => users.bootstrap(c, req.auth));
export const updateProfile = makeCall(ctx, "updateProfile", { schema: S.profile, guard: R("profile") }, (c, u, i) => users.updateProfile(c, u, i));
export const claimDaily = makeCall(ctx, "claimDaily", { schema: S.empty, sensitive: true, guard: R("daily") }, (c, u) => users.claimDaily(c, u));
export const buyItem = makeCall(ctx, "buyItem", { schema: S.buy, sensitive: true, guard: R("shop") }, (c, u, i) => users.buyItem(c, u, i.itemId));
export const equipItem = makeCall(ctx, "equipItem", { schema: S.equip, guard: R("shop") }, (c, u, i) => users.equipItem(c, u, i.itemId));
export const deleteAccount = makeCall(ctx, "deleteAccount", { schema: S.deleteAccount, sensitive: true, guard: { bucket: "destructive", skipMaintenance: true } }, (c, u) => users.deleteAccount(c, u));
export const reportPlayer = makeCall(ctx, "reportPlayer", { schema: S.report, sensitive: true, guard: { bucket: "report", allowGuest: false } }, (c, u, i) => users.reportPlayer(c, u, i));
export const createTicket = makeCall(ctx, "createTicket", { schema: S.support, sensitive: true, guard: R("support") }, (c, u, i) => users.createTicket(c, u, i));

// ── Rooms, matchmaking, matches ───────────────────────────────────────────────────────────────────
export const startPractice = makeCall(ctx, "startPractice", { schema: S.practice, guard: R("room") }, (c, u, i) => rooms.startPractice(c, u, i));
export const createRoom = makeCall(ctx, "createRoom", { schema: S.createRoom, sensitive: true, guard: R("room") }, (c, u, i) => rooms.createRoom(c, u, i));
export const joinRoom = makeCall(ctx, "joinRoom", { schema: S.joinRoom, guard: R("room") }, (c, u, i) => rooms.joinRoom(c, u, i));
export const leaveRoom = makeCall(ctx, "leaveRoom", { schema: S.roomId, guard: R("room") }, (c, u, i) => rooms.leaveRoom(c, u, i));
export const startRoom = makeCall(ctx, "startRoom", { schema: S.roomId, guard: R("room") }, (c, u, i) => rooms.startRoom(c, u, i));
export const joinQueue = makeCall(ctx, "joinQueue", { schema: S.queue, sensitive: true, guard: { bucket: "queue", allowGuest: false, needVerified: true } }, (c, u, i) => rooms.joinQueue(c, u, i));
export const leaveQueue = makeCall(ctx, "leaveQueue", { schema: S.empty, guard: R("queue") }, (c, u) => rooms.leaveQueue(c, u));
export const submitMove = makeCall(ctx, "submitMove", { schema: S.move, guard: R("move") }, (c, u, i) => matches.submitMove(c, u, i));
export const advanceMatch = makeCall(ctx, "advanceMatch", { schema: S.match, guard: R("advance") }, (c, u, i) => matches.advance(c, u, i));
export const leaveMatch = makeCall(ctx, "leaveMatch", { schema: S.match, guard: { bucket: "room", skipMaintenance: true } }, (c, u, i) => matches.leaveMatch(c, u, i));
export const sendReaction = makeCall(ctx, "sendReaction", { schema: S.reaction, guard: R("reaction") }, (c, u, i) => matches.sendReaction(c, u, i));
export const getActiveMatch = makeCall(ctx, "getActiveMatch", { schema: S.empty, guard: R("read") }, (c, u) => matches.getActive(c, u));

// Voice chat: STUN is public; TURN credentials live only in Secret Manager / env and are handed out per request.
const TURN_CRED = defineSecret("TURN_CREDENTIAL");
const TURN_URLS = defineString("TURN_URLS", { default: "" });
const TURN_USER = defineString("TURN_USERNAME", { default: "" });
export const getIceServers = makeCall(ctx, "getIceServers", { schema: S.empty, guard: { bucket: "read", allowGuest: false }, secrets: [TURN_CRED] }, () => {
  const servers = [{ urls: ["stun:stun.l.google.com:19302"] }];
  const urls = TURN_URLS.value().split(",").map((s) => s.trim()).filter(Boolean);
  if (urls.length && TURN_CRED.value() && TURN_CRED.value() !== "none") servers.push({ urls, username: TURN_USER.value(), credential: TURN_CRED.value() });
  return { iceServers: servers };
});

// ── Admin (role comes from a server-set custom claim; every call is also re-checked here and audit-logged) ──
const A = (extra = {}) => ({ guard: { bucket: "admin", staff: true, skipMaintenance: true, ...extra } });
export const adminSearchPlayers = makeCall(ctx, "adminSearchPlayers", { schema: S.adminSearch, ...A() }, (c, _u, i, r) => admin.searchPlayers(c, r.auth, i));
export const adminPlayerDetail = makeCall(ctx, "adminPlayerDetail", { schema: S.adminUid, ...A() }, (c, _u, i, r) => admin.playerDetail(c, r.auth, i));
export const adminListReports = makeCall(ctx, "adminListReports", { schema: S.empty, ...A() }, (c) => admin.listReports(c));
export const adminResolveReport = makeCall(ctx, "adminResolveReport", { schema: S.adminReport, ...A() }, (c, _u, i, r) => admin.resolveReport(c, r.auth, i));
export const adminStats = makeCall(ctx, "adminStats", { schema: S.empty, ...A() }, (c) => admin.stats(c));
export const adminListSupport = makeCall(ctx, "adminListSupport", { schema: S.empty, ...A() }, (c) => admin.listSupport(c));
export const adminSuspend = makeCall(ctx, "adminSuspend", { schema: S.adminSuspend, sensitive: true, ...A({ admin: true }) }, (c, _u, i, r) => admin.suspend(c, r.auth, i));
export const adminAnnounce = makeCall(ctx, "adminAnnounce", { schema: S.adminAnnounce, sensitive: true, ...A({ admin: true }) }, (c, _u, i, r) => admin.announce(c, r.auth, i));
export const adminMaintenance = makeCall(ctx, "adminMaintenance", { schema: S.adminMaintenance, sensitive: true, ...A({ admin: true }) }, (c, _u, i, r) => admin.setMaintenance(c, r.auth, i));
export const adminConfig = makeCall(ctx, "adminConfig", { schema: S.adminConfig, sensitive: true, ...A({ admin: true }) }, (c, _u, i, r) => admin.setConfig(c, r.auth, i));
export const adminGrantCoins = makeCall(ctx, "adminGrantCoins", { schema: S.adminCoins, sensitive: true, ...A({ admin: true }) }, (c, _u, i, r) => admin.grantCoins(c, r.auth, i));
export const adminAuditLog = makeCall(ctx, "adminAuditLog", { schema: S.empty, ...A({ admin: true }) }, (c) => admin.listAudit(c));

// ── Scheduled jobs ────────────────────────────────────────────────────────────────────────────────────
export const sweepMatches = onSchedule({ schedule: "every 1 minutes", timeoutSeconds: 120, memory: "256MiB" }, async () => { logger.info("sweep", await sweep(ctx)); });
export const dailyRetention = onSchedule({ schedule: "every day 03:30", timeZone: "Etc/UTC", timeoutSeconds: 300 }, async () => { logger.info("retention", await retention(ctx)); });
