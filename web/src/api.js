import { httpsCallable } from "firebase/functions";
import { functions, APP_VERSION } from "./firebase";

const FRIENDLY = {
  "functions/unauthenticated": "Please sign in again.",
  "functions/permission-denied": "You're not allowed to do that.",
  "functions/resource-exhausted": "Slow down a little and try again.",
  "functions/unavailable": "The service is unavailable right now.",
  "functions/internal": "Something went wrong. Please try again.",
};

export class ApiError extends Error {
  constructor(code, message) { super(message); this.code = code; }
}

const listeners = new Set();
export const onApiEvent = (fn) => { listeners.add(fn); return () => listeners.delete(fn); };

async function invoke(name, data = {}) {
  try {
    const r = await httpsCallable(functions, name)({ ...data, _v: APP_VERSION });
    return r.data;
  } catch (e) {
    const code = String(e.code || "").replace("functions/", "");
    const msg = e.message && !/^(internal|INTERNAL)$/.test(e.message) ? e.message : FRIENDLY[e.code] || "Request failed.";
    if (code === "unavailable") listeners.forEach((fn) => fn({ type: /update/i.test(msg) ? "update" : "maintenance", message: msg }));
    throw new ApiError(code, msg);
  }
}

// One thin wrapper per server function. The server is the only authority; nothing here is trusted.
export const api = Object.fromEntries([
  "bootstrap", "updateProfile", "claimDaily", "buyItem", "equipItem", "deleteAccount", "reportPlayer", "createTicket",
  "startPractice", "createRoom", "joinRoom", "leaveRoom", "startRoom", "joinQueue", "leaveQueue",
  "submitMove", "advanceMatch", "leaveMatch", "sendReaction", "getActiveMatch", "getIceServers",
  "adminSearchPlayers", "adminPlayerDetail", "adminListReports", "adminResolveReport", "adminStats", "adminListSupport",
  "adminSuspend", "adminAnnounce", "adminMaintenance", "adminConfig", "adminGrantCoins", "adminAuditLog",
].map((n) => [n, (d) => invoke(n, d)]));
