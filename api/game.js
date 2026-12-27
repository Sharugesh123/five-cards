// Vercel serverless entry point. No player state lives in the function process.
const { Pool } = require("pg");
const {
  randomBytes,
  createHash,
  scrypt,
  timingSafeEqual,
} = require("node:crypto");
const { promisify } = require("node:util");
const match = require("../src/game/match.js");
const digest = (v) => createHash("sha256").update(v).digest("hex");
const token = () => randomBytes(32).toString("hex");
const hash = (pass, salt) =>
  promisify(scrypt)(pass, salt, 64, { N: 32768, r: 8, p: 3, maxmem: 67108864 });
const profile = "name,avatar,wins,played";
let pool, ready;
class Notice extends Error {}
function check(ok, msg = "Request rejected.") {
  if (!ok) throw new Notice(msg);
}
async function transaction(fn) {
  const db = await pool.connect();
  try {
    await db.query("BEGIN");
    const result = await fn(db);
    await db.query("COMMIT");
    return result;
  } catch (e) {
    await db.query("ROLLBACK");
    throw e;
  } finally {
    db.release();
  }
}
async function setup() {
  await transaction(async (db) => {
    await db.query("SELECT pg_advisory_xact_lock(54127713)");
    await db.query(`
 CREATE TABLE IF NOT EXISTS fc_players (
 name text PRIMARY KEY, avatar text NOT NULL, salt text NOT NULL, hash bytea NOT NULL,
 wins integer NOT NULL DEFAULT 0,played integer NOT NULL DEFAULT 0);
 CREATE UNIQUE INDEX IF NOT EXISTS fc_name ON fc_players(lower(name));
 CREATE TABLE IF NOT EXISTS fc_sessions (
 id text PRIMARY KEY, name text NOT NULL REFERENCES fc_players(name), expires timestamptz NOT NULL);
 CREATE TABLE IF NOT EXISTS fc_rooms (code text PRIMARY KEY, state jsonb NOT NULL, expires timestamptz NOT NULL);
 CREATE TABLE IF NOT EXISTS fc_limits (id text PRIMARY KEY, hits integer NOT NULL, expires timestamptz NOT NULL);
 `);
  });
}
async function rate(label, max) {
  const result = await pool.query(
    `INSERT INTO fc_limits VALUES($1,1,now()+interval '1 minute')
 ON CONFLICT(id) DO UPDATE SET hits=CASE WHEN fc_limits.expires<=now() THEN 1 ELSE fc_limits.hits+1 END,
 expires=CASE WHEN fc_limits.expires<=now() THEN excluded.expires ELSE fc_limits.expires END RETURNING hits`,
    [digest(label)],
  );
  check(result.rows[0].hits <= max, "Too many attempts. Wait one minute.");
}
async function handle(req, res, b) {
  const { action, name, avatar, pass, limit, penalty, max, code } = b;
  const ip =
    req.headers["x-vercel-forwarded-for"] ||
    req.headers["x-forwarded-for"]?.split(",")[0] ||
    req.socket?.remoteAddress ||
    "unknown";
  const sid = digest(
    req.headers.cookie?.match(/(?:^|; *)fc=([a-f0-9]{64})(?:;|$)/)?.[1] || "",
  );
  const cookie = (id) =>
    res.setHeader(
      "Set-Cookie",
      "fc=" +
        id +
        "; HttpOnly; SameSite=Strict; Secure; Path=/; Max-Age=" +
        (id ? 604800 : 0),
    );
  const valid = ["♠", "♥", "♦", "♣", "★", "♛"].includes(avatar);
  if (action === "logout") {
    await pool.query("DELETE FROM fc_sessions WHERE id=$1", [sid]);
    cookie("");
    return null;
  }
  if (action === "login" || action === "register") {
    await rate("auth:" + ip, 18);
    check(
      typeof name === "string" &&
        /^[a-zA-Z][a-zA-Z0-9_]{2,15}$/.test(name) &&
        !(name in Object.prototype),
      "Use 3–16 letters, digits or underscores. Start with a letter.",
    );
    check(
      typeof pass === "string" && pass.length >= 12 && pass.length <= 128,
      "Use a password of 12–128 characters.",
    );
    const row = (
      await pool.query("SELECT * FROM fc_players WHERE lower(name)=lower($1)", [
        name,
      ])
    ).rows[0];
    const salt = row?.salt || token(),
      key = await hash(pass, salt),
      id = token();
    const result = await transaction(async (db) => {
      let player;
      if (action === "register") {
        check(valid);
        player = (
          await db.query(
            "INSERT INTO fc_players(name,avatar,salt,hash) VALUES ($1,$2,$3,$4) ON CONFLICT DO NOTHING RETURNING " +
              profile,
            [name, avatar, salt, key],
          )
        ).rows[0];
        check(player, "Username already taken.");
      } else {
        check(
          row && timingSafeEqual(row.hash, key),
          "Incorrect name or password.",
        );
        player = {
          name: row.name,
          avatar: row.avatar,
          wins: row.wins,
          played: row.played,
        };
      }
      await db.query("DELETE FROM fc_sessions WHERE id=$1", [sid]);
      await db.query(
        "INSERT INTO fc_sessions VALUES($1,$2,now()+interval '7 days')",
        [digest(id), player.name],
      );
      return player;
    });
    cookie(id);
    return result;
  }
  const p = (
    await pool.query(
      "SELECT p.* FROM (SELECT " +
        profile +
        " FROM fc_players) p JOIN fc_sessions s ON s.name=p.name WHERE s.id=$1 AND s.expires>now()",
      [sid],
    )
  ).rows[0];
  if (action === "me") return p || null;
  check(p, "Sign in again to play online.");
  const n = p.name;
  if (action === "avatar") {
    check(valid);
    await pool.query("UPDATE fc_players SET avatar=$1 WHERE name=$2", [
      avatar,
      n,
    ]);
    return { ...p, avatar };
  }
  const snapshot = (r) => {
    const { g, created, ...info } = r;
    return { ...info, game: g ? match.view(g, n) : null };
  };
  if (action === "create") {
    await rate("create:" + n, 8);
    check(
      [max, limit, penalty].every(Number.isInteger) &&
        max >= 2 &&
        max <= 6 &&
        limit >= 1 &&
        limit <= 9999 &&
        penalty >= 1 &&
        penalty <= 999,
    );
    const r = {
      code: randomBytes(5).toString("hex").toUpperCase(),
      players: [n],
      avatars: { [n]: p.avatar },
      limit,
      penalty,
      max,
      chat: [],
      created: Date.now(),
    };
    await pool.query(
      "INSERT INTO fc_rooms VALUES($1,$2,now()+interval '30 minutes')",
      [r.code, r],
    );
    return snapshot(r);
  }
  check(["poll", "join", "start", "leave", "move", "chat"].includes(action));
  check(
    typeof code === "string" && /^[A-F0-9]{10}$/.test(code),
    "Invalid room code.",
  );
  if (action !== "poll")
    await rate(
      action + ":" + n,
      action === "join" ? 12 : action === "chat" ? 25 : 100,
    );
  return transaction(async (db) => {
    // Serialize only this room. A stale move cannot score a match twice.
    const row = (
      await db.query(
        "SELECT state,expires FROM fc_rooms WHERE code=$1 AND expires>now() FOR UPDATE",
        [code],
      )
    ).rows[0];
    const r = row?.state;
    check(
      r && Date.now() - r.created < 14400000,
      "Room unavailable or expired.",
    );
    if (action === "join" && !r.players.includes(n)) {
      check(
        !r.g && r.players.length < r.max,
        "Table is full or already playing.",
      );
      r.players.push(n);
      r.avatars[n] = p.avatar;
    }
    check(r.players.includes(n), "Room unavailable or expired.");
    if (action === "leave" && !r.g) {
      r.players = r.players.filter((k) => k !== n);
      delete r.avatars[n];
      if (!r.players.length) {
        await db.query("DELETE FROM fc_rooms WHERE code=$1", [code]);
        return null;
      }
    }
    if (action === "start") {
      check(!r.g && r.players[0] === n && r.players.length >= 2);
      r.g = match.start(r.players, r.limit, r.penalty);
    }
    const before = r.g?.rev;
    if (r.g) match.tick(r.g);
    if (action === "move") {
      check(r.g);
      try {
        match.move(r.g, n, b);
      } catch {
        throw new Notice("Turn changed or move invalid. Try again.");
      }
      if (r.g.winner) {
        for (const k of [...r.players].sort())
          await db.query(
            "UPDATE fc_players SET played=played+1,wins=wins+$1 WHERE name=$2",
            [Number(k === r.g.winner), k],
          );
      }
    }
    if (action === "chat") {
      check(
        typeof b.text === "string" &&
          b.text.length <= 140 &&
          b.text.trim() &&
          !b.text.includes("\0"),
      );
      r.chat.push({ name: n, text: b.text.trim(), ts: Date.now() });
      r.chat = r.chat.slice(-40);
    }
    if (
      action !== "poll" ||
      before !== r.g?.rev ||
      row.expires - Date.now() < 1740000
    ) {
      await db.query(
        "UPDATE fc_rooms SET state=$1,expires=least(now()+interval '30 minutes',to_timestamp($2::double precision)) WHERE code=$3",
        [r, (r.created + 14400000) / 1000, code],
      );
    }
    return action === "leave" ? null : snapshot(r);
  });
}
module.exports = async function handler(req, res) {
  res.setHeader("Cache-Control", "private, no-store");
  res.setHeader("Content-Type", "application/json");
  function reply(status, obj) {
    res.statusCode = status;
    res.end(JSON.stringify(obj));
  }
  try {
    const url = process.env.DATABASE_URL || process.env.POSTGRES_URL;
    if (!url)
      return reply(503, {
        error:
          "Connect Neon Postgres to this Vercel project and redeploy. DATABASE_URL is missing.",
      });
    if (req.method !== "GET") {
      check(
        req.method === "POST" &&
          req.headers.origin === "https://" + req.headers.host &&
          req.headers["content-type"]?.split(";")[0] === "application/json",
      );
      check(
        req.body &&
          typeof req.body === "object" &&
          !Array.isArray(req.body) &&
          JSON.stringify(req.body).length <= 4096,
      );
    }
    if (!pool) {
      // Make remote TLS verification explicit across node-postgres versions.
      // Leave loopback URLs unchanged for the local PostgreSQL test suite.
      const database = new URL(url);
      if (!["localhost", "127.0.0.1", "[::1]"].includes(database.hostname)) {
        database.searchParams.set("sslmode", "verify-full");
      }
      pool = new Pool({
        connectionString: database.toString(),
        max: 4,
        idleTimeoutMillis: 5000,
        connectionTimeoutMillis: 8000,
        allowExitOnIdle: true,
      });
      pool.on("error", (e) => console.error("Database connection", e.code));
    }
    if (!ready)
      ready = setup().catch((err) => {
        ready = null;
        throw err;
      });
    await ready;
    if (req.method === "GET") {
      await pool.query("SELECT 1");
      return reply(200, { ok: true, build: "ssl-fix-1" });
    }
    if (Math.random() < 0.005)
      await pool.query(
        "DELETE FROM fc_limits WHERE expires<=now(); DELETE FROM fc_sessions WHERE expires<=now(); DELETE FROM fc_rooms WHERE expires<=now()",
      );
    const data = await handle(req, res, req.body);
    reply(200, { data });
  } catch (e) {
    if (e instanceof Notice) return reply(400, { error: e.message });
    console.error("Game API failure", e.code || e.name);
    reply(503, {
      error:
        "Database unavailable. Check the Vercel database connection and function logs.",
    });
  }
};
