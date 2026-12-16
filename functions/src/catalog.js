// Server-side source of truth for prices. Ids must match web/src/catalog.js (checked in CI by scripts/check-catalog.mjs).
export const CATALOG = {
  "skin-classic": { type: "cardSkin", price: 0 },
  "skin-midnight": { type: "cardSkin", price: 300 },
  "skin-emerald": { type: "cardSkin", price: 450 },
  "skin-royal": { type: "cardSkin", price: 800 },
  "theme-felt": { type: "theme", price: 0 },
  "theme-walnut": { type: "theme", price: 350 },
  "theme-ocean": { type: "theme", price: 500 },
  "theme-noir": { type: "theme", price: 900 },
};
export const DEFAULT_OWNED = ["skin-classic", "theme-felt"];

export const DAILY = { base: 50, perStreak: 10, maxStreak: 7 };
export const COIN_CAPS = { matchesPerDay: 800, botPerDay: 60 };

export const ACHIEVEMENTS = {
  first_win: { coins: 50, test: (s) => s.wins >= 1 },
  wins_10: { coins: 150, test: (s) => s.wins >= 10 },
  wins_50: { coins: 500, test: (s) => s.wins >= 50 },
  games_25: { coins: 100, test: (s) => s.games >= 25 },
  games_100: { coins: 300, test: (s) => s.games >= 100 },
  streak_3: { coins: 100, test: (s) => s.bestStreak >= 3 },
  streak_5: { coins: 250, test: (s) => s.bestStreak >= 5 },
  sharp_show: { coins: 100, test: (s) => s.correctShows >= 5 },
  bot_slayer: { coins: 120, test: (s) => s.hardBotWins >= 1 },
  daily_7: { coins: 150, test: (s) => s.dailyStreak >= 7 },
  collector: { coins: 200, test: (s) => s.owned >= 5 },
};
