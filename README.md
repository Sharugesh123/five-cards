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
  theme.js                  design tokens (T) and global CSS
  game/
    constants.js            suits, ranks, points, AI names
    deck.js                 makeDeck, shuffle, scoring helpers (+ tests)
  services/
    firebase.js             online-room database helpers (REST + polling)
  audio/
    sfx.js                  sound effects and music (Web Audio, no files)
  utils/
    device.js               vibration helper
  components/
    ui.js                   Btn, Panel, Card, FanCards, ScoreChip, TimerRing, ...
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

## Game rules (short)

- Goal: have the lowest hand total when someone calls SHOW. Reach the score limit and you are eliminated. Last player wins.
- Points: A = 1, 2–9 = face value, 10/J/Q/K = 10.
- Wild: one rank is revealed each round; all cards of that rank count 0.
- Turn: take from Stock or Discard, drop a card (or several of the same rank), swap.
- SHOW: correct = 0 points for you; wrong = penalty points.
