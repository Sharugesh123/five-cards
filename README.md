# 5 Cards — Swap · Claim · Survive

A multiplayer card game you can play against AI or online with friends. Installable as a phone app (PWA).

## Run it

```bash
npm install
npm start        # http://localhost:3000
npm test         # unit tests + smoke test
npm run build    # production build
```

## Project structure

```
src/
  App.js                    app root: picks which screen to show
  fonts.js                  bundled fonts (Playfair Display, Inter, JetBrains Mono)
  theme.js                  design tokens (T) and global CSS + animations
  game/
    constants.js            suits, ranks, points, AI names
    deck.js                 makeDeck, shuffle, scoring helpers (+ tests)
  services/
    firebase.js             online-room database helpers (REST + polling)
  audio/
    recipes.js              all sounds as pure "recipes" (+ tests); also the ambient music
    sfx.js                  player: AudioContext, mute, music scheduler
  utils/
    device.js               vibration helper
  components/
    ui.js                   Card, CardBack, FanCards, Btn, Panel, ScoreChip, TimerRing, ...
    table.js                shared game table: header, opponent seats, playmat, hand tray
    chat.js                 in-game chat panel and bubbles
    modals.js               Rules and History modals
    banners.js              Eliminated and Game Over banners
    RoundResult.js          TurnGate and round result screen
  screens/
    SplashScreen.js
    HomeScreen.js
    FriendsLobby.js
    OnlineGameScreen.js     online multiplayer game
    AIGameScreen.js         single player vs AI
```

## Design

"Royal Felt": a card-room look. Emerald felt table with a vignette, gold accents, cream card stock
with real pip layouts, crimson card backs with a gold lattice. All colours and fonts live in
`src/theme.js` (`T`); change them there to re-skin the whole game.

## Sound

There are no audio files. Every sound is synthesised with the Web Audio API in `src/audio/recipes.js`:
felt slide, table tap, riffle shuffle, deal, chimes, and a slow ambient pad. Each recipe takes
`(ctx, bus, t, random)`, so it can be rendered offline and tested. To add a sound, add a recipe
to `RECIPES`; it becomes available as `SFX.<name>()` automatically.

## Game rules (short)

- Goal: have the lowest hand total when someone calls SHOW. Reach the score limit and you are eliminated. Last player wins.
- Points: A = 1, 2–9 = face value, 10/J/Q/K = 10.
- Wild: one rank is revealed each round; all cards of that rank count 0 (marked with a gold star).
- Turn: take from Stock or Discard, drop a card (or several of the same rank), swap.
- SHOW: correct = 0 points for you and everyone else adds their hand total; wrong = penalty points for you.
- Timer: 20 seconds per turn; if it runs out your turn is skipped.
