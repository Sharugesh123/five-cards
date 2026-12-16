// Static lint of database.rules.json. Behavioural rules tests need the emulator (see /rules-tests, run in CI).
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const rules = JSON.parse(readFileSync(new URL("../../database.rules.json", import.meta.url), "utf8")).rules;

function walk(node, path, visit) {
  for (const [k, v] of Object.entries(node)) {
    if (k.startsWith(".")) visit(path, k, v);
    else if (v && typeof v === "object") walk(v, `${path}/${k}`, visit);
  }
}

test("deny by default at the root", () => {
  assert.equal(rules[".read"], false);
  assert.equal(rules[".write"], false);
});

test("the only unauthenticated read is system/public", () => {
  const open = [];
  walk(rules, "", (p, k, v) => { if (k === ".read" && (v === true || (typeof v === "string" && !/auth\s*!=\s*null/.test(v)))) open.push(p); });
  assert.deepEqual(open, ["/system/public"]);
});

test("clients may write only: own settings, own notification read-flag, own presence, own voice signalling", () => {
  const writable = [];
  walk(rules, "", (p, k, v) => { if (k === ".write" && v !== false) writable.push(p); });
  assert.deepEqual(writable.sort(), [
    "/matches/$matchId/presence/$uid", "/matches/$matchId/voice/$to/$from",
    "/users/$uid/notifications/$nid/read", "/users/$uid/settings",
  ]);
  for (const [p, k, v] of []) assert.ok(v);
  walk(rules, "", (p, k, v) => { if (k === ".write" && v !== false) assert.match(v, /auth\.uid === \$/, `${p} must be owner-only`); });
});

test("no client can read match secrets, queues, reports or logs", () => {
  assert.equal(rules.matches.$matchId.secret[".read"], false);
  for (const k of ["roomCodes", "matchmaking", "activeMatches", "rateLimits", "reports", "support", "auditLogs"]) assert.equal(rules[k][".read"], false, k);
});

test("private wallet data is owner-only; hands are owner-only", () => {
  assert.match(rules.users.$uid.private[".read"], /auth\.uid === \$uid/);
  assert.match(rules.matches.$matchId.hands.$uid[".read"], /auth\.uid === \$uid/);
});

test("settings reject unknown keys", () => {
  assert.equal(rules.users.$uid.settings.$other[".validate"], false);
});
