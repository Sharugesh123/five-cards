import { useCallback, useEffect, useState } from "react";
import { Link, Navigate } from "react-router-dom";
import { T } from "../theme";
import { Btn, Panel, Field, inputStyle, Toast } from "../components/ui";
import { useAuth } from "../auth/AuthContext";
import { useSystem } from "../data/hooks";
import { api } from "../api";

// UI gating is only for convenience. Every admin callable re-checks the role claim on the server.
export default function Admin() {
  const { isStaff, isAdmin, ready } = useAuth();
  const [tab, setTab] = useState("overview");
  const [toast, setToast] = useState(null);
  if (!ready) return null;
  if (!isStaff) return <Navigate to="/" replace />;
  const tabs = ["overview", "players", "reports", "support", ...(isAdmin ? ["audit"] : [])];
  const t = (m, kind) => setToast({ m, kind });
  return (
    <div className="screen" style={{ gap: 10 }}>
      <header style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
        <Link to="/"><Btn small variant="ghost">← Game</Btn></Link>
        <h1 style={{ fontFamily: T.display, color: T.accent, fontSize: 20 }}>Admin dashboard</h1>
        <div style={{ flex: 1 }} />
        {tabs.map((x) => <Btn key={x} small variant={tab === x ? "primary" : "ghost"} onClick={() => setTab(x)}>{x}</Btn>)}
      </header>
      <div className="scroll" style={{ flex: 1 }}>
        {tab === "overview" && <Overview isAdmin={isAdmin} t={t} />}
        {tab === "players" && <Players isAdmin={isAdmin} t={t} />}
        {tab === "reports" && <Reports t={t} />}
        {tab === "support" && <Tickets />}
        {tab === "audit" && <Audit />}
      </div>
      <Toast msg={toast?.m} kind={toast?.kind} onDone={() => setToast(null)} />
    </div>
  );
}

function useLoad(fn, deps = []) {
  const [d, setD] = useState(null);
  const reload = useCallback(() => fn().then(setD).catch((e) => setD({ error: e.message })), deps); // eslint-disable-line
  useEffect(() => { reload(); }, [reload]);
  return [d, reload];
}

function Overview({ isAdmin, t }) {
  const [s, reload] = useLoad(api.adminStats);
  const sys = useSystem();
  const [a, setA] = useState({ title: "", body: "" }); const [msg, setMsg] = useState(""); const [ver, setVer] = useState("");
  const run = async (fn, ok) => { try { await fn(); t(ok); reload(); } catch (e) { t(e.message, "error"); } };
  useEffect(() => { const i = setInterval(reload, 15000); return () => clearInterval(i); }, [reload]);
  return (
    <div style={{ display: "grid", gap: 12 }}>
      <div className="grid-menu">{s && !s.error ? [["Active matches", s.activeMatches], ["In queue", s.queued], ["Open reports", s.openReports], ["Open tickets", s.openTickets]].map(([k, v]) => <Panel key={k} style={{ padding: 14 }}><div style={{ fontSize: 11, color: T.muted }}>{k}</div><div style={{ fontFamily: T.mono, fontSize: 30, fontWeight: 700 }}>{v}</div></Panel>) : <p>{s?.error || "Loading…"}</p>}</div>
      {isAdmin && <>
        <Panel style={{ padding: 14 }}><h3>Maintenance mode — currently <b style={{ color: sys.maintenance?.on ? T.red : T.green }}>{sys.maintenance?.on ? "ON" : "off"}</b></h3>
          <Field label="Message shown to players"><input style={inputStyle} value={msg} onChange={(e) => setMsg(e.target.value)} maxLength={200} /></Field>
          <Btn variant={sys.maintenance?.on ? "green" : "danger"} onClick={() => run(() => api.adminMaintenance({ on: !sys.maintenance?.on, message: msg || undefined }), "Updated")}>{sys.maintenance?.on ? "Turn off" : "Turn on"}</Btn></Panel>
        <Panel style={{ padding: 14 }}><h3>Minimum client version — now {sys.minClientVersion || "none"}</h3>
          <Field label="x.y.z"><input style={inputStyle} value={ver} onChange={(e) => setVer(e.target.value)} placeholder="2.0.0" /></Field>
          <Btn onClick={() => run(() => api.adminConfig({ minClientVersion: ver }), "Saved")} disabled={!/^\d+\.\d+\.\d+$/.test(ver)}>Force update below this version</Btn></Panel>
        <Panel style={{ padding: 14 }}><h3>Announcement</h3>
          <Field label="Title"><input style={inputStyle} value={a.title} maxLength={80} onChange={(e) => setA({ ...a, title: e.target.value })} /></Field>
          <Field label="Body"><textarea style={inputStyle} rows={2} maxLength={500} value={a.body} onChange={(e) => setA({ ...a, body: e.target.value })} /></Field>
          <Btn disabled={!a.title || !a.body} onClick={() => run(async () => { await api.adminAnnounce(a); setA({ title: "", body: "" }); }, "Published")}>Publish (72h)</Btn></Panel>
      </>}
    </div>
  );
}

