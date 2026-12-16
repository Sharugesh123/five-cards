import { randomInt } from "node:crypto";

// Cryptographically secure, unbiased integer in [0, n). node:crypto.randomInt uses rejection sampling.
export const secureInt = (n) => randomInt(n);

// Fisher–Yates with a CSPRNG. `int` is injectable so tests can be deterministic.
export function shuffle(arr, int = secureInt) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = int(i + 1);
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
