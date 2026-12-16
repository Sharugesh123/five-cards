# Architecture

## Principle: the client is a renderer
The browser never decides anything that matters. It sends *intent* (`submitMove`) and renders what the server projects.

```
React app ──callable (HTTPS, App Check, ID token)──▶ Cloud Functions ──Admin SDK──▶ Realtime Database
    ▲                                                                                    │
    └─────────── onValue listeners on projections the rules allow this user to read ◀─────┘
```

## Data model (Realtime Database)
| Path | Who can read | Who can write |
|---|---|---|
| `users/{uid}/profile` (name, avatar, rating, tier, equipped) | any signed-in user | server only |
| `users/{uid}/private` (coins, xp, owned, achievements, daily, status, activeMatch) | owner | server only |
| `users/{uid}/history`, `notifications` | owner | server (owner may set `notifications/*/read=true`) |
| `users/{uid}/settings` | owner | owner, schema-validated |
| `leaderboard` | signed-in | server only |
| `rooms/{id}` | room members | server only |
| `matches/{id}/secret` (**full state: stock, all hands**) | **nobody** | server only |
| `matches/{id}/pub` (scores, turn, pile top, hand *counts*) | match members | server only |
| `matches/{id}/hands/{uid}` | **only that player** | server only |
| `matches/{id}/presence/{uid}`, `voice/{to}/{from}` | self / recipient | self |
| `roomCodes, matchmaking, activeMatches, rateLimits, reports, support, auditLogs` | nobody (callables for staff) | server only |
| `system/public` (maintenance, announcements, min version) | everyone | server only |

## A move, end to end
1. Client: `submitMove({matchId, expectedVersion, move})` with a fresh App Check token.
2. Wrapper: validates the shape with zod (strict), authenticates, checks maintenance/min version/suspension, rate limits.
3. Service: confirms membership, then a **transaction** on `matches/{id}/secret`: version must equal `expectedVersion`; the pure engine validates (turn owner, card ownership, same-rank drops) and returns the next state.
4. Projections are written version-guarded (`pub`, each human's `hands`). Clients render when `hands.v === pub.v`.
5. If the match finished: `finalize` runs exactly once (compare-and-set flag): placements → Elo → coins/XP (capped) → stats → achievements → history → leaderboard.

Bots, round advance and timeouts happen on the server when *due*: any seated client nudges `advanceMatch` at the due time; a
1-minute scheduler is the safety net for abandoned tables. The server only acts if the deadline truly passed.

## Scaling
* Functions are stateless; state is per-match and tiny (~3 KB). Engine cost ≈ 15 k validated moves/s/core (`npm run bench`), so database round-trips dominate, not CPU.
* One RTDB instance handles ~200 k concurrent connections / 1 000 writes/s per instance; shard by creating more database instances (match ids route to an instance) if you outgrow it. Matches are independent so sharding is straightforward.
* Matchmaking queues are tiny single nodes; for >1 000 queued players, shard per rating band.
