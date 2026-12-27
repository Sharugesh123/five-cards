import { useState, useEffect, useRef } from "react";
import { Styles } from "./components/ui";
import { RulesModal } from "./components/modals";
import { SFX } from "./audio/sfx";
import { AI_NAMES } from "./game/constants";
import { start } from "./game/match";
import { Play } from "./screens/Play";
import "./club.css";
import "./screens/phone.css";

async function api(action, data = {}) {
  const res = await fetch("/api/game", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ action, ...data }),
    signal: AbortSignal.timeout(16000),
  });
  if (!res.headers.get("content-type")?.includes("application/json"))
    throw Error("Game API unavailable. Check the deployment of api/game.js.");
  const result = await res.json();
  if (result.error) throw Error(result.error);
  return result.data;
}
function read(key, fallback) {
  try {
    return JSON.parse(localStorage.getItem(key)) || fallback;
  } catch {
    return fallback;
  }
}
const suits = ["♠", "♥", "♦", "♣", "★", "♛"];
function Fan() {
  return (
    <div className="fan" aria-hidden="true">
      {["10", "J", "Q", "K", "A"].map((r, i) => {
        const s = "♣♦♠♥♠"[i];
        return (
          <div
            className={"ace " + (i % 2 ? "red" : "")}
            key={r}
            style={{ "--i": i }}
          >
            <b>
              {r}
              <br />
              {s}
            </b>
            <strong>{s}</strong>
            <b>
              {r}
              <br />
              {s}
            </b>
          </div>
        );
      })}
      <i>✦</i>
      <i>✦</i>
      <i>✦</i>
    </div>
  );
}
export default function App() {
  const [panel, P] = useState(""),
    [account, A] = useState(null),
    [guest, G] = useState(() => read("guest", { name: "Guest", avatar: "♠" }));
  const [room, R] = useState(null),
    [local, L] = useState(null),
    [error, E] = useState(""),
    [busy, B] = useState(false);
  const [name, N] = useState(""),
    [avatar, V] = useState(guest.avatar),
    [pass, W] = useState(""),
    [code, C] = useState(sessionStorage.room || "");
  const [max, M] = useState(2),
    [limit, D] = useState(300),
    [penalty, F] = useState(50),
    [expert, X] = useState(false);
  const [music, U] = useState(SFX.settings),
    [cached, H] = useState(false);
  const [install, setInstall] = useState(null);
  useEffect(() => {
    const prompt = (e) => {
      e.preventDefault();
      setInstall(e);
    };
    window.addEventListener("beforeinstallprompt", prompt);
    return () => window.removeEventListener("beforeinstallprompt", prompt);
  }, []);
  const player = account || guest,
    saved = read("solo"),
    stats = read("stats", { wins: 0, played: 0 });
  const seq = useRef(0);
  useEffect(() => {
    let alive = true;
    if (navigator.onLine)
      api("me")
        .then((a) => {
          if (alive && a) {
            A(a);
            V(a.avatar);
          }
        })
        .catch(() => {});
    navigator.serviceWorker?.ready.then(() => H(true));
    return () => {
      alive = false;
    };
  }, []);
  function open(p) {
    P(p);
    E("");
    W("");
    N("");
    V(player.avatar);
    SFX.tap();
  }
  async function run(fn) {
    B(true);
    E("");
    try {
      await fn();
    } catch (e) {
      E(
        e.name === "TypeError" || e.name === "TimeoutError"
          ? "Server unreachable. Check your connection and retry."
          : e.message,
      );
    } finally {
      B(false);
    }
  }
  function home() {
    seq.current++;
    U(SFX.settings());
    L(null);
    R(null);
    open("");
    if (account)
      api("me")
        .then(A)
        .catch(() => {});
  }
  function online(r) {
    sessionStorage.room = r.code;
    C(r.code);
    R(r);
    P("");
  }
  async function act(action, data = {}) {
    const id = ++seq.current;
    await run(async () => {
      const r = await api(action, { code: room.code, ...data });
      if (seq.current === id) {
        seq.current++;
        R(r);
      }
    });
  }
  const roomCode = room?.code;
  useEffect(() => {
    if (!roomCode) return;
    let stopped = false,
      t;
    async function poll() {
      const id = seq.current;
      try {
        const r = await api("poll", { code: roomCode });
        if (!stopped && id === seq.current) {
          R(r);
          E((e) => (e.startsWith("Reconnecting") ? "" : e));
        }
      } catch (e) {
        if (!stopped)
          E(
            "Reconnecting… " +
              (e.name === "Error" ? e.message : "Check your connection."),
          );
      }
      if (!stopped) t = setTimeout(poll, 1350);
    }
    t = setTimeout(poll, 1350);
    return () => {
      stopped = true;
      clearTimeout(t);
    };
  }, [roomCode]);
  function solo(resume) {
    const players = [
      player.name,
      ...AI_NAMES.filter((n) => n !== player.name).slice(0, max - 1),
    ];
    const g = resume ? saved : { ...start(players, +limit, +penalty), expert };
    g.deadline = Date.now() + (g.left || 20000);
    L(g);
    open("");
  }
  const settings = (
    <>
      <label>Seats, including you</label>
      <div className="choices">
        {[2, 3, 4, 5, 6].map((i) => (
          <button
            key={i}
            className={i === max ? "on" : ""}
            onClick={() => M(i)}
          >
            {i}
          </button>
        ))}
      </div>
      <div className="pair">
        <label>
          Score limit
          <input
            type="number"
            inputMode="numeric"
            min="1"
            max="9999"
            value={limit}
            onChange={(e) => D(e.target.value)}
          />
        </label>
        <label>
          Wrong show
          <input
            type="number"
            inputMode="numeric"
            min="1"
            max="999"
            value={penalty}
            onChange={(e) => F(e.target.value)}
          />
        </label>
      </div>
    </>
  );
  const invalid =
    ![limit, penalty].every((v) => Number.isInteger(+v) && +v > 0) ||
    limit > 9999 ||
    penalty > 999;
  const avatars = (
    <div className="choices">
      {suits.map((s) => (
        <button
          key={s}
          className={avatar === s ? "on" : ""}
          onClick={() => V(s)}
        >
          {s}
        </button>
      ))}
    </div>
  );
  const alert = error && (
    <div className="warning" role="alert">
      {error}
      <button onClick={() => E("")}>×</button>
    </div>
  );
  if (local || room?.game)
    return (
      <>
        <Styles />
        <Play
          initial={local}
          room={room}
          act={act}
          busy={busy}
          quit={home}
          me={local?.players[0] || account?.name}
        />
        {alert}
      </>
    );
  return (
    <main className="club">
      <Styles />
      <header>
        <button className="profile" onClick={() => open("Profile")}>
          <span>{player.avatar}</span>
          <div>
            {player.name}
            <small>{account ? "Online profile" : "Local profile"}</small>
          </div>
          ⌄
        </button>
        <div className="tools">
          <button aria-label="Music" onClick={() => open("Music")}>
            ♫{" "}
            <em>
              {music.muted
                ? "Muted"
                : music.track === 2
                  ? "Music off"
                  : ["Velvet Hour", "Neon Run"][music.track]}
            </em>
          </button>
          <button aria-label="How to play" onClick={() => open("rules")}>
            ? <em>How to play</em>
          </button>
        </div>
      </header>
      <section className="hero">
        <Fan />
        <div className="lead">
          <div className="eyebrow">◆　 THE CARD CLUB　 ◆</div>
          <h1>
            <span>5</span> Cards
          </h1>
          <p>Swap smart. Show low. Stay in.</p>
          {saved && (
            <button className="resume" onClick={() => solo(true)}>
              ↻　Resume offline · Round {saved.round}
            </button>
          )}
          <button className="gold action" onClick={() => open("Offline game")}>
            <span>♠</span>Play offline <b>→</b>
          </button>
          <button
            className="action"
            onClick={() => open(account ? "Friends" : "Sign in")}
          >
            <span>♣</span>Play with friends <b>→</b>
          </button>
        </div>
      </section>
      <footer>
        {install ? (
          <button
            onClick={async () => {
              setInstall(null);
              await install.prompt();
            }}
          >
            ↓ Install game
          </button>
        ) : (
          <span>{cached ? "●　Offline ready" : "◆　Classic mode"}</span>
        )}
        <button onClick={() => open("Profile")}>
          {account ? account.wins : stats.wins} wins　 ·　{" "}
          {account ? account.played : stats.played} games　 ↗
        </button>
      </footer>
      {panel === "rules" && (
        <RulesModal limit={limit} penalty={penalty} onClose={() => open("")} />
      )}
      {(room || (panel && panel !== "rules")) && (
        <div className="veil">
          <section className="box" role="dialog" aria-modal="true">
            <button className="close" aria-label="Close" onClick={home}>
              ×
            </button>
            <h2>{room ? "Private table" : panel}</h2>
            {room ? (
              <>
                <small>
                  Invite code · {room.players.length}/{room.max} seats
                </small>
                <button
                  className="code"
                  onClick={() =>
                    navigator.clipboard
                      ?.writeText(room.code)
                      .then(() => E("Copied room code"))
                      .catch(() => E(room.code))
                  }
                >
                  {room.code} ⧉
                </button>
                <p>
                  Limit {room.limit}　·　Penalty {room.penalty}
                </p>
                {navigator.share && (
                  <button
                    onClick={async () => {
                      try {
                        await navigator.share({
                          title: "5 Cards",
                          text: "Join my table with room code " + room.code,
                          url: window.location.origin,
                        });
                      } catch (e) {
                        if (e.name !== "AbortError")
                          E("Tap the code to copy it.");
                      }
                    }}
                  >
                    Share invitation
                  </button>
                )}
                {room.players.map((n, i) => (
                  <div key={n}>
                    {room.avatars[n]}　{n}
                    {!i ? "　· Host" : ""}
                  </div>
                ))}
                {room.players[0] === account.name ? (
                  <button
                    className="gold"
                    disabled={busy || room.players.length < 2}
                    onClick={() => act("start")}
                  >
                    Start match
                  </button>
                ) : (
                  <p>Waiting for the host…</p>
                )}
                <button onClick={() => act("leave")}>Leave table</button>
              </>
            ) : null}
            {panel === "Offline game" && (
              <>
                {settings}
                <label>Opponents</label>
                <div className="choices">
                  {["Classic", "Tactical"].map((s, i) => (
                    <button
                      key={s}
                      className={expert === !!i ? "on" : ""}
                      onClick={() => X(!!i)}
                    >
                      {s}
                    </button>
                  ))}
                </div>
                <button
                  disabled={invalid}
                  className="gold"
                  onClick={() => solo(false)}
                >
                  {saved ? "Replace saved game" : "Deal cards"}
                </button>
              </>
            )}
            {panel === "Friends" && (
              <>
                <label>
                  Room code
                  <input
                    value={code}
                    maxLength={10}
                    autoCapitalize="characters"
                    autoCorrect="off"
                    spellCheck={false}
                    placeholder="10 characters"
                    onChange={(e) => C(e.target.value.trim().toUpperCase())}
                  />
                </label>
                <button
                  disabled={busy || code.length !== 10}
                  onClick={() =>
                    run(async () => online(await api("join", { code })))
                  }
                >
                  Join or reconnect
                </button>
                {settings}
                <button
                  disabled={busy || invalid}
                  className="gold"
                  onClick={() =>
                    run(async () =>
                      online(
                        await api("create", {
                          max,
                          limit: +limit,
                          penalty: +penalty,
                        }),
                      ),
                    )
                  }
                >
                  Create room
                </button>
              </>
            )}
            {panel === "Profile" && (
              <>
                <p>
                  {player.name} ·{" "}
                  {account ? "Online account" : "On this device"}
                </p>
                {avatars}
                {!account && (
                  <input
                    placeholder="Local nickname"
                    maxLength={16}
                    value={name}
                    onChange={(e) => N(e.target.value)}
                  />
                )}
                <button
                  className="gold"
                  onClick={() =>
                    run(async () => {
                      if (account) A(await api("avatar", { avatar }));
                      else {
                        const nick = name.trim() || guest.name;
                        if (nick in Object.prototype)
                          throw Error("Choose a different nickname.");
                        const next = { name: nick, avatar };
                        localStorage.guest = JSON.stringify(next);
                        G(next);
                      }
                      open("");
                    })
                  }
                >
                  Save profile
                </button>
                <p>
                  Offline · {stats.wins} wins in {stats.played} games
                </p>
                {account ? (
                  <>
                    <p>
                      Online · {account.wins} wins in {account.played} games
                    </p>
                    <button
                      onClick={() =>
                        run(async () => {
                          await api("logout");
                          A(null);
                          sessionStorage.removeItem("room");
                          C("");
                          open("");
                        })
                      }
                    >
                      Sign out
                    </button>
                  </>
                ) : (
                  <button onClick={() => open("Sign in")}>
                    Sign in or register
                  </button>
                )}
              </>
            )}
            {["Sign in", "Register"].includes(panel) && (
              <>
                <p>
                  Connect your profile to play with friends and track online
                  wins across devices.
                </p>
                {panel === "Register" && avatars}
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    run(async () => {
                      const a = await api(
                        panel === "Register" ? "register" : "login",
                        { name, avatar, pass },
                      );
                      A(a);
                      open("Friends");
                    });
                  }}
                >
                  <label>
                    Username
                    <input
                      autoComplete="username"
                      required
                      maxLength={16}
                      value={name}
                      onChange={(e) => N(e.target.value)}
                      placeholder="3–16 letters, digits or _"
                    />
                  </label>
                  <label>
                    Password
                    <input
                      type="password"
                      autoComplete={
                        panel === "Register"
                          ? "new-password"
                          : "current-password"
                      }
                      minLength={12}
                      required
                      maxLength={128}
                      placeholder="12+ characters"
                      value={pass}
                      onChange={(e) => W(e.target.value)}
                    />
                  </label>
                  <button className="gold" disabled={busy}>
                    {panel}
                  </button>
                </form>
                <button
                  onClick={() =>
                    open(panel === "Register" ? "Sign in" : "Register")
                  }
                >
                  {panel === "Register" ? "Back to sign in" : "Create account"}
                </button>
              </>
            )}
            {panel === "Music" && (
              <>
                {[
                  "Velvet Hour · Lounge jazz",
                  "Neon Run · Synth funk",
                  "Music off",
                ].map((s, i) => (
                  <button
                    key={s}
                    className={music.track === i ? "on" : ""}
                    onClick={() => {
                      SFX.select(i);
                      U(SFX.settings());
                    }}
                  >
                    {s}
                  </button>
                ))}
                <label>
                  Music volume
                  <input
                    type="range"
                    value={music.volume}
                    min={0}
                    max={1}
                    step={0.01}
                    onChange={(e) => {
                      SFX.level(+e.target.value);
                      U(SFX.settings());
                    }}
                  />
                </label>
                <button
                  onClick={() => {
                    SFX.setMuted(!music.muted);
                    U(SFX.settings());
                  }}
                >
                  {music.muted ? "Unmute all" : "Mute all"}
                </button>
              </>
            )}
          </section>
        </div>
      )}
      {alert}
    </main>
  );
}
