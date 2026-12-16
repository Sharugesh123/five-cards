import { useEffect, useState, useCallback } from "react";
import { useNavigate, useSearchParams, Link } from "react-router-dom";
import { T } from "../theme";
import { SFX } from "../audio/sfx";
import { Btn, Panel, Avatar, Modal, Field, inputStyle, Toast, MuteBtn } from "../components/ui";
import { useAuth } from "../auth/AuthContext";
import { useProfile, usePrivate, useNotifications, useSettings, useSystem, useValue } from "../data/hooks";
import { api } from "../api";
import { tierColor } from "../catalog";
import { ProfilePanel, ShopPanel, LeaderboardPanel, AchievementsPanel, HistoryPanel, NotificationsPanel, SettingsPanel } from "./Panels";

const today = () => new Date().toISOString().slice(0, 10);

export default function Lobby() {
  const a = useAuth(); const nav = useNavigate(); const [sp, setSp] = useSearchParams();
  const profile = useProfile(a.uid); const priv = usePrivate(a.uid);
  const notes = useNotifications(a.uid); const sys = useSystem();
  const [settings, setSettings] = useSettings();
  const [panel, setPanel] = useState(null);
  const [toastState, setToastState] = useState(null);
  const toast = useCallback((m, kind) => setToastState({ m, kind }), []);
  const [queue, setQueue] = useState(null);       // { size, since }
  const [busy, setBusy] = useState(false);

  useEffect(() => { SFX.setVolumes(settings.sfx, settings.music); }, [settings.sfx, settings.music]);

  // resume an active match after reload / reconnect, and follow server-set pointers (matchmaking result)
  useEffect(() => { api.getActiveMatch().then((r) => r.matchId && nav(`/play/${r.matchId}`)).catch(() => {}); }, [nav]);
  useEffect(() => { if (priv?.activeMatch) nav(`/play/${priv.activeMatch}`); }, [priv?.activeMatch, nav]);
  useEffect(() => { if (priv?.roomId) nav(`/room/${priv.roomId}`); }, [priv?.roomId, nav]);
  useEffect(() => { const c = sp.get("join"); if (c && profile) { sp.delete("join"); setSp(sp, { replace: true }); setPanel({ t: "join", code: c.toUpperCase() }); } }, [sp, profile, setSp]);

  const run = async (fn) => { setBusy(true); try { return await fn(); } catch (e) { toast(e.message, "error"); } finally { setBusy(false); } };
  const startQueue = (size) => run(async () => { const r = await api.joinQueue({ size }); if (r.matchId) nav(`/play/${r.matchId}`); else setQueue({ size, since: Date.now() }); });
  const cancelQueue = () => { api.leaveQueue().catch(() => {}); setQueue(null); };

  if (!profile || !priv) return <div className="screen" style={{ alignItems: "center", justifyContent: "center", color: T.muted }}>Loading your profile…</div>;
  const canClaim = priv.daily?.lastDay !== today();
  const unread = notes.filter((n) => !n.read).length;
  const ann = Object.values(sys.announcements || {}).filter((x) => x.expires > Date.now()).sort((x, y) => y.at - x.at)[0];
  const ranked = !a.isGuest && a.verified;

  return (
    <div className="screen" style={{ gap: 10 }}>
      <header style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
        <button onClick={() => setPanel({ t: "profile" })} style={{ display: "flex", gap: 10, alignItems: "center", background: "none", border: "none", cursor: "pointer", color: T.ink }} aria-label="Open profile">
          <Avatar id={profile.avatar} size={42} ring={tierColor(profile.tier)} />
          <div style={{ textAlign: "left" }}><div style={{ fontWeight: 800 }}>{profile.name}{a.isGuest ? " (guest)" : ""}</div><div style={{ fontSize: 11, color: tierColor(profile.tier) }}>{profile.tier} · {profile.rating} · Lv {profile.level}</div></div>
        </button>
        <div style={{ flex: 1 }} />
        <div style={{ fontFamily: T.mono, fontWeight: 700 }} aria-label="Coins">🪙 {priv.coins}</div>
        <Btn small variant="ghost" onClick={() => setPanel({ t: "notes" })} aria-label="Notifications">🔔{unread ? ` ${unread}` : ""}</Btn>
        <MuteBtn />
        <Btn small variant="ghost" onClick={() => setPanel({ t: "settings" })} aria-label="Settings">⚙</Btn>
        {a.isStaff && <Link to="/admin"><Btn small variant="outline">Admin</Btn></Link>}
      </header>

      {ann && <Panel style={{ padding: "8px 14px", fontSize: 13 }}><b style={{ color: T.accent }}>{ann.title}</b> — {ann.body}</Panel>}

      <main className="scroll" style={{ flex: 1, display: "flex", flexDirection: "column", gap: 12 }}>
        <div style={{ textAlign: "center", padding: "6px 0" }}>
          <div style={{ fontFamily: T.display, fontWeight: 900, fontSize: 34, color: T.accent }}>Five Cards <span style={{ fontSize: 16 }}>2.0</span></div>
        </div>
        <div className="grid-menu">
          <Panel style={{ padding: 14 }}>
            <h2 style={{ fontFamily: T.display, fontSize: 18, marginBottom: 8 }}>⚔ Ranked match</h2>
            {queue ? <div><p style={{ color: T.muted, fontSize: 13 }}>Finding {queue.size} players…</p><Btn small variant="danger" onClick={cancelQueue} style={{ marginTop: 8 }}>Cancel</Btn>
              {Date.now() - queue.since > 30000 && <p style={{ fontSize: 12, color: T.muted, marginTop: 8 }}>Taking long? Try <a href="#" style={{ color: T.accent }} onClick={(e) => { e.preventDefault(); cancelQueue(); setPanel({ t: "practice" }); }}>playing the computer</a>.</p>}</div>
              : ranked ? <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>{[2, 3, 4].map((n) => <Btn key={n} small disabled={busy} onClick={() => startQueue(n)}>{n} players</Btn>)}</div>
              : <p style={{ fontSize: 12, color: T.muted }}>{a.isGuest ? "Create an account to play ranked." : "Verify your email to play ranked."}</p>}
          </Panel>
          <Panel style={{ padding: 14 }}><h2 style={{ fontFamily: T.display, fontSize: 18, marginBottom: 8 }}>🤖 Play computer</h2><Btn small onClick={() => setPanel({ t: "practice" })}>Choose difficulty</Btn></Panel>
          <Panel style={{ padding: 14 }}><h2 style={{ fontFamily: T.display, fontSize: 18, marginBottom: 8 }}>🔑 Private room</h2><div style={{ display: "flex", gap: 8 }}><Btn small onClick={() => setPanel({ t: "create" })}>Create</Btn><Btn small variant="outline" onClick={() => setPanel({ t: "join", code: "" })}>Join with code</Btn></div></Panel>
          <Panel style={{ padding: 14 }}><h2 style={{ fontFamily: T.display, fontSize: 18, marginBottom: 8 }}>🎁 Daily reward</h2>
            <Btn small variant={canClaim ? "green" : "ghost"} disabled={!canClaim || busy} onClick={() => run(async () => { const r = await api.claimDaily(); SFX.win(); toast(`+${r.reward} coins · ${r.streak}-day streak`); })}>{canClaim ? "Claim now" : `Streak ${priv.daily?.streak || 0} · come back tomorrow`}</Btn></Panel>
        </div>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap", justifyContent: "center" }}>
          <Link to="/tutorial"><Btn small variant="outline">📖 Tutorial</Btn></Link>
          <Btn small variant="ghost" onClick={() => setPanel({ t: "shop" })}>🛍 Shop</Btn>
          <Btn small variant="ghost" onClick={() => setPanel({ t: "lb" })}>🏆 Leaderboard</Btn>
          <Btn small variant="ghost" onClick={() => setPanel({ t: "ach" })}>🏅 Achievements</Btn>
          <Btn small variant="ghost" onClick={() => setPanel({ t: "hist" })}>📜 History</Btn>
        </div>
        <footer style={{ textAlign: "center", fontSize: 11, color: T.muted, paddingBottom: 6 }}>
          <Link to="/legal/privacy" style={{ color: T.muted }}>Privacy</Link> · <Link to="/legal/terms" style={{ color: T.muted }}>Terms</Link> · <Link to="/legal/guidelines" style={{ color: T.muted }}>Guidelines</Link> · v{__APP_VERSION__}
        </footer>
      </main>

      {panel?.t === "profile" && <ProfilePanel profile={profile} priv={priv} toast={toast} onClose={() => setPanel(null)} />}
      {panel?.t === "shop" && <ShopPanel profile={profile} priv={priv} toast={toast} onClose={() => setPanel(null)} />}
      {panel?.t === "lb" && <LeaderboardPanel uid={a.uid} onClose={() => setPanel(null)} />}
      {panel?.t === "ach" && <AchievementsPanel priv={priv} onClose={() => setPanel(null)} />}
      {panel?.t === "hist" && <HistoryPanel uid={a.uid} onClose={() => setPanel(null)} />}
      {panel?.t === "notes" && <NotificationsPanel uid={a.uid} onClose={() => setPanel(null)} />}
      {panel?.t === "settings" && <SettingsPanel settings={settings} update={setSettings} toast={toast} onClose={() => setPanel(null)} />}
      {panel?.t === "practice" && <PracticeModal onClose={() => setPanel(null)} run={run} nav={nav} />}
      {panel?.t === "create" && <CreateRoomModal onClose={() => setPanel(null)} run={run} nav={nav} />}
      {panel?.t === "join" && <JoinModal initial={panel.code} onClose={() => setPanel(null)} run={run} nav={nav} />}
      <Toast msg={toastState?.m} kind={toastState?.kind} onDone={() => setToastState(null)} />
    </div>
  );
}

