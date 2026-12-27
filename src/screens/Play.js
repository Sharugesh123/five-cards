import { useState, useEffect, useRef } from "react";
import {
  GameShell,
  GameHeader,
  OpponentSeat,
  TableCenter,
  HandDock,
  YourTurnFlash,
} from "../components/table";
import { ScoreChip } from "../components/ui";
import { ChatSidePanel } from "../components/chat";
import { RulesModal, HistoryModal } from "../components/modals";
import { RoundResult } from "../components/RoundResult";
import { SFX } from "../audio/sfx";
import PhoneTable, { useSmallScreen } from "./PhoneTable";
import { view, move, tick, bot } from "../game/match";

export function Play({ initial, room, act, busy, quit, me }) {
  const [g, set] = useState(initial),
    [source, S] = useState(null),
    [drop, D] = useState([]),
    [dialog, P] = useState(""),
    [hint, H] = useState("");
  const v = room?.game || view(g, me);
  const {
    players,
    active,
    turn,
    hand,
    scores,
    wildCard,
    limit,
    penalty,
    round,
    history,
    winner,
    remaining,
    roundResult,
    rev,
  } = v;
  const mine = turn === me && !busy;
  const phone = useSmallScreen();
  const [hidden, hide] = useState(document.hidden);
  useEffect(() => {
    const visibility = () => hide(document.hidden);
    document.addEventListener("visibilitychange", visibility);
    return () => document.removeEventListener("visibilitychange", visibility);
  }, []);
  const paused =
    !!initial && (hidden || ["menu", "rules", "history"].includes(dialog));
  useEffect(() => {
    if (!phone) P((d) => (["menu", "show"].includes(d) ? "" : d));
  }, [phone]);
  const freeze = useRef(null);
  const recorded = useRef(false);
  useEffect(() => {
    if (!g || winner) return;
    function save() {
      localStorage.solo = JSON.stringify({
        ...g,
        left: Math.max(1, g.deadline - Date.now()),
      });
    }
    if (paused) {
      if (freeze.current === null)
        freeze.current = Math.max(1, g.deadline - Date.now());
      save();
      return;
    }
    if (freeze.current !== null) {
      const deadline = Date.now() + freeze.current;
      freeze.current = null;
      set((old) => ({ ...old, deadline }));
      return;
    }
    save();
    const id = setInterval(() => {
      const next = structuredClone(g);
      tick(next);
      set(next);
    }, 1000);
    return () => clearInterval(id);
  }, [g, winner, paused]);
  useEffect(() => {
    if (paused || !initial || turn === me || roundResult || winner) return;
    const id = setTimeout(
      () =>
        set((old) => {
          const next = structuredClone(old);
          if (next.rev === rev) bot(next, next.expert);
          return next;
        }),
      920,
    );
    return () => clearTimeout(id);
  }, [initial, turn, me, rev, winner, paused]); // eslint-disable-line
  useEffect(() => {
    S(null);
    D([]);
    H("");
    P((old) => (old === "chat" && !roundResult && !winner ? old : ""));
    if (winner) {
      if (recorded.current) return;
      recorded.current = true;
      if (initial) {
        localStorage.removeItem("solo");
        const stats = JSON.parse(localStorage.stats || '{"wins":0,"played":0}');
        stats.played++;
        if (winner === me) stats.wins++;
        localStorage.stats = JSON.stringify(stats);
      }
      if (winner === me) SFX.gameWin();
      else SFX.fail();
    } else if (roundResult) {
      if (roundResult.claimerWon) SFX.win();
      else SFX.fail();
    } else {
      if (rev > 1) SFX.swap();
      if (turn === me) SFX.yourTurn();
    }
  }, [rev]); // eslint-disable-line
  useEffect(() => {
    if (remaining === 5 && turn === me && !roundResult) SFX.timerWarn();
  }, [remaining, turn, me]); // eslint-disable-line
  function send(type) {
    const data = { type, rev, source, drop };
    if (room) return act("move", data);
    const next = structuredClone(g);
    tick(next);
    if (next.rev === rev) move(next, me, data);
    set(next);
  }
  function toggle(i) {
    SFX.tap();
    if (drop.length && hand[drop[0]].rank !== hand[i].rank) {
      H("Multi-drop needs matching ranks");
      return;
    }
    H("");
    D(drop.includes(i) ? drop.filter((x) => x !== i) : [...drop, i]);
  }
  const ready = !!source && drop.length > 0 && mine;
  if (winner)
    return (
      <div className="veil">
        <section className="box">
          <h2>♛　{winner} wins</h2>
          {players.map((n) => (
            <p key={n}>
              {n}　{scores[n]} pts
            </p>
          ))}
          <button className="gold" onClick={quit}>
            Back to lobby
          </button>
        </section>
      </div>
    );
  if (roundResult)
    return (
      <RoundResult
        {...{ round, roundResult, scores, history, remaining }}
        allPlayers={players}
        scoreLimit={limit}
        penaltyPoints={penalty}
        canNext
        onNext={() => send("next")}
      />
    );
  const choose = (s) => {
    SFX.tap();
    S(source === s ? null : s);
  };
  if (phone)
    return (
      <PhoneTable
        {...{
          v,
          me,
          room,
          busy,
          act,
          source,
          choose,
          drop,
          toggle,
          send,
          ready,
          mine,
          hint,
          dialog,
          quit,
        }}
        panel={P}
        mode={room ? "Online" : g.expert ? "Tactical" : "Classic"}
      />
    );
  const bubble = (n) => {
    const m = room?.chat.filter((x) => x.name === n).at(-1);
    return m && Date.now() - m.ts < 3500 ? m : null;
  };
  return (
    <GameShell>
      <YourTurnFlash show={mine && remaining === 20} />
      <GameHeader
        round={round}
        subtitle={room ? "Online" : g.expert ? "Tactical" : "Classic"}
        isMyTurn={mine}
        timeLeft={remaining}
        onHistory={() => P("history")}
        onRules={() => P("rules")}
        onQuit={quit}
      />
      <div className="scores">
        {players.map((n) => (
          <ScoreChip
            key={n}
            name={n}
            score={scores[n]}
            limit={limit}
            isActive={turn === n}
            isElim={!active.includes(n)}
            isYou={n === me}
          />
        ))}
      </div>
      <div className="seats">
        {active
          .filter((n) => n !== me)
          .map((n) => (
            <OpponentSeat
              key={n}
              name={n}
              count={v.counts[n]}
              isCur={turn === n}
              isAI={!room}
              bubble={bubble(n)}
            />
          ))}
      </div>
      <TableCenter
        wildCard={wildCard}
        stockCount={v.stockCount}
        stockTop={{}}
        pileTop={v.pileTop}
        isMyTurn={mine}
        drawFrom={source}
        onStock={() => choose("stock")}
        onPile={() => choose("pile")}
        steps={[
          ["Source", !!source],
          ["Drop", !!drop.length],
          ["Swap", ready],
        ]}
        msg={
          mine
            ? hint ||
              (ready
                ? "Ready to swap"
                : source
                  ? "Select cards to drop"
                  : "Choose stock or discard")
            : turn + " is playing"
        }
      />
      <HandDock
        myHand={hand}
        wildCard={wildCard}
        isMyTurn={mine}
        dropIdxs={drop}
        onToggle={toggle}
        onSwap={() => send("swap")}
        onShow={() => send("show")}
        readySwap={ready}
        waitingLabel={active.includes(me) ? turn + "’s turn" : "Spectating"}
        bubble={bubble(me)}
      />
      {dialog === "rules" && (
        <RulesModal onClose={() => P("")} limit={limit} penalty={penalty} />
      )}
      {dialog === "history" && (
        <HistoryModal
          onClose={() => P("")}
          history={history}
          allPlayers={players}
          scores={scores}
          scoreLimit={limit}
        />
      )}
      {room && (
        <ChatSidePanel
          open={dialog === "chat"}
          onToggle={() => P(dialog === "chat" ? "" : "chat")}
          onSend={(text) => act("chat", { text })}
          chatLog={room.chat}
          myName={me}
        />
      )}
    </GameShell>
  );
}
