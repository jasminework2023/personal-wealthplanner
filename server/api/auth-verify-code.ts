import type { VercelRequest, VercelResponse } from "@vercel/node";
import { createClient } from "@supabase/supabase-js";
import { getSupabase } from "../lib/supabase.js";
import { createSession } from "../lib/session.js";
import { findActiveCustomerByEmail, isValidEmail, normalizeEmail } from "./auth-request-code.js";

const MAX_WRONG_CODES = 5;
const WRONG_CODE_WINDOW_MINUTES = 15;

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== "POST") return res.status(405).json({ error: "Method Not Allowed" });

  const url = process.env.SUPABASE_URL;
  const anonKey = process.env.SUPABASE_ANON_KEY;
  if (!url || !anonKey || !process.env.SUPABASE_SERVICE_ROLE_KEY) {
    return res.status(503).json({ error: "Login email belum dikonfigurasi." });
  }

  const email = normalizeEmail((req.body as any)?.email);
  const code = String((req.body as any)?.code || "").replace(/\s+/g, "");
  if (!isValidEmail(email) || !/^\d{6,10}$/.test(code)) {
    return res.status(400).json({ error: "Email atau kode tidak valid." });
  }

  try {
    const sb = getSupabase();
    const since = new Date(Date.now() - WRONG_CODE_WINDOW_MINUTES * 60 * 1000).toISOString();
    const { count, error: countError } = await sb
      .from("login_attempts")
      .select("id", { count: "exact", head: true })
      .eq("email", email)
      .eq("kind", "verify_fail")
      .gte("created_at", since);
    if (countError) throw new Error(countError.message);
    if ((count || 0) >= MAX_WRONG_CODES) {
      return res.status(429).json({ error: `Terlalu banyak kode salah. Coba lagi dalam ${WRONG_CODE_WINDOW_MINUTES} menit.` });
    }

    // Supabase Auth checks the code (one-time use, expiry). The Supabase
    // session it returns stays on the server; we issue our own app session.
    const anon = createClient(url, anonKey, { auth: { autoRefreshToken: false, persistSession: false } });
    const { error: verifyError } = await anon.auth.verifyOtp({ email, token: code, type: "email" });
    if (verifyError) {
      await sb.from("login_attempts").insert({ email, kind: "verify_fail" });
      return res.status(401).json({ error: "Kode salah atau sudah kedaluwarsa. Minta kode baru kalau perlu." });
    }

    const customer = await findActiveCustomerByEmail(email);
    if (!customer) {
      return res.status(403).json({ error: "Email ini belum terdaftar sebagai pembeli aktif. Gunakan email yang dipakai saat membeli." });
    }

    const userAgent = Array.isArray(req.headers["user-agent"]) ? req.headers["user-agent"][0] : req.headers["user-agent"];
    const session = await createSession(String(customer.user_id), userAgent);
    return res.status(200).json({
      success: true,
      token: session.token,
      expiresAt: session.expiresAt,
      username: customer.username || null,
      needsSheet: !customer.spreadsheet_id,
    });
  } catch (error) {
    console.error("auth-verify-code error:", error);
    return res.status(500).json({ error: "Gagal masuk. Coba lagi sebentar lagi." });
  }
}
