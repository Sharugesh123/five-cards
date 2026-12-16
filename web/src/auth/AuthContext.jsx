import { createContext, useContext, useEffect, useState, useCallback, useMemo } from "react";
import {
  onAuthStateChanged, signInWithEmailAndPassword, createUserWithEmailAndPassword, signInWithPopup, GoogleAuthProvider,
  signInAnonymously, signOut, sendEmailVerification, sendPasswordResetEmail, updateProfile as updateAuthProfile,
  linkWithCredential, linkWithPopup, EmailAuthProvider, reauthenticateWithCredential, reauthenticateWithPopup,
} from "firebase/auth";
import { auth } from "../firebase";
import { api } from "../api";

const Ctx = createContext(null);
export const useAuth = () => useContext(Ctx);

const MESSAGES = {
  "auth/invalid-credential": "Wrong email or password.", "auth/wrong-password": "Wrong email or password.", "auth/user-not-found": "Wrong email or password.",
  "auth/email-already-in-use": "That email is already registered.", "auth/weak-password": "Use at least 8 characters.", "auth/invalid-email": "That email address looks wrong.",
  "auth/too-many-requests": "Too many attempts. Please wait a few minutes.", "auth/popup-closed-by-user": "Sign-in was cancelled.",
  "auth/user-disabled": "This account has been suspended. Contact support if you think this is a mistake.", "auth/network-request-failed": "Network problem. Check your connection.",
  "auth/requires-recent-login": "Please sign in again to continue.", "auth/credential-already-in-use": "That account already exists. Sign in instead.",
};
export const authMessage = (e) => MESSAGES[e?.code] || e?.message || "Something went wrong.";

export function AuthProvider({ children }) {
  const [user, setUser] = useState(undefined);       // undefined = still loading
  const [claims, setClaims] = useState({});
  const [ready, setReady] = useState(false);          // profile bootstrapped server-side

  useEffect(() => onAuthStateChanged(auth, async (u) => {
    setUser(u); setReady(false);
    if (!u) { setClaims({}); return; }
    for (let i = 0; i < 4; i++) {                      // retry: cold starts / slow networks
      try { await api.bootstrap(); break; } catch (e) { if (e.code === "permission-denied") break; await new Promise((r) => setTimeout(r, 800 * (i + 1))); }
    }
    const t = await u.getIdTokenResult();
    setClaims(t.claims || {});
    setReady(true);
  }), []);

  const reloadToken = useCallback(async () => { if (auth.currentUser) { await auth.currentUser.getIdToken(true); setClaims((await auth.currentUser.getIdTokenResult()).claims); } }, []);

  const actions = useMemo(() => ({
    async signUp(email, password, name) {
      const c = await createUserWithEmailAndPassword(auth, email, password);
      await updateAuthProfile(c.user, { displayName: name });
      await c.user.getIdToken(true);                   // so the server sees the chosen name on bootstrap
      await sendEmailVerification(c.user).catch(() => {});
      return c.user;
    },
    signIn: (email, password) => signInWithEmailAndPassword(auth, email, password),
    google: () => signInWithPopup(auth, new GoogleAuthProvider()),
    guest: () => signInAnonymously(auth),
    logout: () => signOut(auth),
    resetPassword: (email) => sendPasswordResetEmail(auth, email),
    resendVerification: () => sendEmailVerification(auth.currentUser),
    async upgradeWithEmail(email, password) {           // keeps the guest's progress
      const c = await linkWithCredential(auth.currentUser, EmailAuthProvider.credential(email, password));
      await sendEmailVerification(c.user).catch(() => {});
      await api.bootstrap(); await reloadToken();
    },
    async upgradeWithGoogle() { await linkWithPopup(auth.currentUser, new GoogleAuthProvider()); await api.bootstrap(); await reloadToken(); },
    async reauth(password) {
      const u = auth.currentUser;
      if (u.providerData.some((p) => p.providerId === "password")) await reauthenticateWithCredential(u, EmailAuthProvider.credential(u.email, password));
      else await reauthenticateWithPopup(u, new GoogleAuthProvider());
    },
    reloadUser: async () => { await auth.currentUser?.reload(); await reloadToken(); setUser(auth.currentUser ? Object.assign(Object.create(Object.getPrototypeOf(auth.currentUser)), auth.currentUser) : null); },
  }), [reloadToken]);

  const value = useMemo(() => ({
    user, ready, claims, uid: user?.uid, isGuest: !!user?.isAnonymous,
    verified: !!user && !user.isAnonymous && (user.emailVerified || user.providerData.some((p) => p.providerId === "google.com")),
    role: claims.role || null, isStaff: ["admin", "moderator", "support"].includes(claims.role), isAdmin: claims.role === "admin",
    ...actions,
  }), [user, ready, claims, actions]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
