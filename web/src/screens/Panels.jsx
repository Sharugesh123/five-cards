import { useState } from "react";
import { ref, update } from "firebase/database";
import { db } from "../firebase";
import { T } from "../theme";
import { Btn, Avatar, Modal, Field, inputStyle, Panel } from "../components/ui";
import { SKINS, THEMES, ITEMS, ACH_INFO, tierColor, avatarOf, AVATAR_EMOJI } from "../catalog";
import { useAuth, authMessage } from "../auth/AuthContext";
import { useLeaderboard, useHistory, useNotifications } from "../data/hooks";
import { api } from "../api";
import { SupportForm } from "./Support";

const Row = ({ children, hi }) => <div style={{ display: "flex", alignItems: "center", gap: 10, padding: "8px 10px", borderRadius: 10, background: hi ? "rgba(227,180,79,.12)" : "rgba(255,255,255,.04)", marginBottom: 6 }}>{children}</div>;

export function ProfilePanel({ profile, priv, onClose, toast }) {
  const a = useAuth();
  const [name, setName] = useState(profile.name);
  const [av, setAv] = useState(profile.avatar);
  const [busy, setBusy] = useState(false);
  const [up, setUp] = useState({ email: "", password: "" });
  const save = async () => { setBusy(true); try { await api.updateProfile({ name, avatar: av }); toast("Profile saved"); } catch (e) { toast(e.message, "error"); } setBusy(false); };
  const s = priv?.stats || {};
  return (
    <Modal title="Profile" onClose={onClose}>
      <Field label="Display name"><input style={inputStyle} maxLength={20} value={name} onChange={(e) => setName(e.target.value)} /></Field>
      <Field label="Avatar"><div style={{ display: "grid", gridTemplateColumns: "repeat(8,1fr)", gap: 6 }}>{Object.keys(AVATAR_EMOJI).map((id) => <button key={id} aria-label={`Avatar ${id}`} onClick={() => setAv(id)} style={{ background: av === id ? "rgba(227,180,79,.3)" : "rgba(255,255,255,.06)", border: `1px solid ${av === id ? T.accent : "transparent"}`, borderRadius: 10, fontSize: 22, padding: 4, cursor: "pointer" }}>{avatarOf(id)}</button>)}</div></Field>
      <Btn disabled={busy} onClick={save}>Save</Btn>
      <div style={{ marginTop: 16, fontSize: 13, color: T.muted }}>
        Rating <b style={{ color: tierColor(profile.tier) }}>{profile.rating} · {profile.tier}</b> · Level {profile.level} · {profile.wins}/{profile.games} wins · Best streak {s.bestStreak || 0}
      </div>
      {a.isGuest && (
        <div style={{ marginTop: 16, padding: 12, borderRadius: 12, border: `1px solid ${T.border}` }}>
          <b style={{ fontSize: 13 }}>Save your progress</b>
          <p style={{ fontSize: 12, color: T.muted, margin: "4px 0 8px" }}>You're a guest. Create an account to keep your coins and unlock ranked play and the leaderboard.</p>
          <Field label="Email"><input style={inputStyle} type="email" value={up.email} onChange={(e) => setUp({ ...up, email: e.target.value })} /></Field>
          <Field label="Password (8+ characters)"><input style={inputStyle} type="password" value={up.password} onChange={(e) => setUp({ ...up, password: e.target.value })} /></Field>
          <div style={{ display: "flex", gap: 8 }}>
            <Btn small onClick={async () => { try { await a.upgradeWithEmail(up.email, up.password); toast("Account created — check your email to verify."); } catch (e) { toast(authMessage(e), "error"); } }}>Create account</Btn>
            <Btn small variant="outline" onClick={async () => { try { await a.upgradeWithGoogle(); toast("Linked to Google"); } catch (e) { toast(authMessage(e), "error"); } }}>Use Google</Btn>
          </div>
        </div>
      )}
      {!a.isGuest && !a.verified && <p style={{ marginTop: 14, fontSize: 12, color: T.gold }}>Email not verified — ranked play needs a verified email. <a href="#" style={{ color: T.accent }} onClick={async (e) => { e.preventDefault(); await a.resendVerification(); toast("Verification email sent"); }}>Resend</a> · <a href="#" style={{ color: T.accent }} onClick={async (e) => { e.preventDefault(); await a.reloadUser(); }}>I verified</a></p>}
    </Modal>
  );
}

