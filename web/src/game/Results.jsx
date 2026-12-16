import { useEffect, useState } from "react";
import { T } from "../theme";
import { Btn, Panel, Card, Avatar, Modal, Field, inputStyle } from "../components/ui";
import { useValue } from "../data/hooks";
import { api } from "../api";
import { REPORT_REASONS } from "../screens/Support";

export function RoundResult({ pub, seats, uid, now }) {
  const r = pub.roundResult;
  if (!r) return null;
  const secs = Math.max(0, Math.ceil((pub.nextAt - now) / 1000));
  return (
    <div style={{ position: "fixed", inset: 0, zIndex: 150, background: "rgba(2,12,8,.78)", backdropFilter: "blur(6px)", display: "flex", alignItems: "center", justifyContent: "center", padding: 12 }}>
      <Panel style={{ width: "min(900px,100%)", maxHeight: "94dvh", overflow: "auto", padding: 16 }}>
        <div style={{ textAlign: "center", fontFamily: T.display, fontWeight: 800, fontSize: 22, color: r.won ? T.green : T.red }}>
          {seats[r.claimer]?.name} called SHOW — {r.won ? "correct!" : `wrong (+${pub.settings.penalty} penalty)`}
        </div>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 12, justifyContent: "center", marginTop: 12 }}>
          {r.results.map((x) => (
            <div key={x.uid} style={{ textAlign: "center", padding: 8, borderRadius: 12, background: x.uid === uid ? "rgba(227,180,79,.1)" : "rgba(255,255,255,.04)" }}>
              <div style={{ display: "flex", gap: 6, alignItems: "center", justifyContent: "center", marginBottom: 6 }}><Avatar id={seats[x.uid]?.avatar} size={22} /><b style={{ fontSize: 12 }}>{seats[x.uid]?.name}</b></div>
              <div style={{ display: "flex", gap: 3, justifyContent: "center" }}>{x.hand.map((c) => <Card key={c.id} card={c} small noAnim wild={c.rank === pub.wild.rank} />)}</div>
              <div style={{ fontFamily: T.mono, fontSize: 13, marginTop: 6 }}>{x.pts} pts → <b style={{ color: r.gained[x.uid] ? T.red : T.green }}>{r.gained[x.uid] ? `+${r.gained[x.uid]}` : "0 ✓"}</b> · total {r.scores[x.uid]}</div>
              {r.justElim.includes(x.uid) && <div style={{ color: T.red, fontWeight: 800, fontSize: 12 }}>💀 Eliminated</div>}
            </div>
          ))}
        </div>
        <div style={{ textAlign: "center", marginTop: 14, color: T.muted, fontSize: 13 }}>Next round in {secs}s…</div>
      </Panel>
    </div>
  );
}

export function GameOver({ pub, seats, uid, matchId, onExit }) {
  const [hist] = useValue(`users/${uid}/history/${matchId}`);
  const [reporting, setReporting] = useState(null);
  const won = pub.winner === uid;
  const order = [...pub.players].sort((a, b) => (a === pub.winner ? -1 : b === pub.winner ? 1 : (pub.eliminated.find((e) => e.uid === b)?.round ?? 99) - (pub.eliminated.find((e) => e.uid === a)?.round ?? 99) || pub.scores[a] - pub.scores[b]));
  return (
    <div style={{ position: "fixed", inset: 0, zIndex: 160, background: "rgba(2,12,8,.85)", display: "flex", alignItems: "center", justifyContent: "center", padding: 12 }}>
      <Panel style={{ width: "min(560px,100%)", padding: 20, textAlign: "center", maxHeight: "94dvh", overflow: "auto" }}>
        <div style={{ fontSize: 54, animation: "trophyBounce .7s both" }}>{won ? "🏆" : "🎴"}</div>
        <h2 style={{ fontFamily: T.display, fontSize: 28, color: T.accent }}>{won ? "Victory!" : `${seats[pub.winner]?.name} wins`}</h2>
        <div style={{ margin: "12px 0", display: "grid", gap: 6 }}>
          {order.map((p, i) => (
            <div key={p} style={{ display: "flex", alignItems: "center", gap: 10, padding: "6px 10px", borderRadius: 10, background: p === uid ? "rgba(227,180,79,.12)" : "rgba(255,255,255,.04)" }}>
              <b style={{ width: 22, fontFamily: T.mono }}>{i + 1}</b><Avatar id={seats[p]?.avatar} size={26} /><span style={{ flex: 1, textAlign: "left", fontWeight: 600 }}>{seats[p]?.name}{p === uid ? " (you)" : ""}</span>
              <span style={{ fontFamily: T.mono }}>{pub.scores[p]}</span>
              {p !== uid && !pub.bots[p] && <Btn small variant="ghost" onClick={() => setReporting(p)} aria-label={`Report ${seats[p]?.name}`}>⚑</Btn>}
            </div>
          ))}
        </div>
        {hist ? <div style={{ fontSize: 14, marginBottom: 12 }}>+{hist.coins} 🪙 · +{hist.xp} XP{hist.ratingDelta ? ` · ${hist.ratingDelta > 0 ? "+" : ""}${hist.ratingDelta} rating` : ""}</div> : <div style={{ color: T.muted, fontSize: 12, marginBottom: 12 }}>Calculating rewards…</div>}
        <Btn onClick={onExit}>Back to lobby</Btn>
      </Panel>
      {reporting && <ReportModal targetUid={reporting} name={seats[reporting]?.name} matchId={matchId} onClose={() => setReporting(null)} />}
    </div>
  );
}

export function ReportModal({ targetUid, name, matchId, onClose }) {
  const [reason, setReason] = useState("abusive");
  const [note, setNote] = useState("");
  const [state, setState] = useState("idle");
  const [err, setErr] = useState("");
  useEffect(() => { setErr(""); }, [reason]);
  const send = async () => { setState("busy"); try { await api.reportPlayer({ targetUid, reason, matchId, note: note || undefined }); setState("done"); } catch (e) { setErr(e.message); setState("idle"); } };
  return (
    <Modal title={`Report ${name}`} onClose={onClose} width={420}>
      {state === "done" ? <p>Thanks — our moderators will review this report.</p> : (<>
        <Field label="Reason"><select value={reason} onChange={(e) => setReason(e.target.value)} style={inputStyle}>{REPORT_REASONS.map((r) => <option key={r} value={r}>{r.replace("-", " ")}</option>)}</select></Field>
        <Field label="Details (optional)"><textarea maxLength={300} rows={3} value={note} onChange={(e) => setNote(e.target.value)} style={inputStyle} /></Field>
        {err && <p style={{ color: T.red, fontSize: 13 }}>{err}</p>}
        <Btn disabled={state === "busy"} onClick={send}>Send report</Btn>
      </>)}
    </Modal>
  );
}
