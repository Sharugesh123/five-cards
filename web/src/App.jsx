import { Component, lazy, Suspense, useEffect, useState } from "react";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { T } from "./theme";
import { Styles, Btn, Panel } from "./components/ui";
import { AuthProvider, useAuth } from "./auth/AuthContext";
import { configured, auth } from "./firebase";
import { onApiEvent } from "./api";
import { useSystem, useSettings } from "./data/hooks";
import { THEMES } from "./catalog";
import { useProfile } from "./data/hooks";
import { reportError } from "./monitoring";
import AuthScreen from "./screens/AuthScreen";
import Lobby from "./screens/Lobby";
import Room from "./screens/Room";
import Legal from "./screens/Legal";
import Tutorial from "./screens/Tutorial";

const GameScreen = lazy(() => import("./game/GameScreen"));
const Admin = lazy(() => import("./admin/Admin"));

class Boundary extends Component {
  state = { err: null };
  static getDerivedStateFromError(err) { return { err }; }
  componentDidCatch(err, info) { reportError(err, info); }
  render() {
    if (!this.state.err) return this.props.children;
    return <Center><h2 style={{ fontFamily: T.display, color: T.accent }}>Something went wrong</h2><p style={{ color: T.muted }}>The error was reported. Reload to continue — your match (if any) is safe on the server.</p><Btn onClick={() => location.assign("/")}>Reload</Btn></Center>;
  }
}
const Center = ({ children }) => <div className="screen" style={{ alignItems: "center", justifyContent: "center" }}><Panel style={{ padding: 24, maxWidth: 440, textAlign: "center", display: "grid", gap: 12 }}>{children}</Panel></div>;

function Gate({ children }) {
  const a = useAuth(); const sys = useSystem();
  const [block, setBlock] = useState(null);
  const [online, setOnline] = useState(navigator.onLine);
  const profile = useProfile(a.uid);
  useEffect(() => onApiEvent(setBlock), []);
  useEffect(() => { const u = () => setOnline(navigator.onLine); addEventListener("online", u); addEventListener("offline", u); return () => { removeEventListener("online", u); removeEventListener("offline", u); }; }, []);
  // apply equipped table theme
  useEffect(() => {
    const v = THEMES[profile?.equipped?.theme]?.vars || THEMES["theme-felt"].vars;
    v.forEach((c, i) => document.body.style.setProperty(`--felt${i + 1}`, c));
  }, [profile?.equipped?.theme]);

  if (a.user === undefined) return <Center><div style={{ color: T.muted }}>Loading…</div></Center>;
  if (sys.maintenance?.on && !a.isStaff) return <Center><div style={{ fontSize: 40 }}>🛠</div><h2 style={{ fontFamily: T.display, color: T.accent }}>Maintenance</h2><p style={{ color: T.muted }}>{sys.maintenance.message}</p></Center>;
  if (block?.type === "update") return <Center><div style={{ fontSize: 40 }}>⬆️</div><h2 style={{ fontFamily: T.display, color: T.accent }}>Update required</h2><p style={{ color: T.muted }}>A new version is available.</p><Btn onClick={() => location.reload()}>Reload</Btn></Center>;
  return <>{!online && <div role="alert" style={{ position: "fixed", top: 0, left: 0, right: 0, zIndex: 900, background: T.red, color: "#fff", textAlign: "center", fontSize: 12, padding: "4px 0" }}>You're offline — reconnecting automatically…</div>}{children}</>;
}

function Protected({ children }) {
  const a = useAuth();
  if (!a.user) return <AuthScreen />;
  if (!a.ready) return <Center><div style={{ color: T.muted }}>Setting up your account…</div></Center>;
  return children;
}

export default function App() {
  if (!configured) return <><Styles /><Center><h2 style={{ fontFamily: T.display, color: T.accent }}>Not configured</h2><p style={{ color: T.muted }}>Copy <code>web/.env.example</code> to <code>.env.local</code> and fill in your Firebase web config.</p></Center></>;
  return (
    <Boundary>
      <Styles />
      <a className="skip-link" href="#main">Skip to content</a>
      <AuthProvider>
        <BrowserRouter>
          <Gate>
            <Suspense fallback={<Center><div style={{ color: T.muted }}>Loading…</div></Center>}>
              <Routes>
                <Route path="/legal/:doc" element={<Legal />} />
                <Route path="/" element={<Protected><Lobby /></Protected>} />
                <Route path="/room/:roomId" element={<Protected><Room /></Protected>} />
                <Route path="/play/:matchId" element={<Protected><GameScreen /></Protected>} />
                <Route path="/tutorial" element={<Tutorial />} />
                <Route path="/admin" element={<Protected><Admin /></Protected>} />
                <Route path="*" element={<Navigate to="/" replace />} />
              </Routes>
            </Suspense>
          </Gate>
        </BrowserRouter>
      </AuthProvider>
    </Boundary>
  );
}