export function ShopPanel({ profile, priv, onClose, toast }) {
  const [busy, setBusy] = useState("");
  const owned = priv?.owned || {};
  const act = async (fn, ok) => { try { await fn(); toast(ok); } catch (e) { toast(e.message, "error"); } setBusy(""); };
  const section = (title, items, type) => (
    <>
      <h3 style={{ fontFamily: T.display, color: T.accent, margin: "10px 0 8px" }}>{title}</h3>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill,minmax(150px,1fr))", gap: 10 }}>
        {Object.entries(items).map(([id, it]) => {
          const eq = profile.equipped?.[type] === id;
          return (
            <Panel key={id} style={{ padding: 10, textAlign: "center" }}>
              <div style={{ height: 54, borderRadius: 8, marginBottom: 6, background: type === "cardSkin" ? `linear-gradient(150deg,${it.back[0]},${it.back[1]})` : `radial-gradient(circle at 50% 30%,${it.vars[0]},${it.vars[2]})`, border: `1px solid ${T.border}` }} />
              <div style={{ fontSize: 12, fontWeight: 700 }}>{it.name}</div>
              {owned[id] ? <Btn small variant={eq ? "ghost" : "green"} disabled={eq || busy === id} onClick={() => { setBusy(id); act(() => api.equipItem({ itemId: id }), "Equipped"); }} style={{ marginTop: 6 }}>{eq ? "Equipped" : "Equip"}</Btn>
                : <Btn small disabled={busy === id || (priv?.coins || 0) < it.price} onClick={() => { setBusy(id); act(() => api.buyItem({ itemId: id }), "Unlocked!"); }} style={{ marginTop: 6 }}>🪙 {it.price}</Btn>}
            </Panel>
          );
        })}
      </div>
    </>
  );
  return <Modal title={`Shop · 🪙 ${priv?.coins ?? 0}`} onClose={onClose} width={680}>{section("Card skins", SKINS, "cardSkin")}{section("Table themes", THEMES, "theme")}<p style={{ fontSize: 11, color: T.muted, marginTop: 14 }}>Coins are virtual and have no real-world value. Earn them by playing and with daily rewards.</p></Modal>;
}

export function LeaderboardPanel({ uid, onClose }) {
  const rows = useLeaderboard(50);
  return (
    <Modal title="Leaderboard" onClose={onClose}>
      {rows === null ? <p style={{ color: T.muted }}>Loading…</p> : rows.length === 0 ? <p style={{ color: T.muted }}>No ranked games yet. Be the first!</p> :
        rows.map((r, i) => <Row key={r.uid} hi={r.uid === uid}><b style={{ width: 26, fontFamily: T.mono, color: i < 3 ? T.gold : T.muted }}>{i + 1}</b><Avatar id={r.avatar} size={28} /><span style={{ flex: 1, fontWeight: 600 }}>{r.name}</span><span style={{ fontSize: 11, color: tierColor(r.tier) }}>{r.tier}</span><b style={{ fontFamily: T.mono }}>{r.rating}</b></Row>)}
    </Modal>
  );
}

export function AchievementsPanel({ priv, onClose }) {
  const got = priv?.achievements || {};
  return (
    <Modal title="Achievements" onClose={onClose}>
      {Object.entries(ACH_INFO).map(([id, [n, d]]) => <Row key={id} hi={!!got[id]}><span style={{ fontSize: 22, filter: got[id] ? "none" : "grayscale(1) opacity(.4)" }}>🏅</span><div style={{ flex: 1 }}><div style={{ fontWeight: 700, fontSize: 13 }}>{n}</div><div style={{ fontSize: 11, color: T.muted }}>{d}</div></div>{got[id] && <span style={{ color: T.green, fontSize: 12 }}>Unlocked</span>}</Row>)}
    </Modal>
  );
}