function SettingsFields({ s, set }) {
  const Sel = ({ k, label, opts }) => <Field label={label}><select style={inputStyle} value={s[k]} onChange={(e) => set({ ...s, [k]: +e.target.value })}>{opts.map((o) => <option key={o} value={o}>{o}</option>)}</select></Field>;
  return <><Sel k="scoreLimit" label="Elimination score" opts={[100, 200, 300, 500]} /><Sel k="penalty" label="Wrong-SHOW penalty" opts={[20, 50, 100]} /><Sel k="turnSeconds" label="Seconds per turn" opts={[15, 20, 30, 45]} /></>;
}
const DEF = { scoreLimit: 300, penalty: 50, turnSeconds: 20 };

function PracticeModal({ onClose, run, nav }) {
  const [d, setD] = useState("medium"); const [n, setN] = useState(2); const [s, setS] = useState(DEF);
  return (
    <Modal title="Play the computer" onClose={onClose} width={420}>
      <Field label="Difficulty"><div style={{ display: "flex", gap: 8 }}>{["easy", "medium", "hard"].map((x) => <Btn key={x} small variant={d === x ? "primary" : "ghost"} onClick={() => setD(x)}>{x}</Btn>)}</div></Field>
      <Field label="Opponents"><div style={{ display: "flex", gap: 8 }}>{[1, 2, 3, 4, 5].map((x) => <Btn key={x} small variant={n === x ? "primary" : "ghost"} onClick={() => setN(x)}>{x}</Btn>)}</div></Field>
      <SettingsFields s={s} set={setS} />
      <p style={{ fontSize: 11, color: T.muted, marginBottom: 10 }}>Practice games are unranked and earn limited daily coins.</p>
      <Btn onClick={() => run(async () => { const r = await api.startPractice({ opponents: n, difficulty: d, settings: s }); nav(`/play/${r.matchId}`); })}>▶ Start</Btn>
    </Modal>
  );
}

