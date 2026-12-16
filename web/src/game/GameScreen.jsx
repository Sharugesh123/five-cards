import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { T } from "../theme";
import { SFX } from "../audio/sfx";
import { Btn, Panel, Card, CardBack, FanCards, ScoreChip, TimerRing, Avatar, Modal, Toast, SkinCtx } from "../components/ui";
import { useAuth } from "../auth/AuthContext";
import { useMatch } from "./useMatch";
import { useNow, useSettings, useProfile } from "../data/hooks";
import { REACTION_EMOJI, REACTION_PHRASES } from "../catalog";
import { RulesBody } from "../screens/Rules";
import { RoundResult, GameOver } from "./Results";
import { startVoice } from "./voice";

const handTotal = (cards, wr) => (cards || []).reduce((s, c) => s + (c.rank === wr ? 0 : c.pts), 0);

export default function GameScreen() {
  const { matchId } = useParams();
  const nav = useNavigate();
  const { uid } = useAuth();
  const me = useProfile(uid);
  const [settings] = useSettings();
  const m = useMatch(matchId, uid);
  const now = useNow(250) + m.offset;
  const { pub, meta, hand } = m;

  const [source, setSource] = useState(null);
  const [drop, setDrop] = useState([]);
  const [panel, setPanel] = useState(null);       // rules | react | leave
  const [bubbles, setBubbles] = useState({});
  const seenReact = useRef({});
  const lastSeq = useRef(0);
  const lastTurn = useRef(null);
  const lastRound = useRef(0);
  const warned = useRef(false);
  const voice = useRef(null);
  const [voiceOn, setVoiceOn] = useState(false);
  const [voiceMuted, setVoiceMuted] = useState(false);
  const toggleVoice = async () => {
    if (voice.current) { voice.current.stop(); voice.current = null; setVoiceOn(false); return; }
    try {
      const peers = pub.players.filter((p) => p !== uid && !pub.bots[p] && pub.active.includes(p));
      if (!peers.length) { m.setError?.("No other human players to talk to."); return; }
      voice.current = await startVoice({ matchId, uid, peers }); setVoiceOn(true);
    } catch { setVoiceOn(false); }
  };
  useEffect(() => () => { voice.current?.stop(); voice.current = null; }, []);

  const myTurn = pub?.phase === "playing" && pub.turnUid === uid;
  const wr = pub?.wild?.rank;
  const seats = meta?.seats || {};
  const secsLeft = pub?.deadline ? Math.max(0, Math.ceil((pub.deadline - now) / 1000)) : 0;

  useEffect(() => { document.body.classList.add("game-lock"); return () => document.body.classList.remove("game-lock"); }, []);
  useEffect(() => { try { screen.orientation?.lock?.("landscape").catch(() => {}); } catch { /* not supported */ } }, []);
  useEffect(() => { SFX.setVolumes(settings.sfx, settings.music); SFX.startMusic(); return () => SFX.stopMusic(); }, [settings.sfx, settings.music]);

  // sounds + haptics driven by server events only
  useEffect(() => {
    if (!pub) return;
    if (pub.round !== lastRound.current) { lastRound.current = pub.round; SFX.shuffle?.(); setTimeout(() => SFX.deal?.(), 350); setSource(null); setDrop([]); }
    const lm = pub.lastMove;
    if (lm && lm.seq !== lastSeq.current) { lastSeq.current = lm.seq; if (lm.type === "swap") SFX.swap(); }
    if (myTurn && lastTurn.current !== `${pub.round}:${pub.v}`) { SFX.yourTurn(); if (settings.haptics) navigator.vibrate?.([80, 40, 80]); }
    lastTurn.current = myTurn ? `${pub.round}:${pub.v}` : null;
    if (!myTurn) { setSource(null); setDrop([]); }
    if (pub.phase === "roundEnd") { const r = pub.roundResult; if (r?.claimer === uid) (r.won ? SFX.win() : SFX.fail()); if (r?.justElim?.includes(uid)) SFX.eliminated(); }
    if (pub.phase === "finished") SFX.gameWin();
  }, [pub?.v]); // eslint-disable-line
  useEffect(() => { if (myTurn && secsLeft === 5 && !warned.current) { warned.current = true; SFX.timerWarn(); } if (secsLeft > 5) warned.current = false; }, [secsLeft, myTurn]);

  // reaction bubbles (each reaction carries a unique n, so repeats still show)
  useEffect(() => {
    for (const [u, r] of Object.entries(m.reactions)) {
      if (seenReact.current[u] === r.n || settings.muteReactions && u !== uid) continue;
      seenReact.current[u] = r.n;
      setBubbles((b) => ({ ...b, [u]: r })); SFX.chat?.();
      setTimeout(() => setBubbles((b) => (b[u]?.n === r.n ? { ...b, [u]: undefined } : b)), 3200);
    }
  }, [m.reactions, settings.muteReactions, uid]);

  const myHand = hand || [];
  const toggleDrop = (c) => {
    if (!myTurn || m.pending) return;
    SFX.tap();
    setDrop((d) => {
      if (d.includes(c.id)) return d.filter((x) => x !== c.id);
      const first = myHand.find((h) => h.id === d[0]);
      if (first && first.rank !== c.rank) return [c.id];          // switching rank starts a new selection
      return [...d, c.id];
    });
  };
  const ready = myTurn && source && drop.length > 0 && !m.pending && !m.handStale;
  const doSwap = async () => { if (ready) { const r = await m.swap(source, drop); if (r) { setSource(null); setDrop([]); } } };
  const doShow = async () => { if (myTurn && !m.pending && !m.handStale) await m.show(); };

  const others = useMemo(() => (pub ? pub.players.filter((p) => p !== uid) : []), [pub, uid]);
  if (!pub || !meta) return <div className="screen" style={{ alignItems: "center", justifyContent: "center", color: T.muted }}>Joining table…</div>;
  if (meta === null) return null;

  const eliminated = pub.eliminated.some((e) => e.uid === uid);
  const status = pub.phase === "finished" ? "Match over" : eliminated ? "You are eliminated — spectating"
    : myTurn ? (source ? (drop.length ? "Tap SWAP" : "Select the card(s) to drop") : "Pick Stock or Discard") : `${seats[pub.turnUid]?.name || "…"}${pub.bots[pub.turnUid] ? " is thinking…" : "'s turn"}`;

  return (
    <SkinCtx.Provider value={me?.equipped?.cardSkin || "skin-classic"}>
      <div className="screen" style={{ gap: 6, padding: "calc(6px + var(--safe-t)) calc(10px + var(--safe-r)) calc(6px + var(--safe-b)) calc(10px + var(--safe-l))" }}>
        <div className="rotate-overlay"><div style={{ fontSize: 56 }}>📱↻</div><div style={{ fontFamily: T.display, fontSize: 22, color: T.accent }}>Rotate your device</div><div style={{ color: T.muted }}>Five Cards plays best in landscape.</div></div>

        {/* header */}
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <Btn small variant="ghost" onClick={() => setPanel("leave")} aria-label="Leave match">✕</Btn>
          <div style={{ fontFamily: T.display, fontWeight: 800, color: T.accent, fontSize: 16 }}>Round {pub.round}</div>
          <div className="hide-short" style={{ fontSize: 11, color: T.muted }}>{meta.mode === "ranked" ? "Ranked" : meta.mode === "private" ? "Private room" : "Practice"} · Limit {pub.settings.scoreLimit}</div>
          <div style={{ flex: 1 }} />
          {myTurn && <TimerRing timeLeft={secsLeft} total={pub.settings.turnSeconds} />}
          {settings.voice && <Btn small variant={voiceOn ? "green" : "ghost"} onClick={toggleVoice} aria-label="Toggle voice chat">🎙</Btn>}
          {voiceOn && <Btn small variant="ghost" onClick={() => { voice.current?.setMuted(!voiceMuted); setVoiceMuted(!voiceMuted); }} aria-label="Mute microphone">{voiceMuted ? "🔇" : "🔊"}</Btn>}
          <Btn small variant="ghost" onClick={() => setPanel("react")}>😀</Btn>
          <Btn small variant="ghost" onClick={() => setPanel("rules")}>?</Btn>
        </div>

        <div style={{ display: "flex", flex: 1, minHeight: 0, gap: 10 }}>
          {/* live scoreboard */}
          <div className="scroll hide-short" style={{ width: 92, display: "flex", flexDirection: "column", gap: 6, flexShrink: 0 }} aria-label="Scoreboard">
            {pub.players.map((p) => <ScoreChip key={p} name={seats[p]?.name || "?"} score={pub.scores[p] || 0} limit={pub.settings.scoreLimit} isActive={pub.turnUid === p} isElim={pub.eliminated.some((e) => e.uid === p)} isYou={p === uid} />)}
          </div>

          <div style={{ flex: 1, display: "flex", flexDirection: "column", minWidth: 0 }}>
            {/* opponents */}
            <div style={{ display: "flex", gap: 14, justifyContent: "center", flexWrap: "wrap" }}>
              {others.filter((p) => pub.active.includes(p)).map((p) => (
                <div key={p} style={{ textAlign: "center", position: "relative", opacity: m.presence[p] === undefined || m.presence[p] === true || pub.bots[p] ? 1 : 0.55 }}>
                  {bubbles[p] && <Bubble r={bubbles[p]} />}
                  <div style={{ display: "flex", alignItems: "center", gap: 6, justifyContent: "center", padding: "3px 10px", borderRadius: 20, background: pub.turnUid === p ? "rgba(227,180,79,.2)" : "rgba(0,0,0,.25)", border: `1px solid ${pub.turnUid === p ? T.accent : "transparent"}`, animation: pub.turnUid === p ? "turnGlow 2s infinite" : "none" }}>
                    <Avatar id={seats[p]?.avatar} size={22} /><span style={{ fontSize: 12, fontWeight: 700 }}>{seats[p]?.name}{pub.bots[p] ? " 🤖" : ""}</span>
                  </div>
                  <FanCards count={pub.handCounts[p] || 5} skin={seats[p]?.cardSkin} />
                </div>
              ))}
            </div>

            {/* playmat */}
            <div style={{ flex: 1, display: "flex", alignItems: "center", justifyContent: "center", gap: 26, minHeight: 0 }}>
              <div style={{ textAlign: "center" }}>
                <div style={{ fontSize: 9, letterSpacing: 1.5, color: T.muted, marginBottom: 4 }}>WILD ★</div>
                <Card card={pub.wild} small noAnim />
              </div>
              <button aria-label="Draw from stock" onClick={() => myTurn && !m.pending && (SFX.tap(), setSource((s) => (s === "stock" ? null : "stock")))} style={{ background: "none", border: "none", cursor: myTurn ? "pointer" : "default", textAlign: "center" }}>
                <div style={{ fontSize: 9, letterSpacing: 1.5, color: T.muted, marginBottom: 4 }}>STOCK · {pub.stockCount}</div>
                <div style={{ position: "relative" }}><Card faceDown glowGreen={source === "stock"} card={{}} noAnim onClick={undefined} /></div>
              </button>
              <button aria-label="Draw from discard pile" onClick={() => myTurn && !m.pending && (SFX.tap(), setSource((s) => (s === "pile" ? null : "pile")))} style={{ background: "none", border: "none", cursor: myTurn ? "pointer" : "default", textAlign: "center" }}>
                <div style={{ fontSize: 9, letterSpacing: 1.5, color: T.muted, marginBottom: 4 }}>DISCARD</div>
                <div key={pub.pileTop?.id + ":" + pub.pileCount} style={{ animation: "pileLand .4s both" }}><Card card={pub.pileTop} glowGreen={source === "pile"} wild={pub.pileTop?.rank === wr} noAnim /></div>
              </button>
            </div>
            <div aria-live="polite" style={{ textAlign: "center", fontSize: 13, fontWeight: 700, color: myTurn ? T.accent : T.muted, minHeight: 20 }}>
              {status}{m.handStale && " · syncing…"}
              {!pub.active.includes(uid) ? "" : ` · Your hand: ${handTotal(myHand, wr)}`}
            </div>

            {/* hand */}
            <div style={{ display: "flex", alignItems: "flex-end", justifyContent: "center", gap: 14, paddingTop: 22, position: "relative" }}>
              {bubbles[uid] && <Bubble r={bubbles[uid]} />}
              <div style={{ display: "flex", gap: 8 }} key={pub.round}>
                {myHand.map((c, i) => <Card key={c.id} card={c} i={i} selected={drop.includes(c.id)} wild={c.rank === wr} onClick={myTurn ? () => toggleDrop(c) : undefined} badge={drop.includes(c.id) ? "DROP" : undefined} />)}
              </div>
              <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                <Btn disabled={!ready} onClick={doSwap} variant="primary">SWAP</Btn>
                <Btn disabled={!myTurn || m.pending || m.handStale} onClick={doShow} variant="danger">SHOW</Btn>
              </div>
            </div>
          </div>
        </div>

        {pub.phase === "roundEnd" && <RoundResult pub={pub} seats={seats} uid={uid} now={now} />}
        {pub.phase === "finished" && <GameOver pub={pub} seats={seats} uid={uid} matchId={matchId} onExit={() => nav("/")} />}
        {panel === "rules" && <Modal title="How to play" onClose={() => setPanel(null)}><RulesBody limit={pub.settings.scoreLimit} penalty={pub.settings.penalty} turnSeconds={pub.settings.turnSeconds} /></Modal>}
        {panel === "react" && (
          <Modal title="Reactions" onClose={() => setPanel(null)} width={420}>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(6,1fr)", gap: 8 }}>
              {REACTION_EMOJI.map((e) => <Btn key={e} variant="ghost" onClick={() => { m.react("emoji", e); setPanel(null); }}>{e}</Btn>)}
            </div>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginTop: 12 }}>
              {Object.entries(REACTION_PHRASES).map(([k, v]) => <Btn key={k} small variant="outline" onClick={() => { m.react("phrase", k); setPanel(null); }}>{v}</Btn>)}
            </div>
          </Modal>
        )}
        {panel === "leave" && (
          <Modal title="Leave match?" onClose={() => setPanel(null)} width={380}>
            <p style={{ color: T.muted, fontSize: 14, marginBottom: 14 }}>{pub.phase === "finished" ? "The match is over." : "Leaving counts as a forfeit. In ranked matches it affects your rating."}</p>
            <div style={{ display: "flex", gap: 10 }}>
              <Btn variant="ghost" onClick={() => setPanel(null)}>Stay</Btn>
              <Btn variant="danger" onClick={async () => { await m.leave(); nav("/"); }}>Leave</Btn>
            </div>
          </Modal>
        )}
        <Toast msg={m.error} kind="error" onDone={m.clearError} />
      </div>
    </SkinCtx.Provider>
  );
}

function Bubble({ r }) {
  return <div style={{ position: "absolute", top: -6, left: "50%", transform: "translateX(-50%)", zIndex: 30, background: T.paper, color: "#222", borderRadius: 14, padding: "4px 10px", fontSize: r.kind === "emoji" ? 24 : 12, fontWeight: 700, whiteSpace: "nowrap", animation: "bubbleIn .35s both", boxShadow: T.shadow }}>{r.kind === "emoji" ? r.value : REACTION_PHRASES[r.value]}</div>;
}
