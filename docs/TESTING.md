# Testing

| Layer | How | Status in this repo |
|---|---|---|
| Engine rules, scoring, RNG, projections, bots | `npm test --prefix functions` (28 tests: conservation of 52 cards, tie/penalty/elimination, timeouts, forfeits, no leakage, 25×3 full bot games per difficulty, hard bot beats easy) | **Run & passing** |
| Services: matchmaking, rooms, rewards exactly-once, caps, replay/stale moves, suspension, shop, daily, reports, admin RBAC, retention | same command (24 tests on an in-memory store) | **Run & passing** |
| Rules lint | `rules.static.test.js` (6) | **Run & passing** |
| Rules behaviour | `rules-tests/` with the Database emulator (CI job `rules`) | Written; **not run here** (needs emulator/Java) |
| Web components | `npm test --prefix web` (7) + production build | **Run & passing** |
| Multiplayer / E2E | Emulator suite + two browser profiles; `scripts/load-test.mjs` | Script provided; **not run here** |
| Engine throughput | `npm run bench` → ~15 500 validated moves/s/core measured here | **Run** |
| Load | `BOTS=200 USE_EMULATORS=true node scripts/load-test.mjs`, then repeat on staging with App Check debug token and the *same region* as production; target p95 < 400 ms | **You must run** |
| Security | Rules tests, `npm audit` (0 high/critical), CodeQL, gitleaks; then manual: try reading `matches/*/secret`, writing `users/me/private/coins`, calling admin callables as a player, replaying a captured `submitMove` | Partly automated; pen-test **you must run** |
| Compatibility | Chrome/Safari/Firefox, iOS Safari (landscape + notch), Android Chrome, low-end phone, 3G throttling | **You must run** |
