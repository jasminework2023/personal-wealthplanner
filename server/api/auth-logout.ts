import type { VercelRequest, VercelResponse } from "@vercel/node";
import crypto from "node:crypto";
import { getSupabase } from "../lib/supabase.js";
import { isSessionToken, resolveSession, revokeAllSessions, revokeSession } from "../lib/session.js";

/**
 * POST { token, all?: boolean }
 * - all=false: sign out this device only.
 * - all=true: sign out every device AND replace the old dashboard link token,
 *   so any previously shared/forwarded access link stops working too.
 */
export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== "POST") return res.status(405).json({ error: "Method Not Allowed" });
  const token = String((req.body as any)?.token || "").trim();
  const all = Boolean((req.body as any)?.all);
  if (!token) return res.status(200).json({ success: true });

  try {
    if (!all) {
      if (isSessionToken(token)) await revokeSession(token);
      return res.status(200).json({ success: true });
    }

    const sb = getSupabase();
    let userId: string | null = null;
    if (isSessionToken(token)) {
      userId = (await resolveSession(token))?.userId || null;
    } else {
      const { data, error } = await sb.from("users").select("user_id").eq("dashboard_token", token).maybeSingle();
      if (error) throw new Error(error.message);
      userId = data?.user_id ? String(data.user_id) : null;
    }
    if (!userId) return res.status(401).json({ error: "Sesi tidak valid.", code: "LOGIN_REQUIRED" });

    await revokeAllSessions(userId);
    const { error: rotateError } = await sb
      .from("users")
      .update({ dashboard_token: crypto.randomBytes(32).toString("hex") })
      .eq("user_id", userId);
    if (rotateError) throw new Error(rotateError.message);
    return res.status(200).json({ success: true, all: true });
  } catch (error) {
    console.error("auth-logout error:", error);
    return res.status(500).json({ error: "Gagal keluar. Coba lagi." });
  }
}
