import { Link, useParams } from "react-router-dom";
import { T } from "../theme";
import { SUPPORT_EMAIL } from "./Support";

const CO = import.meta.env.VITE_COMPANY_NAME || "[COMPANY NAME]";
const UPDATED = "2026-12-16";

const DOCS = {
  privacy: ["Privacy Policy", [
    ["What we collect", "Account data (email address, display name, sign-in provider), gameplay data (match results, ratings, coins, achievements, purchases of virtual items), technical data (device/browser type, IP address, crash reports) and messages you send to support. Guests are identified only by an anonymous ID."],
    ["Why we use it", "To run the game (matchmaking, scoring, leaderboards), keep it fair and safe (anti-cheat, abuse prevention, moderation), provide support, and improve reliability. We do not sell personal data and do not show advertising."],
    ["Who processes it", "Google Firebase (authentication, database, functions), Vercel (hosting) and, if enabled, our error-monitoring provider. These providers process data on our behalf."],
    ["Voice chat", "Voice chat is optional and peer-to-peer between players in the same match. We do not record or store audio. Your IP address may be visible to other participants of a call."],
    ["Retention", "Match records are deleted after 30 days. Profile and progress data are kept until you delete your account. Moderation reports and audit logs are kept for up to 12 months."],
    ["Your rights", "You can view and edit your profile in the game and delete your account at any time from Settings → Delete account, which erases your profile, progress and sign-in. You may also contact us to request access or correction."],
    ["Children", "The game is not directed to children under 13 and we do not knowingly collect their data. If you believe a child has registered, contact us and we will delete the account."],
    ["Security", "Traffic is encrypted with HTTPS. Game logic runs on our servers, and access to data is restricted by role and per-user rules."],
    ["Contact", `${CO} — ${SUPPORT_EMAIL}`],
  ]],
  terms: ["Terms & Conditions", [
    ["Using the game", "You must be at least 13. You are responsible for your account and for activity under it. Keep your password private."],
    ["Virtual coins and items", "Coins and cosmetic items are virtual, have no real-world monetary value, cannot be bought, sold, traded or exchanged for money, and may be adjusted or reset to prevent abuse. The game contains no real-money purchases or gambling."],
    ["Fair play", "No cheating, exploiting bugs, automation, multi-accounting to farm rewards, or tampering with the game or network traffic. We may void results, remove rewards, suspend or terminate accounts that break these rules."],
    ["Content", "Display names and reports must follow the Community Guidelines. We may change or remove names that don't."],
    ["Availability", "The service is provided as is and may be interrupted for maintenance or updates. We may change or discontinue features."],
    ["Liability", "To the extent permitted by law, we are not liable for indirect or consequential losses arising from use of the game."],
    ["Changes & law", "We may update these terms; continued use means acceptance. Governing law and jurisdiction: [INSERT]."],
  ]],
  guidelines: ["Community Guidelines", [
    ["Be respectful", "No harassment, hate speech, threats, or sexual content in names, avatars or reactions. Reactions are limited to a fixed set to keep tables friendly."],
    ["Play fair", "No cheating, collusion, deliberate stalling or abandoning matches repeatedly, and no use of third-party tools to gain an advantage."],
    ["Protect privacy", "Don't share other people's personal information."],
    ["Report problems", "Use the ⚑ button after a match or contact support. Reports are reviewed by moderators; false reports may lead to action."],
    ["Enforcement", "Depending on severity: warning, removal of rewards, temporary suspension, or permanent ban. You can appeal via support."],
  ]],
};

export default function Legal() {
  const { doc } = useParams();
  const d = DOCS[doc];
  return (
    <div className="screen scroll" style={{ alignItems: "center" }}>
      <div style={{ width: "min(760px,100%)", padding: "12px 0 40px" }}>
        <Link to="/" style={{ color: T.accent, fontSize: 13 }}>← Back</Link>
        {!d ? <h1>Not found</h1> : (<>
          <h1 style={{ fontFamily: T.display, color: T.accent, margin: "10px 0 4px" }}>{d[0]}</h1>
          <p style={{ color: T.muted, fontSize: 12, marginBottom: 16 }}>Last updated {UPDATED}. Template text — have it reviewed by a qualified lawyer and fill in the bracketed fields before launch.</p>
          {d[1].map(([h, b]) => <section key={h} style={{ marginBottom: 14 }}><h2 style={{ fontSize: 15, color: T.ink, marginBottom: 4 }}>{h}</h2><p style={{ color: T.muted, fontSize: 14, lineHeight: 1.7 }}>{b}</p></section>)}
          <div style={{ fontSize: 12, color: T.muted, marginTop: 20 }}>{Object.entries(DOCS).map(([k, v]) => <Link key={k} to={`/legal/${k}`} style={{ color: T.accent, marginRight: 14 }}>{v[0]}</Link>)}</div>
        </>)}
      </div>
    </div>
  );
}