function Players({ isAdmin, t }) {
  const [q, setQ] = useState(""); const [res, setRes] = useState([]); const [d, setD] = useState(null);
  const [reason, setReason] = useState(""); const [days, setDays] = useState(7); const [coins, setCoins] = useState(0);
  const search = async () => { try { setRes((await api.adminSearchPlayers({ query: q })).players); } catch (e) { t(e.message, "error"); } };
  const open = async (uid) => { try { setD(await api.adminPlayerDetail({ uid })); } catch (e) { t(e.message, "error"); } };
  const act = async (fn, ok) => { try { await fn(); t(ok); open(d.uid); } catch (e) { t(e.message, "error"); } };
  return (
    <div style={{ display: "grid", gap: 12, gridTemplateColumns: "repeat(auto-fit,minmax(300px,1fr))" }}>
      <Panel style={{ padding: 14 }}>
        <Field label="Search by name prefix, email or UID"><div style={{ display: "flex", gap: 8 }}><input style={inputStyle} value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => e.key === "Enter" && search()} /><Btn onClick={search}>Find</Btn></div></Field>
        {res.map((p) => <div key={p.uid}><Btn small variant="ghost" style={{ width: "100%", textAlign: "left", marginBottom: 6 }} onClick={() => open(p.uid)}>{p.name} · {p.rating}</Btn></div>)}
      </Panel>
      {d && <Panel style={{ padding: 14 }}>
        <h3>{d.profile.name} {d.disabled && <span style={{ color: T.red }}>(disabled)</span>}</h3>
        <div style={{ fontSize: 12, color: T.muted, wordBreak: "break-all" }}>{d.uid} · {d.email || "guest"} · created {d.created || "?"}</div>
        <div style={{ fontSize: 13, margin: "8px 0" }}>Rating {d.profile.rating} · {d.profile.wins}/{d.profile.games} wins · 🪙 {d.private.coins} {d.private.status?.suspended && <b style={{ color: T.red }}>· SUSPENDED: {d.private.status.reason}</b>}</div>
        {isAdmin && <>
          <Field label="Reason"><input style={inputStyle} value={reason} maxLength={200} onChange={(e) => setReason(e.target.value)} /></Field>
          <div style={{ display: "flex", gap: 8, alignItems: "end", flexWrap: "wrap" }}>
            <Field label="Days (blank = permanent)"><input style={{ ...inputStyle, width: 90 }} type="number" min="1" value={days || ""} onChange={(e) => setDays(+e.target.value || 0)} /></Field>
            <Btn variant="danger" onClick={() => act(() => api.adminSuspend({ uid: d.uid, suspend: true, reason: reason || undefined, days: days || undefined }), "Suspended")}>Suspend</Btn>
            <Btn variant="green" onClick={() => act(() => api.adminSuspend({ uid: d.uid, suspend: false }), "Restored")}>Restore</Btn>
          </div>
          <div style={{ display: "flex", gap: 8, alignItems: "end", marginTop: 10 }}>
            <Field label="Adjust coins"><input style={{ ...inputStyle, width: 110 }} type="number" value={coins} onChange={(e) => setCoins(+e.target.value)} /></Field>
            <Btn variant="outline" disabled={!coins || reason.length < 3} onClick={() => act(() => api.adminGrantCoins({ uid: d.uid, amount: coins, reason }), "Adjusted")}>Apply (needs reason)</Btn>
          </div>
        </>}
        <h4 style={{ marginTop: 12 }}>Recent matches</h4>
        {Object.values(d.history).slice(-8).reverse().map((h, i) => <div key={i} style={{ fontSize: 12, color: T.muted }}>{new Date(h.at).toLocaleString()} · #{h.place}/{h.of} {h.mode}</div>)}
      </Panel>}
    </div>
  );
}

function Reports({ t }) {
  const [d, reload] = useLoad(api.adminListReports);
  const resolve = async (id, status) => { try { await api.adminResolveReport({ reportId: id, status }); reload(); } catch (e) { t(e.message, "error"); } };
  if (!d) return <p>Loading…</p>; if (d.error) return <p>{d.error}</p>;
  return <div>{d.reports.length === 0 && <p style={{ color: T.muted }}>No reports.</p>}{d.reports.map((r) => <Panel key={r.id} style={{ padding: 12, marginBottom: 8 }}>
    <div style={{ fontSize: 13 }}><b>{r.reason}</b> · target <code>{r.target}</code> · by <code>{r.reporter}</code> · {new Date(r.at).toLocaleString()} · <b>{r.status}</b></div>
    {r.note && <p style={{ fontSize: 13, color: T.muted, margin: "4px 0" }}>{r.note}</p>}
    <div style={{ display: "flex", gap: 8, marginTop: 6 }}><Btn small variant="green" onClick={() => resolve(r.id, "actioned")}>Actioned</Btn><Btn small variant="ghost" onClick={() => resolve(r.id, "dismissed")}>Dismiss</Btn></div></Panel>)}</div>;
}
function Tickets() {
  const [d] = useLoad(api.adminListSupport);
  if (!d) return <p>Loading…</p>; if (d.error) return <p>{d.error}</p>;
  return <div>{d.tickets.length === 0 && <p style={{ color: T.muted }}>No tickets.</p>}{d.tickets.map((x) => <Panel key={x.id} style={{ padding: 12, marginBottom: 8 }}><b>{x.subject}</b> <span style={{ color: T.muted, fontSize: 12 }}>{x.email || "no email"} · {new Date(x.at).toLocaleString()}</span><p style={{ fontSize: 13, whiteSpace: "pre-wrap" }}>{x.message}</p></Panel>)}</div>;
}
function Audit() {
  const [d] = useLoad(api.adminAuditLog);
  if (!d) return <p>Loading…</p>; if (d.error) return <p>{d.error}</p>;
  return <div>{d.logs.map((l) => <div key={l.id} style={{ fontSize: 12, fontFamily: T.mono, padding: "4px 0", borderBottom: "1px solid rgba(255,255,255,.06)" }}>{new Date(l.at).toLocaleString()} · {l.actor} · <b>{l.action}</b> · {JSON.stringify(l.detail)}</div>)}</div>;
}
