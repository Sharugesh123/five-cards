import { useState } from "react";
import { Link } from "react-router-dom";
import { T } from "../theme";
import { Btn, Card, Panel, SkinCtx } from "../components/ui";
import { SFX } from "../audio/sfx";

// A scripted, client-only walkthrough. It uses fixed cards (never the game server) so it works offline and is
// never a source of rewards.
const mk = (rank, suit, pts) => ({ id: `${rank}${suit}`, rank, suit, pts });
const HAND = [mk("K", "♠", 10), mk("7", "♥", 7), mk("7", "♣", 7), mk("2", "♦", 2), mk("A", "♣", 1)];
const PILE = mk("3", "♠", 3), WILD = mk("9", "♦", 9);
const STEPS = [
  ["Goal", "Finish a round with the lowest hand total. A wild rank (★) is worth 0, so keep those! Tap Next."],
  ["1 · Choose where to draw", "Tap the Discard pile (the 3♠). Taking a low visible card is a safe bet."],
  ["2 · Choose what to drop", "Tap the K♠ — a King is worth 10 points, the heaviest card in your hand."],
  ["3 · Swap", "Tap SWAP. You draw the 3♠ and the K♠ lands on the discard pile."],
  ["Multi-drop", "You can drop several cards of the SAME rank at once. Select both 7s — that removes 14 points in one move."],
  ["SHOW", "When you think your total is the lowest, tap SHOW. If you're right you score 0 and everyone else adds their totals. If you're wrong you get a penalty. Now you know the game!"],
];

export default function Tutorial() {
  const [step, setStep] = useState(0);
  const [src, setSrc] = useState(null);
  const [sel, setSel] = useState([]);
  const hand = step < 4 ? HAND : [PILE, ...HAND.filter((c) => c.rank !== "K")];
  const ok = [true, src === "pile", step === 2 && sel.includes("K♠"), true, sel.filter((id) => id.startsWith("7")).length === 2, true][step];
  const go = () => { SFX.tap(); if (step === 3) { setSel([]); setSrc(null); SFX.swap(); } setStep((s) => Math.min(5, s + 1)); if (step === 1) setSel([]); };
  const clickCard = (c) => { if (step === 2 || step === 4) { SFX.tap(); setSel((s) => (s.includes(c.id) ? s.filter((x) => x !== c.id) : [...s, c.id])); } };
  return (
    <SkinCtx.Provider value="skin-classic">
      <div className="screen" style={{ alignItems: "center", justifyContent: "center", gap: 12 }}>
        <Panel style={{ padding: 16, width: "min(720px,100%)", textAlign: "center" }}>
          <div style={{ fontSize: 11, color: T.muted, letterSpacing: 2 }}>TUTORIAL {step + 1}/{STEPS.length}</div>
          <h2 style={{ fontFamily: T.display, color: T.accent }}>{STEPS[step][0]}</h2>
          <p style={{ color: T.ink, fontSize: 14, margin: "6px 0 14px" }}>{STEPS[step][1]}</p>
          <div style={{ display: "flex", gap: 22, justifyContent: "center", alignItems: "center", marginBottom: 18 }}>
            <div><div style={{ fontSize: 9, color: T.muted }}>WILD ★ (9s = 0)</div><Card card={WILD} small noAnim /></div>
            <Card faceDown card={{}} noAnim />
            <button onClick={() => step === 1 && (SFX.tap(), setSrc("pile"))} style={{ background: "none", border: "none", cursor: "pointer" }} aria-label="Discard pile"><Card card={step >= 4 ? HAND[0] : PILE} glowGreen={src === "pile" && step < 3} noAnim /></button>
          </div>
          <div style={{ display: "flex", gap: 8, justifyContent: "center" }}>{hand.map((c) => <Card key={c.id} card={c} noAnim wild={c.rank === WILD.rank} selected={sel.includes(c.id)} onClick={() => clickCard(c)} />)}</div>
          <div style={{ display: "flex", gap: 10, justifyContent: "center", marginTop: 18 }}>
            <Link to="/"><Btn variant="ghost">{step === 5 ? "Finish" : "Skip"}</Btn></Link>
            {step < 5 && <Btn disabled={!ok} onClick={go}>{step === 3 ? "SWAP" : "Next"}</Btn>}
            {step === 5 && <Btn variant="danger" onClick={() => SFX.win()}>SHOW</Btn>}
          </div>
        </Panel>
      </div>
    </SkinCtx.Provider>
  );
}
