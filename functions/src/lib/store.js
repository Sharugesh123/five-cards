import { E } from "./errors.js";
// Thin storage port. Real implementation wraps Firebase Admin RTDB; tests use MemoryStore (same contract).
export const ABORT = Symbol("abort");
const MISSING = "__missing__";

export function adminStore(db) {
  return {
    async get(path) { return (await db.ref(path).get()).val(); },
    async set(path, v) { await db.ref(path).set(v); },
    async remove(path) { await db.ref(path).remove(); },
    // multi-path atomic update; null deletes
    async update(obj) { await db.ref().update(obj); },
    push(path) { return db.ref(path).push().key; },
    // children of `path` whose `child` value starts with prefix (needs .indexOn in rules for scale)
    async queryPrefix(path, child, prefix, limit = 20) {
      const snap = await db.ref(path).orderByChild(child).startAt(prefix).endAt(prefix + "\uf8ff").limitToFirst(limit).get();
      return snap.val() || {};
    },
    // fn(current) → new value | ABORT. Exceptions thrown by fn abort the tx and are re-thrown here.
    // RTDB may first call the handler with a null *guess* even when data exists, so for nodes that must
    // exist (opts.must) we return a sentinel on null: a wrong guess is rejected by the server and the handler
    // is re-run with the real value; if the node truly is absent we remove the sentinel and report not-found.
    async tx(path, fn, opts = {}) {
      let err;
      const r = await db.ref(path).transaction((cur) => {
        if ((cur === null || cur === undefined) && opts.must) return MISSING;
        try { const out = fn(cur ?? null); return out === ABORT ? undefined : out; }
        catch (e) { err = e; return undefined; }
      }, undefined, false);
      if (err) throw err;
      if (r.snapshot.val() === MISSING) { await db.ref(path).remove(); throw E.nf("Not found"); }
      return { committed: r.committed, value: r.snapshot.val() };
    },
  };
}

export class MemoryStore {
  constructor() { this.root = {}; this.n = 0; }
  _walk(path, create = false) {
    const parts = path.split("/").filter(Boolean);
    let node = this.root;
    for (let i = 0; i < parts.length - 1; i++) {
      if (typeof node[parts[i]] !== "object" || node[parts[i]] === null) { if (!create) return [null, null]; node[parts[i]] = {}; }
      node = node[parts[i]];
    }
    return [node, parts[parts.length - 1]];
  }
  async get(path) {
    if (!path || path === "/") return structuredClone(this.root);
    const [n, k] = this._walk(path); return n && k in n ? structuredClone(n[k]) : null;
  }
  async set(path, v) {
    const [n, k] = this._walk(path, true);
    if (v === null || v === undefined) delete n[k]; else n[k] = structuredClone(v);
  }
  async remove(path) { return this.set(path, null); }
  async update(obj) { for (const [p, v] of Object.entries(obj)) await this.set(p, v); }
  push() { return `k${++this.n}`; }
  async queryPrefix(path, child, prefix, limit = 20) {
    const all = (await this.get(path)) || {};
    const get = (o) => child.split("/").reduce((a, k) => a?.[k], o);
    return Object.fromEntries(Object.entries(all).filter(([, v]) => String(get(v) ?? "").startsWith(prefix)).slice(0, limit));
  }
  async tx(path, fn, opts = {}) {
    const cur = await this.get(path);
    if (cur === null && opts.must) throw E.nf("Not found");
    const out = fn(cur);
    if (out === ABORT || out === undefined) return { committed: false, value: cur };
    await this.set(path, out);
    return { committed: true, value: out };
  }
}
