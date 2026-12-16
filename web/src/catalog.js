// Visual definitions + display names. Prices shown here are for display only: the server enforces real prices.
// Ids MUST match functions/src/catalog.js (verified by scripts/check-catalog.mjs in CI).
export const SKINS = {
  "skin-classic": { name: "Classic Crimson", price: 0, back: ["#9A1D35", "#5A0E1E"], line: "rgba(227,180,79,.26)", accent: "#F2CC72" },
  "skin-midnight": { name: "Midnight Blue", price: 300, back: ["#1D3E8A", "#0B1B45"], line: "rgba(160,190,255,.28)", accent: "#BFD3FF" },
  "skin-emerald": { name: "Emerald Court", price: 450, back: ["#0E7A55", "#06412D"], line: "rgba(180,255,220,.25)", accent: "#B8F5D8" },
  "skin-royal": { name: "Royal Violet", price: 800, back: ["#5B2A8F", "#2A0F4D"], line: "rgba(255,215,120,.32)", accent: "#FFD978" },
};
export const THEMES = {
  "theme-felt": { name: "Classic Felt", price: 0, vars: ["#157352", "#0b4531", "#062a1e", "#031610"] },
  "theme-walnut": { name: "Walnut Lounge", price: 350, vars: ["#7a4b2a", "#52301a", "#33200f", "#1d1208"] },
  "theme-ocean": { name: "Ocean Deck", price: 500, vars: ["#1c6aa6", "#114a78", "#0a3050", "#051a2e"] },
  "theme-noir": { name: "Noir Gold", price: 900, vars: ["#3a3a3f", "#242428", "#141416", "#08080a"] },
};
export const ITEMS = { ...SKINS, ...THEMES };

export const AVATAR_EMOJI = { a01: "🦊", a02: "🐼", a03: "🦁", a04: "🐯", a05: "🐸", a06: "🦉", a07: "🐙", a08: "🦄", a09: "🐲", a10: "🦅", a11: "🐬", a12: "🦋", a13: "🐺", a14: "🐧", a15: "🦖", a16: "🤖" };
export const avatarOf = (id) => AVATAR_EMOJI[id] || "🙂";

export const ACH_INFO = {
  first_win: ["First Victory", "Win a match"], wins_10: ["Veteran", "Win 10 matches"], wins_50: ["Champion", "Win 50 matches"],
  games_25: ["Regular", "Play 25 matches"], games_100: ["Dedicated", "Play 100 matches"], streak_3: ["On a Roll", "Win 3 in a row"],
  streak_5: ["Unstoppable", "Win 5 in a row"], sharp_show: ["Sharp Eye", "Make 5 correct SHOW calls"],
  bot_slayer: ["Bot Slayer", "Beat a Hard computer opponent"], daily_7: ["Loyal Player", "Reach a 7-day login streak"], collector: ["Collector", "Own 5 cosmetic items"],
};
export const REACTION_EMOJI = ["👍", "👏", "😂", "😮", "😢", "😡", "🔥", "🎉", "🤔", "🙏", "😎", "💀"];
export const REACTION_PHRASES = { gl: "Good luck!", gg: "Good game", nice: "Nice move", oops: "Oops!", hurry: "Hurry up!", wow: "Wow!", thanks: "Thanks", rematch: "Rematch?" };
export const TIERS = [["Bronze", 0, "#CD7F32"], ["Silver", 1100, "#C0C0C0"], ["Gold", 1250, "#E3B44F"], ["Platinum", 1400, "#7FD6D0"], ["Diamond", 1600, "#7FB2FF"], ["Master", 1800, "#C77DFF"]];
export const tierColor = (t) => (TIERS.find(([n]) => n === t) || TIERS[0])[2];
