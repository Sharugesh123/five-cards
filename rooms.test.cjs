const assert = require("node:assert/strict");
const { test } = require("node:test");
const { spawn } = require("node:child_process");
const { once } = require("node:events");
test("account sessions, room membership, private cards and result persistence", async (t) => {
  const origin = "http://127.0.0.1:39281";
  const server = spawn(process.execPath, ["server.cjs"], {
    env: { ...process.env, DB_PATH: ":memory:", PORT: "39281", ORIGIN: origin },
  });
  t.after(() => server.kill());
  await Promise.race([
    once(server.stdout, "data"),
    once(server, "exit").then(() => {
      throw Error("Build first or release port 39281");
    }),
  ]);
  function client() {
    let cookie = "";
    return async (action, args = {}, source = origin) => {
      const res = await fetch(origin + "/api/game", {
        method: "POST",
        headers: { "Content-Type": "application/json", origin: source, cookie },
        body: JSON.stringify({ action, ...args }),
      });
      if (res.headers.has("set-cookie")) {
        const h = res.headers.get("set-cookie");
        assert.match(h, /HttpOnly; SameSite=Strict/);
        cookie = h.split(";")[0];
      }
      const { data, error } = await res.json();
      if (error) throw Error(error);
      return data;
    };
  }
  const a = client(),
    b = client(),
    c = client();
  const creds = (name) => ({
    name,
    pass: "temporary-integration-test",
    avatar: "♠",
  });
  await assert.rejects(a("create"));
  await assert.rejects(a("me", {}, "https://example.invalid"));
  await a("register", creds("Alice"));
  await b("register", creds("Bob"));
  await c("register", creds("Carla"));
  const { code } = await a("create", { limit: 1, penalty: 50, max: 2 });
  await b("join", { code });
  await assert.rejects(c("poll", { code }));
  await assert.rejects(c("join", { code }));
  await assert.rejects(b("start", { code }));
  const { game } = await a("start", { code });
  assert.equal(game.hand.length, 5);
  assert.equal(game.hands, undefined);
  assert.equal(game.stock, undefined);
  await assert.rejects(a("move", { code, type: "show", rev: 1 }));
  const result = await b("move", { code, type: "show", rev: 1 });
  assert.ok(result.game.winner);
  await assert.rejects(b("move", { code, type: "show", rev: 1 }));
  await b("logout");
  await assert.rejects(b("poll", { code }));
  await assert.rejects(
    b("login", { ...creds("Bob"), pass: "wrong-test-password" }),
  );
  const user = await b("login", creds("Bob"));
  assert.equal(user.played, 1);
  assert.equal(user.wins + (await a("me")).wins, 1);
});
