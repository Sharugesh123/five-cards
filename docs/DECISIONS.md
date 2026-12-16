# Notable decisions
* **Realtime Database, not Firestore** – lowest-latency fan-out for small hot documents, and `onDisconnect` presence. Match state is JSON strings, avoiding RTDB's array/null quirks.
* **Everything is a callable** – one chokepoint for auth, App Check, validation and rate limiting; clients have almost no write rules.
* **Practice games run on the server too** – so the client needs no copy of the rules (no desync, nothing to tamper with); rewards are capped.
* **No free-text chat** – emoji/phrase whitelist removes the largest moderation/XSS surface; add moderated text chat later if desired.
* **Elo for n players** via pairwise averaging; ranked requires all-human tables and verified accounts.
* **3-timeout forfeit** is an online-only addition to stop stalling.
* **Zod 4 / Firebase 13 / React Router 7** chosen to clear all high-severity `npm audit` findings.
