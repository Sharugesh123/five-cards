# Security model

| Threat | Control (where) |
|---|---|
| Peeking at opponents' cards / the stock | Full state only in `matches/*/secret` (no client read rule). Each player can read only `hands/{their uid}`. Public projection contains hand *counts*. Hands of finished rounds are revealed only in `roundResult`. Tested: `projectPublic never exposes…`, `rules.test.js` |
| Editing score/coins/rating via devtools or REST | No client write rules on any of those paths. Only Admin-SDK code writes them. `rules.static.test.js` asserts the exact list of client-writable paths |
| Illegal/out-of-turn moves, using cards you don't hold | Pure engine validates every move; throws on anything illegal. Tested with malformed/cheating inputs |
| Predictable shuffles | `crypto.randomInt` (rejection-sampled) Fisher–Yates |
| Replay of captured requests | `expectedVersion` optimistic concurrency (replay fails); App Check **limited-use tokens** (`consumeAppCheckToken`) on sensitive callables; Firebase ID tokens are short-lived |
| Automated abuse / bots / scripted API calls | App Check (reCAPTCHA Enterprise) enforced on Functions and the Database; per-user, per-action persistent rate limits; strict schemas; guests can't use ranked |
| Privilege escalation | Roles are custom claims set only via `scripts/grant-role.mjs` (needs Admin credentials). Every admin callable re-checks the claim server-side and writes an audit log. Admin UI gating is cosmetic |
| Unauthorised room access | Room codes are 6 chars from a 31-symbol alphabet via CSPRNG, only resolvable server-side; join requires auth + capacity + lobby state; rooms/matches readable by members only |
| XSS | React escapes output; no `dangerouslySetInnerHTML`; names validated (letters/digits/space/`._-`); chat is a fixed whitelist of emoji/phrases (no free text); strict CSP + `frame-ancestors 'none'` in `vercel.json` |
| Reward farming / collusion | Ranked requires verified non-guest accounts; private rooms pay no coins/rating; bot games capped at 60 coins/day; global 800 coins/day cap; one active match per user |
| Stolen/leaked keys | The Firebase web config is public by design. Restrict the API key by HTTP referrer + API list; enforce App Check. No server secrets exist in the client. TURN credentials live in Secret Manager. Service-account files are git-ignored; gitleaks runs in CI |
| Suspended users | DB-backed check on every callable (covers unexpired tokens), Auth account disabled for permanent bans, refresh tokens revoked, forfeited from live match, removed from leaderboard |
| Supply chain | Dependabot, `npm audit` gate (0 high/critical today), CodeQL, lockfiles, `npm ci` |

## Known limits (be aware)
* RTDB rules can't cheaply check "is suspended", so an already-issued ID token may *read* its own data for up to 1 h after a ban; it cannot *act* (all actions are callables that check).
* A player's own device necessarily knows their own hand. Screenshot-sharing / out-of-band collusion between friends cannot be prevented technically; moderation + reports cover it.
* Admin MFA: enable Identity Platform (Blaze) and require MFA for staff accounts; the code can't enforce this by itself.
* Voice chat exposes participants' IP addresses to each other (WebRTC). It is opt-in and disclosed in the privacy policy.
