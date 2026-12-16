# Five Cards 2.0

Server-authoritative online multiplayer version of the Five Cards game (Swap · Claim · Survive).
React (Vite) frontend on **Vercel**, **Firebase** Auth + Realtime Database + Cloud Functions, **GitHub** CI.

```
functions/   Trusted backend (Node 20, Cloud Functions v2)
  src/engine/     Pure game engine: shuffle (crypto RNG), deal, move validation, scoring, bots   ← the anti-cheat core
  src/services/   users, matches, rooms+matchmaking, admin, sweeper (all storage via an injected port)
  src/lib/        validation (zod), rate limiting, store port (Admin SDK adapter + in-memory test double)
  src/handlers/   callable wrapper: App Check, auth, maintenance, version gate, suspension, rate limit, error mapping
  test/           58 tests (engine, services, rules lint)
web/         React app (lobby, table, shop, leaderboard, admin, tutorial, legal…)
database.rules.json   Deny-by-default RTDB rules
rules-tests/  Emulator tests for the rules (run in CI)
scripts/      grant-role, backup, bench-engine, load-test, check-catalog
docs/         ARCHITECTURE · SECURITY · DEPLOYMENT · OPERATIONS · TESTING · LAUNCH_CHECKLIST
```

## Quick start (local, emulators)
```bash
npm i -g firebase-tools
npm ci --prefix functions && npm ci --prefix web
cp .firebaserc.example .firebaserc                 # put your project ids in
cp web/.env.example web/.env.local                 # VITE_USE_EMULATORS=true for local
npm run emulators                                  # auth, functions, database
npm run dev --prefix web
npm test                                           # engine + services + web + catalog
```
Full deployment: `docs/DEPLOYMENT.md`. **Read `docs/LAUNCH_CHECKLIST.md` before going public.**

## Rules preserved from 1.x
5 cards each; take from Stock or Discard, drop one card (or several of the same rank), swap; one wild rank per
round worth 0; A=1, 2–9 face, 10/J/Q/K=10; SHOW wins on lowest total (ties to caller) → caller 0, others add totals,
wrong SHOW → penalty; elimination at the score limit; last player standing wins; 20 s turn timer (turn skipped).
Additions for online play: 3 consecutive timeouts forfeit; server-driven bots; ranked/private/practice modes.
