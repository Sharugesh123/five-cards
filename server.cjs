const http = require("node:http"),
  fs = require("node:fs"),
  path = require("node:path");
const { randomBytes, scrypt, timingSafeEqual } = require("node:crypto");
const { DatabaseSync } = require("node:sqlite");
const game = require("./src/game/match");
const port = Number(process.env.PORT || 3000),
  origin = process.env.ORIGIN || "http://localhost:" + port;
const secure = origin.startsWith("https://");
if (!secure && !/^http:\/\/(localhost|127\.0\.0\.1):\d+$/.test(origin))
  throw Error("Set ORIGIN to an HTTPS origin");
const db = new DatabaseSync(process.env.DB_PATH || "players.sqlite");
db.exec(
  "CREATE TABLE IF NOT EXISTS users(name TEXT PRIMARY KEY COLLATE NOCASE,salt TEXT,hash BLOB,avatar TEXT,played INTEGER DEFAULT 0,wins INTEGER DEFAULT 0)",
);
const user = (n) =>
  db.prepare("SELECT name,avatar,played,wins FROM users WHERE name=?").get(n);
const sessions = new Map(),
  rooms = new Map(),
  limits = new Map();
const token = () => randomBytes(32).toString("hex");
function requireOk(ok, msg = "Request rejected") {
  if (!ok) throw new Error(msg);
}
function rate(key, max) {
  const now = Date.now();
  if (!limits.has(key) || limits.get(key).end <= now)
    limits.set(key, { end: now + 60000, count: 0 });
  requireOk(
    ++limits.get(key).count <= max,
    "Too many requests. Wait one minute.",
  );
}
const ttl = 86400000 * 7;
let busy = 0;
async function password(pass, salt) {
  requireOk(busy < 3, "Server busy. Try again shortly.");
  busy++;
  try {
    return await require("node:util").promisify(scrypt)(pass, salt, 64, {
      N: 32768,
      r: 8,
      p: 3,
      maxmem: 64 * 1024 * 1024,
    });
  } finally {
    busy--;
  }
}
function sweep() {
  const now = Date.now();
  for (const [id, s] of sessions) if (s.until <= now) sessions.delete(id);
  for (const [id, l] of limits) if (l.end <= now) limits.delete(id);
  for (const [id, r] of rooms)
    if (now - r.seen > 1800000 || now - r.created > 14400000) rooms.delete(id);
}
setInterval(sweep, 60000).unref();
function snapshot(r, n) {
  const { g, seen, created, ...room } = r;
  return { ...room, game: g ? game.view(g, n) : null };
}
async function api(req, res, b) {
  const { action, name, pass, avatar, code, limit, penalty, max } = b;
  const sid = req.headers.cookie?.match(
    /(?:^|; *)fc=([a-f0-9]{64})(?:;|$)/,
  )?.[1];
  const session = sessions.get(sid);
  const n = session?.until > Date.now() ? session.name : null;
  const ip = req.socket.remoteAddress;
  const cookie = (id) =>
    res.setHeader(
      "Set-Cookie",
      "fc=" +
        id +
        "; HttpOnly; SameSite=Strict; Path=/; Max-Age=" +
        (id ? ttl / 1000 : 0) +
        (secure ? "; Secure" : ""),
    );
  const validAvatar = ["♠", "♥", "♦", "♣", "★", "♛"].includes(avatar);
  if (action === "me") return user(n || "") || null;
  if (action === "logout") {
    sessions.delete(sid);
    cookie("");
    return null;
  }
  if (action === "register" || action === "login") {
    rate("auth" + ip, 24);
    requireOk(
      typeof name === "string" &&
        /^[a-zA-Z][a-zA-Z0-9_]{2,15}$/.test(name) &&
        !(name in Object.prototype),
      "Use 3–16 letters, digits or underscores. Start with a letter.",
    );
    requireOk(
      typeof pass === "string" && pass.length >= 12 && pass.length <= 128,
      "Use a password of 12–128 characters.",
    );
    const row = db.prepare("SELECT * FROM users WHERE name=?").get(name);
    const salt = row?.salt || token(),
      hash = await password(pass, salt);
    if (action === "register") {
      requireOk(validAvatar && !user(name), "Name unavailable");
      db.prepare(
        "INSERT INTO users(name,salt,hash,avatar) VALUES(?,?,?,?)",
      ).run(name, salt, hash, avatar);
    } else
      requireOk(
        row && timingSafeEqual(hash, row.hash),
        "Incorrect name or password",
      );
    const p = user(name),
      id = token();
    sessions.delete(sid);
    sessions.set(id, { name: p.name, until: Date.now() + ttl });
    cookie(id);
    return p;
  }
  requireOk(n, "Sign in again to play online.");
  rate("player" + n, 200);
  if (action === "avatar") {
    requireOk(validAvatar);
    db.prepare("UPDATE users SET avatar=? WHERE name=?").run(avatar, n);
    return user(n);
  }
  if (action === "create") {
    rate("new" + n, 8);
    requireOk(
      rooms.size < 1000 &&
        [max, limit, penalty].every(Number.isInteger) &&
        max >= 2 &&
        max <= 6 &&
        limit >= 1 &&
        limit <= 9999 &&
        penalty >= 1 &&
        penalty <= 999,
    );
    let key;
    do {
      key = randomBytes(5).toString("hex").toUpperCase();
    } while (rooms.has(key));
    const r = {
      players: [n],
      avatars: { [n]: user(n).avatar },
      code: key,
      limit,
      penalty,
      max,
      chat: [],
      created: Date.now(),
      seen: Date.now(),
    };
    rooms.set(key, r);
    return snapshot(r, n);
  }
  const r = rooms.get(code);
  if (action === "join") rate("join" + n, 12);
  requireOk(r, "Room unavailable or expired.");
  if (action === "join" && !r.players.includes(n)) {
    requireOk(
      !r.g && r.players.length < r.max,
      "Table is full or already playing.",
    );
    r.players.push(n);
    r.avatars[n] = user(n).avatar;
  }
  requireOk(r.players.includes(n), "Room unavailable or expired.");
  r.seen = Date.now();
  if (action === "leave" && !r.g) {
    r.players = r.players.filter((p) => p !== n);
    delete r.avatars[n];
    if (!r.players.length) rooms.delete(code);
    return null;
  }
  if (action === "start") {
    requireOk(!r.g && r.players[0] === n && r.players.length >= 2);
    r.g = game.start(r.players, r.limit, r.penalty);
  }
  if (r.g) game.tick(r.g);
  if (action === "move") {
    requireOk(r.g);
    game.move(r.g, n, b);
    if (r.g.winner) {
      db.exec("BEGIN");
      try {
        for (const p of r.players)
          db.prepare(
            "UPDATE users SET played=played+1,wins=wins+? WHERE name=?",
          ).run(Number(p === r.g.winner), p);
        db.exec("COMMIT");
      } catch (e) {
        db.exec("ROLLBACK");
        throw e;
      }
    }
  }
  if (action === "chat") {
    rate("chat" + n, 25);
    requireOk(
      typeof b.text === "string" && b.text.length <= 140 && b.text.trim(),
    );
    r.chat.push({ name: n, text: b.text.trim(), ts: Date.now() });
    r.chat = r.chat.slice(-40);
  }
  return snapshot(r, n);
}
const assets = new Map(),
  root = path.join(__dirname, "build");
