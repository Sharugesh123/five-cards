// Error monitoring (Sentry). Enabled only when VITE_SENTRY_DSN is set; loaded lazily so it costs nothing otherwise.
let sentry = null;
export async function initMonitoring() {
  const dsn = import.meta.env.VITE_SENTRY_DSN;
  if (!dsn) return;
  const S = await import("@sentry/react");
  S.init({ dsn, release: `five-cards-web@${__APP_VERSION__}`, environment: import.meta.env.MODE, tracesSampleRate: 0.05, sendDefaultPii: false,
    beforeSend(e) { if (e.user) delete e.user.email; return e; } });
  sentry = S;
}
export const reportError = (err, ctx) => { try { sentry?.captureException(err, { extra: ctx }); } catch { /* ignore */ } console.error(err); };
