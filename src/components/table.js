/* eslint-disable */
import { useEffect, useRef } from "react";
import { SFX } from "../audio/sfx";
import { T } from "../theme";
import { Btn, Card, CardBack, FanCards, MuteBtn, TimerRing } from "./ui";
import { ChatBubble } from "./chat";
import { handTotal } from "../game/deck";

// Shared "card table" UI used by both the AI game and the online game.

// ── Page shell: also plays the shuffle + deal sound when a round's table appears ──
export function GameShell({ children }) {
  useEffect(() => { SFX.dealRound(); }, []);
  return (
    <div className="table" style={{ minHeight: "100vh", maxWidth: 480, margin: "0 auto", fontFamily: T.font, color: T.ink, display: "flex", flexDirection: "column", position: "relative" }}>
      {children}
    </div>
  );
}

// ── "Your turn" banner (non-blocking) ──────────────────────────────────────────
export function YourTurnFlash({ show }) {
  if (!show) return null;
  return (
    <div style={{ position: "fixed", top: "50%", left: "50%", zIndex: 50, pointerEvents: "none", animation: "turnFlash .95s cubic-bezier(.22,1,.36,1) both", textAlign: "center" }}>
      <div style={{ background: "linear-gradient(180deg,#F2CC72,#D9A63C)", borderRadius: 18, padding: "14px 34px", boxShadow: "0 14px 48px rgba(0,0,0,.55),0 0 40px rgba(227,180,79,.5),inset 0 1px 0 rgba(255,255,255,.5)", border: "1px solid rgba(255,255,255,.35)" }}>
        <div style={{ fontSize: 10, color: "rgba(43,29,4,.7)", letterSpacing: 4, textTransform: "uppercase", marginBottom: 2, fontWeight: 700 }}>Your turn</div>
        <div style={{ fontFamily: T.display, fontSize: 26, fontWeight: 900, color: T.accentInk, letterSpacing: .3 }}>Play now</div>
      </div>
    </div>
  );
}