function CreateRoomModal({ onClose, run, nav }) {
  const [max, setMax] = useState(4); const [bots, setBots] = useState(0); const [d, setD] = useState("medium"); const [s, setS] = useState(DEF);
  return (
    <Modal title="Create private room" onClose={onClose} width={420}>
      <Field label="Seats"><div style={{ display: "flex", gap: 8 }}>{[2, 3, 4, 5, 6].map((x) => <Btn key={x} small variant={max === x ? "primary" : "ghost"} onClick={() => { setMax(x); setBots((b) => Math.min(b, x - 1)); }}>{x}</Btn>)}</div></Field>
      <Field label="Fill empty seats with computer players"><div style={{ display: "flex", gap: 8 }}>{Array.from({ length: max }, (_, i) => i).map((x) => <Btn key={x} small variant={bots === x ? "primary" : "ghost"} onClick={() => setBots(x)}>{x}</Btn>)}</div></Field>
      {bots > 0 && <Field label="Computer difficulty"><div style={{ display: "flex", gap: 8 }}>{["easy", "medium", "hard"].map((x) => <Btn key={x} small variant={d === x ? "primary" : "ghost"} onClick={() => setD(x)}>{x}</Btn>)}</div></Field>}
      <SettingsFields s={s} set={setS} />
      <Btn onClick={() => run(async () => { const r = await api.createRoom({ maxPlayers: max, settings: s, bots: bots ? { count: bots, difficulty: d } : undefined }); nav(`/room/${r.roomId}`); })}>Create room</Btn>
    </Modal>
  );
}

function JoinModal({ initial, onClose, run, nav }) {
  const [code, setCode] = useState(initial || "");
  return (
    <Modal title="Join a room" onClose={onClose} width={380}>
      <Field label="Invitation code"><input style={{ ...inputStyle, letterSpacing: 6, textTransform: "uppercase", textAlign: "center", fontFamily: T.mono, fontSize: 22 }} maxLength={6} value={code} onChange={(e) => setCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ""))} autoFocus /></Field>
      <Btn disabled={code.length !== 6} onClick={() => run(async () => { const r = await api.joinRoom({ code }); nav(`/room/${r.roomId}`); })}>Join</Btn>
    </Modal>
  );
}
