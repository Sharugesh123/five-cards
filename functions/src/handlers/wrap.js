import { onCall, HttpsError } from "firebase-functions/v2/https";
import { logger } from "firebase-functions";
import { AppError } from "../lib/errors.js";
import { parse } from "../lib/validate.js";
import { guard } from "../services/context.js";

const enforceAppCheck = process.env.ENFORCE_APP_CHECK !== "false";   // set to "false" only in functions/.env.dev

/**
 * name: callable name. schema: zod schema. gopts: options for guard(). sensitive: single-use App Check tokens (replay protection).
 * fn(ctx, uid, input, request) → JSON-serialisable result.
 */
export function makeCall(ctx, name, { schema, guard: gopts = {}, sensitive = false, secrets = [] }, fn) {
  return onCall(
    { enforceAppCheck, consumeAppCheckToken: sensitive && enforceAppCheck, secrets, cors: true, maxInstances: 100, timeoutSeconds: 30, memory: "256MiB" },
    async (request) => {
      try {
        const { _v: clientVersion, ...data } = request.data || {};
        const input = parse(schema, data);
        const uid = await guard(ctx, request.auth, { ...gopts, clientVersion });
        return await fn(ctx, uid, input, request);
      } catch (e) {
        if (e instanceof HttpsError) throw e;
        if (e instanceof AppError) throw new HttpsError(e.code, e.message);
        logger.error(`${name} failed`, { err: String(e?.stack || e), uid: request.auth?.uid });
        throw new HttpsError("internal", "Something went wrong. Please try again.");
      }
    },
  );
}
