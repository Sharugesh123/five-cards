// Behavioural tests for database.rules.json. Run in CI with the Database emulator: `npm test` in /rules-tests.
import test, { before, after } from "node:test";
import { readFileSync } from "node:fs";
import { initializeTestEnvironment, assertFails, assertSucceeds } from "@firebase/rules-unit-testing";
import { ref, get, set } from "firebase/database";

let env;
before(async () => {
  env = await initializeTestEnvironment({ projectId: "demo-fc2", database: { rules: readFileSync("../database.rules.json", "utf8"), host: "127.0.0.1", port: 9000 } });
  await env.withSecurityRulesDisabled(async (c) => {
    const db = c.database();
    await set(ref(db, "users/alice/private"), { coins: 10 });
    await set(ref(db, "users/alice/profile"), { name: "alice" });
    await set(ref(db, "matches/m1/meta/players"), { alice: true, bob: true });
    await set(ref(db, "matches/m1/pub"), "{}");
    await set(ref(db, "matches/m1/secret"), "{\"stock\":[]}");
    await set(ref(db, "matches/m1/hands/alice"), "{}");
    await set(ref(db, "matches/m1/hands/bob"), "{}");
    await set(ref(db, "reports/r1"), { x: 1 });
    await set(ref(db, "system/public/maintenance"), { on: false });
  });
});
after(() => env.cleanup());
const as = (uid) => env.authenticatedContext(uid).database();
const anon = () => env.unauthenticatedContext().database();

test("unauthenticated users can only read system/public", async () => {
  await assertSucceeds(get(ref(anon(), "system/public")));
  await assertFails(get(ref(anon(), "users/alice/profile")));
  await assertFails(get(ref(anon(), "leaderboard")));
});
test("wallet is private to its owner; profile visible to signed-in users", async () => {
  await assertSucceeds(get(ref(as("alice"), "users/alice/private")));
  await assertFails(get(ref(as("bob"), "users/alice/private")));
  await assertSucceeds(get(ref(as("bob"), "users/alice/profile")));
});
test("clients cannot write their own coins, rating, profile or flags", async () => {
  await assertFails(set(ref(as("alice"), "users/alice/private/coins"), 999999));
  await assertFails(set(ref(as("alice"), "users/alice/profile/rating"), 5000));
  await assertFails(set(ref(as("alice"), "users/alice/private/status"), null));
  await assertFails(set(ref(as("alice"), "leaderboard/alice"), { rating: 9999 }));
});
test("settings: owner only, validated", async () => {
  await assertSucceeds(set(ref(as("alice"), "users/alice/settings"), { sfx: 0.5, haptics: true }));
  await assertFails(set(ref(as("alice"), "users/alice/settings"), { sfx: 5 }));
  await assertFails(set(ref(as("alice"), "users/alice/settings"), { hacked: true }));
  await assertFails(set(ref(as("bob"), "users/alice/settings"), { sfx: 0.5 }));
});
test("match: members read public state and ONLY their own hand; nobody reads the secret", async () => {
  await assertSucceeds(get(ref(as("alice"), "matches/m1/pub")));
  await assertSucceeds(get(ref(as("alice"), "matches/m1/hands/alice")));
  await assertFails(get(ref(as("alice"), "matches/m1/hands/bob")));
  await assertFails(get(ref(as("alice"), "matches/m1/secret")));
  await assertFails(get(ref(as("mallory"), "matches/m1/pub")));
  await assertFails(get(ref(as("mallory"), "matches/m1/hands/mallory")));
});
test("match: clients cannot write state, hands or meta", async () => {
  await assertFails(set(ref(as("alice"), "matches/m1/pub"), "{}"));
  await assertFails(set(ref(as("alice"), "matches/m1/hands/alice"), "{}"));
  await assertFails(set(ref(as("alice"), "matches/m1/meta/players/mallory"), true));
});
test("presence and voice signalling restricted to members and to the sender's own path", async () => {
  await assertSucceeds(set(ref(as("alice"), "matches/m1/presence/alice"), true));
  await assertFails(set(ref(as("alice"), "matches/m1/presence/bob"), true));
  await assertFails(set(ref(as("mallory"), "matches/m1/presence/mallory"), true));
  await assertSucceeds(set(ref(as("alice"), "matches/m1/voice/bob/alice"), "sdp"));
  await assertFails(set(ref(as("alice"), "matches/m1/voice/bob/carol"), "sdp"));
  await assertFails(get(ref(as("alice"), "matches/m1/voice/bob/alice")));   // only the recipient may read
  await assertSucceeds(get(ref(as("bob"), "matches/m1/voice/bob/alice")));
});
test("server-only collections are unreadable and unwritable", async () => {
  for (const p of ["reports/r1", "support", "auditLogs", "rateLimits", "matchmaking", "roomCodes", "activeMatches"]) {
    await assertFails(get(ref(as("alice"), p))); await assertFails(set(ref(as("alice"), `${p}/x`), 1));
  }
});
