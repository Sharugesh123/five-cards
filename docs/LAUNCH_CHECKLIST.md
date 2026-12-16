# Launch checklist — honest status

Legend: ✅ done & verified in this repo · 🟡 implemented, needs verification with real accounts · ⛔ needs your decision/work

## Game & server
- ✅ Server-authoritative engine, CSPRNG shuffle, rules from 1.x, 3 bot levels
- ✅ Hidden hands/stock (projection tests); replay/stale-move protection; exactly-once rewards; reward caps
- 🟡 Callable wiring (App Check, auth claims, scheduler) — loads and exports 35 functions; **never executed against real Firebase**. Run the emulator suite and play 2-browser games before anything else.
- 🟡 `database.rules.json` — linted; emulator tests written but not executed.
- 🟡 RTDB transaction behaviour (null-guess handling) is implemented per documented semantics; exercise under concurrency in staging.

## Product
- ✅ Lobby, auth (email/Google/guest + guest→account linking), profiles/avatars, quick match (2–4), private rooms with codes/links, bots (easy/medium/hard), timers, live scoreboard, round/game results, reactions, history, leaderboard, tiers, achievements, daily reward, shop (skins/themes), notifications, settings, tutorial, account deletion, support form, reports, admin dashboard, maintenance & forced-update gates
- 🟡 Voice chat: WebRTC mesh with signalling via rules-restricted RTDB paths. Untested in browsers here; **needs a TURN server** for reliability on mobile networks.
- ⛔ Push notifications (FCM) are not implemented; notifications are in-app.
- ⛔ Card-flight animations are CSS (deal, discard landing, glow) rather than a physics/path animation; polish with real devices.
- ⛔ Audio is the original synthesized set (no licensing issues); sliders added.

## Legal & assets
- ✅ Assets: fonts (OFL via Fontsource), synthesized audio, CSS-drawn cards, emoji avatars, original icons. Emoji glyphs render with the user's system emoji font.
- ⛔ Privacy Policy / Terms / Guidelines are **templates**: lawyer review, company name, governing law, data-controller contact (and India DPDP Act / GDPR specifics if you target those users).
- ⛔ Age gate is a checkbox (13+). Decide if you need stronger verification for your markets.

## Before opening to the public
1. ⛔ Create dev + prod Firebase projects, enforce App Check, restrict API key (DEPLOYMENT.md)
2. ⛔ Run emulator rules tests; run the load test on staging; fix findings
3. ⛔ Backup + restore drill; alerting configured; first admin created with MFA
4. ⛔ Cross-device QA (iOS Safari landscape/notch, Android, tablet, desktop); accessibility pass (keyboard, contrast)
5. ⛔ External penetration test or at least the manual attack list in TESTING.md
6. ⛔ Soft launch (invite-only) for a week; watch error rate, p95, abuse reports; then open
