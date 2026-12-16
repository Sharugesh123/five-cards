import { ABORT } from "./store.js";
import { E } from "./errors.js";

/** Fixed-window limiter persisted in RTDB so it holds across function instances. */
export async function rateLimit(store, now, uid, bucket, max, windowMs) {
  const path = `rateLimits/${uid}/${bucket}`;
  let allowed = true;
  await store.tx(path, (cur) => {
    if (!cur || now - cur.t >= windowMs) { allowed = true; return { t: now, n: 1 }; }
    if (cur.n >= max) { allowed = false; return ABORT; }
    allowed = true;
    return { t: cur.t, n: cur.n + 1 };
  });
  if (!allowed) throw E.limit("You're doing that too fast. Please slow down.");
}

export const LIMITS = {
  move: [30, 10_000], advance: [40, 10_000], reaction: [4, 6_000], profile: [5, 60_000], room: [8, 60_000],
  queue: [10, 60_000], shop: [20, 60_000], daily: [5, 60_000], report: [5, 3_600_000], support: [3, 3_600_000],
  read: [60, 60_000], admin: [120, 60_000], destructive: [3, 3_600_000],
};
export const limit = (store, now, uid, key) => rateLimit(store, now, uid, key, ...LIMITS[key]);