for (const f of fs.readdirSync(root, { recursive: true }))
  if (fs.statSync(path.join(root, f)).isFile() && !f.endsWith(".map"))
    assets.set("/" + f.split(path.sep).join("/"), path.join(root, f));
const types = {
  html: "text/html",
  js: "text/javascript",
  css: "text/css",
  json: "application/json",
  png: "image/png",
  mp3: "audio/mpeg",
  woff2: "font/woff2",
  woff: "font/woff",
  ico: "image/x-icon",
  svg: "image/svg+xml",
};
http
  .createServer(async (req, res) => {
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader(
      "Content-Security-Policy",
      "default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; frame-ancestors 'none'; object-src 'none'; base-uri 'none'",
    );
    res.setHeader("Cache-Control", "no-cache");
    if (req.url === "/api" || req.url === "/api/game") {
      res.setHeader("Cache-Control", "no-store");
      res.setHeader("Content-Type", "application/json");
      try {
        requireOk(
          req.method === "POST" &&
            req.headers.origin === origin &&
            req.headers["content-type"] === "application/json",
        );
        rate("ip" + req.socket.remoteAddress, 3600);
        let raw = "";
        req.setEncoding("utf8");
        for await (const chunk of req) {
          raw += chunk;
          requireOk(raw.length <= 4096);
        }
        const data = await api(req, res, JSON.parse(raw));
        res.end(JSON.stringify({ data }));
      } catch (e) {
        res.statusCode = 400;
        res.end(
          JSON.stringify({
            error:
              e.constructor === Error && !e.code ? e.message : "Request failed",
          }),
        );
      }
      return;
    }
    const file = assets.get(req.url === "/" ? "/index.html" : req.url);
    if (!file) {
      res.writeHead(404);
      res.end();
      return;
    }
    res.setHeader(
      "Content-Type",
      types[file.split(".").pop()] || "application/octet-stream",
    );
    fs.createReadStream(file).pipe(res);
  })
  .listen(port, secure ? "0.0.0.0" : "127.0.0.1", () =>
    console.log("5 Cards at " + origin),
  );