export function HistoryPanel({ uid, onClose }) {
  const rows = useHistory(uid);
  return (
    <Modal title="Match history" onClose={onClose}>
      {rows === null ? <p style={{ color: T.muted }}>Loading…</p> : rows.length === 0 ? <p style={{ color: T.muted }}>No matches yet.</p> :
        rows.map((h) => <Row key={h.id}><span style={{ fontSize: 20 }}>{h.won ? "🏆" : "🎴"}</span><div style={{ flex: 1 }}><div style={{ fontSize: 13, fontWeight: 700 }}>#{h.place} of {h.of} · {h.mode}</div><div style={{ fontSize: 11, color: T.muted }}>{new Date(h.at).toLocaleString()} · vs {(h.opponents || []).join(", ")}</div></div><div style={{ textAlign: "right", fontSize: 12, fontFamily: T.mono }}>{h.ratingDelta ? `${h.ratingDelta > 0 ? "+" : ""}${h.ratingDelta} ★` : ""}<div>+{h.coins}🪙</div></div></Row>)}
    </Modal>
  );
}

export function NotificationsPanel({ uid, onClose }) {
  const list = useNotifications(uid);
  const markAll = () => { const u = {}; list.filter((n) => !n.read).forEach((n) => { u[`users/${uid}/notifications/${n.id}/read`] = true; }); if (Object.keys(u).length) update(ref(db), u).catch(() => {}); };
  return (
    <Modal title="Notifications" onClose={() => { markAll(); onClose(); }}>
      {list.length === 0 ? <p style={{ color: T.muted }}>Nothing yet.</p> : list.map((n) => <Row key={n.id} hi={!n.read}><div style={{ flex: 1 }}><div style={{ fontWeight: 700, fontSize: 13 }}>{n.title}</div><div style={{ fontSize: 12, color: T.muted }}>{n.body}</div></div><span style={{ fontSize: 10, color: T.muted }}>{new Date(n.at).toLocaleDateString()}</span></Row>)}
    </Modal>
  );
}

export function SettingsPanel({ settings, update: set, onClose, toast }) {
  const a = useAuth();
  const [del, setDel] = useState(false);
  const [pw, setPw] = useState(""); const [conf, setConf] = useState("");
  const Slider = ({ k, label }) => <Field label={`${label} ${Math.round(settings[k] * 100)}%`}><input aria-label={label} type="range" min="0" max="1" step="0.05" value={settings[k]} onChange={(e) => set({ [k]: +e.target.value })} style={{ width: "100%" }} /></Field>;
  const Toggle = ({ k, label }) => <label style={{ display: "flex", justifyContent: "space-between", padding: "8px 0", fontSize: 14 }}>{label}<input type="checkbox" checked={!!settings[k]} onChange={(e) => set({ [k]: e.target.checked })} /></label>;
  const doDelete = async () => {
    try { await a.reauth(pw); await api.deleteAccount({ confirm: "DELETE" }); await a.logout().catch(() => {}); } catch (e) { toast(authMessage(e) || e.message, "error"); }
  };
  return (
    <Modal title="Settings" onClose={onClose}>
      <Slider k="sfx" label="Sound effects" /><Slider k="music" label="Music" />
      <Toggle k="haptics" label="Vibration" /><Toggle k="reducedMotion" label="Reduce motion" /><Toggle k="muteReactions" label="Hide other players' reactions" /><Toggle k="voice" label="Voice chat (optional, in-match)" />
      <h3 style={{ fontFamily: T.display, color: T.accent, margin: "14px 0 8px" }}>Support</h3>
      <SupportForm />
      <h3 style={{ fontFamily: T.display, color: T.accent, margin: "18px 0 8px" }}>Account</h3>
      <Btn variant="ghost" onClick={() => a.logout()}>Sign out</Btn>{" "}
      <Btn variant="danger" onClick={() => setDel(true)}>Delete account…</Btn>
      {del && <div style={{ marginTop: 12, padding: 12, border: `1px solid ${T.red}`, borderRadius: 12 }}>
        <p style={{ fontSize: 13, marginBottom: 8 }}>This permanently erases your profile, progress, coins and sign-in. It cannot be undone.</p>
        {!a.isGuest && <Field label="Confirm with your password (or re-authenticate with Google)"><input style={inputStyle} type="password" value={pw} onChange={(e) => setPw(e.target.value)} /></Field>}
        <Field label='Type DELETE to confirm'><input style={inputStyle} value={conf} onChange={(e) => setConf(e.target.value)} /></Field>
        <Btn variant="danger" disabled={conf !== "DELETE"} onClick={doDelete}>Permanently delete</Btn>
      </div>}
    </Modal>
  );
}