// ── Header ─────────────────────────────────────────────────────────────────────
function IconBtn({ children, onClick, title, danger }) {
  return (
    <button className="btn" onClick={onClick} title={title} aria-label={title}
      style={{ width: 34, height: 34, borderRadius: 10, border: `1px solid ${danger ? "rgba(240,103,92,.4)" : T.border}`, background: T.surface2, color: danger ? T.red : T.ink, fontSize: 14, fontWeight: 700, cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", userSelect: "none" }}>
      {children}
    </button>
  );
}

export function GameHeader({ round, subtitle, isMyTurn, timeLeft, onHistory, onRules, onQuit }) {
  return (
    <div style={{ background: "linear-gradient(180deg,rgba(3,22,16,.94),rgba(3,22,16,.72))", backdropFilter: "blur(14px)", WebkitBackdropFilter: "blur(14px)", borderBottom: `1px solid ${T.border}`, padding: "9px 14px", display: "flex", justifyContent: "space-between", alignItems: "center", position: "sticky", top: 0, zIndex: 10 }}>
      <div style={{ lineHeight: 1.1 }}>
        <div style={{ fontFamily: T.display, fontWeight: 900, fontSize: 19, letterSpacing: .3, color: T.accent }}>5 <span style={{ color: T.ink }}>Cards</span></div>
        <div style={{ fontSize: 10, color: T.muted, letterSpacing: 1.4, textTransform: "uppercase", marginTop: 2 }}>Round {round} · {subtitle}</div>
      </div>
      <div style={{ display: "flex", gap: 6, alignItems: "center" }}>
        {isMyTurn && <TimerRing timeLeft={timeLeft} />}
        <MuteBtn />
        <IconBtn onClick={onHistory} title="Round history">📜</IconBtn>
        <IconBtn onClick={onRules} title="Rules">?</IconBtn>
        <IconBtn onClick={onQuit} title="Exit game" danger>✕</IconBtn>
      </div>
    </div>
  );
}

// ── Opponent seat ──────────────────────────────────────────────────────────────
export function OpponentSeat({ name, count, isCur, isAI, bubble }) {
  const initial = (name || "?").trim().charAt(0).toUpperCase();
  return (
    <div style={{ position: "relative", minWidth: 96, textAlign: "center", padding: "8px 12px 6px", borderRadius: 16,
      background: isCur ? "rgba(227,180,79,.12)" : "rgba(0,0,0,.22)",
      border: `1px solid ${isCur ? T.accent : "rgba(255,255,255,.08)"}`,
      animation: isCur ? "turnGlow 2s ease-in-out infinite" : "none", transition: "background .3s,border-color .3s" }}>
      {bubble && <ChatBubble msg={bubble.text} isMe={false} dying={bubble.dying} name={name} />}
      <div style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 6, marginBottom: 6 }}>
        <div style={{ width: 22, height: 22, borderRadius: "50%", background: isCur ? "linear-gradient(180deg,#F2CC72,#D9A63C)" : "rgba(255,255,255,.1)", color: isCur ? T.accentInk : T.ink, fontFamily: T.display, fontWeight: 800, fontSize: 12, display: "flex", alignItems: "center", justifyContent: "center", border: `1px solid ${isCur ? "rgba(255,255,255,.4)" : "rgba(255,255,255,.14)"}` }}>{initial}</div>
        <span style={{ fontWeight: 700, fontSize: 12, color: isCur ? T.accent : T.ink, maxWidth: 70, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{name}</span>
        {isAI && <span style={{ fontSize: 8, fontWeight: 800, letterSpacing: 1, color: T.muted, border: `1px solid ${T.border}`, borderRadius: 4, padding: "1px 4px" }}>AI</span>}
      </div>
      <FanCards count={count} />
      <div style={{ fontSize: 10, color: isCur ? T.accent : T.muted, marginTop: 2, height: 12, fontStyle: "italic" }}>{isCur ? (isAI ? "thinking…" : "playing…") : ""}</div>
    </div>
  );
}

// ── Pile helpers ───────────────────────────────────────────────────────────────
function EmptySlot() {
  return <div style={{ width: 64, height: 92, borderRadius: 10, border: "2px dashed rgba(227,180,79,.28)", background: "rgba(0,0,0,.12)" }} />;
}

function PileLabel({ children }) {
  return <div style={{ fontSize: 9, fontWeight: 700, color: T.muted, marginBottom: 8, textTransform: "uppercase", letterSpacing: 1.6 }}>{children}</div>;
}

// A face-down stack with visible thickness
function StockStack({ count, children }) {
  const layers = count > 20 ? 3 : count > 6 ? 2 : count > 1 ? 1 : 0;
  return (
    <div style={{ position: "relative", width: 64, height: 92 }}>
      {Array.from({ length: layers }, (_, k) => layers - k).map((n) => (
        <div key={n} style={{ position: "absolute", left: -n * 1.5, top: n * 1.8, filter: "brightness(.78)" }}>
          <CardBack />
        </div>
      ))}
      <div style={{ position: "relative" }}>{children}</div>
    </div>
  );
}

// ── The playmat: wild card, stock, discard, progress, status message ───────────
export function TableCenter({ wildCard, stockCount, stockTop, pileTop, isMyTurn, drawFrom, onStock, onPile, sourceBadge = "✓ Source", steps, msg }) {
  return (
    <div className="mat" style={{ flex: 1, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", padding: "6px 14px", minHeight: 250 }}>
      <div style={{ width: "100%", maxWidth: 360, borderRadius: 30, padding: "14px 14px 12px", position: "relative",
        background: "radial-gradient(ellipse at 50% 35%,rgba(255,255,255,.08),rgba(0,0,0,.24))",
        border: "1px solid rgba(227,180,79,.28)", boxShadow: "inset 0 2px 14px rgba(0,0,0,.35),0 0 0 6px rgba(0,0,0,.12)",
        display: "flex", flexDirection: "column", alignItems: "center", gap: 12 }}>
        <div style={{ position: "absolute", inset: 7, borderRadius: 24, border: "1px dashed rgba(227,180,79,.16)", pointerEvents: "none" }} />

        {wildCard && (
          <div style={{ display: "inline-flex", alignItems: "center", gap: 10, background: "linear-gradient(180deg,rgba(227,180,79,.18),rgba(227,180,79,.07))", border: "1px solid rgba(227,180,79,.45)", borderRadius: 22, padding: "6px 10px 6px 16px", boxShadow: "0 4px 16px rgba(0,0,0,.25)" }}>
            <div style={{ lineHeight: 1.15 }}>
              <div style={{ fontSize: 9, letterSpacing: 2, color: T.muted, textTransform: "uppercase", fontWeight: 700 }}>Wild</div>
              <div style={{ fontFamily: T.display, fontWeight: 800, fontSize: 15, color: T.accent }}>{wildCard.rank}s <span style={{ color: T.ink, fontFamily: T.font, fontWeight: 600, fontSize: 12 }}>= 0 pts</span></div>
            </div>
            <Card key={wildCard.id} card={wildCard} small />
          </div>
        )}

        <div style={{ display: "flex", gap: 34, alignItems: "flex-end", justifyContent: "center", padding: "2px 0 0" }}>
          <div style={{ textAlign: "center" }}>
            <PileLabel>Stock · {stockCount}</PileLabel>
            {stockCount > 0
              ? <StockStack count={stockCount}><Card card={stockTop} faceDown glowGreen={isMyTurn && drawFrom === "stock"} onClick={isMyTurn ? onStock : undefined} badge={drawFrom === "stock" ? sourceBadge : null} /></StockStack>
              : <EmptySlot />}
          </div>
          <div style={{ textAlign: "center" }}>
            <PileLabel>Discard</PileLabel>
            {pileTop
              ? <Card key={pileTop.id} card={pileTop} glowGreen={isMyTurn && drawFrom === "pile"} onClick={isMyTurn ? onPile : undefined} badge={drawFrom === "pile" ? sourceBadge : null} />
              : <EmptySlot />}
          </div>
        </div>

        {isMyTurn && (
          <div style={{ display: "flex", gap: 6, alignItems: "center", background: "rgba(0,0,0,.28)", borderRadius: 30, padding: "6px 14px" }}>
            {steps.map(([label, done], i) => (
              <div key={label} style={{ display: "flex", alignItems: "center", gap: 5 }}>
                <div style={{ width: 18, height: 18, borderRadius: "50%", background: done ? "linear-gradient(180deg,#6BEBB0,#2FBF7C)" : "rgba(255,255,255,.1)", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 9, color: done ? "#05241A" : T.muted, fontWeight: 800, animation: done ? "stepPop .3s both" : "none" }}>{done ? "✓" : i + 1}</div>
                <span style={{ fontSize: 10, color: done ? T.green : T.muted, fontWeight: done ? 700 : 500, letterSpacing: .3 }}>{label}</span>
                {i < steps.length - 1 && <span style={{ color: "rgba(255,255,255,.2)", fontSize: 10, margin: "0 2px" }}>›</span>}
              </div>
            ))}
          </div>
        )}
      </div>
      <div style={{ marginTop: 12, fontSize: 12.5, color: isMyTurn ? T.accent : T.muted, fontWeight: isMyTurn ? 600 : 400, textAlign: "center", fontStyle: isMyTurn ? "normal" : "italic", minHeight: 18, letterSpacing: .2 }}>{msg}</div>
    </div>
  );
}

// ── Your hand + actions ────────────────────────────────────────────────────────
export function HandDock({ myHand, wildCard, isMyTurn, dropIdxs, onToggle, onSwap, onShow, readySwap, waitingLabel, bubble }) {
  // First deal of a round waits for the shuffle sound; later cards animate right away.
  const base = useRef(0.8);
  useEffect(() => { const id = setTimeout(() => { base.current = 0; }, 1600); return () => clearTimeout(id); }, []);
  const total = handTotal(myHand, wildCard);
  return (
    <div className="dock" style={{ position: "relative", background: "linear-gradient(180deg,rgba(3,22,16,.55),rgba(3,22,16,.92))", backdropFilter: "blur(14px)", WebkitBackdropFilter: "blur(14px)", borderTop: `1px solid ${T.border}`, padding: "12px 12px 18px", marginTop: "auto" }}>
      {bubble && (
        <div style={{ position: "absolute", bottom: "100%", right: 12, marginBottom: 6, zIndex: 20 }}>
          <ChatBubble msg={bubble.text} isMe={true} dying={bubble.dying} />
        </div>
      )}
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 0 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <span style={{ fontFamily: T.display, fontWeight: 800, fontSize: 16 }}>Your hand</span>
          <span style={{ fontSize: 11, fontFamily: T.mono, fontWeight: 700, background: "rgba(227,180,79,.14)", border: "1px solid rgba(227,180,79,.4)", borderRadius: 20, padding: "3px 10px", color: T.accent }}>{total} pts</span>
        </div>
        {isMyTurn
          ? <div style={{ display: "flex", gap: 8 }}>
              <Btn small variant="green" onClick={onSwap} disabled={!readySwap}>⇄ Swap</Btn>
              <Btn small variant="danger" onClick={onShow}>Show</Btn>
            </div>
          : <span style={{ fontSize: 11, color: T.muted, fontStyle: "italic" }}>{waitingLabel}</span>}
      </div>
      <div style={{ display: "flex", gap: 8, justifyContent: "center", flexWrap: "nowrap", overflow: "visible", padding: "30px 4px 4px" }}>
        {myHand.map((card, idx) => (
          <Card key={card.id} card={card} i={idx} delay={base.current + idx * 0.07}
            wild={wildCard && card.rank === wildCard.rank}
            selected={dropIdxs.includes(idx)} onClick={isMyTurn ? () => onToggle(idx) : undefined}
            badge={dropIdxs.includes(idx) ? "Drop" : null} />
        ))}
      </div>
    </div>
  );
}
