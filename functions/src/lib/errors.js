// Service-layer error → mapped to an HttpsError code by the handler wrapper.
export class AppError extends Error {
  constructor(code, message) { super(message); this.name = "AppError"; this.code = code; }
}
export const E = {
  denied: (m = "Not allowed") => new AppError("permission-denied", m),
  unauth: (m = "Sign in required") => new AppError("unauthenticated", m),
  bad: (m = "Invalid request") => new AppError("invalid-argument", m),
  nf: (m = "Not found") => new AppError("not-found", m),
  stale: (m = "State changed, refresh") => new AppError("failed-precondition", m),
  limit: (m = "Too many requests") => new AppError("resource-exhausted", m),
  down: (m = "Service unavailable") => new AppError("unavailable", m),
  conflict: (m = "Conflict") => new AppError("already-exists", m),
};
