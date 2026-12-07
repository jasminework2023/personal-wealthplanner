import crypto from "node:crypto";
import { getSupabase } from "./supabase.js";

/**
 * Login sessions (email code login).
 *
 * The browser stores a session token ("s_" + 64 hex chars) in the same place
 * the old dashboard token lived, and sends it as `token` / `ref` exactly like
 * before. The API router swaps it for the account's real dashboard_token
 * before calling a handler, so existing handlers did not need to change.
 *
 * Unlike the old dashboard link, a session expires, is per device, and can be
 * revoked ("Keluar dari semua perangkat").
 */

export const SESSION_PREFIX = "s_";
export const SESSION_DAYS = 60;

export function isSessionToken(value: unknown): value is string {
  return typeof value === "string" && value.startsWith(SESSION_PREFIX) && value.length > 20 && value.length < 200;
}

export function hashToken(token: string) {
  return crypto.createHash("sha256").update(token).digest("hex");
}

/**
 * Old dashboard-token links. On by default during the transition. Set
 * LEGACY_TOKEN_ACCESS=off once customers have moved to email login.
 */
export function legacyTokenAccessEnabled() {
  return String(process.env.LEGACY_TOKEN_ACCESS || "on").trim().toLowerCase() !== "off";
}

export async function createSession(userId: string, userAgent?: string) {
  const token = SESSION_PREFIX + crypto.randomBytes(32).toString("hex");
  const expiresAt = new Date(Date.now() + SESSION_DAYS * 24 * 60 * 60 * 1000).toISOString();
  const { error } = await getSupabase().from("user_sessions").insert({
    user_id: String(userId),
    token_hash: hashToken(token),
    expires_at: expiresAt,
    user_agent: userAgent ? String(userAgent).slice(0, 300) : null,
  });
  if (error) throw new Error(error.message);
  return { token, expiresAt };
}

/** Returns the account behind a valid, unexpired, unrevoked session token. */
export async function resolveSession(token: string): Promise<{ userId: string; dashboardToken: string } | null> {
  if (!isSessionToken(token)) return null;
  const sb = getSupabase();
  const { data: session, error } = await sb
    .from("user_sessions")
    .select("user_id, expires_at, revoked_at")
    .eq("token_hash", hashToken(token))
    .maybeSingle();
  if (error) throw new Error(error.message);
  if (!session || session.revoked_at || new Date(session.expires_at).getTime() <= Date.now()) return null;

  const { data: user, error: userError } = await sb
    .from("users")
    .select("user_id, dashboard_token")
    .eq("user_id", session.user_id)
    .maybeSingle();
  if (userError) throw new Error(userError.message);
  if (!user?.dashboard_token) return null;
  return { userId: String(user.user_id), dashboardToken: String(user.dashboard_token) };
}

export async function revokeSession(token: string) {
  if (!isSessionToken(token)) return;
  const { error } = await getSupabase()
    .from("user_sessions")
    .update({ revoked_at: new Date().toISOString() })
    .eq("token_hash", hashToken(token))
    .is("revoked_at", null);
  if (error) throw new Error(error.message);
}

export async function revokeAllSessions(userId: string) {
  const { error } = await getSupabase()
    .from("user_sessions")
    .update({ revoked_at: new Date().toISOString() })
    .eq("user_id", String(userId))
    .is("revoked_at", null);
  if (error) throw new Error(error.message);
}

// Routes that never take a customer token (public or authenticated another way).
const NO_CUSTOMER_TOKEN_ROUTES = new Set([
  "auth-request-code",
  "auth-verify-code",
  "auth-logout",
  "create-payment",
  "create-wealth-tracker-payment",
  "wealth-tracker-payment",
  "xendit-webhook",
  "wealth-tracker-webhook",
  "lynk-webhook",
  "telegram-webhook",
  "exchange-rate",
  "health",
]);

// While legacy links are off, the onboarding status page may still be opened
// with the link from the purchase email (read-only status, no dashboard link).
const LEGACY_ALLOWED_WHEN_OFF = new Set(["access"]);

function isInternalCall(req: any) {
  const secret = process.env.TELEGRAM_WEBHOOK_SECRET;
  const header = req?.headers?.["x-wp-internal"];
  const value = Array.isArray(header) ? header[0] : header;
  if (!secret || typeof value !== "string" || value.length !== secret.length) return false;
  return crypto.timingSafeEqual(Buffer.from(value), Buffer.from(secret));
}

type AuthResult = { ok: boolean; status?: number; body?: Record<string, unknown> };

/**
 * Runs before every API handler. Replaces a session token in
 * query.token / query.ref / body.token with the account's dashboard_token, and
 * rejects old dashboard tokens once LEGACY_TOKEN_ACCESS=off.
 */
export async function applySessionAuth(req: any, route: string): Promise<AuthResult> {
  if (NO_CUSTOMER_TOKEN_ROUTES.has(route)) return { ok: true };

  const query = (req.query ||= {});
  const body = req.body && typeof req.body === "object" ? req.body : null;
  const slots: Array<{ get: () => unknown; set: (v: string) => void; clear: () => void }> = [
    { get: () => query.token, set: (v) => { query.token = v; }, clear: () => { delete query.token; } },
    { get: () => query.ref, set: (v) => { query.ref = v; }, clear: () => { delete query.ref; } },
  ];
  if (body) slots.push({ get: () => body.token, set: (v) => { body.token = v; }, clear: () => { delete body.token; } });

  const legacyOn = legacyTokenAccessEnabled() || LEGACY_ALLOWED_WHEN_OFF.has(route) || isInternalCall(req);
  const sessionCache = new Map<string, Awaited<ReturnType<typeof resolveSession>>>();

  for (const slot of slots) {
    const raw = slot.get();
    const value = Array.isArray(raw) ? raw[0] : raw;
    if (typeof value !== "string" || !value.trim()) continue;
    const token = value.trim();

    if (isSessionToken(token)) {
      if (!sessionCache.has(token)) sessionCache.set(token, await resolveSession(token));
      const session = sessionCache.get(token);
      if (!session) {
        return { ok: false, status: 401, body: { error: "Sesi login sudah berakhir. Silakan masuk lagi dengan email.", code: "LOGIN_REQUIRED" } };
      }
      slot.set(session.dashboardToken);
      continue;
    }

    if (!legacyOn) {
      slot.clear();
      return { ok: false, status: 401, body: { error: "Link akses lama sudah tidak berlaku. Silakan masuk dengan email pembelian.", code: "LOGIN_REQUIRED" } };
    }
  }
  return { ok: true };
}

/** Wraps a handler that is deployed as its own Vercel function (outside the catch-all router). */
export function withSessionAuth(route: string, handler: (req: any, res: any) => unknown) {
  return async (req: any, res: any) => {
    const auth = await applySessionAuth(req, route);
    if (!auth.ok) return res.status(auth.status).json(auth.body);
    return await handler(req, res);
  };
}
