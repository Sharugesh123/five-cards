# 5 Cards on a phone

This is an installable web game. It runs from your Vercel address and uses the same game rules and online accounts as the desktop version.

## Deploy the update

Extract the ZIP first. In the existing GitHub project, replace the app files with the contents of the five-cards-main folder. Keep package.json, api, public, src and vercel.json together at the project root. Keep your existing Vercel production settings and the private DATABASE_URL. Do not commit .env files or database credentials. Push the updated source and wait for a successful production deployment. See VERCEL-SETUP.md for the database steps.

Open /api/game on your deployed domain. A healthy response is {"ok":true}. If registration reports missing DATABASE_URL, check the Neon connection for Production and redeploy after it is connected. Offline play requires no account.

## Start playing

- On a phone, open the HTTPS site. If an older game is visible, close all game tabs and reopen the site. When offered, tap Install game. You can also use your browser's Add to Home Screen option.
- Pick Play offline, select 2–6 seats and tap Deal cards. For offline use, let the service worker finish its first download. Play an offline match once before disconnecting.
- Tap Stock or Discard, choose cards with matching ranks, then tap Swap. Tap the same card again to deselect. The star marks a wild rank. Show asks for confirmation before revealing your hand.
- Rotate to use the two-column layout. Your selected cards stay selected. Use the top-left menu for rules, history, sound and exit. Tap Limit to go straight to scores.
- When playing offline, opening the menu or switching apps pauses the game. Save and exit keeps one game on this device. Clearing browser storage removes it.
- Online play uses a live timer even during chat or when another app is open. Use Share invitation if available, or tap the room code to copy it. Your friends can sign in and enter the code under Play with friends.
