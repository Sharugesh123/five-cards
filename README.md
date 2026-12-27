# 5 Cards · The Card Club
 
See [MOBILE.md](MOBILE.md) for touch controls, home screen installation and deployment.

**Deploying on Vercel?** Start with [VERCEL-SETUP.md](VERCEL-SETUP.md). The instructions below are for the standalone Node server.


## Play locally

Use Node.js 24. The production build is included and the server uses only built-in Node modules. Extract the full ZIP before launching.

On Windows, double-click Play-Windows.cmd. On macOS, Linux or Windows you can also open a terminal in this folder and run

```sh
node server.cjs
```

Open http://localhost:3000 in the browser. Use that exact address for account access. Keep the terminal open. Stop with Ctrl+C. Opening the HTML file directly will fail.

## At the table

- Click the profile badge for a device nickname or account settings. Online names are fixed. Choose a unique password of 12–128 characters. There is no password recovery.
- Choose Play offline for 2–6 seats. Tactical bots consider visible hand sizes and matching discards. Pick a draw source, select one or more cards of the same rank, then Swap. Call Show on your turn when you think you have the lowest score. A tied low counts. Each round's wild rank scores zero. Wrong shows charge the chosen penalty. The last remaining player wins.
- Wait for Offline ready before disconnecting. Use the same browser and address. One unfinished offline match and local statistics are shared by that browser profile. Clearing site data removes them. Offline scores are kept separate from account results.
- Music starts on interaction where the browser allows it. The music button selects Velvet Hour or Neon Run, two original 40-second instrumental loops, and controls volume. Music off keeps the card effects. Mute all silences both.
- For a local multiplayer test, use separate browser profiles or a normal and private window. Register different accounts. Choose Play with friends, create a room, then share the ten-character code privately. Join with the second account and let the host start. Use the same account and code to reconnect. Exiting a running table leaves the seat reserved. Missed turns skip after 20 seconds. Any seat can advance after Show, or the round advances automatically.

## Development and checks

```sh
npm ci
npm run build
npm run verify
npm test -- --watchAll=false --runInBand
npm run serve
```

The included build matches the source. Rebuild after changing the client. npm start builds and launches the complete game. npm run dev runs only the React development UI. The server integration test uses loopback port 39281 and a temporary in-memory database.

## Hosting with friends over the internet

Use one long-running Node 24 process behind an HTTPS reverse proxy, with persistent disk. A static upload of build alone only supports local play. Serve the game and /api under the same origin at the site root. The original Firebase database is no longer contacted. Its live rules and data were not changed. Review and restrict that database separately before retiring the original site.

Set ORIGIN to the exact public HTTPS origin without a trailing slash, PORT to the internal listening port, and DB_PATH to a writable persistent SQLite file outside build. For example, with a domain and directory you control, run

```sh
ORIGIN=https://cards.example.com PORT=3000 DB_PATH=/data/players.sqlite node server.cjs
```

Expose only the HTTPS proxy. Preserve the Origin header and disable API caching. Use edge rate limits for registration and login. Requests proxied through one IP share the process limits. Back up the database and keep it out of Git. Do not publish the source folder as static content. Use the supplied Node server.

Profiles and online records persist in SQLite. The server uses salted scrypt password hashes, expiring HttpOnly SameSite cookies, secure cookies in HTTPS mode, origin checks, bounded chat and request limits. It validates moves, controls dealing and reveals opponents' cards only after Show. A room code is an invitation, so share it only with intended players.

Rooms, chat and login sessions are in memory. Restarting clears them. Rooms expire after 30 minutes without requests or four hours total. A disconnected player is skipped and stays in the match. This version is designed for private games. Before a public launch, review dependencies, add account recovery and moderation, and load-test the server. No independent security audit or public deployment has been performed.
