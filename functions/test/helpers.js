import { MemoryStore } from "../src/lib/store.js";
import { resetSystemCache } from "../src/services/context.js";

export function mkCtx(start = Date.UTC(2026, 0, 10, 12)) {
  resetSystemCache();
  let t = start, k = 7;
  const users = new Map();
  const ctx = {
    store: new MemoryStore(), now: () => t,
    int: (n) => { k = (k * 1103515245 + 12345) >>> 0; return k % n; },   // deterministic
    log: { error() {}, info() {} },
    authAdmin: {
      async getUser(uid) { return users.get(uid) ?? (users.set(uid, { uid, email: `${uid}@x.test`, disabled: false, customClaims: {}, metadata: {} }), users.get(uid)); },
      async getUserByEmail(email) { const u = [...users.values()].find((x) => x.email === email); if (!u) throw new Error("nf"); return u; },
      async updateUser(uid, p) { Object.assign(await this.getUser(uid), p); },
      async revokeRefreshTokens() {}, async deleteUser(uid) { users.delete(uid); ctx.deleted = [...(ctx.deleted || []), uid]; },
    },
    advance: (ms) => { t += ms; }, set: (ms) => { t = ms; },
  };
  return ctx;
}
export const authOf = (uid, extra = {}) => ({ uid, token: { email_verified: true, firebase: { sign_in_provider: "password" }, name: uid, ...extra } });
export const guestOf = (uid) => ({ uid, token: { firebase: { sign_in_provider: "anonymous" } } });
export const rejects = async (p, code) => {
  try { await p; } catch (e) { if (!code || e.code === code) return e; throw new Error(`expected ${code}, got ${e.code}: ${e.message}`); }
  throw new Error(`expected rejection${code ? " " + code : ""}`);
};
