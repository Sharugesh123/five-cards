import { useState } from "react";
import { Link } from "react-router-dom";
import { T } from "../theme";
import { Btn, Panel, Field, inputStyle } from "../components/ui";
import { useAuth, authMessage } from "../auth/AuthContext";

export default function AuthScreen() {
  const a = useAuth();
  const [mode, setMode] = useState("in");
  const [f, setF] = useState({ email: "", password: "", name: "", agree: false });
  const [err, setErr] = useState(""); const [info, setInfo] = useState(""); const [busy, setBusy] = useState(false);
  const run = async (fn) => { setErr(""); setInfo(""); setBusy(true); try { await fn(); } catch (e) { setErr(authMessage(e)); } finally { setBusy(false); } };
  const submit = (e) => { e.preventDefault(); run(async () => {
    if (mode === "in") await a.signIn(f.email, f.password);
    else if (mode === "up") { if (!f.agree) throw new Error("Please accept the Terms and Privacy Policy."); if (f.password.length < 8) throw { code: "auth/weak-password" }; await a.signUp(f.email, f.password, f.name); }
    else { await a.resetPassword(f.email); setInfo("If that email is registered, a reset link is on its way."); }
  }); };
  return (
    <div className="screen" style={{ alignItems: "center", justifyContent: "center" }}>
      <Panel style={{ width: "min(440px,100%)", padding: 22, maxHeight: "96dvh", overflow: "auto" }}>
        <div style={{ textAlign: "center", marginBottom: 14 }}>
          <div style={{ fontFamily: T.display, fontWeight: 900, fontSize: 34, color: T.accent }}>Five Cards <span style={{ fontSize: 18 }}>2.0</span></div>
          <div style={{ color: T.muted, fontSize: 12, letterSpacing: 3 }}>SWAP · CLAIM · SURVIVE</div>
        </div>
        <form onSubmit={submit}>
          {mode === "up" && <Field label="Display name"><input style={inputStyle} autoComplete="nickname" maxLength={20} value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} required /></Field>}
          <Field label="Email"><input style={inputStyle} type="email" autoComplete="email" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} required /></Field>
          {mode !== "reset" && <Field label="Password"><input style={inputStyle} type="password" autoComplete={mode === "in" ? "current-password" : "new-password"} minLength={8} value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} required /></Field>}
          {mode === "up" && <label style={{ display: "flex", gap: 8, fontSize: 12, color: T.muted, marginBottom: 12 }}><input type="checkbox" checked={f.agree} onChange={(e) => setF({ ...f, agree: e.target.checked })} />I am 13 or older and accept the <Link to="/legal/terms" style={{ color: T.accent }}>Terms</Link>, <Link to="/legal/privacy" style={{ color: T.accent }}>Privacy Policy</Link> and <Link to="/legal/guidelines" style={{ color: T.accent }}>Community Guidelines</Link>.</label>}
          {err && <p role="alert" style={{ color: T.red, fontSize: 13, marginBottom: 10 }}>{err}</p>}
          {info && <p role="status" style={{ color: T.green, fontSize: 13, marginBottom: 10 }}>{info}</p>}
          <Btn disabled={busy} style={{ width: "100%" }} onClick={submit}>{mode === "in" ? "Sign in" : mode === "up" ? "Create account" : "Send reset link"}</Btn>
        </form>
        {mode !== "reset" && <div style={{ display: "grid", gap: 8, marginTop: 12 }}>
          <Btn variant="outline" disabled={busy} onClick={() => run(a.google)}>Continue with Google</Btn>
          <Btn variant="ghost" disabled={busy} onClick={() => run(a.guest)}>Play as guest</Btn>
        </div>}
        <div style={{ display: "flex", justifyContent: "space-between", marginTop: 14, fontSize: 12 }}>
          {mode === "in" ? <><a href="#" style={{ color: T.accent }} onClick={(e) => { e.preventDefault(); setMode("up"); }}>Create account</a><a href="#" style={{ color: T.muted }} onClick={(e) => { e.preventDefault(); setMode("reset"); }}>Forgot password?</a></>
            : <a href="#" style={{ color: T.accent }} onClick={(e) => { e.preventDefault(); setMode("in"); }}>← Back to sign in</a>}
        </div>
        <div style={{ textAlign: "center", marginTop: 12, fontSize: 11, color: T.muted }}><Link to="/legal/privacy" style={{ color: T.muted }}>Privacy</Link> · <Link to="/legal/terms" style={{ color: T.muted }}>Terms</Link> · <Link to="/legal/guidelines" style={{ color: T.muted }}>Guidelines</Link></div>
      </Panel>
    </div>
  );
}
