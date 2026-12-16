// Run LOCALLY by an owner, never from the browser:
//   GOOGLE_APPLICATION_CREDENTIALS=./sa.json node scripts/grant-role.mjs <email> admin|moderator|support|none
// Roles are Firebase custom claims, settable only with Admin SDK credentials. Keep the service-account file out of git.
import { initializeApp, applicationDefault } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
const [email, role] = process.argv.slice(2);
if (!email || !["admin", "moderator", "support", "none"].includes(role)) { console.error("usage: grant-role.mjs <email> admin|moderator|support|none"); process.exit(1); }
initializeApp({ credential: applicationDefault() });
const u = await getAuth().getUserByEmail(email);
if (!u.emailVerified) { console.error("Refusing: email is not verified."); process.exit(1); }
await getAuth().setCustomUserClaims(u.uid, role === "none" ? {} : { role });
await getAuth().revokeRefreshTokens(u.uid);
console.log(`${email} (${u.uid}) → ${role}. They must sign in again.`);
