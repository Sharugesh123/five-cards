// Game constants. Rules preserved from Five Cards 1.x.
export const SUITS = ["♠", "♥", "♦", "♣"];
export const RANKS = ["A", "2", "3", "4", "5", "6", "7", "8", "9", "10", "J", "Q", "K"];
export const RANK_PTS = { A: 1, 2: 2, 3: 3, 4: 4, 5: 5, 6: 6, 7: 7, 8: 8, 9: 9, 10: 10, J: 10, Q: 10, K: 10 };

export const HAND_SIZE = 5;
export const MIN_PLAYERS = 2;
export const MAX_PLAYERS = 6;
export const DEFAULTS = Object.freeze({
  scoreLimit: 300,
  penalty: 50,
  turnSeconds: 20,
});
export const LIMITS = Object.freeze({
  scoreLimit: [10, 9999],
  penalty: [1, 9999],
  turnSeconds: [10, 60],
});
// Anti-stall addition (online only): this many consecutive timed-out turns forfeits the player.
export const MAX_CONSECUTIVE_TIMEOUTS = 3;
export const BOT_THINK_MS = 1200;
