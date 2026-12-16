import { z } from "zod";
import { E } from "./errors.js";

export const AVATARS = Array.from({ length: 16 }, (_, i) => `a${String(i + 1).padStart(2, "0")}`);
export const REACTION_EMOJI = ["👍", "👏", "😂", "😮", "😢", "😡", "🔥", "🎉", "🤔", "🙏", "😎", "💀"];
export const REACTION_PHRASES = ["gl", "gg", "nice", "oops", "hurry", "wow", "thanks", "rematch"];
export const REPORT_REASONS = ["cheating", "abusive", "inappropriate-name", "stalling", "spam", "other"];

const RESERVED = /^(admin|administrator|moderator|support|system|staff|five ?cards|anthropic|root)$/i;
// Letters, combining marks (needed for Tamil, Hindi, etc.) and numbers from any script plus a few separators. No markup characters, no control chars.
const NAME_RE = /^[\p{L}\p{N}][\p{L}\p{M}\p{N} _.\-]{1,18}[\p{L}\p{M}\p{N}]$/u;
const BLOCKLIST = (process.env.NAME_BLOCKLIST || "").split(",").map((s) => s.trim().toLowerCase()).filter(Boolean);

export function cleanName(raw) {
  const n = String(raw ?? "").normalize("NFKC").replace(/\s+/g, " ").trim();
  if (!NAME_RE.test(n)) throw E.bad("Name must be 3–20 characters: letters, numbers, space, . _ -");
  if (RESERVED.test(n)) throw E.bad("That name is reserved");
  const low = n.toLowerCase();
  if (BLOCKLIST.some((w) => low.includes(w))) throw E.bad("That name is not allowed");
  return n;
}

const id = z.string().min(1).max(64).regex(/^[A-Za-z0-9_\-]+$/);
const settings = z.object({
  scoreLimit: z.number().int().min(10).max(9999).optional(),
  penalty: z.number().int().min(1).max(9999).optional(),
  turnSeconds: z.number().int().min(10).max(60).optional(),
}).strict();
const difficulty = z.enum(["easy", "medium", "hard"]);

export const schemas = {
  empty: z.object({}).strict().optional().default({}),
  profile: z.object({ name: z.string().max(40).optional(), avatar: z.enum(AVATARS).optional() }).strict(),
  practice: z.object({ opponents: z.number().int().min(1).max(5), difficulty, settings: settings.optional() }).strict(),
  createRoom: z.object({ maxPlayers: z.number().int().min(2).max(6), settings: settings.optional(), bots: z.object({ count: z.number().int().min(0).max(5), difficulty }).optional() }).strict(),
  joinRoom: z.object({ code: z.string().regex(/^[A-HJ-NP-Z2-9]{6}$/) }).strict(),
  roomId: z.object({ roomId: id }).strict(),
  queue: z.object({ size: z.number().int().min(2).max(4) }).strict(),
  move: z.object({
    matchId: id, expectedVersion: z.number().int().min(0),
    move: z.discriminatedUnion("type", [
      z.object({ type: z.literal("show") }).strict(),
      z.object({ type: z.literal("swap"), source: z.enum(["stock", "pile"]), drop: z.array(z.string().max(4)).min(1).max(5) }).strict(),
    ]),
  }).strict(),
  match: z.object({ matchId: id }).strict(),
  reaction: z.object({ matchId: id, kind: z.enum(["emoji", "phrase"]), value: z.string().max(8) }).strict(),
  buy: z.object({ itemId: id }).strict(),
  equip: z.object({ itemId: id }).strict(),
  report: z.object({ targetUid: id, reason: z.enum(REPORT_REASONS), matchId: id.optional(), note: z.string().max(300).optional() }).strict(),
  support: z.object({ subject: z.string().min(3).max(80), message: z.string().min(10).max(1500), email: z.string().email().max(120).optional() }).strict(),
  deleteAccount: z.object({ confirm: z.literal("DELETE") }).strict(),
  adminSearch: z.object({ query: z.string().min(1).max(60) }).strict(),
  adminUid: z.object({ uid: id }).strict(),
  adminSuspend: z.object({ uid: id, suspend: z.boolean(), reason: z.string().max(200).optional(), days: z.number().int().min(1).max(3650).optional() }).strict(),
  adminReport: z.object({ reportId: id, status: z.enum(["open", "actioned", "dismissed"]), note: z.string().max(300).optional() }).strict(),
  adminAnnounce: z.object({ title: z.string().min(1).max(80), body: z.string().min(1).max(500), expiresInHours: z.number().int().min(1).max(720).optional() }).strict(),
  adminMaintenance: z.object({ on: z.boolean(), message: z.string().max(200).optional() }).strict(),
  adminConfig: z.object({ minClientVersion: z.string().regex(/^\d+\.\d+\.\d+$/).optional(), features: z.record(z.string(), z.boolean()).optional() }).strict(),
  adminCoins: z.object({ uid: id, amount: z.number().int().min(-100000).max(100000), reason: z.string().min(3).max(120) }).strict(),
};

export function parse(schema, data) {
  const r = schema.safeParse(data ?? {});
  if (!r.success) throw E.bad(`Invalid input: ${r.error.issues[0]?.path.join(".") || "request"}`);
  return r.data;
}

export const semverLt = (a, b) => {
  const x = a.split(".").map(Number), y = b.split(".").map(Number);
  for (let i = 0; i < 3; i++) if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) < (y[i] || 0);
  return false;
};
