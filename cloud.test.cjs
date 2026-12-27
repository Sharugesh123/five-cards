const assert = require("node:assert/strict");
const test = require("node:test");
const { randomBytes } = require("node:crypto");
test(
  "Vercel function with an isolated PostgreSQL database",
  { skip: !process.env.TEST_DATABASE_URL },
  async () => {
    process.env.DATABASE_URL = process.env.TEST_DATABASE_URL;
    const handler = require("./api/game");
    const host = "club.test";
    function client() {
      let cookie = "";
      return async (
        action,
        args = {},
        origin = "https://" + host,
        fn = handler,
      ) => {
        const req = {
          method: action ? "POST" : "GET",
          headers: { "content-type": "application/json", host, origin, cookie },
          body: { action, ...args },
        };
        let result;
        const res = {
          setHeader(key, val) {
            if (key === "Set-Cookie") {
              assert.match(val, /Secure/);
              cookie = val.split(";")[0];
            }
          },
          end(data) {
            result = JSON.parse(data);
          },
        };
        await fn(req, res);
        if (result.error) throw Error(result.error);
        return action ? result.data : result;
      };
    }
    const a = client(),
      b = client(),
      c = client();
    const suffix = randomBytes(4).toString("hex");
    const alice = "Alice" + suffix,
      bob = "Bob" + suffix;
    const creds = (name) => ({
      name,
      pass: "temporary-test-password",
      avatar: "♠",
    });
    assert.deepEqual(await a(), { ok: true, build: "ssl-fix-1" });
    await assert.rejects(a("me", {}, "https://wrong.test"), /rejected/);
    assert.equal(await a("me"), null);
    await a("register", creds(alice));
    await b("register", creds(bob));
    await assert.rejects(
      c("register", creds(alice.toLowerCase())),
      /already taken/,
    );
    await c("register", creds("Chris" + suffix));
    const { code } = await a("create", { limit: 1, penalty: 50, max: 2 });
    await b("join", { code });
    await assert.rejects(c("join", { code }), /full/);
    await assert.rejects(c("poll", { code }), /unavailable/);
    await assert.rejects(b("start", { code }), /rejected/);
    const { game } = await a("start", { code });
    assert.equal(game.hand.length, 5);
    assert.equal(game.hands, undefined);
    assert.equal(game.stock, undefined);
    delete require.cache[require.resolve("./api/game")];
    const separate = require("./api/game");
    assert.equal(
      (await b("poll", { code }, undefined, separate)).game.turn,
      bob,
    );
    await b("chat", { code, text: "Hi" });
    assert.equal((await a("poll", { code })).chat[0].name, bob);
    await assert.rejects(a("move", { code, rev: 1, type: "show" }), /invalid/);
    await b("move", { code, rev: 1, type: "swap", source: "stock", drop: [0] });
    const results = await Promise.allSettled(
      [handler, separate].map((fn) =>
        a("move", { code, rev: 2, type: "show" }, undefined, fn),
      ),
    );
    assert.equal(results.filter((r) => r.status === "fulfilled").length, 1);
    await b("logout");
    await assert.rejects(b("poll", { code }), /Sign in/);
    await assert.rejects(
      b("login", { ...creds(bob), pass: "wrong-password-test" }),
      /Incorrect/,
    );
    const user = await b("login", creds(bob));
    assert.equal(user.played, 1);
    assert.equal(user.wins + (await a("me")).wins, 1);
  },
);
