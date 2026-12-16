import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { T } from "../theme";
import { Btn, Panel, Avatar, Toast } from "../components/ui";
import { useAuth } from "../auth/AuthContext";
import { useValue } from "../data/hooks";
import { api } from "../api";

export default function Room() {
  const { roomId } = useParams(); const nav = useNavigate(); const { uid } = useAuth();
  const [room, loading] = useValue(`rooms/${roomId}`);
  const [err, setErr] = useState(null); const [busy, setBusy] = useState(false); const [copied, setCopied] = useState(false);
  useEffect(() => { if (room?.matchId) nav(`/play/${room.matchId}`, { replace: true }); }, [room?.matchId, nav]);
  useEffect(() => { if (!loading && !room) nav("/", { replace: true }); }, [loading, room, nav]);
  if (!room) return <div className="screen" style={{ alignItems: "center", justifyContent: "center", color: T.muted }}>Loading room…</div>;
  const isHost = room.hostUid === uid;
  const humans = Object.entries(room.seats || {});
  const botCount = room.bots?.count || 0;
  const link = `${location.origin}/?join=${room.code}`;
  const copy = async (t) => { try { await navigator.clipboard.writeText(t); setCopied(true); setTimeout(() => setCopied(false), 1500); } catch { setErr("Copy failed — select the code manually."); } };
  const share = () => (navigator.share ? navigator.share({ title: "Join my Five Cards game", text: `Code: ${room.code}`, url: link }).catch(() => {}) : copy(link));
  return (
    <div className="screen" style={{ alignItems: "center", justifyContent: "center" }}>
      <Panel style={{ width: "min(560px,100%)", padding: 20, maxHeight: "96dvh", overflow: "auto" }}>
        <div style={{ textAlign: "center" }}>
          <div style={{ fontSize: 11, letterSpacing: 3, color: T.muted }}>INVITATION CODE</div>
          <div style={{ fontFamily: T.mono, fontSize: 44, fontWeight: 700, letterSpacing: 10, color: T.accent }}>{room.code}</div>
          <div style={{ display: "flex", gap: 8, justifyContent: "center", margin: "8px 0 14px" }}><Btn small variant="outline" onClick={() => copy(room.code)}>{copied ? "Copied!" : "Copy code"}</Btn><Btn small variant="outline" onClick={share}>Share link</Btn></div>
        </div>
        <div style={{ display: "grid", gap: 6 }}>
          {humans.map(([u, s]) => <div key={u} style={{ display: "flex", alignItems: "center", gap: 10, padding: "8px 12px", borderRadius: 10, background: "rgba(255,255,255,.05)" }}><Avatar id={s.avatar} /><b style={{ flex: 1 }}>{s.name}{u === uid ? " (you)" : ""}</b>{u === room.hostUid && <span style={{ color: T.accent, fontSize: 12 }}>HOST</span>}</div>)}
          {Array.from({ length: botCount }, (_, i) => <div key={`b${i}`} style={{ padding: "8px 12px", borderRadius: 10, background: "rgba(255,255,255,.03)", color: T.muted }}>🤖 Computer ({room.bots.difficulty})</div>)}
          {Array.from({ length: Math.max(0, room.maxPlayers - humans.length - botCount) }, (_, i) => <div key={`e${i}`} style={{ padding: "8px 12px", borderRadius: 10, border: `1px dashed ${T.border}`, color: T.muted }}>Waiting for player…</div>)}
        </div>
        <div style={{ fontSize: 12, color: T.muted, margin: "12px 0" }}>Limit {room.settings.scoreLimit} · Penalty {room.settings.penalty} · {room.settings.turnSeconds}s turns · Unranked</div>
        <div style={{ display: "flex", gap: 10 }}>
          <Btn variant="ghost" onClick={async () => { await api.leaveRoom({ roomId }).catch(() => {}); nav("/"); }}>Leave</Btn>
          {isHost ? <Btn disabled={busy || humans.length + botCount < 2} onClick={async () => { setBusy(true); try { await api.startRoom({ roomId }); } catch (e) { setErr(e.message); } setBusy(false); }}>Start game</Btn> : <span style={{ color: T.muted, alignSelf: "center", fontSize: 13 }}>Waiting for the host to start…</span>}
        </div>
      </Panel>
      <Toast msg={err} kind="error" onDone={() => setErr(null)} />
    </div>
  );
}
