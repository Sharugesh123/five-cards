import { useEffect, useState, useRef, useCallback } from "react";
import { ref, onValue, query, orderByChild, limitToLast } from "firebase/database";
import { db } from "../firebase";

/** Subscribe to a database path. Returns [value, loading]. Re-subscribes when the path changes. */
export function useValue(path, { json = false } = {}) {
  const [state, setState] = useState({ v: undefined, loading: true, path });
  useEffect(() => {
    if (!path) { setState({ v: null, loading: false, path }); return; }
    setState({ v: undefined, loading: true, path });
    return onValue(ref(db, path), (s) => {
      let v = s.val();
      if (json && typeof v === "string") { try { v = JSON.parse(v); } catch { v = null; } }
      setState({ v, loading: false, path });
    }, () => setState({ v: null, loading: false, path }));
  }, [path, json]);
  return [state.path === path ? state.v : undefined, state.loading || state.path !== path];
}

export const useProfile = (uid) => useValue(uid ? `users/${uid}/profile` : null)[0];
export const usePrivate = (uid) => useValue(uid ? `users/${uid}/private` : null)[0];
export const useSystem = () => useValue("system/public")[0] || {};

export function useLeaderboard(n = 50) {
  const [rows, setRows] = useState(null);
  useEffect(() => onValue(query(ref(db, "leaderboard"), orderByChild("rating"), limitToLast(n)), (s) => {
    const out = []; s.forEach((c) => { out.push({ uid: c.key, ...c.val() }); });
    setRows(out.reverse());
  }, () => setRows([])), [n]);
  return rows;
}

export function useHistory(uid, n = 30) {
  const [rows, setRows] = useState(null);
  useEffect(() => {
    if (!uid) return;
    return onValue(query(ref(db, `users/${uid}/history`), orderByChild("at"), limitToLast(n)), (s) => {
      const out = []; s.forEach((c) => { out.push({ id: c.key, ...c.val() }); });
      setRows(out.reverse());
    }, () => setRows([]));
  }, [uid, n]);
  return rows;
}

export function useNotifications(uid) {
  const [v] = useValue(uid ? `users/${uid}/notifications` : null);
  const list = Object.entries(v || {}).map(([id, n]) => ({ id, ...n })).sort((a, b) => b.at - a.at).slice(0, 50);
  return list;
}

/** Local (device) settings, mirrored to the server for signed-in users. */
const DEFAULTS = { sfx: 0.8, music: 0.5, haptics: true, reducedMotion: false, voice: false, muteReactions: false };
const KEY = "fc2.settings";
export function loadSettings() { try { return { ...DEFAULTS, ...JSON.parse(localStorage.getItem(KEY) || "{}") }; } catch { return { ...DEFAULTS }; } }
export function saveSettings(s) { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* storage unavailable */ } }

export function useSettings() {
  const [s, setS] = useState(loadSettings);
  const update = useCallback((patch) => setS((p) => { const n = { ...p, ...patch }; saveSettings(n); return n; }), []);
  return [s, update];
}

/** Server clock offset so timers match the server's deadlines even if the device clock is wrong. */
export function useServerOffset() {
  const [off, setOff] = useState(0);
  useEffect(() => onValue(ref(db, ".info/serverTimeOffset"), (s) => setOff(s.val() || 0)), []);
  return off;
}

export function useNow(intervalMs = 250) {
  const [n, setN] = useState(Date.now());
  const r = useRef();
  useEffect(() => { r.current = setInterval(() => setN(Date.now()), intervalMs); return () => clearInterval(r.current); }, [intervalMs]);
  return n;
}
