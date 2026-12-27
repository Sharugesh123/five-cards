import { useState, useEffect, useRef } from "react";
import { TimerRing } from "../components/ui";
import { RulesModal, HistoryModal } from "../components/modals";
import { SFX } from "../audio/sfx";
import { handTotal } from "../game/deck";

export function useSmallScreen() {
  const query =
    "(max-width: 760px), (max-height: 600px) and (max-width: 1100px), (pointer: coarse) and (max-width: 1100px)";
  const [phone, set] = useState(
    () => window.matchMedia?.(query).matches || false,
  );
  useEffect(() => {
    const media = window.matchMedia?.(query);
    if (!media) return;
    const update = () => set(media.matches);
    media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, []);
  return phone;
}

function Face({ card, wild }) {
  if (!card)
    return (
      <div className="m-back">
        <strong>5</strong>
      </div>
    );
  const { rank, suit } = card;
  return (
    <div className={"m-face " + ("♥♦".includes(suit) ? "ruby" : "")}>
      <b>{rank}</b>
      <span>{suit}</span>
      <b>{rank}</b>
      {wild && <i>★</i>}
    </div>
  );
}

function MobileChat({ room, act, me, busy }) {
  const [text, set] = useState("");
  const log = useRef(),
    newest = room.chat.at(-1)?.ts;
  useEffect(() => {
    log.current.scrollTop = log.current.scrollHeight;
  }, [newest]);
  function send(value) {
    if (!value.trim() || busy) return;
    act("chat", { text: value.trim() });
    SFX.chat();
    set("");
  }
  return (
    <>
      <div className="m-log" ref={log} aria-live="polite">
        {room.chat.length
          ? room.chat.map((m, i) => (
              <p key={i}>
                <strong>{m.name === me ? "You" : m.name}</strong> {m.text}
              </p>
            ))
          : "Say hello to your table."}
      </div>
      <div className="m-quick">
        {["👍", "😂", "🔥", "Well played!"].map((e) => (
          <button disabled={busy} key={e} onClick={() => send(e)}>
            {e}
          </button>
        ))}
      </div>
      <form
        className="m-write"
        onSubmit={(e) => {
          e.preventDefault();
          send(text);
        }}
      >
        <input
          placeholder="Message"
          aria-label="Message"
          maxLength={140}
          value={text}
          onChange={(e) => set(e.target.value)}
        />
        <button className="gold" disabled={busy || !text.trim()}>
          Send
        </button>
      </form>
    </>
  );
}
export default function PhoneTable({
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
  panel,
  quit,
  mode,
}) {
  const {
    round,
    turn,
    players,
    active,
    counts,
    limit,
    penalty,
    scores,
    stockCount,
    wildCard,
    pileTop,
    hand,
    history,
    remaining,
  } = v;
  const [muted, mute] = useState(SFX.isMuted);
  const total = handTotal(hand, wildCard);
  const last = room?.chat.at(-1);
  const [seen, read] = useState(0);
  const unread = last && last.name !== me && last.ts > seen;
  const showChat = () => {
    read(last?.ts || 0);
    panel("chat");
  };
  const status = busy
    ? "Sending…"
    : !mine
      ? turn + " is playing"
      : hint ||
        (ready
          ? "Swap " +
            drop.length +
            (drop.length === 1 ? " card" : " cards") +
            " for one"
          : !source
            ? "Choose stock or discard"
            : "Select cards of one rank");
  const close = () => {
    if (dialog === "chat") read(last?.ts || 0);
    panel("");
  };
  useEffect(() => {
    SFX.dealRound();
  }, [round]);
  useEffect(() => {
    const back = (e) => {
      if (e.key === "Escape") panel("");
    };
    window.addEventListener("keydown", back);
    return () => window.removeEventListener("keydown", back);
  }, [panel]);
  return (
    <div className="m-screen">
      <main className="m-game" inert={dialog ? true : undefined}>
        <header className="m-top">
          <button aria-label="Table menu" onClick={() => panel("menu")}>
            <svg
              viewBox="0 0 24 24"
              width="22"
              height="22"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
            >
              <path d="M4 6h16M4 12h16M4 18h16" />
            </svg>
          </button>
          <div>
            <strong>5 Cards</strong>
            <small>
              {mode} · Round {round}
            </small>
          </div>
          {room && (
            <button
              aria-label="Open chat"
              onClick={showChat}
              className="m-chat"
            >
              <svg
                viewBox="0 0 24 24"
                width="22"
                height="22"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinejoin="round"
              >
                <path d="M5 3h14q2 0 2 2v10q0 2-2 2H10l-6 4v-4q-1 0-1-2V5q0-2 2-2Z" />
                <path d="M7 8h10M7 12h7" />
              </svg>
              {unread && <i />}
            </button>
          )}
          <button
            aria-label="Scores and history"
            onClick={() => panel("history")}
            className="m-limit"
          >
            <small>LIMIT</small>
            {limit}
          </button>
        </header>
        <div
          className={"m-seats " + (players.length > 3 ? "many" : "")}
          style={{ "--n": players.length }}
        >
          {players.map((n) => (
            <div
              className={
                (turn === n ? "current " : "") +
                (!active.includes(n) ? "out" : "")
              }
              key={n}
            >
              <b>{n === me ? "You" : n}</b>
              <span>
                {active.includes(n) ? (
                  <>
                    {scores[n]} pts <em>▥ {counts[n]}</em>
                  </>
                ) : (
                  "Out"
                )}
              </span>
            </div>
          ))}
        </div>
        <section className="m-baize">
          <div className="m-status">
            <TimerRing timeLeft={remaining} />
            <div aria-live="polite">
              <strong>
                {mine
                  ? "Your turn"
                  : active.includes(me)
                    ? "At the table"
                    : "Spectating"}
              </strong>
              <small>{status}</small>
            </div>
          </div>
          <div className="m-piles">
            <div className="m-wild">
              <small>Wild</small>
              <Face card={wildCard} />
              <small>{wildCard.rank} = 0 pts</small>
            </div>
            {["stock", "pile"].map((s) => (
              <button
                key={s}
                disabled={!mine}
                onClick={() => choose(s)}
                aria-pressed={source === s}
                aria-label={
                  s === "stock" ? "Draw from stock" : "Draw from discard"
                }
              >
                <small>{s === "stock" ? "Stock" : "Discard"}</small>
                <Face card={s === "stock" ? null : pileTop} />
                <small>
                  {source === s
                    ? "✓ Draw"
                    : s === "stock"
                      ? stockCount + " left"
                      : "Face up"}
                </small>
              </button>
            ))}
          </div>
        </section>
        <section className="m-dock">
          <div className="m-title">
            <strong>Your hand</strong>
            <span>{total} pts</span>
            <small>
              {drop.length
                ? drop.length + " selected"
                : scores[me] + " / " + limit}
            </small>
          </div>
          <div className="m-hand">
            {hand.map((c, i) => (
              <button
                key={c.id}
                style={{ "--k": i }}
                aria-label={
                  c.rank + c.suit + (c.rank === wildCard.rank ? " wild" : "")
                }
                disabled={!mine}
                aria-pressed={drop.includes(i)}
                onClick={() => toggle(i)}
              >
                <Face card={c} wild={c.rank === wildCard.rank} />
              </button>
            ))}
          </div>
          {active.includes(me) ? (
            <div className="m-actions">
              <button disabled={!mine} onClick={() => panel("show")}>
                Show
              </button>
              <button disabled={!ready} onClick={() => send("swap")}>
                ⇄　Swap
              </button>
            </div>
          ) : (
            <button className="m-watch" onClick={quit}>
              Back to lobby
            </button>
          )}
        </section>
      </main>
      {dialog === "rules" && (
        <RulesModal limit={limit} penalty={penalty} onClose={close} />
      )}
      {dialog === "history" && (
        <HistoryModal
          history={history}
          allPlayers={players}
          scores={scores}
          scoreLimit={limit}
          onClose={close}
        />
      )}
      {["menu", "show", "chat"].includes(dialog) && (
        <div
          className="veil"
          onClick={(e) => {
            if (e.target === e.currentTarget) close();
          }}
        >
          <section className="box" role="dialog" aria-modal="true">
            <button className="close" aria-label="Close" onClick={close}>
              ×
            </button>
            {dialog === "menu" && (
              <>
                <h2>{room ? "Table menu" : "Paused"}</h2>
                {room && <p>Room {room.code} · Timer running</p>}
                <button onClick={() => panel("rules")}>How to play</button>
                <button onClick={() => panel("history")}>
                  Scores and history
                </button>
                <button
                  onClick={() => {
                    SFX.setMuted(!muted);
                    mute(!muted);
                  }}
                >
                  {muted ? "Unmute" : "Mute"} sound
                </button>
                <button onClick={quit}>
                  {room ? "Return to lobby" : "Save and exit"}
                </button>
                <button className="gold" onClick={close}>
                  Resume
                </button>
              </>
            )}
            {dialog === "show" && (
              <>
                <h2>Show {total} points?</h2>
                <p>
                  If someone has fewer points, you take a {penalty}-point
                  penalty.
                </p>
                <button
                  className="gold"
                  disabled={!mine}
                  onClick={() => {
                    close();
                    send("show");
                  }}
                >
                  Confirm show
                </button>
                <button onClick={close}>Keep playing</button>
              </>
            )}
            {dialog === "chat" && room && (
              <>
                <h2>Table chat</h2>
                <MobileChat {...{ room, act, me, busy }} />
              </>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
