// Logical backup of the Realtime Database (excluding volatile/secret-in-flight paths) to a gzipped JSON file.
//   GOOGLE_APPLICATION_CREDENTIALS=sa.json FIREBASE_DATABASE_URL=https://<db>.firebaseio.com node scripts/backup.mjs ./backups
// Pair with Firebase's managed automated backups (Console → Realtime Database → Backups) — see docs/OPERATIONS.md.
import { initializeApp, applicationDefault } from "firebase-admin/app";
import { getDatabase } from "firebase-admin/database";
import { gzipSync } from "node:zlib";
import { mkdirSync, writeFileSync } from "node:fs";
const dir = process.argv[2] || "./backups";
initializeApp({ credential: applicationDefault(), databaseURL: process.env.FIREBASE_DATABASE_URL });
const db = getDatabase();
const out = {};
for (const p of ["users", "leaderboard", "reports", "support", "auditLogs", "system"]) out[p] = (await db.ref(p).get()).val();
mkdirSync(dir, { recursive: true });
const file = `${dir}/rtdb-${new Date().toISOString().replace(/[:.]/g, "-")}.json.gz`;
writeFileSync(file, gzipSync(JSON.stringify(out)), { mode: 0o600 });
console.log("wrote", file);
