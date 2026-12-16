import { useState } from "react";
import { T } from "../theme";
import { Btn, Field, inputStyle, Panel } from "../components/ui";
import { api } from "../api";
export const REPORT_REASONS = ["cheating", "abusive", "inappropriate-name", "stalling", "spam", "other"];
export const SUPPORT_EMAIL = import.meta.env.VITE_SUPPORT_EMAIL || "support@example.com";

export function SupportForm() {
  const [f, setF] = useState({ subject: "", message: "", email: "" });
  const [st, setSt] = useState({ s: "idle", err: "" });
  const send = async () => {
    setSt({ s: "busy", err: "" });
    try { await api.createTicket({ subject: f.subject, message: f.message, email: f.email || undefined }); setSt({ s: "done", err: "" }); }
    catch (e) { setSt({ s: "idle", err: e.message }); }
  };
  if (st.s === "done") return <p>Thanks! We've received your message and will reply by email if you left an address.</p>;
  return (<>
    <p style={{ color: T.muted, fontSize: 13, marginBottom: 12 }}>Or email <a style={{ color: T.accent }} href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL}</a></p>
    <Field label="Subject"><input style={inputStyle} maxLength={80} value={f.subject} onChange={(e) => setF({ ...f, subject: e.target.value })} /></Field>
    <Field label="Message"><textarea style={inputStyle} rows={5} maxLength={1500} value={f.message} onChange={(e) => setF({ ...f, message: e.target.value })} /></Field>
    <Field label="Reply email (optional)"><input style={inputStyle} type="email" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} /></Field>
    {st.err && <p style={{ color: T.red, fontSize: 13 }}>{st.err}</p>}
    <Btn disabled={st.s === "busy" || f.subject.length < 3 || f.message.length < 10} onClick={send}>Send</Btn>
  </>);
}
