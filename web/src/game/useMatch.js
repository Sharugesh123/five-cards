import { useEffect, useRef, useState, useCallback } from "react";
import { ref, onValue, set, onDisconnect, serverTimestamp } from "firebase/database";
import { db } from "../firebase";
import { api } from "../api";
import { useServerOffset } from "../data/hooks";

const parse = (s) => { try { return typeof s === "string" ? JSON.parse(s) : s; } catch { return null; } };

/**
 * Subscribes to everything the player is allowed to see for a match and drives server progression:
 * the client never decides anything, it only nudges the server ("advance") when a timer is due.
 */
export function useMatch(matchId, uid) {
  const [meta, setMeta] = useState(null);
  const [pub, setPub] = useState(null);
  const [handDoc, setHandDoc] = useState(null);
  const [reactions, setReactions] = useState({});
  const [presence, setPresence] = useState({});
  const [error, setError] = useState(null);
  const [pending, setPending] = useState(false);
  const offset = useServerOffset();
  const offsetRef = useRef(0); offsetRef.current = offset;
  const nudged = useRef("");

  useEffect(() => {
    if (!matchId) return;
    const base = `matches/${matchId}`;
    const un = [
      onValue(ref(db, `${base}/meta`), (s) => setMeta(s.val()), (e) => setError(e.message)),
      onValue(ref(db, `${base}/pub`), (s) => { const p = parse(s.val()); setPub((cur) => (p && (!cur || p.v >= cur.v) ? p : cur)); }),
      onValue(ref(db, `${base}/hands/${uid}`), (s) => setHandDoc(parse(s.val()))),
      onValue(ref(db, `${base}/reactions`), (s) => setReactions(s.val() || {})),
      onValue(ref(db, `${base}/presence`), (s) => setPresence(s.val() || {})),
    ];
    // presence: lets everyone see who is connected; the server never trusts this for game decisions
    const pr = ref(db, `${base}/presence/${uid}`);
    const conn = onValue(ref(db, ".info/connected"), (s) => { if (s.val()) { onDisconnect(pr).set(serverTimestamp()); set(pr, true).catch(() => {}); } });
    return () => { un.forEach((f) => f()); conn(); set(pr, serverTimestamp()).catch(() => {}); };
  }, [matchId, uid]);

  // Nudge the server when something is due (bot move, expired timer, next round). Idempotent on the server.
  useEffect(() => {
    if (!pub || !matchId || pub.phase === "finished") return;
    const due = pub.phase === "roundEnd" ? pub.nextAt : pub.botAt ?? (pub.deadline ? pub.deadline + 400 : null);
    if (due == null) return;
    const key = `${pub.v}:${due}`;
    const wait = Math.max(0, due - (Date.now() + offsetRef.current)) + 120 + Math.random() * 400;
    const t = setTimeout(async () => {
      if (nudged.current === key) return;
      nudged.current = key;
      try { await api.advanceMatch({ matchId }); } catch { nudged.current = ""; }
    }, wait);
    const retry = setTimeout(() => { if (nudged.current === key) nudged.current = ""; }, wait + 4000); // allow re-nudge if nothing changed
    return () => { clearTimeout(t); clearTimeout(retry); };
  }, [pub, matchId]);

  // The hand is only trusted when its version matches the public state (projections are written separately).
  const hand = handDoc && pub && handDoc.v === pub.v ? handDoc.cards : handDoc?.cards && !pub ? handDoc.cards : null;
  const handStale = !!(handDoc && pub && handDoc.v !== pub.v && pub.phase === "playing");

  const act = useCallback(async (fn) => {
    setPending(true); setError(null);
    try { return await fn(); } catch (e) { setError(e.message); return null; } finally { setPending(false); }
  }, []);

  const swap = useCallback((source, drop) => act(() => api.submitMove({ matchId, expectedVersion: pub.v, move: { type: "swap", source, drop } })), [act, matchId, pub]);
  const show = useCallback(() => act(() => api.submitMove({ matchId, expectedVersion: pub.v, move: { type: "show" } })), [act, matchId, pub]);
  const leave = useCallback(() => act(() => api.leaveMatch({ matchId })), [act, matchId]);
  const react = useCallback((kind, value) => api.sendReaction({ matchId, kind, value }).catch(() => {}), [matchId]);

  return { meta, pub, hand, handStale, reactions, presence, error, pending, swap, show, leave, react, offset, clearError: () => setError(null), setError };
}
