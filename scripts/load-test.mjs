// End-to-end load test against the Firebase EMULATORS or a STAGING project (never production).
//   VITE-style env: FIREBASE_API_KEY, FIREBASE_PROJECT_ID, FIREBASE_DATABASE_URL, USE_EMULATORS=true, BOTS=50
// Each virtual player signs in as a guest, starts a practice match and plays it to the end by submitting real moves
// through the callable API, measuring latency. Requires `npm i firebase` (already a dependency of /web).
import { initializeApp } from "firebase/app";
import { getAuth, signInAnonymously, connectAuthEmulator } from "firebase/auth";
import { getFunctions, httpsCallable, connectFunctionsEmulator } from "firebase/functions";
import { getDatabase, ref, get, connectDatabaseEmulator } from "firebase/database";

const N = +(process.env.BOTS || 20);
const emu = process.env.USE_EMULATORS === "true";
const lat = [];
let errors = 0;

async function player(i) {
  const app = initializeApp({ apiKey: process.env.FIREBASE_API_KEY || "demo", projectId: process.env.FIREBASE_PROJECT_ID || "demo", databaseURL: process.env.FIREBASE_DATABASE_URL || "http://127.0.0.1:9000/?ns=demo" }, `p${i}`);
  const auth = getAuth(app), fn = getFunctions(app), db = getDatabase(app);
  if (emu) { connectAuthEmulator(auth, "http://127.0.0.1:9099", { disableWarnings: true }); connectFunctionsEmulator(fn, "127.0.0.1", 5001); connectDatabaseEmulator(db, "127.0.0.1", 9000); }
  const { user } = await signInAnonymously(auth);
  const call = async (n, d) => { const t = performance.now(); try { return (await httpsCallable(fn, n)(d)).data; } catch (e) { errors++; throw e; } finally { lat.push(performance.now() - t); } };
  await call("bootstrap", {});
  const { matchId } = await call("startPractice", { opponents: 2, difficulty: "easy", settings: { scoreLimit: 30, penalty: 40 } });
  for (let k = 0; k < 400; k++) {
    const pub = JSON.parse((await get(ref(db, `matches/${matchId}/pub`))).val());
    if (pub.phase === "finished") return;
    if (pub.phase === "playing" && pub.turnUid === user.uid) await call("submitMove", { matchId, expectedVersion: pub.v, move: { type: "show" } }).catch(() => {});
    else await call("advanceMatch", { matchId }).catch(() => {});
    await new Promise((r) => setTimeout(r, 300));
  }
}
const t0 = Date.now();
await Promise.allSettled(Array.from({ length: N }, (_, i) => player(i)));
lat.sort((a, b) => a - b);
const q = (p) => Math.round(lat[Math.floor(lat.length * p)] || 0);
console.log(`players=${N} calls=${lat.length} errors=${errors} elapsed=${((Date.now() - t0) / 1000).toFixed(1)}s p50=${q(0.5)}ms p95=${q(0.95)}ms p99=${q(0.99)}ms`);
process.exit(0);
