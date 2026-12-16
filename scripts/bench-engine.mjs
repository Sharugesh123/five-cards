// CPU cost of the authoritative engine: how many validated moves/second one function instance can compute.
import { createMatch, applyAdvance } from "../functions/src/engine/game.js";
const t0 = performance.now(); let moves = 0, games = 0, t = 0;
while (performance.now() - t0 < 3000) {
  let st = createMatch([{ uid: "a", bot: true, difficulty: "hard" }, { uid: "b", bot: true, difficulty: "medium" }, { uid: "c", bot: true, difficulty: "easy" }, { uid: "d", bot: true, difficulty: "medium" }], { scoreLimit: 100, penalty: 30 }, { now: 0 });
  t = 0;
  while (st.phase !== "finished") { t += 10000; st = applyAdvance(st, { now: t }); moves++; }
  games++;
}
const s = (performance.now() - t0) / 1000;
console.log(`${games} complete 4-player games, ${moves} validated moves in ${s.toFixed(1)}s → ${Math.round(moves / s)} moves/s/core`);
