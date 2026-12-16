# Operations

**Monitoring** – Cloud Functions logs/Error Reporting (automatic); set alert policies on function error rate, p95 latency and RTDB concurrent connections. Web errors → Sentry when `VITE_SENTRY_DSN` is set (PII scrubbed, sourcemaps are hidden). Uptime check on the Vercel URL.
**Backups** – (1) enable Firebase *Realtime Database automated backups* in the console (daily, GCS, retention ≥ 30 d); (2) weekly logical export with `scripts/backup.mjs` stored in a private bucket; (3) *restore drill* once before launch: restore into dev and sign in.
**Activity logging** – admin actions → `auditLogs` (who, what, when). Function logs carry uid + error stack. Retention: auditLogs/reports 12 months (prune by script), matches 30 days (`dailyRetention`).
**Moderation flow** – player ⚑ → `reports` → Admin → Reports → Actioned/Dismissed; suspend from Players tab (temporary or permanent); restoring clears the flag and re-enables sign-in. Appeals via support form/email.
**Recovery** – lost password: email reset. Guests can upgrade to keep progress. Accidental deletion: restore from backup (document SLA). Stuck match: the sweeper advances/forfeits within ~1–2 min.
**Maintenance** – Admin → Overview → Maintenance on; players see a maintenance screen, staff keep access.
**Capacity** – watch RTDB connections/bandwidth and function concurrency; raise `maxInstances` in `handlers/wrap.js`; see ARCHITECTURE → Scaling.
**Incident basics** – kill switch = maintenance mode; revert Vercel deployment (instant rollback); roll back functions by redeploying the previous git tag.
